import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import ts from "typescript";

const root = fileURLToPath(new URL("../", import.meta.url));
let weaponSeed = 10;
const globalObj = { crypto: { randomUUID, getRandomValues: values => { values[0] = weaponSeed; return values; } } };
const ctx = vm.createContext({
  globalThis: globalObj,
  process: { env: {} },
  encodeURIComponent,
  Buffer,
  TextEncoder,
  TextDecoder,
  structuredClone,
  JSON,
  Object,
  Array,
  Math,
  Date,
  Set,
  Map,
  Error,
  String,
  Number
});
const cache = new Map();

function load(id, parent = path.join(root, "entry.ts")) {
  const base = id.startsWith("@/") ? path.join(root, "src", id.slice(2)) : id.startsWith(".") ? path.resolve(path.dirname(parent), id) : null;
  if (!base || !base.startsWith(root)) throw new Error(`Forbidden import ${id}`);
  const filename = [`${base}.ts`, path.join(base, "index.ts")].find(existsSync);
  if (!filename) throw new Error(`Missing import ${id}`);
  if (cache.has(filename)) return cache.get(filename).exports;
  const mod = { exports: {} };
  cache.set(filename, mod);
  const compiled = ts.transpileModule(readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    fileName: filename
  }).outputText;
  new vm.Script(`(function(exports,require,module){${compiled}\n})`, { filename }).runInContext(ctx)(
    mod.exports,
    child => load(child, filename),
    mod
  );
  return mod.exports;
}

const coop = load("@/lib/world/coop-store");

// 1. Create room & verify 6-char room code and host peer
const created = coop.createCoopRoom({ peerId: "peer-host", name: "齐夏测试", templateId: "oldcity", x: 10, y: 12, facing: "down" });
assert.equal(created.code.length, 6, "room code must be 6 characters");
assert.equal(created.peers.length, 1, "host should be in room");
assert.equal(created.boss.hp, created.boss.maxHp, "co-op boss starts at full HP");

// 2. Second peer joins room
const joined = coop.joinCoopRoom(created.code, { peerId: "peer-guest", name: "陈俊南测试", templateId: "oldcity", x: 11, y: 12, facing: "left" });
assert.ok(joined, "guest should join valid room");
assert.equal(joined.peers.length, 2, "room should now have 2 peers");

// 3. Position sync & facing update
const synced = coop.syncCoopRoom(created.code, { peerId: "peer-guest", name: "陈俊南测试", templateId: "oldcity", x: 15, y: 18, facing: "right" });
assert.ok(synced, "sync should return room snapshot");
const guest = synced.peers.find(p => p.peerId === "peer-guest");
assert.equal(guest.x, 15);
assert.equal(guest.y, 18);
assert.equal(guest.facing, "right");

// 4. Chat + Emote broadcast
const chatted = coop.postCoopChat(created.code, "peer-host", "齐夏测试", "一起打共斗BOSS！", "🔥");
assert.ok(chatted.messages.some(m => m.text.includes("一起打共斗BOSS")), "chat message recorded");
assert.equal(chatted.peers.find(p => p.peerId === "peer-host").emote, "🔥", "emote stored on peer");

// 5. Room-wide Blessing increments blessSeq
const blessed = coop.sendCoopBlessing(created.code, "peer-guest", "陈俊南测试");
assert.equal(blessed.blessSeq, 1, "blessSeq increments to 1");

// 6. Co-op Boss Raid: damage accumulation (clamped 10..80 per hit), defeat reset & clears increment
let bossSnap = coop.attackCoopBoss(created.code, "peer-host", "齐夏测试", "爆燃", 80);
assert.equal(bossSnap.boss.hp, 220, "boss HP reduced by 80");
assert.equal(bossSnap.boss.clears, 0);

