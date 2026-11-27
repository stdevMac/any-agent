import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CLIS, CLI_IDS, MODES, buildArgs, checkValue, CliReportedError,
  parseClaude, parseCodex, parseGemini, parseAgy, parseOpencode, parseCopilot, parseGrok, parseGeneric,
  parseVibe, collectVibeExport, parseGoose,
} from "../plugins/any-agent/scripts/lib/registry.mjs";

const EVIL = "--dangerously-skip-permissions; rm -rf ~ $(whoami) `id`";

test("every spec has the required shape", () => {
  for (const id of CLI_IDS) {
    const s = CLIS[id];
    assert.equal(s.id, id);
    assert.equal(typeof s.args, "function");
    assert.equal(typeof s.parse, "function");
    for (const m of MODES) assert.ok(m in s.modes, `${id} lacks mode ${m}`);
  }
});

test("prompt is always one argv token, glued or after --", () => {
  for (const id of CLI_IDS) {
    for (const mode of MODES) {
      if (CLIS[id].modes[mode] === null) continue;
      const args = buildArgs(id, { prompt: EVIL, mode, scratch: true, cwd: "/tmp", model: "m1" });
      const hits = args.filter((a) => a.includes(EVIL));
      assert.equal(hits.length, 1, `${id}/${mode}: prompt must appear once`);
      const i = args.indexOf(hits[0]);
      const safe = hits[0] !== EVIL || args[i - 1] === "--";
      assert.ok(safe, `${id}/${mode}: bare prompt token must follow --; got ${JSON.stringify(args)}`);
      // the evil flag must never become its own token
      assert.ok(!args.includes("--dangerously-skip-permissions") || mode === "yolo", `${id}/${mode}: injected flag`);
    }
  }
});

test("chat mode never auto-approves", () => {
  for (const id of CLI_IDS) {
    if (CLIS[id].modes.chat === null) continue;
    const args = buildArgs(id, { prompt: "hi", mode: "chat", scratch: true, cwd: "/tmp", model: "m1" }).join(" ");
    assert.doesNotMatch(args, /dangerously|--yolo|always-approve|auto-approve|allow-all|bypass/, id);
  }
});

test("unverified modes are refused", () => {
  for (const id of CLI_IDS) {
    for (const mode of MODES) {
      if (CLIS[id].modes[mode] !== null) continue;
      assert.throws(() => buildArgs(id, { prompt: "hi", mode }), /no verified flags/);
    }
  }
});

test("empty prompt and bad mode refused", () => {
  assert.throws(() => buildArgs("claude", { prompt: "  ", mode: "chat" }));
  assert.throws(() => buildArgs("claude", { prompt: "hi", mode: "sudo" }));
});

test("model/effort values are validated", () => {
  assert.equal(checkValue("model", "gpt-5.1-codex"), "gpt-5.1-codex");
  assert.equal(checkValue("model", "openrouter/anthropic/claude@x:1"), "openrouter/anthropic/claude@x:1");
  for (const bad of ["--yolo", "a b", "x;rm", "$(id)"]) assert.throws(() => checkValue("model", bad), bad);
  assert.equal(checkValue("model", ""), undefined);
  assert.throws(() => buildArgs("codex", { prompt: "hi", mode: "chat", model: "--dangerously-bypass-approvals-and-sandbox" }));
});

test("claude parser", () => {
  const r = parseClaude(JSON.stringify({ type: "result", subtype: "success", result: "ok", session_id: "s1", total_cost_usd: 0.01, usage: { input_tokens: 3, output_tokens: 2 } }));
  assert.equal(r.text, "ok");
  assert.equal(r.cost_usd, 0.01);
  assert.equal(r.usage.input_tokens, 3);
  assert.throws(() => parseClaude(JSON.stringify({ type: "result", subtype: "error_max_turns", is_error: true, result: "" })), CliReportedError);
});

test("codex parser keeps the last message and rate limits", () => {
  const lines = [
    { type: "thread.started", thread_id: "t1" },
    { type: "item.completed", item: { type: "agent_message", text: "first" } },
    { type: "item.completed", item: { type: "agent_message", text: "final" } },
    { type: "turn.completed", usage: { input_tokens: 10, output_tokens: 5 }, rate_limits: { primary: { used_percent: 12 } } },
  ].map((x) => JSON.stringify(x)).join("\n");
  const r = parseCodex(lines);
  assert.equal(r.text, "final");
  assert.equal(r.session_id, "t1");
  assert.equal(r.rate_limits.primary.used_percent, 12);
  assert.throws(() => parseCodex(JSON.stringify({ type: "turn.failed", error: { message: "quota" } })), /quota/);
});

