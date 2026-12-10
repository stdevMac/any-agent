// Task -> best agents, from data/routing.json (evidence-backed, see research/).
// Matching is plain keyword scoring: cheap, predictable, and easy to override
// with `--task <category>`.

import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const DATA = join(ROOT, "data");
export const SKILL_DIR = join(ROOT, "skills", "any-agent");

export function loadRouting() {
  return JSON.parse(readFileSync(join(DATA, "routing.json"), "utf8"));
}

const words = (s) =>
  (String(s).toLowerCase().match(/[a-z0-9+#.-]+/g) || [])
    .map((w) => w.replace(/^[.-]+|[.-]+$/g, ""))
    .filter(Boolean);

export function scoreCategories(task, routing = loadRouting()) {
  const text = ` ${words(task).join(" ")} `;
  return routing.categories
    .map((c) => {
      let score = 0;
      for (const k of c.keywords || []) {
        const kw = k.toLowerCase();
        if (text.includes(` ${kw} `) || (kw.includes(" ") && text.includes(kw))) score += kw.includes(" ") ? 2 : 1;
      }
      return { task: c.task, score };
    })
    .filter((c) => c.score > 0)
    .sort((a, b) => b.score - a.score);
}

/**
 * @param {string} task free text, or a category id
 * @param {{installed?: Set<string>, exclude?: string[], category?: string}} opts
 */
export function route(task, opts = {}) {
  const routing = opts.routing ?? loadRouting();
  const byId = Object.fromEntries(routing.categories.map((c) => [c.task, c]));
  const normId = task ? String(task).trim().toLowerCase().replace(/\s+/g, "-") : "";
  const pick = opts.category
    ? [{ task: opts.category, score: 99 }]
    : byId[normId]
      ? [{ task: normId, score: 99 }]
      : scoreCategories(task, routing);
  if (!pick.length || !byId[pick[0].task]) {
    return {
      category: null,
      note: "No category matched. Pass --task <category> or pick one of the categories.",
      categories: routing.categories.map((c) => c.task),
    };
  }
  const cat = byId[pick[0].task];
  const exclude = new Set(opts.exclude || []);
  const ranking = (cat.ranking || []).map((r) => ({
    ...r,
    installed: opts.installed ? opts.installed.has(r.cli) : null,
    excluded: exclude.has(r.cli),
  }));
  const usable = ranking.filter((r) => r.installed !== false && !r.excluded);
  return {
    category: cat.task,
    confidence: cat.confidence,
    recommended: usable[0] ?? null,
    ranking,
    alternatives: pick.slice(1, 3).map((p) => p.task),
    card: cat.card ? join(SKILL_DIR, cat.card) : null,
    updated: routing.updated,
  };
}
