# GitHub Copilot CLI (`copilot`) — delegation card

Checked 1.0.119 on 2026-12-09. Flags were seen in local `copilot --help` and `copilot help <topic>`, or in docs.github.com.
Full data is in `copilot.json`.

## Delegate here when
- The user has a Copilot subscription and wants frontier multi-vendor models under one login: Claude (Fable 5.2, Opus 5.5, Sonnet 5.5, Haiku 5.5, Mythos 5.x), OpenAI (GPT-6.2 Astra/Sol, GPT-6.1 Terra), Gemini 4 (Carbon/Neon/Hydrogen/Argon), Grok 4.7, Kimi K3, MAI-Code-2, plus `auto` and **Copilot Fusion** (#1 Terminal-Bench 4.1 at 71.2%).
- The task is GitHub-centric: issues, PRs and Actions through the built-in GitHub MCP server. `/delegate` hands off to the cloud agent, which opens a PR.
- You want parallel fan-out (`--fleet`) or a bounded autopilot (`--autopilot --max-autopilot-continues N`).

## Look elsewhere when
- The run is long or heavy on Pro: only 1,500 AI credits ($15 of tokens) per month.
- You need an OS sandbox enabled by default: `--sandbox` is now in `--help`, but off unless passed.

## Headless call
```
copilot --prompt="<prompt>" --output-format json --no-ask-user --model=<id>
```
- The output is JSONL. Per clis.ts (verified Nov 2026):
  - `assistant.message{data{content,model}}`.
  - `result{sessionId, exitCode, usage{premiumRequests}}`.
  - Plus `session.error` and `error`.
- `premiumRequests` is the legacy-billing field. The AI-credit usage field name is **unverified**.
- `--usage-output-file FILE` writes the final usage stats as JSON; the shape is unverified.
- `-s/--silent` prints only the response text, without metadata. `--stream on|off` toggles token streaming.
- `-p` exits non-zero only on interrupt or a completely empty answer. Also parse `exitCode` and the error events.
- Piped stdin is used only when `-p` is absent.
- `--attachment FILE` attaches an image or document (non-interactive only).

## Permissions
In `-p`, any tool that needs approval is **denied** unless pre-approved. The help says `--allow-all-tools` is "required for non-interactive mode".

| Goal | Flags |
|---|---|
| Answer only | no allow flags + `--disable-builtin-mcps` (clis.ts recipe) |
| Plan only | `--plan` or `--mode plan` |
| Scoped | `--allow-tool 'shell(git:*)' --allow-tool 'write(src/**)' --allow-url <u>` |
| Deny specific | `--deny-tool ...`, `--excluded-tools`, `--available-tools` |
| Model-judged | `--assisted-approval` (experimental; needs `--experimental`) |
| Everything | `--allow-all-tools` (env COPILOT_ALLOW_ALL=true), or `--allow-all` / `--yolo` (tools + paths + urls) |

- Always add `--no-ask-user` so the agent does not stall on clarifying questions.
- `--secret-env-vars` masks secrets.
- `--sandbox` and `--trust-folder` are now official flags in 1.0.119 `--help`. `--worktree` is still not in the options list; use `-C DIR` instead.

## Models and effort
- `--model <id|auto|fusion>` (env COPILOT_MODEL). `--auto-tier <preference>` steers `auto` in 1.0.119; Copilot Fusion CLI rollout adds `--model fusion` + `--fusion-tier standard|high|max` (30% promo discount through 2026-12-31).
- `--context default|long_context`.
- `--reasoning-effort none|minimal|low|medium|high|xhigh|max`.
- Catalog, from `copilot help config` (1.0.119):
  - Anthropic: `claude-fable-5.2`, `claude-fable-5.1`, `claude-fable-5`, `claude-opus-5.5`, `claude-opus-4.8(-fast)`, `claude-sonnet-5.5`, `claude-sonnet-5`, `claude-sonnet-4.6`, `claude-haiku-5.5`, `claude-haiku-4.5`, `claude-mythos-5`, `claude-mythos-5.1`, `claude-mythos-5.2`.
  - OpenAI: `gpt-6.2-sol`, `gpt-6.2-astra`, `gpt-6.1-sol`, `gpt-6.1-terra`, `gpt-6-astra`, `gpt-6-sol`, `gpt-6-luna`, `gpt-5.6-sol`, `gpt-5.6-luna`, `gpt-5.3-codex`.
  - Google: `gemini-4-neon`, `gemini-4-hydrogen`, `gemini-4-carbon`, `gemini-4-argon`, `gemini-3.8-flash`.
  - Others: `grok-4.7`, `grok-4.6`, `kimi-k3`, `mai-code-2`, `mai-code-2-flash`, `mai-code-1.1-flash`.
- Config `continueOnAutoMode` switches to `auto` when rate-limited.

## Sessions
- `-r/--resume [id|prefix|name]`, `--continue`, `--session-id`, `-n/--name`, `--connect`.
- The `-p` exit summary prints a `copilot --resume=SESSION-ID` hint.
- `--share [path]` and `--share-gist` export transcripts.

## Extensibility
- **MCP**: `copilot mcp add <name> -- <cmd...>` or `copilot mcp add --transport http|sse <name> <url>`, with `--env`, `--header`, `--tools`, `--timeout`.
  - Per run: `--additional-mcp-config`, `--enable-mcp-server`, `--disable-mcp-server`.
  - Config files: `~/.copilot/mcp-config.json`, `.mcp.json`, `.github/mcp.json`.
  - GitHub MCP tool control: `--enable-all-github-mcp-tools`, `--add-github-mcp-toolset`, `--add-github-mcp-tool`.
- **Skills**: SKILL.md folders in `.github/skills`, `.agents/skills` and **`.claude/skills`** (shared with Claude Code), plus `~/.copilot/skills` and `~/.agents/skills`.
- **Plugins**: `copilot plugin` (default marketplace github/awesome-copilot) and `--plugin-dir`.
- **Agents**: `--agent` and `.github/agents`. Per-subagent model and effort via config `subagents.agents.<name>`.
- **Instructions**: AGENTS.md loads by default; `--no-custom-instructions` disables it.
- **Other**: `--acp` runs an Agent Client Protocol server. `copilot workflow run` emits a JSONL `workflow.result` and exits 0/1/2/130.
- **Web**: a web-fetch tool gated by `url(...)` permissions. No search flag was seen.

## Auth and quota
- **No login-status command.** Do not probe with a prompt; it spends credits. Check whether a token env var is set: COPILOT_GITHUB_TOKEN > GH_TOKEN > GITHUB_TOKEN.
- Classic `ghp_` PATs are rejected. Use a fine-grained PAT with the "Copilot Requests" permission, or `copilot login`.
- BYOK: `COPILOT_PROVIDER_BASE_URL/TYPE/API_KEY`.
- Billing is in AI credits (1 credit = $0.01), reset on the 1st of each month UTC, with no rollover:
  - Pro: 1,500 credits.
  - Pro+: 7,000 credits.
  - Max: 20,000 credits.
- Annual Pro/Pro+ subscribers stay on legacy premium requests until renewal.
- Completions are not billed.
- **Remaining quota:** readable via `gh api /copilot_internal/user` (undocumented endpoint used by `any-agent usage`); `/usage` and `/statusline quota` are interactive. Per-run usage comes from `session.usage_checkpoint` (`totalNanoAiu`), the result event, or `--usage-output-file`.
- Budget: `--max-ai-credits N` is a soft cap per response (minimum 30).
- Pin the binary with `--no-auto-update` for reproducible runs.

## Evidence
| Claim | Kind | Source (date) |
|---|---|---|
| No Copilot CLI entries on Terminal-Bench 2.1 | measured (absence) | snorkel.ai/leaderboard/terminal-bench-2-1 (retrieved 2026-11-25) |
| Pro 1,500 / Pro+ 7,000 / Max 20,000 credits | documented | docs.github.com/en/copilot/concepts/billing-and-usage/individuals/billing |
| Multi-vendor catalog, GitHub MCP, /delegate | documented | local `copilot help config`, `--help` (1.0.92) |
| Sandbox experimental, off by default | documented | local `copilot help sandbox` (1.0.92) |

Docs: docs.github.com/en/copilot/reference/copilot-cli-reference/{cli-programmatic-reference, cli-command-reference}
