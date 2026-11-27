# ForgeCode (`forge`, Antinomy / Tailcall)

Checked ? on 2026-11-25. Not in the any-agent registry yet: no verified headless spec.

## Strengths
- Read-only and planning agents selectable per run (measured, 2026-11)

## Weaknesses
- No documented JSON/stream output for -p runs (measured, 2026-11)
- Binary name `forge` collides with Foundry (measured, 2026-11)

## Models
- `300+ models across providers`: configured via provider login/config

## Unique powers
- Built-in role agents: forge (implement), sage (read-only), muse (plan)
- Conversation dump to JSON/HTML
- Workflow event dispatch via -e JSON

## Pricing
- Open source CLI; provider costs apply (Forge-hosted plans not verified).

## Gotchas
- Name collision with Foundry forge - detect by `forge --version` text
- No documented model flag for one-shot; set via config
- Env-var keys deprecated and migrated to file storage

## Raw headless argv
`forge -C /path/to/repo --agent sage -p Explain the auth flow`

More: https://github.com/antinomyhq/forge · https://forgecode.dev · full notes in research/forgecode.md (repo).
