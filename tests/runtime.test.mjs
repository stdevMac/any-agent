import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, chmodSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const HOME = mkdtempSync(join(tmpdir(), "any-agent-test-"));
process.env.ANY_AGENT_HOME = HOME;
// These tests name real agent CLIs to check that guards refuse them. Should a guard ever regress,
// the call must land on a harmless stand-in, never on the real, paid CLI: so PATH holds only fakes.
const FAKES = mkdtempSync(join(tmpdir(), "any-agent-fakes-"));
for (const name of ["claude", "codex"]) {
  writeFileSync(join(FAKES, name), '#!/bin/sh\necho "fake CLI reached: a guard did not refuse" >&2\nexit 97\n');
  chmodSync(join(FAKES, name), 0o755);
}
process.env.PATH = `${FAKES}:/usr/bin:/bin`;
for (const k of Object.keys(process.env)) if (k.startsWith("ANY_AGENT_") && k !== "ANY_AGENT_HOME") delete process.env[k];
const { ask, detectHost } = await import("../plugins/any-agent/scripts/lib/run.mjs");
const { record, summarize, parseSince } = await import("../plugins/any-agent/scripts/lib/ledger.mjs");
const { route, scoreCategories } = await import("../plugins/any-agent/scripts/lib/route.mjs");
const { jobPath } = await import("../plugins/any-agent/scripts/lib/jobs.mjs");
const CLI = new URL("../plugins/any-agent/scripts/any-agent.mjs", import.meta.url).pathname;

test("depth guard refuses before spawning", async () => {
  process.env.ANY_AGENT_DEPTH = "5";
  const r = await ask("claude", { prompt: "hi", mode: "chat" });
  delete process.env.ANY_AGENT_DEPTH;
  assert.equal(r.ok, false);
  assert.match(r.error, /depth/);
});

test("self guard refuses calling the host CLI", async () => {
  process.env.ANY_AGENT_CALLER = "codex";
  const r = await ask("codex", { prompt: "hi", mode: "chat" });
  delete process.env.ANY_AGENT_CALLER;
  assert.match(r.error, /allow-self/);
});

test("host detection from env markers", () => {
  assert.equal(detectHost({ CLAUDECODE: "1" }), "claude");
  assert.equal(detectHost({ ANY_AGENT_CALLER: "grok" }), "grok");
  assert.equal(detectHost({}), null);
});

test("relative cwd refused", async () => {
  const r = await ask("claude", { prompt: "hi", mode: "read", cwd: "relative/dir", allowSelf: true });
  assert.equal(r.ok, false);
});

test("ledger stores sizes, never text", () => {
  record({ cli: "codex", mode: "chat", ok: true, text: "SECRET ANSWER", usage: { input_tokens: 7 } }, { promptChars: 12 });
  const s = summarize({ since: "1h" });
  assert.equal(s.by_cli.codex.runs, 1);
  assert.equal(s.by_cli.codex.input_tokens, 7);
  assert.throws(() => parseSince("yesterday-ish"));
});

test("routing picks a category and skips excluded CLIs", () => {
  assert.equal(scoreCategories("please review this PR")[0].task, "code-review");
  const r = route("review my diff", { installed: new Set(["codex", "claude"]), exclude: ["codex"] });
  assert.equal(r.category, "code-review");
  assert.equal(r.recommended.cli, "claude");
  assert.equal(route("zzzz qqqq").category, null);
});

test("job ids are validated (no path traversal)", () => {
  assert.throws(() => jobPath("../../etc/passwd"));
  assert.ok(jobPath("codex-abcd1234").endsWith(".json"));
});

test("CLI: help, bad usage exit codes, card", () => {
  const run = (...a) => spawnSync(process.execPath, [CLI, ...a], { encoding: "utf8", env: { ...process.env, ANY_AGENT_HOME: HOME } });
  assert.equal(run("help").status, 0);
  assert.equal(run("ask").status, 2);
  assert.equal(run("ask", "nope", "--", "hi").status, 2);
  assert.equal(run("ask", "claude", "--mode", "yolo", "--", "hi").status, 2); // yolo/read need --cwd; write may use scratch
  const c = run("card", "second-opinion");
  assert.equal(c.status, 0);
  assert.match(c.stdout, /second opinion/i);
  assert.equal(run("card", "../etc").status, 2);
});

test("every registry CLI has a card and an agents.json entry", async () => {
  const { readFileSync, existsSync } = await import("node:fs");
  const { join } = await import("node:path");
  const { CLI_IDS } = await import("../plugins/any-agent/scripts/lib/registry.mjs");
  const { DATA, SKILL_DIR, loadRouting } = await import("../plugins/any-agent/scripts/lib/route.mjs");
  const agents = JSON.parse(readFileSync(join(DATA, "agents.json"), "utf8")).agents;
  for (const id of CLI_IDS) {
    assert.ok(existsSync(join(SKILL_DIR, "agents", `${id}.md`)), `card for ${id}`);
    assert.ok(agents[id]?.any_agent_supported, `agents.json entry for ${id}`);
  }
  for (const c of loadRouting().categories) {
    assert.ok(existsSync(join(SKILL_DIR, c.card)), `task card ${c.card}`);
    assert.ok(c.keywords.length > 0 && c.ranking.length > 0, c.task);
  }
});

test("failed runs do not leave empty scratch folders", async () => {
  const { mkdtempSync, readdirSync, existsSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const home = mkdtempSync(join(tmpdir(), "aa-home-"));
  const r = spawnSync(process.execPath, [CLI, "ask", "codex", "--image", "/nope/missing.png", "--allow-self", "--", "hi"], { encoding: "utf8", env: { ...process.env, ANY_AGENT_HOME: home, PATH: process.env.PATH } });
  assert.notEqual(r.status, 0);
  const s = join(home, "scratch");
  assert.equal(existsSync(s) ? readdirSync(s).length : 0, 0);
});
