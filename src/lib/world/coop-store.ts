/**
 * Lightweight Zero-Extra-Server Co-op Multiplayer Room Store (轻量级联机房间引擎).
 *
 * Works out-of-the-box on local dev / LAN Wi-Fi (`npm run dev` on host PC, friends
 * join via LAN IP or second browser tab) using a `globalThis`-backed in-memory store,
 * and can later be swapped to Redis / Supabase Realtime without changing any UI code.
 * Also supports Roco Kingdom Mobile-style synchronized NvN turn-based co-op battles
 * and pure Base64 Visit Cards for completely offline/serverless friend visits.
 */
import {
  NVN_ECHO_SKILLS,
  type BattleActionEvent,
  type BattleAnimKind,
  type BattlePopup,
  type BattleUnit
} from "./combat-nvn";
import type { WorldAbilityId } from "./types";
import type { CoopWeaponDuel } from "./coop-weapon-duel";

export type CoopPeer = {
  peerId: string;
  name: string;
  templateId: string;
  x: number;
  y: number;
  facing: "up" | "down" | "left" | "right";
  emote?: string;
  lastSeen: number;
};

export type CoopChatMsg = {
  id: string;
  peerId: string;
  name: string;
  text: string;
  kind: "chat" | "system" | "bless" | "boss";
  at: number;
};

export type CoopBossState = {
  name: string;
  hp: number;
  maxHp: number;
  clears: number;
};

export type CoopBattleMove = {
  peerId: string;
  moveType: "basic" | "skill" | "ult";
  abilityId?: WorldAbilityId;
  targetId: string;
};

export type CoopBattleState = {
  id: string;
  round: number;
  roundSeq: number;
  status: "selecting" | "won" | "lost";
  sp: number;
  maxSp: number;
  units: BattleUnit[];
  pendingMoves: Record<string, CoopBattleMove>;
  lastEvents: BattleActionEvent[];
  log: string[];
};

export type CoopRoom = {
  code: string;
  hostPeerId: string;
  createdAt: number;
  peers: Record<string, CoopPeer>;
  messages: CoopChatMsg[];
  boss: CoopBossState;
  blessSeq: number;
  coopBattle: CoopBattleState | null;
  weaponPlayers?: { strategist: string; fighter?: string };
  weaponDuel?: CoopWeaponDuel;
};

export type CoopRoomSnapshot = {
  code: string;
  peers: CoopPeer[];
  messages: CoopChatMsg[];
  boss: CoopBossState;
  blessSeq: number;
  coopBattle: CoopBattleState | null;
};

const PEER_TTL_MS = 45_000;
const ROOM_TTL_MS = 30 * 60_000;

function getStore(): Map<string, CoopRoom> {
  const g = globalThis as unknown as { __perpetualCoopRooms?: Map<string, CoopRoom> };
  if (!g.__perpetualCoopRooms) g.__perpetualCoopRooms = new Map();
  return g.__perpetualCoopRooms;
}

function makeCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

function pruneRooms(now = Date.now()) {
  const store = getStore();
  for (const [code, room] of store.entries()) {
    const weaponDuel = room.weaponDuel;
    for (const [pid, peer] of Object.entries(room.peers)) {
      if (now - peer.lastSeen > PEER_TTL_MS) {
        if (weaponDuel) weaponDuel.lastActiveAt = Math.max(weaponDuel.lastActiveAt, peer.lastSeen);
        delete room.peers[pid];
      }
    }
    if (Object.keys(room.peers).length === 0 && now - (weaponDuel?.lastActiveAt ?? room.createdAt) > ROOM_TTL_MS) {
      store.delete(code);
    }
  }
}

export function snapshotRoom(room: CoopRoom): CoopRoomSnapshot {
  return {
    code: room.code,
    peers: Object.values(room.peers),
    messages: room.messages.slice(-20),
    boss: { ...room.boss },
    blessSeq: room.blessSeq,
    coopBattle: room.coopBattle ? structuredClone(room.coopBattle) : null
  };
}

