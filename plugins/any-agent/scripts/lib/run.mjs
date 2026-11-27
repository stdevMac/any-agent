// Spawning: one headless turn of one CLI, with timeouts, an output cap, a
// recursion guard and a private scratch folder. No shell is involved: argv goes
// straight to the binary.

import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, existsSync, statSync, realpathSync, readFileSync, rmSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join, delimiter, isAbsolute } from "node:path";
import { CLIS, buildArgs, CliReportedError, readVersion } from "./registry.mjs";

export const HOME = process.env.ANY_AGENT_HOME || join(homedir(), ".any-agent");
export const MAX_DEPTH = Number(process.env.ANY_AGENT_MAX_DEPTH || 2);
const OUTPUT_CAP = 32 * 1024 * 1024;

export function which(bin) {
  for (const dir of (process.env.PATH || "").split(delimiter)) {
    if (!dir) continue;
    const p = join(dir, bin);
    try {
      if (statSync(p).isFile()) return p;
    } catch {
      /* not here */
    }
  }
  return null;
}

/** Which agent host is running us right now, from env markers the hosts set. */
export function detectHost(env = process.env) {
  if (env.ANY_AGENT_CALLER) return env.ANY_AGENT_CALLER;
  for (const [id, spec] of Object.entries(CLIS)) {
    if ((spec.selfEnv || []).some((k) => env[k])) return id;
  }
  return null;
}

/** Files an agent left in its scratch folder (images, reports, ...): paths and sizes, no contents. */
export function listFiles(dir, limit = 50) {
  const out = [];
  const walk = (d, depth) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      if (out.length >= limit || e.name.startsWith(".")) continue;
      const p = join(d, e.name);
      if (e.isDirectory() && depth < 3) walk(p, depth + 1);
      else if (e.isFile()) out.push({ path: p, bytes: statSync(p).size });
    }
  };
  try {
    walk(dir, 0);
  } catch {
    /* best effort */
  }
  return out;
}

export function scratchDir() {
  const base = join(HOME, "scratch");
  mkdirSync(base, { recursive: true });
  return mkdtempSync(join(base, "run-"));
}

function capture(bin, args, { cwd, env, timeoutMs, signal } = {}) {
  return new Promise((resolve) => {
    const child = spawn(bin, args, { cwd, env, stdio: ["ignore", "pipe", "pipe"], signal });
    let out = "";
    let err = "";
    let killedFor = null;
    const onData = (which) => (buf) => {
      if (which === "out") out += buf;
      else err += buf;
      if (out.length + err.length > OUTPUT_CAP && !killedFor) {
        killedFor = "output cap";
        child.kill("SIGTERM");
      }
    };
    child.stdout.setEncoding("utf8").on("data", onData("out"));
    child.stderr.setEncoding("utf8").on("data", onData("err"));
    const timer = timeoutMs
      ? setTimeout(() => {
          killedFor = `timeout after ${Math.round(timeoutMs / 1000)}s`;
          child.kill("SIGTERM");
          setTimeout(() => child.kill("SIGKILL"), 5000).unref();
        }, timeoutMs)
      : null;
    child.on("error", (e) => {
      if (timer) clearTimeout(timer);
      resolve({ code: -1, stdout: out, stderr: err || String(e.message), killedFor, pid: child.pid });
    });
    child.on("close", (code) => {
      if (timer) clearTimeout(timer);
      resolve({ code, stdout: out, stderr: err, killedFor, pid: child.pid });
    });
  });
}

/** Flags a spec relies on that the installed CLI's --help does not mention. */
export function missingFlags(spec, bin) {
  const missing = [];
  for (const [args, need] of spec.help || []) {
    const h = probe(bin, args);
    const text = h.stdout + h.stderr;
    for (const f of need) if (!text.includes(f)) missing.push(`${args.join(" ")}: ${f}`);
  }
  return missing;
}

/** Short probe (version, login, help): never more than 15 s. */
export function probe(bin, args, cwd) {
  const r = spawnSync(bin, args, { encoding: "utf8", timeout: 15000, cwd, stdio: ["ignore", "pipe", "pipe"] });
  return { code: r.status ?? -1, stdout: r.stdout || "", stderr: r.stderr || "" };
}

/** Remaining quota for CLIs whose vendor exposes it (spec.quota). Best effort, never throws. */
export function quotaInfo(ids = Object.keys(CLIS)) {
  const out = {};
  for (const id of ids) {
    const q = CLIS[id]?.quota;
    if (!q) continue;
    if (!which(q.bin)) { out[id] = { error: `${q.bin} not installed` }; continue; }
    const r = probe(q.bin, q.args);
    if (r.code !== 0) { out[id] = { error: `${q.bin} ${q.args.join(" ")} exited ${r.code}: ${r.stderr.trim().split("\n").pop()?.slice(0, 200) ?? ""}` }; continue; }
    try {
      out[id] = { source: `${q.bin} ${q.args.join(" ")}`, ...q.read(r.stdout) };
    } catch (e) {
      out[id] = { error: e.message };
    }
  }
  return out;
}

export async function cliInfo(id, { login = true } = {}) {
  const spec = CLIS[id];
  const path = which(id);
  if (!path) return { id, label: spec.label, installed: false };
  const v = probe(path, ["--version"]);
  const info = { id, label: spec.label, vendor: spec.vendor, installed: true, path, version: readVersion(v.stdout, v.stderr) };
  if (login && spec.login) {
    const l = probe(path, spec.login.args);
    info.logged_in = spec.login.read(l.stdout, l.stderr, l.code);
  } else {
    info.logged_in = null;
  }
  info.modes = Object.fromEntries(Object.entries(spec.modes).map(([m, f]) => [m, f !== null]));
  return info;
}

