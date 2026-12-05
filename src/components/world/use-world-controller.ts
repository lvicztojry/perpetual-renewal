"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createClientId } from "@/lib/client-sync/id";
import { playAbilityIntro } from "@/lib/ability-events";
import { DIRS, doorHint, move, type Direction } from "@/lib/world/rules";
import { areaOf } from "@/lib/world/atlas";
import { ABILITY_INTRO_KIND, WORLD_ABILITIES, type WorldAbilityId, type WorldState, type WorldView } from "@/lib/world/types";

const DIRS_ORDER: Direction[] = ["up", "down", "left", "right"];
/** One tile the player stepped onto, in the room they stepped in. */
type WalkStep = { x: number; y: number; facing: Direction };
/** One click-to-walk plan: shown at once, sent once, replaced by a newer click. */
type RoutePlan = {
  base: WorldView;
  steps: WalkStep[];
  /** First tile of the plan, drawn at once when the plan crosses a door. */
  preview: { x: number; y: number; facing: Direction } | null;
  /** A newer click replaced this plan, so it is never sent. */
  dropped: boolean;
};
/** How long a burst of walking waits before it is sent as one server action. */
const WALK_FLUSH_MS = 220;
/** The server accepts at most this many steps in one path. */
const WALK_BATCH_LIMIT = 128;
/** How long a click's first step shows before a newer click may replace it. */
const ROUTE_FRAME_MS = 120;

