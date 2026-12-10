# Changelog

## [0.3.0] - 2026-12-09

### Added
- **Dedicated parsers & usage readers:** Added `parseCline` and `parsePi`, shared `parseClaudeResult` for `claude`, `qwen`, `droid`, and `cursor-agent` (including `modelUsage` and `factory_credits` extraction), and richer `copilot` usage parsing (`session.usage_checkpoint` AI credits, prompt tokens, and cache reads).
- **Live quota, login & model discovery:** Added `agy usage --json` quota reading (`any-agent usage`), `opencode` and `devin` login status readers (`any-agent list`), and `models` listing for `grok`, `kilo`, and `devin` (`any-agent models <cli>`).
- **Image attachments & resume support:** Added `--image` attachment support for `copilot` and `llm`, repeatable `--image` flags (`--image a.png --image b.png`), and `--resume` support for `devin` (plus `--no-restore-cwd` on `hermes --resume`).
- **CLI UX & output options:** Added `--text` flag support to `result <id>` and `wait <id>` (with clean `## <target>` formatting for fanout jobs), plus direct category-slug matching in `any-agent route` (e.g. `any-agent route code-review`).
- **Packaging & CI coverage:** Added `tests/packaging.test.mjs` to enforce manifest version sync, canonical `routing.json` parity, agent card/research-note integrity, and live result key validation; expanded GitHub Actions CI to include macOS (Node 22, 24) and `npm pack --dry-run`.

### Changed
- **Unified routing generation:** `research/routing.json` is now the single canonical source of truth; `npm run build-data` generates `plugins/any-agent/data/routing.json`, folds `cli:model` live eval keys under their base CLI, falls back to `research/others.md` when no dedicated `.md` exists, and prunes orphan cards.
- **Registry flags & help checks:** Updated `help` flag checks and command builders across `codex`, `grok` (`--no-memory`), `vibe` (`--max-turns`), `opencode` (`--auto`, `--archived`), `goose` (`--no-profile`), `copilot` (`--attachment`, `--trust-folder`), `hermes` (`--max-turns`, `--source`, `--no-restore-cwd`), `llm`, and `devin` (`--print`, `--respect-workspace-trust`); expanded `VALUE_RE` to allow `#`, `~`, `[`, and `]` in model/flag values.
- **Quota reset parsing:** `parseResetMs` now parses relative durations with days (`2d 1h24m39s`), ISO-8601 timestamps (`resets_at` / `reset_time`), and UTC/local clock times while rejecting ambiguous non-UTC timezone abbreviations, clamped to 30 days.
- **Upkeep scripts:** Hardened `scripts/drift.mjs` (semver extraction, `--refresh`, structured JSON error handling) and `scripts/eval.mjs` (multi-model `cli:model` target keys, same-day merge per target, `--rescore` unknown-task handling).
- **Manifests & docs:** Standardized plugin/marketplace manifests (`.claude-plugin`, `.codex-plugin`, `.agents/plugins/marketplace.json`), refreshed `README.md`, `CONTRIBUTING.md`, `SKILL.md`, and task/agent cards.

### Fixed
- **Background worker startup race:** `startJob` now holds `_worker` on its stdin pipe until `worker_pid` and `status: "running"` are persisted (and aborts cleanly if cancelled during spawn), preventing fast-finishing workers from having their final state overwritten.
- **Non-zero exit handling & error reporting:** Non-zero CLI exits now always fail even when stdout parses as partial text; stderr summary picks the most informative error line instead of a trailing noise line; ledger classifies aborted stops explicitly (`aborted`) and always returns a consistent `summarize` shape on an empty ledger.
- **Pre-flight & runtime guardrails:** Validated `--cwd` is a directory and `--image` paths are regular files before spawning or queueing background jobs; validated `buildArgs` upfront before backgrounding; rejected duplicate model specification (`cli:model` combined with `--model`); hardened `ANY_AGENT_MAX_DEPTH`, `ANY_AGENT_DEPTH`, and numeric env parsing against whitespace/negative values; checked `X_OK` in `which()`; guarded `install-shim` on Windows; cleaned up scratch and `runs/` temp directories on termination signals; reset crashed watcher handles cleanly; and made `any-agent models <cli>` return structured `ok`/error status with exit code 1 on timeout or failure.
- **JSON parser & routing edge cases:** Tightened `parseJsonDocument` to reject multi-line NDJSON while scanning safely past leading log prefixes (e.g. `[WARN]`), tightened `hermes` error detection for non-zero `exit_code` or truthy `error` objects, and stripped leading/trailing punctuation from tokens in `route.mjs`.

