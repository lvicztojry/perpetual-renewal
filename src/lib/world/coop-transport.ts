/**
 * Zero-Cost Dual Cross-Network Co-op Transport Layer (零成本双跨网联机传输层).
 *
 * Mode 1 ("local", default):
 *   Uses `/api/world/coop` in-memory room engine — works out-of-the-box on localhost,
 *   same Wi-Fi LAN, or across the internet via Cloudflare Tunnel (`npm run coop:tunnel`).
 *
 * Mode 2 ("supabase", optional):
 *   Event-driven Supabase Realtime WebSocket Broadcast (Phoenix Channels v2 protocol,
 *   zero extra npm dependencies). Automatically available when `NEXT_PUBLIC_SUPABASE_URL`
 *   and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are set, with seamless fallback to "local".
 *
 * Quota protection (for Supabase's 2M free messages/month):
 *   - Overworld: ONLY broadcasts when the player actually moves, switches map, or sends
 *     an emote/chat (0 packets while standing still — no polling!).
 *   - Co-op Battle: ONLY broadcasts round lock-in moves & battle start/close.
 */
import {
  NVN_ECHO_SKILLS,
  type BattleActionEvent,
  type BattleAnimKind,
  type BattlePopup,
  type BattleUnit
} from "./combat-nvn";
import type { CoopBattleMove, CoopPeer, CoopRoomSnapshot } from "./coop-store";
import type { WorldAbilityId } from "./types";

export type CoopTransportMode = "local" | "supabase";

export type CoopTransportConfig = {
  supabaseUrl?: string;
  supabaseAnonKey?: string;
};

export function getSupabaseRealtimeEnv(): { url: string; anonKey: string } | null {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim();
  const anonKey = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "").trim();
  if (!url || !anonKey) return null;
  return { url, anonKey };
}

