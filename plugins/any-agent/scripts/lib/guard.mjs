// Cost and quota guardrails, all local and best effort:
//  - a daily spend cap from the ledger (ANY_AGENT_DAILY_USD),
//  - a fanout width cap (ANY_AGENT_MAX_FANOUT, default 4),
//  - cooldowns: when a CLI says its quota resets in N, skip it until then.

import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { HOME } from "./run.mjs";

const COOL = () => join(HOME, "cooldown.json");
const LEDGER = () => join(HOME, "ledger.jsonl");

export const maxFanout = () => Number(process.env.ANY_AGENT_MAX_FANOUT || 4);
export const dailyCap = () => (process.env.ANY_AGENT_DAILY_USD ? Number(process.env.ANY_AGENT_DAILY_USD) : null);

/** USD reported by CLIs in the ledger since local midnight. */
export function spentToday(now = new Date()) {
  if (!existsSync(LEDGER())) return 0;
  const from = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  let sum = 0;
  for (const line of readFileSync(LEDGER(), "utf8").split("\n")) {
    if (!line.includes("cost_usd")) continue;
    try {
      const r = JSON.parse(line);
      if (Date.parse(r.ts) >= from) sum += r.cost_usd ?? 0;
    } catch {
      /* skip bad line */
    }
  }
  return Math.round(sum * 10000) / 10000;
}

/** "Resets in 1h24m39s" / "retry after 30s" / "try again in 5 minutes" -> ms, or null. */
export function parseResetMs(text) {
  const s = String(text ?? "");
  const m = s.match(/(?:resets?|retry|try again)\s+(?:in|after)\s+((?:\d+\s*[hms]\s*)+)/i);
  if (m) {
    let ms = 0;
    for (const [, n, u] of m[1].matchAll(/(\d+)\s*([hms])/gi)) ms += Number(n) * { h: 3600e3, m: 60e3, s: 1e3 }[u.toLowerCase()];
    return ms || null;
  }
  const w = s.match(/(?:resets?|retry|try again)\s+(?:in|after)\s+(\d+)\s*(hours?|minutes?|seconds?)/i);
  if (w) return Number(w[1]) * { h: 3600e3, m: 60e3, s: 1e3 }[w[2][0].toLowerCase()];
  return null;
}

const QUOTA_RE = /quota|rate.?limit|RESOURCE_EXHAUSTED|\b429\b|usage limit|too many requests/i;

function readCool() {
  try {
    return JSON.parse(readFileSync(COOL(), "utf8"));
  } catch {
    return {};
  }
}

/** Active cooldowns {cli: {until, reason}}; expired ones are dropped. */
export function cooldowns(now = Date.now()) {
  return Object.fromEntries(Object.entries(readCool()).filter(([, v]) => Date.parse(v.until) > now));
}

/** After a failed run: if it was a quota error, remember when to try again. Returns the cooldown or null. */
export function noteFailure(result, now = Date.now()) {
  if (result.ok) return null;
  const text = `${result.error ?? ""}\n${result.stderr_tail ?? ""}`;
  if (!QUOTA_RE.test(text)) return null;
  // No stated reset: back off 15 min so routing tries someone else meanwhile.
  const ms = parseResetMs(text) ?? 15 * 60e3;
  const c = { until: new Date(now + ms).toISOString(), reason: String(result.error ?? "").slice(0, 160), stated: parseResetMs(text) !== null };
  const all = { ...cooldowns(now), [result.cli]: c };
  mkdirSync(HOME, { recursive: true });
  writeFileSync(COOL(), JSON.stringify(all, null, 2) + "\n");
  return c;
}

export function clearCooldown(cli) {
  const all = cooldowns();
  delete all[cli];
  mkdirSync(HOME, { recursive: true });
  writeFileSync(COOL(), JSON.stringify(all, null, 2) + "\n");
}

/** Refusal message before a run, or null when it may go. */
export function preflight(cli, { ignoreCooldown = false } = {}) {
  const cap = dailyCap();
  if (cap !== null) {
    const spent = spentToday();
    if (spent >= cap) return `refused: reported spend today $${spent} reached ANY_AGENT_DAILY_USD=${cap}`;
  }
  if (!ignoreCooldown) {
    const c = cooldowns()[cli];
    if (c) return `refused: ${cli} is cooling down until ${c.until} (${c.reason}); pass --ignore-cooldown to try anyway`;
  }
  return null;
}
