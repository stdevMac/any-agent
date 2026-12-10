# Atlassian Rovo Dev CLI (`acli`, Atlassian)

Checked ? on 2026-11-25. Not in the any-agent registry yet: no verified headless spec.

## Strengths
- Deep Atlassian product context for Jira-driven tasks (opinion, 2026-11)

## Weaknesses
- No JSON output for non-interactive runs documented (measured, 2026-11)
- --yolo is all-or-nothing (opinion, 2026-11)

## Models
- `Atlassian-managed (Anthropic/OpenAI models)`: selectable in-session

## Unique powers
- Native Jira/Confluence/Bitbucket integration
- Server mode (`serve`) for programmatic use
- Git worktree runs

## Quota and limits
- plans: ["Rovo Dev credits on Atlassian site"]
- rate limits: Credit allocation

## Pricing
- Billed via Atlassian Rovo Dev credits.

## Gotchas
- Usage only visible in-session via /usage
- Requires Atlassian Cloud site with Rovo Dev enabled

## Raw headless argv
`acli rovodev run --yolo Create unit tests for all components without tests`

More: https://support.atlassian.com/rovo/docs/rovo-dev-cli-commands/ · https://support.atlassian.com/rovo/docs/install-and-run-rovo-dev-cli-on-your-device/ · https://developer.atlassian.com/cloud/acli/reference/commands/rovodev/ · full notes in research/others.md (repo).
