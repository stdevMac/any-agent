# Hermes Agent (`hermes`, Nous Research (MIT))

Checked Hermes Agent v0.23.1 (2026.9.24) stable (upstream v1.0.0 Olympus) on 2026-12-09. Callable: `any-agent ask hermes --mode chat -- "..."`.

## Strengths
- Rich scripting surface: one-shot, stream-json, usage report, run budget, worktree isolation (measured, 2026-11)
- Self-improving memory and skills across sessions (opinion, 2026-11)

## Weaknesses
- Loads user memory/AGENTS.md/skills by default, so runs are less reproducible unless --ignore-rules/--ignore-user-config is used (measured, 2026-11)
- stream-json event schema not documented in CLI help (measured, 2026-11)

## Models
- `any provider/model (e.g. anthropic/claude-sonnet-4.6, OpenRouter, Nous Portal, custom OpenAI-compatible)`: default from config.yaml model.provider; fallback providers configurable
- flags: model `-m/--model (plus --provider, --base-url for custom)`; effort `--reasoning none|minimal|low|medium|high|xhigh|max|ultra`

## Unique powers
- Persistent agent memory + auto-created skills that improve over use
- Messaging gateway (Telegram/Discord/Slack/WhatsApp/Signal/Email), cron, webhooks, kanban, peer bot-to-bot DMs
- --usage-file JSON cost/token report for every one-shot, even on failure
- --run-budget SECONDS wall-clock cap and --max-turns
- Mixture-of-Agents (`hermes moa`) and fallback providers

## Quota and limits
- plans: ["Free OSS; pay chosen provider or Nous Portal"]
- rate limits: Provider-defined
- how to inspect headless: hermes usage --json [--provider P]
- budget flags: --max-turns N, --run-budget SECONDS, --usage-file PATH

## Pricing
- Free/MIT; inference billed by provider (or Nous Portal subscription).

## Live tests (newest last)
- Without `--cli`, `hermes chat --oneshot` off a TTY hung >3 min in the gateway connection. With `--cli --format stream-json` it answered in ~3 s with a result event carrying tokens and session_id. (live, 2026-11-25)
- --resume works. (live, 2026-11-26)
- `hermes usage --json` gives provider limit windows (used percent and reset time); any-agent usage now shows them. (live, 2026-11-26)
- --image is not supported with --cli ("Unsupported gateway CLI options: --image"), so any-agent refuses images for hermes. (live, 2026-11-26)

## Gotchas
- Off a TTY, `hermes chat -q ... --oneshot` without `--cli` hung >3 min in gateway_connection; add `--cli` (classic REPL path) [live 2026-11-25]
- `hermes --version` prints the version within <2s then stalls ~60-75s checking GitHub for updates (timing out 15s probes unless captured stdout is parsed on timeout)
- Pass `--no-restore-cwd` with `--resume` when delegating from another directory so resumed turns stay in the requested `--cwd`
- -z auto-bypasses approvals - run in a worktree/sandbox
- --usage-file only works with -z/--oneshot
- On a TTY `hermes chat -q` seeds an interactive session unless --oneshot/-Q or non-TTY
- Use --source tool to keep delegated runs out of user session lists
- Default max-turns is 500

## Raw headless argv
`hermes chat --query=PROMPT --oneshot --cli --format stream-json --yolo`

More: https://github.com/NousResearch/hermes-agent · https://hermes-agent.nousresearch.com · full notes in research/others.md (repo).
