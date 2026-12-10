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
const { ask, detectHost, which, quotaInfo, stderrSummary, saveCache, cliInfo } = await import("../plugins/any-agent/scripts/lib/run.mjs");
const { record, summarize, parseSince, errorKind } = await import("../plugins/any-agent/scripts/lib/ledger.mjs");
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
  assert.equal(errorKind("claude stopped: aborted"), "aborted");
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

test("ANY_AGENT_MAX_DEPTH and ANY_AGENT_DEPTH fail closed on invalid values", async () => {
  for (const bad of ["abc", "-1", "1.5", "   "]) {
    process.env.ANY_AGENT_MAX_DEPTH = bad;
    const r = await ask("claude", { prompt: "hi", mode: "chat", allowSelf: true });
    delete process.env.ANY_AGENT_MAX_DEPTH;
    assert.equal(r.ok, false, bad);
    assert.match(r.error, /ANY_AGENT_MAX_DEPTH/);
  }
  process.env.ANY_AGENT_MAX_DEPTH = "0";
  const r0 = await ask("claude", { prompt: "hi", mode: "chat", allowSelf: true });
  delete process.env.ANY_AGENT_MAX_DEPTH;
  assert.equal(r0.ok, false);
  assert.match(r0.error, /reached ANY_AGENT_MAX_DEPTH=0/);

  for (const bad of ["nope", "   "]) {
    process.env.ANY_AGENT_DEPTH = bad;
    const rd = await ask("claude", { prompt: "hi", mode: "chat", allowSelf: true });
    delete process.env.ANY_AGENT_DEPTH;
    assert.equal(rd.ok, false, bad);
    assert.match(rd.error, /ANY_AGENT_DEPTH/);
  }
});

test("which skips non-executable files and finds real executables later in PATH", () => {
  if (process.platform === "win32") return;
  const d1 = mkdtempSync(join(tmpdir(), "aa-noexec-"));
  const d2 = mkdtempSync(join(tmpdir(), "aa-exec-"));
  writeFileSync(join(d1, "fakebin"), "not executable");
  chmodSync(join(d1, "fakebin"), 0o644);
  writeFileSync(join(d2, "fakebin"), "#!/bin/sh\nexit 0\n");
  chmodSync(join(d2, "fakebin"), 0o755);
  const prev = process.env.PATH;
  process.env.PATH = `${d1}:${d2}:/usr/bin:/bin`;
  try {
    assert.equal(which("fakebin"), join(d2, "fakebin"));
  } finally {
    process.env.PATH = prev;
  }
});

test("cwd must be a directory and image must be a regular file", async () => {
  const dir = mkdtempSync(join(tmpdir(), "aa-fd-"));
  const file = join(dir, "not-a-dir.txt");
  writeFileSync(file, "hello");
  const r1 = await ask("claude", { prompt: "hi", mode: "read", cwd: file, allowSelf: true });
  assert.equal(r1.ok, false);
  assert.match(r1.error, /cwd must be a directory/);
  const r2 = await ask("codex", { prompt: "hi", mode: "chat", images: [dir], allowSelf: true });
  assert.equal(r2.ok, false);
  assert.match(r2.error, /image must be a regular file/);
});

test("non-zero exit with non-empty stdout fails and stderrSummary skips trailing hints", async () => {
  assert.equal(
    stderrSummary("Error: 429 rate limit exceeded\n• If the problem persists, contact support\n• See https://example.com\n"),
    "Error: 429 rate limit exceeded",
  );
  const dir = mkdtempSync(join(tmpdir(), "aa-nz-"));
  writeFileSync(
    join(dir, "llm"),
    `#!/bin/sh
case "$*" in *--help*) echo "--no-stream --no-log --model --attachment"; exit 0;; esac
echo "Error: model foo not found"
echo "Fatal: bad model" >&2
echo "• If the problem persists, open an issue" >&2
exit 1
`,
  );
  chmodSync(join(dir, "llm"), 0o755);
  const prev = process.env.PATH;
  process.env.PATH = `${dir}:/usr/bin:/bin`;
  try {
    const r = await ask("llm", { prompt: "hi", mode: "chat", allowSelf: true });
    assert.equal(r.ok, false);
    assert.equal(r.exit_code, 1);
    assert.match(r.error, /exited 1/);
    assert.match(r.error, /Fatal: bad model/);
    assert.doesNotMatch(r.error, /If the problem persists/);
  } finally {
    process.env.PATH = prev;
  }
});

