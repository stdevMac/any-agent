# GitHub Copilot CLI (`copilot`, GitHub (Microsoft))

Checked 1.0.92 on 2026-11-25. Callable: `any-agent ask copilot --mode chat -- "..."`.
Routing: hard-bugfix #2, code-review #2, terminal-ops #1.

## Strengths
- It gives the widest model choice of any of the three CLIs, including frontier Claude and GPT models, under one GitHub subscription. (documented, 2026-11)
- It has the best GitHub integration: built-in GitHub MCP server, /delegate to the cloud agent for PRs, and gists and remote sessions. (documented, 2026-11)
- Claude Opus 5.5 (available through Copilot) leads LMArena WebDev, so Copilot can reach top frontend models without an Anthropic account. (opinion (model is measured, harness is not), 2026-10)

## Weaknesses
- Copilot CLI has no entries on Terminal-Bench 2.1, so the harness quality is unmeasured against Claude Code and Codex CLI. (measured (absence), retriev)
- Allowances are small for heavy agent use: Pro gives 1,500 AI credits ($15 of tokens) per month. (documented, 2026-11)
- The command sandbox is experimental and off by default; shell commands run with full user access. (documented, 2026-11)
- Newest OpenAI models lag: there is no gpt-6.2-* in the catalog while Codex already ships them. (documented, 2026-11)

## Models
- `auto` (default): Copilot picks the model. --auto-tier efficiency|balance|intelligence steers it [local]
- `claude-sonnet-5.5, claude-sonnet-5, claude-fable-5.1, claude-fable-5, claude-opus-5.5, claude-opus-5, claude-opus-4.8, claude-opus-4.8-fast, claude-sonnet-4.6, claude-haiku-4.5`:…
- `gpt-6.1-sol, gpt-6-sol, gpt-6-luna, gpt-6-astra, gpt-5.6-sol, gpt-5.6-terra, gpt-5.6-luna, gpt-5.5, gpt-5.4, gpt-5.4-mini, gpt-5.3-codex, gpt-5-mini`: OpenAI models. No gpt-6.2-*…
- `gemini-3.8-flash, gemini-3.7-flash, grok-4.6, grok-4.5, kimi-k3, mai-code-1.1-flash`: Google, xAI, Moonshot and Microsoft models [local help config]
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
- how to inspect headless: --usage-output-file <file> writes final usage statistics as JSON (shape unverified) [local]. The JSONL result event carries usage (premiumRequests per clis.ts). Remaining allowance is NOT exposed headlessly; use /usage, /statusline qu…
- budget flags: ["--max-ai-credits <n> (soft cap per response; minimum 30; resets per user message) [local + docs]","--max-autopilot-continues <n> [local]"]

## Pricing
- Code completions and next-edit suggestions are not billed in credits. Credits are charged per token processed in both interactive and -p use. Additional-usage budgets can be set [docs]. /model shows per-token costs [local].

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
