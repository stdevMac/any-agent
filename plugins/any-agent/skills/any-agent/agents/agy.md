# Google Antigravity CLI (`agy`, Google)

Checked 1.5.27 on 2026-12-09. Callable: `any-agent ask agy --mode chat -- "..."`.
Routing: hard-bugfix #4, large-refactor #3, greenfield-app #2, frontend-ui-design #2, terminal-ops #3, long-context-reading #1, web-research #3, fast-cheap-edits #3, planning-architecture #3, image-generation #2, video-generation #1, multimodal-input #2, data-analysis #2, writing-docs #1, math-reasoning #3, best-of-n #3.

## Strengths
- Antigravity CLI (Gemini 4 Neon, xhigh) scores 59 on the AA Coding Agent Index vs Codex (GPT-6.2 Astra, max) 53; Terminal-Bench 4.1 65 vs 64; SWE-Atlas-QnA 68 vs 55 (measured, 2026-11)
- Gemini 4 Hydrogen: 57% on Terminal-Bench 4.1 (vs 18.2% for 3.8 Flash), AA Intelligence Index 51 at high, 2.5x faster than 3.8 Flash (vendor-reported) (measured, 2026-11)
- Gemini 4 Hydrogen High ranks #13/160 on LMArena Code Arena WebDev, score ~1703 (±14) — good front-end/UI generation (measured, 2026-11)
- Built-in image generation (Nano Banana 3, #4 Image Edit on Arena) plus native Google Search grounding and live headless quota (`agy usage --json`) (documented, 2026-12)

## Weaknesses
- Very token/turn-hungry: 13.8M tokens and 177 turns per task vs Codex 4.67M/51; $6.86 vs $5.12 per task; 30.5 vs 25.1 min (measured, 2026-11)
- Hydrogen's SWE-sweep/Terminal-Bench numbers partly self-computed on Antigravity CLI v1.4.8; reproducibility questioned (opinion, 2026-11)
- Quota opaque and reported inaccurate by users (/usage showing 100% while nearly empty; unpredictable 5-h windows) (opinion, 2026)

## Models
- `gemini-4-neon-high`: Gemini 4 Neon, high effort; 1M ctx; API $3/$15 per M ($0.15 cached) [live `agy models` 1.5.27]
- `gemini-4-neon-xhigh`: Gemini 4 Neon, xhigh effort; AA Coding Agent Index ~59
- `gemini-4-neon-medium`: Gemini 4 Neon, medium effort
- `gemini-4-neon-low`: Gemini 4 Neon, low effort
- `gemini-4-carbon-high`: Gemini 4 Carbon, high effort; 1M ctx; API $4/$20 per M (doubled Dec 1, 2026; no xhigh slug)
- `gemini-4-carbon-medium`: Gemini 4 Carbon, medium effort
- `gemini-4-carbon-low`: Gemini 4 Carbon, low effort
- `gemini-4-hydrogen-high`: Gemini 4 Hydrogen, high effort; 1M ctx; fast workhorse, API $1.50/$7.50 per M
- `gemini-4-hydrogen-xhigh`: Gemini 4 Hydrogen, xhigh effort
- `gemini-4-hydrogen-medium`: Gemini 4 Hydrogen, medium effort
- `gemini-4-hydrogen-low`: Gemini 4 Hydrogen, low effort
- `gemini-pro-orchestrator`: Orchestrator (Carbon): dynamic multi-model planner/executor routing
- flags: model `--model (slugs from `agy models`; 20 live slugs on 1.5.27; gemini-3.8-flash, cl…`; effort `--effort none|low|medium|high|xhigh|max (model-dependent); effort is also baked…`

## Unique powers
- Built-in image generation tool (generate_image; Nano Banana 3 released Dec 2026) plus Google Search grounding
- Remote Agents (--remote-agent, --project, --new-project): Google-hosted sessions that survive laptop sleep; AI Pro/Ultra personal accounts only; NOT available in print mode
- Remote Control daemon (agy remote-control start) + browser view; mic-serve; `agy conversations` session inspection
- Third-party partner models (Claude Opus 5.5, Claude Sonnet 5.5) and Orchestrator on the same Google quota
- Structured output: --json-schema (schema string, file, or primitive type) -> structured_output

## Quota and limits
- plans: Free & Google AI Plus: 'meaningful quota, refreshed weekly' (Gemini 4 Hydrogen; Gemini 3.8 Flash until 2026-11-30). AI Pro: high quota refreshed every 5 h until a weekly cap; paid-tier third-party models. AI Ultra: highest 5-h and weekly limits, fronti…
- rate limits: Measured by agent work, not prompt count; exact numbers unpublished; per model group (Gemini Flash, Gemini Pro, Claude, GPT) a shared weekly and a shared 5-hour limit.
- how to inspect headless: agy usage --json (verified live on 1.5.27: returns zero-PII command.data.groups[].buckets[] with 5h/weekly remaining_fraction and reset_time for Gemini and Claude/GPT groups)
- budget flags: ["--print-timeout <duration>"]

## Pricing
- Subscription quota (Google AI plans) or GEMINI_API_KEY/Vertex per-token. API rates (Dec 2026): Carbon $4/$20 per M (doubled Dec 1 from $2/$10), Neon $3/$15, Hydrogen $1.50/$7.50. JSON reports tokens, never cost. Headless quota via `agy usage --json`.

## Live tests (newest last)
- chat pass (~24k input tokens, 10 s). (live, 2026-11-25)
- Second call in the same hour failed: status ERROR "Individual quota reached ... Resets in 2h25m" (exit 3). The consumer quota is small: budget agy calls. (live, 2026-11-25)
- Quota error "Resets in 1h20m32s" put agy on a cooldown: the next ask was refused and route listed it under cooling_down until the stated time. (live, 2026-11-26)
- read/write still unverified: the cooldown was still active when the write test ran. (live, 2026-11-26)

## Gotchas
- Glue the prompt: -p=<text>; stdout = answer, stderr = diagnostics/soft-deny notices.
- Approval-required actions in headless are SOFT-DENIED: run still exits 0 — check stderr/response if the task needed a write.
- Default -p mode is 'auto' (writes in workspace + safe commands without asking, and since 1.5.16 additive/out-of-workspace writes inside a VCS repo); pass --mode plan for read-only.
- Pass --disable-slash-commands when the prompt holds untrusted text (otherwise /commands and skills expand in print mode).
- --remote-agent does not support print mode (docs); changelog 1.5.14 says plan mode works in remote sessions while the docs page says only default mode — treat remote as interactive-only.
- gemini-3.8-flash, claude-4-6, and gpt-oss-120b were removed from `agy models` by Dec 2026; model list differs per plan, so read `agy models` at runtime.
- Gemini 4 Carbon has no `xhigh` slug (`low`, `medium`, `high` only), and its API price doubled to $4/$20 on 2026-12-01.
- MODEL_CAPACITY_EXHAUSTED 503s are retried internally since 1.5.17; enterprise empty prepaid wallet now fails fast.

## Raw headless argv
`agy -p=<prompt> --output-format json --mode plan --disable-slash-commands --model=<model>`

More: https://antigravity.google/docs/getting-started?tab=cli · https://antigravity.google/docs/cli/headless · https://antigravity.google/docs/plans?app=cli · full notes in research/agy.md (repo).
