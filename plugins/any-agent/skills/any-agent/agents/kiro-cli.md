# Kiro CLI (`kiro-cli`, AWS (Kiro))

Checked 3.6.2 (changelog, released 2026-11-25) on 2026-11-25. Not in the any-agent registry yet: no verified headless spec.

## Strengths
- Rich documented headless mode with API-key auth, stream-json, explicit exit codes (3 MCP failure, 4 agent/mode not found) (measured, 2026-11)
- Very fast release cadence (3.0.0 to 3.6.2 in November 2026) (measured, 2026-11)
- Broad multi-vendor model catalog with transparent credit multipliers (measured, 2026-11)

## Weaknesses
- No single-JSON result for chat and no machine-readable session id/credits in headless; feature request closed as not planned (measured, 2026-09)
- stream-json event schema largely undocumented beyond runError (measured, 2026-11)
- Closed-source binary (measured, 2026-11)

## Models
- `auto`: Model router labeled 'recommended'; may route outside approved list / outside EU on EU profiles
- `Claude Opus 5.5`: Display name; 2.0x credits; 1M context. Exact CLI id via `kiro-cli chat --list-models --format json`
- `Claude Sonnet 5.5`: Display name; 1.3x credits; 1M context
- `Claude Haiku 5.5`: Display name; 0.06x credits up to 100K tokens, 0.3x above
- `Claude Fable 5.1`: Display name; 6x credits; Enterprise; US inference only
- `GPT-5.6 Sol`: Display name; 4.4x credits up to 272K, 8.8x above
- `GPT-5.6 Terra`: Display name; 2.2x credits up to 272K
- `GPT-5.6 Luna`: Display name; 0.6x credits up to 272K
- `Grok 4.7`: Display name; experimental; not on Free tier
- `Kimi K3`: Display name; 2.4x; US only
- `Qwen3 Coder Next`: Display name; open weight; 0.05x; experimental
- flags: model `--model <MODEL>`; effort `--effort <low|medium|high|xhigh|max>`

## Unique powers
- Spec mode (--mode spec) for spec-driven development
- Managed cloud sandbox sessions (--cloud, --repo) including VPC connectivity (3.5.0)
- Hook system that can rewrite tool inputs and answer permission prompts
- Credit-based access to many vendors' models (Claude, GPT, Grok, Kimi, open-weight) under one subscription

## Quota and limits
- plans: ["Free $0 / 50 credits","Pro $20 / 1,000 credits","Pro+ $40 / 2,000","Pro Max $100 / 5,000","Power $200 / 10,000","Teams/Enterprise $20/seat, 500 pooled credits per seat","Add-on credits $0.04/credit"]
- rate limits: Throttling surfaced as runError retryErrorType THROTTLING; numeric limits not documented.

## Pricing
- Credits consumed per request with per-model multipliers (e.g. Opus 5.5 2.0x, Haiku 5.5 0.06x). Session credit usage shown in /usage and status line (3.1.0) but interactive only; dashboard updates at least every 5 minutes.

## Gotchas
- Headless default harness is V2 unless --v3/--agent-engine v3 is passed; name the harness explicitly.
- --output-format stream-json requires V2 or V3 engine; not in the chat flag table, documented only in headless guide.
- Stored login overrides KIRO_API_KEY.
- --trust-tools cannot approve Hook confirmations; without --trust-all-tools they are denied.
- --agent overrides --mode (warning on stderr); --mode spec with --cloud exits 4.
- New V2/V3 prompt exceeding context window exits 1.
- KIRO_HEADLESS_WORKFLOW_TIMEOUT_SECS default 21600; invalid values silently fall back.
- V3 enables knowledge and code intelligence by default; saved compaction/toolSearch settings apply to headless.

## Raw headless argv
`kiro-cli chat --no-interactive --v3 --trust-all-tools --output-format stream-json Summarize open TODOs in src/`

More: https://kiro.dev/docs/cli/headless/ · https://kiro.dev/docs/reference/cli-commands/ · https://kiro.dev/changelog/cli/ · full notes in research/others.md (repo).
