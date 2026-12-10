#!/usr/bin/env node
// any-agent: call any agent CLI from any agent.
// Output is JSON on stdout (pass --text for the answer only). Exit 0 on success, 1 on failure, 2 on bad usage.

import { readFileSync, existsSync, writeFileSync, mkdirSync, chmodSync, readdirSync, statSync, rmSync, fstatSync } from "node:fs";
import { join, dirname, isAbsolute } from "node:path";
import { homedir } from "node:os";
import { fileURLToPath } from "node:url";
import { CLIS, CLI_IDS, MODES, buildArgs } from "./lib/registry.mjs";
import { ask, cliInfo, which, probe, checkHelp, detectHost, quotaInfo, saveCache, othersActive, ensureHome, HOME, PATIENT_MS, MAX_TIMER } from "./lib/run.mjs";
import { record, summarize, parseSince } from "./lib/ledger.mjs";
import { startJob, readJob, writeJob, listJobs, cancelJob, pruneJobs, jobDays } from "./lib/jobs.mjs";
import { route, SKILL_DIR } from "./lib/route.mjs";
import { preflight, noteFailure, cooldowns, spentToday, dailyCap, maxFanout } from "./lib/guard.mjs";

const SELF = fileURLToPath(import.meta.url);

const HELP = `any-agent — call any agent CLI from any agent

  any-agent list [--no-login] [--refresh]     installed CLIs, versions, login, supported modes
  any-agent doctor [cli]                      check each CLI's --help still has the flags we use (broken = flag gone, unchecked = no answer)
  any-agent route "<task>" [--task <cat>]     best agent for a task (evidence in data/routing.json)
  any-agent card <cli|task>                   print the card for a CLI or a task (lazy docs)
  any-agent models <cli>                      the CLI's own model list, where it has one
  any-agent ask <cli[:model]> [opts] -- <prompt>   one headless turn
  any-agent fanout <cli[:model],..> [opts] -- <p>  same prompt to several CLIs in parallel
  any-agent usage [--since 7d] [--cli x] [--no-quota]  runs, tokens, cost recorded by any-agent + remaining quota where exposed
  any-agent jobs [--limit n] | status <id> | result <id> [--text] | wait <id> [--timeout s] [--text] | cancel <id>
  any-agent clean [--older-than 7d] [--dry-run]  remove old finished jobs and leftover scratch folders
  any-agent install-shim                      put an 'any-agent' launcher in ~/.local/bin
  any-agent version

prompt: after "--", or --prompt-file <path>, or piped on stdin ("--prompt-file -" or "-- -").
        Pipe long or untrusted text (diffs, logs) instead of putting it on the command line.

ask/fanout options:
  --mode chat|read|write|yolo   default chat (no tools). read/yolo need --cwd; write without --cwd
                                works in a scratch folder and returns {scratch_dir, files}
  --cwd <abs path>              folder the CLI works in (default: private empty scratch folder)
  --model <id>  --effort <lvl>  --budget-usd <n>  --max-turns <n>
                                passed on where the CLI has such a flag; otherwise the result
                                carries a "warnings" entry saying it was ignored
  --timeout <sec>               stop the CLI (and what it started) after this long; default 1200
  --background                  return a job id right away; then: any-agent wait <id>
  --text                        print only the answer text
  --allow-self                  allow calling the CLI you are running inside
  --resume <session_id>         continue an earlier session (id from a previous answer's session_id)
  --image <abs path>[,<path>]   attach images (codex, copilot, llm; opencode/kilo attach as files)
  --ignore-cooldown             run even if the CLI hit its quota recently
  --shared-cwd                  fanout only: let several agents edit the same --cwd at once

output: JSON on stdout. exit 0 ok, 1 the call failed, 2 bad usage.
env: ANY_AGENT_DAILY_USD (refuse once reported spend today reaches it), ANY_AGENT_MAX_FANOUT (default 4),
     ANY_AGENT_MAX_DEPTH (default 2), ANY_AGENT_HOME (state folder, default ~/.any-agent),
     ANY_AGENT_PROBE_SEC (version/login/help probe timeout, default 15), ANY_AGENT_JOB_DAYS (keep finished
     background jobs this long, default 7), ANY_AGENT_STDIN_SEC (how long to wait for a piped prompt that was not asked for with "-", default 3),
     ANY_AGENT_DEBUG=1 (stack traces)
`;

