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

const rules = load("@/lib/world/rules");
const atlas = load("@/lib/world/atlas");
const maps = load("@/lib/world/maps");
const story = load("@/lib/world/story");
const zodiac = load("@/lib/world/zodiac-games");
const anchors = load("@/lib/world/anchors");
const allies = load("@/lib/world/allies");

// 1. Rustyard map dimensions, outer sky/wall closure, and key coordinate walkability.
const rustyard = atlas.areaOf("rustyard");
assert.ok(rustyard, "rustyard template exists");
assert.equal(rustyard.grid.length, 80, "rustyard height is 80");
assert.equal(rustyard.grid[0].length, 128, "rustyard width is 128");
for (let x = 0; x < 128; x++) {
  assert.equal(maps.isWalkable(maps.tileAt(rustyard, x, 0)), false, `top border non-walkable at (${x}, 0)`);
  assert.equal(maps.isWalkable(maps.tileAt(rustyard, x, 79)), false, `bottom border non-walkable at (${x}, 79)`);
}
for (let y = 0; y < 80; y++) {
  assert.equal(maps.isWalkable(maps.tileAt(rustyard, 0, y)), false, `left border non-walkable at (0, ${y})`);
  assert.equal(maps.isWalkable(maps.tileAt(rustyard, 127, y)), false, `right border non-walkable at (127, ${y})`);
}
for (const a of anchors.anchorsOf("rustyard")) {
  assert.ok(maps.isWalkable(maps.tileAt(rustyard, a.x, a.y)), `anchor ${a.id} at (${a.x}, ${a.y}) is walkable`);
}
for (const ally of allies.storyAlliesOf("rustyard")) {
  assert.ok(maps.isWalkable(maps.tileAt(rustyard, ally.x, ally.y)), `ally ${ally.id} at (${ally.x}, ${ally.y}) is walkable`);
}
for (const t of zodiac.trialsOf("rustyard")) {
  assert.ok(maps.isWalkable(maps.tileAt(rustyard, t.x, t.y)), `trial ${t.id} at (${t.x}, ${t.y}) is walkable`);
}

// 2. Diverse Zodiac minigame protocol: minigame_win, minigame_phase_clear, minigame_hit.
const ratTrial = zodiac.trialById("rustyard:ren_rat");
const ratStart = zodiac.startZodiacSession(ratTrial, { id: "shen_zhi", name: "沈知", trait: "sharp" });
assert.equal(ratStart.status, "active");
const ratHit = zodiac.applyZodiacChoice(ratStart, "minigame_hit");
assert.equal(ratHit.session.turnsLeft, ratStart.turnsLeft - 1, "minigame_hit decrements turnsLeft");
const ratWin = zodiac.applyZodiacChoice(ratHit.session, "minigame_win");
assert.equal(ratWin.session.status, "won", "minigame_win wins rat stealth trial");
assert.equal(ratWin.won, true, "rat win sets won: true");
assert.ok(ratTrial.rewardDao > 0, "rat trial grants Dao");

const rabbitTrial = zodiac.trialById("rustyard:ren_rabbit");
const rabbitStart = zodiac.startZodiacSession(rabbitTrial, { id: "shen_zhi", name: "沈知", trait: "sharp" });
const rabbitWin = zodiac.applyZodiacChoice(rabbitStart, "minigame_win");
assert.equal(rabbitWin.session.status, "won", "minigame_win wins rabbit timing escape");

const tianTrial = zodiac.trialById("rustyard:tian_goat");
const tianStart = zodiac.startZodiacSession(tianTrial, { id: "shen_zhi", name: "沈知", trait: "sharp" });
assert.equal(tianStart.phase, 1, "tian_goat starts at phase 1");
const tianP1 = zodiac.applyZodiacChoice(tianStart, "minigame_phase_clear");
assert.equal(tianP1.session.phase, 2, "tian_goat advances to phase 2 (parry)");
const tianP2 = zodiac.applyZodiacChoice(tianP1.session, "minigame_phase_clear");
assert.equal(tianP2.session.phase, 3, "tian_goat advances to phase 3 (psychological finale)");
assert.equal(tianP2.session.status, "active", "tian_goat remains active in phase 3");

// 3. Chapter 1 & Chapter 2 story beat progression and waypoint bounds check.
function assertWaypointInBounds(beat) {
  assert.ok(beat && beat.id, "beat has id");
  if (!beat.waypoint) return;
  const area = atlas.areaOf(beat.waypoint.areaId);
  assert.ok(area, `waypoint area ${beat.waypoint.areaId} exists for ${beat.id}`);
  assert.ok(beat.waypoint.x >= 0 && beat.waypoint.x < area.grid[0].length, `waypoint x in bounds for ${beat.id}`);
  assert.ok(beat.waypoint.y >= 0 && beat.waypoint.y < area.grid.length, `waypoint y in bounds for ${beat.id}`);
}