export function createCoopRoom(peer: Omit<CoopPeer, "lastSeen">, userId?: string): CoopRoomSnapshot {
  pruneRooms();
  const store = getStore();
  let code = makeCode();
  while (store.has(code)) code = makeCode();
  const now = Date.now();
  const room: CoopRoom = {
    code,
    hostPeerId: peer.peerId,
    createdAt: now,
    peers: { [peer.peerId]: { ...peer, lastSeen: now } },
    messages: [
      { id: `sys-${now}`, peerId: "system", name: "系统", text: `${peer.name} 创建了联机房间 ${code}（同局域网好友输入房间码即可同屏同行！）`, kind: "system", at: now }
    ],
    boss: { name: "天羊 · 联机共斗残影", hp: 300, maxHp: 300, clears: 0 },
    blessSeq: 0,
    coopBattle: null,
    ...(userId ? { weaponPlayers: { strategist: userId } } : {})
  };
  store.set(code, room);
  return snapshotRoom(room);
}

export function joinCoopRoom(codeRaw: string, peer: Omit<CoopPeer, "lastSeen">, userId?: string): CoopRoomSnapshot | null {
  pruneRooms();
  const code = codeRaw.trim().toUpperCase();
  const room = getStore().get(code);
  if (!room) return null;
  const players = room.weaponPlayers;
  if (players && !players.fighter && userId && userId !== players.strategist && peer.peerId !== room.hostPeerId) {
    players.fighter = userId;
  }
  const now = Date.now();
  const isNew = !room.peers[peer.peerId];
  room.peers[peer.peerId] = { ...peer, lastSeen: now };
  if (isNew) {
    room.messages.push({ id: `join-${now}-${peer.peerId}`, peerId: "system", name: "系统", text: `${peer.name} 加入了终焉联机小队！`, kind: "system", at: now });
  }
  return snapshotRoom(room);
}

export function getCoopRoomForWeaponDuel(code: string): CoopRoom | undefined {
  pruneRooms();
  return getStore().get(code.trim().toUpperCase());
}

export function syncCoopRoom(codeRaw: string, peer: Omit<CoopPeer, "lastSeen">): CoopRoomSnapshot | null {
  pruneRooms();
  const code = codeRaw.trim().toUpperCase();
  const room = getStore().get(code);
  if (!room) return null;
  room.peers[peer.peerId] = { ...peer, lastSeen: Date.now() };
  return snapshotRoom(room);
}

export function leaveCoopRoom(codeRaw: string, peerId: string): void {
  const code = codeRaw.trim().toUpperCase();
  const room = getStore().get(code);
  if (!room) return;
  const p = room.peers[peerId];
  delete room.peers[peerId];
  if (p) {
    if (room.weaponDuel) room.weaponDuel.lastActiveAt = Date.now();
    room.messages.push({ id: `lv-${Date.now()}`, peerId: "system", name: "系统", text: `${p.name} 离开了联机房间。`, kind: "system", at: Date.now() });
  }
}

export function postCoopChat(codeRaw: string, peerId: string, name: string, text: string, emote?: string): CoopRoomSnapshot | null {
  const code = codeRaw.trim().toUpperCase();
  const room = getStore().get(code);
  if (!room) return null;
  const clean = text.trim().slice(0, 120);
  if (!clean) return snapshotRoom(room);
  const now = Date.now();
  if (room.peers[peerId]) {
    room.peers[peerId].lastSeen = now;
    if (emote) room.peers[peerId].emote = emote;
  }
  room.messages.push({ id: `msg-${now}-${Math.random().toString(36).slice(2, 6)}`, peerId, name, text: clean, kind: "chat", at: now });
  if (room.messages.length > 40) room.messages = room.messages.slice(-40);
  return snapshotRoom(room);
}

export function sendCoopBlessing(codeRaw: string, peerId: string, name: string): CoopRoomSnapshot | null {
  const code = codeRaw.trim().toUpperCase();
  const room = getStore().get(code);
  if (!room) return null;
  const now = Date.now();
  room.blessSeq += 1;
  room.messages.push({
    id: `bless-${now}`,
    peerId,
    name,
    text: `${name} 发动联机互助！全房队友获得「电玩代币 +10 · 焦糖拿铁 ×1」！`,
    kind: "bless",
    at: now
  });
  return snapshotRoom(room);
}

