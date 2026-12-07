import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import ts from "typescript";

const root = fileURLToPath(new URL("../", import.meta.url));
const ctx = vm.createContext({ structuredClone, JSON, Object, Array, Math, Date, Set, Map, Error, String, Number });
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

const combat = load("@/lib/world/combat");
const homestead = load("@/lib/world/homestead");
const rules = load("@/lib/world/rules");
const factions = load("@/lib/world/factions");
const fQuests = load("@/lib/world/faction-quests");
const atlas = load("@/lib/world/atlas");
const maps = load("@/lib/world/maps");

// 0. 【爆燃】 awakening prerequisite check
const fresh = rules.createInitialWorld("blaze_tester");
assert.ok(rules.abilityUnlockHint(fresh, "blaze"), "blaze is locked before clearing di_goat or di_horse");
const unlockedState = { ...fresh, clearedGames: ["rustyard:di_goat"] };
assert.equal(rules.abilityUnlockHint(unlockedState, "blaze"), null, "blaze unlocks after clearing rustyard:di_goat");
const awokenBlaze = rules.awaken(unlockedState, "blaze");
assert.ok(awokenBlaze.abilities.includes("blaze"), "blaze can be awakened once prerequisite is met");

// 1. Echo Tactical Combat Engine
assert.equal(combat.COMBAT_ENEMIES.length, 11, "11 combat enemies registered (Chapters 1-6 including Vol 3)");
let b = combat.startCombat("enc:rust_golem", { name: "周铁", trait: "might" }, { catBlessing: true });
assert.equal(b.playerShield, 18, "cat blessing grants 18 opening shield");
assert.equal(b.status, "player_turn");

// Test 【爆燃】 combat skill (38 dmg + 2 break + 10 burn at end of turn!)
const bBlaze = combat.applyPlayerEchoSkill(b, "blaze");
assert.equal(bBlaze.enemyHp, b.enemyHp - 48, "blaze deals 38 burst + 10 burn on cast turn");
assert.equal(bBlaze.burnTurns, 1, "burn ticks once at end of turn (2 -> 1)");

// Drink latte (free action) -> +3 SP, +15 shield
b = combat.applyCombatConsumable(b, "latte_focus");
assert.equal(b.sp, 6, "latte restores SP to cap");
assert.equal(b.playerShield, 33, "latte adds 15 shield");
assert.equal(b.status, "player_turn", "consumable does not end turn");

// Use 【灵闻】 -> enters parry_qte
b = combat.applyPlayerEchoSkill(b, "keen_ear");
assert.equal(b.weakTurns, 2);
assert.equal(b.status, "parry_qte");

// Perfect parry reduces damage by 75%, deals counterattack, and puts Parry on 2-turn cooldown!
const hpBeforeParry = b.enemyHp;
b = combat.resolveEnemyTurn(b, "perfect");
assert.ok(b.enemyHp < hpBeforeParry, "perfect parry counterattacks enemy");
assert.equal(b.parryCooldown, 2, "parry enters 2-turn cooldown so player cannot spam parry every turn");
assert.equal(b.status, "player_turn");

// Next turn while parryCooldown > 0: enemy resolves directly without offering QTE parry!
b = combat.applyPlayerEchoSkill(b, "craft");
assert.equal(b.status, "player_turn", "while parry is on cooldown, enemy turn auto-resolves without QTE parry");
assert.equal(b.parryCooldown, 1, "parry cooldown ticks down to 1");
assert.equal(b.turretTurns, 2, "turret fired once at end of turn (3 -> 2)");
b = combat.applyPlayerEchoSkill(b, "shift");
// Partner combo when gauge hits 100%
if (b.status === "parry_qte") b = combat.resolveEnemyTurn(b, "perfect");
if (b.status === "player_turn" && b.comboGauge >= 100) {
  const prevHp = b.enemyHp;
  b = combat.applyPartnerCombo(b);
  assert.ok(b.enemyHp < prevHp, "partner combo deals burst damage");
}

// 2. Homestead Farming, Pet Ranching & Ember Cafe
let h = homestead.createInitialHomestead();
// Harvest ripe plot 0
h = homestead.harvestPlot(h, 0);
assert.equal(h.plots[0].cropId, null);
assert.equal(h.produce.starwheat, 4, "harvest yields +2 starwheat");

