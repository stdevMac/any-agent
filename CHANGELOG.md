# Changelog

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
