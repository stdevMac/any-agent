# Antigravity CLI (`agy`) — v1.5.27, Google — verified 2026-12-09

Google's replacement for Gemini CLI for individual users. It runs Gemini 4 (Neon, Carbon, Hydrogen, Orchestrator) and partner Claude 5.5 models on the same Google quota, with built-in **image generation** and headless quota reporting (`agy usage --json`).

## Headless call
```
agy -p=<text> --output-format json [--mode plan] [--disable-slash-commands] [--model=<slug>] [--effort high] [--print-timeout 15m]
```
- Pass the prompt glued (`-p=`). stdout is the answer; stderr carries diagnostics and soft-deny notices.
- **json** returns `{conversation_id, status, response, error?, duration_seconds, num_turns, structured_output?, usage{input_tokens,output_tokens,thinking_tokens,cache_read_tokens,total_tokens}}`.
  - Success is `status == "SUCCESS"`. Other values: ERROR, CANCELED, INTERRUPTED, INVALID, WAITING, RUNNING.
- **stream-json** emits NDJSON keyed by `event`:
  - `init` {cwd, tools, permission_mode}
  - `step_update` {step_index, state ACTIVE|DONE, step_type, tool_name, text_delta, usage, subagent_info}
  - `result`
- `--input-format stream-json` gives multi-turn over stdin; it needs stream-json output.
- `--json-schema <schema|file|type>` fills `structured_output`.
- An unknown model exits 1 with no fallback. Unauthenticated with no TTY fails with "authentication required".

## Modes and flags (local --help)
- `--mode plan`: read-only.
- `--mode accept-edits`, `--mode auto`.
  - **`-p` defaults to auto**: safe edits and commands run without asking.
  - Risky actions are **soft-denied with exit 0**. Check stderr if the task needed a write.
- `--dangerously-skip-permissions` approves everything.
- `--sandbox` restricts the terminal.
- `--disable-slash-commands`: use it whenever the prompt includes untrusted text.
- Permanent allow rules live in ~/.gemini/antigravity-cli/settings.json `permissions.allow` (e.g. `command(git)`). `--settings <json|path>` applies settings for one run.
- Sessions:
  - resume: `--conversation <id>` (aliases `-r`, `--resume`)
  - continue: `-c/--continue`
- Other: `--add-dir`, `--agent`, `--print-timeout` (default 0 = none), `--log-file`
- No worktree flag.
- Remote agents (`--remote-agent`, `--project`, `--new-project`): Pro/Ultra personal accounts only, and they do **not** work in print mode.
- MCP: `agy mcp add [-t stdio|http] [-e K=V] [-H 'K: V'] <name> <cmdOrUrl>` (flags go before the name).
  - Config: ~/.gemini/config/mcp_config.json, plus workspace .agents/mcp_config.json.
- Plugins: `agy plugin list --json|install|import gemini|claude|validate`.
- Skills are read from ~/.agents/skills, ~/.gemini/skills and .agents/skills.
- Other subcommands: `agy usage --json`, `agy conversations`, `agy acp` (ACP server), `agy remote-control`, `agy changelog`, `agy update`.

## Models (`agy models` on v1.5.27; the list depends on the plan, so read it at runtime)
- `gemini-4-neon-{low,medium,high,xhigh}`: Gemini 4 Neon, 1M context, API $3/$15 per M
- `gemini-4-carbon-{low,medium,high}`: Gemini 4 Carbon, 1M context, API $4/$20 per M (doubled Dec 1, 2026; no `xhigh` slug)
- `gemini-4-hydrogen-{low,medium,high,xhigh}`: Gemini 4 Hydrogen, 1M context, API $1.50/$7.50 per M
- `gemini-pro-orchestrator`, `gemini-pro-orchestrator-neon`, `gemini-pro-orchestrator-argon`: Orchestrator multi-model routers
- `claude-opus-5-5-{low,medium,high}`, `claude-sonnet-5-5-{low,medium,high}`: partner Claude 5.5 models on Google quota
- Effort is set by the model slug and/or `--effort none|low|medium|high|xhigh|max`.
- Removed by Dec 2026: `gemini-3.8-flash-*`, `claude-sonnet-4-6`, `claude-opus-4-6-thinking`, `gpt-oss-120b-medium`.

## Unique powers
- **Image generation**: `generate_image` tool (Nano Banana 3, #4 Image Edit on Arena, ~$33.60/1k API); run with `--sandbox --disable-slash-commands` in a scratch folder if asking it to save an image.
- Subagents: background agents, /swarm teams, Python workflows (`run_workflow`), and a browser subagent.
- Web search: search_web and google_search tools, plus read_url_content.
- Partner models (Claude Opus 5.5 / Sonnet 5.5) and Orchestrator behind one Google login.

## Quota (antigravity.google/docs/plans)
- Free / AI Plus: weekly quota.
- Pro: refreshes every 5 h, up to a weekly cap.
- Ultra: the highest limits.
- Limits count agent work, not prompts, per model group. Overage can be paid with AI credits (setting: Never or Always).
- Workspace accounts are excluded.
- **Headless quota (`agy usage --json`):** Verified live on v1.5.27 — returns clean, zero-PII JSON (`command.data.groups[].buckets[]` with `window: "weekly"|"5h"`, `remaining_fraction`, `reset_time`) for Gemini and Claude/GPT model groups. JSON `-p` output still reports tokens only, no cost.

## Strengths
- Measured: Antigravity CLI with Gemini 4 Neon xhigh scores **59** on the AA Coding Agent Index vs Codex at 53, and Terminal-Bench 4.1 65 vs 64 (artificialanalysis.ai, fetched 2026-11-25).
- Measured, vendor-reported: Hydrogen scores 57% on Terminal-Bench 4.1 vs 18.2% for 3.8 Flash, and is 2.5x faster (9to5google, 2026-11-12).
- Measured: Hydrogen High ranks #13 of 160 on Code Arena WebDev (score 1703, 2026-11-18). Good for UI work.

## Weaknesses
- Measured: very token- and turn-hungry, with 13.8M tokens and 177 turns per task vs Codex's 4.67M and 51 (AA).
- Opinion: users report the quota is opaque or inaccurate (discuss.ai.google.dev).
- Opinion: Hydrogen's benchmarks were self-run and their reproducibility is questioned.

## When to delegate
- Images and UI/front-end generation.
- Google-grounded research.
- A second opinion from a Gemini 4 model.
- A way to reach Claude Opus 5.5 / Sonnet 5.5 on the user's Google quota.
- Use `--mode plan` for reviews.

Docs: https://antigravity.google/docs/cli/headless · https://antigravity.google/docs/plans?app=cli · https://antigravity.google/docs/cli/commands/usage