let w = rules.createInitialWorld("story_tester");
const b1 = story.currentStoryBeat(w, []);
assert.equal(b1.id, "ch1-act1-wake");
assertWaypointInBounds(b1);

// Enter oldcity
w = rules.enterTemplate(w, "oldcity");
const b2 = story.currentStoryBeat(w, []);
assert.equal(b2.id, "ch1-act2-west");
assertWaypointInBounds(b2);

// Light west anchor -> ch1-act2-bell
w = { ...w, anchors: [...w.anchors, "oldcity:west"] };
const b3 = story.currentStoryBeat(w, []);
assert.equal(b3.id, "ch1-act2-bell");
assertWaypointInBounds(b3);

// Inspect central bronze bell -> ch1-act3-canal
const b4 = story.currentStoryBeat(w, ["clockTower"]);
assert.equal(b4.id, "ch1-act3-canal");
assertWaypointInBounds(b4);

// Light canal anchor -> ch1-act3-gate
w = { ...w, anchors: [...w.anchors, "oldcity:canal"] };
const b5 = story.currentStoryBeat(w, ["clockTower"]);
assert.equal(b5.id, "ch1-act3-gate");
assertWaypointInBounds(b5);

// Enter rustyard
w = rules.enterTemplate(w, "rustyard");
const b6 = story.currentStoryBeat(w, []);
assert.equal(b6.id, "ch2-act1-enter");
assertWaypointInBounds(b6);

// Light rustyard:gate
w = { ...w, anchors: [...w.anchors, "rustyard:gate"] };
const b7 = story.currentStoryBeat(w, []);
assert.equal(b7.id, "ch2-act1-shenzhi");
assertWaypointInBounds(b7);

// Meet Shen Zhi
w = { ...w, metAllies: ["ally:quiet_doctor"], activeAllyId: "ally:quiet_doctor" };
const b8 = story.currentStoryBeat(w, []);
assert.equal(b8.id, "ch2-act2-rat");
assertWaypointInBounds(b8);

// Clear ren_rat
w = { ...w, clearedGames: ["rustyard:ren_rat"] };
const b9 = story.currentStoryBeat(w, []);
assert.equal(b9.id, "ch2-act2-rabbit");
assertWaypointInBounds(b9);

// Clear ren_rabbit
w = { ...w, clearedGames: ["rustyard:ren_rat", "rustyard:ren_rabbit"] };
const b10 = story.currentStoryBeat(w, []);
assert.equal(b10.id, "ch2-act2-digoat");
assertWaypointInBounds(b10);

// Clear di_goat
w = { ...w, clearedGames: ["rustyard:ren_rat", "rustyard:ren_rabbit", "rustyard:di_goat"] };
const b11 = story.currentStoryBeat(w, []);
assert.equal(b11.id, "ch2-act3-tiangoat");
assertWaypointInBounds(b11);

// Clear tian_goat -> Chapter 3 Act 1 (Yellow Door hook!)
w = { ...w, clearedGames: ["rustyard:ren_rat", "rustyard:ren_rabbit", "rustyard:di_goat", "rustyard:tian_goat"] };
const b12 = story.currentStoryBeat(w, []);
assert.equal(b12.id, "ch3-act1-yellowdoor");
assertWaypointInBounds(b12);

// 4. Chapter 3 (Rainport 84x54) map bounds, walkability, 3 new Zodiac trials & 10-beat progression.
const rainport = atlas.areaOf("rainport");
assert.ok(rainport, "rainport template exists");
assert.equal(rainport.grid.length, 80, "rainport height is 80");
assert.equal(rainport.grid[0].length, 128, "rainport width is 128");
for (const a of anchors.anchorsOf("rainport")) {
  assert.ok(maps.isWalkable(maps.tileAt(rainport, a.x, a.y)), `rainport anchor ${a.id} walkable`);
}
for (const ally of allies.storyAlliesOf("rainport")) {
  assert.ok(maps.isWalkable(maps.tileAt(rainport, ally.x, ally.y)), `rainport ally ${ally.id} walkable`);
}
for (const t of zodiac.trialsOf("rainport")) {
  assert.ok(maps.isWalkable(maps.tileAt(rainport, t.x, t.y)), `rainport trial ${t.id} walkable`);
}

// Enter rainport
w = rules.enterTemplate(w, "rainport");
const c1 = story.currentStoryBeat(w, []);
assert.equal(c1.id, "ch3-act1-pier");
assertWaypointInBounds(c1);

