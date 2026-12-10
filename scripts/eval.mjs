#!/usr/bin/env node
// Small routing eval: checkable one-line tasks, sent to several CLIs through any-agent.
// It costs real quota, so it is never run by `npm test`.
//   node scripts/eval.mjs codex,grok,copilot,ollama:gemma4 [--write]   (at most ANY_AGENT_MAX_FANOUT CLIs, default 4)
// Prints a table; --write saves research/live/eval-<date>.json (folded into cards by build-data).
import { spawnSync } from "node:child_process";
import { writeFileSync, readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const CLI = join(ROOT, "plugins", "any-agent", "scripts", "any-agent.mjs");
const SUFFIX = " Reply with only the answer, no explanation.";
// Score the final answer; following "only the answer" is tracked apart (terse).
const lastNum = (t) => (String(t).match(/\d+/g) || []).pop();
const terse = (t) => String(t).trim().length <= 24;

export const TASKS = [
  { id: "arith", kind: "math", prompt: "What is 17*23+11?", check: (t) => /\b402\b/.test(t) },
  { id: "py-slice", kind: "code-reading", prompt: "What does this Python print? print(sorted([3,1,2])[::-1])", check: (t) => /\[\s*3,\s*2,\s*1\s*\]/.test(t) },
  {
    id: "bug-line", kind: "debugging",
    prompt: "Which line number has the bug? The function should sum all items.\n1: function sum(xs) {\n2:   let s = 0;\n3:   for (let i = 1; i < xs.length; i++) s += xs[i];\n4:   return s;\n5: }",
    check: (t) => lastNum(t) === "3",
  },
  { id: "letters", kind: "tokenization", prompt: "How many times does the letter r appear in the text 'strawberry raspberry'?", check: (t) => lastNum(t) === "6" },
  { id: "weekday", kind: "knowledge", prompt: "What day of the week was 2000-01-01?", check: (t) => /saturday/i.test(t) },
  { id: "json-path", kind: "extraction", prompt: 'Return the value at path b.c in this JSON: {"a":1,"b":{"c":"x7","d":[1,2]}}', check: (t) => /\bx7\b/.test(t) && !/x[0-689]\b/.test(t) },
];

export function score(t, text) {
  return { correct: t.check(String(text)), terse: terse(text) };
}

export function rowKey(r) {
  if (r.target) return r.target;
  return r.model ? `${r.cli}:${r.model}` : r.cli;
}

export function summarize(rows) {
  const by = {};
  for (const r of rows) {
    const k = rowKey(r);
    const b = (by[k] ??= { n: 0, correct: 0, terse: 0, failed: 0, ms: [], cost: 0, misses: [] });
    b.n++;
    if (r.correct) b.correct++;
    else b.misses.push(`${r.task}: ${JSON.stringify(String(r.answer ?? "").slice(0, 60))}`);
    if (r.terse) b.terse++;
    if (!r.ok) b.failed++;
    b.ms.push(r.ms ?? 0);
    b.cost += r.cost_usd ?? 0;
  }
  const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
  return Object.fromEntries(Object.entries(by).map(([key, b]) => [key, [
    `Mini eval (${TASKS.length} one-line checkable tasks: ${TASKS.map((t) => t.kind).join(", ")}): ${b.correct}/${b.n} correct, ${b.terse}/${b.n} answer-only as asked, ${b.failed} failed, median ${(median(b.ms) / 1000).toFixed(1)}s` +
      (b.cost ? `, reported $${b.cost.toFixed(4)} total` : "") + (b.misses.length ? `. Missed ${b.misses.join("; ")}` : "") + ". Too small to rank agents; a smoke check only",
  ]]));
}

export function parseEvalArgs(argv) {
  let write = false;
  let rescoreFile = null;
  const positionals = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--write") {
      write = true;
    } else if (a === "--rescore") {
      rescoreFile = argv[i + 1] ?? "";
      i++;
    } else if (a.startsWith("--rescore=")) {
      rescoreFile = a.slice("--rescore=".length);
    } else if (a.startsWith("-")) {
      throw new Error(`unknown option: ${a}`);
    } else {
      positionals.push(a);
    }
  }
  const clis = positionals.join(",").split(",").map((s) => s.trim()).filter(Boolean);
  return { write, rescoreFile, clis };
}

