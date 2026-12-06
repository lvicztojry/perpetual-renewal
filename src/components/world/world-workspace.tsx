"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Backpack,
  BookOpen,
  Compass,
  Ear,
  Flame,
  Hammer,
  Hand,
  Home,
  Map as MapIcon,
  Maximize2,
  Minimize2,
  Moon,
  Move,
  Sparkles,
  Sprout,
  Sun,
  Sunset,
  Swords,
  Users,
  Volume2,
  VolumeX,
  Waypoints,
  X
} from "lucide-react";
import { ROOM_ORDER, PLAZA_LAMP_STAND, doorAt, isWalkable, tileAt } from "@/lib/world/maps";
import { areaOf } from "@/lib/world/atlas";
import { abilityUnlockHint, currentGuideStep, doorLocked, encounterGuide, hasMealTable, placeTargetFor, visitedRooms, worldRenewalScore, type Direction } from "@/lib/world/rules";
import { itemLabel, WORLD_ABILITIES, type WorldAbilityId } from "@/lib/world/types";
import { itemMeta } from "@/lib/world/items";
import { deriveQuests, selectTrackedQuest } from "@/lib/world/quests";
import { drawWorld, TILE, tileFromPointer } from "./renderer";
import { effectiveView } from "./renderer-view";
import { landmarkAt } from "./landmarks";
import { anchorAt } from "@/lib/world/anchors";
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
import { WorldZodiacModal } from "./world-zodiac-modal";
import { readFog, revealFogCircle, saveFog } from "./world-fog";
import { playWorldSfx, setWorldSfxMuted } from "./world-sfx";
import type { TimeMood } from "./sky";
import styles from "./world.module.css";

const DIRECTION_BUTTONS = [
  ["up", "上", "↑"],
  ["left", "左", "←"],
  ["down", "下", "↓"],
  ["right", "右", "→"]
] as const;

const ABILITY_ICONS = { origin: Sparkles, shift: Move, craft: Hammer, leap: Waypoints, verdant: Sprout, keen_ear: Ear, snatch: Hand } as const;
const ABILITY_KEYS: WorldAbilityId[] = ["origin", "shift", "craft", "leap", "verdant", "keen_ear", "snatch"];
const MOOD_CYCLE: { id: TimeMood; label: string }[] = [
  { id: "dusk", label: "暮金" },
  { id: "night", label: "夜灯" },
  { id: "dawn", label: "晨雾" }
];