### Research & Models
- **December 2026 refresh (`2026-12-09`):** Updated `research/leaderboards.md`, `research/routing.json`, and 20+ CLI research JSON/markdown profiles and generated agent cards.
- **New models & pricing:** Documented Copilot Fusion CLI (`--model fusion` + `--fusion-tier`, 30% promo through 2026-12-31), Gemini 4 Carbon API price update (`$4/$20` per 1M tokens), Google Nano Banana 3, Alibaba Qwen4-Max & Qwen4-35B-A3B, Z.ai GLM-5.4, MiniMax M4, Meta Muse Ember 1.1, and Amazon Ergo 1.0.
- **Deprecations & retirements:** Recorded Anthropic `claude-sonnet-4-5-20250929` retirement and native 1M context across Claude 5.x, plus OpenAI GPT-5 family and legacy image model sunsets.

## 0.2.0 (2026-11-27)

Safer
- A CLI never outlives its call. Ctrl-C, a timeout, the output cap and `cancel` stop the CLI and every process it started, with a forced kill for anything that ignores the first signal. If any-agent itself is killed hard (`kill -9`, a harness timeout), a small watcher process stops the CLI.
- `cancel` checks that the process it is about to signal really is that job's worker, so a reused process id is never killed. It also works on a job that is still queued.
- The ledger keeps a label and the exit code for a failed run, and a cooldown keeps only the quota wording. The CLI's own error text, which can echo a prompt or an answer, no longer reaches disk.
- The state folder is private in every case: `scratch/` and `runs/` are created 0700, and a folder left open by an older version is tightened on the next command.
- `clean` does not remove folders that a run in another terminal is using, and `clean --dry-run` writes nothing.
- The test suite puts only stand-in CLIs on `PATH`, so it cannot reach a real, paid agent.

Fixed
- `cancel` could lose a race with the worker it stopped and leave the job marked done. The job is now marked cancelled before the worker is signalled.
- Resume and image flags could be inserted in the middle of another flag when the prompt was a short word such as "json". The prompt position is now found exactly.
- A quota cooldown started on any output that mentioned "rate limit", including a model's own answer. Only real limit errors start one now, and a run any-agent stopped itself never does.
- `ask` with no prompt and an open, silent stdin (the usual case inside an agent harness) hung forever. It now waits 3 s (`ANY_AGENT_STDIN_SEC`) and exits 2 with a clear message; `--prompt-file -` still waits as long as needed.
- `doctor` reported a CLI as broken when its `--help` was just slow. It now separates `broken` (a flag is gone, exit 1) from `unchecked` (no answer, exit 0), and `ask` words the two cases differently.
- `list` shows a version for a CLI too slow to answer `--version`: the last known one, or the one in the CLI's own `package.json`.
- A very large `--timeout` overflowed the timer and stopped the run at once. Values above 2147483 s are refused.
- `result <id>` said "not finished" for failed and cancelled jobs. It now prints what there is.
- `ANY_AGENT_MAX_FANOUT=0` blocked a single `ask`. The cap must be a whole number of at least 1 and applies to `fanout` only.

Stricter
- Single-dash options (`-m`), stray words before `--`, a prompt given in two places and a relative `--cwd` are usage errors (exit 2) instead of being accepted or dropped.
- `ask` and `fanout` refuse on Windows with a clear message.

Upkeep
- Version and help probes run a few at a time, so `list` and `doctor` are steadier on a busy machine.
- `npm run build-data` gives the same output on every run; `npm run drift` reports unchecked CLIs apart from broken ones; `npm run eval` fails loudly when the fanout fails.

## 0.1.0 (2026-11-27)

First version.
