# Other agent CLIs (beyond claude/codex/copilot/gemini/agy/grok/vibe/opencode/goose)

Verified 2026-11-25. A JSON column of "stream" means JSONL events only; "no" means text only. Per-CLI detail is in `<id>.json`.

| id | label | vendor | install | headless | JSON out | standout power | docs |
|---|---|---|---|---|---|---|---|
| cursor-agent | Cursor CLI | Anysphere | `curl https://cursor.com/install -fsS \| bash` | yes (`-p`) | yes (json/stream-json) | Cloud Agent handoff, `-w` worktrees | https://cursor.com/docs/cli/reference/parameters |
| qwen | Qwen Code | Alibaba | `npm i -g @qwen-code/qwen-code` | yes (`-p`) | yes (json array/stream-json) | `--json-schema`, `--max-wall-time`/`--max-tool-calls` budgets | https://qwenlm.github.io/qwen-code-docs/en/users/features/headless/ |
| kimi | Kimi Code CLI | Moonshot | `curl -fsSL https://code.kimi.com/kimi-code/install.sh \| bash` | yes (`-p`) | stream only | imports Claude Code/Codex sessions | https://moonshotai.github.io/kimi-code/en/ |
| amp | Amp | Amp (ex-Sourcegraph) | `curl -fsSL https://ampcode.com/install.sh \| bash` | yes (`-x`) | stream only | remote executors (orbs); `amp usage` | https://ampcode.com/docs/cli/execute-mode |
| droid | Factory Droid | Factory | `curl -fsSL https://app.factory.ai/cli \| sh` | yes (`droid exec`) | yes (json/stream-json/jsonrpc) | read-only default, `--auto` tiers, missions | https://docs.factory.com/cli/droid-exec/overview |
| kiro-cli | Kiro CLI | AWS | `curl -fsSL https://cli.kiro.dev/install \| bash` | yes (`--no-interactive`) | stream only (v2/v3 engine) | spec mode, `--cloud` sandbox | https://kiro.dev/docs/cli/headless/ |
| q | Amazon Q Developer CLI | AWS | (deprecated → Kiro CLI) | yes | no | none (legacy) | https://github.com/aws/amazon-q-developer-cli |
| cline | Cline CLI | Cline | `npm i -g cline` | yes | yes (NDJSON w/ usage+cost) | agent teams, hub daemon, scheduled agents | https://docs.cline.bot/cli/cli-reference.md |
| auggie | Augment Auggie | Augment Code | `npm i -g @augmentcode/auggie` | yes (`--print`) | yes (schema undocumented) | context engine, exposable as MCP | https://docs.augmentcode.com/cli/automation |
| crush | Crush | Charm | `brew install charmbracelet/tap/crush` | yes (`crush run`) | no (`crush session last --json` after) | LSP context, huge provider list | https://github.com/charmbracelet/crush |
| aider | Aider | Aider-AI (Paul Gauthier) | `python -m pip install aider-install && aider-install` | yes (`--message`) | no | git-native auto-commits, repo map | https://aider.chat/docs/scripting.html |
| openhands | OpenHands CLI | All Hands AI | `uv tool install openhands --python 3.12` | yes (`--headless`) | yes (JSONL) | per-action security_risk events (unmaintained since 2026-08) | https://github.com/OpenHands/OpenHands-CLI |
| cn | Continue CLI | Continue | `npm i -g @continuedev/cli` | yes (`-p`) | yes (final text only) | per-tool allow/ask/exclude, `--readonly` | https://docs.continue.dev/cli/overview |
| oz | Warp Oz CLI | Warp | `brew tap warpdotdev/warp && brew install --cask oz` | yes (`oz agent run`) | no | `run-cloud --harness oz\|claude\|codex` | https://docs.warp.dev/agents/cli/oz-cli.md |
| warp | Warp terminal agent | Warp | app | no (interactive) | no | built into the terminal | https://docs.warp.dev |
| junie | Junie CLI | JetBrains | `npm i -g @jetbrains/junie` | yes | yes (json/json-stream, fields undocumented) | BYOK, `--effort` | https://junie.jetbrains.com/docs/junie-headless.html |
| iflow | iFlow CLI | iFlow (Alibaba) | `npm i -g @iflow-ai/iflow-cli` | yes (`-p`) | partial (exec-info file) | DEAD: service shut down 2026-04-17 | https://github.com/iflow-ai/iflow-cli |
| plandex | Plandex | Plandex | `curl -sL https://plandex.ai/install.sh \| bash` | semi (`tell --apply`) | no | diff sandbox; STALE, needs self-hosted server | https://github.com/plandex-ai/plandex |
| roo | Roo Code CLI | Roo Code | `curl -fsSL https://raw.githubusercontent.com/RooCodeInc/Roo-Code/main/apps/cli/install.sh \| sh` | yes (`-p`) | yes (json/stream-json, cost) | ARCHIVED 2026-05-15 | https://github.com/RooCodeInc/Roo-Code |
| devin | Devin CLI | Cognition | `curl -fsSL https://cli.devin.ai/install.sh \| bash` | yes (`-p`) | no (text; ATIF export) | OS sandbox, `--cloud` handoff to Devin | https://docs.devin.ai/cli |
| kilo | Kilo Code CLI | Kilo Code | `npm i -g @kilocode/cli` | yes (`kilo run`) | yes (NDJSON, opencode-style) | Kilo Gateway many models, `kilo stats` | https://kilo.ai/docs/cli |
| ollama | Ollama | Ollama | `curl -fsSL https://ollama.com/install.sh \| sh` | yes (`ollama run m "p"`) | no (`--format json` constrains the answer only) | free local models; `ollama launch` | https://docs.ollama.com/cli |
| lms | LM Studio CLI | Element Labs | app, or `curl -fsSL https://lmstudio.ai/install.sh \| bash` | yes (`lms chat -p`) | no | headless local server | https://lmstudio.ai/docs/cli |
| llm | llm | Simon Willison | `pipx install llm` | yes | yes (`--json`) | SQLite logging of every prompt, plugins, `--schema` | https://llm.datasette.io |
| hermes | Hermes Agent | Nous Research | `curl -fsSL https://hermes-agent.nousresearch.com/install.sh \| bash` | yes (`-z`) | stream + usage file | `--run-budget`, `hermes usage --json` | https://github.com/NousResearch/hermes-agent |
| muse | Muse Code | Meta | `curl -fsSL https://dev.meta.ai/install.sh \| bash` | yes (`muse exec`) | yes (JSONL) | OS sandbox + network proxy, `--max-model-steps`; TB 4.1 rank 18 | https://dev.meta.ai/docs/muse-code |
| pi | Pi coding agent | Earendil (badlogic) | `curl -fsSL https://pi.dev/install.sh \| sh` | yes | yes (JSONL w/ cost, RPC mode) | minimal hackable harness | https://github.com/badlogic/pi-mono |
| letta | Letta Code | Letta | `npm i -g @letta-ai/letta-code` | yes (`-p`) | yes (json/stream-json) | memory that persists across runs | https://docs.letta.com/letta-code/headless |
| forgecode | ForgeCode | Antinomy | `curl -fsSL https://forgecode.dev/cli \| sh` | yes (`-p`) | no | read-only `sage` / planner `muse` agents; binary `forge` collides with Foundry | https://github.com/antinomyhq/forge |
| codebuddy | CodeBuddy Code | Tencent | `npm i -g @tencent-ai/codebuddy-code` | yes (`-p`) | yes (json/stream-json, Claude-Code-compatible) | sandbox flag | https://www.workbuddy.ai/docs/cli/cli-reference |
| acli | Rovo Dev CLI | Atlassian | ACLI, then `acli rovodev auth login` | yes (`acli rovodev run`) | no | Jira/Confluence context, `serve` mode | https://support.atlassian.com/rovo/docs/rovo-dev-cli-commands/ |
| codebuff | Codebuff | Codebuff | not verified | no (SDK only) | no | multi-agent; headless only via SDK | https://github.com/CodebuffAI/codebuff |
| qodo | Qodo Command | Qodo | not verified | claimed (`--ci`), flags unconfirmed | unknown | agent-as-config TOML | https://docs.qodo.ai (flags unconfirmed) |
| jules | Jules CLI | Google | not verified | async only (`jules remote new`) | no | asynchronous cloud tasks against GitHub repos | https://jules.google |
| trae-cli | Trae Agent | ByteDance | from source (pip/uv) | yes (`trae-cli run`) | trajectory file | research-grade, little maintenance | https://github.com/bytedance/trae-agent |
| neovate | Neovate Code | Ant Group | `npm i -g @neovate/code` | unconfirmed | unknown | open-source Claude-Code-like | https://github.com/neovateai/neovate-code |
| tabnine | Tabnine CLI | Tabnine | enterprise Docker | enterprise only | unknown | on-premises | https://docs.tabnine.com |
| windsurf | Windsurf | Cognition | n/a | no CLI (now Devin Desktop; terminal agent = devin) | — | — | https://devin.ai/blog/windsurf-is-now-devin-desktop |
| replit | Replit Agent | Replit | n/a | no official CLI (in-browser only) | — | — | https://docs.replit.com |
| chelper | Z.ai Coding Helper | Zhipu / Z.ai | `npm i -g @z_ai/coding-helper` | no (configurator only; points Claude Code/OpenCode/Pi at GLM) | — | GLM Coding Plan setup | https://docs.z.ai/devpack/extension/coding-tool-helper |
| deepcode | Deep Code (community) | community, listed by DeepSeek | `npm i -g @vegamo/deepcode-cli` | not researched | — | DeepSeek has no first-party CLI | https://api-docs.deepseek.com/quick_start/agent_integrations/deepcode/ |

Not researched in depth (no official headless CLI found or nothing material): Kode, Mux (desktop app), MiniMax (no first-party CLI; use its models via claude/opencode), Blackbox CLI, Sourcegraph Cody CLI (superseded by Amp), Zed (editor, ACP host), Perplexity, Cohere, Apple.

## Binary collisions to handle in the runtime
- `agent`: on this machine `~/.local/bin/agent` is Grok's binary. Cursor's installer also creates `agent`, and whichever installer ran last owns the name, so always call `cursor-agent`.
- `forge`: Foundry (`~/.foundry/bin/forge`) here, not ForgeCode. Before running it, check that `forge --version` reports ForgeCode.
- `q` (Amazon Q) is deprecated, so use `kiro-cli`.
