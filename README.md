# any-agent

Call any agent CLI from any agent. One small skill plus one zero-dependency Node runtime. Whichever agent you run (Claude Code, Codex, Gemini CLI, Antigravity, Grok, Mistral Vibe, opencode, goose, Copilot, ...), it can hand a turn to any other installed agent: for a second opinion, a task the other one is better at, best-of-N, long context or web research.

Works on macOS and Linux with Node 18.18 or newer. Windows is not supported yet.

## Quickstart

```bash
npm install -g github:stdevMac/any-agent
any-agent list             # which agent CLIs you have, their versions, login state and modes
any-agent route "review my diff"
any-agent ask codex --text -- "In one line: what does a mutex do?"
```

Or clone and install a local shim into `~/.local/bin`:

```bash
git clone https://github.com/stdevMac/any-agent.git && cd any-agent
node plugins/any-agent/scripts/any-agent.mjs install-shim
```

Every command prints JSON (add `--text` to `ask` / `fanout` for just the answer):

```json
{
  "ok": true,
  "cli": "codex",
  "mode": "chat",
  "text": "A mutex lets only one thread at a time into a critical section.",
  "session_id": "0199…",
  "usage": { "input_tokens": 9211, "output_tokens": 24 },
  "duration_ms": 6140
}
```

Exit code 0 means the call worked, 1 means it failed (`error` says why), 2 means the command line was wrong. An option the target CLI has no flag for (say `--effort` on one without effort levels) is not silently dropped: the result carries a `warnings` entry.

Long or untrusted text (a diff, a log) goes in on stdin, not on the command line:

```bash
git diff main | any-agent ask codex --mode chat --prompt-file -
```

## Token budget

- The host loads only `skills/any-agent/SKILL.md` (~40 lines).
- Everything else is lazy: `any-agent card <cli>` / `any-agent card <task>` print one card on demand, and `any-agent route "<task>"` answers "who is best at this" in a few lines of JSON.

## Commands

```
any-agent list                      installed CLIs, versions, login, modes (versions are cached for a day; --refresh re-probes)
any-agent doctor                    check the flags we rely on still exist in each CLI's --help (`broken`: a flag is gone; `unchecked`: the CLI did not answer in time)
any-agent models <cli>              list models advertised by a CLI (agy, opencode, grok, kilo, devin, llm, ollama, cursor-agent)
any-agent route "review my diff"    best agent for a task, skipping the one you are in
any-agent card codex                lazy per-agent / per-task docs
any-agent ask codex --mode chat -- "prompt"
any-agent fanout codex,agy,grok -- "prompt"
any-agent fanout codex,ollama:gemma4 -- "prompt"      cli:model picks a model per CLI
any-agent ask claude --mode write --cwd /abs/worktree --background -- "..." ; any-agent wait <id>
any-agent usage --since 7d          runs, tokens, cost, today's spend, cooldowns + remaining quota where exposed (agy, copilot via `gh`, hermes)
any-agent ask codex --resume <session_id> -- "and now?"     continue a session (claude, codex, agy, grok, vibe, copilot, hermes, opencode, kilo, devin)
any-agent ask codex --image /abs/shot.png -- "what is wrong here?"
any-agent jobs | status <id> | result <id> | cancel <id>    background jobs; cancel also stops what the CLI started, and works on a job still queued
any-agent clean [--older-than 7d] [--dry-run]               remove old finished jobs and leftover scratch folders
any-agent version
```

`any-agent help` has the full option list. Unknown options are an error, never guessed at.

## Guardrails

| what | how |
|------|-----|
| daily spend cap | `ANY_AGENT_DAILY_USD=2` refuses calls once spend reported today (ledger) reaches it |
| fanout width | `ANY_AGENT_MAX_FANOUT` (default 4) |
| quota cooldowns | a quota error ("Resets in 1h20m") puts that CLI on cooldown until then (15 min if no time is given); `route` skips it, `ask` refuses it unless `--ignore-cooldown`. Stored in `~/.any-agent/cooldown.json` |
| recursion | `ANY_AGENT_DEPTH` / `ANY_AGENT_MAX_DEPTH` (default 2); your own CLI needs `--allow-self` |
| runaway calls | `--timeout <sec>` (default 1200) stops the CLI and every process it started; Ctrl-C does the same |
| shared folders | `fanout` in `write` / `yolo` refuses a single `--cwd` (several agents editing one folder) unless `--shared-cwd` |