// Light pier anchor
w = { ...w, anchors: [...w.anchors, "rainport:pier"] };
const c2 = story.currentStoryBeat(w, []);
assert.equal(c2.id, "ch3-act1-chenbo");
assertWaypointInBounds(c2);

// Meet Ferryman Chen Bo
w = { ...w, metAllies: [...w.metAllies, "ally:ferryman"] };
const c3 = story.currentStoryBeat(w, []);
assert.equal(c3.id, "ch3-act2-screen");
assertWaypointInBounds(c3);

// Inspect sluice screen -> ch3-act2-snake
const c4 = story.currentStoryBeat(w, ["rainport:deadScreen:20,10"]);
assert.equal(c4.id, "ch3-act2-snake");
assertWaypointInBounds(c4);

// Clear ren_snake -> ch3-act2-alley
w = { ...w, clearedGames: [...w.clearedGames, "rainport:ren_snake"] };
const c5 = story.currentStoryBeat(w, ["rainport:deadScreen:20,10"]);
assert.equal(c5.id, "ch3-act2-alley");
assertWaypointInBounds(c5);

// Inspect pawnshop screen -> ch3-act2-pig
const c6 = story.currentStoryBeat(w, ["rainport:deadScreen:20,10", "rainport:deadScreen:20,40"]);
assert.equal(c6.id, "ch3-act2-pig");
assertWaypointInBounds(c6);

// Clear ren_pig -> ch3-act3-bridge
w = { ...w, clearedGames: [...w.clearedGames, "rainport:ren_pig"] };
const c7 = story.currentStoryBeat(w, ["rainport:deadScreen:20,10", "rainport:deadScreen:20,40"]);
assert.equal(c7.id, "ch3-act3-bridge");
assertWaypointInBounds(c7);

// Light bridge anchor -> ch3-act3-dihorse
w = { ...w, anchors: [...w.anchors, "rainport:bridge"] };
const c8 = story.currentStoryBeat(w, ["rainport:deadScreen:20,10", "rainport:deadScreen:20,40"]);
assert.equal(c8.id, "ch3-act3-dihorse");
assertWaypointInBounds(c8);

// Clear di_horse -> ch3-act4-mistgate
w = { ...w, clearedGames: [...w.clearedGames, "rainport:di_horse"] };
const c9 = story.currentStoryBeat(w, ["rainport:deadScreen:20,10", "rainport:deadScreen:20,40"]);
assert.equal(c9.id, "ch3-act4-mistgate");
assertWaypointInBounds(c9);

// Inspect mist harbor tide screen -> seamlessly enters Chapter 4 (ch4-act1-enter)!
const inspCh3 = ["rainport:deadScreen:20,10", "rainport:deadScreen:20,40", "rainport:deadScreen:77,26"];
const c10 = story.currentStoryBeat(w, inspCh3);
assert.equal(c10.id, "ch4-act1-enter");
assertWaypointInBounds(c10);

// 5. Chapter 4 (Mistport 160x100) map bounds, 4 anchors, 7 Zodiac trials & 15-beat progression
const mistport = atlas.areaOf("mistport");
assert.ok(mistport, "mistport template exists");
assert.equal(mistport.grid.length, 100, "mistport height is 100");
assert.equal(mistport.grid[0].length, 160, "mistport width is 160");
for (const a of anchors.anchorsOf("mistport")) {
  assert.ok(maps.isWalkable(maps.tileAt(mistport, a.x, a.y)), `mistport anchor ${a.id} walkable`);
}

