# Task: images, video, screenshots

- **Understanding an image:** pass `--image /abs/path/to/shot.png` (supported directly by `codex`, `copilot`, `opencode`, `kilo`, and `llm`), or use a multimodal agent (`claude`, `agy`) with `--mode read --cwd <dir with the image>` and name the file in the prompt.
- **Generating images:** `codex` (built-in `image_gen`, `gpt-image-2`), `agy` (`generate_image` / `gemini-api` CLI, Nano Banana 3 — #4 Image Edit, native transparency), or `grok` (`/imagine`, Grok Imagine Image 2.0).
- **Generating video:** `agy` (`gemini-api` CLI, Gemini Omni 1.2 Flash — #1 T2V & I2V) or `grok` (`/imagine-video`, Grok Imagine Video 1.5).
- Most other coding CLIs cannot generate media; check `any-agent card <cli>` first.
