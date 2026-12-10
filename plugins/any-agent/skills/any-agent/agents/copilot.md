# GitHub Copilot CLI (`copilot`, GitHub (Microsoft))

Checked 1.0.119 on 2026-12-09. Callable: `any-agent ask copilot --mode chat -- "..."`.
Routing: hard-bugfix #2, code-review #2, terminal-ops #1.

## Strengths
- Widest frontier model catalog under one GitHub subscription: Claude 5.5/Fable 5.2/Mythos 5.2, GPT-6.2 Astra/Sol, Gemini 4 Carbon/Neon/Hydrogen, Grok 4.7, Kimi K3, MAI-Code-2, plus Copilot Fusion (#1 Terminal-Bench 4.1 a…
- Best GitHub integration: built-in GitHub MCP server, /delegate to the cloud agent for PRs, and gists and remote sessions. (documented, 2026-11)
- Non-interactive image/document input via `--attachment` and detailed per-run usage via `--usage-output-file`. (documented, 2026-12)

## Weaknesses
- Allowances are small for heavy agent use: Pro gives 1,500 AI credits ($15 of tokens) per month. (documented, 2026-11)
- Command sandbox (`--sandbox`) is off by default; shell commands run with full user access unless opted in. (documented, 2026-12)
- Occasional transient exit-1 flakes in headless runs; stderr appends generic retry bullet lines after the real error. (measured, 2026-11)

## Models
- `auto` (default): Copilot picks the model. `--auto-tier <preference>` steers it (1.0.119); Copilot Fusion router confirmed in CLI (`--model fusion` + `--fusion-tier standard|high|…
- `claude-sonnet-5.5, claude-sonnet-5, claude-fable-5.2, claude-fable-5.1, claude-fable-5, claude-opus-5.5, claude-opus-4.8, claude-opus-4.8-fast, claude-sonnet-4.6, claude-haiku-5.…
- `gpt-6.2-sol, gpt-6.2-astra, gpt-6.1-sol, gpt-6.1-terra, gpt-6-sol, gpt-6-luna, gpt-6-astra, gpt-5.6-sol, gpt-5.6-luna, gpt-5.3-codex`: OpenAI models — now includes gpt-6.2-sol, g…
- `gemini-4-neon, gemini-4-hydrogen, gemini-4-carbon, gemini-4-argon, gemini-3.8-flash`: Google models — full Gemini 4 family added [local help config 1.0.119]
- `grok-4.7, grok-4.6, kimi-k3, mai-code-2, mai-code-2-flash, mai-code-1.1-flash`: xAI, Moonshot and Microsoft MAI-Code-2 models [local help config 1.0.119]
- flags: model `--model <id|auto> [local]; env COPILOT_MODEL [docs]; --context default|long_con…`; effort `--reasoning-effort none|minimal|low|medium|high|xhigh|max [local]`

## Unique powers
- Multi-vendor model catalog in one CLI (Claude, GPT, Gemini, Grok, Kimi, MAI) plus `auto` routing [local]
- GitHub-native: built-in GitHub MCP server, /delegate to the cloud coding agent (opens a PR), --share-gist, --remote control from GitHub web and mobile [local]
- --fleet parallel subagents; autopilot mode with a continue cap [local]
- --acp runs as an Agent Client Protocol server [local]
- `copilot workflow run` dynamic workflows with a JSONL workflow.result record and documented exit codes 0/1/2/130 [docs]

## Quota and limits
- plans: Usage-based AI credits (1 credit = $0.01). Pro $10/mo = 1,000 base + 500 flex = 1,500 credits; Pro+ $39/mo = 3,900 + 3,100 = 7,000; Max $100/mo = 10,000 + 10,000 = 20,000. Credits reset on the 1st of each month at 00:00 UTC and do not roll over. Annual…
- rate limits: Per-model, weekly and integration rate limits exist. Config `continueOnAutoMode` switches to `auto` when a limit is hit [local help config].
- how to inspect headless: Remaining premium requests readable via `gh api /copilot_internal/user` (undocumented endpoint used by `any-agent usage`). Per-run usage: `--usage-output-file <file>` writes final usage JSON (AI credits, premium requests, tokens per m…
- budget flags: ["--max-ai-credits <n> (soft cap per response; minimum 30; resets per user message) [local + docs]","--max-autopilot-continues <n> [local]"]

## Pricing
- Code completions and next-edit suggestions are not billed in credits. Credits are charged per token processed in both interactive and -p use. Copilot Fusion has a 30% promotional discount on underlying model costs through 2026-12-31. Additional-usage budgets can be set [docs]. /model shows per-token costs [local].

## Live tests (newest last)
- chat/read pass. Each call = 1 premium request regardless of size; default model was claude-sonnet-5.x. (live, 2026-11-25)
- Remaining premium requests are readable with `gh api /copilot_internal/user` (quota_snapshots.premium_interactions: remaining/entitlement, reset date); `any-agent usage` shows them. Undocumented endpoint, may change. (live, 2026-11-25)
- As host: ran any-agent and the nested call answered, but its summary first misquoted the inner JSON (invented a field) and then corrected itself: check relayed numbers. (live, 2026-11-26)
- --resume works. (live, 2026-11-26)
- write mode passed in a temp git folder (created the file, 15 s, 1 premium request). (live, 2026-11-26)
- Mini eval (6 one-line checkable tasks: math, code-reading, debugging, tokenization, knowledge, extraction): 5/6 correct, 4/6 answer-only as asked, 1 failed, median 36.7s. Missed arith: "ERROR copilot finished with exit code 1 (exit 1: • If the ". Too small to rank agents; a smoke check only (live, 2026-11-26)

## Gotchas
- Without --allow-all-tools or --allow-tool patterns, every tool needing approval is DENIED in -p, so the agent cannot edit or run shell. Choose permissions deliberately.
- Add --no-ask-user for headless runs so the agent does not stall on clarifying questions [local + docs].
- -p exits non-zero only when interrupted or the final response is completely empty. Parse result.exitCode and session.error/error events too [docs + clis.ts].
- --disable-builtin-mcps is the clis.ts no-tools lever. It removes the GitHub MCP servers but NOT shell/write; those stay denied only because nothing is approved.
- Classic ghp_ PATs are rejected; use a fine-grained PAT with 'Copilot Requests' or OAuth login.
- Billing moved to AI credits. clis.ts reads usage.premiumRequests (legacy); confirm the field name on a credit-billed account before relying on it.
- Auto-update downloads new binaries at launch. Pin with --no-auto-update for reproducibility.
- AGENTS.md and custom instructions load by default; --no-custom-instructions disables them.

## Raw headless argv
`copilot --prompt=<prompt> --output-format json --no-ask-user --model=<model>`

More: https://docs.github.com/en/copilot/reference/copilot-cli-reference/cli-programmatic-reference · https://docs.github.com/en/copilot/reference/copilot-cli-reference/cli-command-reference · https://docs.github.com/en/copilot/how-tos/copilot-cli/automate-copilot-cli/run-cli-programmatically · full notes in research/copilot.md (repo).
