import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

process.env.ANY_AGENT_HOME = mkdtempSync(join(tmpdir(), "aa-guard-"));
const G = await import("../plugins/any-agent/scripts/lib/guard.mjs");
const { buildArgs, readHermesUsage, CLIS } = await import("../plugins/any-agent/scripts/lib/registry.mjs");

test("quota reset text becomes a delay", () => {
  assert.equal(G.parseResetMs("Individual quota reached. Resets in 1h24m39s."), (3600 + 24 * 60 + 39) * 1000);
  assert.equal(G.parseResetMs("rate limited, retry after 30s"), 30000);
  assert.equal(G.parseResetMs("try again in 5 minutes"), 300000);
  assert.equal(G.parseResetMs("no hint here"), null);
});

test("quota failure sets a cooldown that preflight honours", () => {
  const now = Date.now();
  assert.equal(G.noteFailure({ ok: false, cli: "x1", error: "syntax error" }), null);
  const c = G.noteFailure({ ok: false, cli: "agy", error: "RESOURCE_EXHAUSTED (code 429): Resets in 2m" }, now);
  assert.ok(Math.abs(Date.parse(c.until) - (now + 120000)) < 1000);
  assert.match(G.preflight("agy"), /cooling down/);
  assert.equal(G.preflight("agy", { ignoreCooldown: true }), null);
  const d = G.noteFailure({ ok: false, cli: "grok", error: "429 too many requests" }, now);
  assert.equal(d.stated, false);
  G.clearCooldown("agy");
  assert.equal(G.preflight("agy"), null);
});

test("daily cap reads reported cost from today's ledger", () => {
  const today = new Date().toISOString();
  writeFileSync(join(process.env.ANY_AGENT_HOME, "ledger.jsonl"),
    [{ ts: today, cost_usd: 0.4 }, { ts: today, cost_usd: 0.2 }, { ts: "2020-01-01T00:00:00Z", cost_usd: 9 }].map((r) => JSON.stringify(r)).join("\n") + "\n");
  assert.equal(G.spentToday(), 0.6);
  process.env.ANY_AGENT_DAILY_USD = "0.5";
  assert.match(G.preflight("codex"), /reached ANY_AGENT_DAILY_USD/);
  process.env.ANY_AGENT_DAILY_USD = "1";
  assert.equal(G.preflight("codex"), null);
  delete process.env.ANY_AGENT_DAILY_USD;
});

test("resume and image flags land before the prompt; unsupported ones refused", () => {
  const c = buildArgs("codex", { prompt: "P", mode: "chat", scratch: true, resume: "abc", images: ["/tmp/a.png"] });
  // codex: resume is a subcommand after the exec flags
  assert.deepEqual(c.slice(-4), ["resume", "abc", "--", "P"]);
  assert.ok(c.indexOf("--sandbox") < c.indexOf("resume"));
  const k = buildArgs("kilo", { prompt: "P", mode: "yolo", resume: "ses_1", images: ["/tmp/a.png"] });
  assert.deepEqual(k.slice(-4), ["--session=ses_1", "--file=/tmp/a.png", "--", "P"]);
  assert.ok(buildArgs("grok", { prompt: "P", mode: "chat", resume: "s" }).includes("--resume=s"));
  assert.throws(() => buildArgs("goose", { prompt: "P", mode: "chat", resume: "s" }), /no verified resume/);
  assert.throws(() => buildArgs("grok", { prompt: "P", mode: "chat", images: ["/tmp/a.png"] }), /no verified image/);
  assert.throws(() => buildArgs("vibe", { prompt: "P", mode: "chat", resume: "--yolo" }));
  assert.throws(() => buildArgs("kilo", { prompt: "P", mode: "yolo", images: ["rel.png"] }), /absolute/);
});

test("grok defaults to low effort for chat/read only", () => {
  assert.ok(buildArgs("grok", { prompt: "P", mode: "chat" }).includes("--reasoning-effort=low"));
  assert.ok(buildArgs("grok", { prompt: "P", mode: "chat", effort: "high" }).includes("--reasoning-effort=high"));
  assert.ok(!buildArgs("grok", { prompt: "P", mode: "write", cwd: "/tmp" }).some((a) => a.startsWith("--reasoning-effort")));
});

test("hermes usage reader keeps windows only", () => {
  const r = readHermesUsage(JSON.stringify({ provider: "anthropic", plan: null, windows: [{ label: "Current week", used_percent: 69, resets_at: "2026-11-29T20:59:59Z", detail: null }], account: "me" }));
  assert.deepEqual(r.windows[0], { label: "Current week", used_percent: 69, resets_at: "2026-11-29T20:59:59Z" });
  assert.ok(!JSON.stringify(r).includes("me\""));
  assert.throws(() => readHermesUsage(JSON.stringify({ unavailable_reason: "no credential" })), /no credential/);
  assert.deepEqual(CLIS.hermes.quota.args, ["usage", "--json"]);
});

