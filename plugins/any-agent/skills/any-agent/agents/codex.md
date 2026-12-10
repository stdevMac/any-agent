# OpenAI Codex CLI (`codex`, OpenAI)

Checked codex-cli 0.171.0 (upstream 0.175.0 released 2026-12-09) on 2026-12-09. Callable: `any-agent ask codex --mode chat -- "..."`.
Routing: hard-bugfix #3, large-refactor #2, greenfield-app #3, frontend-ui-design #3, code-review #1, terminal-ops #4, long-context-reading #3, web-research #2, fast-cheap-edits #1, planning-architecture #2, image-generation #1, multimodal-input #3, data-analysis #3, math-reasoning #1, best-of-n #1.

## Strengths
- Codex CLI + GPT-6 Astra is #1 on Terminal-Bench 2.1 at 87.4% +/-1.8. Codex CLI + GPT-5.5 is #3 at 83.2%. (measured, entries)
- Codex CLI was the top-ranked named CLI agent on Terminal-Bench 2.0 (82.2% with GPT-5.5). (measured (third-party compilation), 2026-06)
- It is the safest default for unattended delegation: exec is read-only sandboxed unless widened, with JSONL events and schema output. (opinion, 2026-11)
- It has large context windows: 500k on gpt-6.2-sol and gpt-6.1-*, max 872k. (documented, 2026-11)

## Weaknesses
- Plus-tier 5-hour windows are tight on the flagship model (about 17-180 local messages for GPT-6.2 Sol). (documented, 2026-11)
- There is no standardized SWE-bench Pro entry for GPT-6.x models (Claude Opus 5.5 reports 89.9%, vendor-reported). (measured (absence), 2026-10)
- Claude Opus 5.5 leads LMArena WebDev (Oct 2026), and one Sept 2026 aggregator puts GPT 6 Astra Max at #1, so evidence for frontend work is mixed. (measured (conflicting sources), 2026-10)
- There are no headless quota visibility, budget flag, or dedicated effort flag. (documented, 2026-11)