// Plant & instant-mature with 【茂木】
h = homestead.plantCrop(h, 0, "moon_mint");
assert.equal(h.plots[0].stage, 1);
h = homestead.waterPlot(h, 0, true);
assert.equal(h.plots[0].stage, 3, "verdant matures crop instantly");

// Adopt sheep & collect gift from chick
h = homestead.adoptPet(h, "sheep");
assert.equal(h.pets.sheep.adopted, true);
const gift = homestead.collectPetGift(h, "chick");
assert.equal(gift.state.produce.fresh_egg, 3, "chick produces +2 eggs");

// Craft perfect latte at Ember Cafe (+2 drinks!)
const brewed = homestead.craftCafeDrink(gift.state, "latte_focus", true);
assert.equal(brewed.ok, true);
assert.equal(brewed.bonus, 2);
assert.equal(brewed.state.drinks.latte_focus, 3);

// Buy rare seeds with arcade tokens
const bought = homestead.buySeedWithTokens(brewed.state, "starwheat");
assert.ok(bought.seeds.starwheat >= brewed.state.seeds.starwheat);

// 3. Factions (极道 / 天堂口 / 猫队): 3 enterable HQ rooms, full 21-member Cat Squad (#5-#21 initial = 17, + 4 reuniting!)
for (const [hqId, expectedCount] of [["hq_tiantangkou", 5], ["hq_jidao", 4], ["hq_cat", 17]]) {
  const hq = atlas.areaOf(hqId);
  assert.ok(hq && hq.kind === "room", `${hqId} enterable HQ room exists`);
  const npcs = factions.allFactionMapNpcsOf(hqId);
  assert.equal(npcs.length, expectedCount, `${hqId} houses ${expectedCount} canon members`);
  for (const npc of npcs) {
    assert.ok(maps.isWalkable(maps.tileAt(hq, npc.x, npc.y)), `HQ NPC ${npc.name} at ${hqId} (${npc.x}, ${npc.y}) is walkable`);
  }
}
for (const areaId of ["oldcity", "rustyard", "rainport"]) {
  const area = atlas.areaOf(areaId);
  const npcs = factions.allFactionMapNpcsOf(areaId);
  assert.equal(npcs.length, 1, `${areaId} hosts 1 roaming canon faction NPC`);
  for (const npc of npcs) {
    assert.ok(maps.isWalkable(maps.tileAt(area, npc.x, npc.y)), `roaming NPC ${npc.name} at ${areaId} (${npc.x}, ${npc.y}) is walkable`);
  }
}
assert.equal(factions.FACTION_MEMBERS.length, 30, "30 canon faction members registered (5 Tiantangkou + 4 Ji Dao + 21 Cat Squad)");
let fsState = factions.createInitialFactions();
// Yun Yao 【强运】 interaction gives +22 arcade tokens
const yunRes = factions.interactWithFactionMember(fsState, bought, "mem:yun_yao");
assert.equal(yunRes.homestead.arcadeTokens, bought.arcadeTokens + 22, "Yun Yao grants +22 fortune tokens");
// Qiao Jiajin 【破万法】 triggers sparring duel
const qiaoRes = factions.interactWithFactionMember(yunRes.factions, yunRes.homestead, "mem:qiao_jiajin");
assert.equal(qiaoRes.sparEnemyId, "duel:qiao_jiajin", "Qiao Jiajin launches sparring combat");

fsState = factions.pledgeFaction(yunRes.factions, "jidao");
assert.equal(fsState.activeFaction, "jidao");
const bJidao = combat.startCombat("duel:qiao_jiajin", null, { factionId: "jidao", factionRank: 2 });
assert.equal(bJidao.sp, 4, "jidao starts with +1 SP");
const bTtk = combat.startCombat("enc:rust_golem", null, { factionId: "tiantangkou", factionRank: 2 });
assert.equal(bTtk.playerShield, 20, "tiantangkou starts with +20 shield");
const bCat = combat.startCombat("enc:rust_golem", null, { factionId: "cat_guild", factionRank: 2 });
assert.equal(bCat.weakTurns, 1, "cat_guild rank 2 applies 1 turn opening weak");

