# Kimi Code CLI (`kimi`, Moonshot AI)

Checked @moonshot-ai/kimi-code 2.8.0 (2026-11-25); legacy Python kimi-cli archived at 1.52.0 (2026-09-22) on 2026-11-25. Not in the any-agent registry yet: no verified headless spec.

## Strengths
- Clean OpenAI-message-shaped JSONL stream with resume hint (measured, 2026-11)
- Session import from Claude Code and Codex (measured, 2026-11)

## Weaknesses
- No single-object json output and no usage/cost in stream (measured, 2026-11)
- -p cannot be combined with --plan/--yolo/--auto; no read-only headless mode (measured, 2026-11)
- CLI rewrite (Python to TS) breaks older scripts (opinion, 2026-09)

## Models
- `kimi-code/kimi-for-coding`: Membership coding model (docs example)
- `kimi-k3`: Bedrock id global.moonshotai.kimi-k3
- flags: model `-m/--model <alias> (default: default_model in config.toml)`; effort none

## Unique powers
- import-sessions from Claude Code/Codex
- /goal mode and tower
- acp + web (--json) subcommands
- kimi provider catalog via models.dev
- Exit code 4 when session held by another process

## Quota and limits
- plans: Kimi Code membership; or BYOK provider

## Pricing
- /usage shows membership quota in TUI only; no headless equivalent.

## Gotchas
- -p runs with auto permission by default (deny rules still apply) -- writes are possible.
- No stdin and no positional prompt.
- Legacy kimi-cli flags (--print etc.) do not apply to Kimi Code CLI.
- Exit codes: 0 ok, 1 error, 4 session locked.

## Raw headless argv
`kimi -p <prompt> --output-format stream-json -m <model>`

More: https://moonshotai.github.io/kimi-code/en/ · https://github.com/MoonshotAI/kimi-code/blob/main/docs/en/reference/kimi-command.md · https://github.com/MoonshotAI/kimi-code · full notes in research/others.md (repo).