export type WorldPerson = { id: string; name: string; speakingStyle: string };
export type WorldPayload = { world: WorldView; companions: WorldPerson[]; created: boolean };
export type WorldReply = { companionId: string; name: string; content: string };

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
  const [failedTalk, setFailedTalk] = useState<{ person: WorldPerson; content: string; actionId: string } | null>(null);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [selectedObjectId, setSelectedObjectId] = useState<string | null>(null);
  const mounted = useRef(false);
  const abort = useRef<AbortController | null>(null);
  const worldRef = useRef<WorldView | null>(null);
  // Every mutation runs one after another. Dropping an action because a walk was
  // still saving made a fast "pick" click look ignored, so nothing is dropped.
  // A walk reserves its place on this same tail, so a pick after it waits.
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const walkLaterRef = useRef<() => void>(() => {});
  // The newest click plan, the timer that draws its first step, and whether the
  // shown world already includes a saved route (so a draft must not overwrite it).
  const latestRoute = useRef<RoutePlan | null>(null);
  const drawTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const syncSent = useRef(false);
  const enqueue = useCallback(<T,>(run: () => Promise<T>): Promise<T> => {
    const next = queue.current.then(run, run);
    queue.current = next.then(() => undefined, () => undefined);
    return next;
  }, []);
  /**
   * Walking is not queued behind other actions: a step shows at once, and the
   * batch of steps is flushed after a short breath. While anything else is still
   * on its way the steps wait for it, so a walk never jumps ahead of a pick.
   */
  const actionPending = useRef(0);
  // Steps taken since the last confirmed save, and the world that save started from.
  const pendingWalk = useRef<WalkStep[]>([]);
  const baseWorld = useRef<WorldView | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flushing = useRef(false);
  // A door step is on its way; the room it leads to is not known yet.
  const doorPending = useRef(false);
  // The save a burst is waiting on, so an action can wait for it without asking.
  const inflight = useRef<Promise<void> | null>(null);

  const accept = useCallback((value: WorldView) => {
    worldRef.current = value;
    setWorld(value);
    syncSent.current = true;
  }, []);

  /**
   * Re-apply steps pressed while a save was on the wire, so the reply to that
   * save does not snap the character back to where it started from. Only steps in
   * the same room are replayed; crossing a door is left to the next save.
   */
  const replaySteps = (server: WorldView, steps: WalkStep[]): WorldView => {
    let next = server;
    for (const step of steps) {
      if (next.encounter?.status === "active") break;
      const result = move(next, dirBetween({ x: next.x, y: next.y }, step));
      if (!result.moved || result.state.roomId !== next.roomId) break;
      if (result.state.x !== step.x || result.state.y !== step.y) break;
      next = { ...next, ...result.state, revision: next.revision };
    }
    return next;
  };

  const readJson = useCallback(async (path: string, controller: AbortController, body?: unknown) => {
    const response = await fetch(path, { signal: controller.signal, ...(body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      if (response.status === 401) throw new WorldUiError("请重新登录后再继续。");
      throw new WorldUiError(typeof data.error === "string" ? data.error : "暂时无法完成，请稍后重试。", data.code);
    }
    return data;
  }, []);

  const load = useCallback(async () => {
    abort.current?.abort();
    const controller = new AbortController(); abort.current = controller;
    // Steps already shown are about to be replaced by the server's truth.
    pendingWalk.current = [];
    baseWorld.current = null;
    syncSent.current = true;
    if (latestRoute.current) { latestRoute.current.dropped = true; latestRoute.current = null; }
    if (timer.current !== null) { clearTimeout(timer.current); timer.current = null; }
    setBusy("load"); setError("");
    try {
      const data = await readJson("/api/world", controller) as WorldPayload;
      if (!mounted.current || controller.signal.aborted) return;
      accept(data.world); setCompanions(data.companions ?? []);
    } catch (failure) {
      if (!controller.signal.aborted) setError(failure instanceof WorldUiError ? failure.message : "像素世界暂时没有读取成功，请稍后重试。");
    } finally { if (!controller.signal.aborted) setBusy(null); }
  }, [accept, readJson]);

  // A refresh or another page in the same tab keeps the unsent steps: they are
  // stored under the save they belong to and dropped if the server has moved on.
  useEffect(() => () => {
    if (timer.current !== null) { clearTimeout(timer.current); timer.current = null; }
    if (drawTimer.current !== null) { clearTimeout(drawTimer.current); drawTimer.current = null; }
  }, []);

  useEffect(() => {
    mounted.current = true;
    let cancelled = false;
    void Promise.resolve().then(() => { if (!cancelled) void load(); });
    return () => { cancelled = true; mounted.current = false; abort.current?.abort(); };
  }, [load]);


  /**
   * Send the steps taken since the last save as one `path` action. Every step was
   * already shown locally, so this only confirms it: exactly one request per burst
   * instead of one per key press, and the position is adopted from the server.
   *
   * A save never waits on the queue; anything sent after it waits instead, in
   * `act` and `syncRoute`, which both settle walking first.
   */
  const flushWalkNow = useCallback((): Promise<void> => {
    if (inflight.current) return inflight.current;
    const run = async () => {
    timer.current = null;
    const batch = pendingWalk.current;
    if (!batch.length) return;
    const base = baseWorld.current;
    if (!base) return;
    flushing.current = true;
    // A burst longer than the server's limit is sent in slices, in order; the
    // rest stay in `pendingWalk` with the base they started from.
    const slice = batch.slice(0, WALK_BATCH_LIMIT);
    pendingWalk.current = batch.slice(slice.length);
    baseWorld.current = pendingWalk.current.length ? base : null;
    const controller = new AbortController(); abort.current = controller;
    try {
      const data = await readJson("/api/world", controller, { actionId: createClientId(), revision: base.revision, action: { kind: "path", steps: slice.map(step => ({ ...step })) } });
      if (mounted.current && !controller.signal.aborted) {
        const server = (data as { world: WorldView }).world;
        // Steps pressed while this save was on the wire are newer than the reply:
        // replay them onto it instead of snapping the character back to the save.
        const later = pendingWalk.current;
        // A retired draft (its plan was replaced by a newer click) is the newest
        // thing on screen: the reply is older, so it is not adopted.
        if (syncSent.current) accept(later.length ? replaySteps(server, later) : server);
        if (later.length) baseWorld.current = server;
      }
    } catch (failure) {
      if (!controller.signal.aborted) {
        // A refused or stale step means the local picture is wrong: re-read instead
        // of leaving the character somewhere the server does not agree with.
        if (failure instanceof WorldUiError && failure.code !== "world_conflict") setNotice(failure.message);
        // A refusal means the shown picture is wrong; the reload below replaces it.
        syncSent.current = true;
        pendingWalk.current = [];
        baseWorld.current = null;
        await load();
      }
    } finally {
      flushing.current = false;
      doorPending.current = false;
      if (pendingWalk.current.length && timer.current === null) {
        timer.current = setTimeout(() => void flushWalkNowRef.current(), WALK_FLUSH_MS);
      }
    }
    };
    // A flush already on the wire holds every step pressed since; a second one
    // waits for it and then sends the rest, never sending the same step twice.
    const task = run().finally(() => {
      if (inflight.current === task) inflight.current = null;
      // Steps pressed while the save was on the wire are the next slice.
      if (pendingWalk.current.length && timer.current === null && !flushing.current) walkLaterRef.current();
    });
    inflight.current = task;
    return task;
  }, [accept, load, readJson]);

  // Late callbacks (a timer, another action's reply) reach the current flush
  // through this ref instead of through a stale closure.
  const flushWalkRef = useRef<() => Promise<void>>(flushWalkNow);
  const flushWalkNowRef = useRef<() => Promise<void>>(flushWalkNow);
  useEffect(() => {
    flushWalkRef.current = flushWalkNow;
    flushWalkNowRef.current = flushWalkNow;
  }, [flushWalkNow]);

  /** Schedule the pending steps; a burst of walking becomes one save. */
  const walkLater = useCallback(() => {
    // A save already on the wire picks these steps up when it lands.
    if (inflight.current) return;
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = setTimeout(() => void flushWalkRef.current(), WALK_FLUSH_MS);
  }, []);
  useEffect(() => { walkLaterRef.current = walkLater; }, [walkLater]);

  /**
   * A walk still waiting for its save is settled before anything else changes the
   * world, so a pick reads the position the player actually stands on. Returns
   * false when the save failed; the caller must then stop and let the reload win.
   */
  const settleWalk = useCallback(async (): Promise<boolean> => {
    if (timer.current !== null) { clearTimeout(timer.current); timer.current = null; }
    // A save still on the wire is waited out too: its reply is about to replace
    // the world this action would otherwise be sent from. Steps pressed while it
    // was away are then sent as the next slice, until nothing is left.
    for (let round = 0; round < 4; round += 1) {
      if (inflight.current) await inflight.current;
      if (!pendingWalk.current.length) return true;
      await flushWalkNow();
    }
    return !pendingWalk.current.length;
  }, [flushWalkNow]);

  /**
   * One persisted, idempotent action. Ability animations only follow a confirmed result.
   * A `guard` is checked when the action finally runs, so a queued tap (a third
   * arrow press after the patrol already caught you) is dropped instead of being
   * sent against a world that no longer matches it.
   */
  const act = useCallback((label: string, action: Record<string, unknown>, options: { animate?: WorldAbilityId; guard?: (world: WorldView) => boolean } = {}) => {
    actionPending.current += 1;
    // Nothing appears to happen while an action waits its turn behind a walk.
    // Marking it busy at once names the click that is being worked on.
    setBusy(label);
    return enqueue(async () => {
      // Unsaved steps are settled first: otherwise this action would be sent from
      // a tile the player already left, and the reply would put them back on it.
      const current = await settleWalk().then(ok => ok ? worldRef.current : null);
      if (!current || (options.guard && !options.guard(current))) {
        actionPending.current = Math.max(0, actionPending.current - 1);
        if (actionPending.current === 0 && mounted.current) setBusy(null);
        return null;
      }
      const controller = new AbortController(); abort.current = controller;
      setError("");
      try {
        const data = await readJson("/api/world", controller, { actionId: createClientId(), revision: current.revision, action });
        if (!mounted.current || controller.signal.aborted) return null;
        const next = (data as { world: WorldView }).world;
        accept(next);
        if (options.animate && (data as { replayed?: boolean }).replayed === false) {
          playAbilityIntro({ kind: ABILITY_INTRO_KIND[options.animate] as "origin", autoPlay: true, short: true });
        }
        return next;
      } catch (failure) {
        if (!controller.signal.aborted) {
          const message = failure instanceof WorldUiError ? failure.message : "暂时无法确认这次操作的结果。";
          // A queue of taps can outlive what it was for. When the fight is over,
          // say so plainly instead of painting the panel red.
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
        // A second queued action keeps the panel busy until it, too, is done.
        if (actionPending.current === 0 && mounted.current && !controller.signal.aborted) setBusy(null);
      }
    });
  }, [accept, enqueue, load, readJson, settleWalk]);

  /**
   * Walking is local-first: the step shows at once and is saved a moment later as
   * part of the burst. A refused step is settled by the flush, which re-reads the
   * world, so the character never keeps a position the server refused.
   *
   * A step never lands mid-encounter: the encounter has its own one-tile-at-a-time
   * `fight` action, and mixing a stored exploration position into it is what made
   * movement gibber after a patrol catch.
   */
  const walk = useCallback((dir: Direction) => {
    const current = worldRef.current;
    if (!current) return;
    if (current.encounter?.status === "active") return;
    // A door step has been sent and its answer (the new room) is on the way;
    // more steps would be computed in the map the player is leaving.
    if (doorPending.current) return;
    const { state, moved } = move(current, dir);
    if (!moved) {
      // A gated door explains itself instead of silently refusing the step.
      const hint = doorHint(current, dir);
      if (hint) setNotice(hint);
      accept(current);
      return;
    }
    // Steps always belong to a save: without one to replay onto (an aborted
    // save), start over from the position actually shown.
    if (!baseWorld.current) { pendingWalk.current = []; baseWorld.current = current; }
    pendingWalk.current.push({ x: state.x, y: state.y, facing: state.facing });
    if (state.roomId === current.roomId) {
      accept({ ...current, ...state, revision: current.revision });
      walkLater();
      return;
    }
    // Crossing a door travels; send that step alone, at once, and wait for the
    // new room before any further step.
    doorPending.current = true;
    if (timer.current !== null) { clearTimeout(timer.current); timer.current = null; }
    void flushWalkNowRef.current();
  }, [accept, walkLater]);

  /** A draft of a route already sent has no effect but would cancel the next one. */
  const updateDraft = useCallback<React.Dispatch<React.SetStateAction<WorldView | null>>>((next) => {
    if (syncSent.current) return;
    setWorld(next);
  }, []);

  /**
   * Draw one walking frame towards the first tile of a plan, so a click moves the
   * character at once instead of only when the server answers. Nothing is saved:
   * the plan is already queued. The pause keeps two plans sent in one frame from
   * both running and both saving.
   */
  const requestDraw = useCallback(() => {
    if (drawTimer.current !== null) return;
    drawTimer.current = setTimeout(() => {
      drawTimer.current = null;
      const plan = latestRoute.current;
      if (!plan || !plan.preview) return;
      // The preview is newer than any reply still on the wire; that reply is not
      // allowed to pull the character back to the save it belongs to.
      syncSent.current = false;
      updateDraft(current => current ? { ...current, x: plan.preview!.x, y: plan.preview!.y, facing: plan.preview!.facing } : current);
    }, ROUTE_FRAME_MS);
  }, [updateDraft]);

  /**
   * A click route is a plan, not a walk: every step goes onto the same local draft
   * at once, so a second click replaces the first instead of queuing behind it,
   * and only the newest plan is ever sent. The first tile shows at once; the
   * server confirms the whole plan a moment later.
   */
  const syncRoute = useCallback((base: WorldView, route: { x: number; y: number }[]) => {
    const steps: WalkStep[] = [];
    let x = base.x, y = base.y;
    for (const tile of route) {
      const facing: Direction = tile.x > x ? "right" : tile.x < x ? "left" : tile.y > y ? "down" : "up";
      steps.push({ x: tile.x, y: tile.y, facing });
      x = tile.x; y = tile.y;
    }
    // Doors are handled by the server: replay the route through the rules and
    // predict a position only when it never leaves this place.
    let simulated: WorldView = base;
    let crossesDoor = false;
    for (const tile of route) {
      const result = move(simulated, dirBetween({ x: simulated.x, y: simulated.y }, tile));
      if (!result.moved || result.state.roomId !== base.roomId) { crossesDoor = true; break; }
      simulated = { ...simulated, ...result.state };
    }
    if (!crossesDoor) updateDraft({ ...base, x: simulated.x, y: simulated.y, facing: simulated.facing });
    // A newer click replaces whatever plan was still waiting to be sent.
    if (latestRoute.current) latestRoute.current.dropped = true;
    const plan: RoutePlan = { base, steps, preview: steps[0] ? { ...steps[0] } : null, dropped: false };
    latestRoute.current = plan;
    // Show the first step at once, even when the plan crosses a door.
    if (crossesDoor) requestDraw();
    // The plan joins the queue: any steps already walked are saved first, then the
    // whole route goes as its own idempotent action, sent with the revision the
    // walk actually starts from.
    enqueue(async () => {
      // The route was computed from the position shown, so the walk still waiting
      // to be saved is sent first; its answer then carries the newer revision.
      if (!(await settleWalk())) return;
      // A newer click replaced this plan while it waited; that plan is the one sent.
      if (plan.dropped) return;
      if (latestRoute.current === plan) latestRoute.current = null;
      const current = worldRef.current;
      if (!current || current.roomId !== base.roomId) return;
      // A click is sent through the same burst as keyboard steps, not as a second
      // request beside it: two senders racing for one revision is what made a
      // click just after walking come back "already updated elsewhere" and lose
      // the click.
      setBusy("walk"); setError("");
      syncSent.current = true;
      pendingWalk.current = steps.map(step => ({ ...step }));
      baseWorld.current = current;
      try {
        // The click joins the burst: a save already on the wire picks it up, and
        // this waits until nothing is left, so a busy label never lies.
        await settleWalk();
      } finally {
        if (mounted.current) setBusy(null);
      }
    });
  }, [enqueue, requestDraw, settleWalk, updateDraft]);


  /**
   * Walking to a tile several squares away steps there one square at a time, so
   * the server checks every step. The route comes from a breadth-first search over
   * the rules' own `move`, so walls and furniture are never walked through; if the
   * exact tile cannot be reached, the player walks as close as possible.
   *
   * `finalStep` appends one last step, which is how a click on a door walks you up
   * to it and then through it.
   */
  const walkTo = useCallback((target: { x: number; y: number }, finalStep?: { x: number; y: number }) => enqueue(async () => {
    // The route starts where the player actually stands, not where the last save left them.
    const current = await settleWalk().then(ok => ok ? worldRef.current : null);
    if (!current) return;
    if (current.encounter?.status === "active") {
      setNotice("遭遇中请用方向键或地图下方的按钮移动。");
      return;
    }
    const key = (p: { x: number; y: number }) => `${p.x},${p.y}`;
    const here = key({ x: current.x, y: current.y });
    if (here === key(target) && !finalStep) return;
    const distance = (p: { x: number; y: number }) => Math.abs(p.x - target.x) + Math.abs(p.y - target.y);
    // The whole place, not a fixed node budget: a region is 72×44, and a far
    // click on a long road needs a few thousand squares to find its route.
    const grid = areaOf(current.rooms.find(room => room.id === current.roomId)?.templateId ?? "");
    const limit = grid ? grid.grid[0].length * grid.grid.length : 4000;
    const parent = new Map<string, string>();
    const queue: WorldState[] = [current];
    let best: WorldState = current;
    let bestDistance = distance(current);
    for (let index = 0; index < queue.length && index < limit; index += 1) {
      const state = queue[index];
      const score = distance(state);
      if (score < bestDistance) { best = state; bestDistance = score; }
      if (score === 0) { best = state; break; }
      for (const dir of DIRS_ORDER) {
        const result = move(state, dir);
        if (!result.moved) continue;
        // A door leaves this map; it is never used as a shortcut in the search.
        if (result.state.roomId !== current.roomId) continue;
        const next = result.state, nextKey = key(next);
        if (parent.has(nextKey)) continue;
        parent.set(nextKey, key(state));
        queue.push(next);
      }
    }
    if (best === current && !finalStep) {
      // Nothing moved: say why instead of swallowing the click.
      const door = grid ? grid.doors.find(item => item.x === target.x && item.y === target.y) ?? null : null;
      const hint = door ? doorHint(current, dirBetween(current, target)) : null;
      setNotice(hint ?? "那里过不去，先走到能落脚的地方。");
      return;
    }
    if (best === current) {
      // The door tile is adjacent or already underfoot: the only step is the door.
      const adjacent = here === key(finalStep!) || Math.abs(finalStep!.x - current.x) + Math.abs(finalStep!.y - current.y) === 1;
      if (!adjacent) return;
      await syncRoute(current, [{ x: finalStep!.x, y: finalStep!.y }]);
      return;
    }
    const route: { x: number; y: number }[] = [];
    for (let node = key(best); node !== here; node = parent.get(node)!) {
      const [x, y] = node.split(",").map(Number);
      route.unshift({ x, y });
    }
    if (finalStep) route.push(finalStep);
    // The whole path is one idempotent action, so a retry never walks twice.
    await syncRoute(current, route);
  }), [enqueue, settleWalk, syncRoute]);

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
      // The move is done: drop the selection so the next click cannot repeat it.
      if (next) setSelectedObjectId(null);
    }
  }, [act, selectedObjectId]);

  /** Picking something up also clears the selection: the object is now in hand. */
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
  const createRoom = useCallback((name: string) => act("room", { kind: "room:create", name }), [act]);
  const visitRoom = useCallback((roomId: string) => act("room", { kind: "room:visit", roomId }), [act]);
  /** Lighting an anchor is a plain act: no bell, and repeating it is a no-op. */
  const lightAnchor = useCallback((anchorId: string) => act("anchor", { kind: "anchor:light", anchorId }), [act]);
  /** 跃迁 is heard: the bell and the display play only after the server accepts it. */
  const leap = useCallback((anchorId: string) => act("leap", { kind: "leap", anchorId }, { animate: "leap" }), [act]);
  const salvage = useCallback(async (objectId?: string) => {
    const next = await act("salvage", { kind: "salvage", objectId });
    if (next) setSelectedObjectId(null);
  }, [act]);
  const craftTable = useCallback(() => act("craft:table", { kind: "craft:table" }, { animate: "craft" }), [act]);
  const meal = useCallback((companionId: string) => act("meal", { kind: "meal", companionId }), [act]);
  const active = (world: WorldView) => world.encounter?.status === "active";
  // Encounter steps arrive one at a time. The guard drops a queued tap once the
  // encounter has already ended (a patrol catch retreats to the cabin), so a
  // third key press cannot reopen or misfire it after the retreat.
  const fight = useCallback((dir: Direction) => act("fight", { kind: "encounter:move", dir }, { guard: active }), [act]);
  const startFight = useCallback(() => act("encounter", { kind: "encounter:start" }, {
    guard: world => world.rooms.find(room => room.id === world.roomId)?.templateId === "station" && world.encounter?.status !== "active" && world.encounter?.status !== "won"
  }), [act]);
  // Retreating is allowed even after the last key press already ended the fight
  // (a patrol catch): the server then explains that the retreat no longer applies
  // instead of the click disappearing under a disabled button.
  const leaveFight = useCallback(() => act("encounter", { kind: "encounter:leave" }), [act]);

  // Talk joins the same queue: a reply must be sent with the newest revision,
  // including one a walk or pick just saved.
  const talk = useCallback((person: WorldPerson, content: string, actionId = createClientId()) => enqueue(async () => {
    const current = worldRef.current;
    if (!current || !content.trim()) return;
    const controller = new AbortController(); abort.current = controller;
    setBusy("talk"); setError("");
    try {
      const data = await readJson("/api/world", controller, { kind: "talk", actionId, revision: current.revision, companionId: person.id, content: content.trim() });
      if (!mounted.current || controller.signal.aborted) return;
      accept((data as { world: WorldView }).world);
      const reply = (data as { reply?: WorldReply }).reply;
      if (reply) setTalks(items => [...items, reply].slice(-8));
      setFailedTalk(previous => previous?.actionId === actionId ? null : previous);
    } catch (failure) {
      if (!controller.signal.aborted) {
        if (failure instanceof WorldUiError && failure.code === "world_conflict") await load();
        if (!mounted.current) return;
        setFailedTalk({ person, content, actionId });
        setError(failure instanceof WorldUiError ? failure.message : "人物暂时没有回应，可以重试这条消息。");
      }
    } finally { if (mounted.current && !controller.signal.aborted) setBusy(null); }
  }), [accept, enqueue, load, readJson]);

  const remember = useCallback((eventIds: string[]) => enqueue(async () => {
    const current = worldRef.current;
    if (!current || !eventIds.length) return;
    const controller = new AbortController(); abort.current = controller;
    setBusy("remember"); setError("");
    try {
      const data = await readJson("/api/world", controller, { kind: "remember", eventIds });
      if (!mounted.current || controller.signal.aborted) return;
      accept((data as { world: WorldView }).world);
      setReviewOpen(false);
      const count = (data as { memories?: number }).memories ?? 0;
      setNotice(count ? "这段经历已经记住，之后谈起时会知道它发生在这里。" : "这里还没有可记住的、有人参与的事。");
    } catch (failure) {
      if (!controller.signal.aborted) setError(failure instanceof WorldUiError ? failure.message : "还没能记住这段经历，可以稍后重试。");
    } finally { if (mounted.current && !controller.signal.aborted) setBusy(null); }
  }), [accept, enqueue, readJson]);

  return {
    userId, world, companions, busy, error, notice, talks, talkWith, reviewOpen, selectedObjectId, failedTalk,
    setNotice, setTalks, setTalkWith, setReviewOpen, setSelectedObjectId, setError,
    reload: load, walk, walkTo, awaken, chooseAbility, pick, place, learn, repair, invite, talk, remember, fight, startFight,
    leaveFight, createRoom, visitRoom, salvage, craftTable, meal, lightAnchor, leap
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
