// Background jobs: a detached worker process per job, state in ~/.any-agent/jobs/<id>.json.

import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync, readFileSync, readdirSync, existsSync, renameSync } from "node:fs";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import { HOME } from "./run.mjs";

const DIR = () => join(HOME, "jobs");

export function jobPath(id) {
  if (!/^[a-z0-9-]{6,40}$/.test(id)) throw new Error("bad job id");
  return join(DIR(), `${id}.json`);
}

export function writeJob(job) {
  mkdirSync(DIR(), { recursive: true });
  const p = jobPath(job.id);
  writeFileSync(`${p}.tmp`, JSON.stringify(job, null, 2));
  renameSync(`${p}.tmp`, p);
}

export function readJob(id) {
  const p = jobPath(id);
  if (!existsSync(p)) return null;
  return JSON.parse(readFileSync(p, "utf8"));
}

export function listJobs(limit = 20) {
  if (!existsSync(DIR())) return [];
  return readdirSync(DIR())
    .filter((f) => f.endsWith(".json"))
    .map((f) => {
      try {
        return JSON.parse(readFileSync(join(DIR(), f), "utf8"));
      } catch {
        return null;
      }
    })
    .filter(Boolean)
    .sort((a, b) => (b.created_at || "").localeCompare(a.created_at || ""))
    .slice(0, limit)
    .map(({ result, request, ...j }) => ({ ...j, ok: result?.ok ?? null }));
}

/** Start a detached worker that runs `request` and writes the result into the job file. */
export function startJob(scriptPath, request) {
  const id = `${request.clis.join("+").slice(0, 20)}-${randomBytes(4).toString("hex")}`.toLowerCase().replace(/[^a-z0-9-]/g, "-");
  const job = { id, status: "queued", created_at: new Date().toISOString(), clis: request.clis, mode: request.mode, request };
  writeJob(job);
  const child = spawn(process.execPath, [scriptPath, "_worker", id], { detached: true, stdio: "ignore", env: process.env });
  child.unref();
  job.worker_pid = child.pid;
  job.status = "running";
  writeJob(job);
  return { id, status: job.status };
}

export function cancelJob(id) {
  const job = readJob(id);
  if (!job) return { ok: false, error: "no such job" };
  if (job.status !== "running") return { ok: false, error: `job is ${job.status}` };
  try {
    process.kill(-job.worker_pid, "SIGTERM");
  } catch {
    try {
      process.kill(job.worker_pid, "SIGTERM");
    } catch {
      /* already gone */
    }
  }
  job.status = "cancelled";
  job.finished_at = new Date().toISOString();
  writeJob(job);
  return { ok: true, id };
}
