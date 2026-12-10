# Devin CLI (`devin`, Cognition)

Checked 3000.15.14 on 2026-12-09. Callable: `any-agent ask devin --mode chat -- "..."`.

## Strengths
- Layered permission modes with OS-level sandbox (measured, 2026-11)
- Active release cadence (measured, 2026-11)

## Weaknesses
- No JSON output format in print mode (measured, 2026-11)
- Usage only visible interactively via /usage (measured, 2026-11)

## Models
- `aliases opus/sonnet/swe/codex/gemini/gpt (e.g. swe-1-6-fast)`: devin models list --format json
- flags: model `--model (DEVIN_MODEL)`; effort none

## Unique powers
- --cloud hands off to cloud Devin
- OS sandbox (seatbelt/bwrap) with autonomous mode
- ATIF export
- allow/deny rules Read()/Write()/Exec()/Fetch()

## Quota and limits
- plans: ACU / quota billing
- rate limits: daily/weekly quotas

## Pricing
- ACUs and quota; /usage and /session-stats interactive only.

## Gotchas
- `--respect-workspace-trust` defaults to `true`: non-interactive `-p` fails in untrusted/scratch dirs unless `--respect-workspace-trust false` is passed [local --help]
- Local `--help` documents `--permission-mode` choices `auto`, `accept-edits`, `smart`, `dangerous` (use canonical `dangerous`, not `bypass`)
- Non-zero exit with warning in pipe mode instead of partial output
- Plan mode is slash command only
- Org rules override modes

## Raw headless argv
`devin -p --respect-workspace-trust false --permission-mode accept-edits -- list all TODO comments`

More: https://docs.devin.ai/cli · https://docs.devin.ai/cli/reference/commands.md · https://docs.devin.ai/cli/reference/permissions.md · full notes in research/others.md (repo).
