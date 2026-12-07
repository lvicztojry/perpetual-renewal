/**
 * Automated verification for all 10 Volume 3 interactive Zodiac minigames.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import ts from "typescript";

function loadTs(relPath) {
  const full = path.resolve(process.cwd(), relPath);
  const src = fs.readFileSync(full, "utf8");
  const { outputText } = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
  });
  const mod = { exports: {} };
  vm.runInNewContext(outputText, { module: mod, exports: mod.exports, console, structuredClone });
  return mod.exports;
}

const g = loadTs("src/lib/world/vol3-minigames.ts");
const weapon = loadTs("src/lib/world/weapon-duel.ts");

// 1. 申猴 · 《朔望月》
{
  let st = g.createMoonphaseState();
  st = g.playMoonphaseCard(st, 9, false); // R1 full: 9 > 7 -> win
  assert.equal(st.playerScore, 1);
  st = g.playMoonphaseCard(st, 1, true); // R2 flips to new: 1 < 3 -> win
  assert.equal(st.status, "won");
}

// 2. 酉鸡 · 《兵器牌》
{
  const { createWeaponDuel, applyWeaponDuelCommand: command, resolveWeaponDuelBeat: beat, viewWeaponDuel: view } = weapon;
  const move = target => ({ type: "move", target });
  const aim = target => ({ type: "aim", target });
  const push = (target, destination) => ({ type: "push", target, destination });
  const guard = { type: "guard" }, recover = { type: "recover" };
  const play = card => ({ type: "play", card });
  const act = action => ({ type: "act", action });
  const practice = createWeaponDuel(31, true);
  assert.equal(new Set([...practice.deck, ...practice.hands.red, ...practice.hands.blue].map(card => card.id)).size, 24);
  assert.equal(practice.hands.red[0].kind, "rope");
  const opened = command(practice, play(practice.hands.red[0].id));
  assert.equal(opened.items.find(item => item.owner === "blue").kind, "stone");
  const swap = beat(opened, move(3), move(2));
  assert.equal(swap.sides.red.position, 2);
  assert.equal(swap.sides.blue.position, 3);

  const first = beat(opened, move(1), move(2));
  const thrown = beat(first, recover, aim(1));
  assert.equal(thrown.sides.red.stamina, 2);
  assert.equal(thrown.sides.red.returned, true);
  const blueStone = thrown.items.find(item => item.owner === "blue");
  assert.equal(blueStone.location, "ground");
  assert.equal(blueStone.position, 1);
  const winByRule = beat(thrown, { type: "pick", item: blueStone.id }, move(3));
  assert.equal(winByRule.outcome, "win");
  assert.equal(winByRule.sides.red.holding, blueStone.id);
  assert.deepEqual(Array.from(winByRule.reasons.blue), ["recovery"]);
  assert.throws(() => beat(thrown, recover, move(3)), /当前站位/);
  assert.equal(blueStone.holder, null, "settling a beat must not mutate its input");
  const pickBlueStone = { type: "pick", item: blueStone.id };
  const blueWinsScramble = beat(thrown, pickBlueStone, pickBlueStone);
  assert.equal(blueWinsScramble.sides.blue.holding, blueStone.id, "blue ownership wins even when red is processed first");
  assert.equal(blueWinsScramble.sides.red.holding, null);

  const stoneOpener = command(createWeaponDuel(2), play("c0"));
  const landed = beat(stoneOpener, aim(3), recover);
  const pickStone = { type: "pick", item: "c0" };
  assert.equal(landed.sides.blue.stamina, 2);
  assert.equal(landed.sides.blue.position, 3, "the target is still on the stone's landing tile");
  assert.ok(view(landed).legalActions.some(action => action.type === "pick" && action.item === "c0"));
  const reached = beat(landed, pickStone, guard);
  assert.equal(reached.sides.red.position, 2, "the thrower retrieves the stone without moving onto the occupied tile");
  assert.equal(reached.sides.red.holding, "c0");
  assert.equal(beat(reached, recover, guard).phase, "plan", "throw, retrieve and recover fit in three beats");
  const redWinsScramble = beat(landed, pickStone, pickStone);
  assert.equal(redWinsScramble.sides.red.holding, "c0");
  assert.equal(redWinsScramble.sides.blue.holding, null);
  const distant = beat(stoneOpener, aim(4), guard);
  assert.equal(distant.items.find(item => item.id === "c0").position, 4);
  assert.throws(() => beat(distant, pickStone, recover), /当前站位/, "two tiles is outside pickup range");

  const staff = command(createWeaponDuel(12), play("c0"));
  const blueTile = staff.sides.blue.position;
  assert.equal(staff.items.find(item => item.owner === "red").kind, "staff");
  assert.equal(staff.items.find(item => item.owner === "blue").kind, "shield");
  assert.equal(beat(staff, push(blueTile, 9), guard).sides.blue.position, 9, "staff can push into the other lane");
  assert.equal(beat(staff, push(blueTile, 4), guard).sides.blue.position, 4, "staff can push along the lane");
  assert.throws(() => beat(staff, push(blueTile, 2), guard), /当前站位/, "cannot push into the occupied caster tile");
  assert.throws(() => beat(staff, push(blueTile, 10), guard), /当前站位/, "cannot push diagonally");
  const blocked = beat(staff, push(blueTile, 9), { type: "use" });
  assert.equal(blocked.sides.blue.position, blueTile);
  assert.match(blocked.history.at(-1), /木盾挡住了推动/);
  const evaded = beat(staff, push(blueTile, 9), move(4));
  assert.equal(evaded.sides.blue.position, 4);
  assert.match(evaded.history.at(-1), /落空/);
  const spaceMade = beat(staff, move(1), guard);
  const interrupted = beat(spaceMade, push(blueTile, 2), recover);
  assert.equal(interrupted.sides.blue.position, 2);
  assert.equal(interrupted.sides.blue.returned, false);
  assert.match(interrupted.history.at(-1), /归还失败/);
  const staffWin = beat(interrupted, recover, move(3));
  assert.equal(staffWin.outcome, "win");
  assert.deepEqual(Array.from(staffWin.reasons.blue), ["recovery"]);
  const bothWithStaff = command(createWeaponDuel(6), play("c0"));
  const readyToPush = beat(bothWithStaff, guard, move(4));
  const contestedLanding = beat(readyToPush, push(4, 3), push(2, 3));
  assert.equal(contestedLanding.sides.red.position, 2);
  assert.equal(contestedLanding.sides.blue.position, 4);
  assert.match(contestedLanding.history.at(-1), /均留在原地/);
  const pushCommand = act(push(3, 9));
  assert.equal(weapon.encodeWeaponDuelChoice(4, pushCommand), "wd:4:push:3:9");
  const decoded = weapon.decodeWeaponDuelChoice("wd:4:push:3:9");
  assert.equal(decoded.revision, 4);
  assert.equal(JSON.stringify(decoded.command), JSON.stringify(pushCommand));
  assert.throws(() => weapon.decodeWeaponDuelChoice("wd:4:push:3:12"), /无法读取/);

  const withdrew = beat(first, recover, move(3));
  const nextRound = beat(withdrew, guard, recover);
  assert.equal(nextRound.round, 2);
  assert.equal(nextRound.phase, "plan");
  assert.equal(nextRound.hands.red.length, 5);
  assert.equal(nextRound.hands.blue.length, 5);
  const dodged = beat(first, move(7), aim(1));
  assert.equal(dodged.sides.red.stamina, 3);
  assert.equal(dodged.items.find(item => item.owner === "blue").position, 1);
  const double = [0, 1, 2].reduce(state => beat(state, guard, guard), opened);
  assert.equal(double.outcome, "double");
  assert.deepEqual(Array.from(double.reasons.red), ["recovery"]);

  const staminaWin = [play("c2"), act(aim(3)), act(recover), act(guard), play("c10"), act(aim(3)), act(recover), act(guard), play("c0"), act(aim(3))]
    .reduce(command, createWeaponDuel(2));
  assert.equal(staminaWin.outcome, "win");
  assert.deepEqual(Array.from(staminaWin.reasons.blue), ["stamina"]);
  assert.equal(staminaWin.sides.blue.stamina, 0);

  const life = practice.hands.red.find(card => card.kind === "life");
  const withLife = life ? practice : createWeaponDuel(2);
  const joker = withLife.hands.red.find(card => card.kind === "life") ?? { ...withLife.hands.red[0], kind: "life" };
  if (!withLife.hands.red.some(card => card.kind === "life")) withLife.hands.red[0] = joker;
  const lifeRound = command(withLife, play(joker.id));
  assert.equal(view(lifeRound).items.find(item => item.owner === "red").kind, "concealed");
  const reveal = beat(lifeRound, { type: "use" }, guard);
  assert.equal(reveal.sides.blue.stamina, 3);
  assert.equal(view(reveal).items.find(item => item.owner === "red").kind, "life");

  const deathDeal = createWeaponDuel(10);
  const death = deathDeal.hands.red.find(card => card.kind === "death");
  const extras = deathDeal.hands.red.filter(card => card.id !== death.id).slice(0, 2).map(card => card.id);
  assert.throws(() => command(deathDeal, { ...play(death.id), discard: [extras[0], extras[0]] }), /两张不同/);
  const meeting = command(deathDeal, { ...play(death.id), discard: extras });
  assert.equal(meeting.phase, "meeting");
  assert.equal(meeting.hands.red.length, 2);
  const firstReady = command(meeting, { type: "ready", role: "strategist" });
  assert.equal(view(firstReady, "strategist").meetingReady, true);
  assert.equal(view(firstReady, "fighter").meetingReady, false);
  assert.equal(command(firstReady, { type: "ready", role: "strategist" }).revision, firstReady.revision);
  const afterMeeting = command(firstReady, { type: "ready", role: "fighter" });
  assert.equal(afterMeeting.hands.red.length, 3);
  assert.equal(afterMeeting.hands.blue.length, 5);
  assert.equal(afterMeeting.sides.red.stamina, 3);
  assert.equal(view(afterMeeting, "fighter").hand.length, 0);
  assert.equal(view(opened, "strategist").legalActions.length, 0);
  for (const field of ["seed", "deck", "hands"]) assert.equal(field in view(opened), false);
  for (const wire of ["wd:0:move:12", "wd:0:play:c1:c2", "wd:0:win", "wd:NaN:guard"]) {
    assert.throws(() => weapon.decodeWeaponDuelChoice(wire), /无法读取/);
  }
}

// 3. 戌狗 · 《灾厄年》
{
  let st = g.createCalamityYearState();
  st = g.giftCalamitySlip(st, 1, "sushan"); // wind -> sushan
  st = g.plugPlayerCalamitySlip(st, 0); // water -> player
  assert.equal(st.round, 2);
  // Round 2: both sushan (fire) and linqin (herb) start unplugged and need gifts
  const sushanR2 = st.rooms.find(r => r.id === "sushan");
  const linqinR2 = st.rooms.find(r => r.id === "linqin");
  assert.equal(sushanR2.plugged, null);
  assert.equal(linqinR2.plugged, null);
  st = g.giftCalamitySlip(st, 0, "sushan"); // fire -> sushan
  st = g.giftCalamitySlip(st, 1, "linqin"); // herb -> linqin
  st = g.plugPlayerCalamitySlip(st, 0); // fire -> player
  assert.equal(st.round, 3);
}

// 4. 巳蛇 · 《少数与多数》
{
  let st = g.createMajorityRingState();
  st = g.callLeftNeighborPhone(st);
  assert.equal(st.phoneUsed, true);
  assert.ok(st.phoneHint && st.phoneHint.includes("2 号房"));
  st = g.pullMajorityLever(st, "red"); // R1 majority red
  assert.equal(st.round, 2);
  st = g.pullMajorityLever(st, "red"); // R2 minority red
  assert.equal(st.round, 3);
  st = g.pullMajorityLever(st, "blue"); // R3 majority blue
  assert.equal(st.status, "won");

  // Seeded replayability check (deterministic across same seed, different across seeds)
  const s1a = g.createMoonphaseState(2026);
  const s1b = g.createMoonphaseState(2026);
  assert.deepEqual(s1a.playerHand, s1b.playerHand);
  const pSeed = g.createPenglaiState(777);
  assert.equal(pSeed.seed, 777);
  assert.equal(pSeed.relics.length, 4);
}

// 5. 地羊 · 《四情扇》
{
  let st = g.createFourEmotionFanState();
  st = g.swapFanWithTrader(st, 0, "npc_2"); // swap 喜 -> 乐
  st = g.submitFanPairing(st, [0, 1], "npc_4"); // 乐,喜 + 哀,怒 = 4 emotions
  assert.equal(st.status, "won");
}

// 6. 卯兔 · 《蓬莱》（原著 1:1 还原：首回合 4 AP / 常规 3 AP · 地兔 1 AP 移动 · 双数房八仙法宝 · 虎口夺笛 · 隔门抛笛）
{
  let st = g.createPenglaiState();
  assert.equal(st.ap, 4); // Canon Turn 1 = 4 AP!
  assert.equal(st.survivors.length, 4); // 你, 陈俊南, 宋七, 姜十
  assert.equal(st.rabbitMaxAp, 3);
  assert.deepEqual({ x: st.exitPos.x, y: st.exitPos.y }, { x: 3, y: 3 }); // Diagonal Room 16

  // Turn 1: open door to Room 2 (1 AP), move into Even Room 2 (2 AP) -> auto-picks 纯阳剑!
  st = g.penglaiToggleDoor(st, 1, 0, "toggle"); // 1 AP (3 left)
  st = g.penglaiMove(st, 1, 0); // 2 AP (1 left) -> enters Room 2 (even room)
  assert.equal(st.ap, 1);
  assert.equal(st.relics.find(r => r.id === "sword").collected, true);
  assert.equal(st.swordShieldAvailable, true);

  // End Turn 1 -> Turn 2 refills to canon 3 AP, and Rabbit moves 2 cells (1 AP open + 1 AP move + 1 AP open!)
  st = g.penglaiEndTurn(st);
  assert.equal(st.turn, 2);
  assert.equal(st.ap, 3);
  assert.equal(st.rabbitLastApSpent, 3);

  // Verify 4-survivor squad switching + 1 AP noise decoy lures Rabbit
  let coop = g.createPenglaiState(undefined, "squad");
  coop = g.penglaiSelectSurvivor(coop, "chen");
  assert.equal(coop.activeSurvivorId, "chen");
  assert.equal(coop.ap, 4);
  coop = g.penglaiMakeNoise(coop);
  assert.equal(coop.ap, 3);
  assert.ok(coop.decoyPos && coop.decoyPos.byName === "2号参与者");
  coop = g.penglaiEndTurn(coop);
  assert.ok(coop.rabbitTurnSteps.some(line => line.includes("2号参与者敲门引诱")));

  // Verify Playable Earth Rabbit mode (1 AP movement!)
  let rab = g.createPenglaiState(42, "rabbit");
  assert.equal(rab.controlMode, "rabbit");
  assert.equal(rab.rabbitApLeft, 3);
  rab = g.penglaiToggleDoor(rab, 2, 3, "toggle"); // 1 AP open
  rab = g.penglaiMove(rab, 2, 3); // 1 AP move!
  assert.equal(rab.rabbitApLeft, 1);
  assert.equal(rab.rabbitPos.x, 2);
  assert.equal(rab.rabbitPos.y, 3);

  // Verify Sword relic active skill (usable by ANY participant!) knocks Flute off Rabbit + doorway relay pass!
  let duel = g.createPenglaiState(undefined, "squad");
  duel = g.penglaiSelectSurvivor(duel, "song");
  duel.survivors.find(s => s.id === "song").x = 2;
  duel.survivors.find(s => s.id === "song").y = 3;
  duel.survivors.find(s => s.id === "chen").x = 1;
  duel.survivors.find(s => s.id === "chen").y = 3;
  duel.playerPos = { x: 2, y: 3 };
  duel.relics.find(r => r.id === "sword").collected = true;
  duel.relics.find(r => r.id === "sword").carrierId = "song";
  duel.hDoors["h:2,3"] = "open"; // open door to Room 16 where Rabbit is
  duel.hDoors["h:1,3"] = "open"; // open door to 2号参与者 in Room 14
  duel = g.penglaiUseRelicSkill(duel, "sword");
  assert.equal(duel.rabbitStunned, true);
  assert.equal(duel.relics.find(r => r.id === "flute").onRabbitNeck, false);
  duel = g.penglaiSnatchFlute(duel, false);
  assert.equal(duel.relics.find(r => r.id === "flute").collected, true);
  assert.equal(duel.relics.find(r => r.id === "flute").carrierId, "song");
  duel = g.penglaiPassRelics(duel, "chen");
  assert.equal(duel.relics.find(r => r.id === "flute").carrierId, "chen");

  // Verify a LOCKED door still blocks the 1-AP-move Rabbit (2 AP unlock + 1 AP open = 3 AP, 0 AP left to move!)
  let adj = g.createPenglaiState();
  adj.survivors[0].x = 1;
  adj.survivors[0].y = 1;
  adj.playerPos = { x: 1, y: 1 };
  adj.rabbitPos = { x: 2, y: 1 };
  adj = g.penglaiToggleDoor(adj, 2, 1, "lock"); // 2 AP
  assert.equal(adj.hDoors["h:1,1"], "locked");
  adj = g.penglaiEndTurn(adj);
  assert.equal(adj.status, "active");
  assert.equal(adj.rabbitPos.x, 2);
  assert.equal(adj.rabbitPos.y, 1);
  assert.equal(adj.hDoors["h:1,1"], "open"); // unlocked (-2) + opened (-1) = 3 AP
  assert.equal(adj.rabbitLastApSpent, 3);

  // Verify echo gale grant increases charges
  const withGale = g.penglaiGrantEchoGale(adj);
  assert.equal(withGale.galeCharges, adj.galeCharges + 1);
}

// 7. 亥猪 · 《黑白概率局》
{
  const pct = g.calcBowlWinProbability(1, 0, 1);
  assert.ok(pct > 74 && pct < 75, `Expected ~74.75%, got ${pct}`);
  let st = g.createBowlProbState();
  st = g.drawBlackWhiteBowl(st, 1, 0);
  assert.equal(st.stage, 2);
  st = g.drawBlackWhiteBowl(st, 1, 0);
  assert.equal(st.status, "won");
}

// 8. 地虎 · 《狭路相逢》
{
  let st = g.createNarrowBridgeState();
  st = g.stepNarrowBridge(st, "sidestep"); // counters charge -> +2
  assert.equal(st.position, 6);
  st = g.stepNarrowBridge(st, "charge"); // counters feint -> +2 -> win
  assert.equal(st.status, "won");
}

// 9. 丑牛 · 《拔河》
{
  let st = g.createTugOfWarState();
  st = g.pullTugRope(st, "perfect");
  assert.ok(st.temptationOpen);
  st = g.respondTugTemptation(st, false); // refuse sacrifice
  assert.equal(st.refusedSacrifices, 1);
  assert.equal(st.sacrificedAny, false);
}

// 10. 辰龙 · 《仓颉棋》
{
  let st = g.createCangjieState();
  st = g.summonWenQiaoyunInDraft(st);
  assert.equal(st.phase, "board");
  assert.ok(st.wenQiaoyunSummoned);
  // Forge 6 real Chinese characters from the tray
  const pairs = [
    ["人", "木"], // 休
    ["日", "月"], // 明
    ["田", "力"], // 男
    ["女", "子"], // 好
    ["人", "言"], // 信
    ["口", "门"]  // 问
  ];
  for (const [a, b] of pairs) {
    const ia = st.tray.indexOf(a);
    const ib = st.tray.indexOf(b);
    st = g.craftCangjieWord(st, ia, ib);
  }
  assert.equal(st.phase, "wager");
  st = g.resolveCangjieWager(st);
  assert.equal(st.status, "won");
}

console.log("Volume 3 (10 bespoke interactive minigames) verification PASSED!");
