import { test } from "node:test";
import assert from "node:assert/strict";
import { TASKS, parseEvalArgs, summarize, rescoreData, mergeEvalRows } from "../scripts/eval.mjs";
import { extractVersion, versionChanged } from "../scripts/drift.mjs";

const t = (id) => TASKS.find((x) => x.id === id).check;

test("eval checks score the final answer, not the format", () => {
  assert.ok(t("arith")("402"));
  assert.ok(!t("arith")("4020"));
  assert.ok(t("letters")("strawberry → 3. raspberry → 3.\n\n6"));
  assert.ok(!t("letters")("3"));
  assert.ok(t("bug-line")("Line 3"));
  assert.ok(!t("bug-line")("3 or 4"));
  assert.ok(t("json-path")('"x7"'));
  assert.ok(t("weekday")("Saturday."));
  assert.ok(t("py-slice")("[3, 2, 1]"));
});

test("parseEvalArgs accepts --write before or after CLI list and --rescore", () => {
  assert.deepEqual(parseEvalArgs(["--write", "codex,grok"]), { write: true, rescoreFile: null, clis: ["codex", "grok"] });
  assert.deepEqual(parseEvalArgs(["codex,ollama:gemma4", "--write"]), { write: true, rescoreFile: null, clis: ["codex", "ollama:gemma4"] });
  assert.deepEqual(parseEvalArgs(["--rescore", "foo.json"]), { write: false, rescoreFile: "foo.json", clis: [] });
  assert.deepEqual(parseEvalArgs(["--rescore=foo.json"]), { write: false, rescoreFile: "foo.json", clis: [] });
  assert.throws(() => parseEvalArgs(["--bogus", "codex"]), /unknown option/);
});

test("eval summarize and merge keep same-CLI multi-model runs separate", () => {
  const rows = [
    { task: "arith", kind: "math", cli: "ollama", model: "gemma4", target: "ollama:gemma4", ok: true, correct: true, terse: true, ms: 1000, cost_usd: null, answer: "402" },
    { task: "arith", kind: "math", cli: "ollama", model: "qwen4", target: "ollama:qwen4", ok: true, correct: false, terse: true, ms: 1200, cost_usd: null, answer: "401" },
  ];
  const s = summarize(rows);
  assert.ok(s["ollama:gemma4"], "separate bucket for ollama:gemma4");
  assert.ok(s["ollama:qwen4"], "separate bucket for ollama:qwen4");
  assert.equal(s.ollama, undefined, "should not merge under bare cli");
  assert.match(s["ollama:gemma4"][0], /1\/1 correct/);
  assert.match(s["ollama:qwen4"][0], /0\/1 correct/);

  const updated = [
    { task: "arith", kind: "math", cli: "ollama", model: "qwen4", target: "ollama:qwen4", ok: true, correct: true, terse: true, ms: 900, cost_usd: null, answer: "402" },
  ];
  const merged = mergeEvalRows(rows, updated);
  assert.equal(merged.length, 2);
  assert.equal(merged.find((r) => r.target === "ollama:gemma4").ms, 1000);
  assert.equal(merged.find((r) => r.target === "ollama:qwen4").correct, true);
});

test("rescoreData skips unknown task IDs instead of crashing", () => {
  const doc = {
    rows: [
      { task: "arith", cli: "codex", ok: true, correct: false, terse: false, ms: 100, answer: "402" },
      { task: "removed-task", cli: "codex", ok: true, correct: true, terse: true, ms: 100, answer: "yes" },
    ],
  };
  const { skipped } = rescoreData(doc);
  assert.deepEqual(skipped, ["removed-task"]);
  assert.equal(doc.rows[0].correct, true);
  assert.equal(doc.rows[1].correct, true);
  assert.ok(doc.results.codex);
});

test("drift version matching compares exact version tokens instead of substrings", () => {
  assert.equal(extractVersion("codex-cli 0.171.0"), "0.171.0");
  assert.equal(extractVersion("Hermes Agent v0.23.1 (2026.9.24) stable"), "0.23.1");
  assert.equal(versionChanged("1.20", "1.2"), true);
  assert.equal(versionChanged("1.2", "1.20"), true);
  assert.equal(versionChanged("codex-cli 0.171.0 (upstream 0.175.0)", "0.171.0"), false);
  assert.equal(versionChanged("1.30.0 (upstream v1.61-1.63+)", "1.30.0"), false);
  assert.equal(versionChanged("2.1.332 (Claude Code)", "2.1.335"), true);
  assert.equal(versionChanged(null, "1.0.0"), false);
});
