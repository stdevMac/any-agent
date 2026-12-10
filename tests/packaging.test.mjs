import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const PLUGIN = join(ROOT, "plugins", "any-agent");
const readJson = (...parts) => JSON.parse(readFileSync(join(ROOT, ...parts), "utf8"));

test("manifest versions stay in sync across package.json and plugin manifests", () => {
  const pkg = readJson("package.json");
  const claudePlugin = readJson("plugins", "any-agent", ".claude-plugin", "plugin.json");
  const codexPlugin = readJson("plugins", "any-agent", ".codex-plugin", "plugin.json");
  const claudeMarket = readJson(".claude-plugin", "marketplace.json");
  const codexMarket = readJson(".agents", "plugins", "marketplace.json");

  assert.ok(pkg.version, "package.json has a version");
  assert.equal(claudePlugin.version, pkg.version, ".claude-plugin/plugin.json matches package.json version");
  assert.equal(codexPlugin.version, pkg.version, ".codex-plugin/plugin.json matches package.json version");
  assert.equal(claudeMarket.plugins[0].version, pkg.version, ".claude-plugin/marketplace.json matches package.json version");

  assert.ok(existsSync(join(PLUGIN, claudePlugin.skills)), "claude plugin skills path exists");
  assert.ok(existsSync(join(PLUGIN, codexPlugin.skills)), "codex plugin skills path exists");
  assert.ok(existsSync(join(ROOT, claudeMarket.plugins[0].source)), "claude marketplace source exists");
  assert.ok(existsSync(join(ROOT, codexMarket.plugins[0].source.path)), "codex marketplace source path exists");
});

test("plugins/any-agent/data/routing.json matches canonical research/routing.json", () => {
  const src = readJson("research", "routing.json");
  const built = readJson("plugins", "any-agent", "data", "routing.json");
  assert.deepEqual(built, src);
  assert.ok(Array.isArray(built.categories) && built.categories.length >= 15);
  for (const cat of built.categories) {
    assert.ok(cat.task && !cat.task.includes("/"), `clean category slug: ${cat.task}`);
    assert.ok(Array.isArray(cat.keywords) && cat.keywords.length > 0, `keywords for ${cat.task}`);
    assert.ok(Array.isArray(cat.ranking) && cat.ranking.length > 0, `ranking for ${cat.task}`);
    if (cat.card) {
      assert.ok(existsSync(join(PLUGIN, "skills", "any-agent", cat.card)), `card exists: ${cat.card}`);
    }
  }
});

test("agents.json has valid research_notes paths, matching cards, and no orphan cards", () => {
  const { agents } = readJson("plugins", "any-agent", "data", "agents.json");
  const cardsDir = join(PLUGIN, "skills", "any-agent", "agents");
  for (const [id, agent] of Object.entries(agents)) {
    assert.ok(agent.research_notes, `research_notes present for ${id}`);
    assert.ok(existsSync(join(ROOT, agent.research_notes)), `research_notes exists for ${id}: ${agent.research_notes}`);
    assert.ok(existsSync(join(cardsDir, `${id}.md`)), `card exists for ${id}`);
  }
  const cardFiles = readdirSync(cardsDir).filter((f) => f.endsWith(".md"));
  for (const f of cardFiles) {
    const id = f.slice(0, -3);
    assert.ok(agents[id], `no orphan card: ${f}`);
  }
});

test("research/live result keys map to real agent IDs", () => {
  const { agents } = readJson("plugins", "any-agent", "data", "agents.json");
  const liveDir = join(ROOT, "research", "live");
  for (const f of readdirSync(liveDir).filter((x) => x.endsWith(".json"))) {
    const doc = readJson("research", "live", f);
    for (const key of Object.keys(doc.results || {})) {
      const baseId = key.split(":")[0];
      assert.ok(agents[baseId], `${f} result key "${key}" maps to known agent "${baseId}"`);
    }
  }
});
