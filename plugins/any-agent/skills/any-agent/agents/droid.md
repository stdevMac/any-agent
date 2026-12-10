# Factory Droid (`droid`, Factory)

Checked ? on 2026-12-09. Callable: `any-agent ask droid --mode chat -- "..."`.

## Strengths
- Read-only by default with explicit risk tiers (--auto low/medium/high) (measured, 2026-11)
- JSON result includes factory_credits and ttft_ms (measured, 2026-11)
- Per-model reasoning effort flag across ~80 models from 5+ vendors (measured, 2026-11)

## Weaknesses
- Exit 0 means the run completed, not that the task succeeded (measured, 2026-11)
- stream-json event fields not documented with examples (opinion, 2026-11)
- No documented default model or headless quota command (opinion, 2026-11)

## Models
- `claude-opus-5-5`: 1.6x credits; reasoning low..max (default medium)
- `claude-sonnet-5-5`: 0.8x
- `claude-haiku-5-5`: 0.04x
- `claude-fable-5.2`: 3.2x; requires 30-day retention opt-in
- `gpt-6.2-astra`: 3.2x
- `gpt-6.2-sol`: 0.8x
- `gpt-6-luna`: 0.04x
- `gemini-4-neon`: 1.2x
- `grok-4.7`: 0.8x
- `glm-5.3`: 0.56x Droid Core open model
- `kimi-k3.1-pro`: 0.8x
- `qwen3.8-max`: 0.8x
- flags: model `-m/--model <id or alias e.g. openai-latest-balanced>`; effort `-r/--reasoning-effort <off|none|minimal|low|medium|high|xhigh|max (per model)>`

## Unique powers
- Graduated autonomy --auto low|medium|high with read-only default
- --mission multi-agent runs (--worker-model, --validator-model; needs --auto high)
- Spec mode with separate spec model/effort
- Tool allow/deny: --only-tools, --add-tools, --remove-tools, --list-tools
- usage reports factory_credits and ttft_ms per run

## Quota and limits
- plans: Factory credits; per-model multipliers (e.g. 0.04x-12x)

## Pricing
- Credit multipliers per model (docs.factory.com/docs/models); check current Gemini multipliers after Dec 1, 2026 pricing changes. Plan prices not checked.

## Gotchas
- Without --auto, edits are blocked (read-only).
- --mission requires --auto high.
- --input-format stream-json is deprecated; use stream-jsonrpc.
- Fable-class models need org 30-day data retention opt-in.

## Raw headless argv
`droid exec -o json -m claude-opus-5-5 -r medium <prompt>`

More: https://docs.factory.com/cli/droid-exec/overview · https://docs.factory.com/docs/models · full notes in research/others.md (repo).