test("reset times in every wording CLIs use", async () => {
  const { parseResetMs } = await import("../plugins/any-agent/scripts/lib/guard.mjs");
  assert.equal(parseResetMs("Resets in 1h24m39s"), (3600 + 24 * 60 + 39) * 1000);
  assert.equal(parseResetMs("retry after 30s"), 30000);
  assert.equal(parseResetMs("Please try again in 5 minutes."), 300000);
  assert.equal(parseResetMs("try again in 2 hours 5 minutes"), (2 * 60 + 5) * 60000);
  assert.equal(parseResetMs("quota exceeded"), null);
  assert.equal(parseResetMs("resets in a while"), null);
});

test("only real quota errors start a cooldown", async () => {
  const { noteFailure } = await import("../plugins/any-agent/scripts/lib/guard.mjs");
  const fail = (cli, error, stderr_tail) => noteFailure({ ok: false, cli, error, stderr_tail });
  const yes = [
    "Individual quota reached. Resets in 1h",
    "You have hit your usage limit",
    "rate_limit_error: slow down",
    "Error: status 429",
    "You exceeded your current quota",
    "Your credit balance is too low",
    "Rate limit exceeded",
    "insufficient_quota: please check billing",
    "billing_error: account suspended",
    "overloaded_error: try again soon",
    "You reached your spending cap for this month",
    "billing limit exceeded",
    "You've hit your limit, resets at 5:30 PM UTC",
  ];
  yes.forEach((t, i) => assert.ok(fail(`y${i}`, t), t));
  assert.ok(fail("y-stderr", "exit code 1", "ERROR: Rate limit reached for requests"));
  const no = ["wrote docs about rate limit handling", "port 4290 in use", "quota: 80% remaining", "claude stopped: timeout after 5s", "line 429: unexpected token"];
  no.forEach((t, i) => assert.equal(fail(`n${i}`, t), null, t));
  // A run any-agent stopped itself says nothing about quota, whatever the CLI had logged by then.
  assert.equal(fail("n-timeout", "codex stopped: timeout after 600s", "warn: rate limit exceeded, retrying"), null);
  assert.equal(fail("n-aborted", "codex stopped: aborted", "warn: rate limit exceeded, retrying"), null);
});

test("parseResetMs handles days, ISO timestamps, clock times, and clamps huge delays", () => {
  const now = Date.parse("2026-12-10T10:00:00Z");
  assert.equal(G.parseResetMs("Resets in 2d 3h", now), (2 * 86400 + 3 * 3600) * 1000);
  assert.equal(G.parseResetMs("try again in 1 day 30 minutes", now), (86400 + 1800) * 1000);
  assert.equal(G.parseResetMs("resets at 2026-12-10T12:30:00Z", now), 2.5 * 3600e3);
  assert.equal(G.parseResetMs('{"resets_at":"2026-12-10T11:00:00Z"}', now), 3600e3);
  assert.equal(G.parseResetMs("resets at 2026-12-10T09:00:00Z", now), null); // already in the past
  assert.equal(G.parseResetMs("resets at 5:30 PM UTC", now), 7.5 * 3600e3);
  assert.equal(G.parseResetMs("resets at 08:00 (UTC)", now), 22 * 3600e3); // rolls to next day
  // Decimal durations
  assert.equal(G.parseResetMs("retry after 1.5 hours", now), 1.5 * 3600e3);
  assert.equal(G.parseResetMs("retry after 2.5s.", now), 2500);
  // Explicit non-UTC named or offset timezones fall back to null instead of misparsing as local time
  assert.equal(G.parseResetMs("resets at 3:00 PM PST", now), null);
  assert.equal(G.parseResetMs("Resets 5pm (America/Los_Angeles)", now), null);
  assert.equal(G.parseResetMs("resets at 5pm (UTC-5)", now), null);
  assert.equal(G.parseResetMs("resets at 3:00 pm pst", now), null);
  assert.equal(G.parseResetMs("resets at 5pm -07:00", now), null);
  // Plain local clock time without a non-UTC timezone still resolves
  assert.ok(G.parseResetMs("resets at 3:00 PM.", now) > 0);
  // Absurd duration is clamped to 30 days so Date.toISOString() never throws.
  assert.equal(G.parseResetMs("Resets in 999999999h", now), 30 * 86400e3);
  const c = G.noteFailure({ ok: false, cli: "clamped", error: "quota exceeded, resets in 999999999h" }, now);
  assert.equal(c.until, new Date(now + 30 * 86400e3).toISOString());
});
