# LLM (Simon Willison) (`llm`, Simon Willison (open source, Apache-2.0))

Checked 0.38 on 2026-12-09. Callable: `any-agent ask llm --mode chat -- "..."`.

## Strengths
- Unified scripting interface across providers with logging and schemas (measured, 2026-11)
- Very actively maintained (0.37.2-0.38 shipped within a week in Nov 2026) (measured, 2026-11)

## Weaknesses
- Not a coding agent: no built-in file edit/shell tools or repo context; tool use requires plugins/functions (measured, 2026-11)
- No JSONL event stream for live progress (measured, 2026-11)

## Models
- `OpenAI models built-in (e.g. gpt-6.2-astra, gpt-6.2-sol, gpt-6-luna default in 0.38)` (default): `llm models` lists; plugins add Anthropic, Gemini, Ollama, MLX, OpenRouter etc. N…
- flags: model `-m/--model (also -q/--query substring match, aliases)`; effort `-o/--option name value (model-specific, e.g. reasoning options); -R/--hide-reas…`

## Unique powers
- Every prompt/response logged to SQLite (`llm logs`, -n to skip) - great audit trail for delegation
- One CLI for hundreds of models via plugins incl. local (Ollama/MLX/GGUF)
- --schema / --schema-multi for structured JSON extraction
- Attachments (-a), fragments (-f), templates (-t), embeddings (`llm embed`)
- --chain-limit for tool-call loops; --async

## Quota and limits
- plans: ["Free tool; pay underlying provider"]
- rate limits: Provider-defined
- budget flags: --cl/--chain-limit caps tool-call chain length

## Pricing
- Free; costs are those of the chosen provider API key.

## Live tests (newest last)
- Installed via Homebrew (0.38) with the llm-ollama plugin; local models are named `ollama/<model>` (e.g. `--model ollama/gemma3:270m`). chat passes in ~1-2 s. (live, 2026-11-26)
- Without a plugin model the default is OpenAI and fails with "No key found"; any-agent shows that error. (live, 2026-11-26)
- llm logs every prompt and answer to logs.db by default; any-agent passes `--no-log` (verified: 0 threads logged). (live, 2026-11-26)
- Homebrew gotcha: pydantic's link step stopped on a conflict, leaving broken package metadata, so `llm install llm-ollama` failed with "No package metadata was found". Workaround: install the plugin with llm's own pip and `--no-deps`. (live, 2026-11-26)
- Mini eval (6 one-line checkable tasks: math, code-reading, debugging, tokenization, knowledge, extraction): 0/6 correct, 6/6 answer-only as asked, 0 failed, median 1.2s. Missed arith: "33"; py-slice: "`[3, 1, 2]`"; bug-line: "1"; letters: "1"; weekday: "Monday"; json-path: "1". Too small to rank agents; a smoke check…

## Gotchas
- Logs every prompt by default (privacy) - use -n/--no-log
- Tools execute without approval unless --ta is given
- stdin is prepended before the positional prompt
- Upgrade to >=0.37.2 for the api_base key-leak fix
- Built-in `gpt-5` / `gpt-5-mini` / `gpt-5-nano` models shut down on OpenAI API on 2026-12-11; use `gpt-6.2-sol`, `gpt-6.1-terra`, or `gpt-6-luna`

## Raw headless argv
`llm -m gpt-6.2-sol --no-stream -s Be concise -u Explain this error`

More: https://llm.datasette.io/en/stable/usage.html · https://llm.datasette.io/en/stable/help.html · https://llm.datasette.io/en/stable/changelog.html · full notes in research/others.md (repo).
