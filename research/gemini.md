# Gemini CLI (`gemini`) — v0.66.0, Google — verified 2026-11-25

**Status warning:** Since 2026-06-18, individual Google login users (AI Pro/Ultra, free Code Assist) can no longer use Gemini CLI. Google moved them to Antigravity CLI (`agy`). It still works with:
- paid GEMINI_API_KEY / Vertex
- Code Assist Standard/Enterprise licenses

Google says it is "not optimized for Gemini 4". If the user has a consumer Google account, prefer `agy`.

## Headless call
```
gemini --prompt=<text> --output-format json [--approval-mode plan] [--skip-trust] [--model=<m>]
```
- Pass the prompt glued (`--prompt=`). A positional prompt opens the TUI. Text piped on stdin is prepended to the prompt.
- `--output-format` takes `text`, `json` or `stream-json`.
- **json** returns `{session_id, response, stats{models{<m>{tokens{input|prompt,candidates,cached,thoughts,total}, roles}}, tools, files}, error?}`.
  - The main model is the one with role `main`, otherwise the one with the most tokens.
  - The `error` object appears only on failure.
- **stream-json** emits JSONL events: init, message, tool_use, tool_result, error, result.
- Exit codes: 0 ok, 1 error, 42 input error, 53 turn limit reached.
- No cost field and no login-status command.

## Modes and flags (all from local --help)
- Read-only / plan: `--approval-mode plan`
- Auto-approve: `--approval-mode auto_edit` (edits only), or `--approval-mode yolo` / `-y`
- Sandbox: `-s/--sandbox`
- Trust: `--skip-trust` trusts the cwd for this session (scratch dirs only)
- Model: `-m/--model`. There is **no effort flag** and no max-turns flag (`maxSessionTurns` is a setting only).
- Sessions:
  - resume: `-r latest|<index>`, `--session-file`
  - list / delete: `--list-sessions`, `--delete-session`
- Worktree: `-w/--worktree [name]`
- Extra dirs: `--include-directories`
- MCP: `gemini mcp add <name> <cmdOrUrl> [args]`. Limit a run with `--allowed-mcp-server-names`.
- Policy: `--policy`, `--admin-policy` (Policy Engine). `--allowed-tools` is deprecated.
- Other: `-e/--extensions`, `--acp`, `--raw-output`

## Models (constants in the installed bundle)
- Aliases: `auto` (default; routes Pro/Flash), `pro`, `flash`, `flash-lite`
- `gemini-3.1-pro-preview` (best Pro here), `gemini-3-pro-preview`
- `gemini-3.8-flash` (latest Flash), `gemini-3.5-flash`, `gemini-3.5-flash-lite`, `gemini-3-flash-preview`
- Legacy: `gemini-2.5-pro`, `gemini-2.5-flash`
- No Gemini 4 models. Pin a 3.x model: 2.5-pro is weak.

## Features
- Subagents: built-in codebase_investigator and generalist. Project agents load only in trusted folders.
- Web: google_web_search and web_fetch tools.
- Skills: `gemini skills install|link|enable|disable`. Locations are ~/.gemini/skills and ~/.agents/skills; ~/.agents wins on a name clash.
- Extensions: `gemini extensions ...`. Hooks: `gemini hooks migrate` imports Claude Code hooks.
- Local Gemma routing: `gemini gemma setup|start|status`.
- Multimodal input via `@path` in the prompt (docs; not tested headless).

## Quota (geminicli.com quota page, updated 2026-06-18)
- Requests per user per day:
  - Code Assist Standard: 1500
  - Code Assist Enterprise: 2000
  - Free API key: 250, Flash only
- Paid API keys and Vertex are billed per token.
- **No headless way to inspect quota.** Watch for quota errors (exit 1) instead.

## Strengths
- Measured: Gemini 3.5 Flash and 3.1 Pro Preview score 67.42% on Terminal-Bench 2.0 (#4-5, Terminus 2 harness; vals.ai, 2026-06-04).
- Opinion: clean scriptable JSON, distinct exit codes, Google Search grounding, and a cheap Flash tier.

## Weaknesses
- Measured: individual users were cut off on 2026-06-18 (Google Developers Blog, 2026-05-19).
- Measured: no Gemini 4 support (geminicli.com docs notice).
- Measured: gemini-2.5-pro scores 30.34% on Terminal-Bench 2.0 (vals.ai, 2026-06-04).

## When to delegate
- Use it for quick read-only code questions or web-grounded lookups, and only when the account is an API key or enterprise account.
- Otherwise route Google work to `agy`.

## Gotchas
- Broken extension dirs print warnings to stderr. Parse stdout only.
- Untrusted folder: project settings and agents are skipped silently.

Docs: https://geminicli.com/docs/cli/headless/ · https://geminicli.com/docs/resources/quota-and-pricing/ · https://developers.googleblog.com/en/an-important-update-transitioning-gemini-cli-to-antigravity-cli/
