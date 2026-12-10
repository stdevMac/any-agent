# Gemini CLI (`gemini`, Google)

Checked 0.66.0 on 2026-11-25. Callable: `any-agent ask gemini --mode chat -- "..."`.

## Strengths
- Gemini 3.5 Flash and Gemini 3.1 Pro Preview tie at 67.42% on Terminal-Bench 2.0 (ranks 4-5; Terminus 2 harness, not Gemini CLI) (measured, 2026-06)
- Cheap, scriptable headless JSON with per-model token stats, distinct exit codes and plan (read-only) approval mode (opinion, 2026-11)
- Google Search grounding built in (google_web_search) for current-info lookups (opinion, 2026-11)

## Weaknesses
- Google says Gemini CLI 'has not been optimized for Gemini 4 Argon' and points to Antigravity; Gemini 4 models are not in the 0.66.0 bundle (measured, 2026-11)
- Product is in maintenance for enterprise only; individual Pro/Ultra/free users were cut off 2026-06-18 (measured, 2026-05)
- Legacy default gemini-2.5-pro scores only 30.34% on Terminal-Bench 2.0 (rank 44) — always pin a 3.x model (measured, 2026-06)

## Models
- `auto` (default): alias GEMINI_MODEL_ALIAS_AUTO; CLI routes between Pro and Flash (docs: 'Auto (Gemini 3)' = gemini-3-pro-preview + gemini-3-flash-preview)
- `pro`: alias
- `flash`: alias
- `flash-lite`: alias
- `gemini-3.1-pro-preview`: PREVIEW_GEMINI_3_1_MODEL in bundle; strongest Pro reachable here
- `gemini-3-pro-preview`: PREVIEW_GEMINI_MODEL
- `gemini-3.8-flash`: LATEST_GEMINI_FLASH_MODEL in bundle
- `gemini-3.5-flash`: BASE_GEMINI_FLASH_MODEL
- `gemini-3.5-flash-lite`: LATEST_GEMINI_FLASH_LITE_MODEL
- `gemini-3-flash-preview`: PREVIEW_GEMINI_FLASH_MODEL
- `gemini-2.5-pro`: DEFAULT_GEMINI_MODEL constant (legacy fallback)
- `gemini-2.5-flash`: legacy
- flags: model `-m/--model`; effort none

## Unique powers
- Policy Engine (--policy/--admin-policy) for fine-grained tool approval
- Local Gemma model routing (`gemini gemma setup|start|status`, LiteRT-LM server)
- ACP server mode (--acp) for editor integration
- --worktree isolation
- Open-source (Apache-2.0) npm package

## Quota and limits
- plans: Per quota-and-pricing page (updated 2026-06-18): Code Assist Standard 1,500 req/user/day; Code Assist Enterprise and Workspace AI Ultra 2,000; free Gemini API key 250/day Flash-only; pay-as-you-go API key / Vertex billed per token. The personal-login t…
- rate limits: Per-user per-minute limits, unspecified; vary with service load
- budget flags: []

## Pricing
- Subscription quota for Code Assist orgs; otherwise per-token Gemini API / Vertex pricing. JSON output reports tokens, never cost.

## Live tests (newest last)
- Fails with code 41 "Please set an Auth method" on a consumer login, as expected after the 2026-06-18 cutoff; works only with GEMINI_API_KEY, Vertex or GCA. The JSON error comes on stderr. (live, 2026-11-25)

## Gotchas
- A positional prompt opens the TUI; always use --prompt=<text> for headless.
- Untrusted folders: project agents/settings skipped; --skip-trust trusts the cwd for the session only (use only for scratch dirs).
- No effort/thinking flag and no turn/budget flag on the CLI (maxSessionTurns exists only as a setting; exit 53 when exceeded).
- --allowed-tools is deprecated in favour of the Policy Engine.
- Broken extension dirs print warnings on stderr (e.g. missing gemini-extension.json); parse stdout only.
- Consumer Google login is no longer served since 2026-06-18; expect auth/entitlement errors unless using a paid API key, Vertex or a Code Assist Standard/Enterprise license.

## Raw headless argv
`gemini --prompt=<prompt> --output-format json --approval-mode plan --skip-trust --model=<model>`

More: https://geminicli.com/docs/ · https://geminicli.com/docs/cli/headless/ · https://geminicli.com/docs/cli/model/ · full notes in research/gemini.md (repo).
