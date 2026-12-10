# Plandex (`plandex`, Plandex AI)

Checked cli/v2.2.1 (2025-07-16) on 2026-12-09. Status: **archived**. Not in the any-agent registry yet: no verified headless spec.

## Strengths
- Reviewable cumulative diff sandbox before applying changes (opinion, 2026-11)

## Weaknesses
- No releases since 2025-07; cloud wound down (measured, 2025-10)
- No JSON output (measured, 2026-11)

## Models
- `model packs` (default): --daily|--reasoning|--strong|--cheap|--oss|--gemini-planner|--o3-planner|--r1-planner|--perplexity-planner|--opus-planner
- flags: model `model pack flags on plandex new`; effort none

## Unique powers
- Sandboxed diff review before apply
- Large-project context management (--smart-context)
- Multi-model planner/coder packs

## Quota and limits
- how to inspect headless: plandex usage

## Pricing
- Open source; BYO keys.

## Gotchas
- Requires running server
- Not truly headless; use --skip-menu --apply --auto-exec

## Raw headless argv
`plandex tell Add input validation --apply --auto-exec --skip-menu --commit`

More: https://github.com/plandex-ai/plandex · full notes in research/others.md (repo).
