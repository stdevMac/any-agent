import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CLIS, CLI_IDS, MODES, buildArgs, checkValue, CliReportedError,
  parseJsonDocument, parseClaude, parseClaudeResult, parseCodex, parseGemini, parseAgy,
  parseOpencode, parseCopilot, parseGrok, parseGeneric, parseVibe, collectVibeExport,
  parseGoose, parseHermes, parseCline, parsePi, parseText,
  readAgyUsage, readCopilotQuota, readDevinLogin, readOpencodeLogin, readClaudeLogin, readCodexLogin,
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
  assert.equal(checkValue("model", "anthropic/claude-opus-5.5#high"), "anthropic/claude-opus-5.5#high");
  assert.equal(checkValue("model", "openrouter/~anthropic/claude-fable-latest"), "openrouter/~anthropic/claude-fable-latest");
  assert.equal(checkValue("model", "sonnet[1m]"), "sonnet[1m]");
  for (const bad of ["--yolo", "~bad", "[1m]", "#foo", "a b", "x;rm", "$(id)", "a'b", 'a"b', "a=b", "a*b", "a\nb"]) {
    assert.throws(() => checkValue("model", bad), bad);
  }
  assert.equal(checkValue("model", ""), undefined);
  assert.throws(() => buildArgs("codex", { prompt: "hi", mode: "chat", model: "--dangerously-bypass-approvals-and-sandbox" }));
});

