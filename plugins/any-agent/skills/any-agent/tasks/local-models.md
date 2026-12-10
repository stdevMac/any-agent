# Task: privacy / local models

When code or data must not leave the machine.

- **One-shot local chat (no tools):** use `ollama` (`any-agent ask ollama --model qwen4-35b-a3b -- "..."`) or `llm` with `llm-ollama` / `llm-mlx` (`--model ollama/gemma4`). Ensure `ollama serve` is running.
- **Tool-using local coding:** use `opencode` or `goose` pointed at a local provider (Ollama, LM Studio, llama.cpp, vLLM) via `--model provider/model`. Check `any-agent card opencode` / `any-agent card goose` for provider setup.
- **Recommended open weights (Dec 2026):**
  - Local 24–32 GB Mac/GPU: `Qwen4-35B-A3B` (fast MoE), `Gemma 4` (`26B-A4B` / `31B`), `Devstral`, `gpt-oss:20b`.
  - Self-hosted multi-GPU: `Qwen4-Max` (45.2% TB 4.1), `GLM-5.4` (44.2% TB 4.1), `DeepSeek V4.1 Flash`, `Amazon Ergo 1.0`.
- **Ollama context-window trap:** Ollama defaults to small context lengths on consumer hardware; set `OLLAMA_CONTEXT_LENGTH=65536` (or higher) before running multi-file code tasks.
- Local open-weight models still trail frontier hosted models on hard agentic tasks: keep scopes focused and verify outputs.
- A hosted CLI (`claude`, `codex`, `agy`, `copilot`, `grok`, `vibe`, ...) sends prompts to its vendor unless explicitly pointed at a self-hosted endpoint. Do not use one for private data.
