"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createClientId } from "@/lib/client-sync/id";
import { playAbilityIntro } from "@/lib/ability-events";
import { applyAction, DIRS, doorHint, move, parseLocalActorIntent, type Direction } from "@/lib/world/rules";
import { areaOf } from "@/lib/world/atlas";
import { ABILITY_INTRO_KIND, WORLD_ABILITIES, type WorldAbilityId, type WorldActorAction, type WorldActorEmote, type WorldState, type WorldView } from "@/lib/world/types";
import type { CompanionTraitId } from "@/lib/world/traits";

const DIRS_ORDER: Direction[] = ["up", "down", "left", "right"];
/** One tile the player stepped onto, in the room they stepped in. */
type WalkStep = { x: number; y: number; facing: Direction };
/** How long a burst of walking waits before it is sent as one server action. */
const WALK_FLUSH_MS = 180;
/** The server accepts at most this many steps in one path. */
const WALK_BATCH_LIMIT = 128;
/** Smooth step cadence when clicking a distant tile. */
const AUTO_STEP_MS = 65;

export type WorldPerson = {
  id: string;
  name: string;
  speakingStyle: string;
  personality?: string[];
  background?: string | null;
  relationshipKind?: string;
  customKind?: string | null;
};
export type WorldPayload = { world: WorldView; companions: WorldPerson[]; created: boolean };
export type WorldReply = { companionId: string; name: string; content: string; narration?: string; action?: WorldActorAction | null };
export type ActorBubble = { companionId: string; name: string; text: string; emote?: WorldActorEmote; at: number };

class WorldUiError extends Error {
  constructor(message: string, readonly code?: string) { super(message); }
}

