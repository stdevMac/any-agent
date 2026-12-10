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
  const n = raw.trim() === "" ? NaN : Number(raw);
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

const MAX_RESET_MS = 30 * 86400e3;

/**
 * Parse a stated reset delay from CLI output -> ms (clamped to 30 days), or null.
 * Handles relative durations ("Resets in 2d 1h24m39s", "retry after 30s", "try again in 2 hours 5 minutes"),
 * ISO timestamps ("resets at 2026-12-10T05:00:00Z", "resets_at: ..."), and clock times ("resets at 5:30 PM UTC").
 */
export function parseResetMs(text, now = Date.now()) {
  const s = String(text ?? "");
  const clamp = (ms) => (Number.isFinite(ms) && ms > 0 ? Math.min(Math.round(ms), MAX_RESET_MS) : null);

  // 1. ISO-8601 timestamp after reset/retry wording (or resets_at / reset_time field)
  const iso = s.match(/(?:resets?(?:_at|_time)?|retry|try again)[^.\n]{0,20}?(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2}))/i);
  if (iso) {
    const t = Date.parse(iso[1]);
    if (Number.isFinite(t)) return clamp(t - now);
  }

  // 2. Relative duration ("Resets in 1h24m39s", "retry after 1.5 hours", "try again in 5 minutes")
  const rel = s.match(/(?:resets?|retry|try again)\s+(?:in|after)\s+((?:[^.;\n]|\.(?=\d)){1,60})/i);
  if (rel) {
    let ms = 0;
    for (const [, n, u] of rel[1].matchAll(/(\d+(?:\.\d+)?)\s*(d(?:ays?)?|h(?:(?:ou)?rs?)?|m(?:in(?:ute)?s?)?|s(?:ec(?:ond)?s?)?)(?![a-z])/gi)) {
      ms += Number(n) * { d: 86400e3, h: 3600e3, m: 60e3, s: 1e3 }[u[0].toLowerCase()];
    }
    if (ms > 0) return clamp(ms);
  }

  // 3. Clock time ("resets at 3pm", "resets 5:30 PM UTC", "resets at 17:00 (UTC)")
  // Reject explicit non-UTC timezones (e.g. "PST", "America/Los_Angeles", "UTC-5") instead of misparsing as local time.
  const clk = s.match(/(?:resets?|try again)\s+(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)?(?:[ \t]*(?:\((UTC|GMT|Z)\)|(UTC|GMT|Z)(?![+-]\d|[a-z0-9:])))?(?![a-z0-9:])/i);
  if (clk && (clk[2] !== undefined || clk[3] !== undefined || clk[4] !== undefined || clk[5] !== undefined)) {
    const after = s.slice(clk.index + clk[0].length);
    const hasNonUtcTz =
      /^(?:[ \t]+\(?|[ \t]*\()[A-Z]{2,5}\)?(?![a-z0-9])/.test(after) ||
      /^(?:[ \t]*\(?[ \t]*(?:(?:UTC|GMT|Z)[ \t]*)?[+-]\d{1,2}|[ \t]*\(?[ \t]*[A-Za-z_]+\/[A-Za-z0-9_+-]+|(?:[ \t]+\(?|[ \t]*\()(?:[pmce][sd]?t|ak[sd]t|h[sd]t|ce[sd]?t|ee[sd]?t|we[sd]?t|b[sd]t|i[sd]t|j[sd]t|k[sd]t|a[cew][sd]t|nz[sd]t|pacific|eastern|central|mountain|atlantic)\b)/i.test(after);
    if (hasNonUtcTz) return null;
    let h = Number(clk[1]);
    const min = clk[2] ? Number(clk[2]) : 0;
    const ampm = clk[3]?.toLowerCase();
    const isUtc = Boolean(clk[4] || clk[5]);
    if (ampm) {
      if (h < 1 || h > 12 || min > 59) return null;
      if (ampm === "pm" && h !== 12) h += 12;
      else if (ampm === "am" && h === 12) h = 0;
    } else if (h > 23 || min > 59) {
      return null;
    }
    const base = new Date(now);
    const target = isUtc
      ? Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate(), h, min, 0, 0)
      : new Date(base.getFullYear(), base.getMonth(), base.getDate(), h, min, 0, 0).getTime();
    let delta = target - now;
    if (delta <= 0) delta += 86400e3;
    return clamp(delta);
  }

  return null;
}

// What counts as "this CLI is out of quota". Deliberately narrow: a cooldown takes a CLI out of
// routing, so a stray "rate limit" in a log line or in the model's own answer must not trigger one.
const LIMIT = "(?:quota|usage limit|spending (?:cap|limit)|billing limit|rate[ _-]?limit|credit balance|credits?)";
const HIT = "(?:exceed(?:ed|s)?|reached|exhausted|hit|ran out|run out|out of|too low|used up|depleted|insufficient)";
const QUOTA_RE = new RegExp(
  [
    "RESOURCE_EXHAUSTED",
    "insufficient_quota",
    "billing_error",
    "overloaded_error",
    "too many requests",
    "rate[ _-]?limit(?:ed|[ _]error|[ _]exceeded)",
    "hit (?:your|the) (?:[a-z]+ )?(?:limit|cap)",
    `${LIMIT}[^.\\n]{0,40}${HIT}`,
    `${HIT}[^.\\n]{0,40}${LIMIT}`,
    "\\b(?:status|code|http|error)[ :=(]*429\\b",
  ].join("|"),
  "i",
);

// The reason kept on disk is only the limit wording itself (plus the stated reset), never a slice
// of the CLI's raw output: that output can echo the prompt or the answer.
function quotaReason(text, hit) {
  const reset = text.match(/(?:resets?|retry|try again)\s+(?:in|after|at)\s+[\w .:-]{1,40}/i);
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
  // A run we stopped ourselves (timeout, output cap, aborted) says nothing about quota.
  if (/ stopped: (?:timeout|output cap|aborted)/.test(String(result.error ?? ""))) return null;
  const text = `${result.error ?? ""}\n${result.stderr_tail ?? ""}`;
  const hit = text.match(QUOTA_RE);
  if (!hit) return null;
  // No stated reset: back off 15 min so routing tries someone else meanwhile.
  const parsed = parseResetMs(text, now);
  const ms = parsed ?? 15 * 60e3;
  const c = { until: new Date(now + ms).toISOString(), reason: quotaReason(text, hit), stated: parsed !== null };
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