bossSnap = coop.attackCoopBoss(created.code, "peer-guest", "陈俊南测试", "爆燃", 80);
bossSnap = coop.attackCoopBoss(created.code, "peer-host", "齐夏测试", "爆燃", 80);
bossSnap = coop.attackCoopBoss(created.code, "peer-guest", "陈俊南测试", "爆燃", 80);
assert.equal(bossSnap.boss.clears, 1, "defeating boss increments clears to 1");
assert.equal(bossSnap.boss.hp, bossSnap.boss.maxHp, "boss respawns at full HP for next raid");

// 7. Leave room
coop.leaveCoopRoom(created.code, "peer-guest");
const afterLeave = coop.syncCoopRoom(created.code, { peerId: "peer-host", name: "齐夏测试", templateId: "oldcity", x: 10, y: 12, facing: "down" });
assert.equal(afterLeave.peers.length, 1, "guest removed after leaving");

// 8. Offline Visit Card encode/decode round-trip (with Chinese UTF-8)
const card = {
  name: "终焉新神",
  areaName: "旧城环",
  renewalPct: 86,
  dao: 14,
  petsCount: 3,
  faction: "猫队",
  greeting: "欢迎来旧城环喝拿铁！"
};
const encoded = coop.encodeVisitCard(card);
assert.ok(encoded.startsWith("PR1-"), "encoded visit card starts with PR1-");
const decoded = coop.decodeVisitCard(encoded);
assert.deepEqual({ ...decoded }, card, "visit card round-trips cleanly with UTF-8");
assert.equal(coop.decodeVisitCard("INVALID-CODE"), null, "invalid visit card returns null");

// 9. Combat Engine tests (with Lv.9 party facing Tian Goat so player acts first)
const nvn = load("@/lib/world/combat-nvn");
const progForTest = load("@/lib/world/progression").createInitialProgression();
progForTest.level = 9;
let b = nvn.startNvnCombat("duel:tian_goat_echo", { name: "陈俊南", trait: "fortune" }, { factionId: "jidao", factionRank: 2, progression: progForTest });
assert.equal(b.units.filter(u => u.side === "ally").length, 3, "3v3 ally squad (player + partner + faction vanguard)");
assert.equal(b.units.filter(u => u.side === "enemy").length, 3, "3v3 enemy squad (Tian Goat + 2 Guards)");
assert.equal(nvn.previewTurnOrder(b, 6).length, 6, "turn order preview returns 6 upcoming turns");

// Basic attack adds SP and triggers basic_slash anim
const spBefore = b.sp;
b = nvn.performAllyBasic(b);
assert.equal(b.sp, Math.min(b.maxSp, spBefore + 1), "basic attack restores +1 SP");
assert.equal(b.lastEvent.animKind, "basic_slash");

// Interrupting Ultimate does not consume turn when energy == 100
b.units.find(u => u.id === "ally:player").energy = 100;
b.status = "ally_turn";
const activeBeforeUlt = b.activeUnitId;
b = nvn.performAllyUltimate(b, "ally:player");
assert.equal(b.activeUnitId, activeBeforeUlt, "interrupting ultimate does not consume active turn");
assert.equal(b.lastEvent.animKind, "ultimate_burst");
assert.equal(b.lastEvent.isUltimate, true);

// 10. Roco Kingdom-style Synced Co-op Battle tests
const r2 = coop.createCoopRoom({ peerId: "p1", name: "玩家一", templateId: "oldcity", x: 5, y: 5, facing: "down" });
coop.joinCoopRoom(r2.code, { peerId: "p2", name: "玩家二", templateId: "oldcity", x: 6, y: 5, facing: "down" });
let cbRoom = coop.startCoopBattle(r2.code);
assert.ok(cbRoom.coopBattle, "coopBattle initialized");
assert.equal(cbRoom.coopBattle.units.filter(u => u.side === "ally").length, 2, "2 online players in battle");
assert.equal(cbRoom.coopBattle.units.filter(u => u.side === "enemy").length, 3, "3 co-op enemies");

