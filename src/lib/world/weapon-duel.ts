export const WEAPON_DUEL_CARD_NAMES = {
  knife: "刀", staff: "棍", rope: "绳", stone: "石", shield: "木盾", life: "生牌 · JOKER", death: "死牌"
} as const;

export type WeaponDuelKind = keyof typeof WEAPON_DUEL_CARD_NAMES;
export type WeaponDuelSide = "red" | "blue";
export type WeaponDuelRole = "solo" | "strategist" | "fighter";
export type WeaponDuelCard = { id: string; kind: WeaponDuelKind };
export type WeaponDuelAction =
  | { type: "move"; target: number }
  | { type: "aim"; target: number }
  | { type: "push"; target: number; destination: number }
  | { type: "guard" | "recover" | "drop" | "use" }
  | { type: "pick"; item: string };
export type WeaponDuelCommand =
  | { type: "play"; card: string; discard?: string[] }
  | { type: "act"; action: WeaponDuelAction }
  | { type: "ready"; role?: Exclude<WeaponDuelRole, "solo"> }
  | { type: "restart"; tutorial?: boolean };

type Phase = "plan" | "fight" | "meeting" | "finished";
type Outcome = "win" | "loss" | "double" | "unresolved";
type ExitReason = "stamina" | "recovery";
type SideState = { position: number; stamina: number; holding: string | null; returned: boolean };
type Item = WeaponDuelCard & {
  owner: WeaponDuelSide;
  location: "held" | "ground" | "returned";
  holder: WeaponDuelSide | null;
  position: number | null;
  used: boolean;
};
export type WeaponDuelVisibleItem = Omit<Item, "kind"> & { kind: WeaponDuelKind | "concealed" };
export type WeaponDuelState = {
  revision: number;
  seed: number;
  tutorial: boolean;
  round: number;
  phase: Phase;
  beat: number;
  deck: WeaponDuelCard[];
  hands: Record<WeaponDuelSide, WeaponDuelCard[]>;
  sides: Record<WeaponDuelSide, SideState>;
  items: Item[];
  meetingReady: boolean;
  meetingSide: WeaponDuelSide | null;
  meetingRoles: Exclude<WeaponDuelRole, "solo">[];
  history: string[];
  outcome: Outcome | null;
  reasons: Record<WeaponDuelSide, ExitReason[]>;
};

export type WeaponDuelView = Pick<WeaponDuelState,
  "revision" | "tutorial" | "round" | "phase" | "beat" | "sides" | "history" | "outcome" | "reasons" | "meetingReady"
> & { hand: WeaponDuelCard[]; opponentHandSize: number; items: WeaponDuelVisibleItem[]; legalActions: WeaponDuelAction[] };

export class WeaponDuelError extends Error {}
const SIDES = ["red", "blue"] as const;
const SIDE_NAME = { red: "红方", blue: "蓝方" };
const START = { red: 2, blue: 3 };
const DECK_COUNTS: Record<WeaponDuelKind, number> = { rope: 7, stone: 5, staff: 4, shield: 3, knife: 2, life: 2, death: 1 };
const GUARD = { type: "guard" } as const;
const OTHER = { red: "blue", blue: "red" } as const;
const cellName = (position: number) => `${position < 6 ? "近侧" : "远侧"}${position % 6 + 1}格`;
const isCell = (position: number) => Number.isInteger(position) && position >= 0 && position < 12;
const distance = (a: number, b: number) => Math.abs(a % 6 - b % 6) + Math.abs(Math.floor(a / 6) - Math.floor(b / 6));
const atHome = (side: WeaponDuelSide, position: number) => side === "red" ? position % 6 < 3 : position % 6 >= 3;
const neighbors = (position: number) => Array.from({ length: 12 }, (_, cell) => cell).filter(cell => distance(position, cell) === 1);
const itemName = (item: Item) => item.kind === "life" && !item.used ? "暗面道具" : WEAPON_DUEL_CARD_NAMES[item.kind];
const heldItem = (state: WeaponDuelState, side: WeaponDuelSide) => state.items.find(item => item.id === state.sides[side].holding);
const record = (state: WeaponDuelState, ...lines: string[]) => { state.history = [...state.history, ...lines].slice(-72); };