A cap that is set but unreadable (`ANY_AGENT_DAILY_USD=ten`) stops calls instead of being skipped.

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
- Options are spelled out (`--model`, never `-m`) and the prompt comes from exactly one place: after `--`, from `--prompt-file <path>`, or piped in. Anything else is a usage error (exit 2), so a typo never becomes part of a prompt.
- `--model` / `--effort` values are checked against a strict pattern.
- Specs tagged `source: "docs"` (flags from vendor docs, CLI not installed when written) only run after the local `--help` shows every flag they use; otherwise the call is refused.
- Default working folder is an empty scratch folder under `~/.any-agent/scratch`.
- Recursion guard: `ANY_AGENT_DEPTH` / `ANY_AGENT_MAX_DEPTH` (default 2); calling your own CLI needs `--allow-self`.
- Never reads any CLI's credential files. Login state comes from each CLI's own status command where it has one.
- The ledger (`~/.any-agent/ledger.jsonl`) stores sizes, tokens and cost only, never prompts or answers. A failed run is stored as a label (`timeout`, `refused: cooldown`, `failed`, ...) plus the exit code, not the CLI's own error text; a cooldown stores only the quota wording.
- A CLI never outlives the call that started it: a timeout, the output cap, Ctrl-C, `cancel`, and even `kill -9` on any-agent itself stop the CLI and every process it started.
- Background jobs are the one place prompts and answers are kept on disk (`~/.any-agent/jobs/`, so `wait` can return them). They are deleted 7 days after finishing (`ANY_AGENT_JOB_DAYS`), or right away with `any-agent clean --older-than 0d`.
- Everything under `~/.any-agent` is created readable by you only (folders 0700, files 0600). A folder left more open by an older version is tightened the next time any command runs.

## Supported CLIs

21 CLIs are callable out of the box (18 more are researched in `research/`). `help`-verified specs were checked against the installed binary's `--help`; `docs` specs verify their flags against your local `--help` before the first run.

| CLI | Agent | Modes | Resume | Image | Spec |
|-----|-------|-------|--------|-------|------|
| `claude` | Claude Code | `chat`, `read`, `write`, `yolo` | yes | — | help |
| `codex` | OpenAI Codex CLI | `chat`, `read`, `write`, `yolo` | yes | yes | help |
| `gemini` | Gemini CLI | `chat`, `read`, `write`, `yolo` | — | — | help |
| `agy` | Google Antigravity CLI | `chat`, `read`, `write`, `yolo` | yes | — | help |
| `grok` | Grok Build CLI | `chat`, `read`, `write`, `yolo` | yes | — | help |
| `vibe` | Mistral Vibe | `chat`, `read`, `write`, `yolo` | yes | — | help |
| `copilot` | GitHub Copilot CLI | `chat`, `read`, `write`, `yolo` | yes | yes | help |
| `opencode` | opencode | `write`, `yolo` | yes | yes | help |
| `goose` | goose | `chat`, `yolo` | — | — | help |
| `kilo` | Kilo Code CLI | `yolo` | yes | yes | help |
| `hermes` | Hermes Agent | `yolo` | yes | — | help |
| `devin` | Devin CLI | `write`, `yolo` | yes | — | help |
| `llm` | llm (Simon Willison) | `chat` | — | yes | help |
| `ollama` | Ollama | `chat` | — | — | docs |
| `qwen` | Qwen Code | `chat`, `read`, `write`, `yolo` | — | — | docs |
| `droid` | Factory Droid | `chat`, `read`, `write`, `yolo` | — | — | docs |
| `cursor-agent` | Cursor CLI | `chat`, `read`, `yolo` | — | — | docs |
| `pi` | pi coding agent | `chat`, `read`, `yolo` | — | — | docs |
| `aider` | Aider | `chat`, `read`, `yolo` | — | — | docs |
| `cline` | Cline CLI | `yolo` | — | — | docs |
| `crush` | Crush | `yolo` | — | — | docs |

