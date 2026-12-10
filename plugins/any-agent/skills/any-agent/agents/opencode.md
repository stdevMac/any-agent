# OpenCode (`opencode`, Anomaly (anomalyco, formerly SST))

Checked 2.4.2 on 2026-12-09. Callable: `any-agent ask opencode --mode chat -- "..."`.
Routing: fast-cheap-edits #4, privacy-local-models #1.

## Strengths
- Coding Agent Index 40 (median); best with GLM-5.3 (Max) (measured, 2026 (a)
- Widest model choice among local provider-agnostic CLIs (481 models across 7 providers locally) (measured, 2026-12)
- Clean NDJSON with per-step tokens and cost, plus free auth check (`opencode auth list --format json`) and `--archived` for scripted runs (measured, 2026-12)

## Weaknesses
- Expensive in AA setup: $5.41/task vs $1.34 median; ~52.8 min/task (measured, 2026 (a)
- Not on Snorkel Terminal-Bench 2.1 leaderboard (measured, 2026-11)
- No budget/turn-limit flags on `run` (measured, 2026-11)

## Models
- `opencode/deepseek-v4.1-flash-free`: opencode Zen free model [local `opencode models` 2.4.2]
- `opencode/muse-ember-1.1-free`: opencode Zen free model (Meta Muse Ember 1.1, released Dec 8, 2026)
- `opencode/big-pickle`: opencode Zen free model (13 opencode Zen models total)
- `opencode-go/<model>`: 31 opencode Go models incl. glm-5.4, glm-5.3, kimi-k3.1-pro, kimi-k3, qwen4-max, minimax-m4, minimax-m3.1-flash, deepseek-v4.1-flash, grok-4.7, claude-haiku…
- `openrouter/<model>`: 341 OpenRouter models locally incl. amazon/ergo-1.0, anthropic/claude-fable-5.2, etc.
- `google/<model> / mistral/<model> / xai/<model> / nearai/<model>`: google 18 (gemini-4-carbon/neon/hydrogen, gemma-4-31b-it), mistral 16 (mistral-large-4, zai-glm-5-4, deepseek-v4…
- flags: model `-m/--model provider/model[#variant] [local]`; effort `No separate flag; reasoning variant via `#variant` suffix on --model; --thinkin…`

## Unique powers
- Model-agnostic: 481 models across 7 providers locally incl. free Zen models (DeepSeek V4.1 Flash, Muse Ember 1.1) and Dec 2026 releases (GLM-5.4, MiniMax M4, Qwen4-Max, Amazon Ergo 1.0)
- Background service/server (`opencode service`, `serve`, `--server URL`) so runs attach to a warm process
- `opencode stats --cost --json` local usage/cost history
- Session export/import and --fork
- ACP server (`opencode acp`)

## Quota and limits
- plans: Bring-your-own provider keys; opencode Zen (pay-per-use, some free) and opencode Go subscription [local model list]
- budget flags: []
- notes: No live quota/remaining view. Historical local usage: `opencode stats --cost --json [--days N] [--models]` [local]. Per-run cost from step_finish.cost [ref].

## Pricing
- Cost depends on chosen provider/model. AA measured $5.41/task with its best config, vs $1.34 median [AA].

## Live tests (newest last)
- write run reached the provider and failed with "Model is unavailable" (the default model of this install); pass --model from `opencode models`. (live, 2026-11-25)
- Has `opencode stats` (local token and cost totals) but no remaining-quota command. (live, 2026-11-26)

## Gotchas
- --agent plan still allows bash; not a read-only sandbox
- Put prompt after `--` so leading dashes are not parsed as flags
- Background service may be started/used; --standalone avoids it [local]
- Effort is a #variant on the model id, not a flag
- Error events must be checked; exit code alone is not enough [ref]

## Raw headless argv
`opencode run --format json --archived --model <provider>/<model> -- <prompt>`

More: https://opencode.ai/docs · https://github.com/anomalyco/opencode · https://artificialanalysis.ai/agents/coding-agents/opencode · full notes in research/opencode.md (repo).
