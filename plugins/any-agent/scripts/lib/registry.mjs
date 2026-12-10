// One entry per agent CLI: how to run one headless turn, how to read its answer,
// which flags give each permission mode, and how to ask it for version / login / models.
// Pure: no spawning here.
//
// Base: mcp-store packs/cli-bridge/clis.ts (claude, codex, gemini, agy, opencode,
// copilot — argv and parsers verified live Nov/Dec 2026) + grok-in-claude (grok).
// vibe, goose, kilo, hermes, devin and llm argv are verified against local --help;
// docs-only specs (`source: "docs"`) check local --help before their first run.
//
// Rules every spec follows:
//  - the prompt is ONE argv token that cannot be read as a flag: after `--`,
//    or glued to its flag (`--prompt=...`).
//  - model / effort values pass checkValue() before they reach argv.
//  - a mode whose flags are not verified is `null`: the runtime refuses it
//    instead of guessing.
import { isAbsolute } from "node:path";

export const MODES = ["chat", "read", "write", "yolo"];
// chat  = no tools (or the CLI's hardest read-only setting); prompt may carry untrusted text.
// read  = may read the working folder and run read-only tools; no edits.
// write = may edit files in the working folder; shell needs the CLI's own approval rules.
// yolo  = auto-approve everything. Only on explicit request, ideally in a worktree.

const VALUE_RE = /^[A-Za-z0-9][A-Za-z0-9._:/@#~[\]-]{0,119}$/;
export function checkValue(name, v) {
  if (v === undefined || v === null || v === "") return undefined;
  if (!VALUE_RE.test(String(v))) {
    throw new Error(`${name} must start with a letter or digit and use only letters, digits and . _ : / @ # ~ [ ] - (max 120)`);
  }
  return String(v);
}

export class CliReportedError extends Error {
  constructor(message) {
    super(message);
    this.name = "CliReportedError";
  }
}

// ---------- small helpers ----------
const isObj = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : undefined);
const str = (v) => (typeof v === "string" && v.length > 0 ? v : undefined);
function compact(o) {
  const out = {};
  for (const [k, v] of Object.entries(o)) if (v !== undefined) out[k] = v;
  return Object.keys(out).length ? out : undefined;
}
function answer(a) {
  const out = { text: a.text ?? "" };
  for (const k of ["usage", "session_id", "model", "cost_usd", "stop_reason"]) {
    if (a[k] !== undefined) out[k] = a[k];
  }
  return out;
}
const errorText = (v) => {
  if (typeof v === "string") return v;
  if (isObj(v)) return str(v.message) ?? (isObj(v.data) ? str(v.data.message) : undefined) ?? str(v.name) ?? str(v.type);
  return undefined;
};

function modelFromUsage(modelUsage) {
  if (!isObj(modelUsage)) return undefined;
  let bestName;
  let bestScore = -1;
  for (const [name, m] of Object.entries(modelUsage)) {
    if (!name) continue;
    const score = isObj(m)
      ? (num(m.inputTokens) ?? num(m.input_tokens) ?? 0) + (num(m.outputTokens) ?? num(m.output_tokens) ?? 0)
      : 0;
    if (score > bestScore) {
      bestScore = score;
      bestName = name;
    }
  }
  return bestName;
}

function findJsonEnd(s, start) {
  const open = s[start];
  const close = open === "{" ? "}" : "]";
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = start; i < s.length; i++) {
    const ch = s[i];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === "\\") esc = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') inStr = true;
    else if (ch === open) depth++;
    else if (ch === close && --depth === 0) return i;
  }
  return -1;
}

