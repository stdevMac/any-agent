# Security Policy

## Reporting a vulnerability

If you find a security issue in `any-agent` (command/argument injection, path traversal, privilege or permission leaks in `~/.any-agent`, credential exposure, or runaway process escapes), please **do not** open a public issue.

Instead, report it privately via [GitHub Security Advisories](https://github.com/stdevMac/any-agent/security/advisories/new) on this repository. Include:

- A description of the issue and affected command/mode
- Steps or a minimal reproducer
- Your OS, Node version, and target CLI version (if applicable)

## Scope

`any-agent` invokes third-party agent CLIs installed on the user's machine. Vulnerabilities in those upstream CLIs themselves should be reported to their respective vendors.

Key invariants we treat as security bugs if violated:

- No shell execution: arguments are passed directly via `spawn(bin, args)` and prompts can never be parsed as flags.
- State files under `~/.any-agent` are created user-private (`0700` dirs, `0600` files).
- `ledger.jsonl` and `cooldown.json` never store prompts, answers, or raw CLI error text.
- `any-agent` never reads any other CLI's credential files.
- Unverified modes (`null`) and docs-only specs with missing `--help` flags are refused before spawning.
