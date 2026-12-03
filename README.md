# pi-goal

![pi-goal](docs/assets/pi-goal-poster.png)

Persistent autonomous goals for [pi](https://github.com/badlogic/pi-mono).

This fork of `pi-goal` adds a `/goal` command and goal tools so Pi can keep working toward a long-running, thread-scoped objective until the goal is complete, paused, blocked, cleared, or token-budget-limited. Per-goal auto mode applies the agent's recommended decisions without waiting for user confirmation.

## Install

Install the fork branch:

```bash
pi install git:github.com/eskirk/pi-goal@feat/smart-goal-auto-mode
```

For local development, install the checkout directly:

```bash
pi install /Users/elliotkirk/Development/pi-goal
```

## Usage

```text
/goal improve benchmark coverage until the suite has strong evidence
/goal --auto --tokens 50k finish the migration and verify tests
/goal auto on
/goal auto off
/goal auto status
/goal status
/goal pause
/goal resume
/goal clear
/goal statusbar off
```

Auto mode is opt-in per goal. It treats routine decisions and repository/workflow approval checkpoints—including approval of generated PR or issue copy—as delegated, and proceeds with the recommended evidence-supported option. It preserves the user's boundaries: do not merge a PR belonging to the user; do not post to Slack or GitHub comments on the user's behalf (opening a PR is allowed); and use live databases only for read-only queries. It does not bypass actual tool/runtime permission gates or higher-priority instructions.

When a goal is active, the extension shows compact visible lifecycle markers like `Goal active` and `Goal continuing`; expand them with `ctrl+o` to inspect the objective and usage. The full continuation instructions ride along as the content of that custom message, so the model always has the objective and audit guidance in the transcript while the renderer keeps the visible UI compact.

The same Pi agent keeps running normal turns in the same session context until it calls `update_goal({ status: "complete" })`, calls `block_goal` when no allowed path remains, the user pauses/clears it, or the token budget is reached. A blocked goal does not auto-continue; use `/goal resume` after resolving the blocker. Reloading Pi pauses an active goal instead of silently resuming it; use `/goal resume` to continue.

## What it adds

- `pi-goal-writer` skill: draft and review strong `/goal` objectives with evidence-based success criteria
- `/goal [--auto] [--tokens 50k] <objective>`: set or replace a goal
- `/goal` or `/goal status`: show the current goal
- `/goal pause`: stop autonomous continuation without deleting the goal
- `/goal resume`: reactivate a paused goal
- `/goal clear`: remove the goal
- `/goal statusbar on|off`: show or hide the footer status line
- `/goal auto on|off|status`: enable, disable, or inspect auto mode for the current goal
- `create_goal` tool: model can set or replace the current goal only when explicitly requested
- `get_goal` tool: read current goal state
- `update_goal` tool: model can only mark the goal `complete`
- `block_goal` tool: stop continuation with a recorded blocker without falsely marking the goal complete
- `get_goal`, `update_goal`, and `block_goal` are only exposed to the model while a goal is `active`; paused, blocked, cleared, complete, and budget-limited goals hide them so unrelated sessions are not tempted to call them
- footer status includes auto-mode indication and reports `Goal blocked` separately from completion

## Flow

```text
/goal <objective>
  -> persist goal in the current Pi session
  -> show compact Goal marker and footer status
  -> deliver continuation instructions as the marker's message content
  -> trigger an agent turn
  -> account time/tokens on turn_end
  -> queue another continuation on agent_end while active
  -> stop when update_goal marks complete, block_goal marks blocked, user pauses/clears, or budget is hit
```

## Completion behavior

The model is instructed to audit completion against real evidence before calling `update_goal`. The `update_goal` tool deliberately accepts only `status: "complete"`. The separate `block_goal` tool records an irreducible blocker and moves the goal to a terminal blocked state, so the runtime stops scheduling continuations without misreporting success. The user can resume a blocked goal with `/goal resume`. The final turn is still accounted even when the model completes or blocks the goal mid-turn.

## State

Goal state is stored as Pi custom session entries with `customType: "pi-goal"`. It follows the active session branch, survives reloads, and does not require an external database.

## License

MIT