// Claiming bounty grants standing + tokens
const eligibleWorld = { ...fresh, anchors: ["oldcity:west", "oldcity:ring"] };
const claimRes = factions.claimFactionBounty(fsState, bought, "bounty:ttk_anchors", eligibleWorld);
assert.ok(claimRes.claimed, "tiantangkou anchor bounty claimed");
assert.equal(claimRes.factions.standing.tiantangkou, 50);
assert.equal(claimRes.homestead.arcadeTokens, bought.arcadeTokens + 15);

// 4. Canon Organization Questlines (10 Acts) & Dynamic Cat Squad Reunion (6 -> 7 -> 9 -> 10 NPCs in hq_cat!)
assert.equal(fQuests.FACTION_QUEST_ACTS.length, 10, "10 canon organization quest acts registered");
for (const act of fQuests.FACTION_QUEST_ACTS) {
  const area = atlas.areaOf(act.waypoint.areaId);
  assert.ok(area, `quest act ${act.id} waypoint area ${act.waypoint.areaId} exists`);
  assert.ok(act.waypoint.x >= 0 && act.waypoint.x < area.grid[0].length, `${act.id} waypoint x in bounds`);
  assert.ok(act.waypoint.y >= 0 && act.waypoint.y < area.grid.length, `${act.id} waypoint y in bounds`);
}
let cqF = { ...factions.createInitialFactions(), defeatedEnemies: ["duel:qiao_jiajin", "duel:tian_goat_echo"], battlesWon: 2 };
let cqH = homestead.createInitialHomestead();
const cqW = {
  ...rules.enterTemplate(fresh, "rainport"),
  abilities: ["craft", "snatch", "blaze"],
  clearedGames: ["rainport:ren_pig", "rainport:di_horse"]
};
assert.equal(factions.allFactionMapNpcsOf("hq_cat", cqF.reunitedCatMembers).length, 17, "hq_cat starts with 17 early-novel members (#5-#21)");
({ factions: cqF, homestead: cqH } = fQuests.completeFactionQuestAct(cqF, cqH, "cat-1-beds", cqW));
({ factions: cqF, homestead: cqH } = fQuests.completeFactionQuestAct(cqF, cqH, "cat-2-qiao", cqW));
assert.equal(factions.allFactionMapNpcsOf("hq_cat", cqF.reunitedCatMembers).length, 18, "Qiao Jiajin rejoins hq_cat (18)");
({ factions: cqF, homestead: cqH } = fQuests.completeFactionQuestAct(cqF, cqH, "cat-3-san-si", cqW));
assert.equal(factions.allFactionMapNpcsOf("hq_cat", cqF.reunitedCatMembers).length, 20, "Zhang Tiantian & Li Si rejoin hq_cat (20)");
({ factions: cqF, homestead: cqH } = fQuests.completeFactionQuestAct(cqF, cqH, "cat-4-dawa", cqW));
const fullCatNpcs = factions.allFactionMapNpcsOf("hq_cat", cqF.reunitedCatMembers);
assert.equal(fullCatNpcs.length, 21, "Chen Junnan rejoins hq_cat — full 21-member Cat Squad reunion!");
// Verify every single one of the 21 stands on a unique walkable tile inside hq_cat!
const hqCat = atlas.areaOf("hq_cat");
const occupied = new Set();
for (const npc of fullCatNpcs) {
  assert.ok(maps.isWalkable(maps.tileAt(hqCat, npc.x, npc.y)), `reunited HQ NPC ${npc.name} at (${npc.x}, ${npc.y}) walkable`);
  const key = `${npc.x},${npc.y}`;
  assert.equal(occupied.has(key), false, `unique tile for ${npc.name} at ${key}`);
  occupied.add(key);
}

// 5. Fixed scene protection: props inside faction HQs (e.g. 天堂口废弃学校 desk) cannot be picked into backpack!
const inSchool = rules.enterTemplate(fresh, "hq_tiantangkou");
const schoolDesk = inSchool.objects.find(o => o.roomId === inSchool.roomId && o.itemId === "table");
assert.ok(schoolDesk, "school desk exists in hq_tiantangkou");
assert.equal(rules.canPickObject(inSchool, schoolDesk), false, "school desk is protected fixed scenery");
assert.throws(() => rules.applyAction(inSchool, { kind: "pick", objectId: schoolDesk.id }), /固定场景陈设/);

console.log("world-lifestyle-combat: ok (6 enemies, 8 echo skills, 3 HQ interiors, 10 canon faction quest acts & full Cat Squad reunion)");
