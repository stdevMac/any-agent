# Amazon Q Developer CLI (DEPRECATED - superseded by Kiro CLI) (`q`, AWS)

Checked 1.19.7 (last open-source workspace version in aws/amazon-q-developer-cli Cargo.toml) on 2026-12-09. Status: **deprecated**. Not in the any-agent registry yet: no verified headless spec.

## Strengths
- Open-source Rust codebase (Apache/MIT) usable for reading flag definitions (measured, 2026-11)

## Weaknesses
- Superseded by Kiro CLI; only critical security fixes (measured, 2026-11)
- No structured (JSON) output for headless chat (measured, 2026-11)
- flags: model `--model <MODEL>`; effort none

## Unique powers
- Backward-compatible entry point that now routes users to Kiro CLI
- --no-interactive has alias --non-interactive

## Quota and limits
- plans: ["Amazon Q Developer Free","Amazon Q Developer Pro (now administered via the Kiro console)"]

## Pricing
- Amazon Q Developer Pro subscriptions are now managed in the Kiro console; new work should use Kiro plans.

## Gotchas
- Deprecated: prefer kiro-cli. Upgrading rebrands the install; project config moves from .amazonq to .kiro.
- Headless output is plain text only; parse stdout.
- --trust-tools= with empty value trusts no tools.

## Raw headless argv
`q chat --no-interactive --trust-all-tools Summarize open TODOs in src/`

More: https://github.com/aws/amazon-q-developer-cli · https://docs.aws.amazon.com/amazonq/latest/qdeveloper-ug/upgrade-to-kiro.html · https://kiro.dev/docs/cli/migrating-from-q/ · full notes in research/others.md (repo).
