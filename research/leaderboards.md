# Leaderboards: evidence base for any-agent routing

Collected 2026-11-25. Every number below was read from the cited page on that day; the "date" is the date the page itself shows (or "no date shown"). Nothing is interpolated. Where a page could not be read, that is stated in the "Unreachable / stale" section at the bottom.

## CLI to vendor/model map (used throughout)

| CLI | Vendor models it runs (as seen on leaderboards) | Notes |
|---|---|---|
| `claude` (Claude Code) | Claude Fable 5.2, Opus 5.5, Sonnet 5.5, Haiku 5.5 | Also used as the harness for many third-party models on Terminal-Bench (Kimi, GLM, DeepSeek, Mistral Large 4) |
| `codex` | GPT-6.2 Astra / Sol, GPT-6.1 Sol / Terra, GPT-6 Luna | Built-in `image_gen` tool / `$imagegen` skill backed by gpt-image-2 (codex.danielvaughan.com, 2026-04-27; OpenAI community post) |
| `agy` (Antigravity CLI) | Gemini 4 Carbon / Neon / Hydrogen / Argon | Replaced Gemini CLI; Gemini CLI consumer serving ended 2026-06-18 (developers.googleblog.com, 2026-05-19). Image/video via separate `gemini-api` CLI that agy can call (ai.google.dev/gemini-api/docs/cli) |
| `gemini` (Gemini CLI) | Gemini models via paid API key only | Deprecated; treat as alias of agy for routing |
| `copilot` (GitHub Copilot CLI) | Multi-vendor; "Copilot Fusion" router (Claude Sonnet 5.5, GPT-6.1 Terra, MAI-Code-2 among others) | Fusion changelog (2026-11-17) lists github.com, VS, Mobile; does NOT mention the CLI. Terminal-Bench entry is labelled agent "GitHub Copilot" |
| `grok` (Grok Build) | Grok 4.7 / 4.6 | `/imagine` and `/imagine-video` commands (Grok Imagine Image 2.0, Video 1.5) per May-2026 beta coverage |
| `vibe` (Mistral Vibe) | Mistral Medium 3.5 (default since 2026-04-29), Mistral Large 4 (open-weight, 1M ctx, preview 2026-10-06) | Few independent benchmark entries |
| `opencode` | Any provider, incl. local/open-weight | Listed as a harness on AA Coding Agent Index, but scores not readable |
| `goose` | Any provider, incl. local (Ollama / built-in llama.cpp) | No independent 2026 benchmark found |

---

## 1. Terminal-Bench 4.1 (tbench.ai)
- **Measures:** agent+model combos resolving hard terminal tasks in containers (resolution rate, 95% CI). This is the closest public proxy for "which CLI is best", because the agent harness is part of the entry.
- **URL:** https://www.tbench.ai/leaderboard  (page shows only per-entry release dates; no Terminal-Bench 2.x board is linked any more)

| Rank | Agent | Model | Resolution | Entry date |
|---|---|---|---|---|
| 1 | GitHub Copilot | Copilot Fusion (max) | 71.2% ± 2.9 | 2026-11-17 |
| 2 | Claude Code | Opus 5.5 (max) | 65.8% ± 3.1 | 2026-09-22 |
| 2 | Claude Code | Fable 5.2 (max) | 65.8% ± 2.8 | 2026-11-09 |
| 4 | Antigravity CLI | Gemini 4 Carbon (high) | 64.5% ± 3.2 | 2026-10-28 |
| 5 | Claude Code | Sonnet 5.5 (max) | 63.9% ± 3.0 | 2026-09-28 |
| 6 | Codex | GPT-6.2 Astra (max) | 62.1% ± 2.3 | 2026-11-17 |
| 7 | Codex | GPT-6.2 Sol (max) | 61.5% ± 2.8 | 2026-11-17 |
| 8 | Antigravity CLI | Gemini 4 Neon (xhigh) | 61.2% ± 2.8 | 2026-11-18 |
| 11 | Claude Code | Kimi K3.1 Pro (max) | 59.7% ± 4.2 | 2026-10-24 |
| 20 | Claude Code | GLM-5.3 (max) | 41.2% | 2026-08-14 |
| 21 | Claude Code | Haiku 5.5 (max) | 40.0% | 2026-10-07 |
| 22 | Grok Build | Grok 4.7 (xhigh) | 38.8% ± 3.6 | 2026-09-21 |
| 23 | Claude Code | DeepSeek V4.1 Flash 1017 (max) | 38.5% | 2026-10-17 |
| 28 | Claude Code | Mistral Large 4 (max) | 27.6% | 2026-10-06 |
| 29 | Claude Code | Qwen3.8-Max-0902 (max) | 27.0% | 2026-09-02 |