test("gemini parser", () => {
  const r = parseGemini(JSON.stringify({ response: "hi", stats: { models: { "gemini-2.5-pro": { tokens: { prompt: 4, candidates: 2, total: 6 } } } } }));
  assert.equal(r.text, "hi");
  assert.equal(r.model, "gemini-2.5-pro");
  assert.equal(r.usage.total_tokens, 6);
  assert.throws(() => parseGemini(JSON.stringify({ error: { message: "nope" } })), /nope/);
});

test("agy parser", () => {
  assert.equal(parseAgy(JSON.stringify({ status: "SUCCESS", response: "yo\n", conversation_id: "c" })).text, "yo");
  assert.throws(() => parseAgy(JSON.stringify({ status: "ERROR", error: "bad" })), /ERROR/);
});

test("opencode parser sums steps", () => {
  const lines = [
    { type: "text", sessionID: "s", part: { text: "a" } },
    { type: "step_finish", part: { tokens: { input: 1, output: 2 }, cost: 0.5 } },
    { type: "text", part: { text: "b" } },
    { type: "step_finish", part: { tokens: { input: 3, output: 4 }, cost: 0.25 } },
  ].map((x) => JSON.stringify(x)).join("\n");
  const r = parseOpencode(lines);
  assert.equal(r.text, "ab");
  assert.equal(r.usage.input_tokens, 4);
  assert.equal(r.cost_usd, 0.75);
});

test("copilot parser", () => {
  const lines = [
    { type: "assistant.message", data: { content: "done", model: "gpt-5" } },
    { type: "result", sessionId: "x", exitCode: 0, usage: { premiumRequests: 1 } },
  ].map((x) => JSON.stringify(x)).join("\n");
  const r = parseCopilot(lines);
  assert.equal(r.text, "done");
  assert.equal(r.usage.premium_requests, 1);
});

test("grok parser", () => {
  assert.equal(parseGrok("noise\n" + JSON.stringify({ text: "g", sessionId: "s" })).text, "g");
  assert.throws(() => parseGrok(JSON.stringify({ type: "error", message: "rate" })), /rate/);
  assert.throws(() => parseGrok("not json"), CliReportedError);
});

test("generic parser finds common text fields", () => {
  const p = parseGeneric("vibe");
  assert.equal(p(JSON.stringify({ response: "v" })).text, "v");
});

test("vibe parser: last committed assistant message, dedup by id", () => {
  const hist = [
    { id: "1", sessionId: "s", type: "message", role: "user", content: [{ type: "text", text: "q" }] },
    { id: "2", sessionId: "s", type: "message", role: "assistant", generationStatus: "in_progress", content: [{ type: "text", text: "par" }] },
    { id: "3", sessionId: "s", type: "message", role: "assistant", generationStatus: "completed", outcome: { type: "discarded" }, content: [{ type: "text", text: "nope" }] },
    { id: "2", sessionId: "s", type: "message", role: "assistant", generationStatus: "completed", outcome: { type: "committed" }, content: [{ type: "text", text: "final" }] },
  ];
  const r = parseVibe(JSON.stringify(hist));
  assert.equal(r.text, "final");
  assert.equal(r.session_id, "s");
  const x = collectVibeExport({ cost_usd: 0.02, usage: { input_tokens: 5 }, stop_reason: "end_turn" });
  assert.equal(x.cost_usd, 0.02);
  assert.equal(x.usage.input_tokens, 5);
});

test("goose parser and GOOSE_MODE env never defaults to auto", () => {
  const r = parseGoose(JSON.stringify({ messages: [{ role: "user", content: [{ type: "text", text: "q" }] }, { role: "assistant", content: [{ type: "text", text: "g" }] }], metadata: { total_tokens: 9, status: "completed" } }));
  assert.equal(r.text, "g");
  assert.equal(r.usage.total_tokens, 9);
  assert.equal(CLIS.goose.env("chat").GOOSE_MODE, "chat");
  assert.equal(CLIS.goose.env("yolo").GOOSE_MODE, "auto");
});

