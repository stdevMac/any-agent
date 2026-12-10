# Cline CLI (`cline`, Cline Bot Inc.)

Checked 3.0.75 (npm latest, published 2026-11-21) on 2026-11-25. Callable: `any-agent ask cline --mode chat -- "..."`.

## Strengths
- Well-specified NDJSON event stream with usage, cost and session id (measured, 2026-11)
- Provider-agnostic: any provider via -P/-k/-m (measured, 2026-11)

## Weaknesses
- No built-in shell command allow/deny list; must use PreToolUse hook (measured, 2026-11)
- Auto-approve defaults to true for prompt runs (yolo by default) - risky for unattended use (measured, 2026-11)
- Flag surface changed across versions (-y/--yolo vs --auto-approve) - docs disagree (opinion, 2026-11)

## Models
- `provider default` (default): Use -P/--provider <id> and -m/--model <model-id>; model ids depend on provider (cline provider default). Bundled or live catalog.
- flags: model `-m / --model <model-id> (with -P/--provider <id>)`; effort `--thinking <none|low|medium|high|xhigh> (bare flag = medium)`

## Unique powers
- Agent teams with team_event stream and aggregateUsage
- Background hub daemon (-z/--zen, `cline hub`, dashboard) and scheduled agents (`cline schedule`)
- Messaging connectors: `cline connect telegram|slack|discord|gchat|whatsapp|linear`
- ACP mode (--acp) for editor integration; Kanban app (--kanban)
- Per-run cost estimate in JSON run_result

## Quota and limits
- plans: ["BYO API key (provider billing)","Cline provider account / ClinePass"]
- how to inspect headless: Per-run only: run_result.usage.totalCost / token counts in --json output. No account-quota command documented.
- budget flags: ["-t / --timeout <seconds>","--retries <count> (consecutive mistakes before exit, default 3)"]

## Pricing
- CLI is free/open source; cost is provider token pricing (or Cline account credits).

## Gotchas
- `cline "task"` in a TTY opens interactive mode; headless is triggered by --json, -y/--yolo, piped stdin or redirected stdout.
- Prompt runs auto-approve everything by default; pass --auto-approve false or --plan to restrict.
- Errors are emitted on stderr even in --json mode.
- Timeout (-t) exits code 1 with an error line.
- `cline doctor fix` kills running Cline processes.

## Raw headless argv
`cline --json --auto-approve true -t 600 Summarize this changelog`

More: https://docs.cline.bot/cli/cli-reference.md · https://docs.cline.bot/cline-cli/getting-started.md · https://docs.cline.bot/cline-cli/three-core-flows.md · full notes in research/others.md (repo).
