# Letta Code (`letta`, Letta (formerly MemGPT))

Checked ? on 2026-11-25. Not in the any-agent registry yet: no verified headless spec.

## Strengths
- Claude-Code-like headless interface (json/stream-json) plus durable memory (measured, 2026-11)

## Weaknesses
- Persistent memory by default makes delegated runs stateful/less reproducible unless --ephemeral or --new (measured, 2026-11)
- No cost field in JSON output (measured, 2026-11)

## Models
- `sonnet / haiku / auto aliases, BYOK models`: /model to switch
- flags: model `-m/--model`; effort none

## Unique powers
- Persistent stateful agents with memory blocks / MemFS that learn across runs
- Headless continues the project's default conversation by default
- Agents can call other agents (incl. themselves) as subagents
- --ephemeral for stateless one-shots

## Quota and limits
- plans: ["Letta Cloud plans","local backend + BYOK"]

## Pricing
- Not verified; Letta Cloud subscription or BYOK provider costs.

## Gotchas
- --resume is interactive-only; use --conversation <id> headless
- --yolo still respects explicit deny rules
- Isolate local state with LETTA_LOCAL_BACKEND_DIR
- Don't sudo npm install (breaks self-update)

## Raw headless argv
`letta -p Fix the lint errors --output-format json --permission-mode acceptEdits -m sonnet --new`

More: https://docs.letta.com/letta-code/headless · https://github.com/letta-ai/letta-code · full notes in research/others.md (repo).