export function isSupabaseRealtimeConfigured(cfg?: CoopTransportConfig): boolean {
  const url = (cfg?.supabaseUrl ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim();
  const key = (cfg?.supabaseAnonKey ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "").trim();
  return Boolean(url && key);
}

export function buildSupabaseRealtimeWsUrl(url: string, anonKey: string): string {
  const clean = url.trim().replace(/\/+$/, "");
  const wsBase = clean.startsWith("https://")
    ? `wss://${clean.slice("https://".length)}`
    : clean.startsWith("http://")
      ? `ws://${clean.slice("http://".length)}`
      : clean;
  return `${wsBase}/realtime/v1/websocket?apikey=${encodeURIComponent(anonKey)}&vsn=1.0.0`;
}

function makeRoomCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

export type CoopPeerPos = {
  peerId: string;
  name: string;
  templateId: string;
  x: number;
  y: number;
  facing: "up" | "down" | "left" | "right";
  emote?: string;
};

type BroadcastEvent =
  | { type: "peer_join"; peer: CoopPeerPos }
  | { type: "peer_move"; peer: CoopPeerPos }
  | { type: "peer_leave"; peerId: string; name: string }
  | { type: "chat"; peerId: string; name: string; text: string; emote?: string }
  | { type: "bless"; peerId: string; name: string }
  | { type: "boss_attack"; peerId: string; name: string; skillName: string; damage: number }
  | { type: "battle_start" }
  | { type: "battle_act"; move: CoopBattleMove }
  | { type: "battle_close" }
  | { type: "state_sync"; snapshot: CoopRoomSnapshot };

/** Pure deterministic reducer used by Supabase Realtime peers so every client stays in sync. */
export function applyRealtimeBroadcast(room: CoopRoomSnapshot, ev: BroadcastEvent): CoopRoomSnapshot {
  const next = structuredClone(room);
  const now = Date.now();

  if (ev.type === "state_sync") {
    // Merge peers & take newer counters
    const peerMap = new Map<string, CoopPeer>();
    for (const p of ev.snapshot.peers) peerMap.set(p.peerId, p);
    for (const p of next.peers) {
      const existing = peerMap.get(p.peerId);
      if (!existing || p.lastSeen > existing.lastSeen) peerMap.set(p.peerId, p);
    }
    return {
      code: next.code,
      peers: Array.from(peerMap.values()),
      messages: ev.snapshot.messages.length >= next.messages.length ? ev.snapshot.messages : next.messages,
      boss: ev.snapshot.boss.clears >= next.boss.clears ? ev.snapshot.boss : next.boss,
      blessSeq: Math.max(ev.snapshot.blessSeq, next.blessSeq),
      coopBattle: ev.snapshot.coopBattle ?? next.coopBattle
    };
  }

  if (ev.type === "peer_join" || ev.type === "peer_move") {
    const idx = next.peers.findIndex(p => p.peerId === ev.peer.peerId);
    const updated: CoopPeer = { ...ev.peer, lastSeen: now };
    if (idx >= 0) next.peers[idx] = updated;
    else {
      next.peers.push(updated);
      if (ev.type === "peer_join") {
        next.messages.push({
          id: `join-${now}-${ev.peer.peerId}`,
          peerId: "system",
          name: "系统",
          text: `${ev.peer.name} 通过 Supabase Realtime 跨网加入了房间！`,
          kind: "system",
          at: now
        });
      }
    }
  } else if (ev.type === "peer_leave") {
    next.peers = next.peers.filter(p => p.peerId !== ev.peerId);
    next.messages.push({
      id: `lv-${now}`,
      peerId: "system",
      name: "系统",
      text: `${ev.name} 离开了联机房间。`,
      kind: "system",
      at: now
    });
  } else if (ev.type === "chat") {
    const p = next.peers.find(x => x.peerId === ev.peerId);
    if (p && ev.emote) p.emote = ev.emote;
    next.messages.push({
      id: `msg-${now}-${ev.peerId}`,
      peerId: ev.peerId,
      name: ev.name,
      text: ev.text.slice(0, 120),
      kind: "chat",
      at: now
    });
  } else if (ev.type === "bless") {
    next.blessSeq += 1;
    next.messages.push({
      id: `bless-${now}`,
      peerId: ev.peerId,
      name: ev.name,
      text: `${ev.name} 发动跨网祝福！全房队友获得「电玩代币 +10 · 焦糖拿铁 ×1」！`,
      kind: "bless",
      at: now
    });
  } else if (ev.type === "boss_attack") {
    const dmg = Math.max(10, Math.min(80, Math.round(ev.damage)));
    next.boss.hp = Math.max(0, next.boss.hp - dmg);
    if (next.boss.hp === 0) {
      next.boss.clears += 1;
      next.boss.hp = next.boss.maxHp;
      next.messages.push({
        id: `boss-win-${now}`,
        peerId: ev.peerId,
        name: ev.name,
        text: `${ev.name} 以「${ev.skillName}」终结联机 BOSS！全员获赏代币 +50 与萤火浆果种子 ×2！`,
        kind: "boss",
        at: now
      });
    } else {
      next.messages.push({
        id: `boss-hit-${now}`,
        peerId: ev.peerId,
        name: ev.name,
        text: `${ev.name} 发动「${ev.skillName}」造成 ${dmg} 伤害（剩余 ${next.boss.hp}/${next.boss.maxHp}）！`,
        kind: "boss",
        at: now
      });
    }
  } else if (ev.type === "battle_start") {
    const peerList = [...next.peers].sort((a, b) => a.peerId.localeCompare(b.peerId)).slice(0, 3);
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
        id: "coop_enemy:0", name: "金面护卫 · 左", roleTitle: "联机护卫", side: "enemy", slot: 0, spriteKind: "guard",
        hp: 95, maxHp: 95, shield: 0, speed: 98, av: 102, energy: 0, maxEnergy: 100, toughness: 4, maxToughness: 4,
        weaknesses: ["shift", "blaze", "craft"], stunned: false, enraged: false, evadeNext: false, thorns: false,
        burnTurns: 0, weakTurns: 0, tangleTurns: 0, intents: [{ kind: "strike", label: "金戈劈斩", damage: 17 }]
      },
      {
        id: "coop_enemy:1", name: "天羊 · 联机共斗体", roleTitle: "天级共斗首领", side: "enemy", slot: 1, spriteKind: "goat",
        hp: 190 + peerList.length * 40, maxHp: 190 + peerList.length * 40, shield: 0, speed: 104, av: 96, energy: 0, maxEnergy: 100,
        toughness: 6, maxToughness: 6, weaknesses: ["blaze", "leap", "snatch", "shift"], stunned: false, enraged: false,
        evadeNext: false, thorns: false, burnTurns: 0, weakTurns: 0, tangleTurns: 0,
        intents: [{ kind: "storm", label: "天幕落雷", damage: 18 }, { kind: "heavy", label: "终焉裁决", damage: 30 }]
      },
      {
        id: "coop_enemy:2", name: "金面护卫 · 右", roleTitle: "联机护卫", side: "enemy", slot: 2, spriteKind: "guard",
        hp: 95, maxHp: 95, shield: 0, speed: 95, av: 105, energy: 0, maxEnergy: 100, toughness: 4, maxToughness: 4,
        weaknesses: ["leap", "snatch", "blaze"], stunned: false, enraged: false, evadeNext: false, thorns: false,
        burnTurns: 0, weakTurns: 0, tangleTurns: 0, intents: [{ kind: "strike", label: "审判长枪", damage: 18 }]
      }
    ];
    next.coopBattle = {
      id: `cb-rt-${next.code}`,
      round: 1,
      roundSeq: 1,
      status: "selecting",
      sp: 4,
      maxSp: 5,
      units: [...allies, ...enemies],
      pendingMoves: {},
      lastEvents: [],
      log: [`⚔️ 跨网同步共斗战开启（${allies.length}v3）！全员锁招后自动结算！`]
    };
  } else if (ev.type === "battle_act" && next.coopBattle && next.coopBattle.status === "selecting") {
    const cb = next.coopBattle;
    cb.pendingMoves[ev.move.peerId] = ev.move;
    const aliveAllies = cb.units.filter(u => u.side === "ally" && u.hp > 0);
    if (aliveAllies.every(a => Boolean(cb.pendingMoves[a.id]))) {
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
        const hit = (en: BattleUnit, dmg: number, tDmg: number, ab?: WorldAbilityId) => {
          const finalDmg = Math.round(dmg * (en.weakTurns > 0 ? 1.35 : 1));
          en.hp = Math.max(0, en.hp - finalDmg);
          popups.push({ unitId: en.id, text: `-${finalDmg}`, kind: en.weakTurns > 0 ? "crit" : "dmg" });
          if (en.hp > 0 && en.toughness > 0) {
            en.toughness = Math.max(0, en.toughness - (ab && en.weaknesses.includes(ab) ? tDmg + 1 : tDmg));
            if (en.toughness === 0) {
              en.stunned = true;
              en.hp = Math.max(0, en.hp - 18);
              popups.push({ unitId: en.id, text: "弱点击破! -18", kind: "break" });
            }
          }
        };
        if (chosen.moveType === "ult" && ally.energy >= ally.maxEnergy) {
          ally.energy = 0; isUltimate = true; animKind = "ultimate_burst"; skillName = ally.ultimateName ?? "联机终结技";
          targetIds = aliveEnemies.map(e => e.id);
          aliveEnemies.forEach(en => hit(en, 40, 2, "blaze"));
          aliveAllies.forEach(a => { a.hp = Math.min(a.maxHp, a.hp + 20); popups.push({ unitId: a.id, text: "+20 HP", kind: "heal" }); });
        } else if (chosen.moveType === "skill" && chosen.abilityId && cb.sp >= NVN_ECHO_SKILLS[chosen.abilityId].spCost) {
          const sk = NVN_ECHO_SKILLS[chosen.abilityId];
          cb.sp = Math.max(0, cb.sp - sk.spCost);
          ally.energy = Math.min(ally.maxEnergy, ally.energy + sk.energyGain);
          animKind = sk.animKind; skillName = sk.name;
          if (sk.scope === "all_allies") {
            targetIds = aliveAllies.map(a => a.id);
            aliveAllies.forEach(a => {
              if (chosen.abilityId === "origin") { a.shield += 24; popups.push({ unitId: a.id, text: "+24 盾", kind: "shield" }); }
              else { a.hp = Math.min(a.maxHp, a.hp + 26); popups.push({ unitId: a.id, text: "+26 HP", kind: "heal" }); }
            });
          } else if (sk.scope === "aoe_enemy") {
            targetIds = aliveEnemies.map(e => e.id);
            aliveEnemies.forEach(en => { if (chosen.abilityId === "keen_ear") en.weakTurns = 2; hit(en, 20, 1, chosen.abilityId); });
          } else {
            hit(target, chosen.abilityId === "blaze" ? 42 : 30, 2, chosen.abilityId);
          }
        } else {
          cb.sp = Math.min(cb.maxSp, cb.sp + 1);
          ally.energy = Math.min(ally.maxEnergy, ally.energy + 25);
          hit(target, 22, 1);
        }
        seqBase += 1;
        events.push({ seq: seqBase, actorId: ally.id, actorName: ally.name, targetIds, animKind, skillName, isUltimate, popups, summary: `${ally.name} 发动【${skillName}】！` });
      }
      for (const en of cb.units.filter(u => u.side === "enemy" && u.hp > 0)) {
        const curAllies = cb.units.filter(u => u.side === "ally" && u.hp > 0);
        if (curAllies.length === 0) break;
        if (en.stunned) { en.stunned = false; en.toughness = en.maxToughness; continue; }
        const intent = (en.intents ?? [{ kind: "strike", label: "反击", damage: 16 }])[cb.round % (en.intents?.length ?? 1)];
        const targets = intent.kind === "storm" ? curAllies : [curAllies[(cb.round + en.slot) % curAllies.length]];
        const popups: BattlePopup[] = [];
        for (const a of targets) {
          let dmg = intent.damage;
          if (a.shield > 0) { const blk = Math.min(a.shield, dmg); a.shield -= blk; dmg -= blk; }
          a.hp = Math.max(0, a.hp - dmg);
          a.energy = Math.min(a.maxEnergy, a.energy + 15);
          popups.push({ unitId: a.id, text: dmg > 0 ? `-${dmg}` : "格挡", kind: dmg > 0 ? "dmg" : "shield" });
        }
        seqBase += 1;
        events.push({ seq: seqBase, actorId: en.id, actorName: en.name, targetIds: targets.map(t => t.id), animKind: intent.kind === "storm" ? "enemy_storm" : "enemy_strike", skillName: intent.label, popups, summary: `⚠️ ${en.name} 施放【${intent.label}】！` });
      }
      cb.pendingMoves = {};
      cb.round += 1;
      cb.roundSeq += 1;
      cb.lastEvents = events;
      cb.log = [...cb.log.slice(-5), ...events.map(e => e.summary)].slice(-8);
      if (!cb.units.some(u => u.side === "enemy" && u.hp > 0)) { cb.status = "won"; next.boss.clears += 1; }
      else if (!cb.units.some(u => u.side === "ally" && u.hp > 0)) cb.status = "lost";
    }
  } else if (ev.type === "battle_close") {
    next.coopBattle = null;
  }

  if (next.messages.length > 30) next.messages = next.messages.slice(-30);
  return next;
}

