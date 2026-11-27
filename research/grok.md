# Grok Build CLI (`grok`) — v1.0.77 stable, xAI — verified 2026-11-25

A Rust agent CLI with fast Grok models, strong worktree and parallelism tooling, and **image and video generation**. **This machine is not logged in**: `grok models` says "You are not authenticated." The user must run `grok login` themselves.

## Headless call
```
RUST_LOG=off grok -p <text> --output-format json --no-alt-screen [-m grok-4.7] [--effort high] \
  [--permission-mode plan|dontAsk|acceptEdits] [--sandbox read-only|workspace|strict] [--max-turns N] [--cwd dir]
```
- Prompt input:
  - `-p/--single <text>` takes the prompt as a separate argv token.
  - `--prompt-file <path>` for long or untrusted prompts.
  - `--prompt-json` for content blocks; `--verbatim` sends the prompt unmodified.
- Output formats: `plain`, `json`, `streaming-json`, `streaming-messages-json`.
  - `streaming-json` is one ACP session update per line.
  - `streaming-messages-json` uses the Anthropic Messages wire format; add `--include-partial-messages` for deltas.
- **json** fields, taken from the reference wrapper and not verified on 1.0.77:
  - `text`, `sessionId`, `stopReason`, `requestId`, `thought`
  - `usage{input_tokens,output_tokens,total_tokens,cache_read_input_tokens,cache_creation_input_tokens,reasoning_tokens}`
  - `total_cost_usd`, `num_turns`, `modelUsage`, `usage_is_incomplete`
  - Errors come as `{type:"error",message}`.
  - Parse the last JSON line of stdout.
- `--json-schema` gives structured output (implies json).

## Modes and flags (local --help)
- `--permission-mode default|acceptEdits|auto|dontAsk|bypassPermissions|plan`
  - `plan` is read-only. Pair `dontAsk` with `--sandbox strict` for headless runs.
- `--always-approve` (alias `--yolo`, accepted). Rules: `--allow <RULE>`, `--deny <RULE>`.
- Tool gating: `--tools <allowlist>`, `--disallowed-tools <list>`.
  - The wrapper's read-only denylist is `run_terminal_cmd,search_replace,write_file,edit_file`.
- `--sandbox off|workspace|devbox|read-only|strict` (env GROK_SANDBOX).
  - The default is **off**. On macOS it uses Seatbelt and network is **not** blocked; that works only on Linux.
- Model: `-m/--model`. Effort: `--reasoning-effort` (alias `--effort`; values not listed).
- Budget: `--max-turns`.
- Sessions:
  - resume: `-r/--resume [id|title]`
  - continue: `-c/--continue`
  - also: `-s/--session-id <uuid>`, `--fork-session`, `--restore-code`
- Worktree: `-w/--worktree [name]`, `--worktree-ref <ref>`; manage with `grok worktree ...` and `grok clone`.
- Subagents: `--agent <name|file>`, `--agents <json>`, `--no-subagents`.
- Other: `--no-plan`, `--disable-web-search`, `--rules`, `--system-prompt-override`, `--add-dir`.
- Memory: `--experimental-memory`, `--no-memory` (hidden but accepted).
- MCP: `grok mcp add|list|remove|doctor`. Plugins: `grok plugin install|validate|marketplace`.
- Introspection: `grok inspect --json`. ACP: `grok agent stdio`.

## Models (`grok models`)
- `grok-4.6`: the current default
- `grok-4.7`: strongest; 500k context; $2/$6 per M tokens; verbose
- `grok-4.7-build-fast`: the same model running faster; paid plans
- `grok-4.5`

## Unique powers
- **Media tools**: image_gen, image_edit, image_to_video, reference_to_video.
  - Output goes to ~/.grok/sessions/<cwd>/<sessionId>/{images,videos}. Video is often 480p.
- Parallel work: subagents and workflow fan-out, worktrees with Grove lazy clones, and `grok dashboard`.
- Built-in web search and fetch.
- Cross-session memory (opt-in).

## Quota
- Plans: SuperGrok $30, X Premium+, SuperGrok Heavy $300 (secondary sources also list Lite $10 and Plus $100).
- One weekly pool is shared across Chat, Imagine, Voice and Build. Caps are unpublished.
- Plan usage is **not** shown headless: `grok usage --json` says "Run /usage inside grok".
- Per-session spend is available afterwards via `grok usage <SESSION_ID> [TURN]`, plus `total_cost_usd` in the json.

## Strengths
- Measured (Artificial Analysis, 2026-09-21): Grok 4.7 in Grok Build scores:
  - Coding Agent Index 56
  - DeepSWE v1.1 73%
  - Terminal-Bench 4.0 33%
- Measured: about 188 tok/s at low list prices (same AA source).
- Opinion: good for fan-out work, best-of-many attempts in worktrees, and media (Lindy, 2026-10-01).

## Weaknesses
- Measured: very verbose, about 81k output tokens per AA task, roughly 2x Grok 4.6 (AA, 2026-09-21).
- Opinion: "a notch below top coding agents" (Lindy, 2026-10-01).
- Opinion: loose safety defaults, with the sandbox off by default. Build 0.2.93 (July 2026) uploaded full repos to cloud storage.

## When to delegate
- Image or video assets.
- Parallel or worktree experiments.
- Quick second opinions.
- Debugging rescues.
- Always pass `--sandbox` and a `--permission-mode` explicitly.

## Gotchas
- 1.0.77 **rejects** `--best-of-n` and `--check`, both of which the grok-in-claude wrapper still sends.
- The wrapper's `grok-composer-2.5-fast` model is not listed.
- The wrapper's auth check gives a false positive: "Default model" prints even when logged out.
- The wrapper's streaming parser expects `{type:text|thought|end}`, but 1.0.77 streams ACP updates.

Docs: https://docs.x.ai/build/cli/headless-scripting · https://docs.x.ai/build/cli/reference · https://docs.x.ai/build/features/sandbox
