# Claude Code (`claude`, Anthropic)

Checked 2.1.332 (Claude Code) on 2026-11-25. Callable: `any-agent ask claude --mode chat -- "..."`.
Routing: hard-bugfix #1, large-refactor #1, greenfield-app #1, frontend-ui-design #1, code-review #3, terminal-ops #2, long-context-reading #2, web-research #1, fast-cheap-edits #2, planning-architecture #1, multimodal-input #1, data-analysis #1, writing-docs #2, math-reasoning #2, privacy-local-models #4, best-of-n #2.

## Strengths
- Claude Code + Claude Fable 5 scores 83.8% +/-2.3 on Terminal-Bench 2.1 (#2 overall; best non-Codex harness). Claude Code + Opus 4.8 scores 78.9%. (measured, entries)
- Claude Opus 5.5 (Max) is #1 on LMArena WebDev / Code Arena at 1807 Elo, which is strong for UI and frontend work. (measured, 2026-10)
- Claude Opus 5.5 reports 89.9% on SWE-bench Pro (vendor-reported; not a Scale standardized entry). (measured (vendor-reported), 2026-10)
- It has the richest headless controls of the three CLIs: JSON schema output, dollar budget cap, granular permission modes, bare mode, and a per-run agents and MCP config. (opinion, 2026-11)

## Weaknesses
- It trails Codex CLI + GPT-6 Astra (87.4%) on Terminal-Bench 2.1. (measured, 2026-09)
- Since v2.1.302, -p starts in Manual mode: tool permission prompts are denied unless pre-approved, so edits silently fail without --permission-mode or --allowedTools. (documented, 2026-11)
- Without --bare, -p runs project hooks and .mcp.json servers even in untrusted folders, which is a risk when delegating into unknown repos. (documented, 2026-11)
- Opus is the default on all plans and is the costliest model. Long sessions climb in usage fast; the docs recommend Sonnet for most tasks. (documented, 2026-11)

## Models
- `default` (default): Alias for the plan default. Opus 5.5 on Pro/Max/Ultra/Team/Enterprise/API; Microsoft Foundry defaults to Sonnet 4.5 [docs]
- `opus`: Alias for Opus 5.5 on the Anthropic API (claude-opus-5-5). `best` is also an alias for opus [docs]
- `sonnet`: Alias for Sonnet 5.5 on the Anthropic API. Cheaper; recommended by the docs for most coding tasks and for subagents [docs]
- `haiku`: Alias for Haiku 5.5 (claude-haiku-5-5) [docs]
- `fable`: Alias for Fable 5.2 (claude-fable-5-2). May bill to usage credits, and in -p mode it bills WITHOUT a consent prompt [docs]
- `opusplan`: Opus while planning, Sonnet while executing [docs]
- `sonnet[1m] / opus[1m]`: 1M-context variants. Native 1M context on Fable, Sonnet 5+, Haiku 5.5 and Opus 4.7+ [docs]
- `claude-fable-5-1, claude-fable-5, claude-opus-5, claude-opus-4-8, claude-opus-4-7, claude-opus-4-6, claude-opus-4-1, claude-sonnet-5, claude-sonnet-4-6, claude-sonnet-4-5-2025092…
- flags: model `--model <alias|full-id> [local]; --fallback-model <comma-separated list> [local]`; effort `--effort low|medium|high|xhigh|max [local]. The default is medium on the 5.5-ge…`

## Unique powers
- --json-schema gives validated structured output in result.structured_output [local + docs]
- --max-budget-usd hard-stops spend per -p run [local]
- --bare gives a reproducible scripted run: no hooks, plugins, CLAUDE.md or keychain; API key only. Docs say it will become the default for -p [docs]
- claude mcp serve exposes Claude Code as an MCP server [local]
- --cloud / --bg / --teleport hand work to background or cloud sessions [local]

## Quota and limits
- plans: Pro, Max, Ultra, Team (Standard/Premium seats), Enterprise; or Console API pay-per-token; or cloud providers. Team/Enterprise seats use a rolling 5-hour window plus a weekly window shared with Claude chat and Cowork. Usage credits extend usage past pla…
- rate limits: Subscription: session (5-hour) and weekly limits plus model-specific limits ('You've hit your Opus limit'). API: org TPM/RPM limits [docs].
- how to inspect notes: No headless quota or remaining-limit command was found. /usage (interactive) shows plan usage bars and a usage-credits row; the status line can show cost. In -p runs, total_cost_usd and modelUsage are client-side estimates at list price,…
- budget flags: ["--max-budget-usd <amount> (print mode only) [local]","--fallback-model <list> [local]"]

## Pricing
- Subscription pricing is at claude.com/pricing. Enterprise average is about $13 per developer per active day, $150-250 per month [docs costs page]. Fable may draw on usage credits silently in -p mode [docs model-config].

## Gotchas
- Always pass `--` before the prompt (clis.ts does this).
- Check is_error AND the exit code: subtype can read 'success' on a failed turn (clis.ts).
- stream-json requires --verbose. Older builds with --verbose and json print an array of events (clis.ts handles both).
- --bare ignores OAuth/keychain and needs ANTHROPIC_API_KEY, so it is unusable for subscription-only users.
- Fable in -p bills usage credits without a consent prompt. Pin --model explicitly.
- --restricted --tools '' --strict-mcp-config is the clis.ts no-tools recipe; all three flags are confirmed in local 2.1.332 help.
- Background work in -p waits up to a 10-minute cap (CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS). SIGTERM exits 143 [docs].
- --no-session-persistence skips saving the session, so the run cannot be resumed [local].

## Raw headless argv
`claude -p --output-format json --model sonnet -- <prompt>`

More: https://code.claude.com/docs/en/headless · https://code.claude.com/docs/en/cli-reference · https://code.claude.com/docs/en/model-config · full notes in research/claude-code.md (repo).
