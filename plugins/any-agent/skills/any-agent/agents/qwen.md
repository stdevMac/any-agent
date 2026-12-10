# Qwen Code (`qwen`, Alibaba (Qwen team))

Checked 0.28.4 stable (2026-11-22); 1.0.0-preview.2 (2026-11-25) on 2026-12-09. Callable: `any-agent ask qwen --mode chat -- "..."`.

## Strengths
- SWE-bench Verified 76.40-77.80% with Qwen 3.7 Max (vendor-reported) (measured, 2026-11)
- Claude-Code-compatible JSON/stream-json result schema with usage and permission_denials (measured, 2026-11)
- Richest headless budget controls of the group (turns, wall time, tool calls) (opinion, 2026-11)

## Weaknesses
- Qwen OAuth is browser-only and unusable in CI; needs API key path for headless (measured, 2026-11)
- No headless quota/usage inspection command (opinion, 2026-11)
- Fast release cadence with 1.0 preview changing result fields (opinion, 2026-11)

## Models
- `qwen4-max` (default): Flagship (Dec 2026): 2.4T MoE (71B active), 1M ctx, $1.50/$4.50 per M, 45.2% Terminal-Bench 4.1
- `qwen4-35b-a3b`: Efficient coding MoE (35B total, ~3B active; also top local coding model via Ollama)
- `qwen3.8-max`: Previous flagship (27.0% TB 4.1)
- `qwen3.7-plus`:
- `qwen3-coder-plus`: Coder line
- `qwen3-coder-next`:
- `glm-5.4 / glm-5.3`: Third-party via Coding Plan / OpenAI-compatible
- `kimi-k3.1-pro`: Third-party via Coding Plan / OpenAI-compatible
- `MiniMax-M4`: Third-party via Coding Plan / OpenAI-compatible (2.74T MoE, 1M ctx, Dec 2026)
- flags: model `-m/--model <id> (default from settings model.name; --fallback-model, --advisor)`; effort none

## Unique powers
- --json-schema structured output in headless
- Run budgets: --max-wall-time (exit 55), --max-tool-calls, --max-subagent-depth
- LLM-classifier auto approval mode
- Agent Arena, Dynamic Workflows, channels (Telegram etc.), qwen serve daemon
- SDKs in TS/Python/Java

## Quota and limits
- plans: Qwen OAuth Plus/Pro subscription; ModelStudio Coding Plan (weekly quota) / Token Plan; QwenCloud Token Plan; BYOK pay-per-token
- rate limits: Coding Plan has weekly quota; exact numbers not in CLI docs
- budget flags: ["--max-session-turns","--max-wall-time","--max-tool-calls","--max-subagent-depth"]

## Pricing
- No free tier mentioned in current auth docs. Coding Plan/Token Plan via Alibaba Cloud ModelStudio; BYOK billed by provider.

## Gotchas
- -o json emits an ARRAY; take the last element for the result.
- Positional query and -p cannot be combined; -p text is appended to piped stdin.
- --max-wall-time exits with code 55.
- qwen auth subcommand no longer exists.

## Raw headless argv
`qwen -p <prompt> -o json --approval-mode plan -m <model> --max-session-turns 20`

More: https://qwenlm.github.io/qwen-code-docs/en/users/features/headless/ · https://qwenlm.github.io/qwen-code-docs/en/users/configuration/auth/ · https://github.com/QwenLM/qwen-code · full notes in research/others.md (repo).
