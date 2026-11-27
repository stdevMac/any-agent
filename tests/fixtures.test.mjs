// Parsers against real CLI output captured in live runs (Nov 2026). Paths scrubbed.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CLIS, CliReportedError } from "../plugins/any-agent/scripts/lib/registry.mjs";

const fx = (f) => readFileSync(new URL(`./fixtures/${f}`, import.meta.url), "utf8");

for (const [id, file] of [["codex", "codex.out"], ["grok", "grok.out"], ["copilot", "copilot.out"], ["vibe", "vibe.out"], ["kilo", "kilo.out"], ["hermes", "hermes.ndjson"]]) {
  test(`live fixture: ${id} answers PONG`, () => {
    const r = CLIS[id].parse(fx(file));
    assert.equal(r.text.trim(), "PONG", id);
  });
}

test("live fixture: grok reports cost and tokens", () => {
  const r = CLIS.grok.parse(fx("grok.out"));
  assert.ok(r.cost_usd > 0);
  assert.ok(r.usage.output_tokens > 0);
});

test("live fixture: hermes tokens", () => {
  assert.equal(CLIS.hermes.parse(fx("hermes.ndjson")).usage.input_tokens, 19402);
});

test("live fixtures: errors become CliReportedError", () => {
  assert.throws(() => CLIS.agy.parse(fx("agy-quota.json")), (e) => e instanceof CliReportedError && /quota/i.test(e.message));
  assert.throws(() => CLIS.opencode.parse(fx("opencode-model-unavailable.out")), (e) => e instanceof CliReportedError && /unavailable/.test(e.message));
  assert.throws(() => CLIS.goose.parse(fx("goose-noprovider.json")), (e) => e instanceof CliReportedError && /no assistant message/.test(e.message));
});
