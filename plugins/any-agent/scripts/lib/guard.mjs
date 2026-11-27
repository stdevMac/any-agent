// Cost and quota guardrails, all local and best effort:
//  - a daily spend cap from the ledger (ANY_AGENT_DAILY_USD),
//  - a fanout width cap (ANY_AGENT_MAX_FANOUT, default 4),
//  - cooldowns: when a CLI says its quota resets in N, skip it until then.

import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { HOME, ensureHome, writeJsonAtomic } from "./run.mjs";

const COOL = () => join(HOME, "cooldown.json");
const LEDGER = () => join(HOME, "ledger.jsonl");

const envNumber = (name) => {
  const raw = process.env[name];
  if (raw === undefined || raw === "") return null;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) throw new Error(`${name} must be a number, got "${raw}"`);
  return n;
};
export const maxFanout = () => {
  const n = envNumber("ANY_AGENT_MAX_FANOUT") ?? 4;
  if (!Number.isInteger(n) || n < 1) throw new Error(`ANY_AGENT_MAX_FANOUT must be a whole number of at least 1, got "${process.env.ANY_AGENT_MAX_FANOUT}"`);
  return n;
};
// A cap that cannot be read must stop calls, not let them through: envNumber throws on a typo.
export const dailyCap = () => envNumber("ANY_AGENT_DAILY_USD");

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

/** "Resets in 1h24m39s" / "retry after 30s" / "try again in 2 hours 5 minutes" -> ms, or null. */
export function parseResetMs(text) {
  const m = String(text ?? "").match(/(?:resets?|retry|try again)\s+(?:in|after)\s+([^.;\n]{1,60})/i);
  if (!m) return null;
  let ms = 0;
  for (const [, n, u] of m[1].matchAll(/(\d+(?:\.\d+)?)\s*(h(?:(?:ou)?rs?)?|m(?:in(?:ute)?s?)?|s(?:ec(?:ond)?s?)?)(?![a-z])/gi)) {
    ms += Number(n) * { h: 3600e3, m: 60e3, s: 1e3 }[u[0].toLowerCase()];
  }
  return ms ? Math.round(ms) : null;
}

// What counts as "this CLI is out of quota". Deliberately narrow: a cooldown takes a CLI out of
// routing, so a stray "rate limit" in a log line or in the model's own answer must not trigger one.
const LIMIT = "(?:quota|usage limit|rate[ _-]?limit|credit balance|credits?)";
const HIT = "(?:exceed(?:ed|s)?|reached|exhausted|hit|ran out|run out|out of|too low|used up|depleted)";
const QUOTA_RE = new RegExp(
  [
    "RESOURCE_EXHAUSTED",
    "too many requests",
    "rate[ _-]?limit(?:ed|[ _]error|[ _]exceeded)",
    `${LIMIT}[^.\\n]{0,40}${HIT}`,
    `${HIT}[^.\\n]{0,40}${LIMIT}`,
    "\\b(?:status|code|http|error)[ :=(]*429\\b",
  ].join("|"),
  "i",
);

// The reason kept on disk is only the limit wording itself (plus the stated reset), never a slice
// of the CLI's raw output: that output can echo the prompt or the answer.
function quotaReason(text, hit) {
  const reset = text.match(/(?:resets?|retry|try again)\s+(?:in|after)\s+[\w .:]{1,40}/i);
  return [hit[0], reset?.[0]].filter(Boolean).join("; ").replace(/\s+/g, " ").trim().slice(0, 120);
}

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
  // A run we stopped ourselves (timeout, output cap) says nothing about quota.
  if (/ stopped: (?:timeout|output cap)/.test(String(result.error ?? ""))) return null;
  const text = `${result.error ?? ""}\n${result.stderr_tail ?? ""}`;
  const hit = text.match(QUOTA_RE);
  if (!hit) return null;
  // No stated reset: back off 15 min so routing tries someone else meanwhile.
  const ms = parseResetMs(text) ?? 15 * 60e3;
  const c = { until: new Date(now + ms).toISOString(), reason: quotaReason(text, hit), stated: parseResetMs(text) !== null };
  const all = { ...cooldowns(now), [result.cli]: c };
  ensureHome();
  writeJsonAtomic(COOL(), all);
  return c;
}

export function clearCooldown(cli) {
  const all = cooldowns();
  delete all[cli];
  ensureHome();
  writeJsonAtomic(COOL(), all);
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
