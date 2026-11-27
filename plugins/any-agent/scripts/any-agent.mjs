#!/usr/bin/env node
// any-agent: call any agent CLI from any agent.
// Output is JSON on stdout (pass --text for the answer only). Exit 0 on success, 1 on failure, 2 on bad usage.

import { readFileSync, existsSync, writeFileSync, mkdirSync, chmodSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
import { fileURLToPath } from "node:url";
import { CLIS, CLI_IDS, MODES } from "./lib/registry.mjs";
import { ask, cliInfo, which, probe, missingFlags, detectHost, quotaInfo, HOME } from "./lib/run.mjs";
import { record, summarize } from "./lib/ledger.mjs";
import { startJob, readJob, writeJob, listJobs, cancelJob } from "./lib/jobs.mjs";
import { route, SKILL_DIR } from "./lib/route.mjs";
import { preflight, noteFailure, cooldowns, spentToday, dailyCap, maxFanout } from "./lib/guard.mjs";

const SELF = fileURLToPath(import.meta.url);

const HELP = `any-agent — call any agent CLI from any agent

  any-agent list [--no-login]                 installed CLIs, versions, login, supported modes
  any-agent doctor [cli]                      check each CLI's --help still has the flags we use
  any-agent route "<task>" [--task <cat>]     best agent for a task (evidence in data/routing.json)
  any-agent card <cli|task>                   print the card for a CLI or a task (lazy docs)
  any-agent models <cli>                      the CLI's own model list, where it has one
  any-agent ask <cli> [opts] -- <prompt>      one headless turn; prompt also via --prompt-file or "-" (stdin)
  any-agent fanout <cli[:model],..> [opts] -- <p>  same prompt to several CLIs in parallel
  any-agent usage [--since 7d] [--cli x] [--no-quota]  runs, tokens, cost recorded by any-agent + remaining quota where exposed
  any-agent jobs | status <id> | result <id> | wait <id> [--timeout s] | cancel <id>
  any-agent install-shim                      put an 'any-agent' launcher in ~/.local/bin

ask/fanout options:
  --mode chat|read|write|yolo   default chat (no tools). read/yolo need --cwd; write without --cwd
                                works in a scratch folder and returns {scratch_dir, files}
  --cwd <abs path>              folder the CLI works in (default: private empty scratch folder)
  --model <id>  --effort <lvl>  --budget-usd <n>  --max-turns <n>  --timeout <sec>
  --background                  return a job id right away
  --text                        print only the answer text
  --allow-self                  allow calling the CLI you are running inside
  --resume <session_id>         continue an earlier session (id from a previous answer's session_id)
  --image <abs path>[,<path>]   attach images (codex; kilo/opencode attach as files)
  --ignore-cooldown             run even if the CLI hit its quota recently

env: ANY_AGENT_DAILY_USD (refuse once reported spend today reaches it), ANY_AGENT_MAX_FANOUT (default 4),
     ANY_AGENT_MAX_DEPTH (default 2)
`;

function parseArgs(argv) {
  const flags = {};
  const pos = [];
  let rest = null;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--") {
      rest = argv.slice(i + 1).join(" ");
      break;
    }
    if (a.startsWith("--")) {
      const [k, v] = a.slice(2).split(/=(.*)/s);
      const bool = ["background", "text", "allow-self", "no-login", "no-quota", "json", "ignore-cooldown"].includes(k);
      if (v !== undefined) flags[k] = v;
      else if (bool) flags[k] = true;
      else flags[k] = argv[++i];
    } else pos.push(a);
  }
  return { flags, pos, rest };
}

const out = (obj, code = 0) => {
  process.stdout.write(JSON.stringify(obj, null, 2) + "\n");
  process.exitCode = code;
};
const fail = (msg, code = 2) => out({ ok: false, error: msg }, code);

function readPrompt(flags, rest, pos) {
  if (flags["prompt-file"]) return readFileSync(flags["prompt-file"], "utf8");
  if (rest !== null && rest.trim() === "-") return readFileSync(0, "utf8");
  if (rest !== null) return rest;
  if (pos.length) return pos.join(" ");
  if (!process.stdin.isTTY) return readFileSync(0, "utf8");
  return "";
}

function askOptions(flags, prompt) {
  const mode = flags.mode ?? "chat";
  if (!MODES.includes(mode)) throw new Error(`--mode must be one of ${MODES.join(", ")}`);
  // write without --cwd works in a fresh scratch folder and returns the files it made.
  if ((mode === "read" || mode === "yolo") && !flags.cwd) throw new Error(`--mode ${mode} needs --cwd <absolute path> (the folder the agent may work in)`);
  return {
    prompt,
    mode,
    cwd: flags.cwd,
    model: flags.model,
    effort: flags.effort,
    budgetUsd: flags["budget-usd"],
    maxTurns: flags["max-turns"],
    timeoutSec: flags.timeout ? Number(flags.timeout) : undefined,
    allowSelf: Boolean(flags["allow-self"]),
    ignoreCooldown: Boolean(flags["ignore-cooldown"]),
    resume: flags.resume,
    images: flags.image ? String(flags.image).split(",").filter(Boolean) : undefined,
  };
}

