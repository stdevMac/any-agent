# Contributing to any-agent

`any-agent` is a zero-dependency Node (>= 18.18) runtime plus a skill. Keep changes small, tested, and free of runtime dependencies.

## Development setup

```bash
git clone https://github.com/stdevMac/any-agent.git && cd any-agent
npm test
```

`npm test` uses stand-in binaries on `PATH`—it makes no network requests and no model calls.

## Fixing CLI flag drift

Upstream agent CLIs change flags frequently. If `any-agent doctor <cli>` reports `missing_flags`:

1. Check the CLI's current `--help` output and update its spec in `plugins/any-agent/scripts/lib/registry.mjs` (modes, `help` checks, and output parser if needed).
2. Update `research/<cli>.json` (`version_checked`, `last_verified`, flags, gotchas).
3. If the output format changed, add or update a scrubbed fixture in `tests/fixtures/` (replace any real session IDs, user paths, or tokens with placeholder values) and cover it in `tests/fixtures.test.mjs`.
4. Rebuild generated cards and data:
   ```bash
   npm run build-data
   ```
5. Verify:
   ```bash
   npm test
   node plugins/any-agent/scripts/any-agent.mjs doctor <cli>
   ```

## Adding a new CLI

1. Add research notes in `research/<cli>.json` (follow an existing file's schema, with `id`, `label`, `vendor`, `version_checked`, `last_verified`, `docs_urls`).
2. Add the spec in `plugins/any-agent/scripts/lib/registry.mjs`:
   - Never guess flags for a mode: leave unverified modes as `null`.
   - `chat` mode must never auto-approve tools.
   - Always pass the prompt as a single argv token (`--flag=value` or after `--`), never through a shell.
   - Tag specs written from vendor docs without a local binary as `source: "docs"`.
   - Include `help` checks for every flag the spec relies on.
3. Add parser tests in `tests/registry.test.mjs` (and a scrubbed live fixture in `tests/fixtures/` if you ran it locally).
4. Run `npm run build-data` so `plugins/any-agent/data/agents.json`, `plugins/any-agent/data/routing.json`, and `plugins/any-agent/skills/any-agent/agents/<cli>.md` are updated, then update the supported-CLIs table in `README.md`.
5. Run `npm test` and confirm `git diff` includes the rebuilt data files (CI fails if `build-data` produces a diff).

## Pull request checklist

- [ ] `npm test` passes
- [ ] `npm run build-data` produces no uncommitted diff
- [ ] No real session IDs, API keys, emails, or local paths in fixtures or research notes
- [ ] No runtime npm dependencies added