No entries for Gemini CLI, OpenCode, Goose or Mistral Vibe (54 entries total).
GitHub's own changelog (https://github.blog/changelog/2026-11-17-github-copilot-fusion-updates-more-availability-benchmarks-and-models, 2026-11-17) confirms 71.2% and claims the run cost 88% less than Fable 5.2 and 57% less than Opus 5.5.

## 2. Terminal-Bench 4.0 (Vals AI, fixed harness)
- **Measures:** same task family, but every model in the same harness (mini-SWE-agent), avg@3, so it isolates the *model*.
- **URL:** https://vals.ai/benchmarks/terminal-bench-4 (updated 2026-11-19)

| Rank | Model | Score | Cost/test | Duration/test |
|---|---|---|---|---|
| 1 | Claude Fable 5.2 | 65.15% | $14.56 | 55m |
| 2 | Claude Opus 5.5 | 65.15% | $12.04 | 1h04m |
| 3 | Claude Sonnet 5.5 | 64.14% | $10.75 | 1h22m |
| 4 | Kimi K3.1 Pro | 63.64% | $4.57 | 49m |
| 5 | GPT-6.2 Astra | 63.13% | $4.69 | 34m |
| 6 | Gemini 4 Carbon | 63.13% | $7.45 | 45m |
| 7 | Gemini 4 Neon | 61.62% | $6.42 | 36m |
| 8 | GPT-6.2 Sol | 60.61% | $1.13 | 23m |

Secondary snapshot of tbench.ai TB 4.0 (morphllm.com/ai-coding-agent, read 2026-10-06): Claude Code+Opus 5.5 64.8% ($14.30), Claude Code+Sonnet 5.5 61.8%, Codex+GPT-6 Astra 58.2% ($9.90), Codex+GPT-6.1 Sol 58.2% ($1.92).

## 3. Arena (formerly LMArena; lmarena.ai now 301-redirects to arena.ai)
Human pairwise preference, Elo-style. Per-model vote counts are not shown in the page text.

### 3a. Agent Arena Index (real "Agent Mode" sessions) — the CLI-agent head-to-head arena
- **Measures:** 3,175,883 real agent-mode sessions across 69 models, turned into per-signal scores (task completion, praise vs complaint, steerability, bash reliability). Harness is not named.
- **URLs:** https://arena.ai/leaderboard/agent (2026-11-22), https://arena.ai/leaderboard/agent/code (2026-11-22)