export function parseJsonDocument(stdout) {
  const trimmed = String(stdout ?? "").trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    if (parseJsonLines(trimmed).length > 1) {
      throw new CliReportedError("expected a single JSON document, got JSON lines");
    }
    for (const m of trimmed.matchAll(/^[ \t]*[{[]/gm)) {
      const start = m.index + m[0].length - 1;
      try {
        return JSON.parse(trimmed.slice(start));
      } catch {
        const end = findJsonEnd(trimmed, start);
        if (end > start && /^[ \t]*(?:\r?\n|$)/.test(trimmed.slice(end + 1))) {
          try {
            return JSON.parse(trimmed.slice(start, end + 1));
          } catch {
            /* keep scanning past leading log tags like [WARN] */
          }
        }
      }
    }
    throw new CliReportedError(`expected JSON output, got: ${trimmed.slice(0, 200) || "(nothing)"}`);
  }
}

export function parseJsonLines(stdout) {
  const out = [];
  for (const line of String(stdout ?? "").split(/\r?\n/)) {
    const t = line.trim();
    if (!t.startsWith("{")) continue;
    try {
      const v = JSON.parse(t);
      if (isObj(v)) out.push(v);
    } catch {
      /* partial or log line */
    }
  }
  return out;
}

// ---------- parsers ----------
// Shared parser for Claude Code and Claude-compatible JSON result schemas (qwen, droid, cursor-agent).
export function parseClaudeResult(name) {
  return (stdout) => {
    const doc = parseJsonDocument(stdout);
    const result = Array.isArray(doc) ? [...doc].reverse().find((e) => isObj(e) && e.type === "result") : doc;
    if (!isObj(result)) throw new CliReportedError(`${name} printed no result object`);
    const text = typeof result.result === "string" ? result.result : "";
    const sub = str(result.subtype);
    const errVal = result.error;
    const hasErrField = typeof errVal === "string" ? errVal.trim().length > 0 : Boolean(errVal);
    const hasErr = result.is_error === true || (sub && sub !== "success") || hasErrField;
    if (hasErr) {
      const why = sub && sub !== "success" ? ` (${sub})` : "";
      const errs = Array.isArray(result.errors) ? result.errors.map(errorText).filter(Boolean).join("; ") : "";
      const msg = text || errorText(result.error) || errs || "no message";
      throw new CliReportedError(`${name} reported an error${why}: ${msg.slice(0, 400)}`);
    }
    const u = isObj(result.usage) ? result.usage : {};
    return answer({
      text,
      session_id: str(result.session_id) ?? str(result.sessionId),
      model: str(result.model) ?? modelFromUsage(result.modelUsage),
      cost_usd: num(result.total_cost_usd) ?? num(result.cost_usd),
      stop_reason: str(result.stop_reason),
      usage: compact({
        input_tokens: num(u.input_tokens) ?? num(u.inputTokens),
        output_tokens: num(u.output_tokens) ?? num(u.outputTokens),
        cached_input_tokens: num(u.cache_read_input_tokens) ?? num(u.cacheReadInputTokens) ?? num(u.cache_read_tokens),
        reasoning_tokens: num(u.reasoning_tokens) ?? num(u.reasoningTokens),
        total_tokens: num(u.total_tokens) ?? num(u.totalTokens),
        factory_credits: num(u.factory_credits),
      }),
    });
  };
}

export function parseClaude(stdout) {
  return parseClaudeResult("claude")(stdout);
}

export function parseCodex(stdout) {
  const events = parseJsonLines(stdout);
  let session;
  const texts = [];
  let usage;
  let rateLimits;
  for (const e of events) {
    if (e.type === "thread.started") session = str(e.thread_id) ?? session;
    else if (e.type === "item.completed" && isObj(e.item) && e.item.type === "agent_message") {
      if (typeof e.item.text === "string") texts.push(e.item.text);
    } else if (e.type === "turn.completed" && isObj(e.usage)) {
      usage = compact({
        input_tokens: num(e.usage.input_tokens),
        output_tokens: num(e.usage.output_tokens),
        cached_input_tokens: num(e.usage.cached_input_tokens),
        reasoning_tokens: num(e.usage.reasoning_output_tokens),
      });
      if (isObj(e.rate_limits)) rateLimits = e.rate_limits;
    } else if (e.type === "turn.failed" || e.type === "error") {
      throw new CliReportedError(
        `codex reported an error: ${errorText(e.error) ?? errorText(e.message) ?? "turn failed"}`,
      );
    }
  }
  if (!texts.length && !events.some((e) => e.type === "turn.completed")) {
    throw new CliReportedError("codex printed no answer");
  }
  const out = answer({ text: texts[texts.length - 1] ?? "", session_id: session, usage });
  if (rateLimits) out.rate_limits = rateLimits;
  return out;
}

export function parseGemini(stdout) {
  const doc = parseJsonDocument(stdout);
  if (!isObj(doc)) throw new CliReportedError("gemini printed no JSON object");
  if (doc.error !== undefined && doc.error !== null) {
    throw new CliReportedError(`gemini reported an error: ${errorText(doc.error) ?? "unknown"}`);
  }
  if (typeof doc.response !== "string") throw new CliReportedError("gemini printed no response");
  let usage;
  let model;
  const models = isObj(doc.stats) && isObj(doc.stats.models) ? doc.stats.models : {};
  let inTok = 0, outTok = 0, cached = 0, thoughts = 0, total = 0, best = -1;
  for (const [name, m] of Object.entries(models)) {
    if (!isObj(m) || !isObj(m.tokens)) continue;
    const t = m.tokens;
    inTok += num(t.input) ?? num(t.prompt) ?? 0;
    outTok += num(t.candidates) ?? 0;
    cached += num(t.cached) ?? 0;
    thoughts += num(t.thoughts) ?? 0;
    total += num(t.total) ?? 0;
    const isMain = isObj(m.roles) && "main" in m.roles;
    const size = (num(t.total) ?? 0) + (isMain ? Number.MAX_SAFE_INTEGER / 2 : 0);
    if (size > best) {
      best = size;
      model = name;
    }
  }
  if (Object.keys(models).length) {
    usage = compact({
      input_tokens: inTok,
      output_tokens: outTok,
      cached_input_tokens: cached,
      reasoning_tokens: thoughts,
      total_tokens: total,
    });
  }
  return answer({ text: doc.response, session_id: str(doc.session_id), model, usage });
}

export function parseAgy(stdout) {
  const doc = parseJsonDocument(stdout);
  if (!isObj(doc)) throw new CliReportedError("agy printed no JSON object");
  const status = str(doc.status);
  if (status && status !== "SUCCESS") {
    throw new CliReportedError(`agy reported ${status}: ${(errorText(doc.error) ?? str(doc.response) ?? "").slice(0, 400)}`);
  }
  if (typeof doc.response !== "string") throw new CliReportedError("agy printed no response");
  const u = isObj(doc.usage) ? doc.usage : {};
  return answer({
    text: doc.response.replace(/\n+$/, ""),
    session_id: str(doc.conversation_id),
    usage: compact({
      input_tokens: num(u.input_tokens),
      output_tokens: num(u.output_tokens),
      cached_input_tokens: num(u.cache_read_tokens),
      reasoning_tokens: num(u.thinking_tokens),
      total_tokens: num(u.total_tokens),
    }),
  });
}

export function parseOpencode(stdout) {
  const events = parseJsonLines(stdout);
  let session;
  const texts = [];
  let inTok, outTok, reasoning, cached, cost;
  const add = (a, b) => (b === undefined ? a : (a ?? 0) + b);
  for (const e of events) {
    session = str(e.sessionID) ?? (isObj(e.part) ? str(e.part.sessionID) : undefined) ?? session;
    if (e.type === "error") throw new CliReportedError(`opencode reported an error: ${errorText(e.error) ?? "unknown"}`);
    if (!isObj(e.part)) continue;
    if (e.type === "text" && typeof e.part.text === "string") texts.push(e.part.text);
    if (e.type === "step_finish") {
      const t = isObj(e.part.tokens) ? e.part.tokens : {};
      inTok = add(inTok, num(t.input));
      outTok = add(outTok, num(t.output));
      reasoning = add(reasoning, num(t.reasoning));
      cached = add(cached, isObj(t.cache) ? num(t.cache.read) : undefined);
      cost = add(cost, num(e.part.cost));
    }
  }
  if (!events.length) throw new CliReportedError("opencode printed no events");
  return answer({
    text: texts.join(""),
    session_id: session,
    cost_usd: cost,
    usage: compact({ input_tokens: inTok, output_tokens: outTok, reasoning_tokens: reasoning, cached_input_tokens: cached }),
  });
}

export function parseCopilot(stdout) {
  const events = parseJsonLines(stdout);
  const texts = [];
  let model, session, premium, aiCredits, inTok, cachedTok, sawResult = false;
  for (const e of events) {
    const data = isObj(e.data) ? e.data : {};
    if (e.type === "assistant.message") {
      const content = str(data.content);
      if (content) texts.push(content);
      model = str(data.model) ?? model;
    } else if (e.type === "session.usage_checkpoint") {
      const nano = num(data.totalNanoAiu);
      if (nano !== undefined) aiCredits = Math.round((nano / 1e9) * 1e4) / 1e4;
      premium = num(data.totalPremiumRequests) ?? premium;
      if (Array.isArray(data.promptCacheBreakState)) {
        let pTok = 0, cTok = 0, sawTok = false;
        for (const s of data.promptCacheBreakState) {
          if (!isObj(s) || !isObj(s.models)) continue;
          for (const m of Object.values(s.models)) {
            if (!isObj(m)) continue;
            if (num(m.prompt_tokens) !== undefined) { pTok += m.prompt_tokens; sawTok = true; }
            if (num(m.cache_read) !== undefined) { cTok += m.cache_read; sawTok = true; }
          }
        }
        if (sawTok) { inTok = pTok; cachedTok = cTok; }
      }
    } else if (e.type === "session.error" || e.type === "error") {
      throw new CliReportedError(`copilot reported an error: ${errorText(data.message) ?? errorText(e.error) ?? "unknown"}`);
    } else if (e.type === "result") {
      sawResult = true;
      session = str(e.sessionId) ?? session;
      if (isObj(e.usage)) premium = num(e.usage.premiumRequests) ?? premium;
      const code = num(e.exitCode);
      if (code !== undefined && code !== 0) throw new CliReportedError(`copilot finished with exit code ${code}`);
    }
  }
  if (!texts.length && !sawResult) throw new CliReportedError("copilot printed no answer");
  return answer({
    text: texts[texts.length - 1] ?? "",
    session_id: session,
    model,
    usage: compact({
      premium_requests: premium,
      ai_credits: aiCredits,
      input_tokens: inTok,
      cached_input_tokens: cachedTok,
    }),
  });
}

// grok `--output-format json` prints one object {text, sessionId, stopReason, requestId, thought,
// usage?, total_cost_usd?, num_turns?, modelUsage?} or {type:"error", message}.
export function parseGrok(stdout) {
  const lines = String(stdout ?? "").trim().split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  for (const candidate of [...lines].reverse().concat(String(stdout ?? "").trim())) {
    let doc;
    try {
      doc = JSON.parse(candidate);
    } catch {
      continue;
    }
    if (!isObj(doc)) continue;
    if (doc.type === "error") throw new CliReportedError(`grok reported an error: ${str(doc.message) ?? "unknown"}`);
    const u = isObj(doc.usage) ? doc.usage : {};
    return answer({
      text: typeof doc.text === "string" ? doc.text : "",
      session_id: str(doc.sessionId),
      model: str(doc.model) ?? modelFromUsage(doc.modelUsage),
      stop_reason: str(doc.stopReason),
      cost_usd: num(doc.total_cost_usd),
      usage: compact({
        input_tokens: num(u.input_tokens),
        output_tokens: num(u.output_tokens),
        cached_input_tokens: num(u.cache_read_input_tokens),
        reasoning_tokens: num(u.reasoning_tokens),
        total_tokens: num(u.total_tokens),
      }),
    });
  }
  throw new CliReportedError(`grok printed no JSON answer: ${String(stdout ?? "").slice(0, 200) || "(nothing)"}`);
}

// vibe `--output json`: one array of history entries (camelCase) [vibe src 3.1.5].
// Answer = text blocks of completed, committed assistant `message` entries.
export function parseVibe(stdout) {
  const doc = parseJsonDocument(stdout);
  const entries = Array.isArray(doc) ? doc.filter(isObj) : isObj(doc) ? [doc] : [];
  if (!entries.length) throw new CliReportedError("vibe printed no history");
  const byId = new Map();
  for (const e of entries) byId.set(e.id ?? byId.size, e); // later copies of an entry win
  const texts = [];
  let session;
  for (const e of byId.values()) {
    session = str(e.sessionId) ?? session;
    if (e.type === "notice" && e.level === "error") throw new CliReportedError(`vibe reported an error: ${str(e.message) ?? "unknown"}`);
    if (e.type !== "message" || e.role !== "assistant") continue;
    if (e.generationStatus && e.generationStatus !== "completed") continue;
    if (isObj(e.outcome) && e.outcome.type === "discarded") continue;
    const blocks = Array.isArray(e.content) ? e.content : [e.content];
    const t = blocks.map((b) => (typeof b === "string" ? b : isObj(b) && b.type === "text" ? b.text ?? "" : "")).join("");
    if (t) texts.push(t);
  }
  return answer({ text: texts[texts.length - 1] ?? "", session_id: session });
}

// vibe --output-dir <dir> writes export.json (snake_case) with usage, cost, outcome.
export function collectVibeExport(exp) {
  if (!isObj(exp)) return {};
  const u = isObj(exp.usage) ? exp.usage : {};
  return compact({
    session_id: str(exp.session_id),
    stop_reason: str(exp.stop_reason) ?? str(exp.outcome),
    cost_usd: num(exp.cost_usd),
    usage: compact({
      input_tokens: num(u.input_tokens),
      output_tokens: num(u.output_tokens),
      cached_input_tokens: num(u.cached_input_tokens),
      total_tokens: num(u.total_tokens),
    }),
  });
}

// goose `--output-format json`: {messages:[Message], metadata:{total_tokens, status}} [goose src v1.30].
// No session id or cost; errors go to stderr.
export function parseGoose(stdout) {
  const doc = parseJsonDocument(stdout);
  if (!isObj(doc) || !Array.isArray(doc.messages)) throw new CliReportedError("goose printed no messages");
  const last = [...doc.messages].reverse().find((m) => isObj(m) && m.role === "assistant");
  const blocks = last && Array.isArray(last.content) ? last.content : [];
  const text = blocks.map((b) => (isObj(b) && b.type === "text" ? b.text ?? "" : "")).join("");
  const md = isObj(doc.metadata) ? doc.metadata : {};
  // Live (goose 1.30, claude-code provider not logged in): status "completed", 0 tokens, no assistant message.
  if (!last) throw new CliReportedError(`goose returned no assistant message (status ${md.status ?? "unknown"}, ${num(md.total_tokens) ?? 0} tokens): its configured provider likely failed`);
  return answer({ text, usage: compact({ total_tokens: num(md.total_tokens) }) });
}

// hermes `--format stream-json`: NDJSON system/text/result; result has text, tokens, exit_code [live v0.23.1].
export function parseHermes(stdout) {
  const events = parseJsonLines(stdout);
  const res = [...events].reverse().find((e) => e.type === "result");
  if (!res) throw new CliReportedError("hermes printed no result event");
  const t = isObj(res.tokens) ? res.tokens : {};
  const exitCode = num(res.exit_code);
  const err = errorText(res.error);
  const hasErr = Boolean(err?.trim()) || isObj(res.error) || res.error === true || (exitCode !== undefined && exitCode !== 0);
  if (hasErr) {
    throw new CliReportedError(`hermes reported an error: ${err || str(res.text)?.slice(0, 400) || (exitCode ? `exit ${exitCode}` : "unknown")}`);
  }
  const streamed = events.filter((e) => e.type === "text").map((e) => e.text ?? "").join("");
  const text = typeof res.text === "string" && res.text.length > 0 ? res.text : streamed;
  return answer({ text, session_id: str(res.session_id), usage: compact({ input_tokens: num(t.input), output_tokens: num(t.output), cached_input_tokens: num(t.cache_read), total_tokens: num(t.total) }) });
}

// cline `--json`: NDJSON with run_start{sessionId, modelId}, agent_event, run_aborted,
// run_result{text, finishReason, model, usage/aggregateUsage{inputTokens,outputTokens,cacheReadTokens,totalCost}}.
export function parseCline(stdout) {
  let events = parseJsonLines(stdout);
  if (!events.length) {
    const doc = parseJsonDocument(stdout);
    events = Array.isArray(doc) ? doc.filter(isObj) : isObj(doc) ? [doc] : [];
  }
  if (!events.length) throw new CliReportedError("cline printed no events");
  let session, model, text, stopReason, cost, usage;
  for (const e of events) {
    session = str(e.sessionId) ?? str(e.session_id) ?? session;
    if (e.type === "run_start") {
      model = str(e.modelId) ?? str(e.model) ?? model;
    } else if (e.type === "error") {
      throw new CliReportedError(`cline reported an error: ${errorText(e.error) ?? errorText(e.message) ?? "unknown"}`);
    } else if (e.type === "run_aborted") {
      throw new CliReportedError(`cline aborted: ${str(e.message) ?? str(e.reason) ?? "aborted"}`);
    } else if (e.type === "agent_event" && isObj(e.event) && e.event.type === "error") {
      throw new CliReportedError(`cline reported an error: ${errorText(e.event.error) ?? errorText(e.event.message) ?? "unknown"}`);
    } else if (e.type === "run_result") {
      const r = isObj(e.run_result) ? e.run_result : e;
      if (typeof r.text === "string" && r.text.length > 0) text = r.text;
      else if (typeof e.text === "string" && e.text.length > 0) text = e.text;
      model = str(r.model) ?? model;
      stopReason = str(r.finishReason) ?? str(r.stop_reason) ?? stopReason;
      const u = isObj(r.aggregateUsage) ? r.aggregateUsage : isObj(r.usage) ? r.usage : isObj(e.usage) ? e.usage : null;
      if (u) {
        cost = num(u.totalCost) ?? num(r.totalCost) ?? num(r.cost_usd) ?? cost;
        usage = compact({
          input_tokens: num(u.inputTokens) ?? num(u.input_tokens),
          output_tokens: num(u.outputTokens) ?? num(u.output_tokens),
          cached_input_tokens: num(u.cacheReadTokens) ?? num(u.cache_read_tokens),
          total_tokens: num(u.totalTokens) ?? num(u.total_tokens),
        }) ?? usage;
      }
      if (stopReason === "aborted" && !text) throw new CliReportedError("cline run aborted");
    }
  }
  return answer({ text: text ?? "", session_id: session, model, cost_usd: cost, stop_reason: stopReason, usage });
}

// pi `--mode json`: JSONL with session{id}, message_update{usage}, message_end{message},
// auto_retry_end{finalError}, agent_settled{aborted}, assistantMessageEvent{type:"error"}.
export function parsePi(stdout) {
  const events = parseJsonLines(stdout);
  if (!events.length) throw new CliReportedError("pi printed no events");
  let session, model, stopReason, cost, usage;
  let pendingError = null;
  const texts = [];
  const readUsage = (u) => {
    if (!isObj(u)) return;
    const c = isObj(u.cost) ? num(u.cost.total) : num(u.cost);
    if (c !== undefined) cost = c;
    usage = compact({
      input_tokens: num(u.input) ?? num(u.input_tokens),
      output_tokens: num(u.output) ?? num(u.output_tokens),
      cached_input_tokens: num(u.cacheRead) ?? num(u.cache_read_input_tokens),
      total_tokens: num(u.totalTokens) ?? num(u.total_tokens),
    }) ?? usage;
  };
  for (const e of events) {
    if (e.type === "session") session = str(e.id) ?? session;
    else if (e.type === "error") throw new CliReportedError(`pi reported an error: ${errorText(e.error) ?? errorText(e.message) ?? "unknown"}`);
    else if (isObj(e.assistantMessageEvent) && e.assistantMessageEvent.type === "error") {
      pendingError = errorText(e.assistantMessageEvent.error) ?? errorText(e.assistantMessageEvent.message) ?? "unknown";
    } else if (e.type === "auto_retry_end") {
      if (e.finalError || e.success === false) {
        throw new CliReportedError(`pi reported an error: ${errorText(e.finalError) ?? pendingError ?? "retry failed"}`);
      }
      pendingError = null;
    } else if (e.type === "agent_settled" && e.aborted) {
      throw new CliReportedError(`pi aborted: ${errorText(e.reason) ?? errorText(e.error) ?? "aborted"}`);
    }
    if (e.type === "message_update") readUsage(e.usage);
    if (e.type === "message_end" && isObj(e.message)) {
      const m = e.message;
      readUsage(m.usage);
      if (m.stopReason === "error") {
        pendingError = errorText(m.errorMessage) ?? errorText(m.error) ?? "message error";
      } else if (m.role === "assistant") {
        model = str(m.model) ?? model;
        stopReason = str(m.stopReason) ?? stopReason;
        const t = typeof m.content === "string"
          ? m.content
          : Array.isArray(m.content)
            ? m.content.map((b) => (typeof b === "string" ? b : isObj(b) && b.type === "text" ? b.text ?? "" : "")).join("")
            : "";
        if (t) {
          texts.push(t);
          pendingError = null;
        }
      }
    }
  }
  if (pendingError !== null) throw new CliReportedError(`pi reported an error: ${pendingError}`);
  return answer({ text: texts[texts.length - 1] ?? "", session_id: session, model, cost_usd: cost, stop_reason: stopReason, usage });
}

/** agy usage --json -> {groups:[{name, buckets:[{id, window, remaining_percent, resets_at}]}]}; no identity fields. */
export function readAgyUsage(stdout) {
  const doc = parseJsonDocument(stdout);
  if (!isObj(doc)) throw new CliReportedError("agy usage printed no JSON");
  const status = str(doc.status);
  if (status && status !== "SUCCESS") {
    throw new CliReportedError(`agy usage reported ${status}: ${errorText(doc.error) ?? "unknown"}`);
  }
  const groups = isObj(doc.command) && isObj(doc.command.data) && Array.isArray(doc.command.data.groups)
    ? doc.command.data.groups
    : null;
  if (!groups) throw new CliReportedError("agy usage printed no quota groups");
  return {
    groups: groups.filter(isObj).map((g) => ({
      name: str(g.name) ?? "unknown",
      buckets: (Array.isArray(g.buckets) ? g.buckets : []).filter(isObj).map((b) => {
        const frac = num(b.remaining_fraction);
        return compact({
          id: str(b.id),
          window: str(b.window),
          remaining_percent: frac !== undefined ? Math.round(frac * 1000) / 10 : undefined,
          resets_at: str(b.reset_time),
        });
      }).filter(Boolean),
    })),
  };
}

// Copilot remaining quota: `gh api /copilot_internal/user` (the endpoint Copilot clients use;
// undocumented, may change). Keeps only plan, reset date and per-quota counts: never login or email.
/** hermes usage --json -> {provider, plan, windows:[{label, used_percent, resets_at}]}; no identity fields. */
export function readHermesUsage(stdout) {
  const d = JSON.parse(stdout);
  if (d.unavailable_reason) throw new Error(`hermes usage: ${d.unavailable_reason}`);
  return {
    provider: d.provider ?? null,
    plan: d.plan ?? null,
    windows: (d.windows || []).map((w) => ({ label: w.label, used_percent: w.used_percent, resets_at: w.resets_at ?? null })),
  };
}

export function readCopilotQuota(stdout) {
  const doc = parseJsonDocument(stdout);
  if (!isObj(doc)) throw new CliReportedError("gh printed no JSON");
  const snaps = isObj(doc.quota_snapshots) ? doc.quota_snapshots : {};
  const quotas = {};
  for (const [k, q] of Object.entries(snaps)) {
    if (!isObj(q)) continue;
    quotas[k] = q.unlimited
      ? { unlimited: true }
      : compact({
          remaining: num(q.remaining) ?? num(q.quota_remaining),
          entitlement: num(q.entitlement),
          used: num(q.credits_used),
          percent_remaining: num(q.percent_remaining),
          overage_permitted: typeof q.overage_permitted === "boolean" ? q.overage_permitted : undefined,
          overage_used: num(q.overage_count),
        });
  }
  return compact({ plan: str(doc.copilot_plan) ?? str(doc.access_type_sku), resets: str(doc.quota_reset_date) ?? str(doc.quota_reset_date_utc), quotas });
}

// Plain-text CLIs: the answer is stdout.
const ANSI_RE = /\x1b\[[0-?]*[ -\/]*[@-~]|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)|\x1b[@-Z\\-_]/g;

export function parseText(name) {
  return (stdout) => {
    // Some CLIs (ollama) emit terminal control codes even into a pipe: drop them.
    const text = String(stdout ?? "").replace(ANSI_RE, "").replace(/\s+$/, "");
    if (!text.trim()) throw new CliReportedError(`${name} printed nothing`);
    return answer({ text });
  };
}

// Tolerant fallback reader for CLIs without a dedicated JSON parser.
// Scans all JSON objects (document or JSON-lines), aggregating metadata across events.
const TEXT_KEYS = ["response", "result", "text", "output", "final_response", "content", "message", "answer", "run_result"];
export function parseGeneric(name) {
  return (stdout) => {
    let docs = [];
    try {
      const d = parseJsonDocument(stdout);
      docs = Array.isArray(d) ? d.filter(isObj) : isObj(d) ? [d] : [];
    } catch {
      docs = parseJsonLines(stdout);
    }
    if (!docs.length) throw new CliReportedError(`${name} printed no JSON`);
    for (const d of docs) {
      if (d.type === "error" || d.is_error === true || (d.error && !d.response && !d.result)) {
        const msg = errorText(d.error) ?? errorText(d.message) ?? (d.is_error === true ? str(d.result) : undefined) ?? "unknown";
        throw new CliReportedError(`${name} reported an error: ${msg}`);
      }
    }
    const pickText = (d) => {
      for (const k of TEXT_KEYS) {
        if (typeof d[k] === "string" && d[k].length > 0) return d[k];
        if (isObj(d[k]) && typeof d[k].content === "string" && d[k].content.length > 0) return d[k].content;
        if (isObj(d[k]) && typeof d[k].text === "string" && d[k].text.length > 0) return d[k].text;
        if (isObj(d[k]) && Array.isArray(d[k].content)) {
          const t = d[k].content.map((c) => (isObj(c) && typeof c.text === "string" ? c.text : "")).join("");
          if (t) return t;
        }
      }
      if (Array.isArray(d.messages)) {
        const last = [...d.messages].reverse().find((m) => isObj(m) && (m.role === "assistant" || m.role === "agent"));
        if (last) {
          if (typeof last.content === "string" && last.content.length > 0) return last.content;
          if (Array.isArray(last.content)) {
            const t = last.content.map((c) => (isObj(c) ? c.text ?? "" : String(c))).join("");
            if (t) return t;
          }
        }
      }
      return undefined;
    };
    let text, session, model, cost, usage;
    for (const d of [...docs].reverse()) {
      text = pickText(d);
      if (text !== undefined) break;
    }
    for (const d of docs) {
      session = str(d.session_id) ?? str(d.sessionId) ?? session;
      model = str(d.model) ?? model;
      cost = num(d.cost) ?? num(d.total_cost_usd) ?? num(d.cost_usd) ?? cost;
      const u = isObj(d.usage) ? d.usage : isObj(d.stats) ? d.stats : null;
      if (u) {
        usage = compact({
          input_tokens: num(u.input_tokens) ?? num(u.prompt_tokens) ?? num(u.inputTokens),
          output_tokens: num(u.output_tokens) ?? num(u.completion_tokens) ?? num(u.outputTokens),
          total_tokens: num(u.total_tokens) ?? num(u.totalTokens),
        }) ?? usage;
      }
    }
    return answer({ text: text ?? "", session_id: session, model, cost_usd: cost, usage });
  };
}

// ---------- login / version readers ----------
export function readClaudeLogin(stdout) {
  try {
    const doc = parseJsonDocument(stdout);
    return isObj(doc) && typeof doc.loggedIn === "boolean" ? doc.loggedIn : null;
  } catch {
    return null;
  }
}
export function readCodexLogin(stdout, stderr, code) {
  const out = `${stdout}\n${stderr}`;
  if (/not logged in/i.test(out)) return false;
  if (code === 0 && /logged in/i.test(out)) return true;
  return null;
}
export function readDevinLogin(stdout, stderr, code) {
  const out = `${stdout}\n${stderr}`;
  if (/not logged in|unauthenticated|no credentials/i.test(out)) return false;
  if (code === 0 && /logged in/i.test(out)) return true;
  return null;
}
export function readOpencodeLogin(stdout, _stderr, code) {
  if (code !== 0) return null;
  try {
    const doc = parseJsonDocument(stdout);
    if (!Array.isArray(doc)) return null;
    return doc.some((p) => isObj(p) && Array.isArray(p.connections) && p.connections.length > 0);
  } catch {
    return null;
  }
}
export function readVersion(stdout, stderr = "") {
  const m = `${stdout}\n${stderr}`.match(/\bv?(\d+\.\d+(?:\.\d+)?(?:[-+][0-9A-Za-z.-]+)?)/);
  return m?.[1] ?? null;
}

const glued = (flag, v, name = "value") => {
  const c = checkValue(name, v);
  return c ? [`${flag}=${c}`] : [];
};

// ---------- specs ----------
// args({prompt, model, effort, mode, scratch, cwd, budgetUsd, maxTurns}) -> argv
// modes[m]: extra flags for that mode, or null when unverified / unsupported.
// help: [[argv, [flags that must appear]]] — `any-agent doctor` checks these to catch flag drift.

export const CLIS = {
  claude: {
    id: "claude",
    label: "Claude Code",
    vendor: "Anthropic",
    modes: {
      chat: ["--restricted", "--tools", "", "--strict-mcp-config"],
      read: ["--permission-mode", "plan"],
      write: ["--permission-mode", "acceptEdits"],
      yolo: ["--dangerously-skip-permissions"],
    },
    args: (o) => [
      "-p",
      "--output-format",
      "json",
      ...o.modeFlags,
      ...glued("--model", o.model, "model"),
      ...glued("--effort", o.effort, "effort"),
      ...(o.budgetUsd ? [`--max-budget-usd=${Number(o.budgetUsd)}`] : []),
      "--",
      o.prompt,
    ],
    parse: parseClaude,
    login: { args: ["auth", "status"], read: (out) => readClaudeLogin(out) },
    help: [[["--help"], ["--output-format", "--permission-mode", "--restricted", "--tools", "--strict-mcp-config", "--effort", "--max-budget-usd"]]],
    selfEnv: ["CLAUDECODE"],
    resume: (id) => [`--resume=${id}`],
  },
  codex: {
    id: "codex",
    label: "OpenAI Codex CLI",
    vendor: "OpenAI",
    modes: {
      chat: ["--sandbox", "read-only"],
      read: ["--sandbox", "read-only"],
      write: ["--sandbox", "workspace-write"],
      yolo: ["--dangerously-bypass-approvals-and-sandbox"],
    },
    args: (o) => [
      "exec",
      "--json",
      // codex refuses a non-git cwd without this. Read-only modes cannot change anything, so always skip;
      // write/yolo keep the check (git is the undo) except in our own scratch dir.
      ...(o.scratch || o.mode === "chat" || o.mode === "read" ? ["--skip-git-repo-check"] : []),
      ...o.modeFlags,
      ...glued("--model", o.model, "model"),
      ...(checkValue("effort", o.effort) ? ["-c", `model_reasoning_effort=${o.effort}`] : []),
      "--",
      o.prompt,
    ],
    parse: parseCodex,
    login: { args: ["login", "status"], read: readCodexLogin },
    help: [[["exec", "--help"], ["--json", "--sandbox", "--skip-git-repo-check", "--dangerously-bypass-approvals-and-sandbox", "--image"]]],
    selfEnv: ["CODEX_SANDBOX", "CODEX_THREAD_ID"],
    // `codex exec [opts] resume <id> -- <prompt>`: sandbox/json/image flags must come before `resume` [research/codex.md].
    resume: true,
    resumeArgs: (args, id, _o, imageFlags = []) => {
      const i = args.indexOf("--");
      return [...args.slice(0, i), ...imageFlags, "resume", id, ...args.slice(i)];
    },
    image: (p) => [`--image=${p}`],
  },
  gemini: {
    id: "gemini",
    label: "Gemini CLI",
    vendor: "Google",
    modes: {
      chat: ["--approval-mode", "plan"],
      read: ["--approval-mode", "plan"],
      write: ["--approval-mode", "auto_edit"],
      yolo: ["--approval-mode", "yolo"],
    },
    args: (o) => [
      `--prompt=${o.prompt}`,
      "--output-format",
      "json",
      ...o.modeFlags,
      ...(o.scratch ? ["--skip-trust"] : []),
      ...glued("--model", o.model, "model"),
    ],
    parse: parseGemini,
    help: [[["--help"], ["--approval-mode", "--skip-trust", "--output-format"]]],
    selfEnv: ["GEMINI_CLI"],
  },
  agy: {
    id: "agy",
    label: "Google Antigravity CLI",
    vendor: "Google",
    modes: {
      chat: ["--mode", "plan", "--disable-slash-commands"],
      read: ["--mode", "plan", "--disable-slash-commands"],
      write: ["--mode", "accept-edits"],
      yolo: ["--dangerously-skip-permissions"],
    },
    args: (o) => [
      `-p=${o.prompt}`,
      "--output-format",
      "json",
      ...o.modeFlags,
      ...glued("--model", o.model, "model"),
      ...glued("--effort", o.effort, "effort"),
    ],
    parse: parseAgy,
    models: ["models"],
    quota: { bin: "agy", args: ["usage", "--json"], read: readAgyUsage },
    help: [[["--help"], ["--mode", "--disable-slash-commands", "--output-format", "--effort", "--dangerously-skip-permissions"]]],
    resume: (id) => [`--resume=${id}`],
  },
  grok: {
    id: "grok",
    label: "Grok Build CLI",
    vendor: "xAI",
    modes: {
      // Sandbox is off by default and on macOS never blocks network [research/grok.md]; plan mode is the read-only gate.
      chat: ["--permission-mode", "plan", "--sandbox", "read-only", "--no-subagents", "--disable-web-search", "--no-memory"],
      read: ["--permission-mode", "plan", "--sandbox", "read-only", "--no-memory"],
      write: ["--permission-mode", "acceptEdits", "--sandbox", "workspace"],
      yolo: ["--always-approve"],
    },
    env: () => ({ RUST_LOG: "off" }),
    args: (o) => [
      `--single=${o.prompt}`,
      "--output-format",
      "json",
      "--no-alt-screen",
      ...o.modeFlags,
      ...glued("--model", o.model, "model"),
      ...glued("--reasoning-effort", o.effort, "effort"),
      ...(o.maxTurns ? [`--max-turns=${Number(o.maxTurns)}`] : []),
    ],
    parse: parseGrok,
    models: ["models"],
    help: [[["--help"], ["--single", "--output-format", "--sandbox", "--permission-mode", "--no-alt-screen", "--always-approve", "--reasoning-effort", "--max-turns", "--no-memory"]]],
    defaultEffort: "low",
    resume: (id) => [`--resume=${id}`],
  },
  vibe: {
    id: "vibe",
    label: "Mistral Vibe",
    vendor: "Mistral AI",
    modes: {
      // Headless `--enabled-tools` disables every other tool (live-tested vibe 3.1.5; `explore` is a
      // subagent and is refused as --agent). chat keeps only the harmless todo tool; read only read_file
      // (vibe has no grep tool: search goes through bash, which would run anything).
      chat: ["--enabled-tools=todo"],
      read: ["--enabled-tools=read_file"],
      write: ["--approval-policy", "accept-edits"],
      yolo: ["--auto-approve"],
    },
    outDir: true, // usage and cost only land in <dir>/export.json
    args: (o) => [
      `--prompt=${o.prompt}`,
      "--output",
      "json",
      `--output-dir=${o.outDir}`,
      ...o.modeFlags,
      ...(o.scratch ? ["--trust"] : []),
      ...glued("--model", o.model, "model"),
      ...glued("--thinking", o.effort, "effort"),
      ...(o.budgetUsd ? [`--max-price=${Number(o.budgetUsd)}`] : []),
      ...(o.maxTurns ? [`--max-turns=${Number(o.maxTurns)}`] : []),
    ],
    parse: parseVibe,
    collect: collectVibeExport,
    exitCodes: { 1: "could not start", 2: "API or runtime failure", 3: "stopped by a limit (turns, price, time) or refusal", 4: "aborted" },
    help: [[["--help"], ["--prompt", "--output", "--output-dir", "--enabled-tools", "--approval-policy", "--auto-approve", "--max-price", "--max-turns", "--thinking", "--trust"]]],
    resume: (id) => [`--resume=${id}`],
  },
  opencode: {
    id: "opencode",
    label: "opencode",
    vendor: "provider configured in opencode",
    modes: {
      // `plan` denies edits but still runs bash (research/opencode.md), so it is NOT read-only.
      // chat/read stay unverified until we find a hard tool deny for headless runs.
      chat: null,
      read: null,
      write: ["--agent", "build"],
      yolo: ["--agent", "build", "--auto"],
    },
    args: (o) => ["run", "--format", "json", "--archived", ...o.modeFlags, ...glued("--model", o.model, "model"), "--", o.prompt],
    parse: parseOpencode,
    login: { args: ["auth", "list", "--format", "json"], read: readOpencodeLogin },
    models: ["models"],
    help: [[["run", "--help"], ["--format", "--agent", "--model", "--auto", "--archived"]]],
    resume: (id) => [`--session=${id}`],
    image: (p) => [`--file=${p}`],
  },
  goose: {
    id: "goose",
    label: "goose",
    vendor: "provider configured in goose",
    // Mode is the GOOSE_MODE env var, and its DEFAULT is auto (full autonomy). Always set it.
    // chat = no tools [goose src v1.30] + --no-profile skips default extensions.
    modes: { chat: ["--no-profile"], read: null, write: null, yolo: [] },
    env: (mode) => ({ GOOSE_MODE: mode === "yolo" ? "auto" : "chat", GOOSE_DISABLE_SESSION_NAMING: "true" }),
    args: (o) => [
      "run",
      `--text=${o.prompt}`,
      "--output-format",
      "json",
      "--no-session",
      "--quiet",
      ...o.modeFlags,
      ...glued("--model", o.model, "model"),
      ...(o.maxTurns ? [`--max-turns=${Number(o.maxTurns)}`] : []),
    ],
    parse: parseGoose,
    help: [[["run", "--help"], ["--text", "--output-format", "--no-session", "--quiet", "--max-turns", "--no-profile"]]],
  },
  copilot: {
    id: "copilot",
    label: "GitHub Copilot CLI",
    vendor: "GitHub",
    modes: {
      // Non-interactive: a tool that is not allowed is denied, so "no allow flags" = read-ish.
      chat: ["--disable-builtin-mcps"],
      read: ["--allow-tool=read"],
      write: ["--allow-tool=write"],
      yolo: ["--allow-all"],
    },
    // --no-ask-user: never stall on a clarifying question in headless runs (research/copilot.md).
    args: (o) => [
      `--prompt=${o.prompt}`, "--output-format", "json", "--no-ask-user", ...o.modeFlags,
      ...(o.scratch ? ["--trust-folder"] : []),
      ...glued("--model", o.model, "model"), ...glued("--reasoning-effort", o.effort, "effort"),
    ],
    parse: parseCopilot,
    help: [[["--help"], ["--prompt", "--output-format", "--no-ask-user", "--reasoning-effort", "--disable-builtin-mcps", "--allow-tool", "--allow-all", "--attachment", "--trust-folder"]]],
    // Remaining premium requests, via the GitHub CLI's own login (any-agent never reads tokens).
    quota: { bin: "gh", args: ["api", "/copilot_internal/user"], read: readCopilotQuota },
    resume: (id) => [`--resume=${id}`],
    image: (p) => [`--attachment=${p}`],
  },

  // ---------- docs-only specs (research/others.md, research/<id>.json, Nov 2026) ----------
  // `source: "docs"`: argv comes from vendor docs, not a local --help. The runtime runs
  // `help` first and refuses the call if any listed flag is missing from the local CLI.
  // Output parsing is tolerant (parseGeneric) until a live sample is captured.
  "cursor-agent": {
    id: "cursor-agent", label: "Cursor CLI", vendor: "Cursor", source: "docs",
    // --mode ask = read-only Q&A [cursor docs]. No edit-only headless flag: write stays null.
    modes: { chat: ["--mode", "ask"], read: ["--mode", "ask"], write: null, yolo: ["--force"] },
    args: (o) => ["-p", "--output-format", "json", ...(o.scratch ? ["--trust"] : []), ...o.modeFlags, ...glued("--model", o.model, "model"), "--", o.prompt],
    parse: parseClaudeResult("cursor-agent"),
    models: ["models"],
    help: [[["--help"], ["--print", "--output-format", "--trust", "--mode", "--force"]]],
  },
  qwen: {
    id: "qwen", label: "Qwen Code", vendor: "Alibaba (Qwen)", source: "docs",
    // Gemini CLI fork: same approval modes [qwen docs].
    modes: {
      chat: ["--approval-mode", "plan"], read: ["--approval-mode", "plan"],
      write: ["--approval-mode", "auto-edit"], yolo: ["--approval-mode", "yolo"],
    },
    args: (o) => [
      `--prompt=${o.prompt}`, "--output-format", "json", ...o.modeFlags,
      ...glued("--model", o.model, "model"),
      ...(o.maxTurns ? [`--max-session-turns=${Number(o.maxTurns)}`] : []),
    ],
    parse: parseClaudeResult("qwen"),
    help: [[["--help"], ["--prompt", "--output-format", "--approval-mode", "--max-session-turns"]]],
    selfEnv: ["QWEN_CODE"],
  },
  droid: {
    id: "droid", label: "Factory Droid", vendor: "Factory", source: "docs",
    // `droid exec` is read-only unless --auto is given [factory docs]. --auto low = file edits only.
    modes: { chat: [], read: [], write: ["--auto", "low"], yolo: ["--skip-permissions-unsafe"] },
    args: (o) => [
      "exec", "--output-format", "json", ...o.modeFlags,
      ...glued("--model", o.model, "model"), ...glued("--reasoning-effort", o.effort, "effort"), "--", o.prompt,
    ],
    parse: parseClaudeResult("droid"),
    help: [[["exec", "--help"], ["--output-format", "--auto", "--skip-permissions-unsafe", "--reasoning-effort"]]],
  },
  cline: {
    id: "cline", label: "Cline CLI", vendor: "Cline", source: "docs",
    // Prompt runs auto-approve by default [cline docs]; no verified read-only headless gate.
    modes: { chat: null, read: null, write: null, yolo: ["--auto-approve", "true"] },
    args: (o) => ["--json", ...o.modeFlags, ...glued("--model", o.model, "model"), ...glued("--thinking", o.effort, "effort"), "--", o.prompt],
    parse: parseCline,
    help: [[["--help"], ["--json", "--auto-approve", "--thinking"]]],
  },
  kilo: {
    id: "kilo", label: "Kilo Code CLI", vendor: "Kilo Code", source: "help",
    // opencode fork [kilo run --help 7.2.14]; like opencode, plan still runs bash, so only yolo.
    modes: { chat: null, read: null, write: null, yolo: ["--auto"] },
    args: (o) => ["run", "--format", "json", ...o.modeFlags, ...glued("--model", o.model, "model"), ...glued("--variant", o.effort, "effort"), "--", o.prompt],
    parse: parseOpencode,
    models: ["models"],
    help: [[["run", "--help"], ["--format", "--auto", "--model", "--variant"]]],
    resume: (id) => [`--session=${id}`],
    image: (p) => [`--file=${p}`],
  },
  pi: {
    id: "pi", label: "pi coding agent", vendor: "pi (Mario Zechner)", source: "docs",
    // pi never asks for approval [pi docs]; only tool allowlists make it safe.
    modes: { chat: ["--no-tools"], read: ["--tools", "read,grep,find,ls"], write: null, yolo: [] },
    args: (o) => ["--mode", "json", "--no-session", ...o.modeFlags, ...glued("--model", o.model, "model"), ...glued("--thinking", o.effort, "effort"), "--", o.prompt],
    parse: parsePi,
    help: [[["--help"], ["--mode", "--no-session", "--no-tools", "--tools", "--thinking"]]],
  },
  hermes: {
    id: "hermes", label: "Hermes Agent", vendor: "Nous Research", source: "help",
    // [hermes chat --help v0.23.1, live-tested]. Without --cli it routes through the gateway
    // connection and hung for minutes off a TTY; --cli + --format stream-json answers in seconds.
    // Approval behaviour off a TTY without --yolo is unverified.
    modes: { chat: null, read: null, write: null, yolo: ["--yolo"] },
    args: (o) => [
      "chat", `--query=${o.prompt}`, "--oneshot", "--cli", "--format", "stream-json", "--source", "tool",
      ...o.modeFlags,
      ...glued("--model", o.model, "model"),
      ...glued("--reasoning", o.effort, "effort"),
      ...(o.maxTurns ? [`--max-turns=${Number(o.maxTurns)}`] : []),
    ],
    parse: parseHermes,
    help: [[["chat", "--help"], ["--query", "--oneshot", "--cli", "--format", "--yolo", "--reasoning", "--max-turns", "--source", "--no-restore-cwd"]]],
    // --resume + --no-restore-cwd works with --cli [hermes chat --help v0.23.1]; --image does not.
    resume: (id) => [`--resume=${id}`, "--no-restore-cwd"],
    // `hermes usage --json`: the configured provider's own limit windows (hermes 0.23, live 2026-11-26).
    quota: { bin: "hermes", args: ["usage", "--json"], read: readHermesUsage },
  },
  llm: {
    id: "llm", label: "llm (Simon Willison)", vendor: "any provider via plugins", source: "help",
    // Plain completion: tools only with -T, so chat is side-effect free [llm prompt --help 0.38].
    // --no-log: llm stores every prompt and answer in its logs.db by default; we never want that.
    // Local models via the llm-ollama plugin are named ollama/<model> (verified live).
    modes: { chat: [], read: null, write: null, yolo: null },
    args: (o) => ["prompt", "--no-stream", "--no-log", ...glued("--model", o.model, "model"), "--", o.prompt],
    parse: parseText("llm"),
    models: ["models"],
    image: (p) => [`--attachment=${p}`],
    help: [[["prompt", "--help"], ["--no-stream", "--no-log", "--model", "--attachment"]]],
  },
  ollama: {
    id: "ollama", label: "Ollama", vendor: "local models", source: "docs",
    // Local completion, no tools. Needs --model (a pulled model name).
    modes: { chat: [], read: null, write: null, yolo: null },
    args: (o) => {
      const m = checkValue("model", o.model);
      if (!m) throw new Error("ollama needs --model <pulled model name> (see `ollama list`)");
      return ["run", m, "--hidethinking", "--nowordwrap", "--", o.prompt];
    },
    parse: parseText("ollama"),
    models: ["list"],
    help: [[["run", "--help"], ["--hidethinking", "--nowordwrap"]]],
  },
  aider: {
    id: "aider", label: "Aider", vendor: "any provider (litellm)", source: "docs",
    // ask mode + dry run = no edits [aider docs]. --yes-always also runs suggested shell commands: yolo only.
    modes: {
      chat: ["--chat-mode", "ask", "--dry-run", "--no-auto-commits", "--no-git"],
      read: ["--chat-mode", "ask", "--dry-run", "--no-auto-commits"],
      write: null,
      yolo: ["--yes-always"],
    },
    args: (o) => [`--message=${o.prompt}`, "--no-pretty", "--no-stream", "--no-check-update", ...o.modeFlags, ...glued("--model", o.model, "model"), ...glued("--reasoning-effort", o.effort, "effort")],
    parse: parseText("aider"),
    help: [[["--help"], ["--message", "--chat-mode", "--dry-run", "--no-auto-commits", "--yes-always", "--no-pretty", "--no-stream"]]],
  },
  crush: {
    id: "crush", label: "Crush", vendor: "Charm", source: "docs",
    // `crush run` auto-approves every permission request [crush source]: yolo only.
    modes: { chat: null, read: null, write: null, yolo: [] },
    args: (o) => ["run", "--quiet", ...glued("--model", o.model, "model"), "--", o.prompt],
    parse: parseText("crush"),
    help: [[["run", "--help"], ["--quiet", "--model"]]],
  },
  devin: {
    id: "devin", label: "Devin CLI", vendor: "Cognition (ex-Windsurf)", source: "help",
    // [devin --help 3000.15.14]: auto approves read-only tools, but non-interactive refusal of writes is unverified.
    modes: { chat: null, read: null, write: ["--permission-mode", "accept-edits"], yolo: ["--permission-mode", "dangerous"] },
    args: (o) => [
      "-p", ...o.modeFlags,
      ...(o.scratch ? ["--respect-workspace-trust=false"] : []),
      ...glued("--model", o.model, "model"), "--", o.prompt,
    ],
    parse: parseText("devin"),
    login: { args: ["auth", "status"], read: readDevinLogin },
    models: ["models"],
    resume: (id) => [`--resume=${id}`],
    help: [[["--help"], ["--print", "--permission-mode", "--respect-workspace-trust", "--model", "--resume"]]],
  },
};

export const CLI_IDS = Object.keys(CLIS);

export function buildArgs(id, o) {
  const spec = CLIS[id];
  if (!spec) throw new Error(`unknown cli "${id}". Known: ${CLI_IDS.join(", ")}`);
  const mode = o.mode ?? "chat";
  if (!MODES.includes(mode)) throw new Error(`mode must be one of ${MODES.join(", ")}`);
  const modeFlags = spec.modes[mode];
  if (modeFlags === null || modeFlags === undefined) {
    throw new Error(`${id} has no verified flags for mode "${mode}". Use another mode or another cli.`);
  }
  if (typeof o.prompt !== "string" || !o.prompt.trim()) throw new Error("prompt is empty");
  for (const [k, flag] of [["budgetUsd", "--budget-usd"], ["maxTurns", "--max-turns"]]) {
    if (o[k] !== undefined && o[k] !== null && !(Number(o[k]) > 0)) throw new Error(`${flag} must be a positive number`);
  }
  // Cheap default where the CLI's own default effort is costly (grok: ~$0.06 for a one-word answer).
  const effort = o.effort ?? (spec.defaultEffort && (mode === "chat" || mode === "read") ? spec.defaultEffort : undefined);
  const args = spec.args({ ...o, effort, mode, modeFlags });
  // Validate image flags before resumeArgs so image flags are never silently dropped on resume.
  const imageFlags = [];
  for (const img of o.images ?? []) {
    if (!spec.image) throw new Error(`${spec.id} has no verified image-input flag in any-agent`);
    if (!isAbsolute(img) || /[\0\n]/.test(img)) throw new Error(`image path must be absolute: ${img}`);
    imageFlags.push(...spec.image(img));
  }
  // Extra flags (resume, images) go right before the prompt token so subcommands stay first.
  const extra = [];
  if (o.resume) {
    const sid = checkValue("session id", o.resume);
    if (!spec.resume) throw new Error(`${spec.id} has no verified resume flag in any-agent`);
    if (spec.resumeArgs) return spec.resumeArgs(args, sid, o, imageFlags);
    extra.push(...spec.resume(sid));
  }
  extra.push(...imageFlags);
  if (!extra.length) return args;
  // Where the prompt sits is read from a second build with a marker as the prompt. Searching argv
  // for the prompt text itself goes wrong for a short prompt ("json", "plan") that is also the
  // value of a flag: the extra flags would land between that flag and its value.
  const MARK = "\u0001any-agent-prompt\u0001";
  let i = spec.args({ ...o, prompt: MARK, effort, mode, modeFlags }).findIndex((a) => a.includes(MARK));
  if (i < 0 || i > args.length) i = args.length;
  if (args[i - 1] === "--") i--;
  args.splice(i, 0, ...extra);
  return args;
}

const OPTION_FLAGS = { model: "--model", effort: "--effort", budgetUsd: "--budget-usd", maxTurns: "--max-turns" };

/**
 * Options the caller set that this CLI's argv does not use (e.g. --budget-usd on a CLI
 * with no budget flag). Found by changing each value and seeing whether argv moves.
 */
export function ignoredOptions(id, o) {
  const ignored = [];
  let base;
  try {
    base = JSON.stringify(buildArgs(id, o));
  } catch {
    return ignored;
  }
  for (const [k, flag] of Object.entries(OPTION_FLAGS)) {
    if (o[k] === undefined || o[k] === null || o[k] === "") continue;
    const other = k === "model" || k === "effort" ? `zz${o[k]}`.slice(0, 100) : Number(o[k]) + 1;
    try {
      if (JSON.stringify(buildArgs(id, { ...o, [k]: other })) === base) ignored.push(flag);
    } catch {
      /* the CLI validates this value, so it is used */
    }
  }
  return ignored;
}