## Models
- `gpt-6.2-sol` (default): Priority 1 in catalog: 'Fast, go-to model for coding and everyday work.' 500k CLI ctx (max 872k; 1.05M API), default effort medium, API $2/$10 per M ($0.1…
- `gpt-6.2-astra`: 'Most capable model for complex coding and professional work.' 272k CLI ctx (max 872k; 1.05M API), default effort low, API $8/$40 per M ($0.40 cached) [local]
- `gpt-6.1-terra`: Visual understanding and computer use. 500k CLI ctx (max 872k), default effort low [local]
- `gpt-6.1-sol`: Previous generation, 500k CLI ctx (max 872k), default effort medium [local]
- `gpt-6-astra`: Previous generation, 272k CLI ctx. Tops Terminal-Bench 2.1 inside Codex CLI [local + leaderboard]
- `gpt-6-sol`: Legacy, 272k CLI ctx, default effort medium [local]
- `gpt-6-luna`: Fast and affordable; most messages per plan window. No `ultra` effort [local + docs pricing]
- `gpt-5.6-sol / gpt-5.6-terra / gpt-5.6-luna`: Legacy 272k CLI ctx. Note: OpenAI API `gpt-5` / `gpt-5-mini` / `gpt-5-nano` / `gpt-5-pro` shut down 2026-12-11 (`gpt-5.5` already rem…
- `gpt-reserve / codex-auto-review`: Hidden catalog models (`visibility: hide`) in 0.171.0 (`gpt-daybreak-*` removed) [local]
- flags: model `-m/--model <slug> [local]; --oss with --local-provider lmstudio|ollama for loca…`; effort `No dedicated flag. Use `-c model_reasoning_effort="<level>"` (key shown in docs…`

## Unique powers
- `codex review` / `codex exec review` for non-interactive code review: --uncommitted, --base BRANCH, --commit SHA [local]
- --output-schema FILE gives a JSON-Schema-constrained final answer [local + docs]
- `ultra` effort with automatic task delegation [local]
- Read-only sandbox by default in exec: safe to delegate analysis [docs]
- OS-level sandbox modes (workspace-write) that most rivals lack [local]

## Quota and limits
- plans: Included in ChatGPT Free, Go, Plus, Pro, Business, Edu and Enterprise. API-key use is billed separately at API rates [docs pricing].
- rate limits: Plus and Standard Business get estimated local messages per 5-hour window (e.g. GPT-6.2 Sol about 17-180; GPT-6 Luna about 350-3,000). Pro currently has no 5-hour limit. Weekly limits may apply. Cloud tasks use more of the allowance. Plus/Pro can…
- how to inspect notes: `/status` only inside an interactive session; dashboard at chatgpt.com/codex/settings/usage [docs]. exec JSONL gives per-turn token usage only, with no remaining-quota field [docs].
- budget flags: []

## Pricing
- Usage counts against the ChatGPT plan when logged in with ChatGPT. Direct API rates (inputs <=272k): GPT-6.2 Astra $8/$40 per M ($0.40 cached), GPT-6.2 Sol $2/$10 per M ($0.10 cached). Fast service tier on gpt-6.2-sol is 2x speed with increased usage [local]. No per-run spend cap flag.

## Live tests (newest last)
- chat/read/write pass (codex-cli, default model). ~25k input tokens of harness overhead for a one-word answer. (live, 2026-11-25)
- write mode in a non-git folder is refused by codex itself ("Not inside a trusted directory"); any-agent keeps that check for write/yolo (git is the undo) and skips it for chat/read. (live, 2026-11-25)
- `exec --json` turn.completed carries usage (incl. reasoning_output_tokens) but no rate_limits: remaining quota is not visible headlessly. (live, 2026-11-25)
- As host: ran any-agent itself, route skipped codex, calling codex from codex was refused without --allow-self, ANY_AGENT_MAX_DEPTH=1 refused the nested call. (live, 2026-11-26)
- --resume works (`exec ... resume <id> -- P`, recalled a secret word). --image works (named the colour of a PNG). (live, 2026-11-26)
- write mode with no --cwd runs in a scratch folder and any-agent returns the files it made (scratch_dir, files). (live, 2026-11-26)
- Mini eval (6 one-line checkable tasks: math, code-reading, debugging, tokenization, knowledge, extraction): 6/6 correct, 6/6 answer-only as asked, 0 failed, median 30.6s. Too small to rank agents; a smoke check only (live, 2026-11-26)

## Gotchas
- codex exec has no hard no-tools flag (clis.ts comment holds on 0.171.0). The read-only sandbox is already the default, so clis.ts passing `--sandbox read-only` is redundant but harmless.
- Fails outside a git repo unless --skip-git-repo-check (clis.ts passes it for scratch dirs).
- -a/--ask-for-approval and --search are top-level `codex` flags and are NOT in `codex exec --help`. Use -c approval_policy=... / -c web_search=... instead.
- `--full-auto` is no longer supported; use --sandbox workspace-write and/or --approve-for-me [docs].
- Global options such as -C and --sandbox must come BEFORE the `resume` subcommand to apply [docs].
- Project config and project MCP servers load only for trusted projects; pass --trust or they are skipped silently [docs].
- --ignore-user-config and --ignore-rules give reproducible runs [local + docs].
- Upstream 0.175.0 (2026-12-09) replaced legacy `codex cloud`/`codex apply` with `codex exec --cloud` and deprecated `-c`/`--config` outside recognized legacy keys (`model_reasoning_effort` still works, monitor on upgrade…

## Raw headless argv
`codex exec --json --sandbox read-only -m gpt-6.2-sol -- <prompt>`

More: https://learn.chatgpt.com/docs/non-interactive-mode · https://learn.chatgpt.com/docs/pricing · https://learn.chatgpt.com/docs/config-file/config-basic · full notes in research/codex.md (repo).
