# Kilo Code CLI (`kilo`, Kilo Code)

Checked 7.2.14 (upstream 7.8.4x as of 2026-12-09) on 2026-12-09. Callable: `any-agent ask kilo --mode chat -- "..."`.

## Strengths
- Very wide model choice through the Kilo Gateway, plus BYOK (opinion, 2026-11)

## Weaknesses
- Prints an ASCII banner and INFO log lines (e.g. 'disposing all instances') on stdout/stderr even for --help, so a parser must expect noise around JSON (measured, 2026-11)
- The first run of a new version does a one-off sqlite migration that delays startup (measured, 2026-11)

## Models
- `<provider>/<model>`: `kilo models [provider]` lists them; the Kilo Gateway serves 400+ models
- flags: model `-m/--model provider/model`; effort `--variant (provider-specific reasoning effort, e.g. high, max, minimal)`

## Unique powers
- Kilo Gateway: one account and credit balance covering many vendors' models, plus BYOK
- `kilo stats --days N --models` reports token usage and cost locally
- `kilo serve` headless server; `kilo run --attach <url>` reuses a warm server
- `kilo remote` relays sessions in real time; --cloud-fork continues a cloud session locally
- `kilo export`/`import` move sessions as JSON; `kilo pr <n>` checks out a PR and starts working on it

## Quota and limits
- plans: Pay-as-you-go Kilo credits at provider list price, or BYOK
- how to inspect headless: kilo stats --days 1 --models (local usage and cost only, not the remaining balance)

## Pricing
- Kilo says it passes model prices through with no markup. Check the current terms on kilo.ai/pricing.

## Live tests (newest last)
- yolo pass; output is the opencode NDJSON event shape (verified). ~53k input tokens, cost 0 reported. (live, 2026-11-25)
- Failed: api.kilo.ai refused connections, then "Model not found: kilo/stealth/glyph-cluster". Resume and image are not verified. (live, 2026-11-26)

## Gotchas
- Without --auto, a permission prompt in headless mode can block or deny the action
- Parse only lines that start with '{' when --format json is used
- Flags match opencode's, so the opencode adapter can probably be reused with binary=kilo

## Raw headless argv
`kilo run --format json --auto -m <provider>/<model> -- <prompt>`

More: https://kilo.ai/docs/cli · https://github.com/Kilo-Org/kilocode · full notes in research/others.md (repo).