class UsageError extends Error {}

const BOOL_FLAGS = ["background", "text", "allow-self", "no-login", "no-quota", "ignore-cooldown", "refresh", "dry-run", "shared-cwd", "help", "version"];
const VALUE_FLAGS = ["mode", "cwd", "model", "effort", "budget-usd", "max-turns", "timeout", "resume", "image", "prompt-file", "task", "since", "cli", "limit", "older-than"];
const MULTI_FLAGS = new Set(["image"]);

function parseArgs(argv) {
  const flags = {};
  const pos = [];
  let rest = null;
  const setVal = (k, val) => {
    if (MULTI_FLAGS.has(k)) (flags[k] ??= []).push(val);
    else flags[k] = val;
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--") {
      rest = argv.slice(i + 1).join(" ");
      break;
    }
    if (a === "-h") flags.help = true;
    else if (a.startsWith("--")) {
      const [k, v] = a.slice(2).split(/=(.*)/s);
      if (BOOL_FLAGS.includes(k)) flags[k] = v === undefined ? true : !/^(false|0|no)$/i.test(v);
      else if (!VALUE_FLAGS.includes(k)) {
        throw new UsageError(`unknown option --${k}. Run any-agent help. (Put the prompt after "--" so it is never read as an option.)`);
      } else if (v !== undefined) setVal(k, v);
      else {
        const next = argv[i + 1];
        if (next === undefined || next === "--" || (next.startsWith("--") && next.length > 2)) throw new UsageError(`--${k} needs a value`);
        setVal(k, argv[++i]);
      }
    } else if (a.length > 1 && a.startsWith("-")) {
      throw new UsageError(`unknown option ${a}. Options are spelled out (--model, not -m); a prompt that starts with "-" goes after "--".`);
    } else pos.push(a);
  }
  return { flags, pos, rest };
}

/** A positive number from a flag, or undefined when the flag is absent. */
function num(flags, name, { integer = false } = {}) {
  if (flags[name] === undefined) return undefined;
  const n = Number(flags[name]);
  if (!Number.isFinite(n) || n <= 0 || (integer && !Number.isInteger(n))) {
    throw new UsageError(`--${name} must be a positive ${integer ? "whole number" : "number"}, got "${flags[name]}"`);
  }
  return n;
}

const out = (obj, code = 0) => {
  process.stdout.write(JSON.stringify(obj, null, 2) + "\n");
  process.exitCode = code;
};
const fail = (msg, code = 2) => out({ ok: false, error: msg }, code);

/**
 * The prompt from stdin. When stdin was asked for by name ("-") we wait for it as long as it takes.
 * When it is only a fallback (no prompt given, stdin is not a terminal) we give up if nothing
 * arrives within a few seconds: agent harnesses often leave an open, silent pipe on stdin,
 * and waiting on it forever would hang the caller.
 */
async function readStdin({ asked }) {
  if (process.stdin.isTTY) {
    if (asked) throw new UsageError("no prompt on stdin: pipe one in, or pass it after --");
    return "";
  }
  let isFile = false;
  try {
    isFile = fstatSync(0).isFile();
  } catch {
    /* treat as a stream */
  }
  if (isFile) return readFileSync(0, "utf8");
  const stdinSec = Number(process.env.ANY_AGENT_STDIN_SEC) > 0 ? Number(process.env.ANY_AGENT_STDIN_SEC) : 3;
  const waitMs = Math.min(stdinSec * 1000, MAX_TIMER);
  return new Promise((resolve, reject) => {
    const chunks = [];
    const timer = asked
      ? null
      : setTimeout(() => {
          process.stdin.destroy();
          reject(new UsageError('no prompt: pass it after "--", with --prompt-file <path>, or pipe it in (nothing arrived on stdin)'));
        }, waitMs);
    process.stdin.on("data", (c) => {
      if (timer) clearTimeout(timer);
      chunks.push(c);
    });
    process.stdin.on("end", () => {
      if (timer) clearTimeout(timer);
      resolve(Buffer.concat(chunks).toString("utf8"));
    });
    process.stdin.on("error", (e) => {
      if (timer) clearTimeout(timer);
      reject(new UsageError(`cannot read stdin: ${e.code || e.message}`));
    });
  });
}