// Each new deal is independent. Card identifiers are assigned after shuffling.
export function createWeaponDuel(seed: number, tutorial = false): WeaponDuelState {
  const kinds = Object.entries(DECK_COUNTS).flatMap(([kind, count]) => Array<WeaponDuelKind>(count).fill(kind as WeaponDuelKind));
  let nextSeed = seed >>> 0;
  for (let index = kinds.length - 1; index > 0; index--) {
    nextSeed = (Math.imul(nextSeed, 1664525) + 1013904223) >>> 0;
    const other = Math.floor(nextSeed / 0x100000000 * (index + 1));
    [kinds[index], kinds[other]] = [kinds[other], kinds[index]];
  }
  if (tutorial) {
    const rope = kinds.indexOf("rope");
    [kinds[0], kinds[rope]] = [kinds[rope], kinds[0]];
    const stone = kinds.indexOf("stone");
    [kinds[5], kinds[stone]] = [kinds[stone], kinds[5]];
  }
  const cards = kinds.map((kind, index) => ({ id: `c${index}`, kind }));
  return {
    revision: 0, seed: seed >>> 0, tutorial, round: 1, phase: "plan", beat: 1, deck: cards.slice(10),
    hands: { red: cards.slice(0, 5), blue: cards.slice(5, 10) },
    sides: {
      red: { position: START.red, stamina: 3, holding: null, returned: false },
      blue: { position: START.blue, stamina: 3, holding: null, returned: false }
    },
    items: [], meetingReady: false, meetingSide: null, meetingRoles: [], outcome: null,
    history: [tutorial ? "练习局 · 试着带绳开局，观察蓝方掷石后如何回收。" : "酉鸡发下手牌。各队从手中暗扣一张。"],
    reasons: { red: [], blue: [] }
  };
}

function inRange(kind: WeaponDuelKind, origin: number, target: number): boolean {
  const gap = distance(origin, target);
  if (kind === "stone") return gap >= 1 && gap <= 2;
  if (kind === "staff") return gap >= 1 && gap <= 2 && Math.floor(origin / 6) === Math.floor(target / 6);
  return (kind === "rope" || kind === "knife") && gap === 1;
}

function canReachGroundItem(item: Item, position: number): boolean {
  return item.location === "ground" && item.position !== null
    && distance(item.position, position) <= (item.kind === "stone" ? 1 : 0);
}

function legalActions(state: WeaponDuelState, side: WeaponDuelSide): WeaponDuelAction[] {
  if (state.phase !== "fight") return [];
  const piece = state.sides[side];
  const actions: WeaponDuelAction[] = [GUARD, ...neighbors(piece.position).map(target => ({ type: "move" as const, target }))];
  const item = heldItem(state, side);
  if (!item) {
    for (const item of state.items) {
      if (canReachGroundItem(item, piece.position)) actions.push({ type: "pick", item: item.id });
    }
    return actions;
  }
  actions.push({ type: "drop" });
  if (item.owner !== side) return actions;
  if (atHome(side, piece.position)) actions.push({ type: "recover" });
  if (!item.used) {
    if (item.kind === "shield" || item.kind === "life") actions.push({ type: "use" });
    for (let target = 0; target < 12; target++) {
      if (!inRange(item.kind, piece.position, target)) continue;
      if (item.kind === "staff") {
        for (const destination of neighbors(target)) {
          if (destination !== piece.position) actions.push({ type: "push", target, destination });
        }
      } else {
        actions.push({ type: "aim", target });
      }
    }
  }
  return actions;
}

function matchesAction(left: WeaponDuelAction, right: WeaponDuelAction) {
  if (left.type !== right.type) return false;
  if (left.type === "push") return right.type === "push" && left.target === right.target && left.destination === right.destination;
  if ("target" in left) return "target" in right && left.target === right.target;
  if ("item" in left) return "item" in right && left.item === right.item;
  return true;
}

function placeOnGround(state: WeaponDuelState, side: WeaponDuelSide, item: Item, position: number) {
  state.sides[side].holding = null;
  Object.assign(item, { location: "ground", holder: null, position });
}

function nextPlan(state: WeaponDuelState) {
  state.meetingReady = false;
  state.meetingRoles = [];
  state.meetingSide = null;
  if (SIDES.some(side => !state.hands[side].some(card => card.kind !== "death" || state.hands[side].length >= 3))) {
    state.phase = "finished";
    state.outcome = "unresolved";
    record(state, "双方已无法再各出一张牌，酉鸡判此局未决。");
    return;
  }
  state.round++;
  state.beat = 1;
  state.phase = "plan";
}

