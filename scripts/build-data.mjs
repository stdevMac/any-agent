#!/usr/bin/env node
// Builds plugins/any-agent/data/routing.json, plugins/any-agent/data/agents.json,
// and skills/any-agent/agents/<id>.md from research/routing.json and research/*.json.
// Re-run after updating research: `node scripts/build-data.mjs`.
import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync, unlinkSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const RESEARCH = join(ROOT, "research");
const PLUGIN = join(ROOT, "plugins", "any-agent");
const CARDS = join(PLUGIN, "skills", "any-agent", "agents");
const { CLIS } = await import(join(PLUGIN, "scripts", "lib", "registry.mjs"));

// Canonical routing lives in research/routing.json; generate plugins/any-agent/data/routing.json from it.
const rawRouting = JSON.parse(readFileSync(join(RESEARCH, "routing.json"), "utf8"));
if (!rawRouting || !Array.isArray(rawRouting.categories)) {
  throw new Error("research/routing.json must be an object with a categories array");
}
writeFileSync(join(PLUGIN, "data", "routing.json"), JSON.stringify(rawRouting, null, 2) + "\n");
const routing = rawRouting;

const cut = (s, n = 220) => {
  s = String(s ?? "").replace(/\s+/g, " ").trim();
  return s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s;
};
const item = (x) => {
  if (typeof x === "string") return x;
  if (x && x.claim) return `${x.claim}${x.kind || x.date ? ` (${[x.kind, String(x.date ?? "").slice(0, 7)].filter(Boolean).join(", ")})` : ""}`;
  return x?.text ?? x?.note ?? x?.notes ?? JSON.stringify(x);
};
const list = (v) => (Array.isArray(v) ? v : v == null ? [] : [v]).map(item);
const flat = (o) => (o && typeof o === "object" ? Object.entries(o).filter(([, v]) => v != null && v !== "").map(([k, v]) => `${k.replace(/_/g, " ")}: ${typeof v === "string" ? v : JSON.stringify(v)}`) : list(o));

// Live test notes: research/live/<date>.json, newest last; ids as in research/*.json
// (supports "cli:model" keys from multi-model eval runs by folding under the base CLI id).
const LIVE = join(RESEARCH, "live");
const live = {};
for (const f of readdirSync(LIVE).filter((f) => f.endsWith(".json")).sort()) {
  const d = JSON.parse(readFileSync(join(LIVE, f), "utf8"));
  for (const [key, xs] of Object.entries(d.results || {})) {
    const colon = key.indexOf(":");
    const id = colon < 0 ? key : key.slice(0, colon);
    const prefix = colon < 0 ? "" : `[${key.slice(colon + 1)}] `;
    (live[id] ??= []).push(...xs.map((x) => `${prefix}${x} (live, ${d.date})`));
  }
}

const agents = {};
mkdirSync(CARDS, { recursive: true });
for (const f of readdirSync(RESEARCH).filter((f) => f.endsWith(".json") && f !== "routing.json").sort()) {
  const j = JSON.parse(readFileSync(join(RESEARCH, f), "utf8"));
  const id = j.id;
  if (!/^[a-z0-9-]+$/.test(id)) throw new Error(`bad id in ${f}`);
  const supported = Boolean(CLIS[id]);
  const ranks = routing.categories
    .map((c) => ({ task: c.task, pos: (c.ranking || []).findIndex((r) => r.cli === id) }))
    .filter((r) => r.pos >= 0)
    .map((r) => `${r.task} #${r.pos + 1}`);
  const mdName = f.replace(/\.json$/, ".md");
  const researchNotes = existsSync(join(RESEARCH, mdName)) ? `research/${mdName}` : "research/others.md";
  agents[id] = { ...j, live_tests: live[id] ?? [], any_agent_supported: supported, routing_positions: ranks, research_notes: researchNotes };

  const L = [];
  L.push(`# ${j.label ?? id} (\`${j.binary ?? id}\`, ${j.vendor ?? "?"})`, "");
  const statusNote = j.status ? ` Status: **${j.status}**.` : "";
  L.push(`Checked ${j.version_checked ?? "?"} on ${j.last_verified ?? "?"}.${statusNote} ${supported ? `Callable: \`any-agent ask ${id} --mode chat -- "..."\`.` : "Not in the any-agent registry yet: no verified headless spec."}`);
  if (ranks.length) L.push(`Routing: ${ranks.join(", ")}.`);
  const sec = (title, items, n = 6, w = 220) => {
    const xs = items.filter(Boolean).slice(0, n);
    if (xs.length) L.push("", `## ${title}`, ...xs.map((x) => `- ${cut(x, w)}`));
  };
  sec("Strengths", list(j.strengths));
  sec("Weaknesses", list(j.weaknesses));
  sec("Models", (j.models || []).map((m) => (typeof m === "string" ? m : `\`${m.id}\`${m.default ? " (default)" : ""}: ${m.notes ?? ""}`)), 12, 180);
  if (j.model_flag || j.effort_flag) L.push(`- flags: model ${j.model_flag ? "`" + cut(j.model_flag, 80) + "`" : "none"}; effort ${j.effort_flag ? "`" + cut(j.effort_flag, 80) + "`" : "none"}`);
  sec("Unique powers", list(j.unique_powers), 5);
  sec("Quota and limits", flat(j.quota), 5, 260);
  if (j.pricing_notes) sec("Pricing", [j.pricing_notes], 1, 400);
  sec("Live tests (newest last)", (live[id] ?? []).slice(-8), 8, 320);
  sec("Gotchas", list(j.gotchas), 8);
  if (j.headless?.argv_example) L.push("", "## Raw headless argv", "`" + j.headless.argv_example.join(" ") + "`");
  const docs = list(j.docs_urls).slice(0, 3);
  L.push("", `More: ${docs.join(" · ")}${docs.length ? " · " : ""}full notes in ${agents[id].research_notes} (repo).`);
  writeFileSync(join(CARDS, `${id}.md`), L.join("\n") + "\n");
}

// Prune stale generated cards whose research/*.json was removed.
for (const f of readdirSync(CARDS).filter((f) => f.endsWith(".md"))) {
  const id = f.slice(0, -3);
  if (!agents[id]) unlinkSync(join(CARDS, f));
}

// "updated" is the newest research date, not today's: the output must be the same on every run,
// because CI rebuilds it and fails on any difference.
const updated = Object.values(agents).map((a) => a.last_verified).filter(Boolean).sort().pop() ?? null;
writeFileSync(join(PLUGIN, "data", "agents.json"), JSON.stringify({ updated, source: "research/*.json", agents }, null, 2) + "\n");
console.log(Object.keys(agents).length, "agents;", Object.values(agents).filter((a) => a.any_agent_supported).length, "callable;", routing.categories.length, "routing categories");
