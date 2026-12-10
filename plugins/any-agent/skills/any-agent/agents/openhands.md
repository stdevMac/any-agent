# OpenHands CLI (`openhands`, All Hands AI (OpenHands))

Checked 1.16.0 (GitHub release 2026-05-08) on 2026-12-09. Status: **archived**. Not in the any-agent registry yet: no verified headless spec.

## Strengths
- Full structured JSONL event stream including tool actions and observations (measured, 2026-11)
- Model-agnostic via LiteLLM (opinion, 2026-11)

## Weaknesses
- README states the CLI is no longer actively maintained; recommends Agent Canvas (measured, 2026-08)
- No --model flag; model only via settings or env with --override-with-envs (measured, 2026-11)
- --headless always auto-approves; no read-only headless mode (measured, 2026-11)

## Models
- `any LiteLLM model string`: set in settings or LLM_MODEL with --override-with-envs

## Unique powers
- openhands serve / web / acp subcommands
- openhands cloud -t to send a task to OpenHands Cloud
- --llm-approve: LLM-judged approvals
- event stream exposes security_risk per action

## Pricing
- Open source (MIT); BYO LLM key costs. OpenHands Cloud priced separately.

## Gotchas
- --json only works with --headless
- --headless requires --task or --file
- Critic disabled in headless
- Env LLM_* ignored without --override-with-envs
- Project unmaintained since 2026-08

## Raw headless argv
`openhands --headless --json --override-with-envs -t Fix the failing test`

More: https://github.com/OpenHands/OpenHands-CLI · full notes in research/others.md (repo).