async function readPrompt(flags, rest, pos) {
  const file = flags["prompt-file"];
  // One prompt, from one place: anything else given would be dropped without a word.
  if (rest !== null && pos.length) throw new UsageError(`unexpected "${pos.join(" ")}" before "--": the whole prompt goes after "--"`);
  if (file && (rest !== null || pos.length)) throw new UsageError("the prompt was given twice: use --prompt-file or text on the command line, not both");
  if (file === "-") return readStdin({ asked: true });
  if (file) {
    try {
      return readFileSync(file, "utf8");
    } catch (e) {
      throw new UsageError(`cannot read --prompt-file ${file}: ${e.code || e.message}`);
    }
  }
  if (rest !== null && rest.trim() === "-") return readStdin({ asked: true });
  if (rest !== null) return rest;
  if (pos.length) return pos.join(" ");
  return readStdin({ asked: false });
}

function askOptions(flags, prompt) {
  const mode = flags.mode ?? "chat";
  if (!MODES.includes(mode)) throw new UsageError(`--mode must be one of ${MODES.join(", ")}`);
  // write without --cwd works in a fresh scratch folder and returns the files it made.
  if ((mode === "read" || mode === "yolo") && !flags.cwd) throw new UsageError(`--mode ${mode} needs --cwd <absolute path> (the folder the agent may work in)`);
  if (flags.cwd && !isAbsolute(flags.cwd)) throw new UsageError(`--cwd must be an absolute path, got "${flags.cwd}"`);
  const timeoutSec = num(flags, "timeout");
  if (timeoutSec > 2147483) throw new UsageError("--timeout is at most 2147483 seconds (about 24 days)");
  const rawImages = Array.isArray(flags.image) ? flags.image : flags.image ? [flags.image] : [];
  const images = rawImages.flatMap((s) => String(s).split(",")).filter(Boolean);
  return {
    prompt,
    mode,
    cwd: flags.cwd,
    model: flags.model,
    effort: flags.effort,
    budgetUsd: num(flags, "budget-usd"),
    maxTurns: num(flags, "max-turns", { integer: true }),
    timeoutSec,
    allowSelf: Boolean(flags["allow-self"]),
    ignoreCooldown: Boolean(flags["ignore-cooldown"]),
    resume: flags.resume,
    images: images.length ? images : undefined,
  };
}

function version() {
  for (const p of [join(dirname(SELF), "..", ".claude-plugin", "plugin.json"), join(dirname(SELF), "..", "..", "..", "package.json")]) {
    try {
      return JSON.parse(readFileSync(p, "utf8")).version;
    } catch {
      /* try the next one */
    }
  }
  return "unknown";
}

/** Job lookups never throw: a malformed id is simply not a job. */
function findJob(id) {
  try {
    return id ? readJob(id) : null;
  } catch {
    return null;
  }
}

/** Old leftovers under the state folder: finished jobs, kept scratch folders, per-run export folders. */
function clean(cutoff, dryRun) {
  const removed = { jobs: pruneJobs(Date.now() - cutoff, { dryRun }), scratch_dirs: 0, run_dirs: 0 };
  // Background jobs and foreground runs in other terminals may be working in these folders.
  const busy = listJobs(1000, { write: !dryRun }).some((j) => j.status === "running" || j.status === "queued") || othersActive();
  for (const [sub, key] of [["scratch", "scratch_dirs"], ["runs", "run_dirs"]]) {
    const dir = join(HOME, sub);
    if (!existsSync(dir)) continue;
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      try {
        const m = statSync(p).mtimeMs;
        // Never pull a folder out from under a job that may still be using it.
        if (m > cutoff || (busy && Date.now() - m < 24 * 3600e3)) continue;
        if (!dryRun) rmSync(p, { recursive: true, force: true });
        removed[key]++;
      } catch {
        /* best effort */
      }
    }
  }
  return removed;
}

