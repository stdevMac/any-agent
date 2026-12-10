# Amp (`amp`, Amp (formerly Sourcegraph))

Checked @sourcegraph/amp 0.0.1795651259-g7cb875 (npm, 2026-11-26) on 2026-11-25. Not in the any-agent registry yet: no verified headless spec.

## Strengths
- Claude-Code-compatible stream-json incl. bidirectional NDJSON input (measured, 2026-11)
- Remote sandboxed execution via orbs/runners from the same CLI (measured, 2026-11)
- No markup on model credits (measured, 2026-11)

## Weaknesses
- No permission prompts by default since 'Amp, Rebuilt'; no read-only/plan flag (measured, 2026-05)
- Mode/model taxonomy churned (smart/rush/deep -> Dial -> model selector) (opinion, 2026-11)
- No cost field in stream result (measured, 2026-11)

## Models
- `Claude Opus 5.5` (default): Staff Pick default in Nov 12 2026 model selector (exact CLI id not confirmed)
- `openai/gpt-6-astra`: provider/name form for --model
- `GPT-6.1 Sol`: display name
- `GLM-5.3-Flash`: display name
- `Claude Fable 5.2`: display name
- flags: model `--model provider/name (also --mode <model id|external-agent:claude-code>, --fas…`; effort `--effort <level> (requires --model in execute mode; e.g. xhigh)`

## Unique powers
- Remote execution in orbs/runners (--executor)
- external-agent mode delegating to Claude Code
- Routing via ChatGPT/Claude subscriptions; credits at provider cost with no markup
- --attach to a running thread, --timings

## Quota and limits
- plans: Hobby free (BYOK/runners), Individual $20/mo, Megawatt 50 $50/mo; credits at provider prices
- how to inspect headless: amp usage

## Pricing
- Credits billed at provider list price, no markup; can route through existing ChatGPT/Claude subscriptions.

## Gotchas
- Execute mode runs all tools without approval by default; restrict via amp.permissions plugin/settings.
- Exit 1 if a tool needs approval or the run fails.
- --stream-json requires execute mode; --effort requires --model in execute mode.
- Session tokens are rejected in execute mode; use AMP_API_KEY access token.

## Raw headless argv
`amp -x <prompt> --stream-json --model <provider/name> --effort <level>`

More: https://ampcode.com/docs/cli · https://ampcode.com/docs/cli/execute-mode · https://ampcode.com/docs/cli/streaming-json · full notes in research/others.md (repo).