export function attackCoopBoss(
  codeRaw: string,
  peerId: string,
  name: string,
  skillName: string,
  damage: number
): CoopRoomSnapshot | null {
  const code = codeRaw.trim().toUpperCase();
  const room = getStore().get(code);
  if (!room) return null;
  const now = Date.now();
  const dmg = Math.max(10, Math.min(80, Math.round(damage)));
  room.boss.hp = Math.max(0, room.boss.hp - dmg);
  if (room.boss.hp === 0) {
    room.boss.clears += 1;
    room.boss.hp = room.boss.maxHp;
    room.messages.push({
      id: `boss-win-${now}`,
      peerId,
      name,
      text: `${name} 以「${skillName}」轰出终结一击 (-${dmg})！全队合力击破联机 BOSS，全员获赏代币 +50 与萤火浆果种子 ×2！`,
      kind: "boss",
      at: now
    });
  } else {
    room.messages.push({
      id: `boss-hit-${now}-${Math.random().toString(36).slice(2, 5)}`,
      peerId,
      name,
      text: `${name} 发动「${skillName}」对联机 BOSS 造成 ${dmg} 点伤害（剩余 ${room.boss.hp}/${room.boss.maxHp}）！`,
      kind: "boss",
      at: now
    });
  }
  return snapshotRoom(room);
}

// ==================== Roco Kingdom-Style Synced NvN Co-op Battle ====================
export function startCoopBattle(codeRaw: string): CoopRoomSnapshot | null {
  const code = codeRaw.trim().toUpperCase();
  const room = getStore().get(code);
  if (!room) return null;
  const peerList = Object.values(room.peers).slice(0, 3);
  if (peerList.length === 0) return snapshotRoom(room);

  const allies: BattleUnit[] = peerList.map((p, idx) => ({
    id: p.peerId,
    name: p.name,
    roleTitle: idx === 0 ? "联机队长" : "联机队友",
    side: "ally",
    slot: idx,
    spriteKind: idx === 0 ? "player" : "coop_ally",
    paletteIndex: idx,
    hp: 125,
    maxHp: 125,
    shield: 15,
    speed: 112 - idx * 3,
    av: 90 + idx * 3,
    energy: 50,
    maxEnergy: 100,
    toughness: 0,
    maxToughness: 0,
    weaknesses: [],
    stunned: false,
    enraged: false,
    evadeNext: false,
    thorns: false,
    burnTurns: 0,
    weakTurns: 0,
    tangleTurns: 0,
    ultimateName: `${p.name} · 联机破晓`,
    ultimateDesc: "对全体敌军造成 40 联机共鸣伤害 + 2 破韧，全队回血 20"
  }));

  const enemies: BattleUnit[] = [
    {
      id: "coop_enemy:0",
      name: "金面护卫 · 左",
      roleTitle: "联机护卫",
      side: "enemy",
      slot: 0,
      spriteKind: "guard",
      hp: 95,
      maxHp: 95,
      shield: 0,
      speed: 98,
      av: 102,
      energy: 0,
      maxEnergy: 100,
      toughness: 4,
      maxToughness: 4,
      weaknesses: ["shift", "blaze", "craft"],
      stunned: false,
      enraged: false,
      evadeNext: false,
      thorns: false,
      burnTurns: 0,
      weakTurns: 0,
      tangleTurns: 0,
      intents: [{ kind: "strike", label: "金戈劈斩", damage: 17 }]
    },
    {
      id: "coop_enemy:1",
      name: "天羊 · 联机共斗体",
      roleTitle: "天级共斗首领",
      side: "enemy",
      slot: 1,
      spriteKind: "goat",
      hp: 190 + peerList.length * 40,
      maxHp: 190 + peerList.length * 40,
      shield: 0,
      speed: 104,
      av: 96,
      energy: 0,
      maxEnergy: 100,
      toughness: 6,
      maxToughness: 6,
      weaknesses: ["blaze", "leap", "snatch", "shift"],
      stunned: false,
      enraged: false,
      evadeNext: false,
      thorns: false,
      burnTurns: 0,
      weakTurns: 0,
      tangleTurns: 0,
      intents: [
        { kind: "storm", label: "天幕落雷", damage: 18 },
        { kind: "heavy", label: "终焉裁决", damage: 30 }
      ]
    },
    {
      id: "coop_enemy:2",
      name: "金面护卫 · 右",
      roleTitle: "联机护卫",
      side: "enemy",
      slot: 2,
      spriteKind: "guard",
      hp: 95,
      maxHp: 95,
      shield: 0,
      speed: 95,
      av: 105,
      energy: 0,
      maxEnergy: 100,
      toughness: 4,
      maxToughness: 4,
      weaknesses: ["leap", "snatch", "blaze"],
      stunned: false,
      enraged: false,
      evadeNext: false,
      thorns: false,
      burnTurns: 0,
      weakTurns: 0,
      tangleTurns: 0,
      intents: [{ kind: "strike", label: "审判长枪", damage: 18 }]
    }
  ];

  room.coopBattle = {
    id: `cb-${Date.now()}`,
    round: 1,
    roundSeq: 1,
    status: "selecting",
    sp: 4,
    maxSp: 5,
    units: [...allies, ...enemies],
    pendingMoves: {},
    lastEvents: [],
    log: [`⚔️ 联机共斗战开启！全员锁定本回合出招后将自动同步结算！`]
  };
  room.messages.push({
    id: `cb-start-${Date.now()}`,
    peerId: "system",
    name: "系统",
    text: "⚔️ 房间已开启联机共斗战！请全员进入「回响战斗 → 联机同屏共斗」并肩迎敌！",
    kind: "boss",
    at: Date.now()
  });
  return snapshotRoom(room);
}