test("claude parser extracts modelUsage and errors[]", () => {
  const r = parseClaude(JSON.stringify({
    type: "result", subtype: "success", result: "ok", session_id: "s1", total_cost_usd: 0.01,
    usage: { input_tokens: 3, output_tokens: 2, cache_read_input_tokens: 1 },
    modelUsage: { "claude-haiku-5-5": { inputTokens: 10, outputTokens: 5 }, "claude-opus-5-5": { inputTokens: 200, outputTokens: 50 } },
  }));
  assert.equal(r.text, "ok");
  assert.equal(r.model, "claude-opus-5-5");
  assert.equal(r.cost_usd, 0.01);
  assert.equal(r.usage.input_tokens, 3);
  assert.equal(r.usage.cached_input_tokens, 1);
  assert.throws(() => parseClaude(JSON.stringify({ type: "result", subtype: "error_max_turns", is_error: true, result: "" })), CliReportedError);
  assert.throws(
    () => parseClaude(JSON.stringify({ type: "result", subtype: "error_during_execution", is_error: true, result: "", errors: ["rate limit exceeded", "retry later"] })),
    /rate limit exceeded; retry later/,
  );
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

test("copilot parser extracts checkpoint AI credits and tokens", () => {
  const lines = [
    { type: "assistant.message", data: { content: "done", model: "gpt-5" } },
    {
      type: "session.usage_checkpoint",
      data: {
        totalNanoAiu: 2500000000,
        totalPremiumRequests: 1,
        promptCacheBreakState: [{ models: { "gpt-5": { prompt_tokens: 1200, cache_read: 400 } } }],
      },
    },
    { type: "result", sessionId: "x", exitCode: 0, usage: { premiumRequests: 1 } },
  ].map((x) => JSON.stringify(x)).join("\n");
  const r = parseCopilot(lines);
  assert.equal(r.text, "done");
  assert.equal(r.usage.premium_requests, 1);
  assert.equal(r.usage.ai_credits, 2.5);
  assert.equal(r.usage.input_tokens, 1200);
  assert.equal(r.usage.cached_input_tokens, 400);
  assert.throws(() => parseCopilot(JSON.stringify({ type: "session.error", data: { message: "bad token" } })), /bad token/);
  assert.throws(() => parseCopilot(JSON.stringify({ type: "result", exitCode: 1 })), /exit code 1/);
});

test("grok parser extracts modelUsage", () => {
  const r = parseGrok("noise\n" + JSON.stringify({ text: "g", sessionId: "s", modelUsage: { "grok-4.7-build": { inputTokens: 100, outputTokens: 20 } } }));
  assert.equal(r.text, "g");
  assert.equal(r.model, "grok-4.7-build");
  assert.throws(() => parseGrok(JSON.stringify({ type: "error", message: "rate" })), /rate/);
  assert.throws(() => parseGrok("not json"), CliReportedError);
});

test("parseJsonDocument handles leading [WARN]/[INFO], numeric [12345] prefixes, and trailing log noise", () => {
  assert.deepEqual(parseJsonDocument('[WARN] deprecations\n[INFO] starting\n{"ok":true,"note":"[brackets] {inside}"}\nINFO disposing'), { ok: true, note: "[brackets] {inside}" });
  assert.deepEqual(parseJsonDocument('[WARN] noise\n[\n  {"type":"result","result":"hi"}\n]\nINFO done'), [{ type: "result", result: "hi" }]);
  assert.deepEqual(parseJsonDocument('[12345] Starting...\n{"status":"SUCCESS","response":"ok"}'), { status: "SUCCESS", response: "ok" });
  assert.throws(() => parseJsonDocument('{"a":1}\n{"b":2}'), /JSON lines/);
});

test("generic parser handles empty strings, is_error result, and NDJSON metadata aggregation", () => {
  const p = parseGeneric("custom");
  assert.equal(p(JSON.stringify({ response: "", text: "v" })).text, "v");
  assert.throws(() => p(JSON.stringify({ is_error: true, result: "quota hit" })), /quota hit/);
  const r = p([
    { type: "init", sessionId: "s1", model: "m1" },
    { type: "message", text: "hello" },
    { type: "done", text: "", usage: { inputTokens: 10, outputTokens: 4 } },
  ].map((x) => JSON.stringify(x)).join("\n"));
  assert.equal(r.text, "hello");
  assert.equal(r.session_id, "s1");
  assert.equal(r.model, "m1");
  assert.equal(r.usage.input_tokens, 10);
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

test("docs-only specs: dedicated Claude-result, cline, pi and text parsers", () => {
  // qwen: JSON array, last element is the result (Claude-compatible)
  const q = CLIS.qwen.parse(JSON.stringify([
    { type: "system" },
    { type: "result", subtype: "success", result: "ok-q", session_id: "qs1", total_cost_usd: 0.02, usage: { input_tokens: 12, output_tokens: 4, cache_read_input_tokens: 5 } },
  ]));
  assert.equal(q.text, "ok-q");
  assert.equal(q.session_id, "qs1");
  assert.equal(q.cost_usd, 0.02);
  assert.equal(q.usage.cached_input_tokens, 5);
  assert.throws(() => CLIS.qwen.parse(JSON.stringify([{ type: "result", subtype: "error_max_turns", is_error: false, result: "" }])), /error_max_turns/);

  // cursor-agent: Claude-compatible + reasoningTokens
  const ca = CLIS["cursor-agent"].parse(JSON.stringify({
    type: "result", subtype: "success", is_error: false, result: "ok-c", session_id: "cs1",
    usage: { inputTokens: 20, outputTokens: 8, reasoningTokens: 3 },
  }));
  assert.equal(ca.text, "ok-c");
  assert.equal(ca.usage.reasoning_tokens, 3);

  // droid: Claude-compatible + factory_credits
  const dr = CLIS.droid.parse(JSON.stringify({
    type: "result", subtype: "success", is_error: false, result: "ok-d", session_id: "ds1",
    usage: { input_tokens: 15, output_tokens: 5, cache_read_input_tokens: 2, factory_credits: 1.2 },
  }));
  assert.equal(dr.text, "ok-d");
  assert.equal(dr.usage.factory_credits, 1.2);
  assert.throws(() => CLIS.droid.parse('{"type":"result","is_error":true,"result":"boom"}'), /boom/);

  // cline NDJSON: run_start sessionId, run_result camelCase usage & totalCost, error shapes
  const cl = parseCline([
    { type: "run_start", sessionId: "cl-1", modelId: "claude-opus-5.5" },
    { type: "run_result", text: "ok-cl", finishReason: "end_turn", usage: { inputTokens: 100, outputTokens: 25, cacheReadTokens: 40, totalCost: 0.03 } },
  ].map((x) => JSON.stringify(x)).join("\n"));
  assert.equal(cl.text, "ok-cl");
  assert.equal(cl.session_id, "cl-1");
  assert.equal(cl.model, "claude-opus-5.5");
  assert.equal(cl.cost_usd, 0.03);
  assert.equal(cl.usage.input_tokens, 100);
  assert.equal(cl.usage.cached_input_tokens, 40);
  assert.equal(parseCline('{"type":"run_start"}\n{"type":"run_result","run_result":{"text":"nested"}}').text, "nested");
  assert.throws(() => parseCline('{"type":"run_aborted","reason":"local_abort","message":"stopped"}'), /stopped/);
  assert.throws(() => parseCline('{"type":"agent_event","event":{"type":"error","message":"bad key"}}'), /bad key/);

  // pi JSONL: first-event session.id, message_update usage/cost, message_end text, error shapes
  const pi = parsePi([
    { type: "session", id: "pi-1" },
    { type: "message_update", usage: { input: 50, output: 10, cacheRead: 20, totalTokens: 60, cost: { total: 0.004 } } },
    { type: "message_end", message: { role: "assistant", model: "anthropic/claude-sonnet-5.5", stopReason: "stop", content: [{ type: "text", text: "ok-pi" }] } },
    { type: "agent_end" },
  ].map((x) => JSON.stringify(x)).join("\n"));
  assert.equal(pi.text, "ok-pi");
  assert.equal(pi.session_id, "pi-1");
  assert.equal(pi.model, "anthropic/claude-sonnet-5.5");
  assert.equal(pi.cost_usd, 0.004);
  assert.equal(pi.usage.input_tokens, 50);
  assert.equal(pi.usage.cached_input_tokens, 20);
  assert.throws(() => parsePi('{"type":"session","id":"p"}\n{"assistantMessageEvent":{"type":"error","message":"overloaded"}}'), /overloaded/);
  assert.throws(() => parsePi('{"type":"auto_retry_end","finalError":"rate limit"}'), /rate limit/);
  assert.throws(() => parsePi('{"type":"agent_settled","aborted":true,"reason":"timeout"}'), /timeout/);

  assert.equal(parseText("llm")("hello\n\n").text, "hello");
  assert.throws(() => parseText("llm")("  \n"), CliReportedError);
  assert.equal(parseClaudeResult("custom")('{"type":"result","subtype":"success","result":"x"}').text, "x");
  assert.equal(parseClaudeResult("custom")('{"type":"result","subtype":"success","error":false,"result":"ok"}').text, "ok");
  assert.equal(parseClaudeResult("custom")('{"type":"result","subtype":"success","error":"","result":"ok"}').text, "ok");
  assert.throws(() => parseClaudeResult("custom")('{"type":"result","error":{"message":"bad"},"result":""}'), /bad/);

  // cline and generic parsers throw CliReportedError on primitive/null JSON
  assert.throws(() => parseCline("null"), CliReportedError);
  assert.throws(() => parseCline("42"), CliReportedError);
  assert.throws(() => parseGeneric("custom")("null"), CliReportedError);
  assert.throws(() => parseGeneric("custom")("123"), CliReportedError);

  // pi recovers cleanly after transient error + auto_retry_end + assistant text
  const piRecovered = parsePi([
    { type: "session", id: "pi-2" },
    { assistantMessageEvent: { type: "error", message: "overloaded" } },
    { type: "message_end", message: { role: "assistant", stopReason: "error", errorMessage: "overloaded" } },
    { type: "auto_retry_end", success: true },
    { type: "message_end", message: { role: "assistant", model: "m1", stopReason: "stop", content: [{ type: "text", text: "recovered" }] } },
  ].map((x) => JSON.stringify(x)).join("\n"));
  assert.equal(piRecovered.text, "recovered");
  assert.equal(piRecovered.stop_reason, "stop");
  assert.throws(() => parsePi([
    { type: "message_end", message: { role: "assistant", stopReason: "stop", content: [{ type: "text", text: "step 1" }] } },
    { type: "message_end", message: { role: "assistant", stopReason: "error", errorMessage: "fatal 503" } },
  ].map((x) => JSON.stringify(x)).join("\n")), /fatal 503/);
});

test("hermes parser checks res.error even on exit_code 0 and falls back to streamed text", () => {
  assert.throws(
    () => parseHermes(JSON.stringify({ type: "result", exit_code: 1, text: "API key invalid" })),
    /API key invalid/,
  );
  assert.throws(
    () => parseHermes(JSON.stringify({ type: "result", exit_code: 2, error: "quota", text: "partial" })),
    /quota/,
  );
  assert.throws(
    () => parseHermes(JSON.stringify({ type: "result", exit_code: 0, error: { message: "provider failed" } })),
    /provider failed/,
  );
  const streamed = parseHermes([
    { type: "text", text: "hel" },
    { type: "text", text: "lo" },
    { type: "result", exit_code: 0, text: "" },
  ].map((x) => JSON.stringify(x)).join("\n"));
  assert.equal(streamed.text, "hello");
});

test("ollama needs a model; source tags distinguish help vs docs specs", () => {
  assert.throws(() => buildArgs("ollama", { prompt: "hi", mode: "chat" }), /needs --model/);
  for (const id of ["cursor-agent", "qwen", "droid", "cline", "pi", "ollama", "aider", "crush"]) assert.equal(CLIS[id].source, "docs", id);
  for (const id of ["kilo", "hermes", "devin", "llm"]) assert.equal(CLIS[id].source, "help", id);
});

test("codex resume preserves --image flags and validates image paths", () => {
  const args = buildArgs("codex", { prompt: "P", mode: "chat", scratch: true, resume: "abc", images: ["/tmp/a.png", "/tmp/b.png"] });
  assert.ok(args.includes("--image=/tmp/a.png"));
  assert.ok(args.includes("--image=/tmp/b.png"));
  assert.ok(args.indexOf("--image=/tmp/a.png") < args.indexOf("resume"));
  assert.deepEqual(args.slice(-4), ["resume", "abc", "--", "P"]);
  assert.throws(() => buildArgs("codex", { prompt: "P", mode: "chat", scratch: true, resume: "abc", images: ["rel.png"] }), /absolute/);
});

test("updated CLI flags: devin, copilot, opencode, grok, hermes, cursor-agent, goose, llm, vibe", () => {
  // devin: dangerous yolo, scratch trust skip, resume, models, login
  const dw = buildArgs("devin", { prompt: "P", mode: "write", scratch: true });
  assert.ok(dw.includes("--respect-workspace-trust=false"));
  assert.ok(!buildArgs("devin", { prompt: "P", mode: "write", scratch: false, cwd: "/tmp" }).includes("--respect-workspace-trust=false"));
  assert.ok(buildArgs("devin", { prompt: "P", mode: "yolo", cwd: "/tmp" }).includes("dangerous"));
  assert.ok(buildArgs("devin", { prompt: "P", mode: "write", resume: "s1", cwd: "/tmp" }).includes("--resume=s1"));
  assert.deepEqual(CLIS.devin.models, ["models"]);

  // copilot: --attachment, --trust-folder on scratch only
  assert.ok(buildArgs("copilot", { prompt: "P", mode: "chat", scratch: true, images: ["/tmp/x.png"] }).includes("--attachment=/tmp/x.png"));
  assert.ok(buildArgs("copilot", { prompt: "P", mode: "chat", scratch: true }).includes("--trust-folder"));
  assert.ok(!buildArgs("copilot", { prompt: "P", mode: "read", scratch: false, cwd: "/tmp" }).includes("--trust-folder"));

  // opencode: --auto on yolo, --archived, login
  assert.ok(buildArgs("opencode", { prompt: "P", mode: "yolo", cwd: "/tmp" }).includes("--auto"));
  assert.ok(!buildArgs("opencode", { prompt: "P", mode: "write", cwd: "/tmp" }).includes("--auto"));
  assert.ok(buildArgs("opencode", { prompt: "P", mode: "write", cwd: "/tmp" }).includes("--archived"));

  // grok: --no-memory on chat/read only, models
  assert.ok(buildArgs("grok", { prompt: "P", mode: "chat" }).includes("--no-memory"));
  assert.ok(buildArgs("grok", { prompt: "P", mode: "read", cwd: "/tmp" }).includes("--no-memory"));
  assert.ok(!buildArgs("grok", { prompt: "P", mode: "write", cwd: "/tmp" }).includes("--no-memory"));
  assert.deepEqual(CLIS.grok.models, ["models"]);

  // hermes: --source tool, --max-turns, --no-restore-cwd on resume
  const h = buildArgs("hermes", { prompt: "P", mode: "yolo", cwd: "/tmp", maxTurns: 5, resume: "h1" });
  assert.ok(h.includes("--source") && h.includes("tool"));
  assert.ok(h.includes("--max-turns=5"));
  assert.ok(h.includes("--resume=h1") && h.includes("--no-restore-cwd"));

  // cursor-agent: --trust on scratch only
  assert.ok(buildArgs("cursor-agent", { prompt: "P", mode: "chat", scratch: true }).includes("--trust"));
  assert.ok(!buildArgs("cursor-agent", { prompt: "P", mode: "read", scratch: false, cwd: "/tmp" }).includes("--trust"));

  // goose: --no-profile on chat only
  assert.ok(buildArgs("goose", { prompt: "P", mode: "chat" }).includes("--no-profile"));
  assert.ok(!buildArgs("goose", { prompt: "P", mode: "yolo", cwd: "/tmp" }).includes("--no-profile"));

  // kilo models, llm image + help check, copilot help check, vibe help check
  assert.deepEqual(CLIS.kilo.models, ["models"]);
  assert.ok(buildArgs("llm", { prompt: "P", mode: "chat", images: ["/tmp/x.png"] }).includes("--attachment=/tmp/x.png"));
  assert.ok(CLIS.llm.help[0][1].includes("--attachment"));
  assert.ok(!CLIS.copilot.help[0][1].includes("--sandbox"));
  assert.ok(CLIS.vibe.help[0][1].includes("--max-turns"));
});

test("login and quota readers: agy, devin, opencode, claude, codex", () => {
  const aq = readAgyUsage(JSON.stringify({
    status: "SUCCESS",
    account_email: "secret@example.com",
    command: {
      name: "usage",
      data: {
        groups: [{ name: "Gemini Models", buckets: [{ id: "g-5h", window: "5h", remaining_fraction: 0.728, reset_time: "2026-12-10T01:00:00Z" }] }],
      },
    },
  }));
  assert.equal(aq.groups[0].buckets[0].remaining_percent, 72.8);
  assert.ok(!JSON.stringify(aq).includes("secret@example.com"));
  assert.deepEqual(CLIS.agy.quota.args, ["usage", "--json"]);
  assert.throws(() => readAgyUsage(JSON.stringify({ status: "ERROR", error: "unauthenticated" })), /ERROR/);

  assert.equal(readDevinLogin("Logged in (via Devin).\n", "", 0), true);
  assert.equal(readDevinLogin("Not logged in.", "", 1), false);
  assert.equal(readDevinLogin("", "network error", 1), null);

  assert.equal(readOpencodeLogin(JSON.stringify([{ id: "google", connections: [{ type: "credential" }] }]), "", 0), true);
  assert.equal(readOpencodeLogin(JSON.stringify([{ id: "google", connections: [] }]), "", 0), false);
  assert.equal(readOpencodeLogin("bad", "", 1), null);

  assert.equal(readClaudeLogin(JSON.stringify({ loggedIn: true })), true);
  assert.equal(readClaudeLogin(JSON.stringify({ loggedIn: false })), false);
  assert.equal(readClaudeLogin("not json"), null);

  assert.equal(readCodexLogin("Logged in using ChatGPT", "", 0), true);
  assert.equal(readCodexLogin("Not logged in", "", 1), false);
  assert.equal(readCodexLogin("", "", 1), null);
});

test("copilot quota reader keeps counts, drops identity", () => {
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

test("text parser drops terminal control codes; llm never logs prompts", () => {
  assert.equal(parseText("ollama")("\x1b[?2026h\x1b[?25l\x1b[1G\x1b[KPONG\x1b[?25h\n\n").text, "PONG");
  assert.throws(() => parseText("ollama")("\x1b[?25l\x1b[2K\x1b[1G\x1b[?25h"), CliReportedError);
  assert.ok(buildArgs("llm", { prompt: "hi", mode: "chat" }).includes("--no-log"));
});

test("resume and image flags never split another flag from its value, whatever the prompt is", () => {
  const LONG = "a prompt no flag value contains";
  let checked = 0;
  for (const id of CLI_IDS) {
    const spec = CLIS[id];
    if (!spec.resume || spec.resumeArgs) continue;
    const mode = MODES.find((m) => spec.modes[m] !== null);
    assert.ok(mode, `${id} has a supported mode`);
    const base = { mode, resume: "ses_1", model: spec.source === "docs" ? "m" : undefined };
    const want = buildArgs(id, { ...base, prompt: LONG });
    checked++;
    // Every token of the argv is tried as the prompt: flag names, flag values, subcommands.
    for (const word of new Set(want.filter((a) => a.trim() && !a.includes(LONG)))) {
      const got = buildArgs(id, { ...base, prompt: word });
      assert.deepEqual(got, want.map((a) => (a === LONG ? word : a.replace(LONG, word))), `${id} with prompt "${word}"`);
    }
  }
  assert.ok(checked >= 9, `expected to check all non-resumeArgs resume CLIs, got ${checked}`);
});
