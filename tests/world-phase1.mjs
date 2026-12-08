import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import ts from "typescript";

const root = fileURLToPath(new URL("../", import.meta.url));
const ctx = vm.createContext({ structuredClone, JSON, Object, Array, Math, Date, Set, Map, Error, String, Number, RegExp });
const cache = new Map();
const stubs = { "node:crypto": { randomUUID: () => `id-${Math.random().toString(36).slice(2)}` } };
function load(id, parent = path.join(root, "entry.ts")) {
  if (Object.hasOwn(stubs, id)) return stubs[id];
  const base = id.startsWith("@/") ? path.join(root, "src", id.slice(2)) : id.startsWith(".") ? path.resolve(path.dirname(parent), id) : null;
  if (!base || !base.startsWith(root)) throw new Error(`Forbidden import ${id}`);
  const filename = [`${base}.ts`, path.join(base, "index.ts")].find(existsSync);
  if (!filename) throw new Error(`Missing import ${id}`);
  if (cache.has(filename)) return cache.get(filename).exports;
  const mod = { exports: {} }; cache.set(filename, mod);
  const compiled = ts.transpileModule(readFileSync(filename, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }, fileName: filename }).outputText;
  new vm.Script(`(function(exports,require,module){${compiled}\n})`, { filename }).runInContext(ctx)(mod.exports, child => load(child, filename), mod);
  return mod.exports;
}

const rules = load("@/lib/world/rules");
const traits = load("@/lib/world/traits");
const residents = load("@/lib/world/residents");
const vignettes = load("@/lib/world/vignettes");
const quests = load("@/lib/world/quests");
const atlas = load("@/lib/world/atlas");
const maps = load("@/lib/world/maps");

// 1. Companion trait derivation matches persona keywords & respects manual overrides.
const fighter = traits.deriveCompanionTraits({
  name: "乔家劲",
  personality: ["强壮", "讲义气", "直爽"],
  background: "精通格斗与拳法的硬汉保镖",
  relationshipKind: "FRIEND"
});
assert.equal(fighter.primary, "might", "strong fighter derives might as primary trait");

const detective = traits.deriveCompanionTraits({
  name: "林檎",
  personality: ["冷静", "理性", "敏锐"],
  background: "擅长心理分析与推理的心理咨询师",
  relationshipKind: "MENTOR"
});
assert.equal(detective.primary, "insight", "analytical persona derives insight as primary trait");

const overridden = traits.deriveCompanionTraits(
  { name: "余念安", personality: ["温柔"], relationshipKind: "LOVER" },
  { primary: "agility", secondary: "empathy" }
);
assert.equal(overridden.primary, "agility");
assert.equal(overridden.secondary, "empathy");
assert.equal(overridden.overridden, true);

// 2. All residents & vignettes stand on walkable oldcity tiles.
const oldcity = atlas.areaOf("oldcity");
for (const res of residents.RESIDENT_NPCS) {
  assert.ok(maps.isWalkable(maps.tileAt(oldcity, res.x, res.y)), `resident ${res.id} stands on walkable tile (${res.x},${res.y})`);
}
for (const vig of vignettes.WORLD_VIGNETTES) {
  assert.ok(maps.isWalkable(maps.tileAt(oldcity, vig.x, vig.y)), `vignette ${vig.id} stands on walkable tile (${vig.x},${vig.y})`);
}

// 3. Summoning residents requires visiting oldcity, is idempotent, and advances side:oldcity-hearth.
const start = rules.createInitialWorld("alice");
assert.throws(() => rules.applyAction(start, { kind: "resident:summon", residentId: "teahouse_keeper" }), /旧城环/);

let state = rules.enterTemplate(start, "oldcity");
state = rules.applyAction(state, { kind: "resident:summon", residentId: "teahouse_keeper" });
state = rules.applyAction(state, { kind: "resident:summon", residentId: "teahouse_keeper" }); // idempotent
assert.deepEqual([...state.residents], ["teahouse_keeper"]);
state = rules.applyAction(state, { kind: "resident:summon", residentId: "lamplighter" });
assert.equal(state.residents.length, 2);

// 4. Trait override action persists in WorldState.
state = rules.applyAction(state, { kind: "trait:set", companionId: "comp-1", primary: "might" });
assert.equal(state.companionTraits["comp-1"].primary, "might");

// 5. Companion vignette requires proximity & companion present, grants matched reward, and records memory-ready event.
state = { ...state, x: 22, y: 9 };
assert.throws(
  () => rules.applyAction(state, { kind: "vignette:trigger", vignetteId: "vignette:rusted_gate", companionId: "comp-1" }),
  /同行/
);
state = rules.applyAction(state, { kind: "invite", companionId: "comp-1" });
state = rules.applyAction(state, {
  kind: "vignette:trigger",
  vignetteId: "vignette:rusted_gate",
  companionId: "comp-1",
  companionName: "乔家劲",
  matched: true
});
assert.ok(state.completedVignettes.includes("vignette:rusted_gate"));
assert.equal(state.inventory.timber, 2);
assert.equal(state.inventory.stone, 1);
const lastEvent = state.events.at(-1);
assert.equal(lastEvent.kind, "vignette");
assert.deepEqual([...lastEvent.companionIds], ["comp-1"]);
assert.ok(lastEvent.text.includes("乔家劲"));

// 6. Side quest side:oldcity-hearth completes when 2 residents summoned + 1 vignette triggered.
const allQuests = quests.deriveQuests(state);
const hearth = allQuests.find(q => q.id === "side:oldcity-hearth");
assert.ok(hearth, "side:oldcity-hearth exists");
assert.equal(hearth.status, "completed");

console.log(`world phase 1: ${traits.COMPANION_TRAIT_ORDER.length} traits, ${residents.RESIDENT_NPCS.length} residents, ${vignettes.WORLD_VIGNETTES.length} vignettes passed.`);
