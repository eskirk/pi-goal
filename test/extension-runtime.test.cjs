const assert = require("node:assert/strict");
const { test } = require("node:test");
const { createJiti } = require("jiti");

const jiti = createJiti(__filename);
const extensionModule = jiti("../.pi/extensions/pi-goal/index.ts");
const piGoal = extensionModule.default ?? extensionModule;

test("auto-mode goal can record a blocker and stops continuation scheduling", async () => {
	const tools = new Map();
	const handlers = new Map();
	const messages = [];
	const entries = [];
	const commands = new Map();
	let activeTools = ["read", "bash"];
	const pi = {
		registerMessageRenderer() {},
		registerTool(definition) { tools.set(definition.name, definition); },
		registerCommand(name, definition) { commands.set(name, definition); },
		on(event, handler) { handlers.set(event, handler); },
		getActiveTools() { return activeTools; },
		setActiveTools(names) { activeTools = names; },
		appendEntry(customType, data) { entries.push({ customType, data }); },
		sendMessage(message, options) { messages.push({ message, options }); },
	};
	piGoal(pi);

	const ctx = {
		sessionManager: { getBranch: () => [] },
		ui: { setStatus() {}, notify() {} },
		isIdle: () => false,
		hasPendingMessages: () => false,
	};

	await tools.get("create_goal").execute("create", {
		objective: "Complete the approved work",
		autoMode: true,
	}, undefined, undefined, ctx);
	assert.equal(entries.at(-1).data.goal.autoMode, true);
	assert.match(messages.at(-1).message.content, /AUTO MODE IS ON/);

	await tools.get("block_goal").execute("block", {
		reason: "The only remaining action is prohibited",
	}, undefined, undefined, ctx);
	assert.equal(entries.at(-1).data.goal.status, "blocked");
	assert.equal(entries.at(-1).data.goal.blockedReason, "The only remaining action is prohibited");
	assert.equal(activeTools.includes("block_goal"), false);
	assert.equal(messages.at(-1).message.details.kind, "blocked");
	const blockedCompletionAttempt = await tools.get("update_goal").execute("complete", { status: "complete" }, undefined, undefined, ctx);
	assert.equal(blockedCompletionAttempt.isError, true, "a blocked goal must not be marked complete through a concurrent/stale call");

	const messageCount = messages.length;
	await handlers.get("agent_end")({}, ctx);
	await new Promise((resolve) => setImmediate(resolve));
	assert.equal(messages.length, messageCount, "blocked goals must not enqueue another continuation");

	await commands.get("goal").handler("resume", ctx);
	handlers.get("turn_start")({}, ctx);
	await handlers.get("turn_end")({ message: { stopReason: "aborted", usage: { input: 10 } } }, ctx);
	assert.equal(entries.at(-1).data.goal.status, "paused", "an aborted goal turn should pause rather than restart");
	const pausedMessageCount = messages.length;
	await handlers.get("agent_end")({}, ctx);
	await new Promise((resolve) => setImmediate(resolve));
	assert.equal(messages.length, pausedMessageCount, "aborted goals must not enqueue another continuation");
});