// Player 1 locks in -> waits for Player 2
cbRoom = coop.submitCoopBattleMove(r2.code, { peerId: "p1", moveType: "skill", abilityId: "blaze", targetId: "coop_enemy:1" });
assert.equal(cbRoom.coopBattle.round, 1, "still round 1 while waiting for p2");
assert.ok(cbRoom.coopBattle.pendingMoves.p1, "p1 move locked");

// Player 2 locks in -> full round resolves and generates animation replay events!
cbRoom = coop.submitCoopBattleMove(r2.code, { peerId: "p2", moveType: "basic", targetId: "coop_enemy:1" });
assert.equal(cbRoom.coopBattle.round, 2, "advanced to round 2 after both players locked in");
assert.ok(cbRoom.coopBattle.lastEvents.length >= 2, "generated action replay events for animations");

// 11. Dual Cross-Network Transport Layer (Supabase Realtime URL + event-driven reducer)
const transport = load("@/lib/world/coop-transport");
assert.equal(transport.isSupabaseRealtimeConfigured(), false, "unconfigured env falls back to local");
assert.equal(
  transport.isSupabaseRealtimeConfigured({ supabaseUrl: "https://demo.supabase.co", supabaseAnonKey: "anon-key" }),
  true,
  "configured env enables Supabase Realtime"
);
assert.equal(
  transport.buildSupabaseRealtimeWsUrl("https://demo.supabase.co/", "k123"),
  "wss://demo.supabase.co/realtime/v1/websocket?apikey=k123&vsn=1.0.0",
  "WS URL constructed properly"
);

let rtRoom = {
  code: "RT8888",
  peers: [{ peerId: "a1", name: "房主", templateId: "oldcity", x: 1, y: 1, facing: "down", lastSeen: Date.now() }],
  messages: [],
  boss: { name: "天羊 · 联机共斗残影", hp: 300, maxHp: 300, clears: 0 },
  blessSeq: 0,
  coopBattle: null
};
rtRoom = transport.applyRealtimeBroadcast(rtRoom, {
  type: "peer_join",
  peer: { peerId: "a2", name: "异地好友", templateId: "oldcity", x: 2, y: 3, facing: "left" }
});
assert.equal(rtRoom.peers.length, 2, "realtime peer_join adds remote peer");
rtRoom = transport.applyRealtimeBroadcast(rtRoom, { type: "battle_start" });
assert.ok(rtRoom.coopBattle, "realtime battle_start creates synced 2v3 battle");
rtRoom = transport.applyRealtimeBroadcast(rtRoom, {
  type: "battle_act",
  move: { peerId: "a1", moveType: "basic", targetId: "coop_enemy:1" }
});
assert.equal(rtRoom.coopBattle.round, 1, "realtime battle waits for second player");
rtRoom = transport.applyRealtimeBroadcast(rtRoom, {
  type: "battle_act",
  move: { peerId: "a2", moveType: "skill", abilityId: "blaze", targetId: "coop_enemy:1" }
});
assert.equal(rtRoom.coopBattle.round, 2, "realtime battle resolves deterministically once all players lock in");

// 12. Progression, Conviction, Echo Mastery & Story-Gated Encounter Unlock tests
const prog = load("@/lib/world/progression");
const rules = load("@/lib/world/rules");
const factionsMod = load("@/lib/world/factions");

const freshWorld = rules.createInitialWorld("prog_tester");
const freshFactions = factionsMod.createInitialFactions();
assert.equal(prog.encounterUnlockStatus("enc:station_stalker", freshWorld, freshFactions).unlocked, true, "stage 1 unlocked initially");
assert.equal(prog.encounterUnlockStatus("enc:rust_golem", freshWorld, freshFactions).unlocked, false, "rustyard stage locked before reaching rustyard");
assert.equal(prog.encounterUnlockStatus("enc:rain_eel", freshWorld, freshFactions).unlocked, false, "rainport stage locked before reaching rainport");
assert.equal(prog.encounterUnlockStatus("duel:tian_goat_echo", freshWorld, freshFactions).unlocked, false, "tian_goat locked before clearing 3 trials or di_horse");

