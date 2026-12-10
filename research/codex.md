# OpenAI Codex CLI (`codex`) — delegation card

Checked codex-cli 0.171.0 locally (upstream 0.175.0 released 2026-12-09) on 2026-12-09. Flags were seen in local `codex --help`, `codex exec --help` or `codex debug models`, or in docs at learn.chatgpt.com/docs (developers.openai.com/codex redirects there).
Full data is in `codex.json`.

## Delegate here when
- The work is terminal-heavy: debugging, builds, shell-driven fixes, long autonomous runs. Codex CLI + GPT-6 Astra is **#1 on Terminal-Bench 2.1 (87.4%)**.
- You want a **safe default**: `codex exec` runs in a read-only sandbox unless you widen it.
- You need non-interactive code review: `codex review --uncommitted | --base BRANCH | --commit SHA`.
- You need very large context: 500k on gpt-6.2-sol (max 872k), or local OSS models (`--oss --local-provider ollama|lmstudio`).

## Look elsewhere when
- You need a per-run spend cap or a headless quota check: Codex has neither.
- Plus-tier user on the flagship model: about 17-180 messages per 5-hour window.
- UI-polish work: Claude Opus 5.5 leads WebDev Arena (Oct 2026); evidence is mixed.

## Headless call
```
codex exec --json --sandbox read-only -m gpt-6.2-sol -- "<prompt>"
```
- `-` reads the prompt from stdin. Piped stdin plus a prompt argument becomes a `<stdin>` context block.
- Without `--json`, only the final message goes to stdout and progress goes to stderr.
- `-o FILE` writes the last message to a file. `--output-schema FILE` gives a JSON-Schema-constrained answer.
- JSONL events:
  - `thread.started{thread_id}`, `turn.started`.
  - `item.started` / `item.completed{item{id,type,...}}`. Item types: agent_message, reasoning, command execution, file change, MCP tool call, web search, plan update.
  - `turn.completed{usage{input_tokens,cached_input_tokens,output_tokens,reasoning_output_tokens}}`.
  - `turn.failed{error}`, `error{message}`.
- The answer is the last `item.completed` whose type is `agent_message`.
- It must run inside a git repo; otherwise pass `--skip-git-repo-check`.

## Sandbox and approvals
| Goal | Flags |
|---|---|
| Read-only (the default) | `--sandbox read-only` |
| Edit the workspace | `--sandbox workspace-write` (+ `--add-dir DIR` for extra roots) |
| Auto-review approvals | `--approve-for-me` (uses workspace-write) |
| Never ask | `-c approval_policy="never"` |
| Full access (throwaway box only) | `--sandbox danger-full-access` or `--dangerously-bypass-approvals-and-sandbox` |

- `-a/--ask-for-approval` and `--search` are **top-level `codex` flags and are absent from `codex exec --help`**. In exec, use `-c` overrides.
- `--full-auto` is gone, per the docs.
- There is no hard no-tools flag (the clis.ts comment still holds). Read-only sandbox is the closest option.
- Project config and project MCP servers load only in trusted projects (`--trust`).
- For reproducible runs: `--ignore-user-config` and `--ignore-rules`.

## Models and effort
- From `codex debug models` (local 0.171.0 catalog):
  - `gpt-6.2-sol`: priority 1, "fast go-to"; 500k CLI ctx (max 872k; 1.05M API), default effort **medium**, API $2/$10 per M.
  - `gpt-6.2-astra`: "most capable"; 272k CLI ctx (max 872k; 1.05M API), default effort **low**, API $8/$40 per M.
  - `gpt-6.1-terra`: vision and computer use; 500k CLI ctx, default effort **low**.
  - `gpt-6.1-sol`, `gpt-6-astra`, `gpt-6-sol`.
  - `gpt-6-luna`: cheap and fast.
  - Legacy: `gpt-5.6-*` (`gpt-5.5` removed; OpenAI API `gpt-5*` shuts down 2026-12-11).
  - Hidden: `gpt-reserve`, `codex-auto-review`.
- **No effort flag.** Use `-c model_reasoning_effort="high"` (note: upstream 0.175.0 deprecated `-c` outside recognized legacy keys; `model_reasoning_effort` still works, monitor future releases).
  - Levels: low, medium, high, xhigh, max, and `ultra` ("maximum reasoning with automatic task delegation").
  - `ultra` is not available on the luna models.
- `-p/--profile NAME` selects a config profile. `-c key=value` overrides any config.toml key.
- `--enable/--disable FEATURE` toggles features.

## Sessions and worktrees
- `codex exec resume <SESSION_ID> [PROMPT]` or `codex exec resume --last [PROMPT]`. `--all` searches all cwds. `codex exec fork` also exists.
- Put `-C`, `--sandbox` and `--add-dir` **before** `resume` to override what the session saved.
- `--ephemeral` skips writing the rollout, so the run cannot be resumed.
- `--worktree` works on exec and resume. `-C/--cd DIR` sets the directory.

## Extensibility
- **MCP**: `codex mcp add NAME (--url URL | -- CMD...) [--env K=V] [--bearer-token-env-var V] [--oauth-...]`. Also list/get/remove/login/logout.
  - A server marked `required = true` that fails to start aborts the run.
- **Plugins**: `codex plugin add|list|remove|marketplace`. `codex agents` handles agents. AGENTS.md holds instructions.
- **Web search**: config `web_search = cached|indexed|live|disabled`; the default is cached. `--search` (top level) makes it live.
- **Images**: `-i/--image FILE...`.
- **Other**: `codex exec --cloud` (replaced legacy `codex cloud` / `codex apply` in upstream 0.175.0), `app-server` / `exec-server` for embedding, `codex sandbox` to run a command sandboxed.

## Auth and quota
- Login check (free): `codex login status`, which prints "Logged in using ChatGPT" or "Not logged in".
- Login methods: `codex login`, `--device-auth`, `--with-api-key` (stdin), `--with-access-token`. For one run, set `CODEX_API_KEY=... codex exec ...` inline only.
- **Never read `~/.codex/auth.json`**; the docs say to treat it like a password.
- Plans: ChatGPT Free, Go, Plus, Pro, Business, Edu and Enterprise. API-key use is billed at API rates.
- Limits:
  - 5-hour windows on Plus and Business. Pro currently has none.
  - Weekly limits may apply. Cloud tasks cost more.
  - Credits extend usage.
- **No headless remaining-quota view.** Use `/status` (interactive) or the dashboard at chatgpt.com/codex/settings/usage.
- JSONL gives only per-turn token usage.
- No budget flag. The Fast service tier on gpt-6.2-sol doubles speed and uses more of the allowance.

## Evidence
| Claim | Kind | Source (date) |
|---|---|---|
| TB 2.1 #1: Codex CLI + GPT-6 Astra at 87.4%; + GPT-5.5 at 83.2% | measured | snorkel.ai/leaderboard/terminal-bench-2-1 (entries 2026-09-03 / 04-23) |
| Top named CLI agent on TB 2.0 (82.2%, GPT-5.5) | measured (third-party) | ssojet.com/blog/best-cli-coding-agents-ranked (2026-06-07) |
| Plus 5-hour window: GPT-6.2 Sol about 17-180 msgs | documented | learn.chatgpt.com/docs/pricing (2026-11-25) |
| No standardized SWE-bench Pro entry for GPT-6.x | measured (absence) | morphllm.com/swe-bench-pro (Oct 2026) |

Docs: learn.chatgpt.com/docs/{non-interactive-mode, pricing, config-file/config-basic}
