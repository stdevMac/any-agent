# goose (`goose`, AAIF (Agentic AI Foundation; formerly Block))

Checked 1.30.0 (upstream v1.61-1.63+ as of 2026-12-09; local install is 31+ minors behind) on 2026-12-09. Callable: `any-agent ask goose --mode chat -- "..."`.
Routing: privacy-local-models #3.

## Strengths
- Broadest provider support incl. local models and ACP reuse of Claude/Codex/Gemini subscriptions (opinion, 2026-11)
- Recipes + scheduling make repeatable headless jobs easy (opinion, 2026-11)

## Weaknesses
- No public benchmark rows: absent from Snorkel TB 2.1 and Artificial Analysis harness list; Epoch only mentions it as an agent (measured, 2026-11)
- JSON output lacks session id and cost; status always 'completed' (measured, 2026-04)

## Models
- `<provider-specific>`: 50+ providers: anthropic, openai, google, bedrock, vertex, azure, databricks, openrouter, ollama, lmstudio, xai, mistral, groq, github copilot, litellm, sno…
- flags: model `--provider <P> --model <M> [local]; env GOOSE_PROVIDER/GOOSE_MODEL [docs]`; effort none

## Unique powers
- Recipes (YAML) with params and sub-recipes; `goose schedule` cron runs
- Any provider incl. local models and ACP wrappers of other agents' subscriptions
- Gateways (e.g. Telegram), `goose serve`, ACP server
- --container for extension isolation

## Quota and limits
- plans: Free/open source; cost is the chosen provider's billing
- budget flags: ["--max-turns <N>","--max-tool-repetitions <N>","GOOSE_MAX_TURNS env (default 1000)"]
- notes: Only metadata.total_tokens in output; no cost, no quota view.

## Pricing
- No goose charge; provider costs only. GOOSE_DISABLE_SESSION_NAMING=true avoids an extra naming model call [docs].

## Live tests (newest last)
- Configured provider here was claude-code (goose shells out to the claude CLI). With that CLI not logged in, goose exits 0 with status completed, 0 tokens and no assistant message; any-agent now reports that as an error. (live, 2026-11-25)

## Gotchas
- Default GOOSE_MODE=auto = full autonomy; set GOOSE_MODE=chat and `--no-profile` for no-tools
- Local install 1.30.0 is far behind upstream 1.61-1.63+; re-verify GOOSE_MODE=chat after upgrading (strict GOOSE_MODE validation landed upstream)
- Detect failure from exit code + stderr, not metadata.status
- Unconfigured here: needs `goose configure` or env provider vars by the user
- Session naming costs an extra model call unless GOOSE_DISABLE_SESSION_NAMING=true
- -q/--quiet needed to keep text output clean

## Raw headless argv
`goose run -t <prompt> --output-format json --no-session -q --max-turns 20`

More: https://goose-docs.ai/docs/tutorials/headless-goose · https://goose-docs.ai/docs/guides/goose-permissions · https://goose-docs.ai/docs/getting-started/providers · full notes in research/goose.md (repo).
