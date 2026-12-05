"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Hammer, Move, Sparkles, Waypoints, X } from "lucide-react";
import { ROOM_ORDER, PLAZA_LAMP_STAND, doorAt, isWalkable, tileAt } from "@/lib/world/maps";
import { areaOf } from "@/lib/world/atlas";
import { currentGuideStep, doorLocked, encounterGuide, guideSteps, hasMealTable, litAnchors, placeTargetFor, visitedRooms, type Direction } from "@/lib/world/rules";
import { itemLabel, WORLD_ABILITIES, type WorldAbilityId } from "@/lib/world/types";
import { drawWorld, TILE, tileFromPointer } from "./renderer";
import { effectiveView } from "./renderer-view";
import { landmarkAt } from "./landmarks";
import { anchorAt } from "@/lib/world/anchors";
import { findActorAt, findObjectAt, stepFromKey, useWorldController } from "./use-world-controller";
import styles from "./world.module.css";

const DIRECTION_BUTTONS = [
  ["up", "上", "↑"],
  ["left", "左", "←"],
  ["down", "下", "↓"],
  ["right", "右", "→"]
] as const;

const ABILITY_ICONS = { origin: Sparkles, shift: Move, craft: Hammer, leap: Waypoints } as const;

export function WorldWorkspace({ userId }: { userId: string }) {
  const c = useWorldController(userId);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef(0);
  const worldRef = useRef(c.world);
  const selectionRef = useRef<string | null>(null);
  const [ability, setAbility] = useState<WorldAbilityId | null>(null);
  // The jump panel opens when an anchor is clicked; it is not a targeting mode.
  const [leapOpen, setLeapOpen] = useState(false);
  // A held item picked for "放下": the next click on open ground sets it down.
  const [placing, setPlacing] = useState<string | null>(null);
  const placingRef = useRef<string | null>(null);
  const [message, setMessage] = useState("");
  const [chatOpen, setChatOpen] = useState(false);
  const [roomName, setRoomName] = useState("");
  const [reviewEventIds, setReviewEventIds] = useState<string[]>([]);
  // Pixel art only stays crisp at integer multiples, so the CSS size is snapped
  // down to a whole number of device-independent scales of the backing store.
  const [pixelScale, setPixelScale] = useState(3);
  useEffect(() => { worldRef.current = c.world; }, [c.world]);
  useEffect(() => { selectionRef.current = c.selectedObjectId; }, [c.selectedObjectId]);
  useEffect(() => { placingRef.current = placing; }, [placing]);

  const room = c.world?.rooms.find(r => r.id === c.world?.roomId);
  const template = room ? areaOf(room.templateId) : null;
  const gridWidth = template?.grid[0].length ?? 10;
  const gridHeight = template?.grid.length ?? 9;
  // The canvas is the viewport, never the whole place: a room fits inside it
  // exactly, and a region scrolls under a camera that follows the player.
  const view = effectiveView(gridWidth, gridHeight);
  const hasWorld = Boolean(c.world);

  // The canvas only exists once the world has loaded, so measure after that. The
  // stage — not the canvas — sets the available width: the canvas is what we size.
  useEffect(() => {
    if (!hasWorld) return;
    const snap = () => {
      const stage = canvasRef.current?.parentElement;
      const width = stage?.clientWidth ?? 0;
      if (!width) return;
      setPixelScale(Math.max(1, Math.floor(width / (view.cols * TILE))));
    };
    snap();
    window.addEventListener("resize", snap);
    return () => window.removeEventListener("resize", snap);
  }, [hasWorld, view.cols]);

  /**
   * One animation frame loop draws water ripples and the walking pose. It reads the
   * latest world from a ref so moving the character never restarts the loop.
   * Re-subscribes once the world exists: the canvas is not mounted while loading.
   */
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
        const armed = placingRef.current;
        drawWorld(ctx, world, canvas.width, canvas.height, reduced ? 0 : frameRef.current, selectionRef.current, {
          // Only ring the spot when the armed item has exactly one legal home.
          placeTarget: armed ? placeTargetFor(world, armed) : null
        });
      }
      frameRef.current += 1;
      raf = window.requestAnimationFrame(paint);
    };
    raf = window.requestAnimationFrame(paint);
    return () => window.cancelAnimationFrame(raf);
  }, [hasWorld]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      const dir = stepFromKey(event.key);
      if (!dir) return;
      event.preventDefault();
      if (c.world?.encounter?.status === "active") void c.fight(dir); else c.walk(dir);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [c]);

  const world = c.world;
  if (!world) {
    return <main className={styles.page}>
      <nav className={styles.nav}><Link href="/"><ArrowLeft size={16} />返回</Link></nav>
      {c.busy ? <p role="status">正在走进终焉之地…</p> : <div className={styles.error}>
        <span role="alert">{c.error || "像素世界暂时没有加载出来。"}</span>
        <button onClick={() => void c.reload()}>重新读取</button>
      </div>}
    </main>;
  }

  const roomForUi = world.rooms.find(r => r.id === world.roomId);
  const templateForUi = roomForUi ? areaOf(roomForUi.templateId) : null;
  const actorAtPlayer = findActorAt(world, { x: world.x, y: world.y });
  const personAtPlayer = actorAtPlayer ? c.companions.find(p => p.id === actorAtPlayer.companionId) ?? null : null;
  const selected = world.objects.find(o => o.id === c.selectedObjectId) ?? null;
  const presentPeople = c.companions.filter(p => world.actors.some(a => a.roomId === world.roomId && a.companionId === p.id));
  const recentEvents = world.events.filter(e => e.roomId === world.roomId).slice(-6).reverse();
  const encounter = world.encounter?.status === "active" ? world.encounter : null;
  const player = encounter ?? world;
  const patrol = encounter ? encounterGuide(encounter) : null;
  const homeRooms = world.rooms.filter(item => item.templateId === "room");
  const canSetTable = hasMealTable(world);
  const reviewEvents = recentEvents.filter(event => event.companionIds?.length && !world.rememberedEventIds.includes(event.id));
  const guide = currentGuideStep(world);
  const guideDone = guideSteps(world).filter(step => step.done).length;
  const places = visitedRooms(world);
  const lit = litAnchors(world);

  function canvasPoint(clientX: number, clientY: number) {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const style = window.getComputedStyle(canvas);
    const borderX = parseFloat(style.borderLeftWidth) || 0;
    const borderY = parseFloat(style.borderTopWidth) || 0;
    // The bitmap maps onto the content box, which excludes the 1px frame.
    const scaleX = canvas.width / (rect.width - borderX * 2);
    const scaleY = canvas.height / (rect.height - borderY * 2);
    return tileFromPointer(world!, canvas.width, canvas.height, (clientX - rect.left - borderX) * scaleX, (clientY - rect.top - borderY) * scaleY);
  }

  async function click(clientX: number, clientY: number) {
    const tile = canvasPoint(clientX, clientY);
    if (!tile) return;
    // "放下" is armed: the next click on a legal tile puts the held item there.
    if (placing) {
      const itemId = placing;
      const spot = placeTargetFor(world!, itemId);
      // A lamp belongs on the plaza's stand and nowhere else, so only that tile takes it.
      if (spot && (tile.x !== spot.x || tile.y !== spot.y)) {
        c.setNotice(`把${itemLabel(itemId)}放到广场中央的灯座上。`);
        return;
      }
      setPlacing(null);
      const next = await c.place(itemId, tile.x, tile.y);
      if (!next) setPlacing(itemId);
      return;
    }
    const actor = findActorAt(world!, tile);
    if (actor) {
      const person = c.companions.find(p => p.id === actor.companionId);
      if (person) { c.setTalkWith(person); setChatOpen(true); c.setSelectedObjectId(null); return; }
    }
    // A door is walked to and then through, as one action; a working resonance is
    // never spent on the door itself.
    const door = template ? doorAt(template, tile.x, tile.y) : null;
    if (door) {
      const locked = doorLocked(world!, door);
      if (locked) { c.setNotice(locked); return; }
      c.setSelectedObjectId(null);
      c.walkTo(tile, tile);
      return;
    }
    if (ability === "origin") { await c.chooseAbility("origin", tile); return; }
    // A teleport anchor answers before anything else on its tile: light it if you
    // stand next to it, otherwise point you at the jump panel.
    const anchor = template ? anchorAt(template.id, tile.x, tile.y) : null;
    if (anchor) {
      c.setSelectedObjectId(null);
      if (world!.anchors.includes(anchor.id)) { setLeapOpen(true); c.setNotice(`「${anchor.name}」已经点亮，在「跃迁」里选一个锚点过去。`); return; }
      const reach = Math.abs(anchor.x - world!.x) + Math.abs(anchor.y - world!.y);
      if (reach > 1) { c.setNotice("走近一点才看得清这座锚点。"); return; }
      await c.lightAnchor(anchor.id);
      return;
    }
    const object = findObjectAt(world!, tile);
    if (ability === "shift") {
      // First click chooses what to move, the second chooses where it goes.
      if (object) { c.setSelectedObjectId(object.id); return; }
      if (c.selectedObjectId) { await c.chooseAbility("shift", tile); return; }
      c.setNotice("挪移：先点一个想移动的物件，再点它要去的地方。");
      return;
    }
    if (object) { c.setSelectedObjectId(object.id); return; }
    // The stand is scenery, not a landmark, so without a word of its own a click
    // on it was just a patch of road: always answer, and say what it wants.
    if (template?.id === "plaza" && tile.x === PLAZA_LAMP_STAND.x && tile.y === PLAZA_LAMP_STAND.y) {
      c.setSelectedObjectId(null);
      const ready = (world!.inventory.fixed_lamp ?? 0) > 0;
      c.setNotice(ready
        ? "广场中央的灯座。在「手上」点修好的灯的「放下」，再点这里。"
        : "广场中央的灯座，空着。北面的山门要有灯放上去才推得开。");
      return;
    }
    // Scenery you can look at: landmarks answer with one line, no state change.
    const landmark = template ? landmarkAt(template.id, tile.x, tile.y) : null;
    if (landmark) { c.setSelectedObjectId(null); c.setNotice(landmark.look); return; }
    c.setSelectedObjectId(null);
    // An empty tile is where you want to stand: walk there step by step. Walls,
    // water and furniture stay decorative targets, never a half-finished walk.
    const kind = template ? tileAt(template, tile.x, tile.y) : "void";
    if (!isWalkable(kind)) return;
    if (world!.x !== tile.x || world!.y !== tile.y) c.walkTo(tile);
  }

  async function sendTalk() {
    const person = c.talkWith ?? personAtPlayer;
    if (!person || !message.trim()) return;
    const text = message.trim();
    setMessage("");
    await c.talk(person, text);
  }

  function toggleAbility(id: WorldAbilityId) {
    if (!world!.abilities.includes(id)) { void c.awaken(id); return; }
    setAbility(current => current === id ? null : id);
  }

  /**
   * One link of the walk is sent on its own, so a keyboard step still lands even
   * when a patrol catches it; the buttons are never disabled mid-save.
   */
  function moveOnce(dir: Direction) {
    if (encounter) void c.fight(dir);
    else c.walk(dir);
  }

  return <main className={styles.page} data-guide="world-workspace">
    <nav className={styles.nav}>
      <Link href="/"><ArrowLeft size={16} />返回聊天</Link>
      <Link href="/scenes">文字场景</Link>
      <span className={styles.place}>{roomForUi?.name ?? "终焉之地"} · 第 {world.revision} 版</span>
    </nav>

    <section className={styles.journey} aria-label="终焉之地的路">
      <ol>
        {ROOM_ORDER.map((id, index) => {
          const visited = places.some(p => p.id === id);
          const current = templateForUi?.id === id;
          return <li key={id} data-visited={visited} data-current={current} data-guide={current ? "world-place-current" : undefined}>
            <span className={styles.journeyIndex}>{index + 1}</span>
            <strong>{areaOf(id)?.name ?? id}</strong>
            <small>{visited ? "走过了" : areaOf(id)?.tease ?? ""}</small>
          </li>;
        })}
      </ol>
    </section>

    {guide && <section className={styles.guide} aria-label="下一步" data-guide-id={guide.id}>
      <div className={styles.guideHead}>
        <span>下一步 · {guideDone}/{guideSteps(world).length}</span>
        <strong>{guide.title}</strong>
      </div>
      <p>{guide.hint}</p>
      {world.objects.some(o => o.itemId === "broken_lamp" && o.roomId === world.roomId) && <p className={styles.hint}>坏灯在发光，点它会告诉你下一步。</p>}
    </section>}

    <div className={styles.board}>
      <section className={styles.stage}>
        <canvas
          ref={canvasRef}
          width={view.cols * TILE}
          height={view.rows * TILE}
          data-view={`${view.cols},${view.rows}`}
          style={{ width: `${view.cols * TILE * pixelScale}px`, height: `${view.rows * TILE * pixelScale}px` }}
          className={styles.canvas}
          aria-label={`${roomForUi?.name ?? "像素地图"}，你在第 ${player.x} 列第 ${player.y} 行`}
          onClick={event => void click(event.clientX, event.clientY)}
        />
        <p className={styles.hint}>点地面走过去，点门进出，点物件查看，点这里的人说话。</p>
        {templateForUi && <ul className={styles.doors} aria-label="这里的门">{templateForUi.doors.map(door => {
          const lockedHint = doorLocked(world!, door);
          return <li key={`${door.x}-${door.y}`}><button onClick={() => {
            if (lockedHint) { c.setNotice(lockedHint); return; }
            c.walkTo({ x: door.x, y: door.y }, { x: door.x, y: door.y });
          }} data-door-to={door.to} data-locked={lockedHint !== null}>
            {areaOf(door.to)?.name ?? "远处"}{lockedHint ? "（上锁）" : ""}
          </button></li>;
        })}</ul>}
        <div className={styles.pad} aria-label="移动">
          {DIRECTION_BUTTONS.map(([dir, label, glyph]) =>
            <button key={dir} className={styles[dir]} aria-label={label} onClick={() => moveOnce(dir)}>{glyph}</button>
          )}
        </div>
      </section>

      <aside className={styles.side}>
        {(templateForUi?.id === "cabin" || templateForUi?.id === "room") && <section aria-label="家园">
          <h2>家园</h2>
          {homeRooms.length > 0 && <div className={styles.row}>{homeRooms.map(item =>
            <button key={item.id} disabled={Boolean(c.busy) || item.id === world.roomId} onClick={() => void c.visitRoom(item.id)}>{item.name}</button>
          )}</div>}
          {templateForUi.id === "cabin" ? <form className={styles.composer} onSubmit={async event => {
            event.preventDefault();
            if (await c.createRoom(roomName)) setRoomName("");
          }}>
            <label htmlFor="world-room-name">新房间的名字</label>
            <input id="world-room-name" maxLength={32} value={roomName} onChange={event => setRoomName(event.target.value)} />
            <button disabled={Boolean(c.busy) || !roomName.trim()}>开辟房间</button>
          </form> : <div className={styles.composer}>
            <button type="button" disabled={Boolean(c.busy) || !world.abilities.includes("craft") || !world.recipes.includes("table") || !world.inventory.timber} onClick={() => void c.craftTable()}>用巧物制作木桌</button>
            {!canSetTable && <p className={styles.hint}>在旧车站回收木料和图样。做好木桌并放下，就可以请人来吃饭。</p>}
          </div>}
        </section>}
        <section aria-label="回响">
          <h2>回响</h2>
          <div className={styles.abilities}>
            {(Object.keys(ABILITY_ICONS) as WorldAbilityId[]).map(id => {
              const Icon = ABILITY_ICONS[id];
              const awake = world.abilities.includes(id);
              return <button key={id} className={styles.ability} data-awake={awake} data-active={ability === id}
                onClick={() => toggleAbility(id)}
                title={awake ? "选用这条回响" : "尚未觉醒，发动试试"}>
                <Icon size={16} aria-hidden="true" />
                <span>{WORLD_ABILITIES[id].name}</span>
                <small>{awake ? WORLD_ABILITIES[id].description : "未觉醒"}</small>
              </button>;
            })}
          </div>
          {ability && <p className={styles.hint} role="status">{ability === "origin" ? "点地图上一块空地，造一块石头。" : c.selectedObjectId ? `已选中${itemLabel(world.objects.find(o => o.id === c.selectedObjectId)?.itemId ?? "")}，再点它要去的地方。` : "先点一个物件，再点它要去的地方。"}</p>}
        </section>

        <section aria-label="跃迁">
          <h2>跃迁</h2>
          {!world.abilities.includes("leap") ? <p className={styles.hint}>先在上面的「回响」里觉醒「跃迁」。点亮过的锚点会在这里列出来。</p>
            : lit.length === 0 ? <p className={styles.hint}>还没有点亮任何锚点。在旧城环里走到锚点跟前，点一下就能点亮。</p>
              : <>
                {!leapOpen && <p className={styles.hint}>已经点亮 {lit.length} 座锚点。</p>}
                <div className={styles.row}>
                  {lit.map(anchor => {
                    const here = world.rooms.find(room => room.id === world.roomId)?.templateId === anchor.templateId &&
                      Math.abs(anchor.x - world.x) + Math.abs(anchor.y - world.y) <= 1;
                    return <button key={anchor.id} disabled={Boolean(c.busy) || here} data-anchor={anchor.id}
                      title={here ? "你已经在这里" : `跃迁到${anchor.name}`}
                      onClick={() => void c.leap(anchor.id)}>
                      {anchor.name}<small>{anchor.where}</small>
                    </button>;
                  })}
                </div>
                {leapOpen && <p className={styles.hint}>点一个已点亮的锚点，跃迁过去。</p>}
              </>}
        </section>

        <section aria-label="手上的东西">
          <h2>手上</h2>
          <ul className={styles.inventory}>
            {Object.entries(world.inventory).filter(([, count]) => count > 0).map(([id, count]) =>
              <li key={id} className={styles.row}>
                {id === "broken_lamp" ? <button onClick={() => void c.repair(world.objects.find(o => o.itemId === "broken_lamp" && o.roomId === world.roomId)?.id ?? "")}>
                  {itemLabel(id)} × {count}
                </button> : <>
                  <span className={styles.held}>{itemLabel(id)} × {count}</span>
                  {id === "crate" && templateForUi?.id === "station" && <button disabled={Boolean(c.busy)} onClick={() => void c.salvage()}>拆出旧木料</button>}
                  {id !== "timber" && <button disabled={Boolean(c.busy)} data-place={id} data-armed={placing === id}
                    onClick={() => setPlacing(current => current === id ? null : id)}>
                    {placing === id ? "取消放下" : "放下"}
                  </button>}
                </>}
              </li>
            )}
            {!Object.keys(world.inventory).some(id => (world.inventory[id] ?? 0) > 0) && <li className={styles.empty}>还没捡起什么。</li>}
          </ul>
          {placing && <p className={styles.hint} role="status">
            {placeTargetFor(world, placing) ? `点广场中央的灯座，把${itemLabel(placing)}放上去。` : `点地图上一块空地，把${itemLabel(placing)}放下。`}
          </p>}
        </section>

        {selected && <section aria-label="选中的物件" className={styles.selected}>
          <h2>{itemLabel(selected.itemId)}</h2>
          <p>位于 {selected.x}, {selected.y}</p>
          <div className={styles.row}>
            <button disabled={Boolean(c.busy)} onClick={() => void c.pick(selected.id)}>收进手上</button>
            {selected.itemId === "broken_lamp" && <button disabled={Boolean(c.busy)} onClick={() => void c.learn()}>看懂它的结构</button>}
            {selected.itemId === "broken_lamp" && <button disabled={Boolean(c.busy)} onClick={() => void c.repair(selected.id)}>修好它</button>}
            {selected.itemId === "crate" && templateForUi?.id === "station" && <button disabled={Boolean(c.busy)} onClick={() => void c.salvage(selected.id)}>查看图样并回收旧木料</button>}
          </div>
        </section>}

        <section aria-label="这里的人">
          <h2>这里的人</h2>
          {presentPeople.length ? <ul className={styles.people}>{presentPeople.map(person =>
            <li key={person.id}><button onClick={() => { c.setTalkWith(person); setChatOpen(true); }}>{person.name}</button>
              {canSetTable && <button disabled={Boolean(c.busy)} onClick={async () => {
                if (await c.meal(person.id)) c.setNotice(`你和${person.name}在木桌旁一起吃了饭。`);
              }}>和{person.name}一起吃饭</button>}</li>
          )}</ul> : <p className={styles.hint}>还没有人在这里。可以邀约一位已经创造的人物。</p>}
          <div className={styles.row}>{c.companions.filter(p => !presentPeople.some(x => x.id === p.id)).slice(0, 3).map(person =>
            <button key={person.id} disabled={Boolean(c.busy)} onClick={() => void c.invite(person.id)}>邀约 {person.name}</button>
          )}</div>
        </section>

        {(templateForUi?.id === "station" || (templateForUi?.id === "cabin" && world.encounter?.status === "lost")) && <section aria-label="遭遇">
          <h2>旧车站的夜</h2>
          {encounter && patrol ? <>
            <p>第 {encounter.turn} 步 / {patrol.limit} 步{encounter.carrying ? "，带灯返回蓝框。" : "，到金框处取灯。"}</p>
            <p className={styles.hint}>红色方块是巡逻机关，红框是它下一步要去的格子（第 {patrol.next.x} 列第 {patrol.next.y} 行）。每走一步，机关也会移动。</p>
            <ul className={styles.log}>{encounter.log.slice(-4).map((line, index) => <li key={index}>{line}</li>)}</ul>
            <p className={styles.hint}>用原物的石块或挪移的桥板过水沟。用方向键或地图下方的按钮移动。</p>
            <button disabled={Boolean(c.busy)} onClick={() => void c.leaveFight()}>撤回起始小屋</button>
          </> : world.encounter?.status === "won" ? <p className={styles.hint}>你已经从这里带回了灯。</p>
            : <>
              {world.encounter?.status === "lost" && <p role="status">{world.encounter.log.at(-1)}</p>}
              {templateForUi?.id === "station" && <button disabled={Boolean(c.busy)} onClick={() => void c.startFight()}>摸黑进去，把那盏灯带出来</button>}
            </>}
        </section>}

        <section aria-label="最近发生">
          <h2>最近发生</h2>
          <ul className={styles.log}>{recentEvents.map(event => <li key={event.id}>{event.text}</li>)}</ul>
          <button disabled={Boolean(c.busy)} onClick={() => {
            setReviewEventIds(reviewEvents.map(event => event.id));
            c.setReviewOpen(true);
          }}>回顾并选择记住</button>
        </section>
      </aside>
    </div>

    {c.error && <div className={styles.error} role="alert">{c.error}<button onClick={() => void c.reload()}>重新读取</button></div>}
    {c.notice && <p className={styles.notice} role="status">{c.notice}<button onClick={() => c.setNotice("")}>知道了</button></p>}

    {(chatOpen || c.talkWith) && <div className={styles.dialog} role="dialog" aria-modal="true" aria-label="和人物说话">
      <header>
        <h2>{c.talkWith?.name ?? personAtPlayer?.name ?? "这里的人"}</h2>
        <button aria-label="关闭" onClick={() => { setChatOpen(false); c.setTalkWith(null); }}><X size={18} /></button>
      </header>
      <p className={styles.hint}>先走近对方，或在「这里的人」里选一位。每句话会让对方回应一次。</p>
      {c.talks.length > 0 && <ul className={styles.talks}>{c.talks.map((talk, index) => <li key={index}><strong>{talk.name}</strong>{talk.content}</li>)}</ul>}
      <div className={styles.composer}>
        {c.failedTalk && c.failedTalk.person.id === c.talkWith?.id && <>
          <p className={styles.hint}>等待回应：{c.failedTalk.content}</p>
          <button disabled={Boolean(c.busy)} onClick={() => {
            const turn = c.failedTalk;
            if (turn) void c.talk(turn.person, turn.content, turn.actionId);
          }}>重试这条消息</button>
        </>}
        <textarea aria-label="想说的话或想做的事" value={message} maxLength={500} onChange={event => setMessage(event.target.value)} />
        <button disabled={Boolean(c.busy) || !message.trim()} onClick={() => void sendTalk()}>{c.busy === "talk" ? "正在回应…" : "说出去"}</button>
      </div>
    </div>}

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