| Rank | Model | Agent Index | $/task P50 | Coding Index | Coding $/task | Coding time/task |
|---|---|---|---|---|---|---|
| 1 | Claude Fable 5.2 (Max) | 1449 | $16.19 | 1487 | $31.78 | 1 h |
| 2 | Claude Opus 5.5 (Max) | 1342 | $5.94 | 1380 | $9.17 | 28.4 min |
| 3 | Gemini 4 Neon (xHigh, prelim) | 1331 | $2.45 | 1327 (#4) | $4.55 | 13.1 min |
| 4 | Gemini 4 Carbon (High) | 1304 | $1.35 | 1291 (#7) | $2.24 | 17 min |
| 5 | Claude Sonnet 5.5 (Max) | 1292 | $4.34 | 1329 (#3) | $9.43 | n/a |
| 6 | GPT-6 Astra (Max) | 1284 | $5.38 | 1279 (#8) | $13.49 | 26.7 min |
| 7 | Claude Opus 5.5 (High) | 1275 | $1.82 | 1315 (#5) | $4.65 | 9.4 min |
| 8 | GPT-6.2 Astra (Max) | 1275 | $3.35 | 1313 (#6) | $5.53 | 19.1 min |
| 11 | GPT-6.2 Sol (Max) | 1241 | $1.03 | 1258 (#11) | $1.73 | 14.4 min |
| 15 | Claude Sonnet 5.5 (High) | 1202 | $0.75 | 1244 (#12) | $1.93 | 5.3 min |

Also on overview: Work Index #1 Fable 5.2 (1450); Alignment Index #1 GPT-6.2 Sol (86.1).

### 3b. Text Arena — https://arena.ai/leaderboard/chat/text (2026-11-22)
1 Gemini 4 Carbon (High) 1527 · 2 Gemini 4 Argon 1520 · 3 Gemini 4 Neon 1512 · 4 Muse Wonder 1512 · 5 Claude Opus 5.5 (High) 1507 · 8 Claude Fable 5.2 1502. Best Grok: Grok 4.1 Thinking at #60. Best OpenAI: GPT-5.1 (High) #79 (GPT-6.x not listed in text arena top). Mistral Medium 3.1 #164.

### 3c. WebDev Arena — https://arena.ai/leaderboard/code/webdev (2026-11-23)
1 Claude Fable 5.2 (xHigh) 1822 · 2 Claude Opus 5.5 (Max) 1820 · 3 Claude Sonnet 5.5 (xHigh) 1773 · 4 Gemini 4 Carbon 1769 · 5 Gemini 4 Neon 1765 · 6 GPT-6 Astra 1764 · 7 GPT-6.2 Astra 1761 · 8 GPT-6.2 Sol 1755 · 9 Qwen4-Max 1752. Open-weight: DeepSeek-V4.1-Flash-1017 1659, Gemma 4 31B 1371. Grok/Mistral present but unscored in text.
- WebDev 3D (https://arena.ai/leaderboard/code/webdev/3d, 2026-11-23): 1 Fable 5.2 1933 · 2 Opus 5.5 1915 · 3 GPT-6.2 Sol 1869 · 4 Sonnet 5.5 1868 · 5 Gemini 4 Carbon 1842.
- Image-to-WebDev (https://arena.ai/leaderboard/code/image-to-webdev, 2026-11-20): 1 Opus 5.5 1758 · 2 Sonnet 5.5 1746 · 3 Fable 5.1 1723 · 4 GPT-6 Astra 1719 · 5 GPT-6.1 Sol 1695.

### 3d. Vision Arena — https://arena.ai/leaderboard/chat/vision (2026-11-25)
1 Claude Fable 5 (High) 1309 · 2 Fable 5.2 1302 · 3 Opus 4.7 1299 · 6 Qwen3.8-Max 1295 · 7 Gemini 3.7 Flash 1294 · 11 Opus 5.5 1292 · 14 GPT-6.1 Sol 1289. Grok 4 #107; Mistral Medium 3.1 #117.

### 3e. Document Arena — https://arena.ai/leaderboard/chat/document (2026-11-08)
Top 7 all Anthropic: 1 Claude Fable 5.1 1515 · 2 Opus 5 1509 · 3 Opus 4.6 (High) 1508 … 8 GPT-5.5 (High) 1484 · 9 Gemini 3.8 Flash 1482.

### 3f. Search Arena — https://arena.ai/leaderboard/chat/search (2026-11-20)
1 Amazon-Web-Search-Agent 1266 · 2 Qwen3.8-Max 1261 · 3 GPT-5.6 Sol (xHigh) 1256 · 4 Claude Opus 4.6 (Search) 1252 · 5 GPT-5.5 (Search) 1246 · 6 Claude Opus 5 1238 · 8 GPT-6 Astra 1231 · 14 Grok 4.5 1216 · 15 Claude Opus 5.5 (Medium) 1214. Best Gemini: Gemini 3 Pro (Grounding) #17. Newest Gemini 4 not present.

### 3g. Text-to-Image — https://arena.ai/leaderboard/image/text-to-image (2026-11-21)
1 GPT-Image-2.5 Sunburst 1429 · 2 GPT-Image-2.6 Sunburst (Medium) 1412 · 3 GPT-Image-2.5 Flare 1400 · 4 MAI-Image-2.7 1385 · 5 GPT-Image-2 (Medium) 1382 · 6 GPT-Image-2.6 Flare 1376 · 7 MAI-Image-2.6 1329 · **8 Grok Imagine Image 2.0 1318** · **9 Gemini Nano Banana 2.1 1305** · 14 Gemini 3.1 Flash Image (nano-banana-2) 1256 · 21 nano-banana-pro · 41 Imagen 4 Ultra.

### 3h. Image Edit (single image) — https://arena.ai/leaderboard/image/image-edit/single-image (2026-11-16)
1 GPT-Image-2.5 Sunburst 1519 · 2 GPT-Image-2.5 Flare 1484 · 3 GPT-Image-2.6 Sunburst 1481 · 5 GPT-Image-2 1462 · **7 Grok Imagine Image 2.0 1437** · **9 Gemini Nano Banana 2.1 1427**.

### 3i. Text-to-Video — https://arena.ai/leaderboard/video/text-to-video (2026-11-08)
**1 Gemini Omni 1.2 Flash 1540** · 2 Gemini Omni 1.1 Flash 1513 · 3 gemini-omni-flash 1509 · **4 Grok Imagine Video 1.5 1488** · 5 Seedance 2.0 1483 · 13 Sora 2 Pro 1367 · 14 Veo 3.1 (Audio) 1363.

### 3j. Image-to-Video — https://arena.ai/leaderboard/video/image-to-video (2026-11-08)
**1 Gemini Omni 1.2 Flash 1503** · 2 Seedance 2.5 1494 · 3 MiniMax H3 1493 · 4 Gemini Omni 1.1 Flash 1487 · **10 Grok Imagine Video 1.5 (720p) 1453** · 15 Veo 3.1 (Audio) 1399. Sora not listed.

## 4. Artificial Analysis
- **Intelligence Index (composite of evals) + cost/time per task.** URL: https://artificialanalysis.ai/leaderboards/models (no update date shown; "© 2026"). Site was intermittently refusing connections (ECONNREFUSED) during collection; the reads below succeeded.

| # | Model | Index | Context | Cost/task | Time/task |
|---|---|---|---|---|---|
| 1 | Claude Fable 5.2 Max | 65 | 1M | $26.54 | 40.6 min |
| 2 | GPT-6.2 Astra Max | 62 | 1M | $4.00 | 15.2 min |
| 3 | Gemini 4 Neon Xhigh | 62 | 1M | $6.44 | 28.2 min |
| 4 | Gemini 4 Carbon High | 60 | 1M | $7.76 | 41.7 min |
| 5 | Claude Opus 5.5 Max | 59 | 1M | $10.04 | 24.8 min |
| 6 | GPT-6.2 Sol Max | 57 | 1M | $1.01 | 10.5 min |
| 7 | Claude Sonnet 5.5 Max | 55 | 1M | $10.02 | 31.2 min |
| 8 | Gemini 4 Hydrogen Xhigh | 54 | 1M | $3.16 | 15.6 min |
| 9 | GPT-6.1 Terra Max | 51 | 1M | $0.96 | 14.9 min |
| 12 | Kimi K3.1 Pro | 47 | 1M | $3.68 | 33.6 min |
| 15 | Claude Haiku 5.5 Max | 37 | 1M | $0.41 | 14.7 min |
| 17 | Grok 4.7 Xhigh | 35 | 500k | $7.77 | 22.7 min |
| 19 | DeepSeek V4.1 Flash 1017 Max | 32 | 1M | $0.60 | 13.0 min |
| 20 | GLM-5.3 Max | 32 | 1M | $5.01 | 27.2 min |

Output tokens/s and $/1M-token prices are rendered in charts and were not readable as text. Fastest by time/task with index > 40: GPT-6.2 Sol (10.5 min). Cheapest with index > 40: GPT-6.1 Terra ($0.96), GPT-6.2 Sol ($1.01).
- **Intelligence Index v5 launch** (https://artificialanalysis.ai/articles/artificial-analysis-intelligence-index-v5, 2026-10-27): Opus 5.5 58, GPT-6 Astra 57, GPT-6.1 Sol 55, Gemini 4 Argon 50. FrontierCode 2.0 (coding component): Opus 5.5 46%, GPT-6 Astra / GPT-6.1 Terra / Sonnet 5.5 42%, DeepSeek V4.1 Flash 1017 28% (top open weights). Top *released* open weights: DeepSeek V4.1 Flash 1017 and GLM-5.3 at 32 (Kimi K3.1 Pro 46 but weights unreleased at that date).
- **Coding Agent Index v2.1** (https://artificialanalysis.ai/agents/coding-agents, no date): composite of FrontierCode-AA 2.0, Terminal-Bench 4.1, SWE-Atlas-QnA-AA, scored per harness+model. Harnesses compared: Codex, Claude Code, OpenCode, Mistral Vibe, GitHub Copilot, Grok Build, Pi, Kimi Code CLI, Qwen Code, Devin CLI, etc. **Scores are in JS charts and could not be extracted.** Secondary: cryptobriefing.com (2026-11-13) reports v2.1 top = Claude Fable 5.2 and Claude Opus 5.5 tied at 58 (Opus 5.5 was 61.7 on v2.0, in Claude Code).
- **AA-LCR (long-context reasoning)** (https://artificialanalysis.ai/evaluations/artificial-analysis-long-context-reasoning): only 3 rows readable: Kimi K3 (Max) 88.7%, Step 5 Preview 88.3%, Kimi K3.1 Pro 86.3%. Frontier closed models' values not readable.

## 5. Vals AI (fixed-harness agentic benchmarks) — https://vals.ai/benchmarks
| Benchmark (measures) | URL | Updated | Top entries |
|---|---|---|---|
| Vals Index v2.2 (GDP-weighted finance/coding/legal/tax agent tasks) | /benchmarks/vals_index | 2026-11-21 | Fable 5.2 70.06% ($17.94) · Sonnet 5.5 69.45% · Gemini 4 Neon 69.23% ($7.40) · Gemini 4 Carbon 68.83% · Opus 5.5 68.70% · GPT-6.2 Astra 66.27% · GPT-6.2 Sol 65.07% ($3.18) |
| Vibe Code Bench v1.1.1 (build complete web app from spec, graded by UI tests; OpenHands) | /benchmarks/vibe-code-v1-1-1 | 2026-11-21 | Fable 5.2 83.52% ($22.13) · Sonnet 5.5 80.88% · Gemini 4 Neon 80.23% ($6.76) · GPT-6.2 Sol 79.48% ($3.23) · Haiku 5.5 76.59% ($6.07) |
| Vibe Code Bench 1-100 v1.1 (extend a working app over 10 dependent requests without regressions) | /benchmarks/vcb-1-100-v1-1 | 2026-11-18 | GPT-6.2 Astra 55.16% · Gemini 4 Carbon 49.73% · Gemini 4 Neon 42.30% · GPT-6.2 Sol 40.94% · Opus 5.5 30.95% · GLM 5.3 29.75% · Grok 4.7 26.35% |
| Code Migration v1.1 (reimplement programs in another language; Pi agent harness) | /benchmarks/code-migration-v1-1 | 2026-11-19 | Sonnet 5.5 86.88% ($43.88) · Fable 5.2 83.27% · Opus 5.5 81.01% · GPT-6 Astra 80.58% · GPT-6.1 Sol 77.32% ($9.51) · Gemini 4 Argon 70.80% · DeepSeek V4.1 Flash 1017 67.52% ($1.76) |
| ProgramBench (rebuild CLI programs from binary + spec; all hidden tests must pass) | /benchmarks/programbench | 2026-11-19 | Fable 5.2 19.0% · Opus 5.5 18.5% · Fable 5.1 7.0% · Sonnet 5.5 6.5% · GPT-6 Astra 5.5% |
| SWE-bench Multimodal (fix JS issues whose reports include screenshots/videos) | /benchmarks/swebench-multimodal | 2026-11-19 | Opus 5.5 70.21% ($3.63) · Fable 5.2 62.29% · Fable 5.1 61.25% · Sonnet 5.5 58.33% · Gemini 4 Argon 56.04% · DeepSeek V4.1 Flash 46.46% ($0.23) |
| Web Search Index (model + search tool on finance/legal research) | /benchmarks/web_search | 2026-11-17 | Opus 5.5 + Parallel Fast 57.54% · Opus 5.5 native 53.75% · Fable 5.2 native 52.26% · GPT-5.6 Sol + Keenable 49.08% · GPT-6.1 Sol native 42.89% ($0.62) |
| Finance Agent v2.1 (analyst Q&A over filings) | /benchmarks/fabv2-1 | 2026-11-19 | Fable 5.2 69.47% · Gemini 4 Neon 68.56% · Opus 5.5 67.85% · Gemini 4 Argon 67.66% |
| Excel Modeling Benchmark v1.1 (build financial models in Excel) | /benchmarks/emb-v1-1 | 2026-11-19 | Fable 5.2 77.38% · Fable 5.1 76.73% · Gemini 4 Carbon 76.47% · Gemini 4 Neon 76.46% ($3.82) · GPT-6.2 Astra 76.03% ($2.80) |
| Vals Finance Index | /benchmarks | 2026-11-19 | Gemini 4 Neon, Gemini 4 Carbon, Gemini 4 Hydrogen (names only) |
| Autoform-Hard (formalize research math in Lean 4) | /benchmarks/autoform_hard | 2026-11-18 | GPT-6.2 Astra 87.50% · Fable 5.2 85.71% · GPT-6.2 Sol 85.71% ($8.09) · Gemini 4 Carbon 71.43% |
| SRE Bench (reverse-engineer binaries) | /benchmarks/srebench | 2026-11-19 | GPT-6 Astra 56.87% · GPT-6.1 Sol 50.76% · Gemini 4 Argon 44.27% · Opus 5.5 33.59% |
| Swarm Speed (4-agent team vs single agent) | /benchmarks/swarm_speed | 2026-11-23 | No per-model table; teams finish 1.2-1.3x sooner (1.3-1.8x in SWE) at ~3x tokens, final score within 3 pts |
| Multimodal Index | /benchmarks/vals_multimodal_index | 2026-08-11 (archived) | Fable 5 74.15%, Opus 5 73.90%, Kimi K3 73.42% |

## 6. SWE-bench family
- **SWE-bench Verified** official site (https://www.swebench.com/verified.html): leaderboard table loads dynamically; no rows readable. Vals has archived its Verified board. Aggregator llm-stats (https://llm-stats.com/benchmarks/swe-bench-verified, updated 2026-11-26, **all 125 rows self-reported, 0 verified**): Claude Fable 5 95.0%, Claude Mythos Preview 93.9%, Ember-1 92.2%, Opus 4.8 88.6%. Saturated; low routing value.
- **SWE-bench Pro**: Scale Labs public board (https://labs.scale.com/leaderboard/swe_bench_pro_public, no date) is stale: top is Muse Spark 1.1 61.5%, gpt-5.4 59.1%, claude-opus-4-6 51.9% — no 2026-H2 models. scale.com URL failed. Aggregator llm-stats (https://llm-stats.com/benchmarks/swe-bench-pro, updated 2026-11-26, **all self-reported**): Fable 5.2 93.0%, Opus 5.5 89.9%, Sonnet 5.5 81.3%, Qwen3.8 Max 67.7%, Grok 4.5 64.7%, GPT-5.6 Sol 64.6%. No GPT-6.x or Gemini 4 self-reports listed.
- **Multi-SWE-bench**: no current board found (benchlm.ai shows 1 model, March 2026). Stale.
- **Mistral (vendor-reported)**: Mistral Medium 3.5 77.6% SWE-bench Verified (https://mistral.ai/news/vibe-remote-agents-mistral-medium-3-5, 2026-04-29); Devstral 2 72.2% (Dec 2025).

## 7. Code review — ReviewBench (https://review-bench.ai/, entries dated Sep-Oct 2026)
- **Measures:** 219 real PRs / 187 repos / 19 languages; grounded F1 vs gold bug labels (GitHub/Microsoft-run, launched 2026-01-14).
- 1 OhMyBug 83.0% · 2 intent-review-agent 82.2% · 4 Copilot code review (Max) 75.7% (2026-10-16) · 5 Laude RevEngine + claude-opus-5.5 73.3% (2026-10-14) · 6 Copilot code review (Balanced) 72.7% · **7 Codex + GPT-5.6 Sol (Max) 70.2% (2026-10-08)** · 9 Klaussy + claude-opus-5-5 69.3% · 17 DeepSeek Harness Reviewer 64.8% · 19 Klaussy + claude-sonnet-5-5 63.1%.
- Caveat: benchmark is run by GitHub; "Copilot code review" is the PR-review product, not necessarily `copilot` CLI. No direct "Claude Code" entry; Codex is the only one of our 9 CLIs with a first-party entry.

## 8. Web research / BrowseComp
- BenchLM BrowseComp (https://www.benchlm.ai/benchmarks/browsecomp, updated 2026-11-23, **self-reported**): Atria Dawn Preview 92.5%, GPT-5.6 Sol 92.2%, Kimi K3.1 Pro 92.1%, GPT-6 Astra 91.5%, Claude Opus 5 90.8%. No Gemini 4 / Opus 5.5 / Grok 4.7 rows. Near-saturated (top within 0.4 pts).
- See also Arena Search (3f) and Vals Web Search Index (5).

## 9. Long context
Weak evidence for current frontier models. All frontier models in AA list 1M context except Grok 4.7 (500k).
- MRCR v2 8-needle 512k-1M (https://llm-stats.com/benchmarks/mrcr-v2-8-needle-512k-1m, updated 2026-11-26, self-reported, 4 rows): Muse Spark 1.3 0.981, GPT-5.6 Sol 0.738, GPT-5.6 Terra 0.725.
- MRCR 1M (https://benchlm.ai/benchmarks/mrcr1m, updated 2026-11-23, 4 rows): DeepSeek V4 Pro 83.5%, DeepSeek V4 Flash 0731 78.7%, Gemini 3.5 Flash 26.6%.
- AA-LCR: see section 4.
- Fiction.LiveBench: no 2026 data found (Epoch page shows no rows; source leaderboard last dated Mar 2025). Context Arena (contextarena.ai) returned only a title.

## 10. Math
- FrontierMath v2 Tier 4 (https://www.benchlm.ai/benchmarks/frontierMathV2Tier4, updated 2026-11-23): Fable 5.2 100%, GPT-6.2 Astra 100%, GPT-6.1 Sol 100%, Gemini 4 Neon 97.56%, Gemini 4 Carbon 95.12%, Opus 5.5 95.0%. Reported saturated.
- FrontierMath Erdős (Epoch, https://epoch.ai/benchmarks, launched 2026-09-03): GPT-6.1 Sol 3/68 solved, the only model listed.
- Epoch Capabilities Index (https://epoch.ai/benchmarks): Claude Fable 5.2 record 173 (2026-11-09, preliminary).
- Autoform-Hard: see Vals table.

## 11. Image / video generation by CLI
| CLI | Model it can reach | Best text-to-image rank | Best image-edit rank | Best video rank |
|---|---|---|---|---|
| codex | gpt-image-2 via built-in `image_gen` (newer 2.5/2.6 availability in Codex unverified) | GPT-Image family #1-3, #5-6; GPT-Image-2 (Medium) #5, 1382 | #1-3, #5-6 | none (Sora 2 Pro #13 T2V, not exposed in Codex) |
| grok | Grok Imagine Image 2.0 / Video 1.5 (`/imagine`, `/imagine-video`) | #8, 1318 | #7, 1437 | T2V #4, 1488; I2V #10, 1453 |
| agy (+ `gemini-api` CLI) | Nano Banana 2.1 / Gemini Omni video | #9, 1305 | #9, 1427 | **T2V #1 1540; I2V #1 1503** (Gemini Omni 1.2 Flash) |
| claude / copilot / vibe / opencode / goose | no native generator found | — | — | — |

Sources: arena.ai pages in 3g-3j; tool availability from codex.danielvaughan.com (2026-04-27), ai.google.dev/gemini-api/docs/cli, docs.x.ai image/video docs and Grok Build beta coverage (May 2026; may have changed).

## 12. Local / open-weight
- Released open weights best on AA Index: DeepSeek V4.1 Flash 1017 and GLM-5.3, both 32 (AA v5 article, 2026-10-27). Kimi K3.1 Pro 46-47 but weights not released as of that date.
- DeepSeek V4.1 Flash 1017: TB 4.1 38.5% (via Claude Code), Code Migration 67.52% at $1.76, SWE-bench MM 46.46% at $0.23, WebDev 1659.
- GLM-5.3: TB 4.1 41.2%; VCB 1-100 29.75%.
- Mistral Large 4: open-weight MoE, 1M ctx, public preview 2026-10-06 (Mistral changelog via search); TB 4.1 27.6%.
- Gemma 4 31B: WebDev 1371.
- Consumer-GPU picks are only from secondary blogs (e.g. Qwen3.8-27B for 24 GB, Sep 2026) and unverified.
- Sebastian Raschka (https://sebastianraschka.com/blog/2026/local-open-weight-llms-coding-harnesses.html, 2026-06-26): 30B MoE local models ~40 tok/s on Mac/DGX Spark are practical; Claude Code used ~2x the tokens of Codex on the same local tasks; harness choice matters as much as model. Did not test OpenCode/Goose.
- Goose: no 2026 benchmark found; relies on native tool calling; ships llama.cpp local inference (aaif.io blog).

## Unreachable / stale sources
- **Aider polyglot** (https://aider.chat/docs/leaderboards/): readable but last updated 2025-11-20; top gpt-5 (high) 88.0%. Stale, not used for routing.
- **LiveCodeBench** (https://livecodebench.github.io/leaderboard.html): only "Loading leaderboard data..." — no data. Vals' LCB board archived.
- **SWE-bench official** (swebench.com, verified.html): table not in fetched text.
- **SWE-bench Pro / Scale**: scale.com fetch failed; labs.scale.com readable but stale (no H2-2026 models).
- **Artificial Analysis**: intermittent ECONNREFUSED; Coding Agent Index harness scores, tokens/s and $/1M prices are JS charts, not extractable; image/video arena URLs 404.
- **benchmarks.github.com** (Copilot CLI vs Claude Code vs Codex harness comparison, added 2026-11-17): blocked by fetch policy. High-value; check manually.
- **thenewstack.io** (ReviewBench coverage): 403. **the-decoder.com**, **datalearner.com**: connection refused.
- **Fiction.LiveBench**, **contextarena.ai** (MRCR): no current data.
- **Multi-SWE-bench**, **DABstep**: no current leaderboard (DABstep validated board closed, v2 pending).
- **Epoch AI** per-benchmark tables: not in text (only ECI headline and FrontierMath Erdős).
