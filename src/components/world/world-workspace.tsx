"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Backpack,
  BookOpen,
  Coffee,
  Compass,
  Ear,
  Flag,
  Flame,
  Hammer,
  Hand,
  Home,
  LayoutGrid,
  Map as MapIcon,
  Maximize2,
  Minimize2,
  Moon,
  Move,
  Radio,
  Sparkles,
  Sprout,
  Sun,
  Sunset,
  Swords,
  Users,
  Volume2,
  VolumeX,
  Waypoints,
  Wind,
  X
} from "lucide-react";
import { ROOM_ORDER, PLAZA_LAMP_STAND, doorAt, isWalkable, tileAt } from "@/lib/world/maps";
import { areaOf } from "@/lib/world/atlas";
import { abilityUnlockHint, canPickObject, currentGuideStep, doorLocked, encounterGuide, hasMealTable, placeTargetFor, visitedRooms, worldRenewalScore, type Direction } from "@/lib/world/rules";
import { itemLabel, WORLD_ABILITIES, type WorldAbilityId } from "@/lib/world/types";
import { itemMeta } from "@/lib/world/items";
import { deriveQuests, selectTrackedQuest } from "@/lib/world/quests";
import { currentStoryBeat } from "@/lib/world/story";
import { enemyById, type CombatConsumableId } from "@/lib/world/combat";
import { createInitialHomestead, type HomesteadState } from "@/lib/world/homestead";
import {
  FACTIONS,
  createInitialFactions,
  factionMapNpcAt,
  factionRank,
  type FactionId,
  type FactionState
} from "@/lib/world/factions";
import { type CoopPeer, type CoopRoomSnapshot } from "@/lib/world/coop-store";
import {
  getSupabaseRealtimeEnv,
  SupabaseRealtimeChannel,
  type CoopTransportMode
} from "@/lib/world/coop-transport";
import {
  applyBattleProgressionRewards,
  createInitialProgression,
  xpToNextPlayerLevel,
  type PlayerProgressionState
} from "@/lib/world/progression";
import {
  createInitialExploration,
  EXPLORATION_MILESTONES,
  poiAt,
  regionExplorationProgress,
  tryInteractPoi,
  type ExplorationPoi,
  type ExplorationState,
  type MilestoneTier
} from "@/lib/world/exploration";
import { FACTION_QUEST_ACTS } from "@/lib/world/faction-quests";
import { drawWorld, TILE, tileFromPointer } from "./renderer";
import { effectiveView } from "./renderer-view";
import { landmarkAt } from "./landmarks";
import { anchorAt, anchorsOf } from "@/lib/world/anchors";
import { RESIDENT_NPCS, residentAt } from "@/lib/world/residents";
import { WORLD_ALLIES, storyAllyAt } from "@/lib/world/allies";
import { COMPANION_TRAIT_ORDER, COMPANION_TRAITS, deriveCompanionTraits } from "@/lib/world/traits";
import { vignetteAt } from "@/lib/world/vignettes";
import { TIER_LABELS, trialAt, trialLockedReason, trialsOf } from "@/lib/world/zodiac-games";
import { findActorAt, findObjectAt, stepFromKey, useWorldController } from "./use-world-controller";
import { PixelIcon } from "./pixel-icon";
import { WorldBagModal } from "./world-bag-modal";
import { WorldQuestModal } from "./world-quest-modal";
import { WorldMapModal } from "./world-map-modal";
import { WorldMinimap } from "./world-minimap";
import { WorldStoryOverlay } from "./world-story-overlay";
import { WorldZodiacModal } from "./world-zodiac-modal";
import { WorldCombatModal } from "./world-combat-modal";
import { WorldHomesteadModal } from "./world-homestead-modal";
import { WorldLeisureModal } from "./world-leisure-modal";
import { WorldFactionsModal } from "./world-factions-modal";
import { WorldCoopModal } from "./world-coop-modal";
import { useCoopDevice } from "./use-coop-device";
import { readFog, revealFogCircle, saveFog } from "./world-fog";
import { playWorldSfx, setWorldSfxMuted } from "./world-sfx";
import { setWorldBgm, setWorldBgmMuted, type BgmMood } from "./world-bgm";
import type { TimeMood } from "./sky";
import styles from "./world.module.css";

const DIRECTION_BUTTONS = [
  ["up", "上", "↑"],
  ["left", "左", "←"],
  ["down", "下", "↓"],
  ["right", "右", "→"]
] as const;

const ABILITY_ICONS = { origin: Sparkles, shift: Move, craft: Hammer, leap: Waypoints, verdant: Sprout, keen_ear: Ear, snatch: Hand, blaze: Flame, gale: Wind } as const;
const ABILITY_KEYS: WorldAbilityId[] = ["origin", "shift", "craft", "leap", "verdant", "keen_ear", "snatch", "blaze", "gale"];
const MOOD_CYCLE: { id: TimeMood; label: string }[] = [
  { id: "dusk", label: "暮金" },
  { id: "night", label: "夜灯" },
  { id: "dawn", label: "晨雾" }
];

type DrawerTab = "people" | "residents" | "home" | "log" | "encounter" | null;
type ModalTab = "quest" | "bag" | "map" | "combat" | "homestead" | "leisure" | "factions" | "coop" | null;

function readExploration(key: string): ExplorationState {
  const base = createInitialExploration();
  if (typeof window === "undefined") return base;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<ExplorationState>;
    return {
      collectedIds: Array.isArray(parsed.collectedIds) ? parsed.collectedIds : [],
      claimedMilestones: Array.isArray(parsed.claimedMilestones) ? parsed.claimedMilestones : []
    };
  } catch {
    return base;
  }
}

function readProgression(key: string): PlayerProgressionState {
  const base = createInitialProgression();
  if (typeof window === "undefined") return base;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<PlayerProgressionState>;
    return {
      ...base,
      ...parsed,
      echoMastery: { ...base.echoMastery, ...(parsed.echoMastery ?? {}) },
      partnerBonds: { ...base.partnerBonds, ...(parsed.partnerBonds ?? {}) }
    };
  } catch {
    return base;
  }
}

function readFactions(key: string): FactionState {
  const base = createInitialFactions();
  if (typeof window === "undefined") return base;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<FactionState>;
    return {
      ...base,
      ...parsed,
      standing: { ...base.standing, ...(parsed.standing ?? {}) },
      claimedBounties: Array.isArray(parsed.claimedBounties) ? parsed.claimedBounties : base.claimedBounties,
      visitedMembers: Array.isArray(parsed.visitedMembers) ? parsed.visitedMembers : base.visitedMembers,
      completedQuestActs: Array.isArray(parsed.completedQuestActs) ? parsed.completedQuestActs : base.completedQuestActs,
      reunitedCatMembers: Array.isArray(parsed.reunitedCatMembers) ? parsed.reunitedCatMembers : base.reunitedCatMembers,
      defeatedEnemies: Array.isArray(parsed.defeatedEnemies) ? parsed.defeatedEnemies : base.defeatedEnemies
    };
  } catch {
    return base;
  }
}

function readHomestead(key: string): HomesteadState {
  const base = createInitialHomestead();
  if (typeof window === "undefined") return base;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<HomesteadState>;
    return {
      ...base,
      ...parsed,
      seeds: { ...base.seeds, ...(parsed.seeds ?? {}) },
      produce: { ...base.produce, ...(parsed.produce ?? {}) },
      pets: { ...base.pets, ...(parsed.pets ?? {}) },
      drinks: { ...base.drinks, ...(parsed.drinks ?? {}) },
      highScores: { ...base.highScores, ...(parsed.highScores ?? {}) }
    };
  } catch {
    return base;
  }
}

function readStoredList(key: string): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : [];
  } catch { return []; }
}

