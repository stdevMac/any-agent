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

test("live fixture: grok reports cost, model, and tokens", () => {
  const r = CLIS.grok.parse(fx("grok.out"));
  assert.ok(r.cost_usd > 0);
  assert.equal(r.model, "grok-4.7-build");
  assert.ok(r.usage.output_tokens > 0);
});

test("live fixture: copilot reports premium_requests, ai_credits, and checkpoint tokens", () => {
  const r = CLIS.copilot.parse(fx("copilot.out"));
  assert.equal(r.model, "claude-sonnet-5.5");
  assert.equal(r.usage.premium_requests, 1);
  assert.equal(r.usage.ai_credits, 7.4946);
  assert.equal(r.usage.input_tokens, 29959);
  assert.equal(r.usage.cached_input_tokens, 0);
});

test("live fixture: agy usage reader parses quota groups", () => {
  const q = CLIS.agy.quota.read(fx("agy-usage.json"));
  assert.equal(q.groups.length, 2);
  assert.equal(q.groups[0].name, "Gemini Models");
  assert.equal(q.groups[0].buckets[0].id, "gemini-weekly");
  assert.equal(q.groups[0].buckets[0].remaining_percent, 92.5);
  assert.equal(q.groups[0].buckets[0].resets_at, "2026-12-16T20:32:02Z");
  assert.equal(q.groups[1].buckets[0].remaining_percent, 100);
});

test("live fixture: hermes tokens", () => {
  assert.equal(CLIS.hermes.parse(fx("hermes.ndjson")).usage.input_tokens, 19402);
});

test("live fixtures: errors become CliReportedError", () => {
  assert.throws(() => CLIS.agy.parse(fx("agy-quota.json")), (e) => e instanceof CliReportedError && /quota/i.test(e.message));
  assert.throws(() => CLIS.opencode.parse(fx("opencode-model-unavailable.out")), (e) => e instanceof CliReportedError && /unavailable/.test(e.message));
  assert.throws(() => CLIS.goose.parse(fx("goose-noprovider.json")), (e) => e instanceof CliReportedError && /no assistant message/.test(e.message));
});
