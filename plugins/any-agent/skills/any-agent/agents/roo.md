# Roo Code CLI (`roo`, Roo Code Inc)

Checked 0.1.17 (@roo-code/cli, 2026-03-04) on 2026-12-09. Status: **archived**. Not in the any-agent registry yet: no verified headless spec.

## Strengths
- Structured cost/token data in JSON result (measured, 2026-11)

## Weaknesses
- Project archived; extension shut down May 15, 2026 (measured, 2026-05)

## Models
- `anthropic/claude-opus-4.6` (default): legacy default with openrouter provider (repo archived May 15, 2026)
- flags: model `-m/--model`; effort `-r/--reasoning-effort unspecified|disabled|none|minimal|low|medium|high|xhigh`

## Unique powers
- Rich NDJSON with per-run cost
- Bidirectional --stdin-prompt-stream control
- Modes code/architect/ask/debug
- --consecutive-mistake-limit

## Quota and limits
- how to inspect headless: result.cost
- budget flags: ["--consecutive-mistake-limit"]

## Pricing
- Open source; BYO keys.

## Gotchas
- Auto-approves by default
- Unmaintained; consider Cline or ZooCode

## Raw headless argv
`roo -p --output-format stream-json --provider anthropic -m claude-opus-4.6 Fix the bug`

More: https://github.com/RooCodeInc/Roo-Code · full notes in research/others.md (repo).
