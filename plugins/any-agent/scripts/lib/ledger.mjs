// Local usage ledger: one JSON line per run. Prompts and answers are NOT stored,
// only sizes, so the ledger is safe to keep around.

import { appendFileSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { HOME, ensureHome } from "./run.mjs";

const FILE = () => join(HOME, "ledger.jsonl");

/**
 * A failure as a fixed label. The raw error can quote the CLI's output, which can echo the
 * prompt or the answer, so it stays in the result the caller gets and never reaches the ledger.
 */
export function errorKind(error) {
  const e = String(error || "");
  if (/^refused: .*cooling down/.test(e)) return "refused: cooldown";
  if (/^refused: .*ANY_AGENT_DAILY_USD/.test(e)) return "refused: daily cap";
  if (/^refused: .*depth/.test(e)) return "refused: depth";
  if (/^refused: already running inside/.test(e)) return "refused: self call";
  if (/^refused: .*lacks flags/.test(e)) return "refused: flags missing";
  if (/^refused:/.test(e)) return "refused";
  if (/ stopped: timeout/.test(e)) return "timeout";
  if (/ stopped: output cap/.test(e)) return "output cap";
  if (/ stopped: aborted/.test(e)) return "aborted";
  if (/not installed/.test(e)) return "not installed";
  if (/^could not check /.test(e)) return "flags not checked";
  return "failed";
}

export function record(result, { promptChars, model, effort } = {}) {
  ensureHome();
  const row = {
    ts: new Date().toISOString(),
    cli: result.cli,
    mode: result.mode,
    ok: result.ok,
    model: result.model ?? model ?? null,
    effort: effort ?? null,
    duration_ms: result.duration_ms ?? null,
    prompt_chars: promptChars ?? null,
    answer_chars: result.text?.length ?? null,
    usage: result.usage ?? null,
    cost_usd: result.cost_usd ?? null,
    rate_limits: result.rate_limits ?? null,
    exit_code: result.exit_code ?? null,
    error: result.ok ? null : errorKind(result.error),
  };
  appendFileSync(FILE(), JSON.stringify(row) + "\n", { mode: 0o600 });
  return row;
}

export function parseSince(s) {
  if (!s) return 0;
  const m = String(s).match(/^(\d+)([hdw])$/);
  if (!m) {
    const t = Date.parse(s);
    if (Number.isNaN(t)) throw new Error("--since takes 12h, 7d, 2w or an ISO date");
    return t;
  }
  const mult = { h: 3600e3, d: 86400e3, w: 7 * 86400e3 }[m[2]];
  return Date.now() - Number(m[1]) * mult;
}

export function summarize({ since, cli } = {}) {
  const from = parseSince(since);
  const note = "Counts runs made through any-agent only. cost_usd is what the CLI reported (API-priced); subscription quota left is not exposed headlessly by most CLIs.";
  if (!existsSync(FILE())) return { since: since ?? "all", by_cli: {}, note };
  const by = {};
  for (const line of readFileSync(FILE(), "utf8").split("\n")) {
    if (!line.trim()) continue;
    let r;
    try {
      r = JSON.parse(line);
    } catch {
      continue;
    }
    if (Date.parse(r.ts) < from) continue;
    if (cli && r.cli !== cli) continue;
    const b = (by[r.cli] ??= { runs: 0, failed: 0, input_tokens: 0, output_tokens: 0, cost_usd: 0, premium_requests: 0, duration_ms: 0, last_rate_limits: null, last_run: null });
    b.runs++;
    if (!r.ok) b.failed++;
    b.input_tokens += r.usage?.input_tokens ?? 0;
    b.output_tokens += r.usage?.output_tokens ?? 0;
    b.premium_requests += r.usage?.premium_requests ?? 0;
    b.cost_usd += r.cost_usd ?? 0;
    b.duration_ms += r.duration_ms ?? 0;
    if (r.rate_limits) b.last_rate_limits = r.rate_limits;
    b.last_run = r.ts;
  }
  for (const b of Object.values(by)) b.cost_usd = Math.round(b.cost_usd * 10000) / 10000;
  return { since: since ?? "all", by_cli: by, note };
}
