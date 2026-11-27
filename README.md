# any-agent

Call any agent CLI from any agent. One small skill plus one zero-dependency Node runtime. Whichever agent you run (Claude Code, Codex, Gemini CLI, Antigravity, Grok, Mistral Vibe, opencode, goose, Copilot, ...), it can hand a turn to any other installed agent: for a second opinion, a task the other one is better at, best-of-N, long context or web research.

## Token budget

- The host loads only `skills/any-agent/SKILL.md` (~40 lines).
- Everything else is lazy: `any-agent card <cli>` / `any-agent card <task>` print one card on demand, and `any-agent route "<task>"` answers "who is best at this" in a few lines of JSON.

## Commands

```
any-agent list                      installed CLIs, versions, login, modes
any-agent doctor                    check the flags we rely on still exist in each CLI's --help
any-agent route "review my diff"    best agent for a task, skipping the one you are in
any-agent card codex                lazy per-agent / per-task docs
any-agent ask codex --mode chat -- "prompt"
any-agent fanout codex,gemini,grok -- "prompt"
any-agent fanout codex,ollama:qwen3:8b -- "prompt"   cli:model picks a model per CLI
any-agent ask claude --mode write --cwd /abs/worktree --background -- "..." ; any-agent wait <id>
any-agent usage --since 7d          runs, tokens, cost, today's spend, cooldowns + remaining quota where exposed (copilot via `gh`, hermes)
any-agent ask codex --resume <session_id> -- "and now?"     continue a session (claude, codex, agy, grok, vibe, copilot, hermes, opencode, kilo)
any-agent ask codex --image /abs/shot.png -- "what is wrong here?"
```

## Guardrails

| what | how |
|------|-----|
| daily spend cap | `ANY_AGENT_DAILY_USD=2` refuses calls once spend reported today (ledger) reaches it |
| fanout width | `ANY_AGENT_MAX_FANOUT` (default 4) |
| quota cooldowns | a quota error ("Resets in 1h20m") puts that CLI on cooldown until then (15 min if no time is given); `route` skips it, `ask` refuses it unless `--ignore-cooldown`. Stored in `~/.any-agent/cooldown.json` |
| recursion | `ANY_AGENT_DEPTH` / `ANY_AGENT_MAX_DEPTH` (default 2); your own CLI needs `--allow-self` |

## Modes

| mode  | meaning |
|-------|---------|
| chat  | no tools / hardest read-only setting; default; prompt may hold untrusted text |
| read  | may read `--cwd`, no edits |
| write | may edit `--cwd`; with no `--cwd` it runs in a scratch folder and returns the `files` it made |
| yolo  | auto-approve everything; only on explicit request, ideally in a worktree |

A mode is `null` in the registry until its flags are verified, and the runtime refuses it. `any-agent doctor` lists unverified modes.

## Safety

- No shell: argv goes straight to the binary. The prompt is always one argv token (`--flag=value` or after `--`), so it can never become a flag.
- `--model` / `--effort` values are checked against a strict pattern.
- Specs tagged `source: "docs"` (flags from vendor docs, CLI not installed when written) only run after the local `--help` shows every flag they use; otherwise the call is refused.
- Default working folder is an empty scratch folder under `~/.any-agent/scratch`.
- Recursion guard: `ANY_AGENT_DEPTH` / `ANY_AGENT_MAX_DEPTH` (default 2); calling your own CLI needs `--allow-self`.
- Never reads any CLI's credential files. Login state comes from each CLI's own status command where it has one.
- The ledger (`~/.any-agent/ledger.jsonl`) stores sizes, tokens and cost only, never prompts or answers.

## Install

- Claude Code: add this repo as a marketplace (`.claude-plugin/marketplace.json`) and install `any-agent`.
- Codex: `.agents/plugins/marketplace.json` + `plugins/any-agent/.codex-plugin/plugin.json`.
- Anywhere: `node plugins/any-agent/scripts/any-agent.mjs install-shim` puts `any-agent` on `~/.local/bin`, and point your agent at `plugins/any-agent/skills/any-agent/SKILL.md`.

## Layout

```
plugins/any-agent/
  scripts/any-agent.mjs        CLI entry
  scripts/lib/registry.mjs     per-CLI specs: argv per mode, output parsers, help-flag checks
  scripts/lib/run.mjs          spawn, guards, timeouts
  scripts/lib/{route,ledger,jobs}.mjs
  data/routing.json            task -> ranked agents (from research/)
  data/agents.json             strengths, models, limits, pricing per agent (built by scripts/build-data.mjs)
  skills/any-agent/SKILL.md    the one skill hosts load
  skills/any-agent/agents/     one card per CLI
  skills/any-agent/tasks/      one card per task
research/                      raw research notes with sources and dates
```

`npm test` runs the suite (no network, no model calls); CI runs it on Node 18/20/22 and checks the built data is current.

Upkeep (local, uses the installed CLIs):
- `npm run drift`: `doctor` plus which CLIs moved version since the research was checked (exit 1 if a flag we rely on is gone). Run it on an idle machine: slow CLIs can time out their 15 s probes under load.
- `npm run eval -- codex,grok,copilot,vibe --write`: six checkable one-line tasks via `fanout`, saved to `research/live/eval-<date>.json` and folded into the cards. Costs real quota (~$0.40 for grok alone); a smoke check, not a ranking. `--rescore <file>` re-applies the checks with no model calls.
- After editing `research/`, run `npm run build-data`. `tests/fixtures/` holds real CLI output from live runs; live findings per agent are in `research/live/` and show up in each card.
