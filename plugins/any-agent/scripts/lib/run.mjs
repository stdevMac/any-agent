// Spawning: one headless turn of one CLI, with timeouts, an output cap, a
// recursion guard and a private scratch folder. No shell is involved: argv goes
// straight to the binary.

import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, existsSync, statSync, chmodSync, realpathSync, readFileSync, rmSync, readdirSync, writeFileSync, renameSync, accessSync, constants } from "node:fs";
import { homedir, cpus } from "node:os";
import { join, delimiter, isAbsolute, dirname } from "node:path";
import { CLIS, buildArgs, ignoredOptions, CliReportedError, readVersion } from "./registry.mjs";

export const HOME = process.env.ANY_AGENT_HOME || join(homedir(), ".any-agent");
export function maxDepth() {
  const raw = process.env.ANY_AGENT_MAX_DEPTH;
  if (raw === undefined || raw === "") return 2;
  const n = raw.trim() === "" ? NaN : Number(raw);
  if (!Number.isInteger(n) || n < 0) throw new Error(`ANY_AGENT_MAX_DEPTH must be a whole number of at least 0, got "${raw}"`);
  return n;
}
const OUTPUT_CAP = 32 * 1024 * 1024;
const PROBE_SET = Number(process.env.ANY_AGENT_PROBE_SEC) > 0;
export const PROBE_MS = (PROBE_SET ? Number(process.env.ANY_AGENT_PROBE_SEC) : 15) * 1000;
// For checks that decide something (doctor, the flag check before a run): a slow start must not
// be read as a missing flag, so wait a minute, or four times ANY_AGENT_PROBE_SEC when that is set.
export const PATIENT_MS = PROBE_SET ? PROBE_MS * 4 : 60000;
const WIN = process.platform === "win32";
export const MAX_TIMER = 2 ** 31 - 1;

/** The state folder holds job requests and answers: keep it private to the user. */
let homeChecked = false;
export function ensureHome() {
  if (homeChecked) return HOME;
  homeChecked = true;
  if (!existsSync(HOME)) {
    mkdirSync(HOME, { recursive: true, mode: 0o700 });
    return HOME;
  }
  // A folder made by an older version (or by hand) may be readable by others: tighten it once.
  try {
    if (!WIN && statSync(HOME).mode & 0o077) {
      chmodSync(HOME, 0o700);
      for (const name of readdirSync(HOME)) {
        const p = join(HOME, name);
        const dir = statSync(p).isDirectory();
        chmodSync(p, dir ? 0o700 : 0o600);
        if (dir && name === "jobs") for (const f of readdirSync(p)) chmodSync(join(p, f), 0o600);
      }
    }
  } catch {
    /* not ours to change: the per-file modes still apply */
  }
  return HOME;
}

// A marker per process that is running a CLI, so `clean` in another terminal never deletes
// the scratch folder a foreground run is working in.
const ACTIVE = () => join(HOME, "active");
let marked = false;
function markActive() {
  if (marked) return;
  marked = true;
  try {
    ensureHome();
    mkdirSync(ACTIVE(), { recursive: true, mode: 0o700 });
    const f = join(ACTIVE(), String(process.pid));
    writeFileSync(f, "", { mode: 0o600 });
    process.on("exit", () => rmSync(f, { force: true }));
  } catch {
    /* best effort */
  }
}
/** Is another any-agent process running a CLI right now? Markers of dead processes are removed. */
export function othersActive() {
  let any = false;
  try {
    for (const name of readdirSync(ACTIVE())) {
      const pid = Number(name);
      if (pid === process.pid) continue;
      let live = false;
      try {
        process.kill(pid, 0);
        live = true;
      } catch (e) {
        live = e.code === "EPERM";
      }
      if (live) any = true;
      else rmSync(join(ACTIVE(), name), { force: true });
    }
  } catch {
    /* no marker folder: nobody is running */
  }
  return any;
}

/** Write JSON through a temp file so a concurrent reader never sees half a file. */
export function writeJsonAtomic(path, value, mode = 0o600) {
  const tmp = `${path}.${process.pid}.tmp`;
  writeFileSync(tmp, JSON.stringify(value, null, 2) + "\n", { mode });
  renameSync(tmp, path);
}

