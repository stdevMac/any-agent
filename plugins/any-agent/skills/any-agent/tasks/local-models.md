# Task: privacy / local models

When code or data must not leave the machine.

- Use opencode or goose pointed at a local provider (Ollama, LM Studio, llama.cpp) via `--model provider/model`.
  Check `any-agent card opencode` / `any-agent card goose` for provider setup.
- Local open-weight models are well behind frontier ones on agentic boards: keep tasks small and verify.
- A hosted CLI (claude, codex, gemini, ...) sends the prompt to its vendor. Do not use one for this task.