export function useWorldController(userId?: string) {
  const [world, setWorld] = useState<WorldView | null>(null);
  const [companions, setCompanions] = useState<WorldPerson[]>([]);
  const [busy, setBusy] = useState<string | null>("load");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [talkWith, setTalkWith] = useState<WorldPerson | null>(null);
  const [talks, setTalks] = useState<WorldReply[]>([]);
  const [failedTalk, setFailedTalk] = useState<{ person: WorldPerson; content: string; actionId: string; remote?: boolean } | null>(null);
  const [bubble, setBubble] = useState<ActorBubble | null>(null);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [selectedObjectId, setSelectedObjectId] = useState<string | null>(null);
  const [walkTarget, setWalkTarget] = useState<{ x: number; y: number } | null>(null);

  const mounted = useRef(false);
  const controllers = useRef<Set<AbortController>>(new Set());
  /** Latest optimistic state shown on screen. */
  const worldRef = useRef<WorldView | null>(null);
  /** Last server-confirmed state (owns the authoritative revision). */
  const confirmedWorldRef = useRef<WorldView | null>(null);

  // Every non-walk mutation runs one after another on this tail.
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const enqueue = useCallback(<T,>(run: () => Promise<T>): Promise<T> => {
    const next = queue.current.then(run, run);
    queue.current = next.then(() => undefined, () => undefined);
    return next;
  }, []);

  const actionPending = useRef(0);
  /** Contiguous steps already shown locally, waiting to be saved on top of confirmedWorldRef. */
  const pendingWalk = useRef<WalkStep[]>([]);
  /** Steps taken optimistically in the destination room while a door transition is in flight. */
  const postDoorWalk = useRef<WalkStep[]>([]);
  const flushTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inflight = useRef<Promise<void> | null>(null);
  /** True once a door step has been queued and we are waiting for the destination map. */
  const doorPending = useRef(false);
  /** True while an optimistic leap is in flight so an earlier walk reply never snaps the view back. */
  const suppressWalkVisual = useRef(false);
  /** Brief grace period after entering a new room so held keys / double-taps never bounce you back. */
  const doorCooldownUntil = useRef(0);
  /** Remaining directions of an active click-to-walk route. */
  const autoDirs = useRef<Direction[]>([]);
  const autoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoEndsAtDoor = useRef(false);

  const cancelAutoWalk = useCallback(() => {
    const hadDoorPlan = autoEndsAtDoor.current;
    autoDirs.current = [];
    autoEndsAtDoor.current = false;
    if (autoTimer.current !== null) {
      clearTimeout(autoTimer.current);
      autoTimer.current = null;
    }
    setWalkTarget(null);
    return hadDoorPlan;
  }, []);

  const abortAll = useCallback(() => {
    for (const controller of controllers.current) controller.abort();
    controllers.current.clear();
  }, []);

  const showWorld = useCallback((value: WorldView) => {
    worldRef.current = value;
    setWorld(value);
  }, []);

  const acceptConfirmed = useCallback((value: WorldView) => {
    confirmedWorldRef.current = value;
    worldRef.current = value;
    setWorld(value);
  }, []);

  /**
   * Re-apply steps pressed while a save was on the wire, so the reply to that
   * save never snaps the character back. Returns the resulting view AND the
   * subset of steps that still apply cleanly (including a trailing door step).
   */
  const replayPending = (server: WorldView, steps: WalkStep[]): { view: WorldView; kept: WalkStep[]; hasDoor: boolean } => {
    let next = server;
    const kept: WalkStep[] = [];
    let hasDoor = false;
    for (const step of steps) {
      if (next.encounter?.status === "active") break;
      const dir = dirBetween({ x: next.x, y: next.y }, step);
      const result = move(next, dir);
      if (!result.moved) break;
      if (result.state.roomId !== next.roomId) {
        // Keep the door step so the next flush sends it immediately, AND keep the
        // optimistic destination room on screen so an earlier batch reply never snaps
        // the player back to the room they just left.
        next = { ...next, ...result.state, revision: server.revision };
        kept.push(step);
        hasDoor = true;
        break;
      }
      if (result.state.x !== step.x || result.state.y !== step.y) break;
      next = { ...next, ...result.state, revision: server.revision };
      kept.push(step);
    }
    return { view: next, kept, hasDoor };
  };

  const readJson = useCallback(async (path: string, controller: AbortController, body?: unknown) => {
    controllers.current.add(controller);
    try {
      const response = await fetch(path, {
        signal: controller.signal,
        ...(body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {})
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (response.status === 401) throw new WorldUiError("请重新登录后再继续。");
        throw new WorldUiError(typeof data.error === "string" ? data.error : "暂时无法完成，请稍后重试。", data.code);
      }
      return data;
    } finally {
      controllers.current.delete(controller);
    }
  }, []);

  const load = useCallback(async () => {
    abortAll();
    cancelAutoWalk();
    pendingWalk.current = [];
    postDoorWalk.current = [];
    doorPending.current = false;
    if (flushTimer.current !== null) { clearTimeout(flushTimer.current); flushTimer.current = null; }
    const controller = new AbortController();
    setBusy("load"); setError("");
    try {
      const data = await readJson("/api/world", controller) as WorldPayload;
      if (!mounted.current || controller.signal.aborted) return;
      acceptConfirmed(data.world);
      setCompanions(data.companions ?? []);
    } catch (failure) {
      if (!controller.signal.aborted) setError(failure instanceof WorldUiError ? failure.message : "像素世界暂时没有读取成功，请稍后重试。");
    } finally { if (!controller.signal.aborted) setBusy(null); }
  }, [abortAll, acceptConfirmed, cancelAutoWalk, readJson]);

  useEffect(() => () => {
    if (flushTimer.current !== null) { clearTimeout(flushTimer.current); flushTimer.current = null; }
    if (autoTimer.current !== null) { clearTimeout(autoTimer.current); autoTimer.current = null; }
  }, []);

  useEffect(() => {
    mounted.current = true;
    let cancelled = false;
    void Promise.resolve().then(() => { if (!cancelled) void load(); });
    return () => { cancelled = true; mounted.current = false; abortAll(); };
  }, [abortAll, load]);

  const flushWalkNowRef = useRef<() => Promise<void>>(async () => {});

  const scheduleWalkFlush = useCallback(() => {
    if (inflight.current) return;
    if (flushTimer.current !== null) clearTimeout(flushTimer.current);
    flushTimer.current = setTimeout(() => {
      flushTimer.current = null;
      void flushWalkNowRef.current();
    }, WALK_FLUSH_MS);
  }, []);

  /**
   * Flush pending steps as one idempotent `path` action against `confirmedWorldRef.revision`.
   * Because only one flush is ever in-flight at a time and every step is contiguous from
   * `confirmedWorldRef`, replies never race or snap the character backward.
   */
  const flushWalkNow = useCallback((): Promise<void> => {
    if (inflight.current) return inflight.current;
    if (!pendingWalk.current.length) return Promise.resolve();
    const base = confirmedWorldRef.current;
    if (!base) return Promise.resolve();

    if (flushTimer.current !== null) { clearTimeout(flushTimer.current); flushTimer.current = null; }
    const slice = pendingWalk.current.slice(0, WALK_BATCH_LIMIT);
    pendingWalk.current = pendingWalk.current.slice(slice.length);
    const sliceRoomId = base.roomId;

    const run = async () => {
      const controller = new AbortController();
      try {
        const data = await readJson("/api/world", controller, {
          actionId: createClientId(),
          revision: base.revision,
          action: { kind: "path", steps: slice.map(step => ({ ...step })) }
        });
        if (!mounted.current || controller.signal.aborted) return;
        const server = (data as { world: WorldView }).world;
        confirmedWorldRef.current = server;
        if (suppressWalkVisual.current) {
          pendingWalk.current = [];
          postDoorWalk.current = [];
          doorPending.current = false;
          return;
        }
        if (server.roomId !== sliceRoomId) {
          // Crossed a door: drop any stale same-room steps, then replay any
          // steps already taken optimistically in the destination room.
          pendingWalk.current = [];
          doorPending.current = false;
          doorCooldownUntil.current = Date.now() + 550;
          cancelAutoWalk();
          const queued = postDoorWalk.current;
          postDoorWalk.current = [];
          if (queued.length) {
            const { view, kept, hasDoor } = replayPending(server, queued);
            pendingWalk.current = kept;
            doorPending.current = hasDoor;
            showWorld(view);
          } else {
            showWorld(server);
          }
        } else {
          const { view, kept, hasDoor } = replayPending(server, pendingWalk.current);
          pendingWalk.current = kept;
          doorPending.current = hasDoor;
          if (hasDoor && postDoorWalk.current.length) {
            const post = replayPending(view, postDoorWalk.current);
            postDoorWalk.current = post.kept;
            showWorld(post.view);
          } else {
            if (!hasDoor) postDoorWalk.current = [];
            showWorld(view);
          }
        }
      } catch (failure) {
        if (!controller.signal.aborted) {
          if (failure instanceof WorldUiError && failure.code !== "world_conflict") setNotice(failure.message);
          pendingWalk.current = [];
          postDoorWalk.current = [];
          doorPending.current = false;
          cancelAutoWalk();
          await load();
        }
      }
    };

    const task = run().finally(() => {
      if (inflight.current === task) inflight.current = null;
      if (!mounted.current) return;
      if (pendingWalk.current.length) {
        if (doorPending.current) void flushWalkNowRef.current();
        else scheduleWalkFlush();
      } else {
        doorPending.current = false;
      }
    });
    inflight.current = task;
    return task;
  }, [cancelAutoWalk, load, readJson, scheduleWalkFlush, showWorld]);

  useEffect(() => { flushWalkNowRef.current = flushWalkNow; }, [flushWalkNow]);

  /** Settle all pending walks before a non-walk action so revision and tile position are exact. */
  const settleWalk = useCallback(async (): Promise<boolean> => {
    cancelAutoWalk();
    if (flushTimer.current !== null) { clearTimeout(flushTimer.current); flushTimer.current = null; }
    for (let round = 0; round < 8; round += 1) {
      if (inflight.current) await inflight.current;
      if (!pendingWalk.current.length && !postDoorWalk.current.length) return true;
      if (pendingWalk.current.length) await flushWalkNow();
    }
    return !pendingWalk.current.length && !postDoorWalk.current.length;
  }, [cancelAutoWalk, flushWalkNow]);

  const act = useCallback((label: string, action: Record<string, unknown>, options: { animate?: WorldAbilityId; guard?: (world: WorldView) => boolean } = {}) => {
    actionPending.current += 1;
    setBusy(label);
    return enqueue(async () => {
      const current = await settleWalk().then(ok => ok ? confirmedWorldRef.current ?? worldRef.current : null);
      if (!current || (options.guard && !options.guard(current))) {
        actionPending.current = Math.max(0, actionPending.current - 1);
        if (actionPending.current === 0 && mounted.current) setBusy(null);
        return null;
      }
      const controller = new AbortController();
      setError("");
      try {
        const data = await readJson("/api/world", controller, { actionId: createClientId(), revision: current.revision, action });
        if (!mounted.current || controller.signal.aborted) return null;
        const next = (data as { world: WorldView }).world;
        acceptConfirmed(next);
        if (options.animate && (data as { replayed?: boolean }).replayed === false) {
          playAbilityIntro({ kind: ABILITY_INTRO_KIND[options.animate] as "origin", autoPlay: true, short: true });
        }
        return next;
      } catch (failure) {
        if (!controller.signal.aborted) {
          const message = failure instanceof WorldUiError ? failure.message : "暂时无法确认这次操作的结果。";
          if (label === "fight" && (failure as WorldUiError).code === "world_no_encounter") setNotice(message);
          else setError(message);
          if (failure instanceof WorldUiError && failure.code === "world_conflict") {
            setNotice("这片地方已在别处更新，正在重新读取。");
            await load();
          }
        }
        return null;
      } finally {
        actionPending.current = Math.max(0, actionPending.current - 1);
        if (actionPending.current === 0 && mounted.current && !controller.signal.aborted) setBusy(null);
      }
    });
  }, [acceptConfirmed, enqueue, load, readJson, settleWalk]);

  /** Apply one local step and queue it on the single walk pipeline. */
  const stepLocal = useCallback((dir: Direction): "stepped" | "door" | "blocked" => {
    const current = worldRef.current;
    if (!current || current.encounter?.status === "active") return "blocked";
    const { state, moved } = move(current, dir);
    if (!moved) {
      const hint = doorHint(current, dir);
      if (hint) setNotice(hint);
      if (state.facing !== current.facing) showWorld({ ...current, facing: state.facing });
      return "blocked";
    }
    if (state.roomId === current.roomId) {
      // Always report the stepped-onto tile in the CURRENT map.
      const delta = DIRS[dir];
      const step: WalkStep = { x: current.x + delta.dx, y: current.y + delta.dy, facing: dir };
      if (doorPending.current) {
        // Buffer post-door steps while the door transition is being confirmed so
        // the first arrow-key step in the new room always responds immediately.
        postDoorWalk.current.push(step);
        showWorld({ ...current, ...state, revision: current.revision });
        return "stepped";
      }
      pendingWalk.current.push(step);
      showWorld({ ...current, ...state, revision: current.revision });
      // When auto-walking straight to a door, let the walk + door step flush
      // together in one single request instead of two back-to-back round-trips.
      if (!autoEndsAtDoor.current || pendingWalk.current.length >= WALK_BATCH_LIMIT - 2) {
        scheduleWalkFlush();
      }
      return "stepped";
    }
    // Brief arrival cooldown prevents held keys or accidental double-clicks from
    // immediately bouncing you right back through the return door.
    if (doorPending.current || Date.now() < doorCooldownUntil.current) return "blocked";
    const delta = DIRS[dir];
    pendingWalk.current.push({ x: current.x + delta.dx, y: current.y + delta.dy, facing: dir });
    // Optimistically show the destination room right away so entering a door
    // feels instant instead of freezing in front of the doorway.
    doorPending.current = true;
    postDoorWalk.current = [];
    doorCooldownUntil.current = Date.now() + 650;
    cancelAutoWalk();
    showWorld({ ...current, ...state, revision: current.revision });
    if (flushTimer.current !== null) { clearTimeout(flushTimer.current); flushTimer.current = null; }
    void flushWalkNowRef.current();
    return "door";
  }, [cancelAutoWalk, scheduleWalkFlush, showWorld]);

  /** Keyboard / D-pad walk: immediately cancels any click-walk and takes one step. */
  const walk = useCallback((dir: Direction) => {
    const hadDoorPlan = cancelAutoWalk();
    const outcome = stepLocal(dir);
    if (hadDoorPlan && outcome === "blocked" && pendingWalk.current.length) scheduleWalkFlush();
  }, [cancelAutoWalk, scheduleWalkFlush, stepLocal]);

  /** Drive the remaining steps of a click-to-walk path one tile at a time. */
  const tickAutoWalkRef = useRef<() => void>(() => {});
  const tickAutoWalk = useCallback(() => {
    autoTimer.current = null;
    const nextDir = autoDirs.current.shift();
    if (!nextDir) { setWalkTarget(null); return; }
    const outcome = stepLocal(nextDir);
    if (outcome !== "stepped" || !autoDirs.current.length) {
      if (outcome !== "stepped") {
        const hadDoorPlan = cancelAutoWalk();
        if (hadDoorPlan && outcome === "blocked" && pendingWalk.current.length) scheduleWalkFlush();
      } else setWalkTarget(null);
      return;
    }
    autoTimer.current = setTimeout(() => tickAutoWalkRef.current(), AUTO_STEP_MS);
  }, [cancelAutoWalk, scheduleWalkFlush, stepLocal]);
  useEffect(() => { tickAutoWalkRef.current = tickAutoWalk; }, [tickAutoWalk]);

  /**
   * Click-to-walk: computes BFS immediately from the current optimistic position
   * and feeds steps into the exact same walk pipeline as keyboard movement.
   */
  const walkTo = useCallback((target: { x: number; y: number }, finalStep?: { x: number; y: number }) => {
    cancelAutoWalk();
    const current = worldRef.current;
    if (!current) return;
    if (current.encounter?.status === "active") {
      setNotice("遭遇中请用方向键或地图下方的按钮移动。");
      return;
    }
    const key = (p: { x: number; y: number }) => `${p.x},${p.y}`;
    const here = key({ x: current.x, y: current.y });
    if (here === key(target) && !finalStep) return;
    const distance = (p: { x: number; y: number }) => Math.abs(p.x - target.x) + Math.abs(p.y - target.y);
    const grid = areaOf(current.rooms.find(room => room.id === current.roomId)?.templateId ?? "");
    const limit = grid ? grid.grid[0].length * grid.grid.length : 4000;
    const parent = new Map<string, string>();
    const bfs: WorldState[] = [current];
    let best: WorldState = current;
    let bestDistance = distance(current);
    for (let index = 0; index < bfs.length && index < limit; index += 1) {
      const state = bfs[index];
      const score = distance(state);
      if (score < bestDistance) { best = state; bestDistance = score; }
      if (score === 0) { best = state; break; }
      for (const dir of DIRS_ORDER) {
        const result = move(state, dir);
        if (!result.moved || result.state.roomId !== current.roomId) continue;
        const next = result.state, nextKey = key(next);
        if (parent.has(nextKey)) continue;
        parent.set(nextKey, key(state));
        bfs.push(next);
      }
    }
    if (best === current && !finalStep) {
      const door = grid ? grid.doors.find(item => item.x === target.x && item.y === target.y) ?? null : null;
      const hint = door ? doorHint(current, dirBetween(current, target)) : null;
      setNotice(hint ?? "那里过不去，先走到能落脚的地方。");
      return;
    }
    const points: { x: number; y: number }[] = [];
    if (best !== current) {
      for (let node = key(best); node !== here; node = parent.get(node)!) {
        const [x, y] = node.split(",").map(Number);
        points.unshift({ x, y });
      }
    }
    if (finalStep) {
      const last = points.at(-1) ?? { x: current.x, y: current.y };
      const distToDoor = Math.abs(finalStep.x - last.x) + Math.abs(finalStep.y - last.y);
      if (distToDoor === 1) points.push(finalStep);
      else if (distToDoor > 1) {
        setNotice("暂时走不到那扇门前，先清理挡路的地方。");
        return;
      }
    }
    if (!points.length) return;
    const dirs: Direction[] = [];
    let prev = { x: current.x, y: current.y };
    for (const pt of points) {
      dirs.push(dirBetween(prev, pt));
      prev = pt;
    }
    autoDirs.current = dirs;
    autoEndsAtDoor.current = Boolean(finalStep);
    setWalkTarget(points.at(-1) ?? null);
    tickAutoWalk();
  }, [cancelAutoWalk, tickAutoWalk]);

  const awaken = useCallback((ability: WorldAbilityId) => act("awaken", { kind: "awaken", ability }, { animate: ability }), [act]);
  const chooseAbility = useCallback(async (ability: WorldAbilityId, target?: { x: number; y: number } | null) => {
    const current = worldRef.current;
    if (!current) return;
    if (!current.abilities.includes(ability)) { setNotice(`还没有觉醒「${WORLD_ABILITIES[ability].name}」。`); return; }
    if (!target) { setNotice("先在地图或物件上选一个位置。"); return; }
    if (ability === "origin") {
      const next = await act("origin", { kind: "origin", itemId: "stone", x: target.x, y: target.y }, { animate: "origin" });
      if (next) setSelectedObjectId(null);
      return;
    }
    if (ability === "shift") {
      const objectId = selectedObjectId ?? findObjectAt(current, target)?.id;
      if (!objectId) { setNotice("先选一个想移动的物件。"); return; }
      const next = await act("shift", { kind: "shift", objectId, x: target.x, y: target.y }, { animate: "shift" });
      if (next) setSelectedObjectId(null);
      return;
    }
    if (ability === "verdant") {
      await act("verdant", { kind: "verdant", x: target.x, y: target.y }, { animate: "verdant" });
    }
  }, [act, selectedObjectId]);

  const pick = useCallback(async (objectId: string) => {
    if (!objectId) return null;
    const next = await act("pick", { kind: "pick", objectId });
    if (next) setSelectedObjectId(null);
    return next;
  }, [act]);
  const place = useCallback((itemId: string, x: number, y: number) => act("place", { kind: "place", itemId, x, y }), [act]);
  const learn = useCallback(() => act("learn", { kind: "learn", structure: "lamp" }, { animate: "craft" }), [act]);
  const repair = useCallback((objectId: string) => act("repair", { kind: "repair", objectId }, { animate: "craft" }), [act]);
  const invite = useCallback((companionId: string) => act("invite", { kind: "invite", companionId }), [act]);
  const actorAction = useCallback((companionId: string, action: WorldActorAction) =>
    act("actor:action", { kind: "actor:action", companionId, actorAction: action }), [act]);
  const createRoom = useCallback((name: string) => act("room", { kind: "room:create", name }), [act]);
  const visitRoom = useCallback((roomId: string) => act("room", { kind: "room:visit", roomId }), [act]);
  const lightAnchor = useCallback((anchorId: string) => act("anchor", { kind: "anchor:light", anchorId }), [act]);
  const summonResident = useCallback(async (residentId: string) => {
    const beforeCount = worldRef.current?.residents?.length ?? 0;
    const next = await act("resident", { kind: "resident:summon", residentId });
    if (next && (next.residents?.length ?? 0) > beforeCount) {
      playAbilityIntro({ kind: "renewal", autoPlay: true, short: true });
    }
    return next;
  }, [act]);
  const meetAlly = useCallback(
    (allyId: string) => act("ally", { kind: "ally:meet", allyId }),
    [act]
  );
  const selectAlly = useCallback(
    (allyId: string | null) => act("ally", { kind: "ally:select", allyId }),
    [act]
  );
  const setCompanionTrait = useCallback(
    (companionId: string, primary: CompanionTraitId, secondary?: CompanionTraitId) =>
      act("trait", { kind: "trait:set", companionId, primary, ...(secondary ? { secondary } : {}) }),
    [act]
  );
  const triggerVignette = useCallback(
    (vignetteId: string, companionId: string) =>
      act("vignette", { kind: "vignette:trigger", vignetteId, companionId }),
    [act]
  );
  const zodiacStart = useCallback(
    (gameId: string, companionId?: string) =>
      act("zodiac", { kind: "zodiac:start", gameId, ...(companionId ? { companionId } : {}) }),
    [act]
  );
  const zodiacChoice = useCallback(
    (choiceId: string) => act("zodiac", { kind: "zodiac:choice", choiceId }),
    [act]
  );
  const zodiacEcho = useCallback(
    (ability: WorldAbilityId) => act("zodiac", { kind: "zodiac:echo", ability }, { animate: ability }),
    [act]
  );
  const zodiacAssist = useCallback(
    () => act("zodiac", { kind: "zodiac:assist" }),
    [act]
  );
  const zodiacLeave = useCallback(
    () => act("zodiac", { kind: "zodiac:leave" }),
    [act]
  );
  const leap = useCallback((anchorId: string) => {
    const current = worldRef.current;
    let playedIntro = false;
    if (current && current.encounter?.status !== "active") {
      try {
        const optimistic = applyAction(current, { kind: "leap", anchorId });
        cancelAutoWalk();
        if (flushTimer.current !== null) { clearTimeout(flushTimer.current); flushTimer.current = null; }
        // Discard unsent walk steps: the leap replaces our coordinates immediately.
        pendingWalk.current = [];
        postDoorWalk.current = [];
        doorPending.current = false;
        suppressWalkVisual.current = true;
        showWorld({ ...current, ...optimistic, revision: current.revision });
        playAbilityIntro({ kind: "leap", autoPlay: true, short: true });
        playedIntro = true;
      } catch {
        // Fall through to server validation & readable error message.
      }
    }
    return act("leap", { kind: "leap", anchorId }, playedIntro ? {} : { animate: "leap" }).finally(() => {
      suppressWalkVisual.current = false;
    });
  }, [act, cancelAutoWalk, showWorld]);
  const salvage = useCallback(async (objectId?: string) => {
    const next = await act("salvage", { kind: "salvage", objectId });
    if (next) setSelectedObjectId(null);
  }, [act]);
  const craftTable = useCallback(() => act("craft:table", { kind: "craft:table" }, { animate: "craft" }), [act]);
  const originMaterial = useCallback((itemId: "stone" | "timber") => act("origin:material", { kind: "origin:material", itemId }, { animate: "origin" }), [act]);
  const craftItem = useCallback((itemId: "fence" | "lantern_post" | "flower_box") => act("craft:item", { kind: "craft:item", itemId }, { animate: "craft" }), [act]);
  const meal = useCallback((companionId: string) => act("meal", { kind: "meal", companionId }), [act]);
  const active = (world: WorldView) => world.encounter?.status === "active";
  const fight = useCallback((dir: Direction) => act("fight", { kind: "encounter:move", dir }, { guard: active }), [act]);
  const startFight = useCallback(() => act("encounter", { kind: "encounter:start" }, {
    guard: world => world.rooms.find(room => room.id === world.roomId)?.templateId === "station" && world.encounter?.status !== "active" && world.encounter?.status !== "won"
  }), [act]);
  const leaveFight = useCallback(() => act("encounter", { kind: "encounter:leave" }), [act]);

  const talk = useCallback((person: WorldPerson, content: string, options: { actionId?: string; remote?: boolean } = {}) => enqueue(async () => {
    const actionId = options.actionId ?? createClientId();
    const remote = Boolean(options.remote);
    const current = await settleWalk().then(ok => ok ? confirmedWorldRef.current ?? worldRef.current : null);
    if (!current || !content.trim()) return;
    const trimmed = content.trim();
    const controller = new AbortController();
    setBusy("talk"); setError("");
    try {
      const data = await readJson("/api/world", controller, {
        kind: "talk",
        actionId,
        revision: current.revision,
        companionId: person.id,
        content: trimmed,
        ...(remote ? { remote: true } : {})
      });
      if (!mounted.current || controller.signal.aborted) return;
      acceptConfirmed((data as { world: WorldView }).world);
      const reply = (data as { reply?: WorldReply }).reply;
      if (reply) {
        setTalks(items => [...items, reply].slice(-10));
        setBubble({
          companionId: person.id,
          name: person.name,
          text: reply.content,
          emote: reply.action?.type === "emote" ? reply.action.emote : undefined,
          at: Date.now()
        });
      }
      setFailedTalk(previous => previous?.actionId === actionId ? null : previous);
    } catch (failure) {
      if (!controller.signal.aborted) {
        // Offline / unconfigured-LLM graceful fallback: if the message clearly expresses a
        // physical world action (e.g. "你能过来吗" / "跟我一起走"), execute it deterministically!
        const localIntent = parseLocalActorIntent(trimmed);
        if (localIntent && (!(failure instanceof WorldUiError) || failure.code !== "world_conflict")) {
          const latest = confirmedWorldRef.current ?? worldRef.current;
          if (latest) {
            try {
              const fbController = new AbortController();
              const fbData = await readJson("/api/world", fbController, {
                actionId: createClientId(),
                revision: latest.revision,
                action: { kind: "actor:action", companionId: person.id, actorAction: localIntent }
              });
              if (mounted.current && !fbController.signal.aborted) {
                acceptConfirmed((fbData as { world: WorldView }).world);
                const fallbackLine = localIntent.type === "come_here" ? "好，我这就过来。"
                  : localIntent.type === "follow" ? "嗯，我跟着你一起走。"
                  : localIntent.type === "stay" ? "好，我先留在这里等你。"
                  : localIntent.type === "move_to" ? "我去那边看看。"
                  : localIntent.type === "meal" ? "坐下一起吃顿饭吧。"
                  : localIntent.type === "leave" ? "那我先回去歇会儿，有事再叫我。"
                  : "嗯，我听到了。";
                const fbReply: WorldReply = { companionId: person.id, name: person.name, content: fallbackLine, action: localIntent };
                setTalks(items => [...items, fbReply].slice(-10));
                setBubble({ companionId: person.id, name: person.name, text: fallbackLine, at: Date.now() });
                setFailedTalk(null);
                return;
              }
            } catch {
              // Fall through to normal error reporting below.
            }
          }
        }
        if (failure instanceof WorldUiError && failure.code === "world_conflict") await load();
        if (!mounted.current) return;
        setFailedTalk({ person, content: trimmed, actionId, remote });
        setError(failure instanceof WorldUiError ? failure.message : "人物暂时没有回应，可以重试这条消息。");
      }
    } finally { if (mounted.current && !controller.signal.aborted) setBusy(null); }
  }), [acceptConfirmed, enqueue, load, readJson, settleWalk]);

  const remember = useCallback((eventIds: string[]) => enqueue(async () => {
    const current = confirmedWorldRef.current ?? worldRef.current;
    if (!current || !eventIds.length) return;
    const controller = new AbortController();
    setBusy("remember"); setError("");
    try {
      const data = await readJson("/api/world", controller, { kind: "remember", eventIds });
      if (!mounted.current || controller.signal.aborted) return;
      acceptConfirmed((data as { world: WorldView }).world);
      setReviewOpen(false);
      const count = (data as { memories?: number }).memories ?? 0;
      setNotice(count ? "这段经历已经记住，之后谈起时会知道它发生在这里。" : "这里还没有可记住的、有人参与的事。");
    } catch (failure) {
      if (!controller.signal.aborted) setError(failure instanceof WorldUiError ? failure.message : "还没能记住这段经历，可以稍后重试。");
    } finally { if (mounted.current && !controller.signal.aborted) setBusy(null); }
  }), [acceptConfirmed, enqueue, readJson]);

  return {
    userId, world, companions, busy, error, notice, talks, talkWith, reviewOpen, selectedObjectId, failedTalk, walkTarget, bubble,
    setNotice, setTalks, setTalkWith, setReviewOpen, setSelectedObjectId, setError, setBubble,
    reload: load, walk, walkTo, awaken, chooseAbility, pick, place, learn, repair, invite, actorAction, talk, remember, fight, startFight,
    leaveFight, createRoom, visitRoom, salvage, craftTable, originMaterial, craftItem, meal, lightAnchor, leap,
    summonResident, meetAlly, selectAlly, setCompanionTrait, triggerVignette,
    zodiacStart, zodiacChoice, zodiacEcho, zodiacAssist, zodiacLeave
  };
}

function dirBetween(from: { x: number; y: number }, to: { x: number; y: number }): Direction {
  if (to.x > from.x) return "right";
  if (to.x < from.x) return "left";
  return to.y > from.y ? "down" : "up";
}

export function findObjectAt(world: WorldState, at: { x: number; y: number }) {
  return world.objects.find(o => o.roomId === world.roomId && o.x === at.x && o.y === at.y) ?? null;
}

export function findActorAt(world: WorldState, at: { x: number; y: number }) {
  return world.actors.find(a => a.roomId === world.roomId && a.x === at.x && a.y === at.y) ?? null;
}

export function stepFromKey(key: string): Direction | null {
  const map: Record<string, Direction> = {
    ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right",
    w: "up", s: "down", a: "left", d: "right", W: "up", S: "down", A: "left", D: "right"
  };
  return map[key] ?? null;
}

export { DIRS };
