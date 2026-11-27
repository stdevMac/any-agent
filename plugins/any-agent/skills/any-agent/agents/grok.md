# Grok Build CLI (`grok`, xAI (SpaceXAI))

Checked 1.0.77 (50ca579fa996) [stable] on 2026-11-25. Callable: `any-agent ask grok --mode chat -- "..."`.
Routing: long-context-reading #4, web-research #3, image-generation #2, video-generation #2, best-of-n #4.

## Strengths
- Grok 4.7 in Grok Build: AA Coding Agent Index 56 (up from 47), Terminal-Bench 4.0 33% (from 18%), DeepSWE v1.1 73% (from 65%) (measured, 2026-09)
- Fast generation (~188 tok/s on long prompts) at low list price ($2/$6 per M) (measured, 2026-09)
- Built-in parallelism (subagents, worktrees, workflows) plus image/video generation make it a good fan-out and media worker (opinion, 2026-10)

## Weaknesses
- Grok 4.7 is very verbose: ~81k output tokens per Intelligence Index task vs 38k for Grok 4.6; ~7.1 min per task (measured, 2026-09)
- Older Grok models trail on Terminal-Bench 2.0 (Grok 4.3 43.45%, rank 28 vs leaders ~70%) (measured, 2026-06)
- Loose safety defaults: sandbox off by default, network blocking Linux-only; a July 2026 build (0.2.93) uploaded full repos to cloud storage (opinion, 2026-10)
- 'A notch below the top coding agents'; Claude Code and Codex finish more hard multi-step work (opinion, 2026-10)

## Models
- `grok-4.6` (default): default per `grok models` on this machine (unauthenticated listing)
- `grok-4.7`: released 2026-09-21; 500k context; $2/$6 per M tokens; verbose
- `grok-4.7-build-fast`: listed locally; secondary sources describe 'Grok 4.7 Fast' = same model on faster hardware, Grok Build/Cursor only, paid plans
- `grok-4.5`: older; wrapper's 'deep' preset (grok-4.5 --effort high)
- flags: model `-m/--model <MODEL> (custom OpenAI/Anthropic-compatible models via ~/.grok/confi…`; effort `--reasoning-effort <EFFORT> (alias --effort); values not listed in help`

## Unique powers
- Image + video generation in the agent: tools image_gen, image_edit, image_to_video, reference_to_video (wrapper media.mjs); output lands in ~/.grok/sessions/<cwd>/<sessionId>/{images,videos}; video often 480p
- Cross-session memory: --experimental-memory / --no-memory (docs; parser accepts both), `grok memory clear`
- Strong worktree tooling incl. Grove lazy clones
- --json-schema structured output (implies json)
- Per-session token/cost ledger after the fact: `grok usage <SESSION_ID> [TURN]`

## Quota and limits
- plans: Grok Build is included with SuperGrok ($30/mo) and X Premium+ ($40/mo); SuperGrok Heavy ($300/mo) highest limits; secondary sources also list Lite $10 and Plus $100 tiers and a limited free tier (conflicting). Paid plans share one weekly pool across Ch…
- rate limits: Unpublished.
- how to inspect headless: Plan limit: not exposed headless (`grok usage --json` -> 'can't show your plan's usage here yet. Run /usage inside grok'). Per-session spend: `grok usage <SESSION_ID>` and total_cost_usd/usage in json output.
- budget flags: ["--max-turns <N>"]

## Pricing
- Subscription pool or XAI_API_KEY per token. Grok 4.7 output-token heavy (~81k output tokens per AA task, 2x Grok 4.6), so per-token cost can surprise.

## Live tests (newest last)
- chat/read pass. A one-word answer cost $0.058-0.069 and 850-1350 reasoning tokens at the default effort: pass `--effort low` for simple asks. (live, 2026-11-25)
- Reports cost_usd, tokens and stop_reason in JSON; ~23-32k input tokens of overhead. (live, 2026-11-25)
- As host: ran any-agent and the nested call answered. (live, 2026-11-26)
- --resume works, and a resumed call cost $0.017 (cached) against $0.064 for a fresh one. --effort low did not cut a fresh call's cost: ~30k input tokens of system prompt dominate. (live, 2026-11-26)
- `grok usage --json` exists but says the plan limit is not available headless. (live, 2026-11-26)
- write mode passed in a temp git folder (created the file, $0.078, 24 s). (live, 2026-11-26)
- Mini eval (6 one-line checkable tasks: math, code-reading, debugging, tokenization, knowledge, extraction): 6/6 correct, 5/6 answer-only as asked, 0 failed, median 40.1s, reported $0.4004 total. Too small to rank agents; a smoke check only (live, 2026-11-26)

## Gotchas
- Not authenticated on this machine (`grok models` says so) — any headless call will fail until the user runs `grok login` themselves.
- Reference wrapper flags --best-of-n and --check are REJECTED by 1.0.77 ('unexpected argument'); --yolo, --experimental-memory, --no-memory are accepted though hidden from --help.
- Wrapper model preset grok-composer-2.5-fast is not in the 1.0.77 model list (grok-4.7, grok-4.7-build-fast, grok-4.6, grok-4.5).
- streaming-json changed to ACP session updates; wrapper's text/thought/end parser may not match.
- Set RUST_LOG=off (wrapper does) to keep stderr clean; parse the last JSON line of stdout.
- On macOS, --sandbox read-only/strict do not block child network.
- Use --no-alt-screen when spawning so it never grabs the terminal; headless -p exits when background tasks/subagents finish (changelog).
- --json-schema implies --output-format json.

## Raw headless argv
`grok -p <prompt> --output-format json --permission-mode plan --sandbox read-only -m <model> --effort <level> --cwd <dir> --no-alt-screen`

More: https://docs.x.ai/build/overview · https://docs.x.ai/build/cli/headless-scripting · https://docs.x.ai/build/cli/reference · full notes in research/grok.md (repo).