export function rescoreData(doc) {
  const skipped = [];
  for (const r of doc.rows ?? []) {
    if (!r.ok) continue;
    const task = TASKS.find((t) => t.id === r.task);
    if (!task) {
      skipped.push(r.task);
      continue;
    }
    Object.assign(r, score(task, r.answer));
  }
  doc.results = summarize(doc.rows ?? []);
  return { doc, skipped };
}

export function mergeEvalRows(prevRows, newRows) {
  const fresh = new Set(newRows.map(rowKey));
  return [...prevRows.filter((r) => !fresh.has(rowKey(r))), ...newRows];
}

function main() {
  let parsed;
  try {
    parsed = parseEvalArgs(process.argv.slice(2));
  } catch (e) {
    console.error(`${e.message}\nusage: node scripts/eval.mjs cli1,cli2 [--write] | --rescore <file>`);
    process.exit(2);
  }
  // --rescore <file>: re-apply the checks to a saved run (no model calls).
  if (parsed.rescoreFile !== null) {
    if (!parsed.rescoreFile) {
      console.error("usage: node scripts/eval.mjs --rescore <file>");
      process.exit(2);
    }
    const d = JSON.parse(readFileSync(parsed.rescoreFile, "utf8"));
    const { skipped } = rescoreData(d);
    if (skipped.length) {
      console.error(`warning: skipped unknown task ids: ${[...new Set(skipped)].join(", ")}`);
    }
    writeFileSync(parsed.rescoreFile, JSON.stringify(d, null, 2) + "\n");
    return console.log(JSON.stringify(d.results, null, 2));
  }
  const { clis, write } = parsed;
  if (!clis.length) {
    console.error("usage: node scripts/eval.mjs cli1,cli2 [--write] | --rescore <file>");
    process.exit(2);
  }
  const rows = [];
  for (const t of TASKS) {
    const r = spawnSync(process.execPath, [CLI, "fanout", clis.join(","), "--", t.prompt + SUFFIX], { encoding: "utf8", timeout: 600000, maxBuffer: 1 << 26 });
    let res;
    try {
      res = JSON.parse(r.stdout).results;
    } catch {
      /* not JSON: reported below */
    }
    if (!Array.isArray(res)) {
      console.error(`any-agent fanout failed (exit ${r.status}): ${(r.stdout || r.stderr || String(r.error || "")).trim().slice(0, 400)}`);
      process.exit(1);
    }
    for (let i = 0; i < res.length; i++) {
      const x = res[i];
      const spec = clis[i] ?? x.cli;
      const colon = spec.indexOf(":");
      const model = colon >= 0 ? spec.slice(colon + 1) : undefined;
      const row = {
        task: t.id,
        kind: t.kind,
        cli: x.cli,
        ...(model ? { model, target: spec } : {}),
        ok: x.ok,
        ...(x.ok ? score(t, x.text) : { correct: false, terse: false }),
        ms: x.duration_ms,
        cost_usd: x.cost_usd ?? null,
        answer: x.ok ? String(x.text).slice(0, 200) : `ERROR ${String(x.error).slice(0, 80)}`,
      };
      rows.push(row);
    }
    process.stderr.write(`${t.id} done\n`);
  }
  const summary = summarize(rows);
  const date = new Date().toISOString().slice(0, 10);
  console.log(JSON.stringify({ rows, summary }, null, 2));
  if (write) {
    // Same-day runs merge: a target's new rows replace its old ones, other targets (including other models of the same CLI) are kept.
    const f = join(ROOT, "research", "live", `eval-${date}.json`);
    const prev = existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : { rows: [], runs: [] };
    const all = mergeEvalRows(prev.rows ?? [], rows);
    const runs = [...(prev.runs ?? (prev.how ? [prev.how] : [])), `node scripts/eval.mjs ${clis.join(",")} (chat mode; default model and effort unless cli:model)`];
    writeFileSync(f, JSON.stringify({ date, runs, results: summarize(all), rows: all }, null, 2) + "\n");
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