w = { ...w, rooms: [...w.rooms, { id: "room-mistport", name: "迷雾沉船港", templateId: "mistport", createdAt: "" }] };
assert.equal(story.currentStoryBeat(w, inspCh3).id, "ch4-act1-quay");
w = { ...w, anchors: [...w.anchors, "mistport:quay"] };
assert.equal(story.currentStoryBeat(w, inspCh3).id, "ch4-act1-keeper");
w = { ...w, metAllies: [...(w.metAllies ?? []), "ally:lighthouse_keeper"] };
assert.equal(story.currentStoryBeat(w, inspCh3).id, "ch4-act2-fogsnake");
w = { ...w, clearedGames: [...w.clearedGames, "mistport:ren_fog_snake"] };
assert.equal(story.currentStoryBeat(w, inspCh3).id, "ch4-act2-shadowhorse");
w = { ...w, clearedGames: [...w.clearedGames, "mistport:ren_shadow_horse"] };
assert.equal(story.currentStoryBeat(w, inspCh3).id, "ch4-act3-island");
w = { ...w, anchors: [...w.anchors, "mistport:lighthouse"] };
assert.equal(story.currentStoryBeat(w, inspCh3).id, "ch4-act3-ironpig");
w = { ...w, clearedGames: [...w.clearedGames, "mistport:di_iron_pig"] };
assert.equal(story.currentStoryBeat(w, inspCh3).id, "ch4-act4-jadesnake");
w = { ...w, clearedGames: [...w.clearedGames, "mistport:di_jade_snake"] };
assert.equal(story.currentStoryBeat(w, inspCh3).id, "ch4-act5-harborsnake");
w = { ...w, clearedGames: [...w.clearedGames, "mistport:ren_harbor_snake"] };
assert.equal(story.currentStoryBeat(w, inspCh3).id, "ch4-act5-drydock");
w = { ...w, anchors: [...w.anchors, "mistport:drydock"] };
assert.equal(story.currentStoryBeat(w, inspCh3).id, "ch4-act5-goldpig");
w = { ...w, clearedGames: [...w.clearedGames, "mistport:di_gold_pig"] };
assert.equal(story.currentStoryBeat(w, inspCh3).id, "ch4-act6-altar");
w = { ...w, anchors: [...w.anchors, "mistport:altar"] };
assert.equal(story.currentStoryBeat(w, inspCh3).id, "ch4-act6-tianhorse");
w = { ...w, clearedGames: [...w.clearedGames, "mistport:tian_horse"] };
assert.equal(story.currentStoryBeat(w, inspCh3).id, "ch4-act7-gale");
w = { ...w, abilities: [...w.abilities, "gale"] };
assert.equal(story.currentStoryBeat(w, inspCh3).id, "ch5-act0-qinglong-map");
w = { ...w, rooms: [...w.rooms, { id: "room-ashpit", name: "炽灰矿坑", templateId: "ashpit", createdAt: "" }] };
assert.equal(story.currentStoryBeat(w, inspCh3).id, "ch5-act1-camp");
w = { ...w, anchors: [...w.anchors, "ashpit:camp"] };
assert.equal(story.currentStoryBeat(w, inspCh3).id, "ch5-act1-qianwu");
w = { ...w, metAllies: [...w.metAllies, "ally:qian_wu"] };
assert.equal(story.currentStoryBeat(w, inspCh3).id, "ch5-act1-monkey");
w = { ...w, clearedGames: [...w.clearedGames, "ashpit:di_monkey"] };
assert.equal(story.currentStoryBeat(w, inspCh3).id, "ch5-act2-rooster");
w = { ...w, clearedGames: [...w.clearedGames, "ashpit:di_rooster"] };
assert.equal(story.currentStoryBeat(w, inspCh3).id, "ch5-act3-dog");
w = { ...w, clearedGames: [...w.clearedGames, "ashpit:di_dog"] };
assert.equal(story.currentStoryBeat(w, inspCh3).id, "ch5-act4-ring-anchor");
w = { ...w, anchors: [...w.anchors, "ashpit:ring"] };
assert.equal(story.currentStoryBeat(w, inspCh3).id, "ch5-act4-snake");
w = { ...w, clearedGames: [...w.clearedGames, "ashpit:di_snake"] };
assert.equal(story.currentStoryBeat(w, inspCh3).id, "ch5-act4-goat");
w = { ...w, clearedGames: [...w.clearedGames, "ashpit:di_goat"] };
assert.equal(story.currentStoryBeat(w, inspCh3).id, "ch6-act0-enter");
w = { ...w, rooms: [...w.rooms, { id: "room-deadwood", name: "枯林猎场", templateId: "deadwood", createdAt: "" }] };
assert.equal(story.currentStoryBeat(w, inspCh3).id, "ch6-act1-baijiu");
w = { ...w, metAllies: [...w.metAllies, "ally:bai_jiu"] };
assert.equal(story.currentStoryBeat(w, inspCh3).id, "ch6-act1-rabbit");
w = { ...w, clearedGames: [...w.clearedGames, "deadwood:di_rabbit"] };
assert.equal(story.currentStoryBeat(w, inspCh3).id, "ch6-act1-pig");
w = { ...w, clearedGames: [...w.clearedGames, "deadwood:di_pig"] };
assert.equal(story.currentStoryBeat(w, inspCh3).id, "ch6-act1-tiger");
w = { ...w, clearedGames: [...w.clearedGames, "deadwood:di_tiger"] };
assert.equal(story.currentStoryBeat(w, inspCh3).id, "ch6-act2-ox");
w = { ...w, clearedGames: [...w.clearedGames, "deadwood:di_ox"] };
assert.equal(story.currentStoryBeat(w, inspCh3).id, "ch6-act3-dragon");
w = { ...w, clearedGames: [...w.clearedGames, "deadwood:di_dragon"] };
assert.equal(story.currentStoryBeat(w, inspCh3).id, "ch6-epilogue");

console.log("world-story: ok (Ch1-Ch6 full progression, 24 zodiac trials, 53 story beats)");
