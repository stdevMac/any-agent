# Charm Crush (`crush`, Charm (charmbracelet))

Checked v0.102.0 (GitHub release 2026-11-19) on 2026-11-25. Callable: `any-agent ask crush --mode chat -- "..."`.

## Strengths
- Simple one-shot `crush run` with stdin piping and session continue (measured, 2026-11)
- Session cost/tokens retrievable as JSON after run (measured, 2026-11)

## Weaknesses
- No JSON/stream-JSON output for `crush run` (measured, 2026-11)
- No read-only or plan flag for headless runs; run auto-approves all permissions (measured, 2026-11)

## Models
- `provider/model`: Any model from configured providers (Catwalk catalog; `crush update-providers`); 'model' or 'provider/model' to disambiguate
- flags: model `-m / --model <model|provider/model> (also --small-model)`; effort `--reasoning-effort <level> (levels depend on model; invalid values rejected lis…`

## Unique powers
- LSP-backed code context
- Huge provider catalog incl. local models and Copilot/ChatGPT/Grok subscription logins
- Client/server architecture (crush serve, --host) so runs can attach to a running server
- `crush stats` usage statistics across projects

## Quota and limits
- plans: ["BYO provider keys","Charm Hyper","GitHub Copilot / ChatGPT / Grok account logins"]
- how to inspect headless: Per-session cost/tokens via `crush session last --json`; aggregate via `crush stats` (--all, --crawl-dir). No provider quota inspection.

## Pricing
- Open-source (FSL license); costs are the provider's.

## Gotchas
- `crush run` auto-approves every permission request; restrict via crush.json permissions (allow/deny tools) instead.
- Use --quiet to hide the spinner in scripts; --verbose sends logs to stderr.
- If attaching to an older server lacking auto-approve endpoint, tool calls needing permission wait forever (warning logged).
- Concurrent runs: use -s/--session to target a session; --continue picks most recent.

## Raw headless argv
`crush run --quiet Generate a README for this project`

More: https://github.com/charmbracelet/crush · https://github.com/charmbracelet/crush/blob/main/internal/cmd/run.go · https://github.com/charmbracelet/crush/blob/main/internal/cmd/root.go · full notes in research/others.md (repo).
