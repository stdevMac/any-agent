# OpenCode (`opencode`, Anomaly (anomalyco, formerly SST))

Checked 2.4.1 on 2026-11-25. Callable: `any-agent ask opencode --mode chat -- "..."`.
Routing: privacy-local-models #1.

## Strengths
- Coding Agent Index 40 (median); best with GLM-5.3 (Max) (measured, 2026 (a)
- Widest model choice of the three (493 models locally) (measured, 2026-11)
- Clean NDJSON with per-step tokens and cost; parser already in clis.ts (opinion, 2026-11)

## Weaknesses
- Expensive in AA setup: $5.41/task vs $1.34 median; ~52.8 min/task (measured, 2026 (a)
- Not on Snorkel Terminal-Bench 2.1 leaderboard (measured, 2026-11)
- No budget/turn-limit flags on `run` (measured, 2026-11)

## Models
- `opencode/big-pickle`: opencode Zen free model [local `opencode models`]
- `opencode/deepseek-v4.1-flash-free`: Zen free
- `opencode-go/kimi-k3`: opencode Go subscription; others: glm-5.3, gpt-6-luna, grok-4.7, claude-haiku-5-5, qwen4-max, minimax-m3
- `openrouter/<model>`: 352 OpenRouter models listed locally
- `google/<model>`: 19 listed; also mistral 17, xai 7, nearai 57
- flags: model `-m/--model provider/model[#variant] [local]`; effort `No separate flag; reasoning variant via `#variant` suffix on --model; --thinkin…`

## Unique powers
- Model-agnostic: 493 models across providers incl. free Zen models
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
`opencode run --format json --model <provider>/<model> -- <prompt>`

More: https://opencode.ai/docs · https://github.com/anomalyco/opencode · https://artificialanalysis.ai/agents/coding-agents/opencode · full notes in research/opencode.md (repo).