/** "cli" or "cli:model" (model may itself hold colons, e.g. ollama:gemma3:270m). */
function target(spec) {
  const i = spec.indexOf(":");
  if (i < 0) return { cli: spec };
  const cli = spec.slice(0, i);
  const model = spec.slice(i + 1);
  if (!model) throw new UsageError(`missing model after ":" in "${spec}"`);
  return { cli, model };
}
const runTarget = (spec, o) => {
  const t = target(spec);
  return runAndRecord(t.cli, t.model ? { ...o, model: t.model } : o);
};

function validateBackgroundRequest(clis, o) {
  if (o.cwd) {
    if (!existsSync(o.cwd)) throw new UsageError(`cwd must be an existing absolute path: ${o.cwd}`);
    try {
      if (!statSync(o.cwd).isDirectory()) throw new UsageError(`cwd must be a directory: ${o.cwd}`);
    } catch (e) {
      if (e instanceof UsageError) throw e;
      throw new UsageError(`cwd must be an existing directory: ${o.cwd}`);
    }
  }
  for (const img of o.images ?? []) {
    if (!isAbsolute(img) || !existsSync(img)) throw new UsageError(`image must be an existing absolute path: ${img}`);
    try {
      if (!statSync(img).isFile()) throw new UsageError(`image must be a regular file: ${img}`);
    } catch (e) {
      if (e instanceof UsageError) throw e;
      throw new UsageError(`image must be a readable file: ${img}`);
    }
  }
  for (const spec of clis) {
    const t = target(spec);
    const opts = { ...o, ...(t.model ? { model: t.model } : {}), scratch: !o.cwd, cwd: o.cwd || "/tmp", outDir: CLIS[t.cli].outDir ? "/tmp" : undefined };
    try {
      buildArgs(t.cli, opts);
    } catch (e) {
      throw new UsageError(e.message);
    }
  }
}

function outputResult(res, { text = false, clis } = {}) {
  if (!text) return out(res, res?.ok ? 0 : 1);
  if (Array.isArray(res?.results)) {
    const labels = clis && clis.length === res.results.length ? clis : res.results.map((r) => r.cli);
    process.stdout.write(res.results.map((r, i) => `## ${labels[i]}\n${r.ok ? r.text : `ERROR: ${r.error}`}\n`).join("\n"));
    process.exitCode = res.ok ? 0 : 1;
    return;
  }
  process.stdout.write((res?.ok ? res.text : `ERROR: ${res?.error || res?.status || "failed"}`) + "\n");
  process.exitCode = res?.ok ? 0 : 1;
}

function waitForWorkerRelease() {
  if (process.env.ANY_AGENT_WORKER_WAIT !== "1") return Promise.resolve();
  delete process.env.ANY_AGENT_WORKER_WAIT;
  return new Promise((resolve) => {
    process.stdin.resume();
    process.stdin.once("end", resolve);
    process.stdin.once("close", resolve);
    process.stdin.once("error", resolve);
  });
}

async function runAndRecord(cli, o) {
  const refused = preflight(cli, { ignoreCooldown: o.ignoreCooldown });
  if (refused) return { ok: false, cli, error: refused };
  const r = await ask(cli, o);
  try {
    const c = noteFailure(r);
    if (c) r.cooldown_until = c.until;
  } catch {
    /* cooldown is best effort */
  }
  try {
    record(r, { promptChars: o.prompt.length, model: o.model, effort: o.effort });
  } catch {
    /* ledger is best effort */
  }
  return r;
}

