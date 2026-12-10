# Pi coding agent (pi-mono) (`pi`, Mario Zechner / Earendil Works (open source))

Checked ? on 2026-11-25. Callable: `any-agent ask pi --mode chat -- "..."`.

## Strengths
- Precise JSON event stream with usage and cost fields (measured, 2026-11)
- Popular minimal harness referenced in 2026 harness comparisons (opinion, 2026-11)

## Weaknesses
- No sub-agents, plan mode, or MCP out of the box (measured, 2026-11)
- No permission/sandbox layer - tools run unprompted (opinion, 2026-11)

## Models
- `provider/id with optional :<thinking> suffix`: unified multi-provider LLM API; --models scope for cycling
- flags: model `--model <pattern> (+ --provider, --models)`; effort `--thinking off..max (or :<level> suffix on --model)`

## Unique powers
- Minimal system prompt / small tool set; highly hackable TypeScript harness
- Best-documented JSONL event schema incl. per-message cost
- RPC mode + TypeScript SDK for embedding
- Subscription logins for several providers

## Quota and limits
- plans: ["Free OSS; pay provider"]
- rate limits: Provider-defined

## Pricing
- Free; cost reported per message in JSON mode.

## Gotchas
- Binary name `pi` is generic and may collide
- Redirected stdin/stdout implies print mode unless --mode json/rpc
- usage may stay 0 until completion for some providers
- --api-key requires --model

## Raw headless argv
`pi --mode json --model anthropic/claude-sonnet-4.6:high --no-session Review this change`

More: https://github.com/badlogic/pi-mono/tree/main/packages/coding-agent · https://github.com/badlogic/pi-mono/blob/main/packages/coding-agent/docs/cli.md · https://github.com/badlogic/pi-mono/blob/main/packages/coding-agent/docs/json.md · full notes in research/others.md (repo).