function completeBeat(state: WeaponDuelState) {
  for (const side of SIDES) {
    const piece = state.sides[side];
    if (piece.stamina === 0) state.reasons[side].push("stamina");
    if (state.beat === 3 && !piece.returned) state.reasons[side].push("recovery");
  }
  const [redOut, blueOut] = SIDES.map(side => state.reasons[side].length > 0);
  if (redOut || blueOut) {
    state.phase = "finished";
    state.outcome = redOut && blueOut ? "double" : blueOut ? "win" : "loss";
    for (const side of SIDES) {
      const reasons = state.reasons[side].map(reason => reason === "stamina" ? "耐力耗尽" : "三拍内未完成回收");
      if (reasons.length) record(state, `${SIDE_NAME[side]}${reasons.join("、")}，酉鸡判出局。`);
    }
    return;
  }
  if (state.beat < 3) {
    state.beat++;
    return;
  }
  if (state.deck.length >= 2) {
    for (const side of SIDES) state.hands[side].push(state.deck.shift()!);
  }
  record(state, "双方均已回收。酉鸡允许下一轮出牌。");
  nextPlan(state);
}

/** Settle both locked actions together. The inputs and previous state remain unchanged. */
export function resolveWeaponDuelBeat(previous: WeaponDuelState, red: WeaponDuelAction, blue: WeaponDuelAction): WeaponDuelState {
  const chosen = { red, blue };
  for (const side of SIDES) {
    if (!legalActions(previous, side).some(candidate => matchesAction(candidate, chosen[side]))) {
      throw new WeaponDuelError("当前站位无法执行这个动作。");
    }
  }
  const state = structuredClone(previous);
  const events: string[] = [];
  const tied = { red: false, blue: false };
  const guard = { red: red.type === "guard" ? 1 : 0, blue: blue.type === "guard" ? 1 : 0 };
  const shield = { red: false, blue: false };
  const origins = { red: state.sides.red.position, blue: state.sides.blue.position };
  const moves = {
    red: red.type === "move" ? red.target : origins.red,
    blue: blue.type === "move" ? blue.target : origins.blue
  };

  for (const side of SIDES) {
    if (chosen[side].type !== "use") continue;
    const item = heldItem(state, side)!;
    item.used = true;
    shield[side] = item.kind === "shield";
    events.push(shield[side] ? `${SIDE_NAME[side]}撑起木盾。` : `${SIDE_NAME[side]}亮出 JOKER，原来是件玩具。`);
  }

  if (moves.red === moves.blue || (moves.red === origins.blue && moves.blue === origins.red)) {
    events.push("两人的去路相撞，均留在原格。");
  } else {
    for (const side of SIDES) {
      state.sides[side].position = moves[side];
      if (moves[side] !== origins[side]) events.push(`${SIDE_NAME[side]}走到${cellName(moves[side])}。`);
    }
  }

  const displacements = { red: state.sides.red.position, blue: state.sides.blue.position };
  const pendingPushes: { opponent: WeaponDuelSide; destination: number; label: string }[] = [];
  for (const side of SIDES) {
    const action = chosen[side];
    if (action.type !== "aim" && action.type !== "push") continue;
    const opponent = OTHER[side];
    const item = heldItem(state, side)!;
    const { target } = action;
    const hit = target === state.sides[opponent].position;
    const label = `${SIDE_NAME[side]}对${cellName(target)}使用${itemName(item)}`;
    item.used = true;
    if (item.kind === "stone") placeOnGround(state, side, item, target);
    if (!hit) {
      events.push(`${label}，落空${item.kind === "stone" ? "，石落在目标格" : ""}。`);
      continue;
    }
    if (item.kind === "rope") {
      tied[opponent] = true;
      events.push(`${label}，对手本拍无法拾取。`);
    } else if (action.type === "push") {
      if (shield[opponent]) {
        events.push(`${label}，对手用木盾挡住了推动。`);
      } else if (action.destination === state.sides[side].position) {
        events.push(`${label}，落点被占，无法推动。`);
      } else {
        displacements[opponent] = action.destination;
        pendingPushes.push({ opponent, destination: action.destination, label });
      }
    } else {
      const protectedNow = shield[opponent] || guard[opponent] > 0;
      if (guard[opponent] > 0) guard[opponent]--;
      if (!protectedNow) state.sides[opponent].stamina = Math.max(0, state.sides[opponent].stamina - 1);
      events.push(`${label}，${protectedNow ? "对手挡住了" : "对手减少一点耐力"}${item.kind === "stone" ? "，石落在目标格" : ""}。`);
    }
  }
  const pushCollision = displacements.red === displacements.blue;
  for (const { opponent, destination, label } of pendingPushes) {
    if (!pushCollision) state.sides[opponent].position = destination;
    events.push(`${label}，${pushCollision ? "双方被推向同一格，均留在原地" : `将对手推至${cellName(destination)}`}。`);
  }

  // Evaluate reach for both players before moving any item into a hand.
  const pickup = (side: WeaponDuelSide) => {
    const action = chosen[side];
    if (action.type !== "pick" || tied[side]) return undefined;
    return state.items.find(item => item.id === action.item && canReachGroundItem(item, state.sides[side].position));
  };
  const pickups = { red: pickup("red"), blue: pickup("blue") };
  for (const side of SIDES) {
    const action = chosen[side];
    const piece = state.sides[side];
    const item = heldItem(state, side);
    if (action.type === "drop" && item) {
      placeOnGround(state, side, item, piece.position);
      events.push(`${SIDE_NAME[side]}把${itemName(item)}放在${cellName(piece.position)}。`);
    } else if (action.type === "pick") {
      const ground = pickups[side];
      if (ground && ground === pickups[OTHER[side]] && ground.owner !== side) {
        events.push(`${SIDE_NAME[side]}也伸手去捡，${SIDE_NAME[ground.owner]}先拿回了自己的${itemName(ground)}。`);
      } else if (ground) {
        Object.assign(ground, { location: "held", holder: side, position: null });
        piece.holding = ground.id;
        events.push(`${SIDE_NAME[side]}拾起${SIDE_NAME[ground.owner]}的${itemName(ground)}。`);
      } else {
        events.push(`${SIDE_NAME[side]}未能拾取，${tied[side] ? "当拍被绳拦住" : "道具已超出拾取范围"}。`);
      }
    } else if (action.type === "recover" && item) {
      if (atHome(side, piece.position)) {
        Object.assign(item, { location: "returned", holder: null, position: null });
        piece.holding = null;
        piece.returned = true;
        events.push(`${SIDE_NAME[side]}完成回收。`);
      } else {
        events.push(`${SIDE_NAME[side]}离开了己方回收区，归还失败。`);
      }
    } else if (action.type === "guard") {
      events.push(`${SIDE_NAME[side]}守位。`);
    }
  }
  record(state, `第 ${state.round} 轮 · 第 ${state.beat} 拍　${events.join("")}`);
  completeBeat(state);
  return state;
}

