#!/usr/bin/env node
// Upkeep check, local only (needs the CLIs installed): runs `any-agent doctor` and
// compares each installed CLI's version with the one our research last checked.
//   node scripts/drift.mjs        exit 1 if a flag we rely on is gone
import { spawnSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const CLI = join(ROOT, "plugins", "any-agent", "scripts", "any-agent.mjs");
const run = (args) => JSON.parse(spawnSync("node", [CLI, ...args], { encoding: "utf8", timeout: 900000 }).stdout || "{}");

const checked = {};
for (const f of readdirSync(join(ROOT, "research")).filter((f) => f.endsWith(".json") && f !== "routing.json")) {
  const j = JSON.parse(readFileSync(join(ROOT, "research", f), "utf8"));
  checked[j.id] = { version: j.version_checked ?? null, on: j.last_verified ?? null };
}
const doctor = run(["doctor"]);
const list = run(["list", "--no-login"]);
const rows = [];
for (const c of list.clis ?? []) {
  if (!c.installed) continue;
  const d = (doctor.report ?? []).find((r) => r.id === c.id) ?? {};
  const was = checked[c.id]?.version;
  const ver = String(c.version ?? "");
  rows.push({
    cli: c.id,
    installed: ver,
    researched: was,
    version_changed: Boolean(was && ver && !String(was).includes(ver) && !ver.includes(String(was))),
    flags_ok: d.ok ?? null, // null: the CLI did not answer --help in time, so not checked
    missing_flags: d.missing_flags ?? [],
  });
}
const stale = rows.filter((r) => r.version_changed).map((r) => r.cli);
const broken = rows.filter((r) => r.flags_ok === false).map((r) => r.cli);
const unchecked = rows.filter((r) => r.flags_ok === null).map((r) => r.cli);
console.log(JSON.stringify({ ok: broken.length === 0, broken, unchecked, version_changed: stale, rows }, null, 2));
if (unchecked.length) console.error(`not checked (no answer to --help in time): ${unchecked.join(", ")}`);
if (stale.length) console.error(`re-check research for: ${stale.join(", ")} (versions moved since research)`);
process.exit(broken.length ? 1 : 0);
