// Background jobs: a detached worker process per job, state in ~/.any-agent/jobs/<id>.json.
// A job file holds the request (prompt included) and the answer, so the folder is private
// (0700/0600) and finished jobs are pruned after ANY_AGENT_JOB_DAYS (default 7).

import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, readdirSync, existsSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import { HOME, ensureHome, writeJsonAtomic } from "./run.mjs";

const DIR = () => join(HOME, "jobs");
const LIVE = new Set(["queued", "running"]);
export const jobDays = () => (Number(process.env.ANY_AGENT_JOB_DAYS) > 0 ? Number(process.env.ANY_AGENT_JOB_DAYS) : 7);

export function jobPath(id) {
  if (!/^[a-z0-9-]{6,40}$/.test(String(id))) throw new Error("bad job id");
  return join(DIR(), `${id}.json`);
}

export function writeJob(job) {
  ensureHome();
  mkdirSync(DIR(), { recursive: true, mode: 0o700 });
  writeJsonAtomic(jobPath(job.id), job);
}

const alive = (pid) => {
  if (!pid) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return e.code === "EPERM";
  }
};

/**
 * Is this pid still the worker of this job? Pids are reused, so "some process has this pid"
 * is not enough: a stale job file must never get an unrelated process signalled, and must not
 * look "running" forever. Where `ps` cannot answer we fall back to the plain pid check.
 */
function isWorker(pid, id) {
  if (!alive(pid)) return false;
  if (process.platform === "win32") return true;
  if (process.platform === "linux") {
    try {
      const cmdline = readFileSync(`/proc/${pid}/cmdline`, "utf8").replace(/\0/g, " ");
      if (!cmdline.trim()) return false;
      return cmdline.includes(`_worker ${id}`);
    } catch (e) {
      if (e.code === "ENOENT" || e.code === "ESRCH") return false;
      /* unreadable /proc: fall through to ps */
    }
  }
  const r = spawnSync("ps", ["-ww", "-p", String(pid), "-o", "command="], { encoding: "utf8", timeout: 5000 });
  if (r.error) return true; // no usable `ps` here: trust the pid
  if (r.status !== 0) {
    if (/invalid|illegal|unrecognized|usage:/i.test(r.stderr || "")) return true; // BusyBox/minimal ps
    return false;
  }
  if (!r.stdout.trim()) return false;
  return r.stdout.includes(`_worker ${id}`);
}

function load(p) {
  try {
    return JSON.parse(readFileSync(p, "utf8"));
  } catch {
    return null;
  }
}

/** A "running" job whose worker is gone will never finish: mark it failed so `wait` returns. */
function settle(job, p, { write = true } = {}) {
  if (!job || !LIVE.has(job.status) || isWorker(job.worker_pid, job.id)) return job;
  // The worker may have written its result between our read and the pid check.
  const again = load(p);
  if (again && !LIVE.has(again.status)) return again;
  // A job only just queued has no worker pid yet: give it a moment.
  if (!job.worker_pid && Date.now() - Date.parse(job.created_at) < 10000) return job;
  const dead = {
    ...job,
    status: "failed",
    finished_at: new Date().toISOString(),
    result: { ok: false, error: "the background worker stopped before writing a result (killed, crashed or the machine restarted)" },
  };
  try {
    if (write) writeJsonAtomic(p, dead);
  } catch {
    /* report it anyway */
  }
  return dead;
}

export function readJob(id) {
  const p = jobPath(id);
  if (!existsSync(p)) return null;
  return settle(load(p), p);
}

export function listJobs(limit = 20, { write = true } = {}) {
  if (!existsSync(DIR())) return [];
  return readdirSync(DIR())
    .filter((f) => f.endsWith(".json"))
    .map((f) => settle(load(join(DIR(), f)), join(DIR(), f), { write }))
    .filter(Boolean)
    .sort((a, b) => (b.created_at || "").localeCompare(a.created_at || ""))
    .slice(0, limit)
    .map(({ result, request, ...j }) => ({ ...j, ok: result?.ok ?? null }));
}

/** Remove finished job files older than `olderThanMs`. Returns how many went (or would go). */
export function pruneJobs(olderThanMs = jobDays() * 86400e3, { dryRun = false } = {}) {
  if (!existsSync(DIR())) return 0;
  let n = 0;
  for (const f of readdirSync(DIR())) {
    const p = join(DIR(), f);
    try {
      if (f.endsWith(".tmp")) {
        if (Date.now() - statSync(p).mtimeMs > 3600e3 && !dryRun) rmSync(p, { force: true });
        continue;
      }
      if (!f.endsWith(".json")) continue;
      const j = settle(load(p), p, { write: !dryRun });
      if (j && LIVE.has(j.status)) continue;
      const when = Date.parse(j?.finished_at || j?.created_at || "") || statSync(p).mtimeMs;
      if (Date.now() - when < olderThanMs) continue;
      if (!dryRun) rmSync(p, { force: true });
      n++;
    } catch {
      /* best effort */
    }
  }
  return n;
}

/** Start a detached worker that runs `request` and writes the result into the job file. */
export function startJob(scriptPath, request) {
  try {
    pruneJobs();
  } catch {
    /* best effort */
  }
  const id = `${request.clis.join("+").slice(0, 20)}-${randomBytes(4).toString("hex")}`.toLowerCase().replace(/[^a-z0-9-]/g, "-");
  const job = { id, status: "queued", created_at: new Date().toISOString(), clis: request.clis, mode: request.mode, request };
  writeJob(job);
  // Hold the worker on its stdin pipe until we finish writing worker_pid and status:"running",
  // so a fast-finishing worker can never race with and be overwritten by this write.
  const child = spawn(process.execPath, [scriptPath, "_worker", id], {
    detached: true,
    stdio: ["pipe", "ignore", "ignore"],
    env: { ...process.env, ANY_AGENT_WORKER_WAIT: "1" },
  });
  child.on("error", () => {});
  child.stdin?.on("error", () => {});
  const stopChild = () => {
    try {
      child.stdin?.destroy();
      child.stdin?.unref?.();
    } catch {
      /* ignore */
    }
    try {
      if (child.pid) process.kill(child.pid, "SIGTERM");
    } catch {
      /* already gone */
    }
    child.unref();
  };
  try {
    const cur = load(jobPath(id));
    if (cur && cur.status === "cancelled") {
      stopChild();
      return { id, status: "cancelled", next: `any-agent result ${id}` };
    }
    job.worker_pid = child.pid;
    job.status = "running";
    writeJob(job);
  } catch (e) {
    stopChild();
    throw e;
  }
  try {
    child.stdin?.end();
    child.stdin?.unref?.();
  } catch {
    /* ignore */
  }
  child.unref();
  return { id, status: job.status, next: `any-agent wait ${id}` };
}

export function cancelJob(id) {
  const job = readJob(id);
  if (!job) return { ok: false, error: "no such job" };
  if (!LIVE.has(job.status)) return { ok: false, error: `job is ${job.status}` };
  // Mark it first: the worker checks the job file before it writes a result, so a worker that the
  // signal makes finish must already see "cancelled" there.
  const worker = job.worker_pid;
  job.status = "cancelled";
  job.finished_at = new Date().toISOString();
  writeJob(job);
  // The worker forwards SIGTERM to the CLI's own process group before it exits.
  if (isWorker(worker, id)) {
    try {
      process.kill(worker, "SIGTERM");
    } catch {
      /* already gone */
    }
  }
  return { ok: true, id };
}
