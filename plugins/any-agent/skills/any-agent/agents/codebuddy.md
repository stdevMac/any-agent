# CodeBuddy Code (`codebuddy`, Tencent)

Checked ? on 2026-11-25. Not in the any-agent registry yet: no verified headless spec.

## Strengths
- Full Claude-Code-style headless flags incl. stream-json and permission modes (measured, 2026-11)

## Weaknesses
- English docs sparse on event schema and auth (measured, 2026-11)

## Models
- `aliases sonnet/opus or full names (also Tencent Hunyuan/others)`:
- flags: model `--model`; effort none

## Unique powers
- Near drop-in Claude Code-compatible CLI/stream protocol
- Built-in --serve web UI gateway
- E2B sandbox integration

## Quota and limits
- budget flags: --max-turns

## Pricing
- Not verified.

## Gotchas
- Docs split across codebuddy.cn and workbuddy.ai (international); verify edition
- CODEBUDDY_IS_SANDBOX=1 skips confirmations - sandbox only

## Raw headless argv
`codebuddy -p Generate unit tests for src/utils --output-format stream-json --permission-mode acceptEdits --max-turns 20`

More: https://www.workbuddy.ai/docs/cli/cli-reference · https://www.workbuddy.ai/docs/cli/headless · https://www.workbuddy.ai/docs/cli/installation · full notes in research/codebuddy.md (repo).
