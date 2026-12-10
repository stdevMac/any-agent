# Augment Auggie CLI (`auggie`, Augment Code)

Checked 1.2.3 (npm latest, published 2026-11-25; 1.3.0-prerelease also on npm) on 2026-11-25. Not in the any-agent registry yet: no verified headless spec.

## Strengths
- Context engine indexing as a core feature for large codebases (opinion, 2026-11)
- Very granular permission policy system across managed/repo/user settings (measured, 2026-11)

## Weaknesses
- --mode json event schema not documented (measured, 2026-11)
- 1.x introduced many breaking flag renames (--quiet/--output-format json -> --mode, login -> auth login) (measured, 2026-11)
- Requires paid Augment plan; non-interactive mode may be disabled by enterprise agreements (measured, 2026-11)

## Models
- `Claude Opus 5.5`: Display name; $4/$20 per M tokens. Exact ids via `auggie model list`.
- `Claude Sonnet 5.5`: Display name; $2/$10 per M
- `Claude Haiku 5.5`: Display name; 100K context
- `Claude Fable 5.1`: Display name; $10/$50 per M
- `GPT-6.1 Sol`: Display name
- `GPT-6.1 Terra`: Display name
- `Gemini 4 Neon`: Display name; 1M context; default effort high
- `Gemini 3.8 Flash`: Display name
- `Grok 4.7`: Display name
- `Kimi K3`: Display name
- `DeepSeek V4.1 Flash 1017`: Display name
- `Prism`: Augment ensemble routers (Claude+Gemini, GPT)
- flags: model `--model <name>[:<effort>]`; effort `--thinking <effort> (or :<effort> suffix on --model; `default` clears)`

## Unique powers
- Augment Context Engine: automatic codebase indexing, multi-repo (--add-workspace, --discover-workspaces)
- Expose codebase-retrieval to other agents via `auggie --mcp`
- Fine-grained permission rules incl. webhook-policy and script-policy
- Per-run cost/credit reporting via --show-cost

## Quota and limits
- plans: ["Business $100/month incl. $100 usage, up to 50 seats, then pay-as-you-go","Enterprise"]
- how to inspect headless: --show-cost adds cost/credit usage to print-mode output; `auggie session stats [sessionId]`

## Pricing
- Token-based USD billing at per-model rates plus 40% service fee; compute $0.19/hour (Cosmos). Budgets set in web dashboard.

## Gotchas
- `ask-user` permission rules are denied when there is no interactive UI (print mode).
- Permission rules must be objects ({toolName, permission:{type}}); bare strings are dropped with a warning.
- Across sources the most restrictive rule wins.
- Tool names changed in 1.x to read/edit/write/grep/find/bash.
- Default text output appends a Request ID line; use --mode json to avoid it.
- Old 0.x docs (README) still show --quiet and `auggie login`.

## Raw headless argv
`auggie --print --mode json --show-cost Summarize the staged changes`

More: https://docs.augmentcode.com/cli/reference · https://docs.augmentcode.com/cli/automation · https://docs.augmentcode.com/cli/whats-new.md · full notes in research/others.md (repo).
