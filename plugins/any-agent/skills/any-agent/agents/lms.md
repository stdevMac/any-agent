# LM Studio CLI (`lms`, Element Labs (LM Studio))

Checked ? on 2026-11-25. Not in the any-agent registry yet: no verified headless spec.

## Strengths
- Single-shot `lms chat -p` with stdin piping for scripts (measured, 2026-11)
- Runs fully headless via llmster daemon with no GUI (measured, 2026-11)

## Weaknesses
- Not an agent: no tools/file edits/shell in the CLI chat (measured, 2026-11)
- No JSON output or usage envelope for `lms chat` (measured, 2026-11)

## Models
- `any downloaded model identifier (`lms ls`, `lms get <model>`)`: GGUF/MLX; `lms load <model> --gpu=max --context-length=N --identifier=name`
- flags: model `positional model identifier: `lms chat <model>` (prompts to choose if omitted -…`; effort none

## Unique powers
- Headless daemon (llmster) + `lms server start` exposes an OpenAI-compatible local server for other agents
- MLX runtime on Apple Silicon; fine-grained `lms load --gpu --context-length`
- `lms link` to use models on another LM Studio device
- --ttl to keep model loaded after a scripted chat (default 3600s)

## Quota and limits
- plans: ["Free (local)"]
- rate limits: Hardware-bound

## Pricing
- Free for local use.

## Gotchas
- Must run LM Studio once (or install llmster) before `lms` works
- Always pass the model positionally or chat will prompt for selection
- Install script must add ~/.lmstudio/bin to PATH

## Raw headless argv
`lms chat openai/gpt-oss-20b -p Summarize this release note -s You are terse. --stats`

More: https://lmstudio.ai/docs/cli · https://lmstudio.ai/docs/cli/local-models/chat · https://lmstudio.ai/docs/developer/core/headless · full notes in research/others.md (repo).