function cpuSelectCard(state: WeaponDuelState) {
  const cards = state.hands.blue.filter(card => card.kind !== "death" || state.hands.blue.length >= 3);
  if (state.tutorial && state.round === 1) return cards.find(card => card.kind === "stone")!;
  return cards[(state.seed % 23 + state.round * 7 + state.sides.blue.stamina) % cards.length];
}

/** Called before applying the player's command. Depends only on public position, items, and prior beats. */
function cpuSelectAction(state: WeaponDuelState): WeaponDuelAction {
  const actions = legalActions(state, "blue");
  const act = (type: WeaponDuelAction["type"]) => actions.find(action => action.type === type);
  const moveTo = (target: number) => actions.find(action => action.type === "move" && action.target === target);
  const aimAt = (target: number) => actions.find(action => action.type === "aim" && action.target === target);
  if (state.tutorial && state.round === 1) {
    if (state.beat === 1) return moveTo(2) ?? GUARD;
    if (state.beat === 2) return aimAt(state.sides.red.position) ?? act("recover") ?? GUARD;
    return moveTo(3) ?? act("recover") ?? GUARD;
  }

  const me = state.sides.blue;
  const opponent = state.sides.red;
  const homeDistance = (position: number) => Math.max(0, 3 - position % 6);
  const moveToward = (destination: number) => neighbors(me.position)
    .filter(position => distance(position, destination) < distance(me.position, destination))
    .sort((left, right) => homeDistance(left) - homeDistance(right))
    .map(moveTo).find(Boolean);
  const home = Math.floor(me.position / 6) * 6 + 3;
  const recovery = act("recover");
  const use = act("use");
  const pushes = actions.filter(action => action.type === "push").filter(action => action.target === opponent.position);
  const forward = opponent.position + Math.sign(opponent.position - me.position);
  const aim = aimAt(opponent.position)
    ?? pushes.find(action => !atHome("red", action.destination))
    ?? pushes.find(action => action.destination === forward)
    ?? pushes[0];
  const item = heldItem(state, "blue");
  const myGroundItem = state.items.find(item => item.owner === "blue" && item.location === "ground");
  const pick = myGroundItem && actions.find(action => action.type === "pick" && action.item === myGroundItem.id);
  const offensive = (state.seed + state.round) % 3 !== 0 && me.stamina > 1;

  if (me.returned) {
    const otherGroundItem = state.items.find(item => item.owner === "red" && item.location === "ground");
    if (otherGroundItem && !me.holding) return act("pick") ?? moveToward(otherGroundItem.position!) ?? GUARD;
    return GUARD;
  }
  if (state.beat === 3) return recovery ?? aim ?? pick ?? GUARD;
  if (!item && myGroundItem) return pick ?? moveToward(myGroundItem.position!) ?? GUARD;
  if (!atHome("blue", me.position) && state.beat >= 2) return moveToward(home) ?? GUARD;
  if (aim && offensive && item?.kind !== "stone") return aim;
  if (aim && offensive && item?.kind === "stone" && state.beat === 1
    && distance(me.position, opponent.position) === 1 && (state.seed + state.round) % 2 === 0) return aim;
  if (use && state.beat === 1) return use;
  if (offensive && state.beat === 1 && item?.kind === "knife") return moveToward(opponent.position) ?? recovery ?? GUARD;
  return recovery ?? GUARD;
}

