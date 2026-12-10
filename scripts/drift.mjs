#!/usr/bin/env node
// Upkeep check, local only (needs the CLIs installed): runs `any-agent doctor` and
// compares each installed CLI's version with the one our research last checked.
//   node scripts/drift.mjs        exit 1 if a flag we rely on is gone or a probe fails
import { spawnSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const CLI = join(ROOT, "plugins", "any-agent", "scripts", "any-agent.mjs");

export function extractVersion(s) {
  const m = String(s ?? "").match(/\bv?(\d+\.\d+(?:\.\d+)*(?:[-+][0-9A-Za-z.-]+)?)/);
  return m ? m[1] : null;
}

export function versionChanged(researched, installed) {
  if (!researched || !installed) return false;
  const rVer = extractVersion(researched);
  const iVer = extractVersion(installed);
  if (rVer && iVer) return rVer !== iVer;
  return String(researched).trim() !== String(installed).trim();
}

function runJson(args, { allowExit1 = false } = {}) {
  const r = spawnSync(process.execPath, [CLI, ...args], { encoding: "utf8", timeout: 900000 });
  if (r.error) {
    throw new Error(`any-agent ${args.join(" ")} failed to spawn: ${r.error.message}`);
  }
  const okCode = r.status === 0 || (allowExit1 && r.status === 1);
  const raw = String(r.stdout ?? "").trim();
  if (!raw) {
    throw new Error(`any-agent ${args.join(" ")} produced no JSON (exit ${r.status}): ${String(r.stderr ?? "").trim().slice(0, 300)}`);
  }
  let doc;
  try {
    doc = JSON.parse(raw);
  } catch (e) {
    throw new Error(`any-agent ${args.join(" ")} produced invalid JSON (exit ${r.status}): ${e.message}`);
  }
  if (!okCode) {
    throw new Error(`any-agent ${args.join(" ")} exited ${r.status}: ${doc?.error ?? String(r.stderr ?? "").trim().slice(0, 300)}`);
  }
  return doc;
}

function main() {
  const checked = {};
  for (const f of readdirSync(join(ROOT, "research")).filter((f) => f.endsWith(".json") && f !== "routing.json")) {
    const j = JSON.parse(readFileSync(join(ROOT, "research", f), "utf8"));
    checked[j.id] = { version: j.version_checked ?? null, on: j.last_verified ?? null };
  }

  let doctor;
  let list;
  try {
    doctor = runJson(["doctor"], { allowExit1: true });
    list = runJson(["list", "--no-login", "--refresh"]);
  } catch (e) {
    console.error(JSON.stringify({ ok: false, error: e.message }, null, 2));
    process.exit(1);
  }

  if (!Array.isArray(doctor?.report) || !Array.isArray(list?.clis)) {
    console.error(JSON.stringify({ ok: false, error: "unexpected output shape from doctor or list" }, null, 2));
    process.exit(1);
  }

  const rows = [];
  for (const c of list.clis) {
    if (!c.installed) continue;
    const d = doctor.report.find((r) => r.id === c.id) ?? {};
    const was = checked[c.id]?.version ?? null;
    const ver = String(c.version ?? "");
    rows.push({
      cli: c.id,
      installed: ver,
      researched: was,
      version_changed: versionChanged(was, ver),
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
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
