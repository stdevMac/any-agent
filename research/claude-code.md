# Claude Code (`claude`) — delegation card

Checked 2.1.335 on 2026-12-09. Flags were seen in local `--help` or in official docs at code.claude.com.
Full data is in `claude-code.json`.

## Delegate here when
- The task is frontend/UI, refactors, or long multi-step agentic work. Opus 5.5 is #1 on LMArena WebDev (1807, Oct 2026). Claude Code + Fable 5 scores 83.8% on Terminal-Bench 2.1 (#2).
- You need **structured output** (`--json-schema`), a **hard dollar cap** (`--max-budget-usd`), or fine-grained permission modes.
- You want a reproducible, hermetic run (`--bare`, which needs an API key).

## Look elsewhere when
- Raw terminal-task success matters most: Codex CLI + GPT-6 Astra scores 87.4% on TB 2.1.
- The user is subscription-only and you want no-hooks hermetic mode: `--bare` refuses OAuth.

## Headless call
```
claude -p --output-format json --model sonnet -- "<prompt>"
```
- Output is one JSON object: `{type:"result", subtype, is_error, result, session_id, total_cost_usd, usage, modelUsage, permission_denials, structured_output?}`.
- **Success = exit 0 AND is_error false.** subtype can be "success" on a failed turn.
- Streaming: `--output-format stream-json --verbose`, plus `--include-partial-messages` for text deltas.
- Events include `system/init`, `system/api_retry` (rate_limit / billing_error), `permission_denied` and `result`.
- stdin is read too, capped at 10MB.

## Permissions (important since v2.1.302)
`-p` starts in **Manual** mode, so unapproved tool prompts are denied. Pick a mode:

| Goal | Flags |
|---|---|
| Answer only, no tools | `--restricted --tools "" --strict-mcp-config` (clis.ts recipe) |
| Read/plan only | `--permission-mode plan` |
| Allow edits | `--permission-mode acceptEdits` or `--allowedTools "Edit,Write,Bash(npm test:*)"` |
| Model-judged auto | `--permission-mode auto` |
| Everything (sandboxed box only) | `--dangerously-skip-permissions` / `--permission-mode bypassPermissions` |

- Without `--bare`, `-p` runs project hooks and `.mcp.json` servers even in untrusted folders.
- There is no `--sandbox` flag. For isolation use `-w/--worktree`, `--cloud`, or a container.

## Models and effort
- `--model` takes an alias or a full ID:
  - `default` = Opus 5.5 on all plans ($4/$20 per M API).
  - `opus` (`claude-opus-5-5`) and `best` (= opus).
  - `sonnet` (`claude-sonnet-5-5`, $2/$10), `haiku` (`claude-haiku-5-5`, $0.10/$0.50 <=100k).
  - `fable` (`claude-fable-5-2`, $8/$40), `opusplan`, and `claude-mythos-5-2` (verified orgs).
- Native 1M context is built into all 5.x models (the legacy `[1m]` suffix is not needed).
- Deprecations: `claude-sonnet-4-5-20250929` retired 2026-11-30 (returns 404); `claude-opus-4-5` deprecated 2026-11-23 (retires 2027-01-22).
- `--fallback-model a,b` sets a fallback chain.
- `--effort low|medium|high|xhigh|max`. The default is medium on the 5.5-generation models.
- **Fable may bill usage credits with no consent prompt in -p.** Pin `--model` explicitly.
- Cost guidance from the docs: Sonnet for most work; Haiku for cheap subagents.

## Sessions and worktrees
- `-c/--continue` resumes the latest session in this cwd. `-r/--resume <id|name>` and `--fork-session` also work.
- `--session-id <uuid>` presets the id. `-n/--name` names the session. `--no-session-persistence` skips saving it.
- `-w/--worktree [name]` and `--tmux`. Background and cloud: `--bg`, `--cloud`, `--teleport`, `--remote-control`.

## Extensibility
- **MCP**: `claude mcp add [-s local|user|project] [-t stdio|sse|http] [-e K=V] [-H hdr] <name> <cmd|url> [args]`.
  - Per run: `--mcp-config <file|json>` plus `--strict-mcp-config`.
  - `claude mcp serve` exposes Claude Code itself over MCP.
- **Skills and plugins**: SKILL.md folders in `~/.claude/skills` and `.claude/skills`. Manage plugins with `claude plugin install|list|...`.
  - Per run: `--plugin-dir` and `--plugin-url`. `--disable-slash-commands` turns skills off.
- **Subagents**: `.claude/agents`, or per run `--agents '<json>'`. `--agent <name>` runs the main thread as an agent. `claude agents --json` lists them.
- **Tools**: WebSearch and WebFetch are built in. `--chrome` adds browser control, `--file` attaches files, `--add-dir` grants extra dirs.
- **Prompts**: `--system-prompt` and `--append-system-prompt`. `--settings` and `--setting-sources` control config.

## Auth and quota
- Login check (free): `claude auth status --json`, which returns `{loggedIn, authMethod, apiProvider, ...}`.
- Login methods: `claude auth login --claudeai|--console|--sso`, `ANTHROPIC_API_KEY`, `claude setup-token`, and Bedrock / Google Cloud / Foundry.
- Plans: Pro, Max, Ultra, Team and Enterprise use a 5-hour window plus a weekly window, plus model-family limits. Usage credits extend past the limit.
- **No headless quota readout.** `/usage` is interactive only.
- In `-p`, `total_cost_usd` and `modelUsage` are client-side list-price estimates. A resumed session reports a cumulative cost.
- Detect a hit limit from `system/api_retry` with category `rate_limit` or `billing_error`, or from the error text in `result`.
- Budget: `--max-budget-usd <n>` (print mode only).

## Gotchas
- Always put `--` before the prompt.
- Older builds with `--verbose --output-format json` print an event array; clis.ts handles both shapes.
- Background work in `-p` waits up to a 10-minute cap (`CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS`). SIGTERM exits 143.
- Since v2.1.335, `acceptEdits` requires explicit allow rules for `mv` commands in headless/background runs.
- Additional headless safety/hygiene flags: `--permission-prompts none`, `--safe-mode`, `--no-session-persistence`.
- The docs say `--bare` will become the default for `-p`. Scripts that rely on CLAUDE.md or hooks should keep them explicit.

## Evidence
| Claim | Kind | Source (date) |
|---|---|---|
| TB 2.1: Claude Code + Fable 5 scores 83.8%; + Opus 4.8 scores 78.9% | measured | snorkel.ai/leaderboard/terminal-bench-2-1 (entries Jun/May 2026) |
| WebDev Arena #1: Opus 5.5 (Max), 1807 | measured (third-party snapshot) | developersdigest.tech/benchmarks/lmarena (2026-10-17) |
| SWE-bench Pro: Opus 5.5 at 89.9% | vendor-reported | benchlm.ai/benchmarks/swe-bench-pro (Oct 2026) |
| -p Manual mode; hooks run in untrusted dirs | documented | code.claude.com/docs/en/headless (2026-11-25) |

Docs: code.claude.com/docs/en/{headless, cli-reference, model-config, costs}
