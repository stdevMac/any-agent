# iFlow CLI (`iflow`, iFlow (Alibaba))

Checked 0.5.19 (npm @iflow-ai/iflow-cli) on 2026-12-09. Status: **archived**. Not in the any-agent registry yet: no verified headless spec.

## Strengths
- Headless run emits token usage and session id (measured, 2026-11)

## Weaknesses
- README announces service shutdown on April 17, 2026 (measured, 2026-04)
- Gemini CLI fork; little differentiation (opinion, 2026-11)

## Models
- `Kimi K2 / Qwen3 Coder / DeepSeek v3`: former free hosted models
- flags: model `-m/--model`; effort `--thinking`

## Unique powers
- Execution info JSON with token usage
- --max-turns/--max-tokens/--timeout budgets
- --checkpointing
- --experimental-acp

## Quota and limits
- plans: free hosted models
- how to inspect headless: tokenUsage in Execution Info
- budget flags: ["--max-turns","--max-tokens","--timeout"]

## Pricing
- Was free; service shut down 2026-04-17.

## Gotchas
- Dead service: treat as unusable
- Execution info goes to stderr, not stdout

## Raw headless argv
`iflow -p Explain this repo -y -o exec-info.json`

More: https://github.com/iflow-ai/iflow-cli · https://github.com/iflow-ai/iflow-cli/blob/main/docs_en/configuration/settings.md · full notes in research/others.md (repo).
