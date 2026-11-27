# Task: long context

When: the input is bigger than you can hold well (whole repo, big logs, long transcripts).

- Prefer a 1M-context agent (see `any-agent route "long context"`).
- `--mode read --cwd <dir>` lets it read files itself instead of you pasting them.
- Ask for a short, structured answer (bullets with file:line), not a rewrite.
- Mind cost: long inputs on API-priced CLIs are expensive; check `any-agent card <cli>` for pricing.