async function main() {
  const [cmd, ...argv] = process.argv.slice(2);
  // An existing state folder is checked on every command, so one left open by an older version gets closed.
  if (existsSync(HOME)) ensureHome();
  if (process.platform === "win32" && ["ask", "fanout", "_worker", "install-shim"].includes(cmd)) {
    return fail("any-agent does not support this command on Windows yet (it relies on POSIX process groups and /bin/sh). Use WSL, macOS or Linux.");
  }
  if (cmd === undefined || ["help", "--help", "-h"].includes(cmd)) return void process.stdout.write(HELP);
  if (cmd === "version" || cmd === "--version" || cmd === "-v") return void process.stdout.write(`any-agent ${version()}\n`);
  // The worker reads its request from the job file; everything else gets strict option parsing.
  const { flags, pos, rest } = parseArgs(argv);
  if (flags.help) return void process.stdout.write(HELP);

  switch (cmd) {
    case "list": {
      // Probes run in parallel and versions are cached per binary, so this stays fast with many CLIs.
      const infos = await Promise.all(CLI_IDS.map((id) => cliInfo(id, { login: !flags["no-login"], fresh: Boolean(flags.refresh) })));
      saveCache();
      const cool = cooldowns();
      for (const i of infos) if (cool[i.id]) i.cooling_down_until = cool[i.id].until;
      return out({
        host: detectHost(),
        depth: Number(process.env.ANY_AGENT_DEPTH || 0),
        clis: infos.filter((i) => i.installed),
        not_installed: infos.filter((i) => !i.installed).map((i) => i.id),
      });
    }

    case "doctor": {
      const ids = pos.length ? pos : CLI_IDS;
      for (const id of ids) if (!CLIS[id]) return fail(`unknown cli "${id}". Known: ${CLI_IDS.join(", ")}`);
      const report = await Promise.all(
        ids.map(async (id) => {
          const spec = CLIS[id];
          const bin = which(id);
          if (!bin) return { id, installed: false };
          // doctor is the patient check: it waits a minute per help command, not the 15 s of a normal probe.
          const { missing, unanswered } = await checkHelp(spec, bin, { fresh: true, timeoutMs: PATIENT_MS });
          const unverified = Object.entries(spec.modes).filter(([, f]) => f === null).map(([m]) => m);
          // ok: true = every flag is there, false = a flag is gone, null = the CLI did not answer so we cannot tell.
          const ok = missing.length ? false : unanswered.length ? null : true;
          return { id, installed: true, source: spec.source ?? "help", ok, missing_flags: missing, ...(unanswered.length ? { unanswered } : {}), unverified_modes: unverified };
        }),
      );
      saveCache();
      const broken = report.filter((r) => r.ok === false).map((r) => r.id);
      const unchecked = report.filter((r) => r.ok === null).map((r) => r.id);
      return out({ ok: broken.length === 0, broken, unchecked, report }, broken.length ? 1 : 0);
    }

    case "route": {
      const task = rest ?? pos.join(" ");
      if (!task.trim() && !flags.task) return fail('route "<task in a few words>"');
      const installed = new Set(CLI_IDS.filter((id) => which(id)));
      const host = detectHost();
      const cool = cooldowns();
      const r = route(task, { installed, category: flags.task, exclude: [...(host ? [host] : []), ...Object.keys(cool)] });
      if (Object.keys(cool).length) r.cooling_down = cool;
      return out(r);
    }

    case "card": {
      const name = pos[0];
      if (!name || !/^[a-z0-9-]+$/.test(name)) return fail("card <cli|task>");
      for (const p of [join(SKILL_DIR, "agents", `${name}.md`), join(SKILL_DIR, "tasks", `${name}.md`)]) {
        if (existsSync(p)) {
          process.stdout.write(readFileSync(p, "utf8"));
          return;
        }
      }
      return fail(`no card named ${name}`, 1);
    }

    case "models": {
      const id = pos[0];
      const spec = CLIS[id];
      if (!spec) return fail(`models <cli>. Known: ${CLI_IDS.join(", ")}`);
      const bin = which(id);
      if (!bin) return fail(`${id} not installed`, 1);
      if (!spec.models) return out({ ok: true, cli: id, models: null, note: `${id} has no model-listing command; see 'any-agent card ${id}'` });
      const r = await probe(bin, spec.models);
      const ok = !r.timed_out && r.code === 0;
      const raw = String(r.stdout ?? "").trim() || String(r.stderr ?? "").trim();
      return out(
        {
          ok,
          cli: id,
          exit_code: r.code,
          ...(r.timed_out
            ? { timed_out: true, error: `${id} ${spec.models.join(" ")} timed out` }
            : ok
              ? {}
              : { error: `${id} ${spec.models.join(" ")} exited ${r.code}` }),
          output: raw ? raw.split("\n").slice(0, 200) : [],
        },
        ok ? 0 : 1,
      );
    }

    case "ask":
    case "fanout": {
      const clis = (pos.shift() || "").split(",").filter(Boolean);
      if (!clis.length) return fail(`${cmd} <cli${cmd === "fanout" ? ",cli,..." : ""}> -- <prompt>`);
      for (const c of clis) {
        const t = target(c);
        if (!CLIS[t.cli]) return fail(`unknown cli "${t.cli}". Known: ${CLI_IDS.join(", ")}`);
        if (t.model && flags.model) {
          return fail(`model given twice for ${t.cli}: "${t.model}" in "${c}" and --model "${flags.model}". Use one or the other.`);
        }
      }
      if (cmd === "ask" && clis.length > 1) return fail("ask takes one cli; use fanout for several");
      if (clis.length > 1 && clis.length > maxFanout()) return fail(`fanout to ${clis.length} CLIs is over ANY_AGENT_MAX_FANOUT=${maxFanout()}; raise it if you mean it`);
      const o = askOptions(flags, await readPrompt(flags, rest, pos));
      if (!o.prompt.trim()) return fail('empty prompt: pass it after "--", with --prompt-file, or on stdin');
      if (clis.length > 1 && new Set(clis).size !== clis.length) return fail("fanout lists the same cli[:model] twice");
      if (clis.length > 1 && o.cwd && (o.mode === "write" || o.mode === "yolo") && !flags["shared-cwd"]) {
        return fail(
          `fanout --mode ${o.mode} with one --cwd lets ${clis.length} agents edit the same folder at once. ` +
            "Drop --cwd (each agent then gets its own scratch folder), give each agent its own git worktree with separate ask calls, or pass --shared-cwd if you mean it.",
        );
      }
      if (flags.background) {
        validateBackgroundRequest(clis, o);
        return out({ ok: true, ...startJob(SELF, { clis, fanout: cmd === "fanout", ...o }) });
      }
      const results = await Promise.all(clis.map((c) => runTarget(c, o)));
      saveCache();
      if (cmd === "ask") return outputResult(results[0], { text: Boolean(flags.text) });
      const anyOk = results.some((r) => r.ok);
      return outputResult({ ok: anyOk, results }, { text: Boolean(flags.text), clis });
    }

    case "_worker": {
      await waitForWorkerRelease();
      const job = findJob(pos[0]);
      if (!job || job.status === "cancelled") return;
      const { clis, fanout, ...o } = job.request;
      let results;
      try {
        results = await Promise.all(clis.map((c) => runTarget(c, o)));
      } catch (e) {
        results = clis.map((c) => ({ ok: false, cli: target(c).cli, error: String(e?.message || e) }));
      }
      saveCache();
      const cur = findJob(job.id);
      if (!cur || cur.status === "cancelled") return;
      const isFanout = fanout ?? clis.length > 1;
      writeJob({ ...cur, status: "done", finished_at: new Date().toISOString(), result: isFanout ? { ok: results.some((r) => r.ok), results } : results[0] });
      return;
    }

    case "jobs":
      return out({ jobs: listJobs(num(flags, "limit", { integer: true }) ?? 20) });

    case "status":
    case "result": {
      const j = findJob(pos[0]);
      if (!j) return fail(pos[0] ? `no such job "${pos[0]}" (see any-agent jobs)` : `${cmd} <job id>`, pos[0] ? 1 : 2);
      if (cmd === "status") {
        const { result, request, ...meta } = j;
        return out({ ...meta, ok: result?.ok ?? null });
      }
      if (j.status === "running" || j.status === "queued") return out({ id: j.id, status: j.status, note: `not finished; use any-agent wait ${j.id}` }, 1);
      // Failed and cancelled jobs are final too: show what there is instead of "not finished".
      return outputResult(j.result ?? { ok: false, id: j.id, status: j.status }, { text: Boolean(flags.text), clis: j.clis });
    }

    case "wait": {
      const id = pos[0];
      if (!id) return fail("wait <job id> [--timeout sec]");
      const until = Date.now() + (num(flags, "timeout") ?? 600) * 1000;
      for (let pause = 250; ; pause = Math.min(pause * 2, 2000)) {
        const j = findJob(id);
        if (!j) return fail(`no such job "${id}" (see any-agent jobs)`, 1);
        if (j.status !== "running" && j.status !== "queued") {
          return outputResult(j.result ?? { ok: false, id, status: j.status }, { text: Boolean(flags.text), clis: j.clis });
        }
        if (Date.now() > until) return out({ ok: false, id, status: j.status, note: `still running; call any-agent wait ${id} again, or cancel it` }, 1);
        await new Promise((r) => setTimeout(r, pause));
      }
    }

    case "cancel": {
      if (!findJob(pos[0])) return fail(pos[0] ? `no such job "${pos[0]}" (see any-agent jobs)` : "cancel <job id>", pos[0] ? 1 : 2);
      const r = cancelJob(pos[0]);
      return out(r, r.ok ? 0 : 1);
    }

    case "clean": {
      let cutoff;
      try {
        cutoff = parseSince(flags["older-than"] ?? `${jobDays()}d`);
      } catch {
        return fail("--older-than takes 12h, 7d, 2w or an ISO date");
      }
      const dryRun = Boolean(flags["dry-run"]);
      return out({ ok: true, home: HOME, older_than: new Date(cutoff).toISOString(), dry_run: dryRun, removed: clean(cutoff, dryRun) });
    }

    case "usage":
      try {
        if (flags.cli && !CLIS[flags.cli]) return fail(`unknown cli "${flags.cli}". Known: ${CLI_IDS.join(", ")}`);
        const sum = summarize({ since: flags.since, cli: flags.cli });
        // Live remaining quota where the vendor exposes it (e.g. copilot, hermes, agy). --no-quota skips the lookup.
        if (!flags["no-quota"]) sum.remaining = await quotaInfo(flags.cli ? [flags.cli] : undefined);
        sum.today = { spent_usd: spentToday(), daily_cap_usd: dailyCap(), max_fanout: maxFanout() };
        sum.cooling_down = cooldowns();
        return out(sum);
      } catch (e) {
        return fail(e.message);
      }

    case "install-shim": {
      const dir = join(homedir(), ".local", "bin");
      mkdirSync(dir, { recursive: true });
      const p = join(dir, "any-agent");
      const shQuote = (s) => `'${s.replace(/'/g, `'\\''`)}'`;
      writeFileSync(p, `#!/bin/sh\nNODE=${shQuote(process.execPath)}\n[ -x "$NODE" ] || NODE=node\nexec "$NODE" ${shQuote(SELF)} "$@"\n`);
      chmodSync(p, 0o755);
      const onPath = (process.env.PATH || "").split(":").includes(dir);
      return out({ ok: true, path: p, home: HOME, on_path: onPath, ...(onPath ? {} : { note: `${dir} is not on PATH: add it, or call ${p} directly` }) });
    }

    default:
      return fail(`unknown command "${cmd}". Run any-agent help.`);
  }
}

main().catch((e) => {
  if (e instanceof UsageError) return fail(e.message, 2);
  // Stack traces help nobody who mistyped something: show them only on request.
  fail(process.env.ANY_AGENT_DEBUG ? String(e?.stack || e) : String(e?.message || e), 1);
});