function playCards(state: WeaponDuelState, cardId: string, discard: string[] = []) {
  if (state.phase !== "plan") throw new WeaponDuelError("当前不在出牌阶段。");
  const red = state.hands.red.find(card => card.id === cardId);
  if (!red) throw new WeaponDuelError("这张牌已不在你的手中。");
  const discardSet = new Set(discard);
  const invalidCost = discardSet.size !== 2 || discard.length !== 2 || discardSet.has(cardId)
    || discard.some(id => !state.hands.red.some(card => card.id === id));
  if (red.kind === "death" ? invalidCost : discard.length !== 0) {
    throw new WeaponDuelError("只有死牌需要同时弃掉两张不同的手牌。");
  }
  const blue = cpuSelectCard(state);
  const chosen = { red, blue };
  const deathSide = SIDES.find(side => chosen[side].kind === "death");
  if (deathSide) {
    const card = chosen[deathSide];
    const cost = deathSide === "red" ? discard : state.hands.blue.filter(candidate => candidate.id !== card.id).slice(0, 2).map(candidate => candidate.id);
    state.hands[deathSide] = state.hands[deathSide].filter(candidate => candidate.id !== card.id && !cost.includes(candidate.id));
    state.items = [];
    state.phase = "meeting";
    state.meetingSide = deathSide;
    record(state, `${SIDE_NAME[deathSide]}翻出死牌并额外弃掉两张，双方进入会面。另一方暗扣的牌退回手中。`);
    return;
  }
  state.phase = "fight";
  state.beat = 1;
  state.items = SIDES.map(side => {
    const card = chosen[side];
    state.hands[side] = state.hands[side].filter(candidate => candidate.id !== card.id);
    Object.assign(state.sides[side], { position: START[side], holding: card.id, returned: false });
    return { ...card, owner: side, location: "held", holder: side, position: null, used: false };
  });
  record(state, `第 ${state.round} 轮揭牌 · 红方 ${itemName(state.items[0])}，蓝方 ${itemName(state.items[1])}。`);
}

function finishMeeting(state: WeaponDuelState, role?: Exclude<WeaponDuelRole, "solo">) {
  if (state.phase !== "meeting" || !state.meetingSide) throw new WeaponDuelError("当前没有进行中的会面。");
  if (role) {
    if (state.meetingRoles.includes(role)) return;
    state.meetingRoles.push(role);
    state.meetingReady = true;
    if (state.meetingRoles.length < 2) return;
  }
  const card = state.deck.shift();
  if (card) state.hands[state.meetingSide].push(card);
  record(state, "会面结束。" + (card ? "死牌发动方补一张牌。" : "牌堆已空。"));
  nextPlan(state);
}

