# goose (`goose`) — card
Version checked 1.30.0 (upstream latest is v1.61.1, so this install is stale) · verified 2026-11-25 · full data: goose.json
Sources: [local]=`goose --help`/`run --help`/`info`, [src]=aaif-goose/goose@v1.30.0, [docs]=goose-docs.ai

## Headless call
```
GOOSE_MODE=auto|chat GOOSE_DISABLE_SESSION_NAMING=true \
goose run -t "<prompt>" --output-format json -q --no-session|--name <id> \
  [--provider P --model M] [--max-turns N] [--max-tool-repetitions N] [--with-builtin developer]
```
- Prompt: `-t` gives text, `-i FILE` reads a file (`-i -` reads stdin), `--recipe F --params k=v` runs a recipe.

## Output shape [src v1.30.0]
- `json` is one object printed at the end: `{messages:[Message], metadata:{total_tokens, status:"completed"}}`.
  - `status` is always "completed". There is no session_id and no cost.
  - Errors go to stderr as `Error: ...`.
- Message (camelCase): `{id, role, created, content:[...], metadata{userVisible,agentVisible}}`.
  - content types: `text{text}`, `image{data,mimeType}`, `toolRequest{id,toolCall}`, `toolResponse{id,toolResult}`, `thinking`, `redactedThinking`, `toolConfirmationRequest`, `actionRequired`, `frontendToolRequest`, `systemNotification`.
- `stream-json` is NDJSON:
  - `{type:"message",message}`: chunks can share an id, so group by id and concatenate
  - `{type:"notification",...}`
  - `{type:"error",error}`
  - `{type:"complete",total_tokens}`

## Modes (env var or config, not flags)
- GOOSE_MODE: `auto` (the DEFAULT, full autonomy), `smart_approve`, `approve`, `chat` (no tools).
- `chat` is in the v1.30 source but is no longer listed in the current docs.
- No plan mode and no worktree.
- `--container ID` isolates extensions. `--no-profile` skips the default extensions.

## Models / effort
- 50+ providers through `--provider/--model` or the GOOSE_PROVIDER/GOOSE_MODEL env vars.
- Includes Ollama, LM Studio, and local GGUF models (`goose local-models`).
- ACP providers (claude-acp, codex-acp, gemini-acp) reuse those CLIs' subscriptions.
- Effort has no flag. Use the env vars CLAUDE_THINKING_TYPE or GEMINI3_THINKING_LEVEL.

## Sessions
- `--name`, `--session-id`, `-r/--resume`, `--no-session`.
- `goose session list|export --format json|remove`, and `goose session --fork`.
- The JSON output has no session id, so choose the name yourself.

## Extras
- Extensions are MCP servers. Add them per run with `--with-extension "<cmd>"`, `--with-streamable-http-extension URL`, or `--with-builtin NAME`. There is no `mcp add`.
- Skills: SKILL.md with frontmatter, in `~/.agents/skills` or `.agents/skills`. goose also reads `.claude/skills`.
- Subagents: delegated in natural language, can run in parallel, 5-minute default timeout.
- Also: recipes (YAML), `goose schedule`, gateways, `goose serve`, `goose acp`.
- Status: `goose info` (spends no quota). On this machine the sessions DB is missing, so goose has never run here.

## Quota / budget
- There is no quota or cost view. how_to_inspect_headless = null. Output gives only total_tokens.
- Budget flags: `--max-turns`, `--max-tool-repetitions`, and the GOOSE_MAX_TURNS env var (default 1000).

## Evidence
- No benchmark rows anywhere: not on Snorkel Terminal-Bench 2.1, not in the Artificial Analysis harness list. Epoch only mentions goose as an agent used. [measured, checked 2026-11-25]

## Best at
Provider and local-model flexibility, plus repeatable recipe and scheduled jobs.

## Gotchas
- The default mode is full autonomy (auto).
- The install is 31 minor versions behind.
- Do not trust `status`.
- Set GOOSE_DISABLE_SESSION_NAMING to avoid an extra model call.
- Pass `-q` for clean output.
