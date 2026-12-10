# Claude Code (`claude`, Anthropic)

Checked 2.1.335 (Claude Code) on 2026-12-09. Callable: `any-agent ask claude --mode chat -- "..."`.
Routing: hard-bugfix #1, large-refactor #1, greenfield-app #1, frontend-ui-design #1, code-review #3, terminal-ops #2, long-context-reading #2, web-research #1, fast-cheap-edits #2, planning-architecture #1, multimodal-input #1, data-analysis #1, writing-docs #2, math-reasoning #2, privacy-local-models #5, best-of-n #2.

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
- `default` (default): Alias for the plan default. Opus 5.5 on Pro/Max/Ultra/Team/Enterprise/API [docs]
- `opus`: Alias for Opus 5.5 on the Anthropic API (`claude-opus-5-5`, 1M native ctx, $4/$20 per M). `best` is also an alias for opus [docs]
- `sonnet`: Alias for Sonnet 5.5 (`claude-sonnet-5-5`, 1M native ctx, $2/$10 per M). Recommended by the docs for most coding tasks and subagents [docs]
- `haiku`: Alias for Haiku 5.5 (`claude-haiku-5-5`, 1M native ctx, $0.10/$0.50 per M <=100k, $0.50/$2.50 >100k) [docs]
- `fable`: Alias for Fable 5.2 (`claude-fable-5-2`, 1M native ctx, $8/$40 per M). May bill to usage credits, and in -p mode it bills WITHOUT a consent prompt [docs]
- `claude-mythos-5-2`: Specialized counterpart to Fable 5.2 available to verified organizations [docs]
- `opusplan`: Opus while planning, Sonnet while executing [docs]
- `claude-fable-5-1, claude-fable-5, claude-opus-5, claude-opus-4-8, claude-opus-4-7, claude-opus-4-6, claude-sonnet-5, claude-sonnet-4-6, claude-haiku-4-5`: Full pinnable IDs (nati…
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
- API list rates (Dec 2026, per 1M in/out): Fable 5.2 $8/$40, Opus 5.5 $4/$20, Sonnet 5.5 $2/$10, Haiku 5.5 $0.10/$0.50 (<=100k) or $0.50/$2.50 (>100k); prompt cache reads $0.01-$0.20; Batch API 50% off. Subscription pricing at claude.com/pricing. Fable may draw on usage credits silently in -p mode [docs].

## Live tests (newest last)
- `claude -p` run from inside the Claude desktop app's own session reported "Not logged in": the app authenticates its embedded session itself, so the standalone CLI needs its own `claude /login` before other agents can call it. (live, 2026-11-25)

## Gotchas
- Always pass `--` before the prompt (clis.ts does this).
- Check is_error AND the exit code: subtype can read 'success' on a failed turn (clis.ts).
- stream-json requires --verbose. Older builds with --verbose and json print an array of events (clis.ts handles both).
- --bare ignores OAuth/keychain and needs ANTHROPIC_API_KEY, so it is unusable for subscription-only users.
- Fable in -p bills usage credits without a consent prompt. Pin --model explicitly.
- --restricted --tools '' --strict-mcp-config is the no-tools recipe; all three flags are confirmed in local 2.1.335 help. Also supports `--permission-prompts none` and `--safe-mode`.
- Since v2.1.335, `acceptEdits` requires explicit allow rules for `mv` commands in headless/background runs.
- `claude-sonnet-4-5-20250929` retired 2026-11-30 (returns 404); `claude-opus-4-5` retires 2027-01-22.

## Raw headless argv
`claude -p --output-format json --model sonnet -- <prompt>`

More: https://code.claude.com/docs/en/headless · https://code.claude.com/docs/en/cli-reference · https://code.claude.com/docs/en/model-config · full notes in research/claude-code.md (repo).