/**
 * Lightweight Event-Driven Supabase Realtime Broadcast Channel (Phoenix v2 over WebSocket).
 * Zero external packages; automatically keeps quota minimal by sending only on events.
 */
export class SupabaseRealtimeChannel {
  private ws: WebSocket | null = null;
  private hbTimer: ReturnType<typeof setInterval> | null = null;
  private refSeq = 1;
  private topic = "";
  private room: CoopRoomSnapshot | null = null;
  private lastPosKey = "";
  private myPeerId = "";

  constructor(
    private readonly url: string,
    private readonly anonKey: string,
    private readonly onRoomUpdate: (snap: CoopRoomSnapshot) => void,
    private readonly onErrorFallback: (reason: string) => void
  ) {}

  connect(codeRaw: string, initialPeer: CoopPeerPos, isHost: boolean): Promise<CoopRoomSnapshot> {
    this.disconnect();
    const code = (codeRaw || makeRoomCode()).trim().toUpperCase();
    this.topic = `realtime:coop:${code}`;
    this.myPeerId = initialPeer.peerId;
    this.lastPosKey = `${initialPeer.templateId}:${initialPeer.x}:${initialPeer.y}:${initialPeer.facing}`;

    const now = Date.now();
    this.room = {
      code,
      peers: [{ ...initialPeer, lastSeen: now }],
      messages: [
        {
          id: `rt-init-${now}`,
          peerId: "system",
          name: "系统",
          text: isHost
            ? `${initialPeer.name} 通过 Supabase Realtime 创建了跨网房间 ${code}（事件驱动省流模式）！`
            : `${initialPeer.name} 正在连接跨网房间 ${code}…`,
          kind: "system",
          at: now
        }
      ],
      boss: { name: "天羊 · 联机共斗残影", hp: 300, maxHp: 300, clears: 0 },
      blessSeq: 0,
      coopBattle: null
    };

    return new Promise((resolve, reject) => {
      try {
        const wsUrl = buildSupabaseRealtimeWsUrl(this.url, this.anonKey);
        const ws = new WebSocket(wsUrl);
        this.ws = ws;
        let settled = false;

        const failTimer = setTimeout(() => {
          if (!settled) {
            settled = true;
            this.disconnect();
            this.onErrorFallback("Supabase Realtime 连接超时，已自动回退到本地/局域网模式");
            reject(new Error("Supabase Realtime 连接超时"));
          }
        }, 6000);

        ws.onopen = () => {
          this.sendFrame(this.topic, "phx_join", {
            config: { broadcast: { ack: false, self: false }, presence: { key: initialPeer.peerId } }
          });
          this.hbTimer = setInterval(() => {
            this.sendFrame("phoenix", "heartbeat", {});
          }, 25_000);
        };

        ws.onmessage = msg => {
          try {
            const frame = JSON.parse(String(msg.data)) as {
              event?: string;
              payload?: { status?: string; event?: string; payload?: BroadcastEvent };
            };
            if (frame.event === "phx_reply" && frame.payload?.status === "ok" && !settled) {
              settled = true;
              clearTimeout(failTimer);
              this.broadcast({ type: "peer_join", peer: initialPeer });
              if (this.room) {
                this.onRoomUpdate(this.room);
                resolve(this.room);
              }
            } else if (frame.event === "broadcast" && frame.payload?.payload && this.room) {
              const ev = frame.payload.payload;
              this.room = applyRealtimeBroadcast(this.room, ev);
              this.onRoomUpdate(this.room);
              // When a new peer joins, reply once with current snapshot so they sync immediately
              if (ev.type === "peer_join" && ev.peer.peerId !== this.myPeerId) {
                this.broadcast({ type: "state_sync", snapshot: this.room });
              }
            }
          } catch {
            // Ignore malformed frames
          }
        };

        ws.onerror = () => {
          if (!settled) {
            settled = true;
            clearTimeout(failTimer);
            this.disconnect();
            this.onErrorFallback("Supabase Realtime 连接失败，已自动降级到本地/局域网模式");
            reject(new Error("Supabase Realtime 连接失败"));
          }
        };
      } catch (err) {
        this.onErrorFallback("浏览器不支持或无法连接 Supabase Realtime，已回退本地模式");
        reject(err);
      }
    });
  }