export function submitCoopBattleMove(codeRaw: string, move: CoopBattleMove): CoopRoomSnapshot | null {
  const code = codeRaw.trim().toUpperCase();
  const room = getStore().get(code);
  if (!room || !room.coopBattle || room.coopBattle.status !== "selecting") return room ? snapshotRoom(room) : null;

  const cb = room.coopBattle;
  const actor = cb.units.find(u => u.id === move.peerId && u.side === "ally" && u.hp > 0);
  if (!actor) return snapshotRoom(room);

  cb.pendingMoves[move.peerId] = move;

  const aliveAllies = cb.units.filter(u => u.side === "ally" && u.hp > 0);
  const allReady = aliveAllies.every(a => Boolean(cb.pendingMoves[a.id]));
  if (!allReady) {
    return snapshotRoom(room);
  }

  const events: BattleActionEvent[] = [];
  let seqBase = cb.roundSeq * 10;

  for (const ally of aliveAllies) {
    const chosen = cb.pendingMoves[ally.id];
    const aliveEnemies = cb.units.filter(u => u.side === "enemy" && u.hp > 0);
    if (!chosen || aliveEnemies.length === 0) break;

    const target = aliveEnemies.find(e => e.id === chosen.targetId) ?? aliveEnemies[0];
    const popups: BattlePopup[] = [];
    let animKind: BattleAnimKind = "basic_slash";
    let skillName = "回响普攻";
    let targetIds = [target.id];
    let isUltimate = false;

    const hitEnemy = (en: BattleUnit, dmg: number, tDmg: number, ab?: WorldAbilityId) => {
      const mult = en.weakTurns > 0 ? 1.35 : 1;
      const finalDmg = Math.round(dmg * mult);
      en.hp = Math.max(0, en.hp - finalDmg);
      popups.push({ unitId: en.id, text: `-${finalDmg}`, kind: en.weakTurns > 0 ? "crit" : "dmg" });
      const bonusT = ab && en.weaknesses.includes(ab) ? tDmg + 1 : tDmg;
      if (en.hp > 0 && en.toughness > 0) {
        en.toughness = Math.max(0, en.toughness - bonusT);
        if (en.toughness === 0) {
          en.stunned = true;
          en.hp = Math.max(0, en.hp - 18);
          popups.push({ unitId: en.id, text: "弱点击破! -18", kind: "break" });
        }
      }
    };

    if (chosen.moveType === "ult" && ally.energy >= ally.maxEnergy) {
      ally.energy = 0;
      isUltimate = true;
      animKind = "ultimate_burst";
      skillName = ally.ultimateName ?? `${ally.name} · 联机终结技`;
      targetIds = aliveEnemies.map(e => e.id);
      for (const en of aliveEnemies) hitEnemy(en, 40, 2, "blaze");
      for (const a of aliveAllies) {
        a.hp = Math.min(a.maxHp, a.hp + 20);
        popups.push({ unitId: a.id, text: "+20 HP", kind: "heal" });
      }
    } else if (chosen.moveType === "skill" && chosen.abilityId && cb.sp >= NVN_ECHO_SKILLS[chosen.abilityId].spCost) {
      const sk = NVN_ECHO_SKILLS[chosen.abilityId];
      cb.sp = Math.max(0, cb.sp - sk.spCost);
      ally.energy = Math.min(ally.maxEnergy, ally.energy + sk.energyGain);
      animKind = sk.animKind;
      skillName = sk.name;
      if (sk.scope === "all_allies") {
        targetIds = aliveAllies.map(a => a.id);
        for (const a of aliveAllies) {
          if (chosen.abilityId === "origin") {
            a.shield += 24;
            popups.push({ unitId: a.id, text: "+24 盾", kind: "shield" });
          } else {
            a.hp = Math.min(a.maxHp, a.hp + 26);
            popups.push({ unitId: a.id, text: "+26 HP", kind: "heal" });
          }
        }
      } else if (sk.scope === "aoe_enemy") {
        targetIds = aliveEnemies.map(e => e.id);
        for (const en of aliveEnemies) {
          if (chosen.abilityId === "keen_ear") en.weakTurns = 2;
          hitEnemy(en, chosen.abilityId === "keen_ear" ? 14 : 22, 1, chosen.abilityId);
        }
      } else if (sk.scope === "blast") {
        const sorted = [...aliveEnemies].sort((a, b) => a.slot - b.slot);
        const idx = sorted.findIndex(e => e.id === target.id);
        const blast = [sorted[idx]];
        if (idx > 0) blast.push(sorted[idx - 1]);
        if (idx < sorted.length - 1) blast.push(sorted[idx + 1]);
        targetIds = blast.map(e => e.id);
        blast.forEach((en, i) => hitEnemy(en, chosen.abilityId === "blaze" ? (i === 0 ? 42 : 24) : (i === 0 ? 30 : 16), i === 0 ? 2 : 1, chosen.abilityId));
      } else {
        hitEnemy(target, chosen.abilityId === "leap" ? 34 : 26, 2, chosen.abilityId);
      }
    } else {
      cb.sp = Math.min(cb.maxSp, cb.sp + 1);
      ally.energy = Math.min(ally.maxEnergy, ally.energy + 25);
      hitEnemy(target, 22, 1);
    }

    seqBase += 1;
    events.push({
      seq: seqBase,
      actorId: ally.id,
      actorName: ally.name,
      targetIds,
      animKind,
      skillName,
      isUltimate,
      popups,
      summary: `${ally.name} 发动【${skillName}】！`
    });
  }

  const remainingEnemies = cb.units.filter(u => u.side === "enemy" && u.hp > 0);
  for (const en of remainingEnemies) {
    const curAllies = cb.units.filter(u => u.side === "ally" && u.hp > 0);
    if (curAllies.length === 0) break;
    if (en.stunned) {
      en.stunned = false;
      en.toughness = en.maxToughness;
      continue;
    }
    const intent = (en.intents ?? [{ kind: "strike", label: "反击", damage: 16 }])[cb.round % (en.intents?.length ?? 1)];
    const targets = intent.kind === "storm" ? curAllies : [curAllies[(cb.round + en.slot) % curAllies.length]];
    const popups: BattlePopup[] = [];
    for (const a of targets) {
      let dmg = intent.damage;
      if (a.shield > 0) {
        const blk = Math.min(a.shield, dmg);
        a.shield -= blk;
        dmg -= blk;
      }
      a.hp = Math.max(0, a.hp - dmg);
      a.energy = Math.min(a.maxEnergy, a.energy + 15);
      popups.push({ unitId: a.id, text: dmg > 0 ? `-${dmg}` : "格挡", kind: dmg > 0 ? "dmg" : "shield" });
    }
    seqBase += 1;
    events.push({
      seq: seqBase,
      actorId: en.id,
      actorName: en.name,
      targetIds: targets.map(t => t.id),
      animKind: intent.kind === "storm" ? "enemy_storm" : intent.kind === "heavy" ? "enemy_heavy" : "enemy_strike",
      skillName: intent.label,
      popups,
      summary: `⚠️ ${en.name} 施放【${intent.label}】！`
    });
  }

  cb.pendingMoves = {};
  cb.round += 1;
  cb.roundSeq += 1;
  cb.lastEvents = events;
  cb.log = [...cb.log.slice(-6), ...events.map(e => e.summary)].slice(-8);

  const anyEnemy = cb.units.some(u => u.side === "enemy" && u.hp > 0);
  const anyAlly = cb.units.some(u => u.side === "ally" && u.hp > 0);
  if (!anyEnemy) {
    cb.status = "won";
    room.boss.clears += 1;
    room.messages.push({
      id: `cb-win-${Date.now()}`,
      peerId: "system",
      name: "系统",
      text: "🎉 联机同步共斗大胜！全房队友自动获得代币 +50、萤火浆果种子 ×2！",
      kind: "boss",
      at: Date.now()
    });
  } else if (!anyAlly) {
    cb.status = "lost";
  }

  return snapshotRoom(room);
}