test("opencode has no read-only mode (plan agent still runs bash)", () => {
  assert.equal(CLIS.opencode.modes.chat, null);
  assert.equal(CLIS.opencode.modes.read, null);
});

test("docs-only specs: generic and text parsers", async () => {
  const { parseGeneric, parseText } = await import("../plugins/any-agent/scripts/lib/registry.mjs");
  // qwen: JSON array, last element is the result
  assert.equal(parseGeneric("qwen")(JSON.stringify([{ type: "system" }, { type: "result", subtype: "success", result: "ok-q" }])).text, "ok-q");
  // cursor-agent / droid: one result object
  assert.equal(parseGeneric("cursor-agent")('{"type":"result","subtype":"success","is_error":false,"result":"ok-c"}').text, "ok-c");
  assert.throws(() => parseGeneric("droid")('{"type":"result","is_error":true,"result":"boom"}'), CliReportedError);
  // cline NDJSON: run_result.text
  assert.equal(parseGeneric("cline")('{"type":"run_start"}\n{"type":"run_result","run_result":{"text":"ok-cl"}}').text, "ok-cl");
  // pi: message_end.message.content[]
  assert.equal(parseGeneric("pi")('{"type":"session"}\n{"type":"message_end","message":{"role":"assistant","content":[{"type":"text","text":"ok-pi"}]}}').text, "ok-pi");
  assert.equal(parseText("llm")("hello\n\n").text, "hello");
  assert.throws(() => parseText("llm")("  \n"), CliReportedError);
});

test("ollama needs a model; docs specs are tagged", () => {
  assert.throws(() => buildArgs("ollama", { prompt: "hi", mode: "chat" }), /needs --model/);
  for (const id of ["cursor-agent", "qwen", "droid", "cline", "pi", "llm", "ollama", "aider", "crush", "devin"]) assert.equal(CLIS[id].source, "docs", id);
});

test("copilot quota reader keeps counts, drops identity", async () => {
  const { readCopilotQuota } = await import("../plugins/any-agent/scripts/lib/registry.mjs");
  const r = readCopilotQuota(JSON.stringify({
    login: "someone", copilot_plan: "individual", quota_reset_date: "2026-12-01",
    quota_snapshots: {
      chat: { unlimited: true, remaining: 0 },
      premium_interactions: { unlimited: false, remaining: 1386, entitlement: 1500, credits_used: 113, percent_remaining: 92.4, overage_permitted: false, overage_count: 0 },
    },
  }));
  assert.equal(r.plan, "individual");
  assert.equal(r.resets, "2026-12-01");
  assert.deepEqual(r.quotas.chat, { unlimited: true });
  assert.equal(r.quotas.premium_interactions.remaining, 1386);
  assert.equal(r.quotas.premium_interactions.entitlement, 1500);
  assert.ok(!JSON.stringify(r).includes("someone"));
  assert.deepEqual(CLIS.copilot.quota.args, ["api", "/copilot_internal/user"]);
});

test("text parser drops terminal control codes; llm never logs prompts", async () => {
  const { parseText } = await import("../plugins/any-agent/scripts/lib/registry.mjs");
  assert.equal(parseText("ollama")("\x1b[?2026h\x1b[?25l\x1b[1G\x1b[KPONG\x1b[?25h\n\n").text, "PONG");
  assert.throws(() => parseText("ollama")("\x1b[?25l\x1b[2K\x1b[1G\x1b[?25h"), CliReportedError);
  assert.ok(buildArgs("llm", { prompt: "hi", mode: "chat" }).includes("--no-log"));
});

test("resume and image flags never split another flag from its value, whatever the prompt is", () => {
  const LONG = "a prompt no flag value contains";
  for (const id of CLI_IDS) {
    const spec = CLIS[id];
    if (!spec.resume || spec.resumeArgs) continue;
    const base = { mode: "chat", resume: "ses_1", model: spec.docs ? "m" : undefined };
    let want;
    try {
      want = buildArgs(id, { ...base, prompt: LONG });
    } catch {
      continue;
    }
    // Every token of the argv is tried as the prompt: flag names, flag values, subcommands.
    for (const word of new Set(want.filter((a) => a.trim() && !a.includes(LONG)))) {
      const got = buildArgs(id, { ...base, prompt: word });
      assert.deepEqual(got, want.map((a) => (a === LONG ? word : a.replace(LONG, word))), `${id} with prompt "${word}"`);
    }
  }
});