/**
 * Run one turn. Returns {ok, cli, text, usage?, session_id?, model?, cost_usd?, duration_ms, ...}
 * or {ok:false, error}. Never throws for CLI failures.
 */
export async function ask(id, o, opts = {}) {
  const r = await askOnce(id, o, opts);
  // A scratch folder is ours: keep it only if the agent left files there, and say where.
  if (r._scratch) {
    const files = listFiles(r._scratch);
    if (files.length) Object.assign(r, { scratch_dir: r._scratch, files });
    else rmSync(r._scratch, { recursive: true, force: true });
    delete r._scratch;
  }
  return r;
}

async function askOnce(id, o, { signal } = {}) {
  const spec = CLIS[id];
  if (!spec) return { ok: false, cli: id, error: `unknown cli "${id}"` };
  const depth = Number(process.env.ANY_AGENT_DEPTH || 0);
  if (depth >= MAX_DEPTH) {
    return { ok: false, cli: id, error: `refused: delegation depth ${depth} reached ANY_AGENT_MAX_DEPTH=${MAX_DEPTH}` };
  }
  const host = detectHost();
  if (host === id && !o.allowSelf) {
    return { ok: false, cli: id, error: `refused: already running inside ${id}; pass --allow-self to call it anyway` };
  }
  const bin = which(id);
  if (!bin) return { ok: false, cli: id, error: `${id} is not installed (not on PATH)` };
  if (spec.source === "docs") {
    // argv came from docs, not this machine's --help: confirm the flags exist before running.
    const missing = missingFlags(spec, bin);
    if (missing.length) return { ok: false, cli: id, error: `refused: this ${id} lacks flags any-agent needs (${missing.join("; ")}). Run any-agent doctor ${id}.` };
  }

  let cwd = o.cwd;
  const scratch = !cwd;
  if (cwd) {
    if (!isAbsolute(cwd) || !existsSync(cwd)) return { ok: false, cli: id, error: `cwd must be an existing absolute path: ${cwd}` };
    cwd = realpathSync(cwd);
  } else {
    cwd = scratchDir();
  }

  const _scratch = scratch ? cwd : undefined;
  for (const img of o.images ?? []) {
    if (!isAbsolute(img) || !existsSync(img)) return { ok: false, cli: id, error: `image must be an existing absolute path: ${img}`, _scratch };
  }

  // Some CLIs only write usage/cost to a folder (vibe export.json): give them a private one.
  let outDir;
  if (spec.outDir) {
    mkdirSync(join(HOME, "runs"), { recursive: true });
    outDir = mkdtempSync(join(HOME, "runs", `${id}-`));
  }

  let args;
  try {
    args = buildArgs(id, { ...o, scratch, cwd, outDir });
  } catch (e) {
    if (outDir) rmSync(outDir, { recursive: true, force: true });
    return { ok: false, cli: id, error: e.message, _scratch };
  }

  const env = {
    ...process.env,
    ANY_AGENT_DEPTH: String(depth + 1),
    ANY_AGENT_CALLER: id,
    ...(spec.env ? spec.env(o.mode ?? "chat") : {}),
  };
  // Do not leak the parent host's "I am running inside X" markers to the child.
  for (const s of Object.values(CLIS)) for (const k of s.selfEnv || []) if (s.id !== id) delete env[k];

  const started = Date.now();
  const timeoutMs = (o.timeoutSec ?? 1200) * 1000;
  const r = await capture(bin, args, { cwd, env, timeoutMs, signal });
  const base = { cli: id, mode: o.mode ?? "chat", cwd: scratch ? null : cwd, duration_ms: Date.now() - started, exit_code: r.code, _scratch };
  let extra = {};
  if (outDir) {
    try {
      const f = join(outDir, "export.json");
      if (existsSync(f) && spec.collect) extra = spec.collect(JSON.parse(readFileSync(f, "utf8")));
    } catch {
      /* usage is best effort */
    }
    rmSync(outDir, { recursive: true, force: true });
  }
  if (r.killedFor) return { ok: false, ...base, error: `${id} stopped: ${r.killedFor}`, stderr_tail: r.stderr.slice(-800) };
  const codeNote = r.code ? spec.exitCodes?.[r.code] : undefined;
  // Some CLIs (gemini) print their JSON error object on stderr and nothing on stdout.
  if (!r.stdout.trim() && r.stderr.trim()) {
    try {
      spec.parse(r.stderr);
    } catch (e) {
      if (e instanceof CliReportedError && !/expected JSON|printed no|printed nothing/.test(e.message)) {
        return { ok: false, ...base, ...extra, error: e.message, stderr_tail: r.stderr.slice(-800) };
      }
    }
  }
  try {
    const a = spec.parse(r.stdout);
    if (r.code !== 0 && !a.text) throw new CliReportedError(`${id} exited ${r.code}${codeNote ? ` (${codeNote})` : ""}: ${r.stderr.slice(-400)}`);
    if (!String(a.text ?? "").trim()) throw new CliReportedError(`${id} finished but returned no answer text (check the provider/model it is configured with)`);
    return { ok: true, ...base, ...a, ...extra, usage: extra.usage ?? a.usage };
  } catch (e) {
    let why = e instanceof CliReportedError ? e.message : `parse failed${codeNote ? ` (exit ${r.code}: ${codeNote})` : ""}: ${e.message}`;
    // "printed no answer" alone hides the real cause: add the last stderr line when the CLI failed.
    const lastErr = r.stderr.trim().split("\n").filter((l) => l.trim()).pop();
    if (r.code && lastErr && !why.includes(lastErr)) why += ` (exit ${r.code}: ${lastErr.slice(0, 300)})`;
    return { ok: false, ...base, ...extra, error: why, stderr_tail: r.stderr.slice(-800) };
  }
}
