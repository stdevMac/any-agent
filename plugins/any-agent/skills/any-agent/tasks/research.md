# Task: web research / current facts

When: the answer depends on things after your cutoff, live docs, prices, news.

- Use an agent with built-in search (`any-agent route "research"`: `claude`, `codex`, `agy` with Google Search grounding, or `grok` for X/real-time).
- `--mode chat` usually disables web tools; use `--mode read` with an explicit `--cwd <existing dir>` (for example an empty temp folder; `--mode read` always requires `--cwd`).
- Ask for sources (URLs) with every claim, then spot-check them.
- Never include private data from the user's project in a search prompt.