// Unlock rustyard stage after visiting rustyard
freshWorld.anchors.push("rustyard:gate");
assert.equal(prog.encounterUnlockStatus("enc:rust_golem", freshWorld, freshFactions).unlocked, true, "rustyard stage unlocks after reaching rustyard");

// Conviction consumption, insufficient block, and low-conviction Echo misfire
let pState = prog.createInitialProgression();
pState.conviction = 10; // below blaze cost (22)
let cbLow = nvn.startNvnCombat("enc:station_stalker", null, { progression: pState });
const beforeBlocked = cbLow.eventSeq;
cbLow = nvn.performAllySkill(cbLow, "blaze", 0.99);
assert.equal(cbLow.eventSeq, beforeBlocked, "cannot cast Echo when Conviction is insufficient");

// Low Conviction (25) -> 30% fail chance -> roll 0.1 triggers Echo misfire!
pState.conviction = 25;
let cbMisfire = nvn.startNvnCombat("enc:station_stalker", null, { progression: pState });
cbMisfire = nvn.performAllySkill(cbMisfire, "shift", 0.1);
assert.equal(cbMisfire.lastEvent.skillName, "回响失灵", "low conviction triggers Echo misfire");

// Training Echo Mastery & Battle Rewards
const trained = prog.trainEchoMastery(pState, "blaze");
assert.ok(trained && trained.trainingPoints === pState.trainingPoints - 1, "training Echo consumes 1 training point");
const rewarded = prog.applyBattleProgressionRewards(trained, {
  encounterId: "enc:rust_golem",
  won: true,
  partnerName: "余念安",
  usedAbilities: ["blaze", "shift"],
  endConviction: 42
});
assert.ok(rewarded.next.level >= 1 && rewarded.next.trainingPoints > trained.trainingPoints, "winning battle grants XP and training points");

// 13. Story Trial Loadout enforcement (prevents over-grinding story battles)
const maxGrind = prog.createInitialProgression();
maxGrind.level = 15;
maxGrind.conviction = 100;
const trial = prog.storyTrialFor("enc:station_stalker");
let storyBat = nvn.startNvnCombat("enc:station_stalker", { name: "自建强力伙伴", trait: "might" }, {
  progression: maxGrind,
  catBlessing: true,
  factionId: "jidao",
  storyTrial: trial
});
assert.equal(storyBat.mode, "story", "battle is in story mode");
assert.equal(storyBat.units.find(u => u.id === "ally:player").maxHp, prog.playerStatsForLevel(trial.level).maxHp, "story mode ignores Lv.15 grind HP");
assert.equal(storyBat.units.find(u => u.id === "ally:partner").name, trial.partner.name, "story mode uses fixed story partner");
assert.equal(storyBat.conviction, trial.conviction, "story mode uses fixed trial conviction");
assert.equal(storyBat.trialAbilities.join(","), trial.echoes.join(","), "story mode restricts Echoes to trial loadout");

// Non-trial Echo ("blaze") and consumables are blocked in story mode
const seqBeforeBlock = storyBat.eventSeq;
storyBat = nvn.performAllySkill(storyBat, "blaze", 0.99);
assert.equal(storyBat.eventSeq, seqBeforeBlock, "non-trial Echo blocked in story mode");
storyBat = nvn.performNvnConsumable(storyBat, "latte_focus");
assert.equal(storyBat.eventSeq, seqBeforeBlock, "consumables blocked in story mode");

// Story battle rewards do not overwrite personal Conviction
maxGrind.conviction = 48;
const storyRew = prog.applyBattleProgressionRewards(maxGrind, {
  encounterId: "enc:station_stalker",
  won: true,
  partnerName: trial.partner.name,
  usedAbilities: ["origin"],
  endConviction: 12,
  storyMode: true
});
assert.equal(storyRew.next.conviction, 48, "story battle preserves personal conviction");

