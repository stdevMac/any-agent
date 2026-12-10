# Muse Code (`muse`, Meta)

Checked ? on 2026-12-09. Not in the any-agent registry yet: no verified headless spec.

## Strengths
- Muse Code + Muse Wonder scores 47.0% on Terminal-Bench 4.1 (rank 18) (measured, 2026-11)
- Documented CI flow with exit codes, JSONL, step cap, sandbox (measured, 2026-11)

## Weaknesses
- Trails Claude Code/Codex/Copilot/Antigravity by ~15-25 points on Terminal-Bench 4.1 (measured, 2026-11)
- Linux sandbox needs bubblewrap and non-musl build in CI (measured, 2026-11)
- No headless command to check remaining usage; dashboard only (measured, 2026-11)

## Models
- `muse-spark-1.2` (default): documented default
- `muse-spark-1.3`: listed on pricing page; 1M ctx
- `muse-ember-1.1`: Released 2026-12-08: 1M ctx, $0.07-$0.10 in / $0.35-$0.50 out per M (AA index ~36, matches Haiku 5.5; free promo through mid-Dec 2026)
- `muse-ember-1.0`: earlier cheap tier
- `Muse Wonder`: flagship ($4/$20 API; Wonder Full restricted to Muse Code); Terminal-Bench 4.1 #18 at 47.0%, AA index ~44-50
- flags: model `--model <id>`; effort `--reasoning-effort none|minimal|low|medium|high(default)|xhigh|max|ultra (Meta…`

## Unique powers
- Built-in OS sandbox with network proxy approval per destination
- Auto-review approval judge
- Imports skills from Claude/Codex
- 3D asset generation
- Reads AGENTS.md or CLAUDE.md

## Quota and limits
- plans: ["Everyday $5/mo","High $15/mo (5x)","Power $50/mo (20x)","Maximum $200/mo (80x)","pay-as-you-go API"]
- rate limits: Everyday: 10-50 prompts per 5 hours; higher tiers multiply
- budget flags: --max-model-steps

## Pricing
- Muse Wonder $4/$20 per M; muse-spark-1.2/1.3 $1.25 in / $0.15 cached / $4.25 out; muse-ember-1.1 $0.07-$0.10 in / $0.35-$0.50 out (free promo mid-Dec 2026); contributor variants $0.10/$0.002/$0.20 (data used for training).

## Gotchas
- Untrusted checkout ignores AGENTS.md/CLAUDE.md until trusted
- Required MCP servers abort the run if they fail (default mode=required)
- Hooks and MCP tools run outside the sandbox
- settings.json must contain "schema_version": 1
- Exit 0 means the turn completed, not that the work is correct
- Contributor model tiers send data for training

## Raw headless argv
`muse exec --json --disable-approval --max-model-steps 200 --model muse-spark-1.2 Refactor the auth module and run the tests.`

More: https://dev.meta.ai/docs/muse-code · https://dev.meta.ai/docs/muse-code/extending · https://dev.meta.ai/docs/muse-code/permissions · full notes in research/others.md (repo).
