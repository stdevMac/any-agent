# JetBrains Junie CLI (`junie`, JetBrains)

Checked ? on 2026-11-25. Not in the any-agent registry yet: no verified headless spec.

## Strengths
- Broad BYOK provider flags including OpenRouter and LiteLLM (measured, 2026-11)
- json and json-stream output plus JSON input (measured, 2026-11)

## Weaknesses
- JSON field schema not documented (measured, 2026-11)
- Untrusted projects are isolated; CI is not auto-trusted (measured, 2026-11)

## Models
- `provider/model via --model`: JUNIE_MODEL env
- flags: model `--model (with --provider)`; effort `--effort`

## Unique powers
- --merge/--rebase/--review git workflows
- --max-steps cap
- --acp mode
- --act-as-interactive

## Quota and limits
- plans: JetBrains AI subscription tiers
- how to inspect headless: --log-prompt-usage log file
- budget flags: ["--max-steps"]

## Pricing
- Uses JetBrains AI quota or BYOK provider billing.

## Gotchas
- Pass --trust-project or JUNIE_TRUST_PROJECT in CI
- --brave only applies interactively
- Beta: flags may change

## Raw headless argv
`junie --auth $JUNIE_API_KEY --output-format json --trust-project Fix the failing test`

More: https://junie.jetbrains.com/docs/parameters.html · https://junie.jetbrains.com/docs/junie-headless.html · full notes in research/others.md (repo).