export function applyWeaponDuelCommand(previous: WeaponDuelState, command: WeaponDuelCommand): WeaponDuelState {
  if (command.type === "restart") {
    // Each restart uses a new deterministic deal, preserving the revision sequence.
    return { ...createWeaponDuel((Math.imul(previous.seed, 1664525) + 1013904223) >>> 0, command.tutorial), revision: previous.revision + 1 };
  }
  if (command.type === "act") {
    const next = resolveWeaponDuelBeat(previous, command.action, cpuSelectAction(previous));
    next.revision++;
    return next;
  }
  const next = structuredClone(previous);
  if (command.type === "play") playCards(next, command.card, command.discard);
  else if (command.type === "ready") {
    if (command.role && next.phase === "meeting" && next.meetingRoles.includes(command.role)) return previous;
    finishMeeting(next, command.role);
  }
  next.revision++;
  return next;
}

export function viewWeaponDuel(state: WeaponDuelState, role: WeaponDuelRole = "solo"): WeaponDuelView {
  const { round, phase, beat, tutorial, revision, outcome } = state;
  const items = (phase === "fight" || phase === "finished" ? state.items : []).map((item): WeaponDuelVisibleItem => ({
    ...item, kind: item.kind === "life" && !item.used ? "concealed" : item.kind
  }));
  return {
    round, phase, beat, tutorial, revision, outcome, items,
    hand: role === "fighter" ? [] : state.hands.red.map(card => ({ ...card })), opponentHandSize: state.hands.blue.length,
    sides: structuredClone(state.sides), history: [...state.history], reasons: structuredClone(state.reasons),
    legalActions: role === "strategist" ? [] : legalActions(state, "red"),
    meetingReady: role !== "solo" && state.meetingRoles.includes(role)
  };
}

export function encodeWeaponDuelChoice(revision: number, command: WeaponDuelCommand): string {
  const prefix = `wd:${revision}:`;
  if (command.type === "restart") return prefix + (command.tutorial ? "practice" : "restart");
  if (command.type === "ready") return prefix + "ready";
  if (command.type === "play") return prefix + ["play", command.card, ...command.discard ?? []].join(":");
  const action = command.action;
  if (action.type === "push") return `${prefix}push:${action.target}:${action.destination}`;
  const value = "target" in action ? action.target : "item" in action ? action.item : undefined;
  return prefix + (value === undefined ? action.type : `${action.type}:${value}`);
}

export function decodeWeaponDuelChoice(choice: string): { revision: number; command: WeaponDuelCommand } {
  const [, rawRevision, verb, ...args] = choice.split(":");
  const revision = Number(rawRevision);
  const [value] = args;
  const isCardId = (value: string) => /^c(?:[0-9]|1[0-9]|2[0-3])$/.test(value);
  if (!choice.startsWith("wd:") || !/^\d+$/.test(rawRevision ?? "") || !Number.isSafeInteger(revision)) {
    throw new WeaponDuelError("无法读取这一步操作。");
  }
  if (verb === "play" && (args.length === 1 || args.length === 3) && args.every(isCardId)) {
    return { revision, command: { type: "play", card: value, discard: args.slice(1) } };
  }
  if (args.length === 1 && (verb === "move" || verb === "aim") && /^\d{1,2}$/.test(value) && isCell(Number(value))) {
    return { revision, command: { type: "act", action: { type: verb, target: Number(value) } } };
  }
  if (verb === "push" && args.length === 2 && args.every(cell => /^\d{1,2}$/.test(cell) && isCell(Number(cell)))) {
    return { revision, command: { type: "act", action: { type: "push", target: Number(value), destination: Number(args[1]) } } };
  }
  if (args.length === 1 && verb === "pick" && isCardId(value)) {
    return { revision, command: { type: "act", action: { type: "pick", item: value } } };
  }
  if (args.length === 0) {
    if (verb === "restart" || verb === "practice") return { revision, command: { type: "restart", tutorial: verb === "practice" } };
    if (verb === "ready") return { revision, command: { type: "ready" } };
    if (verb === "guard" || verb === "recover" || verb === "drop" || verb === "use") {
      return { revision, command: { type: "act", action: { type: verb } } };
    }
  }
  throw new WeaponDuelError("无法读取这一步操作。");
}
