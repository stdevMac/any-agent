# Warp Oz CLI (`oz`, Warp)

Checked 0.2026.11.18.08.17.stable_06 (Homebrew cask) on 2026-11-25. Not in the any-agent registry yet: no verified headless spec.

## Strengths
- Cloud runs can host third-party harnesses (claude, codex) (measured, 2026-11)
- Inline MCP and skill specs per run (measured, 2026-11)

## Weaknesses
- No documented JSON output for agent run (measured, 2026-11)
- oz is labelled legacy; new warp CLI is interactive only (measured, 2026-11)

## Models
- `see oz model list`: Warp-hosted models
- flags: model `--model <MODEL_ID>`; effort none

## Unique powers
- oz agent run-cloud with --harness oz|claude|codex
- --computer-use in cloud runs
- --share and -n/--name for shareable runs
- --parent-run-id for orchestration

## Quota and limits
- plans: Warp credits-based plans

## Pricing
- Consumes Warp AI credits; /usage shows credits interactively.

## Gotchas
- Two binaries: warp (interactive, --auto-approve, --resume) vs oz (headless)
- No session resume flag on oz agent run

## Raw headless argv
`oz agent run --prompt Fix the lint errors -C /path/to/repo`

More: https://docs.warp.dev/agents/cli/oz-cli.md · https://docs.warp.dev/agents/cli/reference.md · full notes in research/others.md (repo).
