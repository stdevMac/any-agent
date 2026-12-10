# Aider (`aider`, Aider-AI (Paul Gauthier, open source))

Checked 0.86.2 (PyPI, uploaded 2026-02-12; last repo commit 2026-05-22) on 2026-11-25. Callable: `any-agent ask aider --mode chat -- "..."`.

## Strengths
- Mature, widely used (50k+ GitHub stars), works with almost any LLM (measured, 2026-11)
- Maintains public LLM code-editing leaderboards (measured, 2026-11)

## Weaknesses
- No JSON/structured output for automation (measured, 2026-11)
- Slowed release cadence: last PyPI release Feb 2026, last commit May 2026 (measured, 2026-11)
- No native MCP support or agentic shell tool loop comparable to newer agent CLIs (opinion, 2026-11)

## Models
- `any litellm model string`: --model e.g. provider/model; weak/editor models separately configurable
- flags: model `--model <MODEL> (env AIDER_MODEL); --weak-model, --editor-model`; effort `--reasoning-effort <VALUE>; --thinking-tokens <VALUE>`

## Unique powers
- Git-native: auto-commits each change with generated messages (--no-auto-commits to disable)
- Repo map (--map-tokens) for codebase context
- Architect/editor two-model workflow
- Public polyglot coding leaderboard maintained by the project

## Quota and limits
- plans: ["BYO provider API keys"]

## Pricing
- Free/open source (Apache-2.0); token cost is provider billing. Cost per message is printed in text output.

## Gotchas
- Files to edit are positional; the prompt must go via --message or --message-file.
- Auto-commits are on by default; pass --no-auto-commits if the orchestrator manages git.
- Use --no-pretty and --no-stream for clean captured output; --no-check-update and --no-analytics avoid prompts/network.
- Requires Python >=3.10,<3.13.
- --yes-always answers every confirmation, including running suggested shell commands.

## Raw headless argv
`aider --message Add docstrings to utils.py --yes-always --no-pretty --no-stream utils.py`

More: https://aider.chat/docs/config/options.html · https://aider.chat/docs/scripting.html · https://github.com/Aider-AI/aider · full notes in research/others.md (repo).
