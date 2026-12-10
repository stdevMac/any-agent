// End-to-end tests of the command line against a fake CLI on PATH. No real model is ever called.
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync, spawn } from "node:child_process";
import { mkdtempSync, writeFileSync, chmodSync, readFileSync, existsSync, statSync, mkdirSync, utimesSync, readdirSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const CLI = join(dirname(fileURLToPath(import.meta.url)), "..", "plugins", "any-agent", "scripts", "any-agent.mjs");
const BIN = mkdtempSync(join(tmpdir(), "aa-bin-"));
const PIDFILE = join(BIN, "child.pid");

// A stand-in for `ollama`: answers from the prompt, or hangs with a child process for model "slow".
writeFileSync(
  join(BIN, "ollama"),
  `#!/bin/sh
case "$1" in
  --version)
    echo "ollama version is 9.9.9"
    if [ -n "$FAKE_VERSION_HANG_AFTER" ]; then sleep 30; fi
    exit 0 ;;
  list)
    if [ -n "$FAKE_MODELS_FAIL" ]; then echo "daemon not running" >&2; exit 1; fi
    if [ -n "$FAKE_MODELS_HANG" ]; then sleep 30; fi
    echo "NAME ID SIZE"
    echo "gemma4:latest abc 4GB"
    exit 0 ;;
  run)
    if [ "$2" = "--help" ]; then
      if [ -n "$FAKE_HELP_HANG" ]; then sleep 30; fi
      if [ -n "$FAKE_HELP_OLD" ]; then echo "Flags: --nowordwrap"; exit 0; fi
      echo "Flags: --hidethinking --nowordwrap"; exit 0
    fi
    if [ "$2" = "slow" ]; then sleep 60 & echo $! > "${PIDFILE}"; wait; exit 0; fi
    if [ "$2" = "stubborn" ]; then (trap "" TERM; sleep 60) & echo $! > "${PIDFILE}"; echo started; wait; exit 0; fi
    if [ "$2" = "loud" ]; then (trap "" TERM; sleep 60) & echo $! > "${PIDFILE}"; yes 0123456789012345678901234567890123456789; exit 0; fi
    for last; do :; done
    echo "answer from $2: $last"; exit 0 ;;
esac
exit 3
`,
);
chmodSync(join(BIN, "ollama"), 0o755);

const newHome = () => mkdtempSync(join(tmpdir(), "aa-home-"));
const env = (home, extra = {}) => {
  const e = { ...process.env, ANY_AGENT_HOME: home, PATH: `${BIN}:/usr/bin:/bin`, ...extra };
  // Nothing from the developer's shell may steer a test, and the real (paid) agent CLIs must not be reachable.
  for (const k of Object.keys(e)) if (k.startsWith("ANY_AGENT_") && k !== "ANY_AGENT_HOME" && !(k in extra)) delete e[k];
  return e;
};
const run = (home, args, opts = {}) => spawnSync(process.execPath, [CLI, ...args], { encoding: "utf8", env: env(home, opts.env), input: opts.input });
const json = (r) => JSON.parse(r.stdout);
const alive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

test("option parsing is strict: unknown flags and missing values are usage errors", () => {
  const home = newHome();
  let r = run(home, ["ask", "ollama", "--bogus", "x", "--", "hi"]);
  assert.equal(r.status, 2);
  assert.match(json(r).error, /unknown option --bogus/);
  r = run(home, ["ask", "ollama", "--model", "--", "hi"]);
  assert.equal(r.status, 2);
  assert.match(json(r).error, /--model needs a value/);
  for (const [flag, v] of [["--timeout", "abc"], ["--timeout", "-5"], ["--budget-usd", "lots"], ["--max-turns", "1.5"]]) {
    r = run(home, ["ask", "ollama", "--model", "m", flag, v, "--", "hi"]);
    assert.equal(r.status, 2, `${flag} ${v}`);
    assert.match(json(r).error, new RegExp(`${flag} must be a positive`));
  }
  // Text after "--" is always the prompt, even when it looks like an option.
  r = run(home, ["ask", "ollama", "--model", "m", "--", "--bogus", "is", "fine"]);
  assert.equal(r.status, 0);
  assert.match(json(r).text, /--bogus is fine/);
});

test("version and help", () => {
  const home = newHome();
  const pkg = JSON.parse(readFileSync(join(dirname(CLI), "..", "..", "..", "package.json"), "utf8"));
  for (const a of ["version", "--version"]) assert.equal(run(home, [a]).stdout.trim(), `any-agent ${pkg.version}`);
  const h = run(home, ["ask", "--help"]);
  assert.equal(h.status, 0);
  for (const word of ["--prompt-file", "clean", "--shared-cwd", "ANY_AGENT_PROBE_SEC"]) assert.ok(h.stdout.includes(word), word);
});

test("ask: prompt from stdin, ignored options are reported, state files are private", () => {
  const home = newHome();
  for (const args of [["--prompt-file", "-"], ["--", "-"], []]) {
    const r = run(home, ["ask", "ollama", "--model", "m", ...args], { input: "piped prompt" });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(json(r).text, /answer from m: piped prompt/);
  }
  const r = run(home, ["ask", "ollama:m", "--effort", "high", "--max-turns", "3", "--", "hi"]);
  const j = json(r);
  assert.equal(j.ok, true);
  assert.deepEqual(j.warnings, ["ollama has no flag for --effort, --max-turns: ignored"]);
  assert.equal(json(run(home, ["ask", "ollama:m", "--", "hi"])).warnings, undefined);
  if (process.platform !== "win32") {
    assert.equal(statSync(home).mode & 0o077, 0, "state folder is private");
    assert.equal(statSync(join(home, "ledger.jsonl")).mode & 0o077, 0, "ledger is private");
  }
  const missing = run(home, ["ask", "ollama:m", "--prompt-file", "/nope/none.txt"]);
  assert.equal(missing.status, 2);
  assert.match(json(missing).error, /cannot read --prompt-file/);
});

test("ask --text prints only the answer", () => {
  const r = run(newHome(), ["ask", "ollama:m", "--text", "--", "hello"]);
  assert.equal(r.status, 0);
  assert.equal(r.stdout.trim(), "answer from m: hello");
});

test("--timeout stops the CLI and the processes it started", async () => {
  const home = newHome();
  const t0 = Date.now();
  const r = run(home, ["ask", "ollama:slow", "--timeout", "1", "--", "hi"]);
  assert.equal(r.status, 1);
  assert.ok(Date.now() - t0 < 20000);
  assert.match(json(r).error, /timed? ?out|timeout/i);
  const pid = Number(readFileSync(PIDFILE, "utf8"));
  for (let i = 0; i < 20 && alive(pid); i++) await sleep(100);
  assert.equal(alive(pid), false, "grandchild process was killed too");
});

test("fanout: one section per CLI with --text, duplicate targets and shared write folders refused", () => {
  const home = newHome();
  const r = run(home, ["fanout", "ollama:a,ollama:b", "--text", "--", "hi"]);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /## ollama:a\nanswer from a: hi\n\n## ollama:b\nanswer from b: hi/);
  assert.equal(run(home, ["fanout", "ollama:a,ollama:a", "--", "hi"]).status, 2);
  const shared = run(home, ["fanout", "claude,codex", "--mode", "write", "--cwd", home, "--", "hi"]);
  assert.equal(shared.status, 2);
  assert.match(json(shared).error, /same folder/);
});

test("background jobs: wait returns the result, cancel stops the CLI, dead workers are reported", async () => {
  const home = newHome();
  const started = json(run(home, ["ask", "ollama:m", "--background", "--", "hi"]));
  assert.match(started.next, /any-agent wait /);
  const done = run(home, ["wait", started.id, "--timeout", "30"]);
  assert.equal(done.status, 0, done.stdout);
  assert.match(json(done).text, /answer from m: hi/);
  if (process.platform !== "win32") assert.equal(statSync(join(home, "jobs", `${started.id}.json`)).mode & 0o077, 0);

  const slow = json(run(home, ["ask", "ollama:slow", "--background", "--", "hi"]));
  let pid;
  for (let i = 0; i < 100 && !pid; i++) {
    await sleep(100);
    try {
      pid = Number(readFileSync(PIDFILE, "utf8"));
      if (!alive(pid)) pid = undefined;
    } catch {
      /* not started yet */
    }
  }
  assert.ok(pid, "slow CLI started");
  assert.equal(json(run(home, ["status", slow.id])).status, "running");
  assert.equal(run(home, ["cancel", slow.id]).status, 0);
  for (let i = 0; i < 80 && alive(pid); i++) await sleep(100);
  assert.equal(alive(pid), false, "cancel killed what the CLI started");
  assert.equal(json(run(home, ["status", slow.id])).status, "cancelled");

  // A worker that died without writing a result must not look "running" forever.
  const dead = spawnSync(process.execPath, ["-e", ""]).pid;
  writeFileSync(join(home, "jobs", "ghost-00000000.json"), JSON.stringify({ id: "ghost-00000000", status: "running", created_at: new Date().toISOString(), clis: ["ollama"], worker_pid: dead, request: {} }));
  const ghost = json(run(home, ["status", "ghost-00000000"]));
  assert.equal(ghost.status, "failed");

  for (const [args, code] of [[["status", "../../etc"], 1], [["wait", "nope"], 1], [["cancel"], 2], [["result"], 2]]) {
    const r = run(home, args);
    assert.equal(r.status, code, args.join(" "));
    assert.doesNotMatch(r.stdout, /\n\s+at /, "no stack trace");
  }
});

test("list: installed CLIs with cached versions, the rest by name", () => {
  const home = newHome();
  const j = json(run(home, ["list", "--no-login"]));
  const o = j.clis.find((c) => c.id === "ollama");
  assert.equal(o.version, "9.9.9");
  assert.ok(j.clis.every((c) => c.installed));
  assert.ok(Array.isArray(j.not_installed));
  const cache = JSON.parse(readFileSync(join(home, "cache.json"), "utf8"));
  assert.ok(Object.keys(cache).some((k) => k.startsWith("version:") && cache[k].value === "9.9.9"));
  const d = json(run(home, ["doctor", "ollama"]));
  assert.equal(d.report[0].ok, true);
});

test("clean removes old leftovers and keeps recent ones", () => {
  const home = newHome();
  const old = new Date(Date.now() - 30 * 86400e3);
  for (const [sub, name, aged] of [["scratch", "run-old", true], ["scratch", "run-new", false], ["runs", "old", true]]) {
    const p = join(home, sub, name);
    mkdirSync(p, { recursive: true });
    if (aged) utimesSync(p, old, old);
  }
  mkdirSync(join(home, "jobs"), { recursive: true });
  writeFileSync(join(home, "jobs", "old-11111111.json"), JSON.stringify({ id: "old-11111111", status: "done", created_at: old.toISOString(), finished_at: old.toISOString(), clis: ["ollama"] }));
  writeFileSync(join(home, "jobs", "new-22222222.json"), JSON.stringify({ id: "new-22222222", status: "done", created_at: new Date().toISOString(), finished_at: new Date().toISOString(), clis: ["ollama"] }));
  const dry = json(run(home, ["clean", "--dry-run"]));
  assert.deepEqual(dry.removed, { jobs: 1, scratch_dirs: 1, run_dirs: 1 });
  assert.ok(existsSync(join(home, "scratch", "run-old")), "dry run removes nothing");
  assert.deepEqual(json(run(home, ["clean"])).removed, { jobs: 1, scratch_dirs: 1, run_dirs: 1 });
  assert.deepEqual(readdirSync(join(home, "scratch")), ["run-new"]);
  assert.deepEqual(readdirSync(join(home, "jobs")), ["new-22222222.json"]);
  assert.equal(run(home, ["clean", "--older-than", "soon"]).status, 2);
});

test("a spend cap that cannot be read stops the call instead of being skipped", () => {
  const r = run(newHome(), ["ask", "ollama:m", "--", "hi"], { env: { ANY_AGENT_DAILY_USD: "ten" } });
  assert.equal(r.status, 1);
  assert.match(json(r).error, /ANY_AGENT_DAILY_USD must be a number/);
});

// Runs the CLI without blocking the test process, with stdin left open and silent unless told otherwise.
const runAsync = (home, args, { env: extra, stdin = "pipe" } = {}) => {
  const child = spawn(process.execPath, [CLI, ...args], { env: env(home, extra), stdio: [stdin, "pipe", "pipe"] });
  let stdout = "";
  child.stdout.setEncoding("utf8").on("data", (d) => (stdout += d));
  const done = new Promise((resolve) => child.on("close", (status, signal) => resolve({ status, signal, stdout })));
  return { child, done };
};

test("a silent, open stdin does not hang ask: it is a usage error after a short wait", async () => {
  const home = newHome();
  const t0 = Date.now();
  const { child, done } = runAsync(home, ["ask", "ollama:m"], { env: { ANY_AGENT_STDIN_SEC: "0.5" } });
  const r = await done;
  child.stdin.destroy();
  assert.equal(r.status, 2, r.stdout);
  assert.match(JSON.parse(r.stdout).error, /no prompt/);
  assert.ok(Date.now() - t0 < 20000);
  // A prompt that arrives late but inside the wait is still used.
  const late = runAsync(home, ["ask", "ollama:m"], { env: { ANY_AGENT_STDIN_SEC: "20" } });
  setTimeout(() => late.child.stdin.end("late prompt"), 300);
  assert.match(JSON.parse((await late.done).stdout).text, /answer from m: late prompt/);
});

test("Ctrl-C on a foreground ask stops the CLI and what it started", async () => {
  const home = newHome();
  try {
    writeFileSync(PIDFILE, "");
  } catch {
    /* fine */
  }
  const { child, done } = runAsync(home, ["ask", "ollama:slow", "--", "hi"], { stdin: "ignore" });
  let pid;
  for (let i = 0; i < 100 && !pid; i++) {
    await sleep(100);
    const n = Number(readFileSync(PIDFILE, "utf8"));
    if (n && alive(n)) pid = n;
  }
  assert.ok(pid, "slow CLI started");
  child.kill("SIGINT");
  const r = await done;
  assert.equal(r.status, 130);
  for (let i = 0; i < 50 && alive(pid); i++) await sleep(100);
  assert.equal(alive(pid), false, "nothing the CLI started is left running");
});

test("a job file pointing at a reused pid is not treated as running, and cancel never signals it", () => {
  const home = newHome();
  mkdirSync(join(home, "jobs"), { recursive: true });
  // Our own pid is alive but is certainly not that job's worker.
  const job = { id: "reused-00000000", status: "running", created_at: new Date(Date.now() - 60000).toISOString(), clis: ["ollama"], worker_pid: process.pid, request: {} };
  writeFileSync(join(home, "jobs", `${job.id}.json`), JSON.stringify(job));
  const c = run(home, ["cancel", job.id]);
  assert.equal(c.status, 1);
  assert.match(json(c).error, /failed/);
  assert.equal(json(run(home, ["status", job.id])).status, "failed");
});

test("doctor tells a CLI that did not answer apart from one that lost a flag", () => {
  const home = newHome();
  const slow = run(home, ["doctor", "ollama"], { env: { ANY_AGENT_PROBE_SEC: "0.3", FAKE_HELP_HANG: "1" } });
  assert.equal(slow.status, 0, "no answer is not a failure");
  const s = json(slow);
  assert.equal(s.report[0].ok, null);
  assert.deepEqual(s.unchecked, ["ollama"]);
  assert.deepEqual(s.report[0].missing_flags, []);
  assert.match(s.report[0].unanswered[0], /no answer within/);

  const old = run(home, ["doctor", "ollama"], { env: { FAKE_HELP_OLD: "1" } });
  assert.equal(old.status, 1);
  assert.deepEqual(json(old).broken, ["ollama"]);
  assert.deepEqual(json(old).report[0].missing_flags, ["run --help: --hidethinking"]);
  // ask refuses for both, with different words, and never starts the model.
  const a = json(run(home, ["ask", "ollama:m", "--", "hi"], { env: { FAKE_HELP_OLD: "1" } }));
  assert.match(a.error, /lacks flags/);
  const b = json(run(home, ["ask", "ollama:m", "--", "hi"], { env: { ANY_AGENT_PROBE_SEC: "0.3", FAKE_HELP_HANG: "1" } }));
  assert.match(b.error, /could not check/);
});

test("list: a CLI too slow to print its version falls back to its package.json, then to the last known version", () => {
  const home = newHome();
  const bin = mkdtempSync(join(tmpdir(), "aa-npm-"));
  const pkg = join(bin, "lib", "node_modules", "fake-kilo");
  mkdirSync(join(pkg, "bin"), { recursive: true });
  mkdirSync(join(bin, "bin"));
  writeFileSync(join(pkg, "package.json"), JSON.stringify({ name: "fake-kilo", version: "4.5.6", bin: { kilo: "bin/kilo" } }));
  writeFileSync(join(pkg, "bin", "kilo"), '#!/bin/sh\nif [ -n "$FAKE_SLOW" ]; then sleep 30; fi\necho "kilo 4.5.5"\n');
  chmodSync(join(pkg, "bin", "kilo"), 0o755);
  symlinkSync(join(pkg, "bin", "kilo"), join(bin, "bin", "kilo"));
  const withKilo = (extra) => ({ PATH: `${join(bin, "bin")}:${BIN}:/usr/bin:/bin`, ...extra });
  const kilo = (r) => json(r).clis.find((c) => c.id === "kilo");

  let k = kilo(run(home, ["list", "--no-login"], { env: withKilo({ ANY_AGENT_PROBE_SEC: "0.3", FAKE_SLOW: "1" }) }));
  assert.equal(k.version, "4.5.6");
  assert.match(k.version_note, /package\.json/);
  // Once a real answer was cached, a later slow start shows that one instead (with --refresh forcing a new probe).
  k = kilo(run(home, ["list", "--no-login"], { env: withKilo({}) }));
  assert.equal(k.version, "4.5.5");
  assert.equal(k.version_note, undefined);
  k = kilo(run(home, ["list", "--no-login", "--refresh"], { env: withKilo({ ANY_AGENT_PROBE_SEC: "0.3", FAKE_SLOW: "1" }) }));
  assert.equal(k.version, "4.5.5");
  assert.match(k.version_note, /last known/);
});

const startSlow = async (home, model, extraEnv = {}) => {
  writeFileSync(PIDFILE, "");
  const child = spawn(process.execPath, [CLI, "ask", "ollama", "--model", model, "--", "hi"], { env: env(home, extraEnv), stdio: ["ignore", "pipe", "pipe"] });
  let out = "";
  child.stdout.on("data", (d) => (out += d));
  const done = new Promise((res) => child.on("close", (status, signal) => res({ status, signal, stdout: out })));
  let pid = 0;
  for (let i = 0; i < 100 && !pid; i++) {
    await sleep(100);
    const n = Number(readFileSync(PIDFILE, "utf8").trim());
    if (n && alive(n)) pid = n;
  }
  assert.ok(pid, "the fake CLI started");
  return { child, done, pid };
};
const gone = async (pid, ms = 8000) => {
  for (let i = 0; i < ms / 100 && alive(pid); i++) await sleep(100);
  return !alive(pid);
};

test("kill -9 on any-agent itself still stops the CLI it was running", async () => {
  const { child, done, pid } = await startSlow(newHome(), "slow");
  child.kill("SIGKILL");
  assert.equal((await done).signal, "SIGKILL");
  assert.ok(await gone(pid), "the CLI's process did not outlive any-agent");
});

test("the output cap stops a CLI that floods, including a process that ignores the first signal", async () => {
  const { done, pid } = await startSlow(newHome(), "loud");
  const r = await done;
  assert.equal(r.status, 1);
  assert.match(JSON.parse(r.stdout).error, /output cap/);
  assert.ok(await gone(pid), "the stubborn process was killed");
});

test("the prompt comes from one place, and options are spelled out", () => {
  const home = newHome();
  const file = join(home, "p.txt");
  writeFileSync(file, "from file");
  const bad = [
    [["ask", "ollama", "-m", "m", "--", "hi"], /unknown option -m/],
    [["ask", "ollama", "--model", "m", "stray", "--", "hi"], /unexpected "stray"/],
    [["ask", "ollama", "--model", "m", "--prompt-file", file, "--", "hi"], /given twice/],
    [["ask", "ollama", "--model", "m", "--mode", "read", "--cwd", "rel/dir", "--", "hi"], /--cwd must be an absolute path/],
    [["ask", "ollama", "--model", "m", "--timeout", "99999999999", "--", "hi"], /--timeout is at most/],
  ];
  for (const [args, re] of bad) {
    const r = run(home, args);
    assert.equal(r.status, 2, args.join(" "));
    assert.match(json(r).error, re);
  }
  // A prompt that starts with "-" is fine after "--"; "-" alone still means stdin for --prompt-file.
  assert.match(json(run(home, ["ask", "ollama", "--model", "m", "--", "-m", "is", "a", "flag"])).text, /-m is a flag/);
  assert.match(json(run(home, ["ask", "ollama", "--model", "m", "--prompt-file", file])).text, /from file/);
});

test("the fanout cap must be a real number and never blocks a single ask", () => {
  const home = newHome();
  let r = run(home, ["ask", "ollama", "--model", "m", "--", "hi"], { env: { ANY_AGENT_MAX_FANOUT: "1" } });
  assert.equal(r.status, 0);
  r = run(home, ["fanout", "ollama:a,ollama:b", "--", "hi"], { env: { ANY_AGENT_MAX_FANOUT: "1" } });
  assert.notEqual(r.status, 0);
  assert.match(json(r).error, /ANY_AGENT_MAX_FANOUT/);
  r = run(home, ["fanout", "ollama:a,ollama:b", "--", "hi"], { env: { ANY_AGENT_MAX_FANOUT: "0" } });
  assert.notEqual(r.status, 0);
  assert.match(json(r).error, /whole number of at least 1/);
});

test("result shows failed and cancelled jobs instead of calling them unfinished; queued jobs can be cancelled", () => {
  const home = newHome();
  mkdirSync(join(home, "jobs"), { recursive: true });
  const mk = (id, extra) => writeFileSync(join(home, "jobs", `${id}.json`), JSON.stringify({ id, created_at: new Date().toISOString(), clis: ["ollama"], request: { clis: [{ cli: "ollama", model: "m" }], prompt: "hi" }, ...extra }));
  mk("failed-00000001", { status: "failed", result: { ok: false, error: "worker exited" } });
  mk("cancel-00000002", { status: "cancelled" });
  mk("queued-00000003", { status: "queued" });
  let r = run(home, ["result", "failed-00000001"]);
  assert.equal(r.status, 1);
  assert.equal(json(r).error, "worker exited");
  r = run(home, ["result", "cancel-00000002"]);
  assert.equal(r.status, 1);
  assert.equal(json(r).status, "cancelled");
  r = run(home, ["cancel", "queued-00000003"]);
  assert.equal(r.status, 0, r.stdout);
  assert.equal(json(run(home, ["status", "queued-00000003"])).status, "cancelled");
  // A worker that starts after the cancel does nothing.
  r = run(home, ["_worker", "queued-00000003"]);
  assert.equal(json(run(home, ["status", "queued-00000003"])).status, "cancelled");
  assert.equal(existsSync(join(home, "ledger.jsonl")), false);
});

test("the state folder is private, also when an older version left it open", () => {
  const mode = (p) => statSync(p).mode & 0o777;
  const fresh = join(newHome(), "state");
  run(fresh, ["ask", "ollama", "--model", "m", "--", "hi"]);
  for (const d of ["", "scratch", "active"]) assert.equal(mode(join(fresh, d)), 0o700, d || "home");
  const old = newHome();
  chmodSync(old, 0o755);
  mkdirSync(join(old, "jobs"), { mode: 0o755 });
  chmodSync(join(old, "jobs"), 0o755);
  writeFileSync(join(old, "ledger.jsonl"), "");
  writeFileSync(join(old, "jobs", "x.json"), "{}");
  chmodSync(join(old, "ledger.jsonl"), 0o644);
  chmodSync(join(old, "jobs", "x.json"), 0o644);
  run(old, ["usage"]);
  assert.equal(mode(old), 0o700);
  assert.equal(mode(join(old, "jobs")), 0o700);
  assert.equal(mode(join(old, "ledger.jsonl")), 0o600);
  assert.equal(mode(join(old, "jobs", "x.json")), 0o600);
});

test("clean leaves folders alone while a run in another terminal is using them, and a dry run changes nothing", async () => {
  const home = newHome();
  const { child, done, pid } = await startSlow(home, "slow");
  const before = readdirSync(join(home, "scratch"));
  assert.equal(before.length, 1);
  run(home, ["clean", "--older-than", "0d"]);
  assert.deepEqual(readdirSync(join(home, "scratch")), before, "the running call's folder is still there");
  child.kill("SIGINT");
  await done;
  await gone(pid);
  // A dead job is reported by a dry run but its file is not rewritten.
  mkdirSync(join(home, "jobs"), { recursive: true });
  const f = join(home, "jobs", "dead-00000004.json");
  const text = JSON.stringify({ id: "dead-00000004", status: "running", created_at: new Date(Date.now() - 60000).toISOString(), clis: ["ollama"], worker_pid: 999999, request: {} });
  writeFileSync(f, text);
  run(home, ["clean", "--older-than", "0d", "--dry-run"]);
  assert.equal(readFileSync(f, "utf8"), text);
});

test("the ledger and the cooldown file keep a label for a failure, never the CLI's own words", () => {
  const home = newHome();
  writeFileSync(join(BIN, "llm"), '#!/bin/sh\ncase "$*" in *--version*) echo "llm 1.0"; exit 0;; *--help*) echo "--no-stream --no-log --model --attachment"; exit 0;; esac\necho "SECRET-ANSWER quota exceeded, resets in 5m" >&2\nexit 1\n');
  chmodSync(join(BIN, "llm"), 0o755);
  const r = run(home, ["ask", "llm", "--model", "m", "--", "hi"]);
  assert.equal(r.status, 1, r.stdout);
  const line = JSON.parse(readFileSync(join(home, "ledger.jsonl"), "utf8").trim().split("\n").pop());
  assert.equal(line.error, "failed");
  assert.equal(line.exit_code, 1);
  const cool = readFileSync(join(home, "cooldown.json"), "utf8");
  assert.match(cool, /quota exceeded/);
  assert.doesNotMatch(cool + JSON.stringify(line), /SECRET-ANSWER/);
});

test("route, models, jobs, and install-shim commands work end-to-end", () => {
  const home = newHome();
  const rt = run(home, ["route", "fix this bug."]);
  assert.equal(rt.status, 0);
  assert.equal(json(rt).category, "hard-bugfix");

  // models: success, failure, timeout
  const mOk = run(home, ["models", "ollama"]);
  assert.equal(mOk.status, 0);
  assert.equal(json(mOk).ok, true);
  assert.ok(json(mOk).output.some((l) => l.includes("gemma4")));

  const mFail = run(home, ["models", "ollama"], { env: { FAKE_MODELS_FAIL: "1" } });
  assert.equal(mFail.status, 1);
  assert.equal(json(mFail).ok, false);
  assert.match(json(mFail).error, /exited 1/);

  const mSlow = run(home, ["models", "ollama"], { env: { ANY_AGENT_PROBE_SEC: "0.3", FAKE_MODELS_HANG: "1" } });
  assert.equal(mSlow.status, 1);
  assert.equal(json(mSlow).timed_out, true);

  // jobs listing
  const bg = json(run(home, ["ask", "ollama:m", "--background", "--", "hi"]));
  const w = run(home, ["wait", bg.id, "--timeout", "30"]);
  assert.equal(w.status, 0);
  const jl = json(run(home, ["jobs", "--limit", "5"]));
  assert.ok(jl.jobs.some((j) => j.id === bg.id && j.status === "done"));

  // install-shim into an isolated fake HOME
  const fakeUserHome = mkdtempSync(join(tmpdir(), "aa-userhome-"));
  const sh = run(home, ["install-shim"], { env: { HOME: fakeUserHome } });
  assert.equal(sh.status, 0, sh.stdout + sh.stderr);
  const shimPath = json(sh).path;
  assert.equal(shimPath, join(fakeUserHome, ".local", "bin", "any-agent"));
  const shimText = readFileSync(shimPath, "utf8");
  assert.ok(shimText.includes(process.execPath));
  assert.ok(shimText.includes("[ -x \"$NODE\" ] || NODE=node"));
  const viaShim = spawnSync(shimPath, ["version"], { encoding: "utf8", env: { PATH: "/usr/bin:/bin" } });
  assert.equal(viaShim.status, 0, viaShim.stderr);
  assert.match(viaShim.stdout, /^any-agent /);
});

test("list keeps a version printed before --version hangs on an update check", () => {
  const home = newHome();
  const r = run(home, ["list", "--no-login"], { env: { ANY_AGENT_PROBE_SEC: "2", FAKE_VERSION_HANG_AFTER: "1" } });
  assert.equal(r.status, 0);
  const o = json(r).clis.find((c) => c.id === "ollama");
  assert.equal(o.version, "9.9.9");
  assert.equal(o.version_note, undefined);
});

test("background fanout with 1 CLI keeps fanout shape, wait/result support --text, and fast workers never race", () => {
  const home = newHome();
  const f1 = json(run(home, ["fanout", "ollama:m", "--background", "--", "ping"]));
  const w1 = run(home, ["wait", f1.id, "--timeout", "30"]);
  assert.equal(w1.status, 0, w1.stdout);
  const res = json(w1);
  assert.equal(res.ok, true);
  assert.ok(Array.isArray(res.results) && res.results.length === 1);
  assert.match(res.results[0].text, /answer from m: ping/);

  const resText = run(home, ["result", f1.id, "--text"]);
  assert.equal(resText.status, 0);
  assert.match(resText.stdout, /## ollama:m\nanswer from m: ping/);

  const a1 = json(run(home, ["ask", "ollama:m", "--background", "--", "hello"]));
  const wText = run(home, ["wait", a1.id, "--timeout", "30", "--text"]);
  assert.equal(wText.status, 0);
  assert.equal(wText.stdout.trim(), "answer from m: hello");
});

test("UX validation: repeated --image accumulates, cli:model + --model conflict rejected, --json removed, ask --background fails fast", () => {
  const home = newHome();
  const imgDir = mkdtempSync(join(tmpdir(), "aa-img-"));
  const imgA = join(imgDir, "a.png");
  const imgB = join(imgDir, "b.png");
  writeFileSync(imgA, "a");
  writeFileSync(imgB, "b");

  // Conflicting cli:model + --model and empty model after colon
  let r = run(home, ["ask", "ollama:m1", "--model", "m2", "--", "hi"]);
  assert.equal(r.status, 2);
  assert.match(json(r).error, /model given twice/);
  r = run(home, ["ask", "ollama:", "--", "hi"]);
  assert.equal(r.status, 2);
  assert.match(json(r).error, /missing model/);

  // Unused --json flag is rejected
  r = run(home, ["list", "--json"]);
  assert.equal(r.status, 2);
  assert.match(json(r).error, /unknown option --json/);

  // Repeated --image passes both images to the CLI (verified via isolated fake kilo)
  const kiloBin = mkdtempSync(join(tmpdir(), "aa-kilo-"));
  writeFileSync(
    join(kiloBin, "kilo"),
    `#!/bin/sh
printf '{"type":"text","part":{"text":"%s"}}\n' "$*"
`,
  );
  chmodSync(join(kiloBin, "kilo"), 0o755);
  r = run(home, ["ask", "kilo", "--mode", "yolo", "--cwd", imgDir, "--image", imgA, "--image", imgB, "--", "see"], {
    env: { PATH: `${kiloBin}:${BIN}:/usr/bin:/bin` },
  });
  assert.equal(r.status, 0, r.stdout);
  assert.ok(json(r).text.includes(`--file=${imgA}`) && json(r).text.includes(`--file=${imgB}`));

  // ask --background fails fast without creating a job file
  for (const args of [
    ["ask", "opencode", "--mode", "chat", "--background", "--", "hi"],
    ["ask", "ollama", "--background", "--", "hi"],
    ["ask", "ollama:m", "--cwd", "/nope/missing-dir", "--background", "--", "hi"],
    ["ask", "ollama:m", "--cwd", imgA, "--background", "--", "hi"],
    ["ask", "kilo", "--mode", "yolo", "--cwd", imgDir, "--image", imgDir, "--background", "--", "hi"],
  ]) {
    const b = run(home, args);
    assert.equal(b.status, 2, args.join(" "));
  }
  assert.equal(existsSync(join(home, "jobs")) ? readdirSync(join(home, "jobs")).length : 0, 0);
});

test("Ctrl-C cleans up the scratch directory it created", async () => {
  const home = newHome();
  const { child, done, pid } = await startSlow(home, "slow");
  assert.equal(readdirSync(join(home, "scratch")).length, 1);
  child.kill("SIGINT");
  const r = await done;
  assert.equal(r.status, 130);
  assert.ok(await gone(pid));
  assert.equal(readdirSync(join(home, "scratch")).length, 0, "scratch dir removed on SIGINT");
});
