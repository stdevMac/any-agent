# Google Antigravity CLI (`agy`, Google)

Checked 1.5.17 on 2026-11-25. Callable: `any-agent ask agy --mode chat -- "..."`.
Routing: hard-bugfix #4, large-refactor #3, greenfield-app #2, frontend-ui-design #2, terminal-ops #3, long-context-reading #1, fast-cheap-edits #3, planning-architecture #3, image-generation #3, video-generation #1, multimodal-input #2, data-analysis #2, writing-docs #1, math-reasoning #3, best-of-n #3.

## Strengths
- Antigravity CLI (Gemini 4 Neon, xhigh) scores 59 on the AA Coding Agent Index vs Codex (GPT-6.2 Astra, max) 53; Terminal-Bench 4.1 65 vs 64; SWE-Atlas-QnA 68 vs 55 (measured, 2026-11)
- Gemini 4 Hydrogen: 57% on Terminal-Bench 4.1 (vs 18.2% for 3.8 Flash), AA Intelligence Index 51 at high, 2.5x faster than 3.8 Flash (vendor-reported) (measured, 2026-11)
- Gemini 4 Hydrogen High ranks #13/160 on LMArena Code Arena WebDev, score ~1703 (±14) — good front-end/UI generation (measured, 2026-11)
- Only CLI here with first-class image generation in a coding agent plus Google Search grounding (opinion, 2026-11)

## Weaknesses
- Very token/turn-hungry: 13.8M tokens and 177 turns per task vs Codex 4.67M/51; $6.86 vs $5.12 per task; 30.5 vs 25.1 min (measured, 2026-11)
- Hydrogen's SWE-sweep/Terminal-Bench numbers partly self-computed on Antigravity CLI v1.4.8; reproducibility questioned (opinion, 2026-11)
- Quota opaque and reported inaccurate by users (/usage showing 100% while nearly empty; unpredictable 5-h windows) (opinion, 2026)

## Models
- `gemini-4-hydrogen-high`: Gemini 4 Hydrogen, high effort (Google's default 'high' setting); released 2026-11-12, 1M input
- `gemini-4-hydrogen-xhigh`: Hydrogen 'Extra' thinking tier
- `gemini-4-hydrogen-medium`:
- `gemini-4-hydrogen-low`:
- `gemini-3.8-flash-high`: free/Plus access only until 2026-11-30 per plans page
- `gemini-3.8-flash-medium`:
- `gemini-3.8-flash-low`:
- `claude-sonnet-4-6`: Claude Sonnet 4.6 (Thinking), third-party partner model
- flags: model `--model (slugs from `agy models`; list is account/plan-dependent, e.g. Gemini 4…`; effort `--effort low|medium|high|xhigh|max (model-dependent); effort is also baked into…`

## Unique powers
- Built-in image generation tool (generate_image) — used headlessly by generate_image_via_agy in mcp-store packs/cli-bridge/index.ts (prompt asks it to save image.png into cwd; run with --sandbox --disable-slash-commands)
- Remote Agents (--remote-agent, --project, --new-project): Google-hosted sessions that survive laptop sleep; AI Pro/Ultra personal accounts only; NOT available in print mode
- Remote Control daemon (agy remote-control start) + browser view; mic-serve
- Third-party models (Claude Sonnet/Opus 4.6, GPT-OSS) on the same Google quota
- Structured output: --json-schema (schema string, file, or primitive type) -> structured_output

## Quota and limits
- plans: Free & Google AI Plus: 'meaningful quota, refreshed weekly' (Gemini 4 Hydrogen; Gemini 3.8 Flash until 2026-11-30). AI Pro: high quota refreshed every 5 h until a weekly cap; paid-tier third-party models. AI Ultra: highest 5-h and weekly limits, fronti…
- rate limits: Measured by agent work, not prompt count; exact numbers unpublished; per model group (Gemini Flash, Gemini Pro, Claude, GPT) a shared weekly and a shared 5-hour limit.
- budget flags: ["--print-timeout <duration>"]

## Pricing
- Subscription quota (Google AI plans) or GEMINI_API_KEY/Vertex per-token. Hydrogen API price $1.50/M in, $7.50/M out (9to5google 2026-11-12). JSON reports tokens, never cost. Quota is visible only in the interactive /usage (/quota) and /credits panels and custom statusLine commands.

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
- Free/Plus lose Gemini 3.8 Flash on 2026-11-30; model list differs per plan, so read `agy models` at runtime.
- MODEL_CAPACITY_EXHAUSTED 503s are retried internally since 1.5.17; enterprise empty prepaid wallet now fails fast.
- `agy agents` prints nothing when no custom agents are defined.

## Raw headless argv
`agy -p=<prompt> --output-format json --mode plan --disable-slash-commands --model=<model>`

More: https://antigravity.google/docs/getting-started?tab=cli · https://antigravity.google/docs/cli/headless · https://antigravity.google/docs/plans?app=cli · full notes in research/agy.md (repo).