export function WorldWorkspace({ userId }: { userId: string }) {
  const c = useWorldController(userId);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef(0);
  const worldRef = useRef(c.world);
  const selectionRef = useRef<string | null>(null);
  const walkTargetRef = useRef<{ x: number; y: number } | null>(null);
  const hoverTileRef = useRef<{ x: number; y: number } | null>(null);

  const [ability, setAbility] = useState<WorldAbilityId | null>(null);
  const [placing, setPlacing] = useState<string | null>(null);
  const placingRef = useRef<string | null>(null);
  const [editingTraitFor, setEditingTraitFor] = useState<string | null>(null);
  const [drawer, setDrawer] = useState<DrawerTab>(null);
  const [modal, setModal] = useState<ModalTab>(null);
  const [paimonOpen, setPaimonOpen] = useState(false);
  const [leapMode, setLeapMode] = useState(false);
  const [questMinimized, setQuestMinimized] = useState(false);
  const [trackedQuestId, setTrackedQuestId] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [timeMood, setTimeMood] = useState<TimeMood>("dusk");
  const timeMoodRef = useRef<TimeMood>("dusk");
  const [sfxMuted, setSfxMuted] = useState(false);
  const [hotbar, setHotbar] = useState<string[]>(() => readStoredList(`world-hotbar:${userId}`));
  const [inspectedLandmarks, setInspectedLandmarks] = useState<string[]>(() => readStoredList(`world-relics:${userId}`));
  const [seenStoryIds, setSeenStoryIds] = useState<string[]>(() => readStoredList(`world-story-seen:${userId}`));
  const [activeStoryBeatId, setActiveStoryBeatId] = useState<string | null>(null);
  const [storyTrackingEnabled, setStoryTrackingEnabled] = useState(true);
  const [storyBannerBeatId, setStoryBannerBeatId] = useState<string | null>(null);
  const storyWaypointRef = useRef<{ x: number; y: number; label: string } | null>(null);
  const [rustyardFog, setRustyardFog] = useState<Set<string>>(() => readFog(userId, "rustyard"));
  const [rainportFog, setRainportFog] = useState<Set<string>>(() => readFog(userId, "rainport"));
  const [mistportFog, setMistportFog] = useState<Set<string>>(() => readFog(userId, "mistport"));
  const [homestead, setHomestead] = useState<HomesteadState>(() => readHomestead(`world-homestead:${userId}`));
  const [factions, setFactions] = useState<FactionState>(() => readFactions(`world-factions:${userId}`));
  const [progression, setProgression] = useState<PlayerProgressionState>(() => readProgression(`world-progression:${userId}`));
  const [exploration, setExploration] = useState<ExplorationState>(() => readExploration(`world-exploration:${userId}`));
  const collectedPoiRef = useRef<string[]>(exploration.collectedIds);
  useEffect(() => { collectedPoiRef.current = exploration.collectedIds; }, [exploration.collectedIds]);
  const [focusedFaction, setFocusedFaction] = useState<FactionId | null>(null);
  const [focusedMemberId, setFocusedMemberId] = useState<string | null>(null);
  const [trackedFactionActId, setTrackedFactionActId] = useState<string | null>(null);
  const [combatEnemyId, setCombatEnemyId] = useState<string | null>(null);
  const [combatIsStory, setCombatIsStory] = useState(false);
  const reunitedCatRef = useRef<string[]>(factions.reunitedCatMembers ?? []);

  // Zero-extra-server Co-op Multiplayer state (local/LAN room + offline Visit Card)
  const [coopPeerId] = useState(() => `peer-${Math.random().toString(36).slice(2, 10)}`);
  const [coopName, setCoopName] = useState(() => {
    if (typeof window === "undefined") return "终焉旅人";
    return window.localStorage.getItem(`world-coop-name:${userId}`) || "终焉旅人";
  });
  const [coopRoom, setCoopRoom] = useState<CoopRoomSnapshot | null>(null);
  const [remoteWeaponRewardClaimed, setRemoteWeaponRewardClaimed] = useState(false);
  const supabaseEnv = useMemo(() => getSupabaseRealtimeEnv(), []);
  const [coopTransportMode, setCoopTransportMode] = useState<CoopTransportMode>(() => (getSupabaseRealtimeEnv() ? "supabase" : "local"));
  const realtimeRef = useRef<SupabaseRealtimeChannel | null>(null);
  const coopPeersRef = useRef<CoopPeer[]>([]);
  const coopSyncMetaRef = useRef<{ blessSeq: number; bossClears: number } | null>(null);
  const homesteadRef = useRef(homestead);
  useEffect(() => { homesteadRef.current = homestead; }, [homestead]);

  const updateCoopName = useCallback((name: string) => {
    setCoopName(name);
    try { window.localStorage.setItem(`world-coop-name:${userId}`, name); } catch {}
  }, [userId]);

  useEffect(() => {
    reunitedCatRef.current = factions.reunitedCatMembers ?? [];
  }, [factions.reunitedCatMembers]);

  const updateFactions = useCallback((next: FactionState) => {
    setFactions(next);
    try { window.localStorage.setItem(`world-factions:${userId}`, JSON.stringify(next)); } catch {}
  }, [userId]);

  const updateProgression = useCallback((next: PlayerProgressionState, noticeText?: string) => {
    setProgression(next);
    try { window.localStorage.setItem(`world-progression:${userId}`, JSON.stringify(next)); } catch {}
    if (noticeText) {
      playWorldSfx("quest");
      c.setNotice(noticeText);
    }
  }, [c, userId]);

  const updateExploration = useCallback((next: ExplorationState) => {
    setExploration(next);
    try { window.localStorage.setItem(`world-exploration:${userId}`, JSON.stringify(next)); } catch {}
  }, [userId]);

  const updateHomestead = useCallback((next: HomesteadState, noticeText?: string) => {
    setHomestead(next);
    try { window.localStorage.setItem(`world-homestead:${userId}`, JSON.stringify(next)); } catch {}
    if (noticeText) {
      playWorldSfx("quest");
      c.setNotice(noticeText);
    }
  }, [c, userId]);

  const interactExplorationPoi = useCallback((poi: ExplorationPoi) => {
    if (!c.world) return;
    const res = tryInteractPoi(poi, exploration, c.world.abilities);
    if (!res.ok) {
      c.setNotice(res.message);
      return;
    }
    updateExploration(res.next);
    playWorldSfx(poi.kind === "shard" ? "anchor" : "quest");

    // Grant Tokens & Seeds to Homestead
    const curH = homesteadRef.current;
    const nextH: HomesteadState = {
      ...curH,
      arcadeTokens: curH.arcadeTokens + poi.reward.tokens,
      seeds: poi.reward.seed
        ? { ...curH.seeds, [poi.reward.seed]: (curH.seeds[poi.reward.seed] ?? 0) + 1 }
        : curH.seeds
    };
    updateHomestead(nextH);

    // Grant XP, Training Points & Conviction to Progression
    const nextP = structuredClone(progression);
    nextP.xp += poi.reward.xp;
    while (nextP.level < 15 && nextP.xp >= xpToNextPlayerLevel(nextP.level)) {
      nextP.xp -= xpToNextPlayerLevel(nextP.level);
      nextP.level += 1;
      nextP.trainingPoints += 1;
    }
    if (poi.reward.trainingPoints) nextP.trainingPoints += poi.reward.trainingPoints;
    if (poi.reward.conviction) nextP.conviction = Math.min(nextP.maxConviction, nextP.conviction + poi.reward.conviction);
    updateProgression(nextP);

    const extras = [
      `代币 +${poi.reward.tokens}`,
      `历练 +${poi.reward.xp}`,
      poi.reward.trainingPoints ? `修行点 +${poi.reward.trainingPoints}` : "",
      poi.reward.conviction ? `信念 +${poi.reward.conviction}` : ""
    ].filter(Boolean).join(" · ");
    c.setNotice(`${res.message}（${extras}）`);
  }, [c, exploration, progression, updateExploration, updateHomestead, updateProgression]);
  const actorVisualsRef = useRef<Record<string, { roomId: string; x: number; y: number; facing?: Direction }>>({});
  const bubbleRef = useRef(c.bubble);
  const [remoteTalk, setRemoteTalk] = useState(false);
  const prevPlayerPosRef = useRef<{ roomId: string; x: number; y: number; facing: "up" | "down" | "left" | "right" } | null>(null);
  const smoothCamOffRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const lastCamTileRef = useRef<{ roomId: string; x: number; y: number } | null>(null);

  const [message, setMessage] = useState("");
  const [chatOpen, setChatOpen] = useState(false);
  const [roomName, setRoomName] = useState("");
  const [reviewEventIds, setReviewEventIds] = useState<string[]>([]);
  const [hoverLabel, setHoverLabel] = useState<string | null>(null);
  const [roomBanner, setRoomBanner] = useState<{ key: string; name: string } | null>(null);
  const viewportRef = useRef<HTMLElement | null>(null);
  const lastRoomIdRef = useRef<string | null>(null);
  const lastRoomChangeAtRef = useRef<number>(0);
  const [canvasSize, setCanvasSize] = useState<{ w: number; h: number }>({ w: 768, h: 576 });

  useEffect(() => { worldRef.current = c.world; }, [c.world]);
  useEffect(() => { selectionRef.current = c.selectedObjectId; }, [c.selectedObjectId]);
  useEffect(() => { placingRef.current = placing; }, [placing]);
  useEffect(() => { walkTargetRef.current = c.walkTarget; }, [c.walkTarget]);
  useEffect(() => { timeMoodRef.current = timeMood; }, [timeMood]);
  useEffect(() => {
    setWorldSfxMuted(sfxMuted);
    setWorldBgmMuted(sfxMuted);
  }, [sfxMuted]);
  useEffect(() => { bubbleRef.current = c.bubble; }, [c.bubble]);

  // Auto-fade companion speech bubble after 6 seconds.
  const clearBubble = c.setBubble;
  useEffect(() => {
    if (!c.bubble) return;
    const t = setTimeout(() => clearBubble(null), 6000);
    return () => clearTimeout(t);
  }, [c.bubble, clearBubble]);

  const room = c.world?.rooms.find(r => r.id === c.world?.roomId);
  const template = room ? areaOf(room.templateId) : null;
  const gridWidth = template?.grid[0].length ?? 10;
  const gridHeight = template?.grid.length ?? 9;
  const view = effectiveView(gridWidth, gridHeight);
  const hasWorld = Boolean(c.world);

  // Track player steps for subtle step SFX and smooth camera damping.
  const playerRoomId = c.world?.roomId ?? null;
  const playerX = c.world?.x ?? 0;
  const playerY = c.world?.y ?? 0;
  const playerFacing = c.world?.facing ?? "down";
  const currentTemplateIdForFog = template?.id ?? null;
  const litAnchorsKey = c.world?.anchors.join(",") ?? "";

  // Dynamic Web Audio BGM switching: combat -> outer region -> peaceful exploration
  const bgmMood: BgmMood = modal === "combat" || Boolean(c.world?.zodiacGame)
    ? "combat"
    : currentTemplateIdForFog === "rustyard" || currentTemplateIdForFog === "rainport"
      ? "outer"
      : "explore";

  useEffect(() => {
    if (!hasWorld) return;
    setWorldBgm(bgmMood);
    return () => setWorldBgm(null);
  }, [bgmMood, hasWorld]);

  // Co-op room snapshot handler: grants co-op rewards when blessSeq or boss.clears advances
  const applyCoopSnapshot = useCallback((snap: CoopRoomSnapshot | null) => {
    setCoopRoom(snap);
    if (!snap) {
      coopSyncMetaRef.current = null;
      return;
    }
    const prev = coopSyncMetaRef.current;
    if (prev) {
      if (snap.blessSeq > prev.blessSeq) {
        const cur = homesteadRef.current;
        updateHomestead(
          {
            ...cur,
            arcadeTokens: cur.arcadeTokens + 10,
            drinks: { ...cur.drinks, latte_focus: (cur.drinks.latte_focus ?? 0) + 1 }
          },
          "💧 收到联机房间的祝福补给！代币 +10、拿铁 +1"
        );
      }
      if (snap.boss.clears > prev.bossClears) {
        const cur = homesteadRef.current;
        updateHomestead(
          {
            ...cur,
            arcadeTokens: cur.arcadeTokens + 50,
            seeds: { ...cur.seeds, firefly_berry: (cur.seeds.firefly_berry ?? 0) + 2 }
          },
          `🎉 联机共斗胜利！「${snap.boss.name}」已被击退（累计 ${snap.boss.clears} 次）！全房奖励：代币 +50、萤火浆果种子 ×2`
        );
      }
    }
    coopSyncMetaRef.current = { blessSeq: snap.blessSeq, bossClears: snap.boss.clears };
  }, [updateHomestead]);

  const resetRemoteRoom = useCallback(() => {
    applyCoopSnapshot(null);
    setRemoteWeaponRewardClaimed(false);
  }, [applyCoopSnapshot]);
  const { native: nativeCoop, request: remoteCoopRequest, connection: remoteCoopConnection } = useCoopDevice(resetRemoteRoom);

  const coopApi = useCallback(async (payload: Record<string, unknown>, signal?: AbortSignal): Promise<CoopRoomSnapshot | null> => {
    const action = typeof payload.action === "string" ? payload.action : "";
    const peerName = typeof payload.name === "string" && payload.name.trim() ? payload.name.trim() : "终焉旅人";

    if (!nativeCoop && coopTransportMode === "supabase" && supabaseEnv) {
      const peerPos = {
        peerId: coopPeerId,
        name: peerName,
        templateId: typeof payload.templateId === "string" ? payload.templateId : (currentTemplateIdForFog ?? "oldcity"),
        x: Number(payload.x ?? playerX) || 0,
        y: Number(payload.y ?? playerY) || 0,
        facing: (typeof payload.facing === "string" ? payload.facing : playerFacing) as "up" | "down" | "left" | "right"
      };
      if (action === "create" || action === "join") {
        const ch = new SupabaseRealtimeChannel(
          supabaseEnv.url,
          supabaseEnv.anonKey,
          snap => applyCoopSnapshot(snap),
          reason => {
            setCoopTransportMode("local");
            c.setNotice(reason);
          }
        );
        realtimeRef.current = ch;
        try {
          const code = action === "join" ? String(payload.code ?? "") : "";
          return await ch.connect(code, peerPos, action === "create");
        } catch {
          // Seamless fallback to local /api/world/coop if Supabase Realtime fails
          realtimeRef.current = null;
          setCoopTransportMode("local");
        }
      } else if (realtimeRef.current) {
        const ch = realtimeRef.current;
        if (action === "leave") {
          ch.applyAndBroadcast({ type: "peer_leave", peerId: coopPeerId, name: peerName });
          ch.disconnect();
          realtimeRef.current = null;
          return null;
        }
        if (action === "chat") {
          return ch.applyAndBroadcast({ type: "chat", peerId: coopPeerId, name: peerName, text: String(payload.text ?? ""), emote: typeof payload.emote === "string" ? payload.emote : undefined });
        }
        if (action === "bless") {
          return ch.applyAndBroadcast({ type: "bless", peerId: coopPeerId, name: peerName });
        }
        if (action === "boss_attack") {
          return ch.applyAndBroadcast({ type: "boss_attack", peerId: coopPeerId, name: peerName, skillName: String(payload.skillName ?? "回响斩击"), damage: Number(payload.damage) || 24 });
        }
        if (action === "battle_start") {
          return ch.applyAndBroadcast({ type: "battle_start" });
        }
        if (action === "battle_act") {
          return ch.applyAndBroadcast({
            type: "battle_act",
            move: {
              peerId: coopPeerId,
              moveType: payload.moveType === "skill" || payload.moveType === "ult" ? payload.moveType : "basic",
              abilityId: typeof payload.abilityId === "string" ? (payload.abilityId as WorldAbilityId) : undefined,
              targetId: String(payload.targetId ?? "coop_enemy:1")
            }
          });
        }
        if (action === "battle_close") {
          return ch.applyAndBroadcast({ type: "battle_close" });
        }
      }
    }

    const res = nativeCoop ? await remoteCoopRequest(payload, signal) : await fetch("/api/world/coop", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal
    });
    const data = (await res.json()) as { ok?: boolean; room?: CoopRoomSnapshot; error?: string };
    if (!res.ok || data.error) {
      throw new Error(data.error || "联机请求失败");
    }
    if (data.room && !signal?.aborted) {
      applyCoopSnapshot(data.room);
      return data.room;
    }
    return null;
  }, [applyCoopSnapshot, c, coopPeerId, coopTransportMode, currentTemplateIdForFog, nativeCoop, playerFacing, playerX, playerY, remoteCoopRequest, supabaseEnv]);

  // Keep peer sprite list synced when player switches rooms/areas
  useEffect(() => {
    if (!coopRoom) {
      coopPeersRef.current = [];
      return;
    }
    const tpl = currentTemplateIdForFog ?? "oldcity";
    coopPeersRef.current = coopRoom.peers.filter(p => p.peerId !== coopPeerId && p.templateId === tpl);
  }, [coopPeerId, coopRoom, currentTemplateIdForFog]);

  // Local / LAN / Tunnel mode: poll every 1.2s while connected
  const activeCoopCode = coopRoom?.code ?? null;
  useEffect(() => {
    if (!activeCoopCode || (!nativeCoop && coopTransportMode === "supabase")) return;
    let alive = true;
    let syncRequest: AbortController | null = null;
    const syncOnce = async () => {
      if (!alive || syncRequest) return;
      syncRequest = new AbortController();
      try {
        await coopApi({
          action: "sync",
          code: activeCoopCode,
          peerId: coopPeerId,
          name: coopName.trim() || "终焉旅人",
          templateId: currentTemplateIdForFog ?? "oldcity",
          x: playerX,
          y: playerY,
          facing: playerFacing
        }, syncRequest.signal);
      } catch {
        // Ignore transient network hiccups during polling
      } finally {
        syncRequest = null;
      }
    };
    const timer = window.setInterval(() => { void syncOnce(); }, 1200);
    return () => {
      alive = false;
      syncRequest?.abort();
      window.clearInterval(timer);
    };
  }, [activeCoopCode, coopApi, coopName, coopPeerId, coopTransportMode, currentTemplateIdForFog, nativeCoop, playerFacing, playerX, playerY]);

  // Supabase Realtime mode: strictly event-driven (0 packets while standing still!)
  useEffect(() => {
    if (!activeCoopCode || nativeCoop || coopTransportMode !== "supabase") return;
    realtimeRef.current?.pushMoveIfChanged({
      peerId: coopPeerId,
      name: coopName.trim() || "终焉旅人",
      templateId: currentTemplateIdForFog ?? "oldcity",
      x: playerX,
      y: playerY,
      facing: playerFacing
    });
  }, [activeCoopCode, coopName, coopPeerId, coopTransportMode, currentTemplateIdForFog, nativeCoop, playerFacing, playerX, playerY]);

  // Clean up WebSocket on unmount
  useEffect(() => () => { realtimeRef.current?.disconnect(); }, []);

  // Best-effort leave room when closing tab
  useEffect(() => {
    if (!activeCoopCode || nativeCoop) return;
    const onUnload = () => {
      try {
        navigator.sendBeacon?.(
          "/api/world/coop",
          new Blob([JSON.stringify({ action: "leave", code: activeCoopCode, peerId: coopPeerId })], { type: "application/json" })
        );
      } catch {}
    };
    window.addEventListener("beforeunload", onUnload);
    return () => window.removeEventListener("beforeunload", onUnload);
  }, [activeCoopCode, coopPeerId, nativeCoop]);

  // Reveal unexplored tiles around the player and lit anchors in Rustyard.
  useEffect(() => {
    const ry = areaOf("rustyard");
    if (!ry) return;
    const cols = ry.grid[0].length;
    const rows = ry.grid.length;
    queueMicrotask(() => {
      setRustyardFog(prev => {
        const next = new Set(prev);
        if (currentTemplateIdForFog === "rustyard") {
          revealFogCircle(next, playerX, playerY, 9, cols, rows);
        }
        const lit = litAnchorsKey.split(",");
        if (lit.includes("rustyard:gate")) revealFogCircle(next, 6, 26, 20, cols, rows);
        if (lit.includes("rustyard:mid")) revealFogCircle(next, 48, 26, 22, cols, rows);
        if (lit.includes("rustyard:furnace")) revealFogCircle(next, 103, 39, 24, cols, rows);
        return next.size === prev.size ? prev : next;
      });
    });
  }, [currentTemplateIdForFog, litAnchorsKey, playerX, playerY]);

  useEffect(() => {
    if (rustyardFog.size > 0) saveFog(userId, "rustyard", rustyardFog);
  }, [rustyardFog, userId]);

  // Reveal unexplored tiles around the player and lit anchors in Rainport.
  useEffect(() => {
    const rp = areaOf("rainport");
    if (!rp) return;
    const cols = rp.grid[0].length;
    const rows = rp.grid.length;
    queueMicrotask(() => {
      setRainportFog(prev => {
        const next = new Set(prev);
        if (currentTemplateIdForFog === "rainport") {
          revealFogCircle(next, playerX, playerY, 9, cols, rows);
        }
        const lit = litAnchorsKey.split(",");
        if (lit.includes("rainport:pier")) revealFogCircle(next, 7, 27, 20, cols, rows);
        if (lit.includes("rainport:bridge")) revealFogCircle(next, 52, 27, 22, cols, rows);
        if (lit.includes("rainport:lighthouse")) revealFogCircle(next, 110, 60, 24, cols, rows);
        return next.size === prev.size ? prev : next;
      });
    });
  }, [currentTemplateIdForFog, litAnchorsKey, playerX, playerY]);

  useEffect(() => {
    if (rainportFog.size > 0) saveFog(userId, "rainport", rainportFog);
  }, [rainportFog, userId]);

  // Reveal unexplored tiles around the player and lit anchors in Mistport (Chapter 4).
  useEffect(() => {
    const mp = areaOf("mistport");
    if (!mp) return;
    const cols = mp.grid[0].length;
    const rows = mp.grid.length;
    queueMicrotask(() => {
      setMistportFog(prev => {
        const next = new Set(prev);
        if (currentTemplateIdForFog === "mistport") {
          revealFogCircle(next, playerX, playerY, 11, cols, rows);
        }
        const lit = litAnchorsKey.split(",");
        if (lit.includes("mistport:quay")) revealFogCircle(next, 8, 50, 24, cols, rows);
        if (lit.includes("mistport:lighthouse")) revealFogCircle(next, 76, 50, 28, cols, rows);
        if (lit.includes("mistport:drydock")) revealFogCircle(next, 118, 76, 26, cols, rows);
        if (lit.includes("mistport:altar")) revealFogCircle(next, 142, 50, 24, cols, rows);
        return next.size === prev.size ? prev : next;
      });
    });
  }, [currentTemplateIdForFog, litAnchorsKey, playerX, playerY]);

  useEffect(() => {
    if (mistportFog.size > 0) saveFog(userId, "mistport", mistportFog);
  }, [mistportFog, userId]);
  useEffect(() => {
    if (!playerRoomId) return;
    const prev = prevPlayerPosRef.current;
    if (prev) {
      if (prev.roomId !== playerRoomId) {
        smoothCamOffRef.current = { x: 0, y: 0 };
        lastCamTileRef.current = { roomId: playerRoomId, x: playerX, y: playerY };
      } else if (prev.x !== playerX || prev.y !== playerY) {
        const stepDist = Math.abs(playerX - prev.x) + Math.abs(playerY - prev.y);
        if (stepDist === 1) {
          playWorldSfx("step");
          // Only smoothly glide the camera on 1-tile steps; teleports/leaps snap cleanly.
          const prevCam = lastCamTileRef.current;
          if (prevCam && prevCam.roomId === playerRoomId && (gridWidth > view.cols || gridHeight > view.rows)) {
            smoothCamOffRef.current = {
              x: Math.max(-TILE * 2, Math.min(TILE * 2, smoothCamOffRef.current.x + (playerX - prevCam.x) * TILE)),
              y: Math.max(-TILE * 2, Math.min(TILE * 2, smoothCamOffRef.current.y + (playerY - prevCam.y) * TILE))
            };
          }
        } else {
          smoothCamOffRef.current = { x: 0, y: 0 };
        }
        lastCamTileRef.current = { roomId: playerRoomId, x: playerX, y: playerY };
      }
    } else {
      lastCamTileRef.current = { roomId: playerRoomId, x: playerX, y: playerY };
    }
    prevPlayerPosRef.current = { roomId: playerRoomId, x: playerX, y: playerY, facing: playerFacing };
  }, [gridHeight, gridWidth, playerFacing, playerRoomId, playerX, playerY, view.cols, view.rows]);

  // Brief room-name reveal + door SFX whenever the player crosses into a new area.
  const currentRoomName = room?.name ?? null;
  useEffect(() => {
    if (!playerRoomId || !currentRoomName) return;
    if (lastRoomIdRef.current && lastRoomIdRef.current !== playerRoomId) {
      lastRoomChangeAtRef.current = Date.now();
      playWorldSfx("door");
      const enterTimer = setTimeout(() => {
        setHoverLabel(null);
        setRoomBanner({ key: `${playerRoomId}-${Date.now()}`, name: currentRoomName });
      }, 0);
      const exitTimer = setTimeout(() => setRoomBanner(null), 1150);
      lastRoomIdRef.current = playerRoomId;
      return () => { clearTimeout(enterTimer); clearTimeout(exitTimer); };
    }
    lastRoomIdRef.current = playerRoomId;
  }, [playerRoomId, currentRoomName]);

  // Auto-dismiss transient notices.
  const clearNotice = c.setNotice;
  useEffect(() => {
    if (!c.notice) return;
    const t = setTimeout(() => clearNotice(""), 6500);
    return () => clearTimeout(t);
  }, [c.notice, clearNotice]);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  // Responsive fullscreen canvas sizing (respects native .local-content toolbar & safe areas).
  useEffect(() => {
    if (!hasWorld) return;
    const fit = () => {
      const box = viewportRef.current;
      const vw = Math.max(320, (box?.clientWidth || window.innerWidth) - 24);
      const vh = Math.max(240, (box?.clientHeight || window.innerHeight) - 24);
      const baseW = view.cols * TILE;
      const baseH = view.rows * TILE;
      const maxScale = Math.min(vw / baseW, vh / baseH);
      const scale = maxScale >= 2 ? Math.floor(maxScale * 2) / 2 : maxScale;
      setCanvasSize({ w: Math.round(baseW * scale), h: Math.round(baseH * scale) });
    };
    fit();
    window.addEventListener("resize", fit);
    window.visualViewport?.addEventListener("resize", fit);
    return () => {
      window.removeEventListener("resize", fit);
      window.visualViewport?.removeEventListener("resize", fit);
    };
  }, [hasWorld, view.cols, view.rows]);

  // Main render loop with smooth camera damping.
  useEffect(() => {
    if (!hasWorld) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    let raf = 0;
    const paint = () => {
      const world = worldRef.current;
      if (world) {
        if (reduced) {
          smoothCamOffRef.current = { x: 0, y: 0 };
        } else {
          smoothCamOffRef.current.x *= 0.72;
          smoothCamOffRef.current.y *= 0.72;
          if (Math.abs(smoothCamOffRef.current.x) < 0.4) smoothCamOffRef.current.x = 0;
          if (Math.abs(smoothCamOffRef.current.y) < 0.4) smoothCamOffRef.current.y = 0;
        }
        const armed = placingRef.current;
        // Smoothly interpolate companion positions so dialogue-driven moves visibly walk across the map.
        const visMap = actorVisualsRef.current;
        const frameVisuals: Record<string, { x: number; y: number; facing?: Direction }> = {};
        for (const actor of world.actors.filter(a => a.roomId === world.roomId)) {
          const prevVis = visMap[actor.companionId];
          if (!prevVis || prevVis.roomId !== actor.roomId || reduced) {
            visMap[actor.companionId] = { roomId: actor.roomId, x: actor.x, y: actor.y, facing: actor.facing };
          } else {
            const dx = actor.x - prevVis.x;
            const dy = actor.y - prevVis.y;
            const dist = Math.hypot(dx, dy);
            if (dist < 0.06 || dist > 20) {
              prevVis.x = actor.x;
              prevVis.y = actor.y;
              prevVis.facing = actor.facing;
            } else {
              const speed = Math.min(dist, 0.14);
              prevVis.x += (dx / dist) * speed;
              prevVis.y += (dy / dist) * speed;
              prevVis.facing = Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? "right" : "left") : (dy >= 0 ? "down" : "up");
            }
          }
          frameVisuals[actor.companionId] = { x: visMap[actor.companionId].x, y: visMap[actor.companionId].y, facing: visMap[actor.companionId].facing };
        }
        const activeBubble = bubbleRef.current;
        drawWorld(ctx, world, canvas.width, canvas.height, reduced ? 0 : frameRef.current, selectionRef.current, {
          placeTarget: armed ? placeTargetFor(world, armed) : null,
          walkTarget: walkTargetRef.current,
          hoverTile: hoverTileRef.current,
          timeMood: timeMoodRef.current,
          cameraPixelOffset: smoothCamOffRef.current,
          actorVisuals: frameVisuals,
          actorBubble: activeBubble ? { companionId: activeBubble.companionId, emote: activeBubble.emote, active: true } : null,
          storyWaypoint: storyWaypointRef.current,
          reunitedCatMembers: reunitedCatRef.current,
          coopPeers: coopPeersRef.current,
          collectedPoiIds: collectedPoiRef.current
        });
      }
      frameRef.current += 1;
      raf = window.requestAnimationFrame(paint);
    };
    raf = window.requestAnimationFrame(paint);
    return () => window.cancelAnimationFrame(raf);
  }, [hasWorld]);

  const toggleHotbarItem = useCallback((itemId: string) => {
    setHotbar(prev => {
      const next = prev.includes(itemId) ? prev.filter(i => i !== itemId) : [...prev, itemId].slice(-4);
      try { window.localStorage.setItem(`world-hotbar:${userId}`, JSON.stringify(next)); } catch {}
      return next;
    });
  }, [userId]);

  const recordInspectedLandmark = useCallback((key: string) => {
    setInspectedLandmarks(prev => {
      if (prev.includes(key)) return prev;
      const next = [...prev, key];
      try { window.localStorage.setItem(`world-relics:${userId}`, JSON.stringify(next)); } catch {}
      playWorldSfx("quest");
      return next;
    });
  }, [userId]);

  const toggleAbility = useCallback((id: WorldAbilityId) => {
    const current = worldRef.current;
    if (!current) return;
    if (!current.abilities.includes(id)) {
      const lockedHint = abilityUnlockHint(current, id);
      if (lockedHint) {
        c.setNotice(lockedHint);
        return;
      }
      void c.awaken(id);
      return;
    }
    if (id === "leap") {
      setDrawer(null);
      const opening = modal !== "map" || !leapMode;
      setLeapMode(opening);
      setModal(opening ? "map" : null);
      setAbility(null);
      return;
    }
    setAbility(curr => curr === id ? null : id);
  }, [c, leapMode, modal]);

  const walkActionRef = useRef(c.walk);
  const fightActionRef = useRef(c.fight);
  const toggleAbilityRef = useRef(toggleAbility);
  useEffect(() => { walkActionRef.current = c.walk; }, [c.walk]);
  useEffect(() => { fightActionRef.current = c.fight; }, [c.fight]);
  useEffect(() => { toggleAbilityRef.current = toggleAbility; }, [toggleAbility]);

  // Global keyboard shortcuts: WASD/Arrows, 1-4 abilities, M map, B bag, J quests, Esc close.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      if (event.key === "Escape") {
        setModal(null);
        setLeapMode(false);
        setDrawer(null);
        setAbility(null);
        setPlacing(null);
        setPaimonOpen(prev => {
          if (prev) return false;
          return false;
        });
        return;
      }
      if (event.key === "Tab") {
        event.preventDefault();
        setModal(null);
        setDrawer(null);
        setPaimonOpen(prev => !prev);
        return;
      }
      if (event.key === "m" || event.key === "M") { event.preventDefault(); setLeapMode(false); setModal(m => m === "map" ? null : "map"); return; }
      if (event.key === "b" || event.key === "B") { event.preventDefault(); setModal(m => m === "bag" ? null : "bag"); return; }
      if (event.key === "j" || event.key === "J") { event.preventDefault(); setModal(m => m === "quest" ? null : "quest"); return; }
      if (["1", "2", "3", "4", "5", "6", "7", "8"].includes(event.key)) {
        const idx = Number(event.key) - 1;
        if (ABILITY_KEYS[idx]) toggleAbilityRef.current(ABILITY_KEYS[idx]);
        return;
      }
      const dir = stepFromKey(event.key);
      if (!dir) return;
      event.preventDefault();
      // Ignore auto-repeated held keys right after switching rooms so you never bounce back.
      if (event.repeat && lastRoomChangeAtRef.current && Date.now() - lastRoomChangeAtRef.current < 650) return;
      if (worldRef.current?.encounter?.status === "active") void fightActionRef.current(dir);
      else walkActionRef.current(dir);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const world = c.world;
  const quests = useMemo(() => world ? deriveQuests(world, inspectedLandmarks) : [], [world, inspectedLandmarks]);
  const trackedQuest = useMemo(() => selectTrackedQuest(quests, trackedQuestId), [quests, trackedQuestId]);
  const storyBeat = useMemo(() => world ? currentStoryBeat(world, inspectedLandmarks) : null, [world, inspectedLandmarks]);

  const activeStoryTarget = useMemo(() => {
    if (trackedFactionActId) {
      const act = FACTION_QUEST_ACTS.find(a => a.id === trackedFactionActId);
      if (act) return { areaId: act.waypoint.areaId, x: act.waypoint.x, y: act.waypoint.y, label: act.waypoint.label };
    }
    if (!storyBeat?.waypoint) return null;
    return {
      areaId: storyBeat.waypoint.areaId,
      x: storyBeat.waypoint.x,
      y: storyBeat.waypoint.y,
      label: storyBeat.waypoint.label
    };
  }, [storyBeat, trackedFactionActId]);

  const currentStoryWaypoint = useMemo(() => {
    if (!template || !activeStoryTarget) return null;
    if (activeStoryTarget.areaId !== template.id) return null;
    return { x: activeStoryTarget.x, y: activeStoryTarget.y, label: activeStoryTarget.label };
  }, [activeStoryTarget, template]);

  const nearestWaypointAnchor = useMemo(() => {
    if (!world || !activeStoryTarget) return null;
    const lit = new Set(world.anchors ?? []);
    const candidates = anchorsOf(activeStoryTarget.areaId).filter(a => lit.has(a.id));
    if (candidates.length === 0) return null;
    let best = candidates[0];
    let bestDist = Math.abs(best.x - activeStoryTarget.x) + Math.abs(best.y - activeStoryTarget.y);
    for (const a of candidates.slice(1)) {
      const d = Math.abs(a.x - activeStoryTarget.x) + Math.abs(a.y - activeStoryTarget.y);
      if (d < bestDist) { best = a; bestDist = d; }
    }
    const inSameArea = template?.id === activeStoryTarget.areaId;
    if (!inSameArea) return best;
    const playerDist = Math.abs(world.x - activeStoryTarget.x) + Math.abs(world.y - activeStoryTarget.y);
    return playerDist > 20 && bestDist + 8 < playerDist ? best : null;
  }, [activeStoryTarget, template, world]);

  useEffect(() => {
    storyWaypointRef.current = storyTrackingEnabled ? currentStoryWaypoint : null;
  }, [currentStoryWaypoint, storyTrackingEnabled]);

  // Genshin-style `V` hotkey: toggle/ping quest tracking guidance
  useEffect(() => {
    const onKeyV = (e: KeyboardEvent) => {
      if (e.key !== "v" && e.key !== "V") return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (!activeStoryTarget || !world) return;
      setStoryTrackingEnabled(true);
      setQuestMinimized(false);
      if (template?.id === activeStoryTarget.areaId) {
        const dx = activeStoryTarget.x - world.x;
        const dy = activeStoryTarget.y - world.y;
        const dist = Math.abs(dx) + Math.abs(dy);
        const dirH = dx > 2 ? "东" : dx < -2 ? "西" : "";
        const dirV = dy > 2 ? "南" : dy < -2 ? "北" : "";
        const dir = `${dirH}${dirV}` || "附近";
        c.setNotice(`◆ 已追踪【${activeStoryTarget.label}】· 位于${dir}方向 ${dist}m`);
      } else {
        const targetAreaName = areaOf(activeStoryTarget.areaId)?.name ?? activeStoryTarget.areaId;
        c.setNotice(`◆ 目标【${activeStoryTarget.label}】位于「${targetAreaName}」${nearestWaypointAnchor ? "，可点击左侧「跃迁前往」直达！" : "，请前往跨区拱门！"}`);
      }
    };
    window.addEventListener("keydown", onKeyV);
    return () => window.removeEventListener("keydown", onKeyV);
  }, [activeStoryTarget, c, nearestWaypointAnchor, template, world]);

  const hasZodiacOpen = Boolean(world?.zodiacGame);
  const currentStoryId = storyBeat?.id ?? null;
  useEffect(() => {
    if (!currentStoryId || hasZodiacOpen) return;
    if (seenStoryIds.includes(currentStoryId)) return;
    const tOpen = setTimeout(() => {
      setStoryBannerBeatId(currentStoryId);
      if (storyBeat?.dialogue?.lines.length) setActiveStoryBeatId(currentStoryId);
    }, 320);
    const tBanner = setTimeout(() => setStoryBannerBeatId(null), 2950);
    return () => { clearTimeout(tOpen); clearTimeout(tBanner); };
  }, [currentStoryId, hasZodiacOpen, seenStoryIds, storyBeat]);

  const dismissStoryOverlay = useCallback(() => {
    if (!storyBeat) { setActiveStoryBeatId(null); return; }
    setActiveStoryBeatId(null);
    setSeenStoryIds(prev => {
      if (prev.includes(storyBeat.id)) return prev;
      const next = [...prev, storyBeat.id];
      try { window.localStorage.setItem(`world-story-seen:${userId}`, JSON.stringify(next)); } catch {}
      return next;
    });
  }, [storyBeat, userId]);

  if (!world) {
    return <main className={styles.loadingScreen}>
      <div className={styles.loadingCard}>
        <Link href="/" className={styles.hudLink}><ArrowLeft size={15} />返回</Link>
        {c.busy ? <p role="status">正在走进终焉之地…</p> : <div className={styles.error}>
          <span role="alert">{c.error || "像素世界暂时没有加载出来。"}</span>
          <button onClick={() => void c.reload()}>重新读取</button>
        </div>}
      </div>
    </main>;
  }

  const roomForUi = world.rooms.find(r => r.id === world.roomId);
  const templateForUi = roomForUi ? areaOf(roomForUi.templateId) : null;
  const actorAtPlayer = findActorAt(world, { x: world.x, y: world.y });
  const personAtPlayer = actorAtPlayer ? c.companions.find(p => p.id === actorAtPlayer.companionId) ?? null : null;
  const selected = world.objects.find(o => o.id === c.selectedObjectId) ?? null;
  const presentPeople = c.companions.filter(p => world.actors.some(a => a.roomId === world.roomId && a.companionId === p.id));
  const recentEvents = world.events.filter(e => e.roomId === world.roomId).slice(-8).reverse();
  const encounter = world.encounter?.status === "active" ? world.encounter : null;
  const player = encounter ?? world;
  const patrol = encounter ? encounterGuide(encounter) : null;
  const homeRooms = world.rooms.filter(item => item.templateId === "room");
  const canSetTable = hasMealTable(world);
  const reviewEvents = recentEvents.filter(event => event.companionIds?.length && !world.rememberedEventIds.includes(event.id));
  const guide = currentGuideStep(world);
  const places = visitedRooms(world);
  const bagItems = Object.entries(world.inventory).filter(([, count]) => count > 0);
  const bagTotal = bagItems.reduce((sum, [, count]) => sum + count, 0);
  const hasHome = templateForUi?.id === "cabin" || templateForUi?.id === "room";
  const hasResidentsMenu = world.rooms.some(r => r.templateId === "oldcity");
  const summonedResidents = world.residents ?? [];
  const hasEncounterMenu = Boolean(encounter) || templateForUi?.id === "station";
  const activeQuestCount = quests.filter(q => q.status === "active").length;

  // Build effective hotbar: pinned items still in inventory, or auto-fill top 3 placeable items.
  const effectiveHotbar = hotbar.filter(id => (world.inventory[id] ?? 0) > 0 && itemMeta(id).placeable);
  const displayHotbar = effectiveHotbar.length > 0
    ? effectiveHotbar
    : bagItems.filter(([id]) => itemMeta(id).placeable).slice(0, 3).map(([id]) => id);

  function toggleDrawer(tab: Exclude<DrawerTab, null>) {
    setPaimonOpen(false);
    setModal(null);
    setDrawer(current => current === tab ? null : tab);
  }

  function openModal(tab: Exclude<ModalTab, null>) {
    setPaimonOpen(false);
    setDrawer(null);
    setLeapMode(false);
    setModal(current => current === tab ? null : tab);
  }

  function cycleMood() {
    const idx = MOOD_CYCLE.findIndex(m => m.id === timeMood);
    const next = MOOD_CYCLE[(idx + 1) % MOOD_CYCLE.length];
    setTimeMood(next.id);
    c.setNotice(`已切换氛围光照：${next.label}`);
  }

  async function toggleFullscreen() {
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
      else await document.exitFullscreen();
    } catch {
      c.setNotice("当前浏览器不支持一键全屏，可按 F11 切换全屏。");
    }
  }

  function canvasPoint(clientX: number, clientY: number) {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const style = window.getComputedStyle(canvas);
    const borderX = parseFloat(style.borderLeftWidth) || 0;
    const borderY = parseFloat(style.borderTopWidth) || 0;
    const scaleX = canvas.width / (rect.width - borderX * 2);
    const scaleY = canvas.height / (rect.height - borderY * 2);
    return tileFromPointer(world!, canvas.width, canvas.height, (clientX - rect.left - borderX) * scaleX, (clientY - rect.top - borderY) * scaleY);
  }

  async function click(clientX: number, clientY: number) {
    const tile = canvasPoint(clientX, clientY);
    if (!tile) return;
    if (placing) {
      const itemId = placing;
      const spot = placeTargetFor(world!, itemId);
      if (spot && (tile.x !== spot.x || tile.y !== spot.y)) {
        c.setNotice(`把${itemLabel(itemId)}放到广场中央的灯座上。`);
        return;
      }
      setPlacing(null);
      const next = await c.place(itemId, tile.x, tile.y);
      if (next) playWorldSfx("pick");
      else setPlacing(itemId);
      return;
    }
    const actor = findActorAt(world!, tile);
    if (actor) {
      const person = c.companions.find(p => p.id === actor.companionId);
      if (person) { c.setTalkWith(person); setChatOpen(true); c.setSelectedObjectId(null); return; }
    }
    const resident = template ? residentAt(template.id, tile.x, tile.y) : null;
    if (resident && (world!.residents ?? []).includes(resident.id)) {
      c.setSelectedObjectId(null);
      const hasFollower = world!.actors.some(a => a.roomId === world!.roomId && a.mode === "follow");
      const line = hasFollower
        ? resident.withCompanionLine
        : worldRenewalScore(world!) >= 0.4
          ? resident.renewedLine
          : resident.lines[timeMood];
      playWorldSfx("pick");
      c.setBubble({ companionId: `resident:${resident.id}`, name: `${resident.name} · ${resident.role}`, text: line, at: Date.now() });
      return;
    }
    const ally = template ? storyAllyAt(template.id, tile.x, tile.y) : null;
    if (ally && world!.activeAllyId !== ally.id) {
      c.setSelectedObjectId(null);
      const dist = Math.abs(ally.x - world!.x) + Math.abs(ally.y - world!.y);
      if (dist > 3) {
        c.walkTo({ x: ally.x, y: ally.y });
        c.setNotice(`正在走向路途中的「${ally.name}」…`);
        return;
      }
      const next = await c.meetAlly(ally.id);
      if (next) {
        playWorldSfx("quest");
        c.setBubble({
          companionId: ally.id,
          name: `${ally.name} · ${ally.title}（${COMPANION_TRAITS[ally.trait].shortLabel}）`,
          text: ally.meetLine,
          at: Date.now()
        });
        c.setNotice(`已结识「${ally.name}」并邀请其同行！进入生肖游戏时可发动搭档援手。`);
      }
      return;
    }
    const vignette = template ? vignetteAt(template.id, tile.x, tile.y) : null;
    if (vignette && !(world!.completedVignettes ?? []).includes(vignette.id)) {
      c.setSelectedObjectId(null);
      const dist = Math.abs(vignette.x - world!.x) + Math.abs(vignette.y - world!.y);
      if (dist > 3) {
        c.walkTo({ x: vignette.x, y: vignette.y });
        c.setNotice(`正在前往奇遇点「${vignette.title}」…`);
        return;
      }
      const companionActor =
        world!.actors.find(a => a.roomId === world!.roomId && a.mode === "follow") ??
        world!.actors.find(a => a.roomId === world!.roomId);
      if (!companionActor) {
        c.setNotice(`奇遇「${vignette.title}」：${vignette.teaser} 先在右上角「同行」邀约一位人物随行吧！`);
        return;
      }
      const person = c.companions.find(p => p.id === companionActor.companionId);
      if (person) {
        const next = await c.triggerVignette(vignette.id, person.id);
        if (next) {
          playWorldSfx("quest");
          const ev = next.events.at(-1);
          const profile = deriveCompanionTraits(person, next.companionTraits?.[person.id]);
          const matched = profile.primary === vignette.preferredTrait || profile.secondary === vignette.preferredTrait;
          const traitLabel = COMPANION_TRAITS[vignette.preferredTrait].shortLabel;
          c.setBubble({
            companionId: person.id,
            name: `${person.name}${matched ? ` · ${traitLabel}特质触发！` : ""}`,
            text: ev?.text ?? vignette.title,
            emote: matched ? "spark" : "note",
            at: Date.now()
          });
          c.setNotice(`完成奇遇「${vignette.title}」！（可在「记录」中写入共同记忆）`);
        }
      }
      return;
    }
    const fNpc = template ? factionMapNpcAt(template.id, tile.x, tile.y, factions.reunitedCatMembers) : null;
    if (fNpc) {
      c.setSelectedObjectId(null);
      const dist = Math.abs(fNpc.x - world!.x) + Math.abs(fNpc.y - world!.y);
      if (dist > 3) {
        c.walkTo({ x: fNpc.x, y: fNpc.y });
        c.setNotice(`正在走向 ${fNpc.name}…`);
        return;
      }
      playWorldSfx("pick");
      c.setBubble({
        companionId: `faction:${fNpc.id}`,
        name: `${fNpc.badge} ${fNpc.name}`,
        text: fNpc.line.replace(/^“|”$/g, ""),
        emote: "spark",
        at: Date.now()
      });
      setFocusedFaction(fNpc.factionId);
      setFocusedMemberId(fNpc.memberId ?? null);
      openModal("factions");
      return;
    }
    const door = template ? doorAt(template, tile.x, tile.y) : null;
    if (door) {
      const locked = doorLocked(world!, door);
      if (locked) { c.setNotice(locked); return; }
      c.setSelectedObjectId(null);
      c.walkTo(tile, tile);
      return;
    }
    // Anchors are explicit world interactables and take priority over 原物 stone placement.
    const anchor = template ? anchorAt(template.id, tile.x, tile.y) : null;
    if (anchor) {
      c.setSelectedObjectId(null);
      if (world!.anchors.includes(anchor.id)) {
        openModal("map");
        c.setNotice(`「${anchor.name}」已经点亮，可在大地图上点选锚点直接跃迁。`);
        return;
      }
      const reachBottom = Math.abs(anchor.x - world!.x) + Math.abs(anchor.y - world!.y);
      const reachTop = Math.abs(anchor.x - world!.x) + Math.abs((anchor.y - 1) - world!.y);
      if (reachBottom > 1 && reachTop > 1) {
        c.walkTo({ x: anchor.x, y: anchor.y });
        c.setNotice(`正在走向「${anchor.name}」，走近后点击即可点亮。`);
        return;
      }
      const litOk = await c.lightAnchor(anchor.id);
      if (litOk) {
        playWorldSfx("anchor");
        c.setNotice(`已点亮「${anchor.name}」！打开大地图 (M) 即可随时跃迁至此。`);
      }
      return;
    }
    const poi = template ? poiAt(template.id, tile.x, tile.y) : null;
    if (poi) {
      c.setSelectedObjectId(null);
      const dist = Math.abs(poi.x - world!.x) + Math.abs(poi.y - world!.y);
      if (dist > 2) {
        c.walkTo({ x: poi.x, y: poi.y });
        c.setNotice(`正在前往「${poi.name}」，走近后点击即可探索！`);
        return;
      }
      interactExplorationPoi(poi);
      return;
    }
    const trial = template ? trialAt(template.id, tile.x, tile.y, world!.clearedGames ?? []) : null;
    if (trial) {
      c.setSelectedObjectId(null);
      const locked = trialLockedReason(trial, world!.clearedGames ?? []);
      if (locked) {
        c.setNotice(locked);
        return;
      }
      const dist = Math.abs(trial.x - world!.x) + Math.abs(trial.y - world!.y);
      if (dist > 3) {
        c.walkTo({ x: trial.x, y: trial.y });
        c.setNotice(`正在走向「${trial.title}」场地…`);
        return;
      }
      const follower =
        world!.actors.find(a => a.roomId === world!.roomId && a.mode === "follow") ??
        world!.actors.find(a => a.roomId === world!.roomId);
      await c.zodiacStart(trial.id, follower?.companionId);
      return;
    }
    if (ability === "origin") { await c.chooseAbility("origin", tile); playWorldSfx("pick"); return; }
    if (ability === "verdant") { await c.chooseAbility("verdant", tile); playWorldSfx("pick"); return; }
    const object = findObjectAt(world!, tile);
    if (ability === "snatch") {
      if (object) {
        if (!canPickObject(world!, object)) {
          c.setNotice(`「${itemLabel(object.itemId)}」是固定场景陈设，不能收进背包或破坏。`);
          return;
        }
        const ok = await c.pick(object.id);
        if (ok) {
          playWorldSfx("pick");
          c.setNotice(`【探囊】隔空收进了「${itemLabel(object.itemId)}」！`);
        }
        return;
      }
      c.setNotice("探囊：点地图上可拾取物件即可隔空收入背包；在生肖关卡中可直接隔空取物。");
      return;
    }
    if (ability === "blaze") {
      if (object && object.itemId === "crate" && !template?.id.startsWith("hq_")) {
        await c.salvage(object.id);
        playWorldSfx("quest");
        c.setNotice("【爆燃】烈焰瞬间震碎旧木箱，回收到可用材料！");
        return;
      }
      playWorldSfx("pick");
      c.setNotice(template?.id === "rainport"
        ? "【爆燃】掌心赤焰蒸散了周围的酸雨寒气！在「战斗」中可释放高额爆发与灼烧战技。"
        : "【爆燃】烈焰在灰烬上短暂腾起！点旧木箱可直接震碎回收，或在「战斗」中轰出高额火伤。");
      return;
    }
    if (ability === "keen_ear") {
      const areaTrials = template ? trialsOf(template.id) : [];
      if (areaTrials.length) {
        const uncleared = areaTrials.filter(t => !(world!.clearedGames ?? []).includes(t.id));
        c.setNotice(uncleared.length
          ? `【灵闻】感应到本区域仍有 ${uncleared.length} 处生肖回响波动（${uncleared.map(t => t.hostName).join("、")}）。`
          : "【灵闻】本区域的生肖回响波动已全部平息。");
      } else {
        c.setNotice("【灵闻】仔细倾听：东北侧铁门之外传来了十二生肖场的微弱回响。");
      }
      return;
    }
    if (ability === "shift") {
      if (object) { c.setSelectedObjectId(object.id); return; }
      if (c.selectedObjectId) { await c.chooseAbility("shift", tile); playWorldSfx("pick"); return; }
      c.setNotice("挪移：先点地图上的一个物件，再点它要去的地方。");
      return;
    }
    if (object) { c.setSelectedObjectId(object.id); return; }
    if (template?.id === "plaza" && tile.x === PLAZA_LAMP_STAND.x && tile.y === PLAZA_LAMP_STAND.y) {
      c.setSelectedObjectId(null);
      const ready = (world!.inventory.fixed_lamp ?? 0) > 0;
      c.setNotice(ready
        ? "广场中央的灯座。打开「背包 (B)」或下方快捷栏选中修好的灯，再点这里放下。"
        : "广场中央的灯座，空着。北面的山门要有灯放上去才推得开。");
      return;
    }
    const landmark = template ? landmarkAt(template.id, tile.x, tile.y) : null;
    if (landmark) {
      c.setSelectedObjectId(null);
      c.setNotice(landmark.look);
      recordInspectedLandmark(landmark.key);
      if (template) recordInspectedLandmark(`${template.id}:${landmark.key}:${landmark.x},${landmark.y}`);
      return;
    }
    c.setSelectedObjectId(null);
    const kind = template ? tileAt(template, tile.x, tile.y) : "void";
    if (!isWalkable(kind)) return;
    if (world!.x !== tile.x || world!.y !== tile.y) c.walkTo(tile);
  }

  async function sendTalk(customText?: string) {
    const person = c.talkWith ?? personAtPlayer;
    const text = (customText ?? message).trim();
    if (!person || !text) return;
    if (!customText) setMessage("");
    const present = world!.actors.some(a => a.companionId === person.id && a.roomId === world!.roomId);
    await c.talk(person, text, { remote: remoteTalk || !present });
    setRemoteTalk(false);
  }

  function moveOnce(dir: Direction) {
    if (encounter) void c.fight(dir);
    else c.walk(dir);
  }

  return <main ref={viewportRef} className={styles.viewport} data-guide="world-workspace">
    {/* Fullscreen pixel stage */}
    <div className={styles.stageCenter}>
      <div className={styles.canvasFrame}>
        <canvas
          ref={canvasRef}
          width={view.cols * TILE}
          height={view.rows * TILE}
          data-view={`${view.cols},${view.rows}`}
          style={{ width: `${canvasSize.w}px`, height: `${canvasSize.h}px` }}
          className={styles.canvas}
          aria-label={`${roomForUi?.name ?? "像素地图"}，你在第 ${player.x} 列第 ${player.y} 行`}
          onClick={event => void click(event.clientX, event.clientY)}
          onMouseMove={event => {
            const tile = canvasPoint(event.clientX, event.clientY);
            hoverTileRef.current = tile;
            if (!tile || !template) { setHoverLabel(null); return; }
            const door = doorAt(template, tile.x, tile.y);
            if (door) {
              const dirTag = doorDirectionTag(template.grid, door);
              const dest = areaOf(door.to)?.name ?? "远处";
              const locked = doorLocked(world!, door);
              setHoverLabel(`${dirTag ? `${dirTag} · ` : ""}前往 ${dest}${locked ? "（上锁）" : " · 点击进入"}`);
              return;
            }
            const anchor = anchorAt(template.id, tile.x, tile.y);
            if (anchor) {
              setHoverLabel(`${anchor.name}${world!.anchors.includes(anchor.id) ? " · 已点亮" : " · 走近点亮"}`);
              return;
            }
            const hoverPoi = poiAt(template.id, tile.x, tile.y);
            if (hoverPoi) {
              const done = exploration.collectedIds.includes(hoverPoi.id);
              const tag = hoverPoi.kind === "chest" ? "宝箱" : hoverPoi.kind === "puzzle" ? "回响机关" : hoverPoi.kind === "shard" ? "终焉光核" : "记忆碑";
              setHoverLabel(`${tag} · ${hoverPoi.name}${done ? "（已探索）" : " · 点击互动"}`);
              return;
            }
            const obj = findObjectAt(world!, tile);
            if (obj) { setHoverLabel(`${itemLabel(obj.itemId)} · 点击查看`); return; }
            const act = findActorAt(world!, tile);
            if (act) {
              const p = c.companions.find(item => item.id === act.companionId);
              setHoverLabel(p ? `${p.name} · 点击对话` : null);
              return;
            }
            const res = residentAt(template.id, tile.x, tile.y);
            if (res && (world!.residents ?? []).includes(res.id)) {
              setHoverLabel(`${res.name}（${res.role}）· 点击闲聊`);
              return;
            }
            const fNpcHover = factionMapNpcAt(template.id, tile.x, tile.y, factions.reunitedCatMembers);
            if (fNpcHover) {
              setHoverLabel(`${fNpcHover.badge} ${fNpcHover.name}（${fNpcHover.title}）· 点击拜访交谈`);
              return;
            }
            const roadAlly = storyAllyAt(template.id, tile.x, tile.y);
            if (roadAlly && world!.activeAllyId !== roadAlly.id) {
              const met = (world!.metAllies ?? []).includes(roadAlly.id);
              setHoverLabel(`${roadAlly.name}（${roadAlly.title} · ${COMPANION_TRAITS[roadAlly.trait].shortLabel}）· ${met ? "点击邀其同行" : "点击剧情结识"}`);
              return;
            }
            const vig = vignetteAt(template.id, tile.x, tile.y);
            if (vig && !(world!.completedVignettes ?? []).includes(vig.id)) {
              setHoverLabel(`奇遇 · ${vig.title}（${COMPANION_TRAITS[vig.preferredTrait].shortLabel}加成）· 点击调查`);
              return;
            }
            const tri = trialAt(template.id, tile.x, tile.y, world!.clearedGames ?? []);
            if (tri) {
              const cleared = (world!.clearedGames ?? []).includes(tri.id);
              setHoverLabel(`${TIER_LABELS[tri.tier]} · ${tri.title}${cleared ? "（已通关 · 可重玩）" : " · 点击开局"}`);
              return;
            }
            if (template.id === "plaza" && tile.x === PLAZA_LAMP_STAND.x && tile.y === PLAZA_LAMP_STAND.y) {
              setHoverLabel("广场中央灯座");
              return;
            }
            setHoverLabel(null);
          }}
          onMouseLeave={() => { hoverTileRef.current = null; setHoverLabel(null); }}
        />
        {roomBanner && <div key={roomBanner.key} className={styles.roomTransition} aria-hidden="true">
          <span>{roomBanner.name}</span>
        </div>}
      </div>
    </div>

    {/* TOP-LEFT HUD: Live Minimap + Area Nav + Active Tracked Quest (Genshin style) */}
    <div className={styles.hudTopLeft}>
      <div className={styles.topLeftRow}>
        {templateForUi && (
          <WorldMinimap
            world={world}
            templateId={templateForUi.id}
            fog={templateForUi.id === "rustyard" ? rustyardFog : templateForUi.id === "rainport" ? rainportFog : templateForUi.id === "mistport" ? mistportFog : undefined}
            collectedPoiIds={exploration.collectedIds}
            storyWaypoint={storyTrackingEnabled ? currentStoryWaypoint : null}
            onOpenMap={() => openModal("map")}
            className={styles.minimapBtn}
          />
        )}
        <div className={styles.topLeftMeta}>
          <nav className={styles.navCluster} aria-label="世界导航">
            <Link href="/" className={styles.hudChip} title="返回聊天"><ArrowLeft size={13} /><span>返回</span></Link>
            <Link href="/scenes" className={styles.hudChip} title="文字场景"><span>文字</span></Link>
            <button type="button" className={styles.iconChip} onClick={cycleMood} title={`切换时间氛围（当前：${MOOD_CYCLE.find(m => m.id === timeMood)?.label}）`} aria-label="切换时间氛围">
              {timeMood === "night" ? <Moon size={13} /> : timeMood === "dawn" ? <Sun size={13} /> : <Sunset size={13} />}
            </button>
            <button type="button" className={styles.iconChip} onClick={() => setSfxMuted(m => !m)} title={sfxMuted ? "开启音效" : "静音"} aria-label={sfxMuted ? "开启音效" : "静音"}>
              {sfxMuted ? <VolumeX size={13} /> : <Volume2 size={13} />}
            </button>
            <button type="button" className={styles.iconChip} onClick={() => void toggleFullscreen()} title={isFullscreen ? "退出全屏" : "全屏游戏"} aria-label={isFullscreen ? "退出全屏" : "全屏游戏"}>
              {isFullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
            </button>
          </nav>
          <div className={styles.areaBadge}>
            <strong>{roomForUi?.name ?? "终焉之地"}</strong>
            <small>
              {templateForUi?.id === "oldcity"
                ? `复苏 ${Math.round(worldRenewalScore(world) * 100)}%`
                : `(${player.x}, ${player.y})`}
              {(templateForUi?.id === "oldcity" || templateForUi?.id === "rustyard" || templateForUi?.id === "rainport" || templateForUi?.id === "mistport" || templateForUi?.id === "ashpit" || templateForUi?.id === "deadwood")
                ? ` · 探索 ${regionExplorationProgress(templateForUi.id, exploration).pct}%`
                : ""}
              {(world.dao ?? 0) > 0 || templateForUi?.id === "rustyard" ? ` · 道 ${world.dao ?? 0}` : ""}
              {coopRoom && (
                <button
                  type="button"
                  className={styles.miniBtn}
                  style={{ marginLeft: 6, color: "#79e2c4", borderColor: "rgba(121,226,196,0.45)" }}
                  onClick={() => openModal("coop")}
                  title="打开联机大厅"
                >
                  联机 {coopRoom.code} ({coopRoom.peers.length}人)
                </button>
              )}
            </small>
          </div>
        </div>
      </div>

      {/* Compact left-side tracked quest (Main / Side / Explore) + Genshin-style Story Guidance */}
      {trackedQuest && trackedQuest.currentStep && !questMinimized && (
        <section className={styles.questTracker} data-category={trackedQuest.category} aria-label="下一步" data-guide-id={trackedQuest.currentStep.id}>
          {storyBeat && (
            <div className={styles.storyChapterChip}>
              <span>◆ {storyBeat.chapterLabel}</span>
              {activeStoryTarget && (
                <span style={{ color: "#ffe28a", fontWeight: 700, fontSize: 11 }}>
                  {templateForUi?.id === activeStoryTarget.areaId
                    ? `${Math.abs(activeStoryTarget.x - player.x) + Math.abs(activeStoryTarget.y - player.y)}m`
                    : `跨区 · ${areaOf(activeStoryTarget.areaId)?.name ?? activeStoryTarget.areaId}`}
                </span>
              )}
              {storyBeat.dialogue && storyBeat.dialogue.lines.length > 0 && (
                <button
                  type="button"
                  className={styles.miniBtn}
                  onClick={() => setActiveStoryBeatId(storyBeat.id)}
                  title="重播本幕剧情对话"
                >
                  剧情
                </button>
              )}
            </div>
          )}
          <div className={styles.questTrackerHead}>
            <span className={styles.questDot} data-category={trackedQuest.category} aria-hidden="true" />
            <strong>{storyBeat ? storyBeat.objective : trackedQuest.currentStep.title}</strong>
            <small>{trackedQuest.progress}/{trackedQuest.total}</small>
            <button type="button" className={styles.miniBtn} onClick={() => openModal("quest")} title="打开任务日志 (J)">日志</button>
            <button type="button" className={styles.miniBtn} onClick={() => setQuestMinimized(true)} title="收起追踪卡" aria-label="收起追踪卡"><X size={12} /></button>
          </div>
          <p>{storyBeat ? storyBeat.hint : trackedQuest.currentStep.hint}</p>
          {activeStoryTarget && (
            <div style={{ display: "flex", gap: 6, marginTop: 6, flexWrap: "wrap" }}>
              <button
                type="button"
                className={styles.miniBtn}
                style={{
                  borderColor: storyTrackingEnabled ? "rgba(255,224,130,0.75)" : undefined,
                  color: storyTrackingEnabled ? "#ffe596" : undefined
                }}
                onClick={() => {
                  const next = !storyTrackingEnabled;
                  setStoryTrackingEnabled(next);
                  if (next && templateForUi?.id === activeStoryTarget.areaId) {
                    const dist = Math.abs(activeStoryTarget.x - player.x) + Math.abs(activeStoryTarget.y - player.y);
                    c.setNotice(`◆ 已开启任务追踪：【${activeStoryTarget.label}】(${dist}m)`);
                  }
                }}
                title="开启/关闭地面金色光流与边缘方向箭头（快捷键 V）"
              >
                {storyTrackingEnabled ? "◆ 追踪中 (V)" : "◇ 开启追踪 (V)"}
              </button>
              {nearestWaypointAnchor && world.abilities.includes("leap") && (
                <button
                  type="button"
                  className={styles.miniBtn}
                  style={{ borderColor: "rgba(121,226,196,0.65)", color: "#8ef0d4" }}
                  disabled={Boolean(c.busy)}
                  onClick={() => void c.leap(nearestWaypointAnchor.id)}
                  title={`跃迁至离目标最近的已点亮锚点：${nearestWaypointAnchor.name}`}
                >
                  ⚡ 跃迁至「{nearestWaypointAnchor.name}」
                </button>
              )}
            </div>
          )}
        </section>
      )}

      {encounter && patrol && <section className={styles.encounterHud} aria-label="遭遇状态">
        <strong>旧车站的夜 · {encounter.turn}/{patrol.limit} 步</strong>
        <p>{encounter.carrying ? "已拿到灯，带回蓝框！" : "避开红框巡逻机关，到金框取灯。"}</p>
        <button type="button" className={styles.miniBtn} disabled={Boolean(c.busy)} onClick={() => void c.leaveFight()}>撤回小屋</button>
      </section>}
    </div>

    {/* TOP-CENTER HUD: Floating Toast Alerts & Live Speech Bubble */}
    {(c.error || c.notice || placing || c.bubble) && <div className={styles.hudTopCenter}>
      {c.error && <div className={styles.error} role="alert"><span>{c.error}</span><button onClick={() => void c.reload()}>重新读取</button></div>}
      {c.bubble && <div className={styles.speechToast} role="status">
        <strong>{c.bubble.name}</strong>
        <span>「{c.bubble.text}」</span>
        <button aria-label="关闭气泡" onClick={() => c.setBubble(null)}><X size={13} /></button>
      </div>}
      {c.notice && <div className={styles.notice} role="status"><span>{c.notice}</span><button aria-label="关闭提示" onClick={() => c.setNotice("")}><X size={14} /></button></div>}
      {placing && <div className={styles.notice} role="status">
        <span>{placeTargetFor(world, placing) ? `放置模式：点广场中央的灯座放下「${itemLabel(placing)}」` : `放置模式：点地图上任意空地放下「${itemLabel(placing)}」`}</span>
        <button onClick={() => setPlacing(null)}>取消</button>
      </div>}
    </div>}

    {/* TOP-RIGHT HUD: Minimal Genshin-style 4-Icon Quick Bar (No Overlap!) */}
    <div className={styles.hudTopRight} aria-label="功能菜单">
      <button type="button" className={styles.menuBtn} data-active={modal === "map"} onClick={() => openModal("map")} title="大世界地图与跃迁 (M)">
        <MapIcon size={15} />
        <span>地图</span>
      </button>
      <button type="button" className={styles.menuBtn} data-active={modal === "quest"} onClick={() => openModal("quest")} title="任务日志：主线 / 支线 / 探索 (J)">
        <Compass size={15} />
        <span>任务</span>
        {activeQuestCount > 0 && <em className={styles.badge}>{activeQuestCount}</em>}
      </button>
      <button type="button" className={styles.menuBtn} data-active={modal === "bag"} onClick={() => openModal("bag")} title="行囊背包与工坊 (B)">
        <Backpack size={15} />
        <span>背包</span>
        {bagTotal > 0 && <em className={styles.badge}>{bagTotal}</em>}
      </button>
      <button
        type="button"
        className={`${styles.menuBtn} ${styles.paimonTrigger}`}
        data-active={paimonOpen}
        onClick={() => { setModal(null); setDrawer(null); setPaimonOpen(o => !o); }}
        aria-label="菜单"
        title="打开完整功能菜单 (Tab)"
      >
        <LayoutGrid size={15} />
        <span>菜单</span>
      </button>
    </div>

    {/* GENSHIN-STYLE PAIMON OVERLAY MENU */}
    {paimonOpen && (
      <div className={styles.paimonBackdrop} role="dialog" aria-modal="true" aria-label="终焉世界菜单" onClick={e => { if (e.target === e.currentTarget) setPaimonOpen(false); }}>
        <aside className={styles.paimonPanel}>
          <header className={styles.paimonHead}>
            <div>
              <h2>{roomForUi?.name ?? "终焉之地"}</h2>
              <small>
                Lv.{progression.level} · 信念 {progression.conviction} · 复苏 {Math.round(worldRenewalScore(world) * 100)}% · 道 {world.dao ?? 0} · 代币 {homestead.arcadeTokens} 🪙
              </small>
            </div>
            <button type="button" className={styles.iconChip} aria-label="关闭菜单" onClick={() => setPaimonOpen(false)}>
              <X size={16} />
            </button>
          </header>

          <div className={styles.paimonGrid}>
            <button type="button" className={styles.paimonTile} onClick={() => openModal("coop")}>
              <Radio size={20} />
              <strong>联机大厅</strong>
              <small>{coopRoom ? `房间 ${coopRoom.code} · ${coopRoom.peers.length}人` : "实时共斗 / 离线串门"}</small>
            </button>
            <button type="button" className={styles.paimonTile} onClick={() => { setFocusedFaction(null); setFocusedMemberId(null); openModal("factions"); }}>
              <Flag size={20} />
              <strong>终焉势力</strong>
              <small>极道 / 天堂口 / 猫队</small>
            </button>
            <button type="button" className={styles.paimonTile} onClick={() => { setCombatEnemyId(null); setCombatIsStory(false); openModal("combat"); }}>
              <Swords size={20} />
              <strong>回响战斗</strong>
              <small>外域遭遇与切磋</small>
            </button>
            <button type="button" className={styles.paimonTile} onClick={() => toggleDrawer("people")}>
              <Users size={20} />
              <strong>同行伙伴</strong>
              <small>{presentPeople.length > 0 ? `在场 ${presentPeople.length} 人` : "邀约与特质"}</small>
            </button>
            <button type="button" className={styles.paimonTile} onClick={() => openModal("homestead")}>
              <Sprout size={20} />
              <strong>家园农牧</strong>
              <small>6 块耕地与萌宠</small>
            </button>
            <button type="button" className={styles.paimonTile} onClick={() => openModal("leisure")}>
              <Coffee size={20} />
              <strong>休闲街区</strong>
              <small>咖啡馆与电玩厅</small>
            </button>
            <button type="button" className={styles.paimonTile} onClick={() => openModal("map")}>
              <MapIcon size={20} />
              <strong>世界地图</strong>
              <small>锚点跃迁 (M)</small>
            </button>
            <button type="button" className={styles.paimonTile} onClick={() => openModal("quest")}>
              <Compass size={20} />
              <strong>任务日志</strong>
              <small>{activeQuestCount} 个进行中 (J)</small>
            </button>
            <button type="button" className={styles.paimonTile} onClick={() => openModal("bag")}>
              <Backpack size={20} />
              <strong>行囊工坊</strong>
              <small>{bagTotal} 件物品 (B)</small>
            </button>
            <button type="button" className={styles.paimonTile} onClick={() => toggleDrawer("log")}>
              <BookOpen size={20} />
              <strong>世界记录</strong>
              <small>共同记忆回顾</small>
            </button>
            {hasResidentsMenu && (
              <button type="button" className={styles.paimonTile} onClick={() => toggleDrawer("residents")}>
                <Flame size={20} />
                <strong>旧城烟火</strong>
                <small>居民 {summonedResidents.length}/{RESIDENT_NPCS.length}</small>
              </button>
            )}
            {hasHome && (
              <button type="button" className={styles.paimonTile} onClick={() => toggleDrawer("home")}>
                <Home size={20} />
                <strong>家园房间</strong>
                <small>开辟与布置</small>
              </button>
            )}
            {hasEncounterMenu && (
              <button type="button" className={styles.paimonTile} onClick={() => toggleDrawer("encounter")}>
                <Swords size={20} />
                <strong>旧车站遭遇</strong>
                <small>夜巡取灯</small>
              </button>
            )}
          </div>
          <p className={styles.paimonFoot}>快捷键：Tab 开关菜单 · M 地图 · J 任务 · B 背包 · 1-8 回响</p>
        </aside>
      </div>
    )}

    {/* RIGHT FLOATING DRAWER (People / Home / Encounter / Log) */}
    {drawer && <aside className={styles.drawer} aria-label="侧边菜单">
      <header className={styles.drawerHead}>
        <h2>{
          drawer === "people" ? "这里的人" :
          drawer === "residents" ? "生生不息 · 旧城烟火" :
          drawer === "home" ? "家园" :
          drawer === "encounter" ? "旧车站的夜" :
          "最近发生"
        }</h2>
        <button type="button" className={styles.iconChip} aria-label="关闭菜单" onClick={() => setDrawer(null)}><X size={15} /></button>
      </header>

      <div className={styles.drawerBody}>
        {drawer === "people" && <section aria-label="这里的人">
          {c.companions.length === 0 ? (
            <p className={styles.hint}>还没有创建同行的人物。先回聊天页用「生生不息」创造一位人物吧。</p>
          ) : (
            <ul className={styles.people}>{c.companions.map(person => {
              const actor = world.actors.find(a => a.companionId === person.id) ?? null;
              const here = actor?.roomId === world.roomId;
              const following = here && actor?.mode === "follow";
              const otherRoom = actor && !here ? world.rooms.find(r => r.id === actor.roomId)?.name : null;
              const traitProfile = deriveCompanionTraits(person, world.companionTraits?.[person.id]);
              const primaryMeta = COMPANION_TRAITS[traitProfile.primary];
              const secondaryMeta = COMPANION_TRAITS[traitProfile.secondary];
              const editingThis = editingTraitFor === person.id;
              return <li key={person.id} className={styles.personCard}>
                <div className={styles.personCardHead}>
                  <strong>{person.name}</strong>
                  <small>{here ? (following ? "在此处 · 跟随中" : "在此处 · 停留中") : otherRoom ? `位于 ${otherRoom}` : "尚未邀约"}</small>
                </div>
                <div className={styles.traitRow}>
                  <span className={styles.traitBadge} style={{ borderColor: primaryMeta.color, color: primaryMeta.color }}>
                    主 · {primaryMeta.shortLabel}
                  </span>
                  <span className={styles.traitBadge} style={{ borderColor: secondaryMeta.color, color: secondaryMeta.color }}>
                    副 · {secondaryMeta.shortLabel}
                  </span>
                  <button
                    type="button"
                    className={styles.miniBtn}
                    onClick={() => setEditingTraitFor(editingThis ? null : person.id)}
                  >
                    {editingThis ? "收起" : "调整特质"}
                  </button>
                </div>
                <p className={styles.traitPerk}>{primaryMeta.explorePerk}</p>
                {editingThis && (
                  <div className={styles.traitPicker} role="group" aria-label={`调整${person.name}主特质`}>
                    {COMPANION_TRAIT_ORDER.map(tid => {
                      const meta = COMPANION_TRAITS[tid];
                      const active = traitProfile.primary === tid;
                      return (
                        <button
                          key={tid}
                          type="button"
                          disabled={Boolean(c.busy)}
                          data-active={active}
                          onClick={async () => {
                            const ok = await c.setCompanionTrait(person.id, tid);
                            if (ok) {
                              c.setNotice(`已将${person.name}的主特质调整为「${meta.name}」。`);
                              setEditingTraitFor(null);
                            }
                          }}
                        >
                          {meta.shortLabel}
                        </button>
                      );
                    })}
                  </div>
                )}
                <div className={styles.personRow}>
                  {here ? <>
                    <button onClick={() => { c.setTalkWith(person); setRemoteTalk(false); setChatOpen(true); setDrawer(null); }}>对话</button>
                    <button disabled={Boolean(c.busy)} onClick={async () => {
                      const nextMode = following ? "stay" : "follow";
                      const ok = await c.actorAction(person.id, { type: nextMode });
                      if (ok) c.setNotice(following ? `${person.name}停留在原地等你。` : `${person.name}会一直跟在你身旁同行（跨房间也随行）。`);
                    }}>{following ? "停留原地" : "跟随同行"}</button>
                    {canSetTable && <button disabled={Boolean(c.busy)} onClick={async () => {
                      if (await c.meal(person.id)) { playWorldSfx("quest"); c.setNotice(`你和${person.name}在木桌旁一起吃了饭。`); }
                    }}>一起吃饭</button>}
                    <button disabled={Boolean(c.busy)} onClick={async () => {
                      const ok = await c.actorAction(person.id, { type: "leave" });
                      if (ok) c.setNotice(`${person.name}向你道别后离开了这里。`);
                    }}>道别</button>
                  </> : <>
                    <button disabled={Boolean(c.busy)} onClick={async () => {
                      const ok = await c.actorAction(person.id, { type: "come_here" });
                      if (ok) { playWorldSfx("pick"); c.setNotice(`${person.name}来到了你身边。`); setDrawer(null); }
                    }}>呼唤过来</button>
                    <button onClick={() => { c.setTalkWith(person); setRemoteTalk(true); setChatOpen(true); setDrawer(null); }}>传讯邀约</button>
                  </>}
                </div>
              </li>;
            })}</ul>
          )}

          {(world.metAllies?.length ?? 0) > 0 && (
            <div style={{ marginTop: 14 }}>
              <p className={styles.hint}>外域结识的良人（仅保留在像素世界，可一起进生肖局发动援手）：</p>
              <ul className={styles.people}>
                {WORLD_ALLIES.filter(a => (world.metAllies ?? []).includes(a.id)).map(ally => {
                  const active = world.activeAllyId === ally.id;
                  const meta = COMPANION_TRAITS[ally.trait];
                  return (
                    <li key={ally.id} className={styles.personCard}>
                      <div className={styles.personCardHead}>
                        <strong>{ally.name} · {ally.title}</strong>
                        <small>{active ? "当前随行中" : "已结识"}</small>
                      </div>
                      <div className={styles.traitRow}>
                        <span className={styles.traitBadge} style={{ borderColor: meta.color, color: meta.color }}>
                          特质 · {meta.shortLabel}
                        </span>
                      </div>
                      <p className={styles.traitPerk}>{ally.trialHint}</p>
                      <div className={styles.personRow}>
                        <button
                          type="button"
                          disabled={Boolean(c.busy)}
                          onClick={async () => {
                            const ok = await c.selectAlly(active ? null : ally.id);
                            if (ok) {
                              c.setNotice(active ? `${ally.name}先留在原地休整。` : `${ally.name}现在正与你并肩同行！`);
                            }
                          }}
                        >
                          {active ? "暂且告别" : "一起同行闯关"}
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </section>}

        {drawer === "residents" && hasResidentsMenu && <section aria-label="旧城烟火居民">
          <p className={styles.hint}>以「生生不息」在已点亮的旧城环唤出街坊居民，让广场、西阶与候车亭重新升起烟火气。</p>
          <ul className={styles.people}>
            {RESIDENT_NPCS.map(res => {
              const summoned = summonedResidents.includes(res.id);
              return (
                <li key={res.id} className={styles.personCard}>
                  <div className={styles.personCardHead}>
                    <strong>{res.name} · {res.role}</strong>
                    <small>{summoned ? "已驻留旧城环" : "尚未唤出"}</small>
                  </div>
                  <p className={styles.traitPerk}>{res.summary}</p>
                  <div className={styles.personRow}>
                    {summoned ? (
                      templateForUi?.id === "oldcity" ? (
                        <button
                          type="button"
                          onClick={() => {
                            c.walkTo({ x: res.x, y: res.y });
                            setDrawer(null);
                            c.setNotice(`正在前往「${res.name}」所在处…`);
                          }}
                        >
                          走过去聊聊
                        </button>
                      ) : (
                        <span className={styles.hint}>回到旧城环即可与 TA 闲聊</span>
                      )
                    ) : (
                      <button
                        type="button"
                        disabled={Boolean(c.busy)}
                        onClick={async () => {
                          const ok = await c.summonResident(res.id);
                          if (ok) {
                            playWorldSfx("quest");
                            c.setNotice(`生生不息：已唤出「${res.name}（${res.role}）」！`);
                          }
                        }}
                      >
                        生生不息 · 唤出
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>}

        {drawer === "home" && hasHome && <section aria-label="家园">
          {homeRooms.length > 0 && <div className={styles.row}>{homeRooms.map(item =>
            <button key={item.id} disabled={Boolean(c.busy) || item.id === world.roomId} onClick={() => { setDrawer(null); void c.visitRoom(item.id); }}>{item.name}</button>
          )}</div>}
          {templateForUi?.id === "cabin" ? <form className={styles.composer} onSubmit={async event => {
            event.preventDefault();
            if (await c.createRoom(roomName)) { setRoomName(""); setDrawer(null); }
          }}>
            <label htmlFor="world-room-name">新房间的名字</label>
            <input id="world-room-name" maxLength={32} value={roomName} onChange={event => setRoomName(event.target.value)} />
            <button disabled={Boolean(c.busy) || !roomName.trim()}>开辟房间</button>
          </form> : <div className={styles.composer}>
            <button type="button" disabled={Boolean(c.busy) || !world.abilities.includes("craft") || !world.recipes.includes("table") || !world.inventory.timber} onClick={() => void c.craftTable()}>用巧物制作木桌</button>
            {!canSetTable && <p className={styles.hint}>在旧车站回收木料和图样。做好木桌并放下，就可以请人来吃饭。</p>}
          </div>}
        </section>}

        {drawer === "encounter" && hasEncounterMenu && <section aria-label="遭遇">
          {encounter && patrol ? <>
            <p className={styles.hint}>第 {encounter.turn} / {patrol.limit} 步，{encounter.carrying ? "带灯返回蓝框。" : "到金框处取灯。"}</p>
            <p className={styles.hint}>红块为巡逻机关，红框为下一步（{patrol.next.x}, {patrol.next.y}）。</p>
            <ul className={styles.log}>{encounter.log.slice(-5).map((line, index) => <li key={index}>{line}</li>)}</ul>
            <button className={styles.fullBtn} disabled={Boolean(c.busy)} onClick={() => void c.leaveFight()}>撤回起始小屋</button>
          </> : world.encounter?.status === "won" ? <p className={styles.hint}>你已经从旧车站带回了那盏灯。</p>
            : <>
              {world.encounter?.status === "lost" && <p role="status" className={styles.hint}>{world.encounter.log.at(-1)}</p>}
              {templateForUi?.id === "station" && <button className={styles.fullBtn} disabled={Boolean(c.busy)} onClick={() => { setDrawer(null); void c.startFight(); }}>摸黑进去，把那盏灯带出来</button>}
            </>}
        </section>}

        {drawer === "log" && <section aria-label="最近发生">
          <ul className={styles.log}>{recentEvents.map(event => <li key={event.id}>{event.text}</li>)}</ul>
          <button className={styles.fullBtn} disabled={Boolean(c.busy)} onClick={() => {
            setReviewEventIds(reviewEvents.map(event => event.id));
            setDrawer(null);
            c.setReviewOpen(true);
          }}>回顾并选择记住</button>
        </section>}
      </div>
    </aside>}

    <div className={styles.bottomHud}>
    {/* BOTTOM-LEFT HUD: Compact D-Pad */}
    <div className={styles.hudBottomLeft}>
      <div className={styles.pad} aria-label="移动">
        {DIRECTION_BUTTONS.map(([dir, label, glyph]) =>
          <button key={dir} className={styles[dir]} aria-label={label} onClick={() => moveOnce(dir)}>{glyph}</button>
        )}
      </div>
    </div>

    {/* BOTTOM-CENTER HUD: Hover Pill, Nearby Anchor Prompt, Selected Object, Hotbar, and Quick Door Pills */}
    <div className={styles.hudBottomCenter}>
      {hoverLabel && <div className={styles.hoverPill} aria-hidden="true">{hoverLabel}</div>}
      {templateForUi && (() => {
        const nearby = anchorAt(templateForUi.id, world.x, world.y)
          ?? anchorAt(templateForUi.id, world.x + 1, world.y)
          ?? anchorAt(templateForUi.id, world.x - 1, world.y)
          ?? anchorAt(templateForUi.id, world.x, world.y + 1)
          ?? anchorAt(templateForUi.id, world.x, world.y - 1);
        if (!nearby || world.anchors.includes(nearby.id)) return null;
        return (
          <div className={styles.selectedBar}>
            <Waypoints size={16} />
            <div className={styles.selectedInfo}>
              <strong>{nearby.name}</strong>
              <small>未点亮</small>
            </div>
            <div className={styles.selectedActions}>
              <button disabled={Boolean(c.busy)} onClick={async () => {
                const ok = await c.lightAnchor(nearby.id);
                if (ok) {
                  playWorldSfx("anchor");
                  c.setNotice(`已点亮「${nearby.name}」！打开大地图 (M) 即可随时跃迁至此。`);
                }
              }}>点亮锚点</button>
            </div>
          </div>
        );
      })()}
      {selected && <section aria-label="选中的物件" className={styles.selectedBar}>
        <PixelIcon itemId={selected.itemId} size={22} />
        <div className={styles.selectedInfo}>
          <strong>{itemLabel(selected.itemId)}</strong>
          <small>({selected.x}, {selected.y})</small>
        </div>
        <div className={styles.selectedActions}>
          {canPickObject(world, selected) ? (
            <button disabled={Boolean(c.busy)} onClick={async () => { const ok = await c.pick(selected.id); if (ok) playWorldSfx("pick"); }}>收进背包</button>
          ) : (
            <span className={styles.hint} style={{ paddingInline: 6 }}>固定场景陈设</span>
          )}
          {selected.itemId === "broken_lamp" && <button disabled={Boolean(c.busy)} onClick={() => void c.learn()}>看懂结构</button>}
          {selected.itemId === "broken_lamp" && <button disabled={Boolean(c.busy)} onClick={() => void c.repair(selected.id)}>修好它</button>}
          {selected.itemId === "crate" && templateForUi?.id === "station" && <button disabled={Boolean(c.busy)} onClick={() => void c.salvage(selected.id)}>回收旧木料</button>}
          <button className={styles.iconChip} aria-label="取消选中" onClick={() => c.setSelectedObjectId(null)}><X size={14} /></button>
        </div>
      </section>}

      <div className={styles.bottomBarRow}>
        {displayHotbar.length > 0 && (
          <div className={styles.hotbar} aria-label="快捷道具栏">
            {displayHotbar.map(id => {
              const count = world.inventory[id] ?? 0;
              const armed = placing === id;
              return (
                <button
                  key={id}
                  type="button"
                  className={styles.hotbarSlot}
                  data-armed={armed}
                  title={`${itemLabel(id)} ×${count}（点击放置）`}
                  onClick={() => setPlacing(curr => curr === id ? null : id)}
                >
                  <PixelIcon itemId={id} size={24} />
                  <span>{count}</span>
                </button>
              );
            })}
          </div>
        )}

        {templateForUi && <ul className={styles.doors} aria-label="这里的门">{templateForUi.doors.map(door => {
          const lockedHint = doorLocked(world!, door);
          const dirTag = doorDirectionTag(templateForUi.grid, door);
          return <li key={`${door.x}-${door.y}`}><button onClick={event => {
            event.currentTarget.blur();
            if (lockedHint) { c.setNotice(lockedHint); return; }
            c.walkTo({ x: door.x, y: door.y }, { x: door.x, y: door.y });
          }} data-door-to={door.to} data-locked={lockedHint !== null} data-arch={door.art === "arch" || door.art === "stairs"}>
            {dirTag && <span className={styles.doorDir}>{dirTag}</span>}
            {areaOf(door.to)?.name ?? "远处"}{lockedHint ? "（上锁）" : ""}
          </button></li>;
        })}</ul>}
      </div>
    </div>

    {/* BOTTOM-RIGHT HUD: Genshin-style Resonance Skill Hotbar */}
    <section className={styles.hudBottomRight} aria-label="回响">
      {ability && <p className={styles.skillHint} role="status">{
        ability === "shift" && c.selectedObjectId
          ? `【挪移】已选中${itemLabel(world.objects.find(o => o.id === c.selectedObjectId)?.itemId ?? "")}，再点目标格即可隔空挪动（可铺到水沟或断路上）。`
          : `【${WORLD_ABILITIES[ability].name}】${WORLD_ABILITIES[ability].description}`
      }</p>}
      <div className={styles.skillBar}>
        {ABILITY_KEYS.map((id, idx) => {
          const Icon = ABILITY_ICONS[id];
          const awake = world.abilities.includes(id);
          const lockedHint = awake ? null : abilityUnlockHint(world, id);
          const readyToAwaken = !awake && !lockedHint;
          const recommended = storyBeat?.recommendedAbility === id;
          return <button key={id} className={styles.skillBtn} data-awake={awake} data-ready={readyToAwaken} data-recommended={recommended} data-active={ability === id}
            onClick={() => toggleAbility(id)}
            title={awake ? `${WORLD_ABILITIES[id].name} [${idx + 1}]：${WORLD_ABILITIES[id].description}` : lockedHint ? `${WORLD_ABILITIES[id].name}（未解锁）：${lockedHint}` : `${WORLD_ABILITIES[id].name}（已达成觉醒契机，点击觉醒）`}>
            <em className={styles.hotkey}>{idx + 1}</em>
            <Icon size={17} aria-hidden="true" />
            <span>{WORLD_ABILITIES[id].name}</span>
            {!awake && <small>{readyToAwaken ? "可觉醒" : "未解锁"}</small>}
          </button>;
        })}
      </div>
    </section>

    </div>

    {/* Semantic 5-scene list for screen readers / E2E when quest modal is closed and main guide is active */}
    {guide && modal !== "quest" && <section className={styles.srOnly} aria-label="终焉之地的路">
      <ol>{ROOM_ORDER.map(id => <li key={id}>{areaOf(id)?.name ?? id}</li>)}</ol>
    </section>}

    {/* FULLSCREEN MODALS: Bag (B), Quest Log (J), World Map (M) */}
    {modal === "bag" && templateForUi && (
      <WorldBagModal
        world={world}
        templateId={templateForUi.id}
        placing={placing}
        hotbar={hotbar}
        busy={Boolean(c.busy)}
        onClose={() => setModal(null)}
        onArmPlace={id => setPlacing(curr => curr === id ? null : id)}
        onToggleHotbar={toggleHotbarItem}
        onSalvage={() => void c.salvage()}
        onCraftTable={() => void c.craftTable()}
        onRepairLamp={() => void c.repair(world.objects.find(o => o.itemId === "broken_lamp" && o.roomId === world.roomId)?.id ?? "")}
        onOriginMaterial={async itemId => {
          const ok = await c.originMaterial(itemId);
          if (ok) playWorldSfx("pick");
        }}
        onCraftItem={async itemId => {
          const ok = await c.craftItem(itemId);
          if (ok) playWorldSfx("quest");
        }}
      />
    )}

    {modal === "quest" && (
      <WorldQuestModal
        quests={quests}
        trackedId={questMinimized ? null : trackedQuest?.id ?? null}
        visitedIds={places.map(p => p.id)}
        currentTemplateId={templateForUi?.id ?? null}
        onTrack={id => {
          if (id) {
            setTrackedQuestId(id);
            setQuestMinimized(false);
          } else {
            setQuestMinimized(true);
          }
        }}
        onClose={() => setModal(null)}
      />
    )}

    {modal === "map" && templateForUi && (
      <WorldMapModal
        world={world}
        currentTemplateId={templateForUi.id}
        rustyardFog={rustyardFog}
        rainportFog={rainportFog}
        mistportFog={mistportFog}
        exploration={exploration}
        storyWaypoint={storyTrackingEnabled ? activeStoryTarget : null}
        onClaimMilestone={(areaId: "oldcity" | "rustyard" | "rainport" | "mistport" | "ashpit" | "deadwood", tier: MilestoneTier) => {
          const key = `${areaId}:${tier}`;
          if (exploration.claimedMilestones.includes(key)) return;
          const m = EXPLORATION_MILESTONES[tier];
          updateExploration({ ...exploration, claimedMilestones: [...exploration.claimedMilestones, key] });
          updateHomestead({
            ...homestead,
            arcadeTokens: homestead.arcadeTokens + m.tokens,
            seeds: { ...homestead.seeds, [m.seed]: (homestead.seeds[m.seed] ?? 0) + 1 }
          });
          updateProgression(
            { ...progression, trainingPoints: progression.trainingPoints + m.trainingPoints },
            `🎁 领取区域「${m.label}」里程碑奖励：代币 +${m.tokens}、修行点 +${m.trainingPoints}！`
          );
        }}
        busy={c.busy === "leap"}
        leapMode={leapMode}
        onLeap={async (anchorId, anchorName) => {
          playWorldSfx("anchor");
          setRoomBanner({ key: `leap-${anchorId}-${Date.now()}`, name: anchorName });
          setTimeout(() => setRoomBanner(null), 1150);
          c.setNotice(`已跃迁至「${anchorName}」。`);
          await c.leap(anchorId);
        }}
        onClose={() => { setLeapMode(false); setModal(null); }}
      />
    )}

    {/* Echo Tactical & Synced Co-op Combat Modal */}
    {modal === "combat" && (
      <WorldCombatModal
        world={world}
        factions={factions}
        progression={progression}
        onChangeProgression={updateProgression}
        abilities={world.abilities}
        partner={(() => {
          const follower = world.actors.find(a => a.roomId === world.roomId && a.mode === "follow") ?? world.actors.find(a => a.roomId === world.roomId);
          const comp = follower ? c.companions.find(p => p.id === follower.companionId) : null;
          const activeAlly = world.activeAllyId ? WORLD_ALLIES.find(a => a.id === world.activeAllyId) : null;
          return comp
            ? { name: comp.name, trait: deriveCompanionTraits(comp, world.companionTraits?.[comp.id]).primary }
            : activeAlly
              ? { name: activeAlly.name, trait: activeAlly.trait }
              : null;
        })()}
        consumables={homestead.drinks}
        catBlessing={homestead.catBlessing}
        factionId={factions.activeFaction}
        factionRank={factions.activeFaction ? factionRank(factions.standing[factions.activeFaction] ?? 0) : 1}
        initialEnemyId={combatEnemyId}
        storyBattle={combatIsStory}
        coopRoom={coopRoom}
        coopPeerId={coopPeerId}
        onStartCoopBattle={async () => {
          if (!coopRoom) return;
          await coopApi({ action: "battle_start", code: coopRoom.code, peerId: coopPeerId });
        }}
        onSubmitCoopMove={async move => {
          if (!coopRoom) return;
          await coopApi({ action: "battle_act", code: coopRoom.code, peerId: coopPeerId, ...move });
        }}
        onCloseCoopBattle={async () => {
          if (!coopRoom) return;
          await coopApi({ action: "battle_close", code: coopRoom.code, peerId: coopPeerId });
        }}
        onUseConsumable={(cid: CombatConsumableId) => {
          const next: HomesteadState = {
            ...homestead,
            drinks: { ...homestead.drinks, [cid]: Math.max(0, (homestead.drinks[cid] ?? 0) - 1) }
          };
          updateHomestead(next);
        }}
        onBattleFinished={result => {
          const progRes = applyBattleProgressionRewards(progression, result);
          updateProgression(progRes.next);
          if (result.won) {
            const def = enemyById(result.encounterId);
            if (!def) return;
            const next: HomesteadState = {
              ...homestead,
              catBlessing: false,
              arcadeTokens: homestead.arcadeTokens + def.rewardTokens,
              seeds: { ...homestead.seeds, [def.rewardSeed]: (homestead.seeds[def.rewardSeed] ?? 0) + 1 }
            };
            const defeated = factions.defeatedEnemies ?? [];
            updateFactions({
              ...factions,
              battlesWon: factions.battlesWon + 1,
              defeatedEnemies: defeated.includes(result.encounterId) ? defeated : [...defeated, result.encounterId]
            });
            updateHomestead(next, `战胜「${def.name}」！${progRes.summary} · ${def.rewardSummary}`);
          } else {
            c.setNotice(`战斗虽败但有所感悟：${progRes.summary}（可前往「成长与回响修行」冥想恢复信念或强化角色）`);
          }
        }}
        onClose={() => setModal(null)}
      />
    )}

    {/* Homestead Farming & Pet Ranching Modal */}
    {modal === "homestead" && (
      <WorldHomesteadModal
        homestead={homestead}
        hasVerdant={world.abilities.includes("verdant")}
        onChange={updateHomestead}
        onClose={() => setModal(null)}
      />
    )}

    {/* Leisure Hangouts: Ember Cafe & Pixel Arcade Modal */}
    {modal === "leisure" && (() => {
      const guests = [
        ...c.companions.map(p => ({ id: p.id, name: p.name, title: "同行伙伴" })),
        ...WORLD_ALLIES.filter(a => (world.metAllies ?? []).includes(a.id)).map(a => ({ id: a.id, name: a.name, title: a.title })),
        { id: "guide:yinian", name: "余念安", title: "引路人" }
      ];
      return (
        <WorldLeisureModal
          homestead={homestead}
          guests={guests}
          onChange={updateHomestead}
          onBubble={(name, text) => c.setBubble({ companionId: "leisure", name, text, emote: "heart", at: Date.now() })}
          onClose={() => setModal(null)}
        />
      );
    })()}

    {/* End-Land Factions Modal (极道 / 天堂口 / 猫队) */}
    {modal === "factions" && (
      <WorldFactionsModal
        world={world}
        homestead={homestead}
        factions={factions}
        initialFaction={focusedFaction}
        initialMemberId={focusedMemberId}
        trackedActId={trackedFactionActId}
        onTrackAct={id => {
          setTrackedFactionActId(id);
          if (id) {
            const act = FACTION_QUEST_ACTS.find(a => a.id === id);
            if (act) c.setNotice(`已追踪组织任务路标：【${act.title}】→ ${act.waypoint.label}`);
          }
        }}
        onUpdate={(nextF, nextH, noticeText) => {
          updateFactions(nextF);
          updateHomestead(nextH, noticeText);
        }}
        onStartSpar={(enemyId, isStory) => {
          setCombatEnemyId(enemyId);
          setCombatIsStory(Boolean(isStory));
          openModal("combat");
        }}
        onClose={() => setModal(null)}
      />
    )}

    {/* Zero-Extra-Server Co-op Multiplayer Modal */}
    {modal === "coop" && (
        <WorldCoopModal
        peerId={coopPeerId}
        nickname={coopName}
        onChangeNickname={updateCoopName}
        room={coopRoom}
        transportMode={nativeCoop ? "local" : coopTransportMode}
        supabaseAvailable={!nativeCoop && Boolean(supabaseEnv)}
        remoteConnection={remoteCoopConnection}
        coopRequest={nativeCoop ? remoteCoopRequest : undefined}
        onChangeTransportMode={mode => {
          if (mode === "supabase" && !supabaseEnv) return;
          setCoopTransportMode(mode);
          c.setNotice(mode === "supabase" ? "已切换为 Supabase Realtime 跨网事件驱动模式（静止 0 发包）。" : "已切换为本机 / 局域网 / Cloudflare Tunnel 直连模式。");
        }}
        abilities={world.abilities}
        myVisitCard={{
          name: coopName.trim() || "终焉旅人",
          areaName: roomForUi?.name ?? "旧城环",
          renewalPct: Math.round(worldRenewalScore(world) * 100),
          dao: world.dao ?? 0,
          petsCount: Object.values(homestead.pets).filter(p => p.adopted).length,
          faction: factions.activeFaction ? FACTIONS[factions.activeFaction].name : "自由行者",
          greeting: `欢迎来我的${roomForUi?.name ?? "旧城环"}做客，一起建设新世界！`
        }}
        onCreateRoom={async () => {
          const snap = await coopApi({
            action: "create",
            peerId: coopPeerId,
            name: coopName.trim() || "终焉旅人",
            templateId: templateForUi?.id ?? "oldcity",
            x: player.x,
            y: player.y
          });
          if (snap) c.setNotice(`已创建联机房间 ${snap.code}！在另一标签页或同局域网设备上输入此房间码即可汇合。`);
        }}
        onJoinRoom={async code => {
          const snap = await coopApi({
            action: "join",
            code,
            peerId: coopPeerId,
            name: coopName.trim() || "终焉旅人",
            templateId: templateForUi?.id ?? "oldcity",
            x: player.x,
            y: player.y
          });
          if (snap) c.setNotice(`已加入联机房间 ${snap.code}（当前 ${snap.peers.length} 人在线）！`);
        }}
        onLeaveRoom={async () => {
          if (!coopRoom) return;
          try {
            await coopApi({ action: "leave", code: coopRoom.code, peerId: coopPeerId });
          } catch {}
          applyCoopSnapshot(null);
          c.setNotice("已退出联机房间。");
        }}
        onSendChat={async (text, emote) => {
          if (!coopRoom) return;
          await coopApi({ action: "chat", code: coopRoom.code, peerId: coopPeerId, name: coopName.trim() || "终焉旅人", text, emote });
        }}
        onSendBlessing={async () => {
          if (!coopRoom) return;
          await coopApi({ action: "bless", code: coopRoom.code, peerId: coopPeerId, name: coopName.trim() || "终焉旅人" });
        }}
        onAttackBoss={async (skillName, damage) => {
          if (!coopRoom) return;
          await coopApi({ action: "boss_attack", code: coopRoom.code, peerId: coopPeerId, name: coopName.trim() || "终焉旅人", skillName, damage });
        }}
        onOpenCoopBattle={() => {
          void (async () => {
            if (coopRoom && !coopRoom.coopBattle) {
              try { await coopApi({ action: "battle_start", code: coopRoom.code, peerId: coopPeerId }); } catch {}
            }
            setCombatEnemyId(null);
            setCombatIsStory(false);
            openModal("combat");
          })();
        }}
        weaponRewardClaimed={nativeCoop ? remoteWeaponRewardClaimed : world.clearedGames?.includes("ashpit:di_rooster") ?? false}
        onWeaponReward={() => nativeCoop ? setRemoteWeaponRewardClaimed(true) : void c.reload()}
        onClaimVisitGift={friendCard => {
          updateHomestead(
            {
              ...homestead,
              arcadeTokens: homestead.arcadeTokens + 15,
              drinks: { ...homestead.drinks, latte_focus: (homestead.drinks.latte_focus ?? 0) + 1 }
            },
            `🎁 拜访「${friendCard.name}」的${friendCard.areaName}，收到见面礼：代币 +15、拿铁 +1！`
          );
        }}
        onClose={() => setModal(null)}
      />
    )}

    {/* Genshin-style Chapter Story Dialogue Overlay */}
    {storyBeat && !world.zodiacGame && modal !== "coop" && (
      <WorldStoryOverlay
        beat={storyBeat}
        showDialogue={activeStoryBeatId === storyBeat.id}
        showBanner={storyBannerBeatId === storyBeat.id}
        onCloseDialogue={dismissStoryOverlay}
      />
    )}

    {/* Twelve Zodiac Trial Modal */}
    {world.zodiacGame && (
      <WorldZodiacModal
        session={world.zodiacGame}
        abilities={world.abilities}
        busy={Boolean(c.busy)}
        onChoice={choiceId => void c.zodiacChoice(choiceId)}
        onEcho={echoId => void c.zodiacEcho(echoId)}
        onAssist={() => void c.zodiacAssist()}
        onRetry={() => {
          const gid = world.zodiacGame?.gameId;
          const cid = world.zodiacGame?.companionId;
          if (gid) void c.zodiacStart(gid, cid);
        }}
        onLeave={() => void c.zodiacLeave()}
      />
    )}

    {/* Companion Floating Dialogue Panel (compact so you watch them walk on the map!) */}
    {(chatOpen || c.talkWith) && <div className={styles.chatFloat} role="dialog" aria-modal="false" aria-label="和人物说话">
      <header className={styles.chatFloatHead}>
        <div>
          <h2>{c.talkWith?.name ?? personAtPlayer?.name ?? "这里的人"}</h2>
          <small>{remoteTalk ? "远距离传讯邀约 · 对方同意后会来到这里" : "直接说话即可让对方走近、跟随、查看物件或共餐"}</small>
        </div>
        <button className={styles.iconChip} aria-label="关闭" onClick={() => { setChatOpen(false); setRemoteTalk(false); c.setTalkWith(null); }}><X size={15} /></button>
      </header>
      {c.talks.length > 0 && <ul className={styles.chatHistory}>{c.talks.slice(-4).map((talk, index) => (
        <li key={index}><strong>{talk.name}</strong><span>{talk.content}</span></li>
      ))}</ul>}
      <div className={styles.quickPrompts} aria-label="快捷指令">
        {[
          remoteTalk ? "你能过来我这边吗？" : "走近一点，到我身边来",
          "跟我一起走吧",
          "先在这里等我一下",
          templateForUi?.id === "oldcity" ? "去看看中央巨钟吧" : "去看看旁边的灯吧"
        ].map(prompt => (
          <button key={prompt} type="button" disabled={Boolean(c.busy)} onClick={() => void sendTalk(prompt)}>{prompt}</button>
        ))}
      </div>
      {c.failedTalk && c.failedTalk.person.id === c.talkWith?.id && (
        <div className={styles.row}>
          <span className={styles.hint}>等待回应：{c.failedTalk.content}</span>
          <button disabled={Boolean(c.busy)} onClick={() => {
            const turn = c.failedTalk;
            if (turn) void c.talk(turn.person, turn.content, { actionId: turn.actionId, remote: turn.remote });
          }}>重试</button>
        </div>
      )}
      <form className={styles.chatInputRow} onSubmit={e => { e.preventDefault(); void sendTalk(); }}>
        <input
          aria-label="想说的话或想做的事"
          placeholder="例如：你能过来我这边吗 / 跟我一起走 / 去看看长椅…"
          value={message}
          maxLength={500}
          onChange={event => setMessage(event.target.value)}
        />
        <button disabled={Boolean(c.busy) || !message.trim()}>{c.busy === "talk" ? "回应中…" : "发送"}</button>
      </form>
    </div>}

    {/* Memory Review Dialog */}
    {c.reviewOpen && <div className={styles.dialog} role="dialog" aria-modal="true" aria-label="回顾这段经历">
      <header><h2>只记下真的发生过的事</h2><button aria-label="关闭" onClick={() => c.setReviewOpen(false)}><X size={18} /></button></header>
      {reviewEvents.length ? <ul className={styles.log}>{reviewEvents.map(event => <li key={event.id}><label>
        <input type="checkbox" checked={reviewEventIds.includes(event.id)} onChange={e => {
          const checked = e.target.checked;
          setReviewEventIds(ids => checked ? [...ids, event.id] : ids.filter(id => id !== event.id));
        }} /> {event.text}
      </label></li>)}</ul> : <p className={styles.hint}>这里没有可加入共同记忆的新经历。</p>}
      <div className={styles.row}>
        <button onClick={() => c.setReviewOpen(false)}>只留在这里</button>
        <button disabled={Boolean(c.busy) || !reviewEventIds.length} onClick={() => void c.remember(reviewEventIds)}>记住这段共同经历</button>
      </div>
    </div>}
  </main>;
}

/** Compass badge for a door button so players always know which wall leads where. */
function doorDirectionTag(grid: string[], door: { x: number; y: number }): string {
  const h = grid.length;
  const w = grid[0]?.length ?? 0;
  if (door.y === 0) return "北";
  if (door.y === h - 1) return "南";
  if (door.x === 0) return "西";
  if (door.x === w - 1) return "东";
  if (door.x <= 5) return "西";
  if (door.x >= w - 6) return "东";
  if (door.y <= 5) return "北";
  if (door.y >= h - 6) return "南";
  return "";
}