test("ask supports write scratch files, vibe outDir export.json, stderr JSON errors, and AbortSignal process-group kill", async () => {
  const { existsSync, readFileSync } = await import("node:fs");
  const dir = mkdtempSync(join(tmpdir(), "aa-feat-"));
  const pidFile = join(dir, "grandchild.pid");
  // vibe fake: writes export.json into --output-dir and creates a file in scratch cwd when mode=write
  writeFileSync(
    join(dir, "vibe"),
    `#!/bin/sh
out=""
for a in "$@"; do
  case "$a" in
    --output-dir=*) out="\${a#--output-dir=}" ;;
  esac
done
if [ -n "$out" ]; then
  printf '{"session_id":"s-vibe","cost_usd":0.04,"usage":{"input_tokens":11,"output_tokens":5}}\n' > "$out/export.json"
fi
echo "artifact content" > generated.txt
printf '[{"id":"1","type":"message","role":"assistant","generationStatus":"completed","content":[{"type":"text","text":"wrote it"}]}]\n'
`,
  );
  chmodSync(join(dir, "vibe"), 0o755);

  // gemini fake: prints JSON error on stderr with empty stdout
  writeFileSync(
    join(dir, "gemini"),
    `#!/bin/sh
printf '{"error":{"message":"invalid api key"}}\n' >&2
exit 1
`,
  );
  chmodSync(join(dir, "gemini"), 0o755);

  // claude fake: spawns grandchild sleep for AbortSignal test
  writeFileSync(
    join(dir, "claude"),
    `#!/bin/sh
sleep 60 &
echo $! > "${pidFile}"
wait
`,
  );
  chmodSync(join(dir, "claude"), 0o755);

  const prev = process.env.PATH;
  process.env.PATH = `${dir}:/usr/bin:/bin`;
  try {
    const v = await ask("vibe", { prompt: "make a file", mode: "write", allowSelf: true });
    assert.equal(v.ok, true, v.error);
    assert.equal(v.text, "wrote it");
    assert.equal(v.cost_usd, 0.04);
    assert.equal(v.usage.input_tokens, 11);
    assert.ok(v.scratch_dir && existsSync(v.scratch_dir));
    assert.equal(v.files.length, 1);
    assert.ok(v.files[0].path.endsWith("generated.txt"));

    const g = await ask("gemini", { prompt: "hi", mode: "chat", allowSelf: true });
    assert.equal(g.ok, false);
    assert.match(g.error, /invalid api key/);

    const ac = new AbortController();
    const p = ask("claude", { prompt: "hi", mode: "chat", allowSelf: true }, { signal: ac.signal });
    let gpid = 0;
    for (let i = 0; i < 60 && !gpid; i++) {
      await new Promise((r) => setTimeout(r, 50));
      try {
        const n = Number(readFileSync(pidFile, "utf8").trim());
        if (n) gpid = n;
      } catch {
        /* wait */
      }
    }
    assert.ok(gpid > 0, "grandchild started");
    ac.abort();
    const res = await p;
    assert.equal(res.ok, false);
    assert.match(res.error, /aborted/);
    const alive = (pid) => {
      try {
        process.kill(pid, 0);
        return true;
      } catch {
        return false;
      }
    };
    for (let i = 0; i < 40 && alive(gpid); i++) await new Promise((r) => setTimeout(r, 50));
    assert.equal(alive(gpid), false, "AbortSignal killed grandchild process group");
  } finally {
    process.env.PATH = prev;
  }
});

test("quotaInfo skips uninstalled CLIs and parses installed ones", async () => {
  const dir = mkdtempSync(join(tmpdir(), "aa-quota-"));
  // Install only hermes (not copilot, even though gh is on PATH)
  writeFileSync(
    join(dir, "gh"),
    `#!/bin/sh
echo "gh should not be called when copilot is uninstalled" >&2
exit 1
`,
  );
  writeFileSync(
    join(dir, "hermes"),
    `#!/bin/sh
printf '{"provider":"anthropic","plan":"pro","windows":[{"label":"5h","used_percent":25,"resets_at":"2026-12-10T15:00:00Z"}]}\n'
`,
  );
  chmodSync(join(dir, "gh"), 0o755);
  chmodSync(join(dir, "hermes"), 0o755);
  const prev = process.env.PATH;
  process.env.PATH = `${dir}:/usr/bin:/bin`;
  try {
    const q = await quotaInfo();
    assert.equal("copilot" in q, false, "uninstalled copilot skipped");
    assert.equal(q.hermes.provider, "anthropic");
    assert.equal(q.hermes.windows[0].used_percent, 25);
  } finally {
    process.env.PATH = prev;
  }
});

test("route handles trailing punctuation, exact category ids, and preserves model_id and effort", () => {
  assert.equal(scoreCategories("fix this bug.")[0].task, "hard-bugfix");
  assert.equal(scoreCategories("bug.")[0].task, "hard-bugfix");
  assert.equal(scoreCategories("review this PR.")[0].task, "code-review");
  assert.equal(route("hard bugfix").category, "hard-bugfix");
  assert.equal(route("hard-bugfix").category, "hard-bugfix");
  const customRouting = {
    updated: "2026-12-09",
    categories: [
      {
        task: "hard-bugfix",
        confidence: "high",
        keywords: ["bug"],
        ranking: [{ cli: "codex", model: "GPT-6.2 Astra", model_id: "gpt-6.2-astra", effort: "max", why: "strong" }],
      },
    ],
  };
  const r = route("fix this bug.", { installed: new Set(["codex"]), routing: customRouting });
  assert.equal(r.recommended.cli, "codex");
  assert.equal(r.recommended.model_id, "gpt-6.2-astra");
  assert.equal(r.recommended.effort, "max");
});

test("summarize validates --since even when ledger does not exist yet", () => {
  const emptyHome = mkdtempSync(join(tmpdir(), "aa-empty-ledger-"));
  const r = spawnSync(process.execPath, [CLI, "usage", "--no-quota", "--since", "bogus"], {
    encoding: "utf8",
    env: { ...process.env, ANY_AGENT_HOME: emptyHome },
  });
  assert.equal(r.status, 2);
  assert.match(JSON.parse(r.stdout).error, /--since/);
  const ok = spawnSync(process.execPath, [CLI, "usage", "--no-quota"], {
    encoding: "utf8",
    env: { ...process.env, ANY_AGENT_HOME: emptyHome },
  });
  assert.equal(ok.status, 0);
  const j = JSON.parse(ok.stdout);
  assert.equal(j.since, "all");
  assert.ok(j.note);
});