export function which(bin) {
  for (const dir of (process.env.PATH || "").split(delimiter)) {
    if (!dir) continue;
    const p = join(dir, bin);
    try {
      if (!statSync(p).isFile()) continue;
      if (!WIN) accessSync(p, constants.X_OK);
      return p;
    } catch {
      /* not here or not executable */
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
  ensureHome();
  const base = join(HOME, "scratch");
  mkdirSync(base, { recursive: true, mode: 0o700 });
  return mkdtempSync(join(base, "run-"));
}

// Every child runs in its own process group so a timeout or a cancel also stops
// whatever the CLI itself started (MCP servers, shells, sub-agents).
const active = new Set();
const tempDirs = new Set();
function cleanupTempDirs() {
  for (const d of [...tempDirs]) {
    tempDirs.delete(d);
    try {
      rmSync(d, { recursive: true, force: true });
    } catch {
      /* best effort */
    }
  }
}
function killTree(child, sig) {
  try {
    if (WIN || !child.pid) child.kill(sig);
    else process.kill(-child.pid, sig);
  } catch {
    try {
      child.kill(sig);
    } catch {
      /* already gone */
    }
  }
}
// If any-agent itself is killed hard (SIGKILL, a harness timeout) none of our handlers run, and
// the CLIs, being in their own process groups, would keep going and keep spending. A small watcher
// process holds a pipe from us; when that pipe closes it stops every group we had started.
const WATCHER = `
const groups = new Set();
let buf = "";
const kill = (sig) => { for (const g of [...groups]) { try { process.kill(-g, sig); } catch { groups.delete(g); } } };
process.stdin.on("data", (d) => {
  buf += d;
  for (let i; (i = buf.indexOf("\\n")) >= 0; buf = buf.slice(i + 1)) {
    const [op, pid] = buf.slice(0, i).split(" ");
    if (op === "+") groups.add(Number(pid)); else groups.delete(Number(pid));
  }
});
process.stdin.on("end", () => {
  kill("SIGTERM");
  if (!groups.size) process.exit(0);
  setTimeout(() => { kill("SIGKILL"); process.exit(0); }, 2000);
});
process.stdin.on("error", () => process.exit(0));
for (const s of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(s, () => {});
`;
let watcher = null;
function watch(op, pid) {
  if (WIN || !pid || process.env.ANY_AGENT_NO_WATCHER) return;
  try {
    if (watcher && (watcher.killed || watcher.exitCode !== null || watcher.stdin.destroyed)) watcher = null;
    if (!watcher) {
      const w = spawn(process.execPath, ["-e", WATCHER], { detached: true, stdio: ["pipe", "ignore", "ignore"], cwd: HOME_PARENT() });
      watcher = w;
      const reset = () => {
        if (watcher === w) watcher = null;
      };
      w.on("error", reset);
      w.on("exit", reset);
      w.stdin.on("error", reset);
      w.unref();
      w.stdin.unref?.();
    }
    watcher.stdin.write(`${op} ${pid}\n`);
  } catch {
    /* without a watcher we still have the signal handlers */
  }
}
const HOME_PARENT = () => (existsSync(HOME) ? HOME : homedir());

let hooked = false;
function hookSignals() {
  if (hooked) return;
  hooked = true;
  for (const [sig, code] of [["SIGINT", 130], ["SIGTERM", 143], ["SIGHUP", 129]]) {
    process.once(sig, () => {
      for (const c of active) killTree(c, "SIGTERM");
      if (!active.size) {
        cleanupTempDirs();
        process.exit(code);
      }
      // Give the CLIs a moment to stop cleanly, then make sure nothing we started outlives us.
      const started = Date.now();
      const tick = setInterval(() => {
        if (active.size && Date.now() - started < 2000) return;
        for (const c of active) killTree(c, "SIGKILL");
        clearInterval(tick);
        cleanupTempDirs();
        process.exit(code);
      }, 50);
    });
  }
}

function capture(bin, args, { cwd, env, timeoutMs, signal } = {}) {
  return new Promise((resolve) => {
    if (signal?.aborted) return resolve({ code: -1, stdout: "", stderr: "aborted", killedFor: "aborted" });
    hookSignals();
    let child;
    try {
      // Do not forward `signal` directly to spawn(): with detached: true, Node only signals the
      // child PID instead of its process group. Handle abort below via stop() -> killTree().
      child = spawn(bin, args, { cwd, env, stdio: ["ignore", "pipe", "pipe"], detached: !WIN });
    } catch (e) {
      return resolve({ code: -1, stdout: "", stderr: String(e.message), killedFor: null });
    }
    active.add(child);
    watch("+", child.pid);
    let out = "";
    let err = "";
    let bytes = 0;
    let killedFor = null;
    let done = false;
    let killTimer = null;
    // Stop the whole group: ask first, insist five seconds later.
    const stop = (why) => {
      if (killedFor) return;
      killedFor = why;
      killTree(child, "SIGTERM");
      killTimer = setTimeout(() => !done && killTree(child, "SIGKILL"), 5000);
      killTimer.unref();
    };
    const onAbort = () => stop("aborted");
    if (signal) signal.addEventListener("abort", onAbort, { once: true });
    const onData = (which) => (buf) => {
      if (killedFor) {
        if (which === "err" && err.length < 4096) err += buf.slice(0, 4096 - err.length);
        return;
      }
      bytes += buf.length;
      if (bytes > OUTPUT_CAP) {
        const room = Math.max(0, OUTPUT_CAP - (out.length + err.length));
        if (room > 0) {
          if (which === "out") out += buf.slice(0, room);
          else err += buf.slice(0, room);
        }
        stop("output cap");
        return;
      }
      if (which === "out") out += buf;
      else err += buf;
    };
    child.stdout.setEncoding("utf8").on("data", onData("out"));
    child.stderr.setEncoding("utf8").on("data", onData("err"));
    // setTimeout treats anything over 2^31-1 ms as 1 ms, which would kill the run at once.
    const timer = timeoutMs ? setTimeout(() => stop(`timeout after ${Math.round(timeoutMs / 1000)}s`), Math.min(timeoutMs, MAX_TIMER)) : null;
    const finish = (r) => {
      if (done) return;
      done = true;
      if (timer) clearTimeout(timer);
      if (killTimer) clearTimeout(killTimer);
      if (signal) signal.removeEventListener("abort", onAbort);
      // The CLI itself is gone; when we were the ones stopping it, nothing it started may stay behind.
      if (killedFor) killTree(child, "SIGKILL");
      watch("-", child.pid);
      active.delete(child);
      resolve(r);
    };
    child.on("error", (e) => finish({ code: -1, stdout: out, stderr: err || String(e.message), killedFor, pid: child.pid }));
    child.on("close", (code) => finish({ code, stdout: out, stderr: err, killedFor, pid: child.pid }));
  });
}

// ---- small cache: versions and help checks per binary, so `list` and `ask` stay fast ----
// Keyed by the binary's path, size and mtime, so an upgraded CLI is probed again.
const CACHE_FILE = () => join(HOME, "cache.json");
const CACHE_TTL = 24 * 3600e3;
let cache = null;
let cacheDirty = false;
const dirtyKeys = new Set();
function loadCache() {
  if (cache) return cache;
  try {
    cache = JSON.parse(readFileSync(CACHE_FILE(), "utf8"));
  } catch {
    cache = {};
  }
  return cache;
}
function binKey(path) {
  try {
    const st = statSync(path);
    return `${path}|${st.size}|${Math.round(st.mtimeMs)}`;
  } catch {
    return null;
  }
}
function cacheGet(kind, path, { stale = false } = {}) {
  const k = binKey(path);
  const e = k && loadCache()[`${kind}:${k}`];
  return e && (stale || Date.now() - e.at < CACHE_TTL) ? e.value : undefined;
}
function cacheSet(kind, path, value) {
  const k = binKey(path);
  if (!k) return;
  const full = `${kind}:${k}`;
  loadCache()[full] = { at: Date.now(), value };
  dirtyKeys.add(full);
  cacheDirty = true;
}
/** Persist the cache (best effort), merging with any concurrent updates on disk. */
export function saveCache() {
  if (!cacheDirty) return;
  try {
    const now = Date.now();
    let onDisk = {};
    try {
      const parsed = JSON.parse(readFileSync(CACHE_FILE(), "utf8"));
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) onDisk = parsed;
    } catch {
      /* first write or corrupt cache */
    }
    const merged = { ...onDisk };
    for (const k of dirtyKeys) if (cache && k in cache) merged[k] = cache[k];
    const fresh = Object.fromEntries(Object.entries(merged).filter(([, e]) => e && now - e.at < 7 * CACHE_TTL));
    ensureHome();
    writeJsonAtomic(CACHE_FILE(), fresh);
    cache = fresh;
    dirtyKeys.clear();
    cacheDirty = false;
  } catch {
    /* cache is best effort */
  }
}

/**
 * Check a spec's flags against the installed CLI's --help.
 * Returns {missing: flags that are gone, unanswered: help commands that gave no answer in time}.
 * The two are different problems: a missing flag means the registry is out of date, no answer
 * means a slow start or a busy machine. A clean result is cached per binary.
 */
export async function checkHelp(spec, bin, { fresh = false, timeoutMs = PROBE_MS } = {}) {
  const sig = JSON.stringify(spec.help || []);
  if (!fresh && cacheGet("help", bin) === sig) return { missing: [], unanswered: [] };
  const missing = [];
  const unanswered = [];
  const helps = await Promise.all((spec.help || []).map(([args]) => probe(bin, args, { timeoutMs })));
  (spec.help || []).forEach(([args, need], i) => {
    const h = helps[i];
    if (h.timed_out) return void unanswered.push(`${args.join(" ")}: no answer within ${Math.round(timeoutMs / 1000)}s`);
    const text = h.stdout + h.stderr;
    for (const f of need) if (!text.includes(f)) missing.push(`${args.join(" ")}: ${f}`);
  });
  if (!unanswered.length && !missing.length) cacheSet("help", bin, sig);
  return { missing, unanswered };
}

// Probes are short but there can be dozens (13 CLIs x version + login + help): run a few at a
// time so they do not starve each other into timeouts on a busy machine.
const PROBE_SLOTS = Math.max(4, cpus().length);
let probing = 0;
const probeQueue = [];
async function slot() {
  if (probing >= PROBE_SLOTS) await new Promise((r) => probeQueue.push(r));
  else probing++;
}
function release() {
  const next = probeQueue.shift();
  if (next) next();
  else probing--;
}

/** Short probe (version, login, help): never more than ANY_AGENT_PROBE_SEC (default 15 s) once it starts. */
export async function probe(bin, args, { cwd, timeoutMs = PROBE_MS } = {}) {
  await slot();
  try {
    const r = await capture(bin, args, { cwd, timeoutMs });
    return { code: r.code ?? -1, stdout: r.stdout || "", stderr: r.stderr || "", timed_out: Boolean(r.killedFor) };
  } finally {
    release();
  }
}

/**
 * Version of an npm-installed CLI from its own package.json, without starting it.
 * Used only when `--version` gave no answer in time.
 */
export function packageVersion(binPath) {
  try {
    let dir = dirname(realpathSync(binPath));
    for (let i = 0; i < 6 && dir !== dirname(dir); i++, dir = dirname(dir)) {
      const pj = join(dir, "package.json");
      if (!existsSync(pj)) continue;
      const j = JSON.parse(readFileSync(pj, "utf8"));
      // Only the package that owns the launcher counts, not a nested dependency's manifest.
      if (j.bin && typeof j.version === "string") return j.version;
    }
  } catch {
    /* not an npm package */
  }
  return null;
}
/** Remaining quota for CLIs whose vendor exposes it (spec.quota). Best effort, never throws. */
export async function quotaInfo(ids = Object.keys(CLIS)) {
  const out = {};
  await Promise.all(
    ids.map(async (id) => {
      const q = CLIS[id]?.quota;
      if (!q) return;
      if (!which(id)) return;
      if (!which(q.bin)) return void (out[id] = { error: `${q.bin} not installed` });
      const r = await probe(q.bin, q.args);
      if (r.code !== 0) return void (out[id] = { error: `${q.bin} ${q.args.join(" ")} exited ${r.code}: ${stderrSummary(r.stderr).slice(0, 200)}` });
      try {
        out[id] = { source: `${q.bin} ${q.args.join(" ")}`, ...q.read(r.stdout) };
      } catch (e) {
        out[id] = { error: e.message };
      }
    }),
  );
  return out;
}

export async function cliInfo(id, { login = true, fresh = false } = {}) {
  const spec = CLIS[id];
  const path = which(id);
  if (!path) return { id, label: spec.label, installed: false };
  const info = { id, label: spec.label, vendor: spec.vendor, installed: true, path, version: null, logged_in: null };
  const version = async () => {
    const cached = fresh ? undefined : cacheGet("version", path);
    if (cached) return void (info.version = cached);
    const v = await probe(path, ["--version"]);
    // Some CLIs (hermes) print their version right away and then hang on an update check: keep it.
    info.version = readVersion(v.stdout, v.stderr);
    if (info.version) return void cacheSet("version", path, info.version);
    if (!v.timed_out) return;
    // Slow start or busy machine: fall back to what we knew, then to the package's own manifest.
    const slow = `--version gave no answer within ${PROBE_MS / 1000}s`;
    const old = cacheGet("version", path, { stale: true });
    const pkg = old ? null : packageVersion(path);
    info.version = old ?? pkg;
    info.version_note = old ? `${slow}; showing the last known version` : pkg ? `${slow}; version read from the CLI's package.json` : `${slow} (raise ANY_AGENT_PROBE_SEC on a busy machine)`;
  };
  const loggedIn = async () => {
    if (!login || !spec.login) return;
    const l = await probe(path, spec.login.args);
    if (l.timed_out) info.login_note = `login check gave no answer within ${PROBE_MS / 1000}s`;
    else info.logged_in = spec.login.read(l.stdout, l.stderr, l.code);
  };
  await Promise.all([version(), loggedIn()]);
  info.modes = Object.fromEntries(Object.entries(spec.modes).map(([m, f]) => [m, f !== null]));
  return info;
}

const HINT_LINE_RE = /^(?:[•·‣▪▫]\s|if the problem persists|for more information|try ['"`]?--help|see https?:\/\/|run with --)/i;
/** Pick the most informative stderr line(s), skipping trailing bullet/help hints. */
export function stderrSummary(stderr) {
  const lines = String(stderr ?? "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) return "";
  const useful = [...lines];
  while (useful.length > 1 && HINT_LINE_RE.test(useful[useful.length - 1])) useful.pop();
  const last = useful[useful.length - 1];
  const prev = useful.length > 1 ? useful[useful.length - 2] : "";
  const isErr = (s) => /error|fail|quota|limit|denied|unauth|invalid|not found|refused/i.test(s);
  const picked = prev && isErr(prev) && !isErr(last) ? `${prev} — ${last}` : last;
  return picked.slice(0, 300);
}

/**
 * Run one turn. Returns {ok, cli, text, usage?, session_id?, model?, cost_usd?, duration_ms, ...}
 * or {ok:false, error}. Never throws for CLI failures.
 */
export async function ask(id, o, opts = {}) {
  const r = await askOnce(id, o, opts);
  // A scratch folder is ours: keep it only if the agent left files there, and say where.
  if (r._scratch) {
    tempDirs.delete(r._scratch);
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
  let limit;
  try {
    limit = maxDepth();
  } catch (e) {
    return { ok: false, cli: id, error: e.message };
  }
  const rawDepth = process.env.ANY_AGENT_DEPTH;
  const depth = rawDepth === undefined || rawDepth === "" ? 0 : rawDepth.trim() === "" ? NaN : Number(rawDepth);
  if (!Number.isInteger(depth) || depth < 0) {
    return { ok: false, cli: id, error: `ANY_AGENT_DEPTH must be a non-negative whole number, got "${rawDepth}"` };
  }
  if (depth >= limit) {
    return { ok: false, cli: id, error: `refused: delegation depth ${depth} reached ANY_AGENT_MAX_DEPTH=${limit}` };
  }
  const host = detectHost();
  if (host === id && !o.allowSelf) {
    return { ok: false, cli: id, error: `refused: already running inside ${id}; pass --allow-self to call it anyway` };
  }
  const bin = which(id);
  if (!bin) return { ok: false, cli: id, error: `${id} is not installed (not on PATH)` };
  if (spec.source === "docs") {
    // argv came from docs, not this machine's --help: confirm the flags exist before running.
    // Checked once per binary (cached), so it gets a generous wait: a slow start is not a missing flag.
    const { missing, unanswered } = await checkHelp(spec, bin, { timeoutMs: PATIENT_MS });
    saveCache();
    if (unanswered.length) return { ok: false, cli: id, error: `could not check ${id}'s flags before running (${unanswered.join("; ")}). Try again, or run any-agent doctor ${id}.` };
    if (missing.length) return { ok: false, cli: id, error: `refused: this ${id} lacks flags any-agent needs (${missing.join("; ")}). Run any-agent doctor ${id}.` };
  }

  let cwd = o.cwd;
  const scratch = !cwd;
  if (cwd) {
    if (!isAbsolute(cwd) || !existsSync(cwd)) return { ok: false, cli: id, error: `cwd must be an existing absolute path: ${cwd}` };
    try {
      if (!statSync(cwd).isDirectory()) return { ok: false, cli: id, error: `cwd must be a directory: ${cwd}` };
    } catch {
      return { ok: false, cli: id, error: `cwd must be an existing directory: ${cwd}` };
    }
    cwd = realpathSync(cwd);
  } else {
    cwd = scratchDir();
  }

  const _scratch = scratch ? cwd : undefined;
  if (_scratch) tempDirs.add(_scratch);
  for (const img of o.images ?? []) {
    if (!isAbsolute(img) || !existsSync(img)) return { ok: false, cli: id, error: `image must be an existing absolute path: ${img}`, _scratch };
    try {
      if (!statSync(img).isFile()) return { ok: false, cli: id, error: `image must be a regular file: ${img}`, _scratch };
    } catch {
      return { ok: false, cli: id, error: `image must be a readable file: ${img}`, _scratch };
    }
  }

  // Some CLIs only write usage/cost to a folder (vibe export.json): give them a private one.
  let outDir;
  if (spec.outDir) {
    ensureHome();
    mkdirSync(join(HOME, "runs"), { recursive: true, mode: 0o700 });
    outDir = mkdtempSync(join(HOME, "runs", `${id}-`));
    tempDirs.add(outDir);
  }

  let args;
  try {
    args = buildArgs(id, { ...o, scratch, cwd, outDir });
  } catch (e) {
    if (outDir) {
      tempDirs.delete(outDir);
      rmSync(outDir, { recursive: true, force: true });
    }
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

  markActive();
  const started = Date.now();
  const timeoutMs = (Number(o.timeoutSec) > 0 ? Number(o.timeoutSec) : 1200) * 1000;
  const r = await capture(bin, args, { cwd, env, timeoutMs, signal });
  const base = { cli: id, mode: o.mode ?? "chat", cwd: scratch ? null : cwd, duration_ms: Date.now() - started, exit_code: r.code, _scratch };
  // Tell the caller when an option it set had no effect on this CLI (no silent "budget").
  const ignored = ignoredOptions(id, { ...o, scratch, cwd, outDir });
  if (ignored.length) base.warnings = [`${id} has no flag for ${ignored.join(", ")}: ignored`];
  let extra = {};
  if (outDir) {
    try {
      const f = join(outDir, "export.json");
      if (existsSync(f) && spec.collect) extra = spec.collect(JSON.parse(readFileSync(f, "utf8")));
    } catch {
      /* usage is best effort */
    }
    tempDirs.delete(outDir);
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
    if (r.code !== 0) {
      const detail = stderrSummary(r.stderr) || String(a.text ?? "").trim().slice(0, 400);
      throw new CliReportedError(`${id} exited ${r.code}${codeNote ? ` (${codeNote})` : ""}${detail ? `: ${detail}` : ""}`);
    }
    if (!String(a.text ?? "").trim()) throw new CliReportedError(`${id} finished but returned no answer text (check the provider/model it is configured with)`);
    return { ok: true, ...base, ...a, ...extra, usage: extra.usage ?? a.usage };
  } catch (e) {
    let why = e instanceof CliReportedError ? e.message : `parse failed${codeNote ? ` (exit ${r.code}: ${codeNote})` : ""}: ${e.message}`;
    // "printed no answer" alone hides the real cause: add the best stderr line when the CLI failed.
    const lastErr = stderrSummary(r.stderr);
    if (r.code && lastErr && !why.includes(lastErr)) why += ` (exit ${r.code}: ${lastErr})`;
    return { ok: false, ...base, ...extra, error: why, stderr_tail: r.stderr.slice(-800) };
  }
}