  /** Quota-saving event-driven move push: ONLY sends when tile/facing/map actually changes! */
  pushMoveIfChanged(peer: CoopPeerPos): boolean {
    const key = `${peer.templateId}:${peer.x}:${peer.y}:${peer.facing}`;
    if (key === this.lastPosKey || !this.room) return false;
    this.lastPosKey = key;
    this.applyAndBroadcast({ type: "peer_move", peer });
    return true;
  }

  applyAndBroadcast(ev: BroadcastEvent): CoopRoomSnapshot | null {
    if (!this.room) return null;
    this.room = applyRealtimeBroadcast(this.room, ev);
    this.onRoomUpdate(this.room);
    this.broadcast(ev);
    return this.room;
  }

  private broadcast(ev: BroadcastEvent) {
    this.sendFrame(this.topic, "broadcast", { type: "broadcast", event: "coop", payload: ev });
  }

  private sendFrame(topic: string, event: string, payload: unknown) {
    if (!this.ws || this.ws.readyState !== 1) return;
    this.ws.send(JSON.stringify({ topic, event, payload, ref: String(this.refSeq++) }));
  }

  disconnect() {
    if (this.hbTimer) {
      clearInterval(this.hbTimer);
      this.hbTimer = null;
    }
    if (this.ws) {
      try { this.ws.close(); } catch {}
      this.ws = null;
    }
    this.room = null;
    this.lastPosKey = "";
  }
}
