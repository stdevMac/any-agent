# Mistral Vibe (`vibe`, Mistral AI)

Checked 3.2.1 on 2026-12-09. Callable: `any-agent ask vibe --mode chat -- "..."`.
Routing: fast-cheap-edits #5, privacy-local-models #4, best-of-n #5.

## Strengths
- Coding Agent Index 41 (above 40 median); best with Mistral Large 4 (High) (measured, 2026 (p)
- Cheap: ~$1.34 per task (measured, 2026 (a)
- Mistral Medium 3.5 scores 77.6% SWE-bench Verified (vendor) (measured, 2026-04)
- Best built-in budget control and run export of the three CLIs here (opinion, 2026-11)

## Weaknesses
- Slow: ~49 minutes per task on AA index (measured, 2026 (a)
- Not on Snorkel Terminal-Bench 2.1 leaderboard (measured, 2026-11)
- Model catalog limited to Mistral-hosted models (Mistral, GLM, DeepSeek) (opinion, 2026-11)

## Models
- `mistral-large-4-0` (default): Mistral Large 4; aliases mistral-large-4; 1M ctx; reasoning low/medium/high; vision [~/.vibe/model_catalog_cache.json]
- `mistral-medium-latest`: Mistral Medium 3.5; aliases mistral-medium, mistral-medium-3.5, mistral-vibe-cli-latest; 256k ctx; reasoning none/high; vision
- `zai-glm-5-3`: GLM 5.3; aliases glm-5-3, zai-glm-5, zai-glm-latest; 1M ctx; reasoning low/high/max; no vision (note: Mistral API also hosts zai-glm-5-4)
- `zai-glm-5-3-flash`: 1M ctx; vision
- `zai-glm-5-3-flash-vibe-free`: free tier; 256k ctx
- `deepseek-v4-1-flash-1017`: 1M ctx; reasoning none/low/high/max; vision
- flags: model `--model <ALIAS> (new sessions only, not persisted) [local]`; effort `--thinking off|low|medium|high|xhigh|max (new sessions only; valid levels depen…`

## Unique powers
- Hard budget limits in one call: --max-price (dollars, incl. subagents), --max-tokens, --max-turns, --time-limit (exit 3)
- --output-dir export.json gives machine-readable outcome, usage, cost, per-subagent cost
- Distinct exit codes per stop reason
- Hidden `vibe run-server`: many headless runs over JSON-RPC on stdio (experimental) [local]
- Mistral Large 4 1M context; cheap per-task cost on AA index

## Quota and limits
- plans: Mistral API pay-as-you-go or Le Chat Pro / Team plan sign-in; details not fetched this session
- budget flags: ["--max-price <USD>","--max-tokens <N>","--max-turns <N>","--time-limit <SECONDS>"]
- notes: No quota / remaining-allowance command. Per-run usage and cost_usd come from export.json; prices come from config and are indicative only [docs].

## Pricing
- cost_usd in export.json is computed from config prices (indicative). AA measured ~$1.34/task median cost for Vibe [AA, 2026]. A free model alias exists (zai-glm-5-3-flash-vibe-free).

## Live tests (newest last)
- chat/read/write pass, background job + wait pass. Reports cost_usd 0 on this account, ~7.7k input tokens (lightest harness tested). (live, 2026-11-25)
- `--agent explore` is refused as a primary agent in 3.1.5; `--enabled-tools=<tool>` (headless: disables all others) is the working gate. There is no grep tool (search goes through bash). (live, 2026-11-25)
- As host: called codex and got the answer back; route skipped vibe. (live, 2026-11-26)
- --resume works. write mode with no --cwd returned the created file. (live, 2026-11-26)
- Mini eval (6 one-line checkable tasks: math, code-reading, debugging, tokenization, knowledge, extraction): 6/6 correct, 6/6 answer-only as asked, 0 failed, median 30.2s. Too small to rank agents; a smoke check only (live, 2026-11-26)

## Gotchas
- stdout JSON has no usage/cost; always pass --output-dir (verified live in tests/fixtures/vibe.out)
- Headless default denies non-edit tool approvals (bash etc.) silently to stderr; use --auto-approve or --enabled-tools
- --enabled-tools in headless disables all other tools
- --model/--thinking only affect new sessions, not --resume
- Untrusted folder may block; pass --trust
- Positional prompt launches TUI; use -p
- --max-price uses indicative config prices (3.2.x fixed --max-price/--max-tokens stopping and zero-price model handling)

## Raw headless argv
`vibe -p <prompt> --output json --output-dir <dir> --max-turns 20 --max-price 1.0 --trust --workdir <cwd>`

More: https://docs.mistral.ai/vibe/code/cli/work-with-cli · https://mistral.ai/news/devstral-2-vibe-cli/ · https://artificialanalysis.ai/agents/coding-agents/mistral-vibe · full notes in research/vibe.md (repo).
