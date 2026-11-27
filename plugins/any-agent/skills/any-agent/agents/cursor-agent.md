# Cursor CLI (`cursor-agent`, Cursor (Anysphere))

Checked 2026.11.19 (changelog, released 2026-11-19) on 2026-11-25. Callable: `any-agent ask cursor-agent --mode chat -- "..."`.

## Strengths
- Three output formats incl. NDJSON stream with tool_call started/completed events and token-level partials (measured, 2026-11)
- Result usage reports reasoningTokens per turn and total (measured, 2026-10)
- Large model catalog (~190 slugs) selectable per run (opinion, 2026-11)

## Weaknesses
- Binary name agent collides with xAI Grok CLI; last installer wins (measured, 2026-07)
- Failures emit no JSON result object (stderr + non-zero exit only) (measured, 2026-11)
- No separate effort flag; effort baked into model slug (opinion, 2026-11)

## Models
- `auto` (default): Default for new installs since 2026-07-06
- `composer-2.5`: Cursor in-house model; may run as 'fast' variant
- `composer-1.5`: Older Composer
- `claude-opus-4-8-thinking-high`: Example third-party slug; reasoning effort is encoded in the slug (~190 models via --list-models)
- flags: model `--model <id> (list: --list-models or cursor-agent models)`; effort none

## Unique powers
- Cloud Agents handoff and self-hosted workers
- -w/--worktree isolated git worktree runs
- acp subcommand (Agent Client Protocol)
- Bedrock routing
- -H/--header custom request headers

## Quota and limits
- plans: Cursor subscription (Hobby/Pro/Pro+/Ultra/Teams/Enterprise) usage pool; API-key usage billed to the account

## Pricing
- Billed against the Cursor plan's usage pool; Auto/Composer cheaper than frontier slugs. Exact per-plan limits not documented in CLI docs.

## Gotchas
- Always invoke cursor-agent (not agent) to avoid Grok collision.
- --output-format requires --print; --stream-partial-output requires stream-json.
- Print mode may write files without --force; actions needing approval are rejected. permissions.deny still applies under --force.
- Headless needs --trust or it blocks on workspace trust.
- /model picker can show empty list; Enterprise may list blocked models.

## Raw headless argv
`cursor-agent -p --trust --output-format json --model auto <prompt>`

More: https://cursor.com/docs/cli/reference/parameters · https://cursor.com/docs/cli/reference/output-format · https://cursor.com/docs/cli/headless · full notes in research/cursor-agent.md (repo).