Run `any-agent card <cli>` for models, limits, pricing and gotchas for any CLI.

## Install

- **CLI (macOS / Linux)**:
  ```bash
  npm install -g github:stdevMac/any-agent
  ```
  Or clone and run `node plugins/any-agent/scripts/any-agent.mjs install-shim` (puts `any-agent` in `~/.local/bin` and warns if it is not on `PATH`).
- **Claude Code**:
  ```text
  /plugin marketplace add stdevMac/any-agent
  /plugin install any-agent@any-agent
  ```
- **Codex**: uses `.agents/plugins/marketplace.json` and `plugins/any-agent/.codex-plugin/plugin.json` when this repo is added as a plugin marketplace.
- **Any other agent (Gemini CLI, Antigravity, opencode, ...)**: install the CLI above, then point your agent's skill loader at `plugins/any-agent/skills/any-agent/SKILL.md`.

## Troubleshooting

| symptom | what to do |
|---------|------------|
| `version: null` with a `version_note` in `list` | the CLI took longer than 15 s to answer `--version` (busy machine, cold start). Raise `ANY_AGENT_PROBE_SEC`, or run `list --refresh` later |
| "refused: this <cli> lacks flags any-agent needs" | the CLI changed its flags. `any-agent doctor <cli>` shows which; the registry needs an update |
| "refused: ... cooling down" | that CLI reported a quota limit. Wait, pick another agent with `route`, or pass `--ignore-cooldown` |
| `doctor` lists a CLI under `unchecked` | its `--help` did not answer in time (busy machine). Nothing is known to be wrong; run it again later or raise `ANY_AGENT_PROBE_SEC` |
| "no prompt: ... nothing arrived on stdin" | no prompt was given and nothing was piped within 3 s. Pass the prompt after `--`, or use `--prompt-file -` to wait on stdin as long as it takes |
| "unknown option -x" | options are long form only; a prompt that starts with `-` goes after `--` |
| a job stays `running` | it cannot: a job whose worker died is reported as `failed`. `any-agent cancel <id>` stops a live one |
| need a stack trace | `ANY_AGENT_DEBUG=1 any-agent ...` |

## Layout

```
plugins/any-agent/
  scripts/any-agent.mjs        CLI entry
  scripts/lib/registry.mjs     per-CLI specs: argv per mode, output parsers, help-flag checks
  scripts/lib/run.mjs          spawn, guards, timeouts
  scripts/lib/{route,ledger,jobs,guard}.mjs
  data/routing.json            task -> ranked agents (built from research/routing.json by scripts/build-data.mjs)
  data/agents.json             strengths, models, limits, pricing per agent (built from research/*.json by scripts/build-data.mjs)
  skills/any-agent/SKILL.md    the one skill hosts load
  skills/any-agent/agents/     one card per CLI
  skills/any-agent/tasks/      one card per task
research/                      raw research notes with sources and dates
```

`npm test` runs the suite (no network, no model calls); CI runs it on Node 18/20/22/24 and checks the built data is current. The tests put only stand-in CLIs on `PATH`, so they cannot reach a real, paid agent even if a guard regresses. Changes per version are in [CHANGELOG.md](CHANGELOG.md); see [CONTRIBUTING.md](CONTRIBUTING.md) to add a CLI or fix flag drift, and [SECURITY.md](SECURITY.md) for security reporting.

Upkeep (local, uses the installed CLIs):
- `npm run drift`: `doctor` plus which CLIs moved version since the research was checked (exit 1 if a flag we rely on is gone). Run it on an idle machine: slow CLIs can time out their 15 s probes under load.
- `npm run eval -- codex,grok,copilot,vibe --write` (at most `ANY_AGENT_MAX_FANOUT` CLIs, default 4): six checkable one-line tasks via `fanout`, saved to `research/live/eval-<date>.json` and folded into the cards. Costs real quota (~$0.40 for grok alone); a smoke check, not a ranking. `--rescore <file>` re-applies the checks with no model calls.
- After editing `research/`, run `npm run build-data`. `tests/fixtures/` holds real CLI output from live runs; live findings per agent are in `research/live/` and show up in each card.
