# Ollama (`ollama`, Ollama)

Checked 0.40.18 on 2026-12-09. Callable: `any-agent ask ollama --mode chat -- "..."`.
Routing: privacy-local-models #2.

## Strengths
- Runs any open-weights model locally with a single command, no account (measured, 2026-11)
- Piped stdin + positional prompt makes it trivially scriptable (measured, 2026-11)

## Weaknesses
- `ollama run` is a one-shot LLM call, not a tool-using agent: no file edits, shell, or MCP (measured, 2026-11)
- No JSON envelope with usage/session on the CLI; token stats only via --verbose text or REST API (measured, 2026-11)
- Local model quality on agentic coding trails frontier hosted models (see Terminal-Bench, where top entries are hosted models) (opinion, 2026-11)

## Models
- `any tag from ollama.com/library (e.g. qwen4-35b-a3b, gemma4, devstral, gpt-oss)`: pulled on first run; `ollama ls` lists local; MoEs like qwen4-35b-a3b and gemma4 26b-a4b run fas…
- `*-cloud tags`: Ollama cloud-hosted models, require `ollama signin`
- flags: model `positional model name: `ollama run <model>``; effort `--think (true/false or high/medium/low for supported models); --hidethinking hi…`

## Unique powers
- Zero-cost, offline, private local inference; OpenAI- and Anthropic-compatible HTTP API on :11434
- `ollama launch` wires popular coding agents to local/cloud Ollama models in one command
- `--ask/--choice/--level` decision-model mode for yes/no or classification answers from a script
- --keepalive to keep a model resident between scripted calls; embedding (--dimensions, --truncate) and speech (--voice) model support

## Quota and limits
- plans: ["Free local (unlimited, hardware-bound)","ollama.com cloud tiers for *-cloud models (see ollama.com/pricing)"]
- rate limits: Local: none. Cloud: per-plan usage limits (not exposed in CLI).

## Pricing
- Local models are free. Cloud model usage is plan-based on ollama.com; exact tiers not verified here.

## Live tests (newest last)
- Installed via Homebrew (0.40.18). chat passes with `--model gemma3:270m` (291 MB pull): ~1-2 s per answer, local, no cost or quota. `ollama serve` must be running. (live, 2026-11-26)
- A prompt of `--help` after `--` is passed as text, not a flag. ollama writes terminal control codes even into a pipe; any-agent strips them. (live, 2026-11-26)
- gemma3:270m scored 0/6 on the mini eval: fine for plumbing checks, useless for real answers. Pull a bigger model for real work. (live, 2026-11-26)
- Mini eval (6 one-line checkable tasks: math, code-reading, debugging, tokenization, knowledge, extraction): 0/6 correct, 6/6 answer-only as asked, 0 failed, median 1.1s. Missed arith: "35"; py-slice: "`[3, 1, 2]`"; bug-line: "2"; letters: "1"; weekday: "Monday"; json-path: "1". Too small to rank agents; a smoke check…

## Gotchas
- Server must be running (`ollama serve` or app) or run fails to connect
- Context window trap: Ollama defaults to small context windows on consumer hardware; set `OLLAMA_CONTEXT_LENGTH=65536` (or higher) for multi-file code tasks
- First call to a new model triggers a large download
- --format json only constrains model output; it does not add metadata
- stdin is placed before the positional prompt, not after
- No conversation persistence between `ollama run` invocations

## Raw headless argv
`ollama run qwen4-35b-a3b --hidethinking --nowordwrap Summarize this diff`

More: https://docs.ollama.com/cli · https://github.com/ollama/ollama/blob/main/cmd/cmd.go · https://github.com/ollama/ollama/blob/main/docs/api.md · full notes in research/others.md (repo).
