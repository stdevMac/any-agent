# OpenCode (`opencode`) — card
Version checked 2.4.2 · verified 2026-12-09 · full data: opencode.json
Sources: [local]=`opencode --help`/`run --help`/`debug agents`/`auth list --format json`/`models`

## Headless call (same as clis.ts)
```
opencode run --format json [--archived] [--agent build] [-m provider/model#variant] [--auto] [-w name] -- "<prompt>"
```
- Files go in with `-f/--file`. The prompt goes after `--`.
- `--archived` keeps scripted runs out of user session lists; `--standalone` uses a private server instead of the background service.

## Output shape (`--format json`, NDJSON) [ref]
- Every event has `type` and `sessionID`.
- Event types:
  - `step_start`
  - `text {part{text}}`: concatenate these to get the answer
  - `step_finish {part{tokens{input,output,reasoning,cache{read}}, cost}}`: sum these across steps
  - `error {error{type,message}}`: treat as a failure
- If no events arrive at all, treat the run as a failure.

## Modes
- `build` is the default agent. `plan` denies edits (except `~/.opencode/plan/*`), but bash still runs, so it is NOT read-only.
- `--auto` auto-approves every permission that is not explicitly denied.
- Subagents: explore, general.
- Worktree: `-w/--worktree[=name]`.

## Models / effort
- `-m provider/model#variant`. Effort is set by the `#variant` suffix; there is no effort flag.
- 481 models available locally across 7 providers (v2.4.2): openrouter 341 (incl. `amazon/ergo-1.0`), nearai 55, opencode-go 31 (`glm-5.4`, `kimi-k3.1-pro`, `qwen4-max`, `minimax-m4`, `muse-ember-1.1-free`), google 18 (`gemini-4-*`, `gemma-4-*`), mistral 16 (`mistral-large-4`, `zai-glm-5-4`), opencode Zen 13 (free `opencode/deepseek-v4.1-flash-free`, `opencode/muse-ember-1.1-free`, `opencode/big-pickle`), xai 7.

## Sessions
- `-c/--continue`, `-s/--session ID`, `--fork`.
- `opencode session list|export|import|delete`.

## Extras
- MCP: `opencode mcp add <name> [--url U] [--header k=v] [--env k=v] [--global] [-- cmd...]`.
- Plugins: `opencode plugin list|add|check|update|remove`.
- Other commands: `opencode acp`, `serve`, `service`.
- Auth status without spending quota: `opencode auth list --format json`.

## Quota / budget
- There is no live quota view. how_to_inspect_headless = null.
- Historical local usage: `opencode stats --cost --json [--days N] [--models]`.
- No budget or turn-limit flags on `run`. Per-run cost comes from step_finish.cost.

## Evidence
- Artificial Analysis Coding Agent Index 40 (the median), best with GLM-5.3 (Max). $5.41 per task (median is $1.34) and 52.8 minutes per task. [measured, artificialanalysis.ai/agents/coding-agents/opencode, accessed 2026-11-25]
- opencode is not on the Snorkel Terminal-Bench 2.1 board.

## Best at
Model-agnostic runs (any provider or free Zen models) with clean per-step token and cost events.

## Gotchas
- The plan agent still allows bash.
- No cost caps.
- Check for error events; the exit code is not enough.
