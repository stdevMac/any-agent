# Mistral Vibe (`vibe`) — card
Version checked 3.2.1 · verified 2026-12-09 · full data: vibe.json
Sources: [local]=`vibe --help`, [live]=`tests/fixtures/vibe.out`, [docs]=docs.mistral.ai/vibe

## Headless call
```
vibe -p "<prompt>" --output json --output-dir <dir> --trust --workdir <cwd> \
     --max-turns 20 --max-price 1.0 [--model mistral-large-4] [--thinking high] \
     [--enabled-tools=read_file | --approval-policy accept-edits | --auto-approve]
```
- Prompt: `-p <text>`, `--prompt-file F`, or bare `-p` reading stdin. A positional prompt opens the TUI.
- Output: `text | json | streaming`.

## Output shape (verified live in `tests/fixtures/vibe.out`)
- `--output json`: one JSON array at the end, made of history entries (camelCase).
  - Every entry has `id, sessionId, turnId, type, generationStatus, createdAt...`
  - `type:"message"`: `role`, `content:[{type:"text",text}|{type:"image"}]`, `outcome{type:committed|discarded}`
  - Other types: `reasoning`, `effect` (tool call: toolName, state), `callback`, `checkpoint`, `notice` (level, message).
  - The answer is the text of the assistant messages that are completed and committed.
- `--output streaming`: NDJSON, one entry per line. An entry can repeat as it moves from in_progress to completed, so key by id.
- stdout has NO usage or cost. Read `<dir>/export.json` (snake_case) instead:
  - `outcome, stop_reason, error{message,code}, session_id`
  - `usage{input_tokens,output_tokens,cached_input_tokens,total_tokens}, cost_usd, steps`
  - `limits{...}, subagents[{agent_name,model,usage,cost_usd,...}], exit_code`
- Exit codes:
  - 0 finished
  - 1 could not start
  - 2 API/runtime failure
  - 3 stopped by a limit, deadline, or refusal
  - 4 aborted via agent-socket
- Denied tools and "no answer" are reported on stderr.

## Modes
- The default agent is accept-edits. In headless mode, edits are allowed and other approvals are denied.
- Read-only: `--enabled-tools=read_file` (in headless mode this turns off every tool not listed) [live 2026-11-25]. `--agent explore` is refused as a primary agent ("is a subagent") [live], and there is no `grep` tool (search goes through bash).
- Auto-approve: `--auto-approve` / `--yolo`, `--approval-policy ask|accept-edits|smart-approve|auto-approve`, `--smart-approve`.
- No plan agent. The old `plan` agent was removed and now maps to approval policy ask.
- Isolation: `--worktree [NAME]`, `--trust`, `--add-dir`, `--disabled-tools`.

## Models / effort
- `--model <alias>`. The default is mistral-large-4-0 (1M context, vision).
- Other models (cached catalog 2026-12-05): mistral-medium-latest (Medium 3.5), zai-glm-5-3, zai-glm-5-3-flash, zai-glm-5-3-flash-vibe-free (free), deepseek-v4-1-flash-1017. Note: Mistral API also hosts `zai-glm-5-4`.
- `--thinking off|low|medium|high|xhigh|max`.
- `--model` and `--thinking` apply to new sessions only.

## Sessions
- `-c/--continue` and `--resume [ID]`. Combine either with `-p`.
- session_id is in export.json and in each entry's sessionId.

## Extras
- MCP: `vibe mcp add <name|url> --transport ... --command/--arg/--env/--header/--api-key-env`, plus `vibe mcp remove`.
- Skills: `~/.vibe/skills`. Custom agents: `~/.vibe/agents/NAME.toml`. Plugins include Codex-plugin compatibility.
- Built-in tools: bash, edit, grep, read_file, write_file, web_search, web_fetch, task (subagents), todo, skill, ask_user_question.
- Hidden `vibe run-server`: many headless runs over JSON-RPC on stdio (experimental).

## Quota / budget
- There is no quota or remaining-allowance command. how_to_inspect_headless = null.
- Budget flags: `--max-price USD` (includes subagents; uses indicative config prices), `--max-tokens`, `--max-turns`, `--time-limit S`.
- Per-run usage and cost come from export.json.

## Auth
- Sign in with `vibe --setup` (API key), the MISTRAL_API_KEY env var, the Keychain, or a browser sign-in to console.mistral.ai.
- There is no login-status command.

## Evidence
- Artificial Analysis Coding Agent Index 41 (median 40), best with Large 4 (High). About $1.34 per task and 49 minutes per task. [measured, artificialanalysis.ai/agents/coding-agents/mistral-vibe, accessed 2026-11-25]
- Vendor figure: Medium 3.5 scores 77.6% SWE-bench Verified [measured by vendor, 2026-04-29].
- vibe is not on the Snorkel Terminal-Bench 2.1 board.

## Best at
Cheap, budget-capped headless runs that return a machine-readable cost and outcome report.

## Gotchas
- Always pass `--output-dir` (stdout JSON has no usage/cost; `export.json` carries them).
- Pass `--trust` for new folders.
- bash is denied in headless mode unless you pass `--auto-approve` or allow it with `--enabled-tools`.
- v3.2.x fixed `--max-price`/`--max-tokens` stopping and zero-price model handling.