/** "cli" or "cli:model" (model may itself hold colons, e.g. ollama:gemma3:270m). */
function target(spec) {
  const i = spec.indexOf(":");
  return i < 0 ? { cli: spec } : { cli: spec.slice(0, i), model: spec.slice(i + 1) };
}
const runTarget = (spec, o) => {
  const t = target(spec);
  return runAndRecord(t.cli, t.model ? { ...o, model: t.model } : o);
};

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
  const { flags, pos, rest } = parseArgs(argv);

  switch (cmd) {
    case undefined:
    case "help":
    case "--help":
    case "-h":
      process.stdout.write(HELP);
      return;

    case "list": {
      const infos = await Promise.all(CLI_IDS.map((id) => cliInfo(id, { login: !flags["no-login"] })));
      const cool = cooldowns();
      for (const i of infos) if (cool[i.id]) i.cooling_down_until = cool[i.id].until;
      return out({ host: detectHost(), depth: Number(process.env.ANY_AGENT_DEPTH || 0), clis: infos });
    }

    case "doctor": {
      const ids = pos.length ? pos : CLI_IDS;
      const report = [];
      for (const id of ids) {
        const spec = CLIS[id];
        if (!spec) return fail(`unknown cli ${id}`);
        const bin = which(id);
        if (!bin) {
          report.push({ id, installed: false });
          continue;
        }
        const missing = missingFlags(spec, bin);
        const unverified = Object.entries(spec.modes).filter(([, f]) => f === null).map(([m]) => m);
        report.push({ id, installed: true, source: spec.source ?? "help", ok: missing.length === 0, missing_flags: missing, unverified_modes: unverified });
      }
      return out({ ok: report.every((r) => r.ok !== false), report }, report.every((r) => r.ok !== false) ? 0 : 1);
    }

    case "route": {
      const task = rest ?? pos.join(" ");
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
      if (!spec) return fail("models <cli>");
      const bin = which(id);
      if (!bin) return fail(`${id} not installed`, 1);
      if (!spec.models) return out({ cli: id, models: null, note: `${id} has no model-listing command; see 'any-agent card ${id}'` });
      const r = probe(bin, spec.models);
      return out({ cli: id, exit_code: r.code, output: (r.stdout || r.stderr).trim().split("\n").slice(0, 200) });
    }

    case "ask":
    case "fanout": {
      const clis = (pos.shift() || "").split(",").filter(Boolean);
      if (!clis.length) return fail(`${cmd} <cli${cmd === "fanout" ? ",cli,..." : ""}> -- <prompt>`);
      for (const c of clis) if (!CLIS[target(c).cli]) return fail(`unknown cli "${target(c).cli}". Known: ${CLI_IDS.join(", ")}`);
      if (cmd === "ask" && clis.length > 1) return fail("ask takes one cli; use fanout for several");
      if (clis.length > maxFanout()) return fail(`fanout to ${clis.length} CLIs is over ANY_AGENT_MAX_FANOUT=${maxFanout()}; raise it if you mean it`);
      let o;
      try {
        o = askOptions(flags, readPrompt(flags, rest, pos));
      } catch (e) {
        return fail(e.message);
      }
      if (!o.prompt.trim()) return fail("empty prompt");
      if (flags.background) return out({ ok: true, ...startJob(SELF, { clis, ...o }) });
      const results = await Promise.all(clis.map((c) => runTarget(c, o)));
      if (cmd === "ask") {
        const r = results[0];
        if (flags.text) {
          process.stdout.write((r.ok ? r.text : `ERROR: ${r.error}`) + "\n");
          process.exitCode = r.ok ? 0 : 1;
          return;
        }
        return out(r, r.ok ? 0 : 1);
      }
      return out({ ok: results.some((r) => r.ok), results }, results.some((r) => r.ok) ? 0 : 1);
    }

    case "_worker": {
      const job = readJob(pos[0]);
      if (!job) return;
      const { clis, ...o } = job.request;
      const results = await Promise.all(clis.map((c) => runTarget(c, o)));
      const cur = readJob(job.id);
      if (cur?.status === "cancelled") return;
      writeJob({ ...cur, status: "done", finished_at: new Date().toISOString(), result: clis.length === 1 ? results[0] : { ok: results.some((r) => r.ok), results } });
      return;
    }

    case "jobs":
      return out({ jobs: listJobs(Number(flags.limit || 20)) });

    case "status":
    case "result": {
      const j = pos[0] && readJob(pos[0]);
      if (!j) return fail("no such job", 1);
      if (cmd === "status") {
        const { result, request, ...meta } = j;
        return out({ ...meta, ok: result?.ok ?? null });
      }
      if (j.status !== "done") return out({ id: j.id, status: j.status, note: "not finished; use wait" }, 1);
      return out(j.result, j.result.ok ? 0 : 1);
    }

    case "wait": {
      const id = pos[0];
      const until = Date.now() + Number(flags.timeout || 600) * 1000;
      for (;;) {
        const j = id && readJob(id);
        if (!j) return fail("no such job", 1);
        if (j.status !== "running" && j.status !== "queued") return out(j.result ?? { id, status: j.status }, j.result?.ok ? 0 : 1);
        if (Date.now() > until) return out({ id, status: j.status, note: "still running" }, 1);
        await new Promise((r) => setTimeout(r, 2000));
      }
    }

    case "cancel":
      return out(cancelJob(pos[0] || ""));

    case "usage":
      try {
        const sum = summarize({ since: flags.since, cli: flags.cli });
        // Live remaining quota where the vendor exposes it (today: copilot). --no-quota skips the lookup.
        if (!flags["no-quota"]) sum.remaining = quotaInfo(flags.cli ? [flags.cli] : undefined);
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
      writeFileSync(p, `#!/bin/sh\nexec node "${SELF}" "$@"\n`);
      chmodSync(p, 0o755);
      return out({ ok: true, path: p, home: HOME });
    }

    default:
      return fail(`unknown command "${cmd}". Run any-agent help.`);
  }
}

main().catch((e) => fail(String(e?.stack || e), 1));
