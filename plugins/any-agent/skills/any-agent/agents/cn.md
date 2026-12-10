# Continue CLI (`cn`, Continue Dev)

Checked 1.5.47 (npm @continuedev/cli, 2026-06-18) on 2026-11-25. Not in the any-agent registry yet: no verified headless spec.

## Strengths
- Fine-grained per-tool --allow/--ask/--exclude permission flags (measured, 2026-11)
- Read-only plan mode via --readonly (measured, 2026-11)

## Weaknesses
- JSON output only wraps final text; no usage, cost, or session fields (measured, 2026-11)
- No streaming event format (measured, 2026-11)

## Models
- `Hub model slug or config.yaml model`: from config/assistant
- flags: model `--model <slug>`; effort none

## Unique powers
- Hub-hosted shareable agent configs (--agent, --config slug)
- cn serve for remote/background agent
- cn review / cn checks subcommands
- --silent strips <think> tags

## Pricing
- CLI is open source (Apache-2.0); BYOK free; Continue Hub plans priced separately (not verified).

## Gotchas
- --format only valid with -p
- --auto conflicts with --readonly
- FORCE_NO_TTY env for non-TTY
- Commits get a Continue signature unless CONTINUE_CLI_DISABLE_COMMIT_SIGNATURE set
- docs.continue.dev unreachable during research; flags from source

## Raw headless argv
`cn -p --format json --auto Summarize the repo`

More: https://docs.continue.dev/cli/overview · https://github.com/continuedev/continue/tree/main/extensions/cli · full notes in research/others.md (repo).