// 14. The authoritative Weapon Cards room gives each account only its role's data.
const { handleCoopWeaponDuel: weaponAction } = load("@/lib/world/coop-weapon-duel");
const weaponPeer = peerId => ({ peerId, name: peerId, templateId: "ashpit", x: 76, y: 18, facing: "down" });
const host = "weapon-host", fighter = "weapon-guest";
const weaponRoom = coop.createCoopRoom(weaponPeer("seat-host"), host);
const { code } = weaponRoom;
const status = user => weaponAction(user, code, { action: "weapon_status" });
const weaponCommand = (user, duel, command) => weaponAction(user, code, {
  action: "weapon_command", duelId: duel.id, revision: duel.revision, command
});
coop.joinCoopRoom(code, weaponPeer("new-host-device"), host);
assert.equal(status(host).fighterJoined, false);
coop.joinCoopRoom(code, weaponPeer("seat-guest"), fighter);
assert.equal(status(fighter).role, "fighter");
assert.throws(() => status("outsider"), error => error.status === 403);
const started = weaponAction(host, code, { action: "weapon_start" });
assert.equal(started.duel.view.hand.length, 5);
assert.equal(status(fighter).duel.view.hand.length, 0);
assert.equal(JSON.stringify(coop.syncCoopRoom(code, weaponPeer("seat-guest"))).includes("weaponDuel"), false);
const discard = started.duel.view.hand.filter(card => card.kind !== "death").slice(0, 2).map(card => card.id);
const playDeath = { type: "play", card: started.duel.view.hand.find(card => card.kind === "death").id, discard };
assert.throws(() => weaponCommand(fighter, started.duel, playDeath), error => error.status === 403);
const meeting = weaponCommand(host, started.duel, playDeath);
assert.equal(meeting.duel.view.phase, "meeting");
assert.equal(weaponCommand(host, meeting.duel, { type: "ready" }).duel.view.meetingReady, true);
assert.equal(weaponCommand(host, meeting.duel, { type: "ready" }).duel.view.meetingReady, true, "duplicate ready has no effect");
assert.equal(weaponCommand(fighter, meeting.duel, { type: "ready" }).duel.view.phase, "plan", "both players can ready from the same revision");
assert.equal(status(host).duel.view.hand.length, 3);
assert.throws(() => weaponCommand(host, started.duel, playDeath), error => error.status === 409);
coop.leaveCoopRoom(code, "seat-guest");
coop.joinCoopRoom(code, weaponPeer("new-guest-device"), fighter);
assert.equal(status(fighter).duel.view.round, 2);

weaponSeed = 2;
const winRoom = coop.createCoopRoom(weaponPeer("win-host"), host);
coop.joinCoopRoom(winRoom.code, weaponPeer("win-guest"), fighter);
let win = weaponAction(host, winRoom.code, { action: "weapon_start" });
const winAct = (user, command) => {
  win = weaponAction(user, winRoom.code, { action: "weapon_command", duelId: win.duel.id, revision: win.duel.revision, command });
};
for (const card of ["c2", "c10", "c0"]) {
  winAct(host, { type: "play", card });
  assert.equal(win.duel.view.legalActions.length, 0);
  winAct(fighter, { type: "act", action: { type: "aim", target: 3 } });
  if (win.duel.view.outcome === "win") break;
  winAct(fighter, { type: "act", action: { type: "recover" } });
  winAct(fighter, { type: "act", action: { type: "guard" } });
}
assert.equal(win.duel.view.outcome, "win");
const winningDuel = win.duel.id;
assert.equal(win.victoryId, winningDuel);
winAct(host, { type: "restart" });
assert.notEqual(win.duel.id, winningDuel);
assert.equal(win.victoryId, winningDuel, "a rematch does not remove the claimable victory");

console.log("world-coop.mjs: ALL TESTS PASSED");