export function closeCoopBattle(codeRaw: string): CoopRoomSnapshot | null {
  const code = codeRaw.trim().toUpperCase();
  const room = getStore().get(code);
  if (!room) return null;
  room.coopBattle = null;
  return snapshotRoom(room);
}

// ==================== Serverless Offline Visit Card (无服务器异步串门码) ====================
export type WorldVisitCard = {
  name: string;
  areaName: string;
  renewalPct: number;
  dao: number;
  petsCount: number;
  faction: string;
  greeting: string;
};

export function encodeVisitCard(card: WorldVisitCard): string {
  const json = JSON.stringify(card);
  if (typeof Buffer !== "undefined") {
    return `PR1-${Buffer.from(json, "utf8").toString("base64")}`;
  }
  const bytes = new TextEncoder().encode(json);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return `PR1-${btoa(bin)}`;
}

export function decodeVisitCard(code: string): WorldVisitCard | null {
  const trimmed = code.trim();
  if (!trimmed.startsWith("PR1-")) return null;
  try {
    const b64 = trimmed.slice(4);
    let json = "";
    if (typeof Buffer !== "undefined") {
      json = Buffer.from(b64, "base64").toString("utf8");
    } else {
      const bin = atob(b64);
      const bytes = Uint8Array.from(bin, ch => ch.charCodeAt(0));
      json = new TextDecoder().decode(bytes);
    }
    const parsed = JSON.parse(json) as Partial<WorldVisitCard>;
    if (typeof parsed.name !== "string" || typeof parsed.areaName !== "string") return null;
    return {
      name: parsed.name.slice(0, 20),
      areaName: parsed.areaName.slice(0, 24),
      renewalPct: Number(parsed.renewalPct) || 0,
      dao: Number(parsed.dao) || 0,
      petsCount: Number(parsed.petsCount) || 0,
      faction: typeof parsed.faction === "string" ? parsed.faction.slice(0, 16) : "自由行者",
      greeting: typeof parsed.greeting === "string" ? parsed.greeting.slice(0, 80) : "欢迎来我的旧城环喝杯拿铁！"
    };
  } catch {
    return null;
  }
}