type DrawerTab = "people" | "residents" | "home" | "log" | "encounter" | null;
type ModalTab = "quest" | "bag" | "map" | null;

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
  const [leapMode, setLeapMode] = useState(false);
  const [questMinimized, setQuestMinimized] = useState(false);
  const [trackedQuestId, setTrackedQuestId] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [timeMood, setTimeMood] = useState<TimeMood>("dusk");
  const timeMoodRef = useRef<TimeMood>("dusk");
  const [sfxMuted, setSfxMuted] = useState(false);
  const [hotbar, setHotbar] = useState<string[]>(() => readStoredList(`world-hotbar:${userId}`));
  const [inspectedLandmarks, setInspectedLandmarks] = useState<string[]>(() => readStoredList(`world-relics:${userId}`));
  const [rustyardFog, setRustyardFog] = useState<Set<string>>(() => readFog(userId, "rustyard"));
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
  useEffect(() => { setWorldSfxMuted(sfxMuted); }, [sfxMuted]);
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
        return next.size === prev.size ? prev : next;
      });
    });
  }, [currentTemplateIdForFog, litAnchorsKey, playerX, playerY]);

  useEffect(() => {
    if (rustyardFog.size > 0) saveFog(userId, "rustyard", rustyardFog);
  }, [rustyardFog, userId]);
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
          actorBubble: activeBubble ? { companionId: activeBubble.companionId, emote: activeBubble.emote, active: true } : null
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
        return;
      }
      if (event.key === "m" || event.key === "M") { event.preventDefault(); setLeapMode(false); setModal(m => m === "map" ? null : "map"); return; }
      if (event.key === "b" || event.key === "B") { event.preventDefault(); setModal(m => m === "bag" ? null : "bag"); return; }
      if (event.key === "j" || event.key === "J") { event.preventDefault(); setModal(m => m === "quest" ? null : "quest"); return; }
      if (["1", "2", "3", "4", "5", "6", "7"].includes(event.key)) {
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
    setModal(null);
    setDrawer(current => current === tab ? null : tab);
  }

  function openModal(tab: Exclude<ModalTab, null>) {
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
        const ok = await c.pick(object.id);
        if (ok) {
          playWorldSfx("pick");
          c.setNotice(`【探囊】隔空收进了「${itemLabel(object.itemId)}」！`);
        }
        return;
      }
      c.setNotice("探囊：点地图上任意物件即可隔空收入背包；在生肖关卡中可直接隔空取物。");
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
            fog={templateForUi.id === "rustyard" ? rustyardFog : undefined}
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
              {(world.dao ?? 0) > 0 || templateForUi?.id === "rustyard" ? ` · 道 ${world.dao ?? 0}` : ""}
            </small>
          </div>
        </div>
      </div>

      {/* Compact left-side tracked quest (Main / Side / Explore) */}
      {trackedQuest && trackedQuest.currentStep && !questMinimized && (
        <section className={styles.questTracker} data-category={trackedQuest.category} aria-label="下一步" data-guide-id={trackedQuest.currentStep.id}>
          <div className={styles.questTrackerHead}>
            <span className={styles.questDot} data-category={trackedQuest.category} aria-hidden="true" />
            <strong>{trackedQuest.currentStep.title}</strong>
            <small>{trackedQuest.progress}/{trackedQuest.total}</small>
            <button type="button" className={styles.miniBtn} onClick={() => openModal("quest")} title="打开任务日志 (J)">日志</button>
            <button type="button" className={styles.miniBtn} onClick={() => setQuestMinimized(true)} title="取消追踪" aria-label="取消追踪"><X size={12} /></button>
          </div>
          <p>{trackedQuest.currentStep.hint}</p>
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

    {/* TOP-RIGHT HUD: Genshin-style Icon Menu Bar */}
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
      <button type="button" className={styles.menuBtn} data-active={modal === "bag"} onClick={() => openModal("bag")} title="行囊背包 (B)">
        <Backpack size={15} />
        <span>背包</span>
        {bagTotal > 0 && <em className={styles.badge}>{bagTotal}</em>}
      </button>
      <button type="button" className={styles.menuBtn} data-active={drawer === "people"} onClick={() => toggleDrawer("people")} title="同行与特质协作">
        <Users size={15} />
        <span>同行</span>
        {presentPeople.length > 0 && <em className={styles.badge}>{presentPeople.length}</em>}
      </button>
      {hasResidentsMenu && <button type="button" className={styles.menuBtn} data-active={drawer === "residents"} onClick={() => toggleDrawer("residents")} title="生生不息 · 唤起旧城烟火居民">
        <Flame size={15} />
        <span>烟火</span>
        <em className={styles.badge}>{summonedResidents.length}/{RESIDENT_NPCS.length}</em>
      </button>}
      {hasHome && <button type="button" className={styles.menuBtn} data-active={drawer === "home"} onClick={() => toggleDrawer("home")} title="家园房间">
        <Home size={15} />
        <span>家园</span>
      </button>}
      {hasEncounterMenu && <button type="button" className={styles.menuBtn} data-active={drawer === "encounter"} onClick={() => toggleDrawer("encounter")} title="旧车站遭遇">
        <Swords size={15} />
        <span>遭遇</span>
      </button>}
      <button type="button" className={styles.menuBtn} data-active={drawer === "log"} onClick={() => toggleDrawer("log")} title="最近发生与记忆">
        <BookOpen size={15} />
        <span>记录</span>
      </button>
    </div>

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
          <button disabled={Boolean(c.busy)} onClick={async () => { const ok = await c.pick(selected.id); if (ok) playWorldSfx("pick"); }}>收进背包</button>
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
        ability === "origin"
          ? "点地图上的空地、浅水或断路，造出一块石头。"
          : ability === "shift"
            ? (c.selectedObjectId
              ? `已选中${itemLabel(world.objects.find(o => o.id === c.selectedObjectId)?.itemId ?? "")}，再点它要去的地方（可铺到水沟或断路上）。`
              : "先点地图上的一个物件，再点它要去的地方。")
            : ability === "craft"
              ? "按 B 打开背包切到「原物·巧物工坊」打造路灯、木篱笆与花木箱；或在旧车站点坏灯修理。"
              : ability === "verdant"
                ? "点地图上的灰烬地或草地，依次催生青草 → 野花 → 饱满绿树！"
                : ability === "keen_ear"
                  ? "灵闻：点击地面感知区域内生肖回响波动；在羊局等欺诈关卡中可辨别真假发言。"
                  : ability === "snatch"
                    ? "探囊：点地图上任意物件隔空收入背包；在鼠/兔关卡中可隔空取物破局。"
                    : "按 M 或点右上角「地图」选已点亮的锚点即可直接跃迁。"
      }</p>}
      <div className={styles.skillBar}>
        {ABILITY_KEYS.map((id, idx) => {
          const Icon = ABILITY_ICONS[id];
          const awake = world.abilities.includes(id);
          const lockedHint = awake ? null : abilityUnlockHint(world, id);
          const readyToAwaken = !awake && !lockedHint;
          return <button key={id} className={styles.skillBtn} data-awake={awake} data-ready={readyToAwaken} data-active={ability === id}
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
