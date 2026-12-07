/**
 * Volume 3 (第三卷《青龙舆图与八根「针」》) — 10 Bespoke Interactive Minigame Engines.
 *
 * Pure, deterministic & multiplayer-ready — no React, DOM, or Node imports.
 * Every game supports an optional `seed` for infinite replayability & LAN/online room sync,
 * faithful to 《十日终焉》 canon rules.
 */

export function createSeededRng(seed: number): () => number {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ==================== 1. 申猴 · 《朔望月》（24 节气时间牌 × 月相翻转） ====================
export type MoonPhase = "full" | "new";

export const SOLAR_TERM_CARD_META: Record<number, { term: string; lunarMonth: string }> = {
  1: { term: "立春", lunarMonth: "正月" },
  2: { term: "惊蛰", lunarMonth: "二月" },
  3: { term: "清明", lunarMonth: "三月" },
  4: { term: "立夏", lunarMonth: "四月" },
  5: { term: "芒种", lunarMonth: "五月" },
  6: { term: "小暑", lunarMonth: "六月" },
  7: { term: "立秋", lunarMonth: "七月" },
  8: { term: "白露", lunarMonth: "八月" },
  9: { term: "霜降", lunarMonth: "九月" }
};

export type MoonphaseRoundCfg = {
  announced: MoonPhase;
  willFlip: boolean;
  playerHand: number[];
  monkeyCard: number;
  tell: string;
};

export type MoonphaseState = {
  seed: number;
  round: number;
  maxRounds: number;
  rounds: MoonphaseRoundCfg[];
  playerScore: number;
  monkeyScore: number;
  announcedPhase: MoonPhase;
  willFlip: boolean;
  playerHand: number[];
  monkeyCard: number;
  monkeyTell: string;
  lastReveal: { playerCard: number; monkeyCard: number; actualPhase: MoonPhase; flipped: boolean; won: boolean } | null;
  phasePeeked: boolean;
  cardHeard: boolean;
  lastSummary: string;
  status: "active" | "won" | "lost";
};

const MOON_ROUNDS: MoonphaseRoundCfg[] = [
  { announced: "full", willFlip: false, playerHand: [2, 6, 9], monkeyCard: 7, tell: "申猴猛吸一口烟，烟灰稳稳垂着不落——他手里握着张七月「立秋」大牌。" },
  { announced: "full", willFlip: true, playerHand: [1, 5, 8], monkeyCard: 3, tell: "申猴嘴角一勾把烟头按灭，眼神瞥向月相指针——这轮「满月」恐怕要倒转成「朔月」！" },
  { announced: "new", willFlip: false, playerHand: [2, 4, 9], monkeyCard: 5, tell: "申猴慢吞吞吐出烟圈，朔月低悬——小节气点数才是真王牌。" }
];

function generateMoonRounds(seed: number): MoonphaseRoundCfg[] {
  const rng = createSeededRng(seed);
  const out: MoonphaseRoundCfg[] = [];
  for (let i = 0; i < 3; i += 1) {
    const announced: MoonPhase = rng() > 0.5 ? "full" : "new";
    const willFlip = rng() < 0.45;
    const pool = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    for (let j = pool.length - 1; j > 0; j -= 1) {
      const k = Math.floor(rng() * (j + 1));
      [pool[j], pool[k]] = [pool[k], pool[j]];
    }
    const playerHand = pool.slice(0, 3).sort((a, b) => a - b);
    const monkeyCard = pool[3];
    const sizeHint = monkeyCard >= 7 ? "高位节气牌（七～九月）" : monkeyCard <= 3 ? "低位节气牌（一～三月）" : "中位节气牌（四～六月）";
    const flipHint = willFlip
      ? "他指尖暗暗拨动了月相铜针——这轮月相极可能发生倒转！"
      : "他吐出的烟圈平稳上升，月相铜针纹丝不动。";
    out.push({
      announced,
      willFlip,
      playerHand,
      monkeyCard,
      tell: `申猴眯眼弹了弹烟灰，似乎扣了张${sizeHint}；${flipHint}`
    });
  }
  return out;
}

export function createMoonphaseState(seed?: number): MoonphaseState {
  const rounds = seed !== undefined ? generateMoonRounds(seed) : MOON_ROUNDS;
  const r = rounds[0];
  return {
    seed: seed ?? 0,
    round: 1,
    maxRounds: 3,
    rounds,
    playerScore: 0,
    monkeyScore: 0,
    announcedPhase: r.announced,
    willFlip: r.willFlip,
    playerHand: [...r.playerHand],
    monkeyCard: r.monkeyCard,
    monkeyTell: r.tell,
    lastReveal: null,
    phasePeeked: false,
    cardHeard: false,
    lastSummary: "满月比大，朔月比小。结合 24 节气点数与申猴抽烟神态，预判月相翻转！",
    status: "active"
  };
}

export function playMoonphaseCard(state: MoonphaseState, card: number, betFlip: boolean): MoonphaseState {
  if (state.status !== "active" || !state.playerHand.includes(card)) return state;
  const actualPhase: MoonPhase = state.willFlip
    ? state.announcedPhase === "full" ? "new" : "full"
    : state.announcedPhase;
  const playerWinsCard = actualPhase === "full" ? card > state.monkeyCard : card < state.monkeyCard;
  const flipGuessedRight = betFlip && state.willFlip;
  const flipGuessedWrong = betFlip && !state.willFlip;
  const wonRound = playerWinsCard || (card === state.monkeyCard && flipGuessedRight);
  const bonusScore = wonRound && flipGuessedRight ? 1 : 0;
  const nextPlayerScore = state.playerScore + (wonRound ? 1 + bonusScore : 0);
  const nextMonkeyScore = state.monkeyScore + (wonRound ? 0 : 1);
  const phaseText = state.willFlip
    ? `月相骤然翻转成「${actualPhase === "full" ? "满月·比大" : "朔月·比小"}」！`
    : `月相保持「${actualPhase === "full" ? "满月·比大" : "朔月·比小"}」。`;
  const betText = flipGuessedRight
    ? " 押中月相倒转，额外 +1 筹码分！"
    : flipGuessedWrong
      ? " （你押注的月相倒转落空。）"
      : "";
  const summary = `${phaseText} 你出【${card}】，申猴出【${state.monkeyCard}】——${wonRound ? "你赢下本轮筹码！" : "申猴略胜一筹！"}${betText}`;

  const reveal = { playerCard: card, monkeyCard: state.monkeyCard, actualPhase, flipped: state.willFlip, won: wonRound };
  if (nextPlayerScore >= 2) {
    return { ...state, playerScore: nextPlayerScore, monkeyScore: nextMonkeyScore, lastReveal: reveal, lastSummary: summary, status: "won" };
  }
  if (nextMonkeyScore >= 2 || state.round >= state.maxRounds) {
    return { ...state, playerScore: nextPlayerScore, monkeyScore: nextMonkeyScore, lastReveal: reveal, lastSummary: summary, status: nextPlayerScore > nextMonkeyScore ? "won" : "lost" };
  }
  const nextR = state.rounds[state.round];
  return {
    ...state,
    round: state.round + 1,
    playerScore: nextPlayerScore,
    monkeyScore: nextMonkeyScore,
    announcedPhase: nextR.announced,
    willFlip: nextR.willFlip,
    playerHand: [...nextR.playerHand],
    monkeyCard: nextR.monkeyCard,
    monkeyTell: nextR.tell,
    lastReveal: reveal,
    phasePeeked: false,
    cardHeard: false,
    lastSummary: summary
  };
}

// ==================== 3. 戌狗（摆烂狗）· 《灾厄年》 ====================
export type SlipKind = "water" | "fire" | "wind" | "herb" | "iron";

export const SLIP_META: Record<SlipKind, { name: string; icon: string; color: string }> = {
  water: { name: "水签", icon: "💧", color: "#58b8f5" },
  fire: { name: "火签", icon: "🔥", color: "#ff7854" },
  wind: { name: "风签", icon: "🍃", color: "#6be5a4" },
  herb: { name: "药签", icon: "🌿", color: "#a5e86b" },
  iron: { name: "金签", icon: "⚙️", color: "#e5c570" }
};

export type GlassRoomUnit = {
  id: "player" | "sushan" | "linqin" | "qindingdong";
  name: string;
  need: SlipKind;
  gesture: string;
  slips: SlipKind[];
  plugged: SlipKind | null;
};

export type CalamityYearState = {
  seed: number;
  round: number;
  maxRounds: number;
  calamityName: string;
  calamityDesc: string;
  shieldHp: number;
  rooms: GlassRoomUnit[];
  visionUsed: boolean;
  lastTransfer: { to: "sushan" | "linqin" | "qindingdong"; slip: SlipKind } | null;
  lastLog: string;
  status: "active" | "won" | "lost";
};

const CALAMITY_ROUNDS: Array<{
  name: string;
  desc: string;
  playerNeed: SlipKind;
  sushanNeed: SlipKind;
  linqinNeed: SlipKind;
  qinNeed: SlipKind;
  playerSlips: SlipKind[];
}> = [
  { name: "赤旱之厄", desc: "全房炙烤！看队友玻璃手势把富余签送去，再把你的解厄签插入右侧小孔。", playerNeed: "water", sushanNeed: "wind", linqinNeed: "water", qinNeed: "herb", playerSlips: ["water", "wind", "herb"] },
  { name: "寒疫之厄", desc: "冰雾封门！苏闪急需「火签」，林檎急需「药签」，请先馈赠再插孔。", playerNeed: "fire", sushanNeed: "fire", linqinNeed: "herb", qinNeed: "iron", playerSlips: ["fire", "fire", "herb"] },
  { name: "年兽破门", desc: "最终灾厄！全员需「金签」与「风签」合力封阵，摆烂狗已经准备下班了！", playerNeed: "iron", sushanNeed: "iron", linqinNeed: "wind", qinNeed: "water", playerSlips: ["iron", "iron", "wind"] }
];

function buildCalamityRooms(idx: number, seed = 0): GlassRoomUnit[] {
  const cfg = CALAMITY_ROUNDS[idx];
  const linqinReady = idx === 0 && seed === 0;
  const slips = [...cfg.playerSlips];
  if (seed !== 0) {
    const rng = createSeededRng(seed + idx * 31);
    const kinds: SlipKind[] = ["water", "fire", "wind", "herb", "iron"];
    const pNeed = kinds[Math.floor(rng() * kinds.length)];
    const sNeed = kinds[Math.floor(rng() * kinds.length)];
    const lNeed = kinds[Math.floor(rng() * kinds.length)];
    const qNeed = kinds[Math.floor(rng() * kinds.length)];
    return [
      { id: "player", name: "你（1号玻璃房）", need: pNeed, gesture: `需插【${SLIP_META[pNeed].name}】`, slips: [pNeed, sNeed, lNeed], plugged: null },
      { id: "sushan", name: "苏闪（2号玻璃房）", need: sNeed, gesture: `隔窗比划：急缺${SLIP_META[sNeed].icon}${SLIP_META[sNeed].name}`, slips: [qNeed], plugged: null },
      { id: "linqin", name: "林檎（3号玻璃房）", need: lNeed, gesture: `隔窗比划：急缺${SLIP_META[lNeed].icon}${SLIP_META[lNeed].name}`, slips: [], plugged: null },
      { id: "qindingdong", name: "秦丁冬（4号玻璃房）", need: qNeed, gesture: `已自备${SLIP_META[qNeed].icon}${SLIP_META[qNeed].name}（无需馈赠）`, slips: [qNeed], plugged: qNeed }
    ];
  }
  return [
    { id: "player", name: "你（1号玻璃房）", need: cfg.playerNeed, gesture: `需插【${SLIP_META[cfg.playerNeed].name}】`, slips, plugged: null },
    { id: "sushan", name: "苏闪（2号玻璃房）", need: cfg.sushanNeed, gesture: `隔窗比划：急缺${SLIP_META[cfg.sushanNeed].icon}${SLIP_META[cfg.sushanNeed].name}`, slips: [cfg.qinNeed], plugged: null },
    {
      id: "linqin",
      name: "林檎（3号玻璃房）",
      need: cfg.linqinNeed,
      gesture: linqinReady
        ? `已自备${SLIP_META[cfg.linqinNeed].icon}${SLIP_META[cfg.linqinNeed].name}（无需馈赠）`
        : `隔窗比划：急缺${SLIP_META[cfg.linqinNeed].icon}${SLIP_META[cfg.linqinNeed].name}`,
      slips: linqinReady ? [cfg.linqinNeed] : [],
      plugged: linqinReady ? cfg.linqinNeed : null
    },
    { id: "qindingdong", name: "秦丁冬（4号玻璃房）", need: cfg.qinNeed, gesture: `已自备${SLIP_META[cfg.qinNeed].icon}${SLIP_META[cfg.qinNeed].name}（无需馈赠）`, slips: [cfg.qinNeed], plugged: cfg.qinNeed }
  ];
}

export function createCalamityYearState(seed?: number): CalamityYearState {
  const s = seed ?? 0;
  const cfg = CALAMITY_ROUNDS[0];
  return {
    seed: s,
    round: 1,
    maxRounds: 3,
    calamityName: cfg.name,
    calamityDesc: cfg.desc,
    shieldHp: 3,
    rooms: buildCalamityRooms(0, s),
    visionUsed: false,
    lastTransfer: null,
    lastLog: "四间隔音玻璃房落锁！顶悬三盏白炽灯已点亮。通过无声滑槽把队友急缺的签传过去，再把自己的签插进右侧小孔。",
    status: "active"
  };
}

export function giftCalamitySlip(
  state: CalamityYearState,
  slipIndex: number,
  targetRoomId: "sushan" | "linqin" | "qindingdong"
): CalamityYearState {
  if (state.status !== "active") return state;
  const rooms = state.rooms.map(r => ({ ...r, slips: [...r.slips] }));
  const player = rooms[0];
  const target = rooms.find(r => r.id === targetRoomId);
  if (!target || slipIndex < 0 || slipIndex >= player.slips.length) return state;
  const [slip] = player.slips.splice(slipIndex, 1);
  target.slips.push(slip);
  if (slip === target.need) {
    target.plugged = slip;
  }
  return {
    ...state,
    rooms,
    lastTransfer: { to: targetRoomId, slip },
    lastLog: `你通过无声滑槽将【${SLIP_META[slip].name}】馈赠给 ${target.name}${slip === target.need ? "，她立刻把签插进右侧小孔并向你点头！" : "。"}`
  };
}

export function plugPlayerCalamitySlip(state: CalamityYearState, slipIndex: number): CalamityYearState {
  if (state.status !== "active") return state;
  const rooms = state.rooms.map(r => ({ ...r, slips: [...r.slips] }));
  const player = rooms[0];
  if (slipIndex < 0 || slipIndex >= player.slips.length) return state;
  const [slip] = player.slips.splice(slipIndex, 1);
  player.plugged = slip;

  const allSolved = rooms.every(r => r.plugged === r.need);
  if (allSolved) {
    if (state.round >= state.maxRounds) {
      return { ...state, rooms, lastTransfer: null, lastLog: "四房木签齐亮！年兽灾厄散去，摆烂狗伸了个大懒腰宣布全员过关！", status: "won" };
    }
    const nextIdx = state.round;
    const nextCfg = CALAMITY_ROUNDS[nextIdx];
    return {
      ...state,
      round: state.round + 1,
      calamityName: nextCfg.name,
      calamityDesc: nextCfg.desc,
      rooms: buildCalamityRooms(nextIdx, state.seed),
      lastTransfer: null,
      lastLog: `完美化解「${state.calamityName}」！进入第 ${state.round + 1} 轮：${nextCfg.name}！`
    };
  }
  const nextShield = state.shieldHp - 1;
  const nextRooms = buildCalamityRooms(state.round - 1, state.seed);
  return {
    ...state,
    shieldHp: nextShield,
    rooms: nextRooms,
    lastTransfer: null,
    lastLog: `有玻璃房未能插对解厄签，头顶一盏白炽灯轰然炸裂（剩余 ${nextShield} 盏）！请先给缺签的队友传签再插自己的小孔。`,
    status: nextShield <= 0 ? "lost" : "active"
  };
}

// ==================== 4. 巳蛇 · 《少数与多数》 ====================
export type VoteColor = "red" | "blue";

export type MajorityRingRoundCfg = {
  mode: "majority_lives" | "minority_lives";
  question: string;
  text: string;
  others: VoteColor[];
};

export type MajorityRingState = {
  seed: number;
  round: number;
  maxRounds: number;
  rounds: MajorityRingRoundCfg[];
  hp: number;
  ruleMode: "majority_lives" | "minority_lives";
  question: string;
  ruleText: string;
  /** Rooms 2..6 hidden choices (index 0 = Room 2, index 4 = Room 6). */
  otherVotes: VoteColor[];
  phoneUsed: boolean;
  phoneHint: string | null;
  heardRoom3: boolean;
  lastLog: string;
  status: "active" | "won" | "lost";
};

const RING_ROUNDS: MajorityRingRoundCfg[] = [
  { mode: "majority_lives", question: "屏幕提问：「终焉之地中，信任陌生人能活得更久吗？」", text: "第 1 轮规则：【少数服从多数】——选对多数派颜色即安全！", others: ["red", "red", "blue", "blue", "red"] },
  { mode: "minority_lives", question: "屏幕提问：「若有一人必须留下，你会主动按下红闸吗？」", text: "第 2 轮规则反转：【多数处决 · 少数幸存】——人数更少的颜色才能活！", others: ["blue", "blue", "blue", "red", "blue"] },
  { mode: "majority_lives", question: "屏幕提问：「你相信左右邻房的灯光不是陷阱吗？」", text: "第 3 轮终审：【少数服从多数】——左右邻房正在误导你，拨打老旧电话或结合【灵闻】判断全局！", others: ["red", "blue", "blue", "blue", "red"] }
];

function generateRingRounds(seed: number): MajorityRingRoundCfg[] {
  const rng = createSeededRng(seed);
  const qs = [
    "屏幕提问：「这一轮，大多数人会选择红色吗？」",
    "屏幕提问：「为了活下去，你会背叛身旁的陌生人吗？」",
    "屏幕提问：「头顶的铁球悬而未落，你还敢跟风投票吗？」"
  ];
  return [0, 1, 2].map(i => {
    const mode: "majority_lives" | "minority_lives" = i === 1 ? "minority_lives" : "majority_lives";
    const dominant: VoteColor = rng() > 0.5 ? "red" : "blue";
    const minor: VoteColor = dominant === "red" ? "blue" : "red";
    const others: VoteColor[] = i === 2
      ? [minor, dominant, dominant, dominant, minor] // deliberate trap from neighbors
      : [dominant, dominant, minor, minor, dominant];
    return {
      mode,
      question: qs[i],
      text: mode === "majority_lives"
        ? `第 ${i + 1} 轮规则：【少数服从多数】——人数更多的颜色存活！`
        : `第 ${i + 1} 轮规则反转：【多数处决 · 少数幸存】——人数更少的颜色才能活！`,
      others
    };
  });
}

export function createMajorityRingState(seed?: number): MajorityRingState {
  const rounds = seed !== undefined ? generateRingRounds(seed) : RING_ROUNDS;
  const r = rounds[0];
  return {
    seed: seed ?? 0,
    round: 1,
    maxRounds: 3,
    rounds,
    hp: 2,
    ruleMode: r.mode,
    question: r.question,
    ruleText: r.text,
    otherVotes: [...r.others],
    phoneUsed: false,
    phoneHint: null,
    heardRoom3: false,
    lastLog: "你坐在 1 号环形密室铁椅上，头顶悬着沉重铁球！门缝仅可见 2 号与 6 号房灯光，桌边老旧电话可打给左手边 2 号房。",
    status: "active"
  };
}

export function callLeftNeighborPhone(state: MajorityRingState): MajorityRingState {
  if (state.status !== "active" || state.phoneUsed) return state;
  const reds = state.otherVotes.filter(c => c === "red").length;
  const blues = state.otherVotes.length - reds;
  const majorityColor = reds > blues ? "红灯" : "蓝灯";
  const hint = `2 号房在电话里压低声音：“我刚听见 3 号、4 号房那边拉闸声此起彼伏——对面三间房大多选了【${majorityColor}】！”`;
  return {
    ...state,
    phoneUsed: true,
    phoneHint: hint,
    lastLog: `📞 拨通左手边老旧电话：${hint}`
  };
}

export function pullMajorityLever(state: MajorityRingState, choice: VoteColor): MajorityRingState {
  if (state.status !== "active") return state;
  const all = [choice, ...state.otherVotes];
  const reds = all.filter(c => c === "red").length;
  const blues = all.length - reds;
  const isMajority = choice === "red" ? reds > blues : blues > reds;
  const isMinority = choice === "red" ? reds < blues : blues < reds;
  const survived = state.ruleMode === "majority_lives" ? isMajority : isMinority;

  const summary = `全场统计：红灯 ${reds} 间 / 蓝灯 ${blues} 间。${survived ? "头顶铁球稳稳锁死，你精准踏入幸存阵营！" : "判断失误！头顶铁球猛然坠落一格（生命 -1）！"}`;
  if (!survived) {
    const nextHp = state.hp - 1;
    return { ...state, hp: nextHp, lastLog: summary, status: nextHp <= 0 ? "lost" : "active" };
  }
  if (state.round >= state.maxRounds) {
    return { ...state, lastLog: `${summary} 巳蛇缓缓点头，环形石门应声而开！`, status: "won" };
  }
  const nextR = state.rounds[state.round];
  return {
    ...state,
    round: state.round + 1,
    ruleMode: nextR.mode,
    question: nextR.question,
    ruleText: nextR.text,
    otherVotes: [...nextR.others],
    phoneUsed: false,
    phoneHint: null,
    heardRoom3: false,
    lastLog: summary
  };
}

// ==================== 5. 地羊（白羊徒弟）· 《四情扇》 ====================
export type EmotionFan = "喜" | "怒" | "哀" | "乐";

export type FanTraderNpc = {
  id: string;
  name: string;
  claimedFans: [EmotionFan, EmotionFan];
  actualFans: [EmotionFan, EmotionFan];
  isLiar: boolean;
  exposed: boolean;
};

export type FourEmotionFanState = {
  seed: number;
  playerFans: EmotionFan[];
  swapsLeft: number;
  pairAttemptsLeft: number;
  traders: FanTraderNpc[];
  selectedPartnerId: string | null;
  selectedPlayerIndices: number[];
  lastPairResult: { fans: EmotionFan[]; success: boolean } | null;
  lastLog: string;
  status: "active" | "won" | "lost";
};

export function createFourEmotionFanState(seed?: number): FourEmotionFanState {
  let traders: FanTraderNpc[] = [
    { id: "npc_1", name: "瘦高赌客", claimedFans: ["哀", "乐"], actualFans: ["怒", "乐"], isLiar: true, exposed: false },
    { id: "npc_2", name: "沉静女医", claimedFans: ["乐", "喜"], actualFans: ["乐", "喜"], isLiar: false, exposed: false },
    { id: "npc_3", name: "黑帽掮客", claimedFans: ["怒", "乐"], actualFans: ["哀", "乐"], isLiar: true, exposed: false },
    { id: "npc_4", name: "红衣少女", claimedFans: ["哀", "怒"], actualFans: ["哀", "怒"], isLiar: false, exposed: false }
  ];
  let playerFans: EmotionFan[] = ["喜", "喜", "怒"];
  if (seed !== undefined) {
    const rng = createSeededRng(seed);
    const ems: EmotionFan[] = ["喜", "怒", "哀", "乐"];
    const pick = () => ems[Math.floor(rng() * ems.length)];
    playerFans = [pick(), pick(), pick()];
    // Ensure a solvable distribution with 2 honest + 2 liars
    const names = ["瘦高赌客", "沉静女医", "黑帽掮客", "红衣少女"];
    const pairs: Array<[EmotionFan, EmotionFan]> = [["哀", "乐"], ["乐", "喜"], ["哀", "怒"], ["喜", "怒"]];
    for (let i = pairs.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      [pairs[i], pairs[j]] = [pairs[j], pairs[i]];
    }
    traders = names.map((name, i) => {
      const isLiar = i % 2 === 0;
      const actual = pairs[i];
      const fakeFirst: EmotionFan = ems[(ems.indexOf(actual[0]) + 1) % 4];
      return {
        id: `npc_${i + 1}`,
        name,
        claimedFans: isLiar ? [fakeFirst, actual[1]] : [...actual] as [EmotionFan, EmotionFan],
        actualFans: [...actual] as [EmotionFan, EmotionFan],
        isLiar,
        exposed: false
      };
    });
  }
  return {
    seed: seed ?? 0,
    playerFans,
    swapsLeft: 4,
    pairAttemptsLeft: 3,
    traders,
    selectedPartnerId: null,
    selectedPlayerIndices: [],
    lastPairResult: null,
    lastLog: `你手里有【${playerFans.join("、")}】三把折扇。寻找可信搭档或换扇，每人仅有 3 次配对机机会，各插 2 把凑齐「喜怒哀乐」！`,
    status: "active"
  };
}

export function swapFanWithTrader(state: FourEmotionFanState, playerFanIdx: number, traderId: string): FourEmotionFanState {
  if (state.status !== "active" || state.swapsLeft <= 0) return state;
  const traders = state.traders.map(t => ({ ...t, claimedFans: [...t.claimedFans] as [EmotionFan, EmotionFan], actualFans: [...t.actualFans] as [EmotionFan, EmotionFan] }));
  const trader = traders.find(t => t.id === traderId);
  if (!trader || playerFanIdx < 0 || playerFanIdx >= state.playerFans.length) return state;
  const nextFans = [...state.playerFans];
  const given = nextFans[playerFanIdx];
  const received = trader.actualFans[0];
  nextFans[playerFanIdx] = received;
  trader.actualFans[0] = given;
  trader.claimedFans[0] = given;
  return {
    ...state,
    playerFans: nextFans,
    swapsLeft: state.swapsLeft - 1,
    traders,
    lastLog: `你用【${given}】与 ${trader.name} 换得了一把【${received}】！${trader.isLiar ? "（等等——他袖子里藏的扇面和嘴上说的不一样！）" : ""}`
  };
}

export function submitFanPairing(
  state: FourEmotionFanState,
  playerIndices: [number, number],
  partnerId: string
): FourEmotionFanState {
  if (state.status !== "active") return state;
  const partner = state.traders.find(t => t.id === partnerId);
  if (!partner) return state;
  const combined: EmotionFan[] = [
    state.playerFans[playerIndices[0]],
    state.playerFans[playerIndices[1]],
    partner.actualFans[0],
    partner.actualFans[1]
  ];
  const unique = new Set(combined);
  if (unique.size === 4) {
    return {
      ...state,
      lastPairResult: { fans: combined, success: true },
      lastLog: `配对机绿灯长亮！【${combined.join(" · ")}】四情齐全！地羊眼神微震：“这一手反骗，像极了当年那位白羊……”`,
      status: "won"
    };
  }
  const nextAttempts = state.pairAttemptsLeft - 1;
  return {
    ...state,
    pairAttemptsLeft: nextAttempts,
    lastPairResult: { fans: combined, success: false },
    lastLog: `配对机红灯告警！投入的四把扇子是【${combined.join(" · ")}】，未能凑齐「喜怒哀乐」（剩余 ${nextAttempts} 次配对机会）——${partner.isLiar ? `${partner.name}果然在撒谎！` : "请调整手牌或另选搭档！"}`,
    status: nextAttempts <= 0 || state.swapsLeft <= 0 ? "lost" : "active"
  };
}

// ==================== 6. 卯兔 · 《蓬莱》（高自由度沙盒桌游：未知随机藏宝 · 迷雾听声 · 单人AI协作 / 全局指挥 / 反向扮演地兔） ====================
export type DoorState = "open" | "closed" | "locked";
export type PenglaiSurvivorId = "player" | "chen" | "song" | "jiang" | "qiao";
export type PenglaiControlMode = "solo_ai" | "squad" | "rabbit";
export type ImmortalRelicId = "sword" | "fan" | "donkey" | "flute";

export const IMMORTAL_RELIC_META: Record<ImmortalRelicId, { name: string; immortal: string; icon: string; desc: string; activeSkill?: string }> = {
  sword: {
    name: "纯阳剑",
    immortal: "吕洞宾",
    icon: "🗡️",
    desc: "谁捡谁用！被动格挡 1 次地兔必杀，或消耗 1 AP 隔着敞开房门发动【纯阳剑气】震落竹笛并击晕地兔！",
    activeSkill: "1 AP 剑气震落竹笛"
  },
  fan: {
    name: "芭蕉扇",
    immortal: "汉钟离",
    icon: "🪭",
    desc: "谁捡谁用！0 AP 主动催动，一扇吹关当前房间四周全部已打开的房门！",
    activeSkill: "0 AP 吹关四周房门"
  },
  donkey: {
    name: "纸驴",
    immortal: "张果老",
    icon: "🫏",
    desc: "谁捡谁用！0 AP 主动催动，当前行动参与者本回合立刻获得 +2 AP！",
    activeSkill: "0 AP 本回合 +2 AP"
  },
  flute: {
    name: "紫金竹笛",
    immortal: "韩湘子",
    icon: "🪈",
    desc: "通关核心信物，初始挂在地兔脖子上！任何参与者均可通过纯阳剑气打落、设伏隔门抢夺或【探囊】顺走！"
  }
};

export type PenglaiRelicItem = {
  id: ImmortalRelicId;
  x: number;
  y: number;
  onRabbitNeck: boolean;
  collected: boolean;
  usedSkill: boolean;
  carrierId: "player" | "chen" | "song" | "jiang" | null;
};

export type PenglaiSurvivor = {
  id: "player" | "chen" | "song" | "jiang";
  name: string;
  shortLabel: string;
  roleHint: string;
  x: number;
  y: number;
  ap: number;
  maxAp: number;
  alive: boolean;
  undyingCharges: number;
  skillCooldown: number;
};

export const PENGLAI_ROOM_NAMES = [
  "房间一", "房间二", "房间三", "房间四",
  "房间五", "房间六", "房间七", "房间八",
  "房间九", "房间十", "房间十一", "房间十二",
  "房间十三", "房间十四", "房间十五", "房间十六"
] as const;

export function penglaiRoomNumber(x: number, y: number): number {
  return y * 4 + x + 1;
}

export function penglaiRoomLabel(x: number, y: number): string {
  return PENGLAI_ROOM_NAMES[y * 4 + x] ?? `房间${y * 4 + x + 1}`;
}

export type PenglaiState = {
  seed: number;
  controlMode: PenglaiControlMode;
  turn: number;
  sunsetTurn: number;
  ap: number;
  maxAp: number;
  playerPos: { x: number; y: number };
  activeSurvivorId: "player" | "chen" | "song" | "jiang";
  survivors: PenglaiSurvivor[];
  decoyPos: { x: number; y: number; byName: string } | null;
  rabbitPos: { x: number; y: number };
  /** Player-controlled Rabbit AP when controlMode === "rabbit". */
  rabbitApLeft: number;
  rabbitStunned: boolean;
  searchedRooms: number[];
  relics: PenglaiRelicItem[];
  swordShieldAvailable: boolean;
  keys: Array<{ x: number; y: number; collected: boolean }>;
  exitPos: { x: number; y: number };
  hDoors: Record<string, DoorState>;
  vDoors: Record<string, DoorState>;
  galeCharges: number;
  rabbitMaxAp: number;
  rabbitLastApSpent: number;
  rabbitSoundHint: string;
  rabbitTurnSteps: string[];
  lastLog: string;
  status: "active" | "won" | "lost";
};

function mirrorRelicsToKeys(relics: PenglaiRelicItem[]): Array<{ x: number; y: number; collected: boolean }> {
  return relics.map(r => ({ x: r.x, y: r.y, collected: r.collected }));
}

function computeRabbitSoundHint(
  rx: number,
  ry: number,
  survivors: PenglaiSurvivor[],
  hasFluteOnNeck: boolean
): string {
  const alive = survivors.filter(s => s.alive);
  if (alive.length === 0) return "密室死寂无声。";
  let minD = 99;
  let ref = alive[0];
  for (const s of alive) {
    const d = Math.abs(rx - s.x) + Math.abs(ry - s.y);
    if (d < minD) {
      minD = d;
      ref = s;
    }
  }
  const dx = rx - ref.x;
  const dy = ry - ref.y;
  const dirParts: string[] = [];
  if (dy < 0) dirParts.push("北");
  if (dy > 0) dirParts.push("南");
  if (dx < 0) dirParts.push("西");
  if (dx > 0) dirParts.push("东");
  const dir = dirParts.length > 0 ? `${dirParts.join("")}侧` : "同一房间";
  const fluteNote = hasFluteOnNeck ? "（伴随脖颈紫金竹笛清脆碰撞声）" : "（紫金笛被夺，沉重狂暴的脚步声！）";
  if (minD <= 1) {
    return `👂 贴墙警报：地兔就在【${ref.name}】${dir}一墙之隔！${fluteNote}`;
  }
  return `👂 听声辨位：地兔位于【${ref.name}】${dir}约 ${minD} 格处${fluteNote}`;
}

export function isPenglaiRoomVisible(
  state: PenglaiState,
  x: number,
  y: number,
  keenEarActive = false
): boolean {
  if (keenEarActive) return true;
  if (state.controlMode === "rabbit") {
    if (state.rabbitPos.x === x && state.rabbitPos.y === y) return true;
    const info = penglaiDoorKey(state.rabbitPos.x, state.rabbitPos.y, x, y);
    if (info) {
      const door = info.kind === "h" ? state.hDoors[info.key] : state.vDoors[info.key];
      if (door === "open") return true;
    }
    return false;
  }
  for (const s of state.survivors) {
    if (!s.alive) continue;
    if (s.x === x && s.y === y) return true;
    const info = penglaiDoorKey(s.x, s.y, x, y);
    if (info) {
      const door = info.kind === "h" ? state.hDoors[info.key] : state.vDoors[info.key];
      if (door === "open") return true;
    }
  }
  return false;
}

function syncActiveSurvivor(
  state: PenglaiState,
  survivors: PenglaiSurvivor[],
  preferredId?: "player" | "chen" | "song" | "jiang"
): { activeSurvivorId: "player" | "chen" | "song" | "jiang"; playerPos: { x: number; y: number }; ap: number; maxAp: number } {
  const wanted = preferredId ?? state.activeSurvivorId;
  const active = survivors.find(s => s.id === wanted && s.alive) ?? survivors.find(s => s.alive) ?? survivors[0];
  return {
    activeSurvivorId: active.id,
    playerPos: { x: active.x, y: active.y },
    ap: active.ap,
    maxAp: active.maxAp
  };
}

export function penglaiDoorKey(x1: number, y1: number, x2: number, y2: number): { kind: "h" | "v"; key: string } | null {
  if (Math.abs(x1 - x2) + Math.abs(y1 - y2) !== 1) return null;
  if (y1 === y2) return { kind: "h", key: `h:${Math.min(x1, x2)},${y1}` };
  return { kind: "v", key: `v:${x1},${Math.min(y1, y2)}` };
}

/** ALL 11 non-starting, non-exit rooms (both odd & even!) — completely unknown to players until explored! */
const ALL_HIDDEN_RELIC_ROOMS: Array<{ x: number; y: number; roomNo: number }> = [
  { x: 1, y: 0, roomNo: 2 },
  { x: 3, y: 0, roomNo: 4 },
  { x: 1, y: 1, roomNo: 6 },
  { x: 2, y: 1, roomNo: 7 },
  { x: 3, y: 1, roomNo: 8 },
  { x: 1, y: 2, roomNo: 10 },
  { x: 2, y: 2, roomNo: 11 },
  { x: 3, y: 2, roomNo: 12 },
  { x: 0, y: 3, roomNo: 13 },
  { x: 1, y: 3, roomNo: 14 },
  { x: 2, y: 3, roomNo: 15 }
];

export function createPenglaiState(seed?: number, controlMode: PenglaiControlMode = "solo_ai"): PenglaiState {
  const hDoors: Record<string, DoorState> = {};
  const vDoors: Record<string, DoorState> = {};
  for (let y = 0; y < 4; y += 1) {
    for (let x = 0; x < 3; x += 1) hDoors[`h:${x},${y}`] = "closed";
  }
  for (let y = 0; y < 3; y += 1) {
    for (let x = 0; x < 4; x += 1) vDoors[`v:${x},${y}`] = "closed";
  }

  // Randomly hide 3 Eight Immortals treasures across ANY unknown rooms (odd OR even!)
  const pool = [...ALL_HIDDEN_RELIC_ROOMS];
  if (seed !== undefined) {
    const rng = createSeededRng(seed);
    for (let i = pool.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
  }
  const chosen = seed !== undefined ? pool.slice(0, 3) : [pool[0], pool[3], pool[6]]; // Rooms 2, 7, 11 for deterministic default

  const relics: PenglaiRelicItem[] = [
    { id: "sword", x: chosen[0].x, y: chosen[0].y, onRabbitNeck: false, collected: false, usedSkill: false, carrierId: null },
    { id: "fan", x: chosen[1].x, y: chosen[1].y, onRabbitNeck: false, collected: false, usedSkill: false, carrierId: null },
    { id: "donkey", x: chosen[2].x, y: chosen[2].y, onRabbitNeck: false, collected: false, usedSkill: false, carrierId: null },
    { id: "flute", x: 3, y: 3, onRabbitNeck: true, collected: false, usedSkill: false, carrierId: null }
  ];

  // Universal, non-scripted 4-participant squad (anyone can use any found treasure!)
  const survivors: PenglaiSurvivor[] = [
    { id: "player", name: "1号（你）", shortLabel: "1号", roleHint: "自由探索", x: 0, y: 0, ap: 4, maxAp: 4, alive: true, undyingCharges: 0, skillCooldown: 0 },
    { id: "chen", name: "2号参与者", shortLabel: "2号", roleHint: controlMode === "solo_ai" ? "AI队友" : "自由探索", x: 2, y: 0, ap: 4, maxAp: 4, alive: true, undyingCharges: 0, skillCooldown: 0 },
    { id: "song", name: "3号参与者", shortLabel: "3号", roleHint: controlMode === "solo_ai" ? "AI队友" : "自由探索", x: 0, y: 1, ap: 4, maxAp: 4, alive: true, undyingCharges: 0, skillCooldown: 0 },
    { id: "jiang", name: "4号参与者", shortLabel: "4号", roleHint: controlMode === "solo_ai" ? "AI队友" : "自由探索", x: 0, y: 2, ap: 4, maxAp: 4, alive: true, undyingCharges: 0, skillCooldown: 0 }
  ];

  return {
    seed: seed ?? 0,
    controlMode,
    turn: 1,
    sunsetTurn: 12,
    ap: controlMode === "rabbit" ? 3 : 4,
    maxAp: controlMode === "rabbit" ? 3 : 4,
    playerPos: controlMode === "rabbit" ? { x: 3, y: 3 } : { x: 0, y: 0 },
    activeSurvivorId: "player",
    survivors,
    decoyPos: null,
    rabbitPos: { x: 3, y: 3 },
    rabbitApLeft: 3,
    rabbitStunned: false,
    searchedRooms: controlMode === "rabbit" ? [16] : [1, 3, 5, 9],
    relics,
    swordShieldAvailable: false,
    keys: mirrorRelicsToKeys(relics),
    exitPos: { x: 3, y: 3 },
    hDoors,
    vDoors,
    galeCharges: 2,
    rabbitMaxAp: 3,
    rabbitLastApSpent: 0,
    rabbitSoundHint: computeRabbitSoundHint(3, 3, survivors, true),
    rabbitTurnSteps: [
      controlMode === "rabbit"
        ? "你正在扮演【地兔】（每回合 3 AP：移动 1 AP / 开关门 1 AP / 解锁 2 AP）。听声猎杀全部 4 名 AI 参与者即可获胜！"
        : "3 件八仙法宝已完全随机藏入未知房间（不限单双号、地图不剧透），第 4 件【紫金竹笛】挂在地兔脖子上！自由探索、设局夺笛或撑满 12 回合日落通关！"
    ],
    lastLog:
      controlMode === "rabbit"
        ? "反向模式：你扮演【地兔】位于房间十六（3 AP，移动仅耗 1 AP）！阻止 4 名 AI 逃脱者集齐法宝并逐一猎杀！"
        : controlMode === "solo_ai"
          ? "单人协作模式：你只需操作【1号（你）】（首回合 4 AP，常规 3 AP），结束回合时 2~4 号 AI 队友会自动探索迷宫、拾取法宝与配合锁门！"
          : "全局指挥模式：4 名参与者全由你自由切换操作！3 件八仙法宝随机藏在未知房间中，自己决定搜宝、夺笛或锁门拖延策略！",
    status: "active"
  };
}

export function penglaiSelectSurvivor(state: PenglaiState, survivorId: PenglaiSurvivorId): PenglaiState {
  if (state.status !== "active") return state;
  const mappedId = survivorId === "qiao" ? "jiang" : survivorId;
  const target = state.survivors.find(s => s.id === mappedId && s.alive);
  if (!target) return state;
  return {
    ...state,
    activeSurvivorId: target.id,
    playerPos: { x: target.x, y: target.y },
    ap: target.ap,
    maxAp: target.maxAp,
    lastLog: `切换指挥【${target.name}】（位于${penglaiRoomLabel(target.x, target.y)}，剩余 ${target.ap}/${target.maxAp} AP · ${target.roleHint}）。`
  };
}

export function penglaiMakeNoise(state: PenglaiState): PenglaiState {
  if (state.status !== "active") return state;
  const survivors = state.survivors.map(s => ({ ...s }));
  const active = survivors.find(s => s.id === state.activeSurvivorId && s.alive);
  if (!active) return state;
  if (active.ap < 1) {
    return { ...state, lastLog: `【${active.name}】剩余行动点不足 1 AP，无法敲门引兔！` };
  }
  active.ap -= 1;
  return {
    ...state,
    ap: active.ap,
    survivors,
    decoyPos: { x: active.x, y: active.y, byName: active.name },
    lastLog: `📢 【${active.name}】在${penglaiRoomLabel(active.x, active.y)}猛敲门板挑衅 (-1 AP)！地兔下回合将优先扑向此处声源！`
  };
}

export function penglaiSongBlast(state: PenglaiState): PenglaiState {
  if (state.status !== "active") return state;
  const survivors = state.survivors.map(s => ({ ...s }));
  const song = survivors.find(s => s.id === "song" && s.alive);
  if (!song) return { ...state, lastLog: "宋七已不在场上，无法发动【爆燃】！" };
  if (song.skillCooldown > 0) {
    return { ...state, lastLog: `宋七【爆燃】尚在调息冷却中（剩余 ${song.skillCooldown} 回合）！` };
  }
  if (song.ap < 1) {
    return { ...state, lastLog: "宋七发动【爆燃】需要 1 AP，当前行动点不足！" };
  }
  const sameRoom = song.x === state.rabbitPos.x && song.y === state.rabbitPos.y;
  const doorInfo = penglaiDoorKey(song.x, song.y, state.rabbitPos.x, state.rabbitPos.y);
  const openAdj = doorInfo
    ? (doorInfo.kind === "h" ? state.hDoors[doorInfo.key] : state.vDoors[doorInfo.key]) === "open"
    : false;
  if (!sameRoom && !openAdj) {
    return { ...state, lastLog: "【爆燃】需宋七与地兔同房，或隔着一扇「已推开」的相邻房门才能轰中地兔！" };
  }

  song.ap -= 1;
  song.skillCooldown = 2;
  const relics = state.relics.map(r => ({ ...r }));
  const flute = relics.find(r => r.id === "flute")!;
  let fluteMsg = "";
  if (flute.onRabbitNeck) {
    flute.onRabbitNeck = false;
    flute.x = state.rabbitPos.x;
    flute.y = state.rabbitPos.y;
    if (sameRoom) {
      flute.collected = true;
      flute.carrierId = "song";
      fluteMsg = "并一把抄起了炸落的【韩湘子·紫金竹笛】！";
    } else {
      fluteMsg = `将地兔脖子上的【韩湘子·紫金竹笛】当场炸落在${penglaiRoomLabel(flute.x, flute.y)}地上（可进房拾取或隔门【探囊】吸取）！`;
    }
  }
  const synced = syncActiveSurvivor(state, survivors);
  return {
    ...state,
    ...synced,
    survivors,
    relics,
    keys: mirrorRelicsToKeys(relics),
    rabbitStunned: true,
    lastLog: `💥 宋七怒喝发动仙法【爆燃】(-1 AP)！碎石木屑化作烈性炸药轰中地兔——地兔被炸得耳鸣踉跄（下回合 -2 AP，仅剩 1 AP），${fluteMsg || "为我们抢出绝佳空档！"}`
  };
}

export function penglaiSnatchFlute(state: PenglaiState, echoSnatchUnlocked = false): PenglaiState {
  if (state.status !== "active") return state;
  const relics = state.relics.map(r => ({ ...r }));
  const flute = relics.find(r => r.id === "flute")!;
  if (flute.collected) {
    return { ...state, lastLog: "【韩湘子·紫金竹笛】已经在我方手中了！快护送至房间十六！" };
  }
  const fx = flute.onRabbitNeck ? state.rabbitPos.x : flute.x;
  const fy = flute.onRabbitNeck ? state.rabbitPos.y : flute.y;

  const active = state.survivors.find(s => s.id === state.activeSurvivorId && s.alive);
  if (!active) return state;
  const dist = Math.abs(active.x - fx) + Math.abs(active.y - fy);
  const doorInfo = penglaiDoorKey(active.x, active.y, fx, fy);
  const doorOpen = doorInfo
    ? (doorInfo.kind === "h" ? state.hDoors[doorInfo.key] : state.vDoors[doorInfo.key]) === "open"
    : false;

  if (dist > 1 || (dist === 1 && !doorOpen && !echoSnatchUnlocked)) {
    return {
      ...state,
      lastLog: "距离太远或房门紧闭！请先推开与地兔/竹笛相邻的房门（或先激活下方【探囊】回响隔墙取物），再虎口夺笛！"
    };
  }

  flute.onRabbitNeck = false;
  flute.collected = true;
  flute.carrierId = active.id;
  flute.x = active.x;
  flute.y = active.y;

  const allCollected = relics.every(r => r.collected);
  const atExit = active.x === state.exitPos.x && active.y === state.exitPos.y;
  const wonNow = allCollected && atExit;

  return {
    ...state,
    relics,
    keys: mirrorRelicsToKeys(relics),
    rabbitSoundHint: computeRabbitSoundHint(state.rabbitPos.x, state.rabbitPos.y, state.survivors, false),
    lastLog: wonNow
      ? `🎉 【${active.name}】在房间十六夺下【紫金竹笛】，八仙四宝齐聚，蓬莱仙门轰然洞开！`
      : `🪈 虎口夺食！【${active.name}】隔门一把摘走了【韩湘子·紫金竹笛】！地兔双目赤红锁定持笛者——快关门反锁或【隔门抛笛】接力送往房间十六！`,
    status: wonNow ? "won" : "active"
  };
}

export function penglaiPassRelics(state: PenglaiState, targetSurvivorId: "player" | "chen" | "song" | "jiang"): PenglaiState {
  if (state.status !== "active") return state;
  const survivors = state.survivors.map(s => ({ ...s }));
  const active = survivors.find(s => s.id === state.activeSurvivorId && s.alive);
  const receiver = survivors.find(s => s.id === targetSurvivorId && s.alive);
  if (!active || !receiver || active.id === receiver.id) return state;
  if (active.ap < 1) return { ...state, lastLog: `【${active.name}】需要 1 AP 才能隔门抛传法宝！` };

  const carried = state.relics.filter(r => r.collected && r.carrierId === active.id);
  if (carried.length === 0) {
    return { ...state, lastLog: `【${active.name}】身上没有携带法宝或紫金笛，无需抛传。` };
  }

  const sameRoom = active.x === receiver.x && active.y === receiver.y;
  const doorInfo = penglaiDoorKey(active.x, active.y, receiver.x, receiver.y);
  const openAdj = doorInfo
    ? (doorInfo.kind === "h" ? state.hDoors[doorInfo.key] : state.vDoors[doorInfo.key]) === "open"
    : false;
  if (!sameRoom && !openAdj) {
    return { ...state, lastLog: `隔门抛传要求【${active.name}】与【${receiver.name}】同房，或相邻且中间房门处于「已推开」状态！` };
  }

  active.ap -= 1;
  const relics = state.relics.map(r =>
    r.collected && r.carrierId === active.id ? { ...r, carrierId: receiver.id, x: receiver.x, y: receiver.y } : { ...r }
  );
  const allCollected = relics.every(r => r.collected);
  const receiverAtExit = receiver.x === state.exitPos.x && receiver.y === state.exitPos.y;
  const wonNow = allCollected && receiverAtExit;

  return {
    ...state,
    ap: active.ap,
    survivors,
    relics,
    keys: mirrorRelicsToKeys(relics),
    lastLog: wonNow
      ? `🎉 绝杀接力！【${active.name}】隔门将法宝抛入房间十六，【${receiver.name}】稳稳接住按入八仙阵槽——蓬莱仙门洞开，全队脱险！`
      : `📦 原著传笛接力！【${active.name}】消耗 1 AP 将【${carried.map(c => IMMORTAL_RELIC_META[c.id].name).join("、")}】顺着地板滑传给${penglaiRoomLabel(receiver.x, receiver.y)}的【${receiver.name}】！`,
    status: wonNow ? "won" : "active"
  };
}

export function penglaiUseRelicSkill(state: PenglaiState, relicId: "sword" | "fan" | "donkey"): PenglaiState {
  if (state.status !== "active" || state.controlMode === "rabbit") return state;
  const relics = state.relics.map(r => ({ ...r }));
  const relic = relics.find(r => r.id === relicId);
  if (!relic || !relic.collected || relic.usedSkill) return state;

  const survivors = state.survivors.map(s => ({ ...s }));
  const active = survivors.find(s => s.id === state.activeSurvivorId && s.alive);
  if (!active) return state;

  if (relicId === "sword") {
    if (active.ap < 1) return { ...state, lastLog: "挥动【纯阳剑气】需要 1 AP，当前行动点不足！" };
    const sameRoom = active.x === state.rabbitPos.x && active.y === state.rabbitPos.y;
    const dInfo = penglaiDoorKey(active.x, active.y, state.rabbitPos.x, state.rabbitPos.y);
    const openAdj = dInfo
      ? (dInfo.kind === "h" ? state.hDoors[dInfo.key] : state.vDoors[dInfo.key]) === "open"
      : false;
    if (!sameRoom && !openAdj) {
      return { ...state, lastLog: "【纯阳剑气】需与地兔同房，或隔着一扇「已推开」的相邻房门才能击中地兔！" };
    }
    active.ap -= 1;
    relic.usedSkill = true;
    const flute = relics.find(r => r.id === "flute")!;
    let fluteMsg = "";
    if (flute.onRabbitNeck) {
      flute.onRabbitNeck = false;
      flute.x = state.rabbitPos.x;
      flute.y = state.rabbitPos.y;
      fluteMsg = `并一剑震落了它脖子上的【紫金竹笛】（掉落在${penglaiRoomLabel(flute.x, flute.y)}）！`;
    }
    return {
      ...state,
      ap: active.ap,
      survivors,
      relics,
      keys: mirrorRelicsToKeys(relics),
      rabbitStunned: true,
      lastLog: `🗡️ 【${active.name}】催动【纯阳剑气】(-1 AP) 斩退地兔（下回合地兔仅剩 1 AP），${fluteMsg || "争取到宝贵空档！"}`
    };
  }

  relic.usedSkill = true;
  if (relicId === "donkey") {
    active.ap += 2;
    return {
      ...state,
      ap: active.ap,
      survivors,
      relics,
      lastLog: `🫏 催动八仙神通【张果老·纸驴】（0 AP）！【${active.name}】本回合立刻获得 +2 AP（当前 ${active.ap} AP）！`
    };
  }

  const hDoors = { ...state.hDoors };
  const vDoors = { ...state.vDoors };
  let closedCount = 0;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const info = penglaiDoorKey(active.x, active.y, active.x + dx, active.y + dy);
    if (!info) continue;
    const map = info.kind === "h" ? hDoors : vDoors;
    if (map[info.key] === "open") {
      map[info.key] = "closed";
      closedCount += 1;
    }
  }
  return {
    ...state,
    relics,
    hDoors,
    vDoors,
    lastLog: `🪭 挥动八仙神通【汉钟离·芭蕉扇】（0 AP）！狂风席卷${penglaiRoomLabel(active.x, active.y)}，一口气吹关了四周 ${closedCount} 扇敞开的房门！`
  };
}

export function penglaiGrantEchoGale(state: PenglaiState): PenglaiState {
  return {
    ...state,
    galeCharges: state.galeCharges + 1,
    lastLog: "发动回响【劲风】！获得额外 1 次 0 AP 隔空吹关房门机会。"
  };
}

export function penglaiToggleDoor(
  state: PenglaiState,
  tx: number,
  ty: number,
  action: "toggle" | "lock" | "gale_close"
): PenglaiState {
  if (state.status !== "active") return state;

  // Playable Earth Rabbit mode!
  if (state.controlMode === "rabbit") {
    const info = penglaiDoorKey(state.rabbitPos.x, state.rabbitPos.y, tx, ty);
    if (!info) return state;
    const map = info.kind === "h" ? { ...state.hDoors } : { ...state.vDoors };
    const current = map[info.key];
    if (action === "lock") {
      if (current === "locked") {
        if (state.rabbitApLeft < 2) return { ...state, lastLog: "地兔解锁需要 2 AP，当前行动点不足！" };
        map[info.key] = "closed";
        const nextAp = state.rabbitApLeft - 2;
        return {
          ...state,
          ap: nextAp,
          rabbitApLeft: nextAp,
          hDoors: info.kind === "h" ? map : state.hDoors,
          vDoors: info.kind === "v" ? map : state.vDoors,
          lastLog: `🐇 你消耗 2 AP 撬开了${penglaiRoomLabel(tx, ty)}的反锁门（剩 ${nextAp} AP）。`
        };
      }
      return { ...state, lastLog: "扮演地兔时，使用「锁/解锁 (2 AP)」可撬开被逃脱者反锁的房门！" };
    }
    if (current === "locked") return { ...state, lastLog: "这扇门已被逃脱者反锁！请先切换「锁/解锁 (2 AP)」撬锁！" };
    if (state.rabbitApLeft < 1) return { ...state, lastLog: "地兔行动点不足 1 AP，请点击「结束地兔回合」！" };
    map[info.key] = current === "open" ? "closed" : "open";
    const nextAp = state.rabbitApLeft - 1;
    return {
      ...state,
      ap: nextAp,
      rabbitApLeft: nextAp,
      hDoors: info.kind === "h" ? map : state.hDoors,
      vDoors: info.kind === "v" ? map : state.vDoors,
      lastLog: `🐇 你消耗 1 AP 将通往${penglaiRoomLabel(tx, ty)}的房门${map[info.key] === "open" ? "推开（现在仅需 1 AP 即可高速窜入！）" : "合上"}。`
    };
  }

  const survivors = state.survivors.map(s => ({ ...s }));
  const active = survivors.find(s => s.id === state.activeSurvivorId && s.alive);
  if (!active) return state;
  const info = penglaiDoorKey(active.x, active.y, tx, ty);
  if (!info) return state;
  const map = info.kind === "h" ? { ...state.hDoors } : { ...state.vDoors };
  const current = map[info.key];

  if (action === "gale_close") {
    if (state.galeCharges <= 0) {
      return { ...state, lastLog: "【劲风】本局使用次数已用尽。" };
    }
    if (current !== "open") {
      return { ...state, lastLog: "这扇门已经是关闭/上锁状态，【劲风】只能吹关已打开的门！" };
    }
    map[info.key] = "closed";
    return {
      ...state,
      hDoors: info.kind === "h" ? map : state.hDoors,
      vDoors: info.kind === "v" ? map : state.vDoors,
      galeCharges: state.galeCharges - 1,
      lastLog: `【${active.name}】发动【劲风】隔空吹关房门（消耗 0 AP）！`
    };
  }

  if (action === "lock") {
    if (current === "locked") {
      if (active.ap < 2) return { ...state, lastLog: `【${active.name}】剩余 AP 不足 2 点，无法解锁！` };
      map[info.key] = "closed";
      active.ap -= 2;
      return {
        ...state,
        ap: active.ap,
        survivors,
        hDoors: info.kind === "h" ? map : state.hDoors,
        vDoors: info.kind === "v" ? map : state.vDoors,
        lastLog: `【${active.name}】消耗 2 AP 解开了房门反锁（门现为关闭状态）。`
      };
    }
    if (current === "open") {
      return { ...state, lastLog: "房门正开着！请先花 1 AP「关门」（或用 0 AP 劲风吹关），再花 2 AP「反锁」！" };
    }
    if (active.ap < 2) return { ...state, lastLog: `【${active.name}】剩余 AP 不足 2 点，无法反锁！（可切换其他有 AP 的队友行动）` };
    map[info.key] = "locked";
    active.ap -= 2;
    return {
      ...state,
      ap: active.ap,
      survivors,
      hDoors: info.kind === "h" ? map : state.hDoors,
      vDoors: info.kind === "v" ? map : state.vDoors,
      lastLog: `🔒 【${active.name}】消耗 2 AP 将房门反锁！地兔必须花 2 AP 解锁 + 1 AP 开门 = 3 AP，当回合绝对无法越过此门！`
    };
  }

  if (current === "locked") {
    return { ...state, lastLog: "这扇门已反锁！请先切换「解锁/反锁 (2 AP)」解锁后再开门。" };
  }
  if (active.ap < 1) return { ...state, lastLog: `【${active.name}】行动点已用尽，可切换其他队友继续行动或点击「结束回合」。` };
  map[info.key] = current === "open" ? "closed" : "open";
  active.ap -= 1;
  const peekedRabbit = map[info.key] === "open" && state.rabbitPos.x === tx && state.rabbitPos.y === ty;
  return {
    ...state,
    ap: active.ap,
    survivors,
    hDoors: info.kind === "h" ? map : state.hDoors,
    vDoors: info.kind === "v" ? map : state.vDoors,
    lastLog: peekedRabbit
      ? `😱 【${active.name}】推开${penglaiRoomLabel(tx, ty)}房门 (-1 AP)——迎面撞见门后的地兔与它脖子上的【紫金竹笛】！快用宋七【爆燃】、隔门【探囊】或立刻关门反锁！`
      : `【${active.name}】消耗 1 AP 将通往${penglaiRoomLabel(tx, ty)}的房门${map[info.key] === "open" ? "推开（视野已连通）" : "合上（注意：地兔移动仅需 1 AP，仅关门它花 1+1=2 AP 仍能闯入，反锁才能卡死它 3 AP！）"}。`
  };
}

export function penglaiMove(state: PenglaiState, tx: number, ty: number): PenglaiState {
  if (state.status !== "active") return state;

  // Playable Earth Rabbit mode: Rabbit moves for ONLY 1 AP!
  if (state.controlMode === "rabbit") {
    const info = penglaiDoorKey(state.rabbitPos.x, state.rabbitPos.y, tx, ty);
    if (!info) return state;
    const door = info.kind === "h" ? state.hDoors[info.key] : state.vDoors[info.key];
    if (door === "locked") return { ...state, lastLog: "这扇门被反锁了！先花 2 AP 解锁，再花 1 AP 开门！" };
    if (door === "closed") return { ...state, lastLog: "房门关闭！请先花 1 AP 推开门，再花 1 AP 高速窜入！" };
    if (state.rabbitApLeft < 1) return { ...state, lastLog: "地兔行动点已用尽，请点击「结束地兔回合」！" };

    const nextAp = state.rabbitApLeft - 1;
    const survivors = state.survivors.map(s => ({ ...s }));
    const relics = state.relics.map(r => ({ ...r }));
    const flute = relics.find(r => r.id === "flute")!;
    if (flute.onRabbitNeck) {
      flute.x = tx;
      flute.y = ty;
    }
    const caught: string[] = [];
    for (const sv of survivors) {
      if (sv.alive && sv.x === tx && sv.y === ty) {
        sv.alive = false;
        caught.push(sv.name);
        for (const r of relics) {
          if (r.collected && r.carrierId === sv.id) {
            r.collected = false;
            r.carrierId = null;
            r.onRabbitNeck = r.id === "flute";
            r.x = tx;
            r.y = ty;
          }
        }
      }
    }
    const allDead = survivors.every(s => !s.alive);
    const roomNo = penglaiRoomNumber(tx, ty);
    const searchedRooms = state.searchedRooms.includes(roomNo) ? state.searchedRooms : [...state.searchedRooms, roomNo];
    return {
      ...state,
      ap: nextAp,
      rabbitApLeft: nextAp,
      playerPos: { x: tx, y: ty },
      rabbitPos: { x: tx, y: ty },
      survivors,
      relics,
      searchedRooms,
      keys: mirrorRelicsToKeys(relics),
      lastLog: allDead
        ? "🐇 猎杀完毕！全部 4 名逃脱者已被你淘汰，你作为地兔守住了蓬莱！"
        : caught.length > 0
          ? `💥 你以 1 AP 高速窜入${penglaiRoomLabel(tx, ty)}，当场淘汰了【${caught.join("、")}】！（剩余 ${nextAp} AP）`
          : `🐇 你消耗 1 AP 高速潜入${penglaiRoomLabel(tx, ty)}（剩余 ${nextAp} AP）。`,
      status: allDead ? "won" : "active"
    };
  }

  const survivors = state.survivors.map(s => ({ ...s }));
  const active = survivors.find(s => s.id === state.activeSurvivorId && s.alive);
  if (!active) return state;
  const info = penglaiDoorKey(active.x, active.y, tx, ty);
  if (!info) return state;
  const door = info.kind === "h" ? state.hDoors[info.key] : state.vDoors[info.key];
  if (door === "locked") return { ...state, lastLog: "这扇门已反锁，无法移动！需先解锁 (2 AP) 再开门 (1 AP)。" };
  if (door === "closed") return { ...state, lastLog: "这扇门是关着的！请先花 1 AP「开门」，再花 2 AP「移动」。" };
  if (active.ap < 2) return { ...state, lastLog: `【${active.name}】移动需要 2 AP，当前剩余 ${active.ap} AP（可切换其他队友或结束回合）。` };

  active.x = tx;
  active.y = ty;
  active.ap -= 2;

  const roomNo = penglaiRoomNumber(tx, ty);
  const isNewEvenSearch = roomNo % 2 === 0 && roomNo < 16 && !state.searchedRooms.includes(roomNo);
  const searchedRooms = state.searchedRooms.includes(roomNo) ? state.searchedRooms : [...state.searchedRooms, roomNo];

  const relics = state.relics.map(r => ({ ...r }));
  let swordShieldAvailable = state.swordShieldAvailable;
  const pickedNames: string[] = [];

  for (const r of relics) {
    if (!r.collected && !r.onRabbitNeck && r.x === tx && r.y === ty) {
      r.collected = true;
      r.carrierId = active.id;
      pickedNames.push(`${IMMORTAL_RELIC_META[r.id].icon}【${IMMORTAL_RELIC_META[r.id].name}】`);
      if (r.id === "sword") swordShieldAvailable = true;
    }
    if (r.collected && r.carrierId === active.id) {
      r.x = tx;
      r.y = ty;
    }
  }

  let exploreHint = "";
  if (pickedNames.length === 0) {
    const hiddenGround = relics.filter(r => !r.collected && !r.onRabbitNeck);
    if (hiddenGround.length > 0) {
      const nearest = [...hiddenGround].sort(
        (a, b) => (Math.abs(a.x - tx) + Math.abs(a.y - ty)) - (Math.abs(b.x - tx) + Math.abs(b.y - ty))
      )[0];
      const dx = nearest.x - tx;
      const dy = nearest.y - ty;
      const dir = `${dy < 0 ? "北" : dy > 0 ? "南" : ""}${dx < 0 ? "西" : dx > 0 ? "东" : ""}方`;
      exploreHint = `（此房未藏法宝，但隐约感应到${dir}有微弱八仙灵气！）`;
    } else if (isNewEvenSearch) {
      exploreHint = "（所有散落法宝已找齐，现在只需夺下地兔脖子上的【紫金竹笛】！）";
    }
  }

  const hitRabbit = tx === state.rabbitPos.x && ty === state.rabbitPos.y;
  let rabbitClashMsg = "";
  let rabbitStunned = state.rabbitStunned;

  if (hitRabbit) {
    const flute = relics.find(r => r.id === "flute")!;
    if (active.id === "jiang" && active.undyingCharges > 0) {
      active.undyingCharges -= 1;
      rabbitStunned = true;
      if (flute.onRabbitNeck) {
        flute.onRabbitNeck = false;
        flute.collected = true;
        flute.carrierId = "jiang";
        flute.x = tx;
        flute.y = ty;
        rabbitClashMsg = "🧟 姜十悍然闯入地兔房发动【不死躯】！任凭地兔撕咬硬生生不倒，反手扯下它脖子上的【韩湘子·紫金竹笛】并死死抱住地兔（下回合地兔 -2 AP）！";
      } else {
        rabbitClashMsg = "🧟 姜十发动【不死躯】硬抗地兔扑杀并死死抱住地兔（下回合地兔 -2 AP）！";
      }
    } else if (swordShieldAvailable) {
      swordShieldAvailable = false;
      rabbitStunned = true;
      rabbitClashMsg = `🗡️ 【吕洞宾·纯阳剑】自动护主！凛冽剑气挡下地兔必杀一击并震退地兔，救下【${active.name}】一命！`;
    } else {
      active.alive = false;
      for (const r of relics) {
        if (r.collected && r.carrierId === active.id) {
          r.collected = false;
          r.carrierId = null;
          r.x = tx;
          r.y = ty;
        }
      }
      rabbitClashMsg = `💥 【${active.name}】误入地兔所在的${penglaiRoomLabel(tx, ty)}惨遭撕碎（携带法宝遗落在原地）！`;
    }
  }

  const anyAlive = survivors.some(s => s.alive);
  const allRelics = relics.every(r => r.collected);
  const collectedCount = relics.filter(r => r.collected).length;
  const atExit = tx === state.exitPos.x && ty === state.exitPos.y;
  const escaped = active.alive && allRelics && atExit;
  const synced = syncActiveSurvivor(state, survivors);

  return {
    ...state,
    ...synced,
    survivors,
    searchedRooms,
    relics,
    swordShieldAvailable,
    rabbitStunned,
    keys: mirrorRelicsToKeys(relics),
    rabbitSoundHint: computeRabbitSoundHint(state.rabbitPos.x, state.rabbitPos.y, survivors, relics.find(r => r.id === "flute")!.onRabbitNeck),
    lastLog: rabbitClashMsg
      ? rabbitClashMsg
      : escaped
        ? `🎉 八仙过海，各显神通！【${active.name}】携齐四件八仙法宝踏入终点【房间十六】，对联金光大作，蓬莱逃生门轰然开启！`
        : pickedNames.length > 0
          ? `✨ 【${active.name}】探索【${penglaiRoomLabel(tx, ty)}】，意外寻获八仙法宝 ${pickedNames.join("、")}（总进度 ${collectedCount}/4）！`
          : atExit
            ? `【${active.name}】抵达对角线终点【房间十六】，门上刻着「剑莲驴篮笛书扇拐」——还差 ${4 - collectedCount} 件八仙信物方可开启仙门！`
            : `【${active.name}】消耗 2 AP 潜行至【${penglaiRoomLabel(tx, ty)}】。${exploreHint}`,
    status: !anyAlive ? "lost" : escaped ? "won" : "active"
  };
}

function runPenglaiAiSurvivors(
  survivors: PenglaiSurvivor[],
  aiIds: Array<"player" | "chen" | "song" | "jiang">,
  hDoors: Record<string, DoorState>,
  vDoors: Record<string, DoorState>,
  relics: PenglaiRelicItem[],
  searchedRooms: number[],
  rabbitPos: { x: number; y: number },
  exitPos: { x: number; y: number }
): { notes: string[]; swordPicked: boolean; aiEscaped: boolean } {
  const notes: string[] = [];
  let swordPicked = false;
  let aiEscaped = false;

  for (const sv of survivors) {
    if (!sv.alive || !aiIds.includes(sv.id) || sv.ap <= 0) continue;

    // 1) If adjacent to Rabbit and door is closed, lock it (2 AP)!
    const adjRabbit = penglaiDoorKey(sv.x, sv.y, rabbitPos.x, rabbitPos.y);
    if (adjRabbit) {
      const map = adjRabbit.kind === "h" ? hDoors : vDoors;
      if (map[adjRabbit.key] === "open" && sv.ap >= 3) {
        map[adjRabbit.key] = "locked";
        sv.ap -= 3;
        notes.push(`🔒 ${sv.name}在${penglaiRoomLabel(sv.x, sv.y)}火速关门反锁挡住地兔 (-3 AP)`);
        continue;
      }
      if (map[adjRabbit.key] === "closed" && sv.ap >= 2) {
        map[adjRabbit.key] = "locked";
        sv.ap -= 2;
        notes.push(`🔒 ${sv.name}在${penglaiRoomLabel(sv.x, sv.y)}反锁房门卡住地兔 (-2 AP)`);
        continue;
      }
    }

    // 2) Pick target: if all 4 relics collected -> Room 16; else nearest unsearched room away from Rabbit!
    const allRelics = relics.every(r => r.collected);
    const neighbors: Array<{ nx: number; ny: number; info: { kind: "h" | "v"; key: string }; door: DoorState; score: number }> = [];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = sv.x + dx;
      const ny = sv.y + dy;
      if (nx < 0 || nx > 3 || ny < 0 || ny > 3) continue;
      if (nx === rabbitPos.x && ny === rabbitPos.y) continue;
      const info = penglaiDoorKey(sv.x, sv.y, nx, ny);
      if (!info) continue;
      const door = info.kind === "h" ? hDoors[info.key] : vDoors[info.key];
      if (door === "locked") continue;
      const rNo = penglaiRoomNumber(nx, ny);
      const distExit = Math.abs(exitPos.x - nx) + Math.abs(exitPos.y - ny);
      const distRabbit = Math.abs(rabbitPos.x - nx) + Math.abs(rabbitPos.y - ny);
      const unsearchedBonus = searchedRooms.includes(rNo) ? 0 : 12;
      const score = allRelics
        ? -distExit * 5 + distRabbit
        : unsearchedBonus + distRabbit * 2 - (door === "open" ? 0 : 1);
      neighbors.push({ nx, ny, info, door, score });
    }
    neighbors.sort((a, b) => b.score - a.score);
    const best = neighbors[0];
    if (!best) continue;
    const map = best.info.kind === "h" ? hDoors : vDoors;
    if (best.door === "closed" && sv.ap >= 3) {
      map[best.info.key] = "open";
      sv.ap -= 1;
    }
    if (map[best.info.key] === "open" && sv.ap >= 2) {
      sv.x = best.nx;
      sv.y = best.ny;
      sv.ap -= 2;
      const rNo = penglaiRoomNumber(sv.x, sv.y);
      if (!searchedRooms.includes(rNo)) searchedRooms.push(rNo);
      let foundText = "";
      for (const r of relics) {
        if (!r.collected && !r.onRabbitNeck && r.x === sv.x && r.y === sv.y) {
          r.collected = true;
          r.carrierId = sv.id;
          foundText = `，搜获${IMMORTAL_RELIC_META[r.id].icon}【${IMMORTAL_RELIC_META[r.id].name}】！`;
          if (r.id === "sword") swordPicked = true;
        }
        if (r.collected && r.carrierId === sv.id) {
          r.x = sv.x;
          r.y = sv.y;
        }
      }
      notes.push(`🤝 ${sv.name}探索进入${penglaiRoomLabel(sv.x, sv.y)}${foundText}`);
      if (relics.every(r => r.collected) && sv.x === exitPos.x && sv.y === exitPos.y) {
        aiEscaped = true;
      }
    }
  }
  return { notes, swordPicked, aiEscaped };
}

export function penglaiEndTurn(state: PenglaiState): PenglaiState {
  if (state.status !== "active") return state;
  const survivors = state.survivors.map(s => ({ ...s, skillCooldown: Math.max(0, s.skillCooldown - 1) }));
  const relics = state.relics.map(r => ({ ...r }));
  const searchedRooms = [...state.searchedRooms];
  let swordShieldAvailable = state.swordShieldAvailable;
  let rx = state.rabbitPos.x;
  let ry = state.rabbitPos.y;
  const hDoors = { ...state.hDoors };
  const vDoors = { ...state.vDoors };

  // Playable Earth Rabbit mode: ending turn runs ALL 4 AI survivors!
  if (state.controlMode === "rabbit") {
    const aiRes = runPenglaiAiSurvivors(
      survivors,
      ["player", "chen", "song", "jiang"],
      hDoors,
      vDoors,
      relics,
      searchedRooms,
      { x: rx, y: ry },
      state.exitPos
    );
    if (aiRes.swordPicked) swordShieldAvailable = true;
    for (const s of survivors) {
      if (s.alive) {
        s.maxAp = 3;
        s.ap = 3;
      }
    }
    const nextTurn = state.turn + 1;
    const sunsetLost = nextTurn > state.sunsetTurn;
    const lost = aiRes.aiEscaped || sunsetLost;
    return {
      ...state,
      turn: nextTurn,
      ap: 3,
      maxAp: 3,
      rabbitApLeft: 3,
      survivors,
      relics,
      searchedRooms,
      swordShieldAvailable,
      keys: mirrorRelicsToKeys(relics),
      hDoors,
      vDoors,
      rabbitTurnSteps: aiRes.notes.length > 0 ? aiRes.notes : ["逃脱者们屏息潜伏在迷雾中，暂无动静……"],
      lastLog: aiRes.aiEscaped
        ? "逃脱者集齐八仙法宝冲出了房间十六——你扮演地兔未能守住蓬莱！"
        : sunsetLost
          ? "🌅 酉时日落天黑！仍有逃脱者存活，按规则你被迫下班离场——猎杀失败！"
          : `4 名逃脱者行动完毕！你的地兔已恢复 3 AP（第 ${nextTurn}/${state.sunsetTurn} 回合）！`,
      status: lost ? "lost" : "active"
    };
  }

  // Solo + 3 AI Teammates mode: let 2号/3号/4号 AI teammates act before Rabbit moves!
  const aiNotes: string[] = [];
  if (state.controlMode === "solo_ai") {
    const aiRes = runPenglaiAiSurvivors(
      survivors,
      ["chen", "song", "jiang"],
      hDoors,
      vDoors,
      relics,
      searchedRooms,
      { x: rx, y: ry },
      state.exitPos
    );
    if (aiRes.swordPicked) swordShieldAvailable = true;
    aiNotes.push(...aiRes.notes);
    if (aiRes.aiEscaped) {
      return {
        ...state,
        survivors,
        relics,
        searchedRooms,
        swordShieldAvailable,
        keys: mirrorRelicsToKeys(relics),
        hDoors,
        vDoors,
        rabbitTurnSteps: aiNotes,
        lastLog: "🎉 队友携齐全部八仙法宝冲出【房间十六】——全队协作通关！",
        status: "won"
      };
    }
  }

  const turnMaxAp = state.rabbitStunned ? 1 : 3;
  let rabbitAp = turnMaxAp;

  const aliveList = survivors.filter(s => s.alive);
  if (aliveList.length === 0) return { ...state, status: "lost" };

  const flute = relics.find(r => r.id === "flute")!;
  const fluteCarrier = !flute.onRabbitNeck && flute.collected
    ? aliveList.find(s => s.id === flute.carrierId)
    : undefined;
  const nearestSurvivor = [...aliveList].sort(
    (a, b) => (Math.abs(a.x - rx) + Math.abs(a.y - ry)) - (Math.abs(b.x - rx) + Math.abs(b.y - ry))
  )[0];

  const targetPos = state.decoyPos
    ? { x: state.decoyPos.x, y: state.decoyPos.y, label: `声源【${penglaiRoomLabel(state.decoyPos.x, state.decoyPos.y)}】（${state.decoyPos.byName}敲门引诱）` }
    : fluteCarrier
      ? { x: fluteCarrier.x, y: fluteCarrier.y, label: `夺笛者【${fluteCarrier.name}】（${penglaiRoomLabel(fluteCarrier.x, fluteCarrier.y)}）` }
      : { x: nearestSurvivor.x, y: nearestSurvivor.y, label: `最近的【${nearestSurvivor.name}】（${penglaiRoomLabel(nearestSurvivor.x, nearestSurvivor.y)}）` };

  const steps: string[] = [
    ...aiNotes,
    `地兔回合开始（${state.rabbitStunned ? "受震伤仅 1 AP" : "共 3 AP"}，原著高速规则：解锁 2 AP / 开门 1 AP / 移动 1 AP），追击目标：${targetPos.label}`
  ];
  const caughtNames: string[] = [];

  while (rabbitAp > 0 && (rx !== targetPos.x || ry !== targetPos.y)) {
    const candidates: Array<{ nx: number; ny: number; dist: number; cost: number; door: DoorState; info: { kind: "h" | "v"; key: string } }> = [];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = rx + dx;
      const ny = ry + dy;
      if (nx < 0 || nx > 3 || ny < 0 || ny > 3) continue;
      const info = penglaiDoorKey(rx, ry, nx, ny);
      if (!info) continue;
      const door = info.kind === "h" ? hDoors[info.key] : vDoors[info.key];
      const dist = Math.abs(targetPos.x - nx) + Math.abs(targetPos.y - ny);
      const cost = door === "open" ? 1 : door === "closed" ? 2 : 4;
      candidates.push({ nx, ny, dist, cost, door, info });
    }
    candidates.sort((a, b) => a.dist - b.dist || a.cost - b.cost);
    const best = candidates[0];
    if (!best) break;
    const map = best.info.kind === "h" ? hDoors : vDoors;

    if (best.door === "locked") {
      if (rabbitAp < 2) {
        steps.push(`面对反锁房门，剩余 ${rabbitAp} AP 不足解锁（需 2 AP），地兔被死死挡在${penglaiRoomLabel(rx, ry)}！`);
        break;
      }
      map[best.info.key] = "closed";
      rabbitAp -= 2;
      steps.push(`撬开${penglaiRoomLabel(rx, ry)}→${penglaiRoomLabel(best.nx, best.ny)}的反锁门 (-2 AP，剩 ${rabbitAp} AP)`);
      if (rabbitAp >= 1) {
        map[best.info.key] = "open";
        rabbitAp -= 1;
        steps.push(`推开房门 (-1 AP，剩 0 AP)——反锁门成功耗光地兔全部 3 AP，当回合无法闯入！`);
      }
      break;
    }

    if (best.door === "closed") {
      map[best.info.key] = "open";
      rabbitAp -= 1;
      steps.push(`推开${penglaiRoomLabel(rx, ry)}↔${penglaiRoomLabel(best.nx, best.ny)}未反锁房门 (-1 AP，剩 ${rabbitAp} AP)`);
      if (rabbitAp < 1) {
        steps.push(`行动点耗尽，地兔停在${penglaiRoomLabel(rx, ry)}门前！`);
        break;
      }
      rx = best.nx;
      ry = best.ny;
      rabbitAp -= 1;
      steps.push(`高速窜入${penglaiRoomLabel(rx, ry)} (-1 AP，剩 ${rabbitAp} AP)`);
    } else {
      rx = best.nx;
      ry = best.ny;
      rabbitAp -= 1;
      steps.push(`经敞开房门高速窜入${penglaiRoomLabel(rx, ry)} (-1 AP，剩 ${rabbitAp} AP)`);
    }

    if (flute.onRabbitNeck) {
      flute.x = rx;
      flute.y = ry;
    }

    const victims = survivors.filter(s => s.alive && s.x === rx && s.y === ry);
    if (victims.length > 0) {
      const jiangHere = victims.find(s => s.id === "jiang" && s.undyingCharges > 0);
      const chenScapegoat = survivors.find(s => {
        if (s.id !== "chen" || !s.alive || s.undyingCharges <= 0) return false;
        if (s.x === rx && s.y === ry) return true;
        const dInfo = penglaiDoorKey(s.x, s.y, rx, ry);
        return dInfo ? (dInfo.kind === "h" ? hDoors[dInfo.key] : vDoors[dInfo.key]) === "open" : false;
      });

      if (jiangHere) {
        jiangHere.undyingCharges -= 1;
        if (flute.onRabbitNeck) {
          flute.onRabbitNeck = false;
          flute.collected = true;
          flute.carrierId = "jiang";
          flute.x = rx;
          flute.y = ry;
          steps.push("🧟 姜十发动仙法【不死躯】硬抗撕咬，反手扯下地兔脖子上的【紫金竹笛】并死死抱住地兔！");
        } else {
          steps.push("🧟 姜十发动仙法【不死躯】正面抱死地兔，挡下致命扑杀！");
        }
        break;
      } else if (chenScapegoat) {
        chenScapegoat.undyingCharges -= 1;
        steps.push(`🗣️ 陈俊南发动仙法【替罪】！替${penglaiRoomLabel(rx, ry)}的队友硬扛下地兔必杀一击并逼停地兔！`);
        break;
      } else if (swordShieldAvailable) {
        swordShieldAvailable = false;
        steps.push("🗡️ 【吕洞宾·纯阳剑】爆发纯阳剑气，格挡地兔利爪并逼停地兔！");
        break;
      } else {
        const victim = victims[0];
        victim.alive = false;
        caughtNames.push(victim.name);
        for (const r of relics) {
          if (r.collected && r.carrierId === victim.id) {
            if (r.id === "flute") {
              r.collected = false;
              r.onRabbitNeck = true;
              r.carrierId = null;
              r.x = rx;
              r.y = ry;
              steps.push(`💥 地兔扑杀【${victim.name}】并夺回了【紫金竹笛】！`);
            } else {
              r.collected = false;
              r.carrierId = null;
              r.x = rx;
              r.y = ry;
            }
          }
        }
        if (!flute.onRabbitNeck) {
          steps.push(`💥 地兔在${penglaiRoomLabel(rx, ry)}扑杀了【${victim.name}】！`);
        }
        break;
      }
    }
  }

  for (const s of survivors) {
    if (s.alive) {
      s.maxAp = 3;
      s.ap = 3;
    }
  }
  const remainingAlive = survivors.filter(s => s.alive);
  const allDead = remainingAlive.length === 0;
  const nextTurn = state.turn + 1;
  const sunsetSurvived = !allDead && nextTurn > state.sunsetTurn;
  const synced = syncActiveSurvivor(state, survivors);
  const apSpent = turnMaxAp - rabbitAp;

  return {
    ...state,
    ...synced,
    turn: nextTurn,
    survivors,
    decoyPos: null,
    rabbitPos: { x: rx, y: ry },
    rabbitStunned: false,
    searchedRooms,
    relics,
    swordShieldAvailable,
    keys: mirrorRelicsToKeys(relics),
    hDoors,
    vDoors,
    rabbitMaxAp: turnMaxAp,
    rabbitLastApSpent: apSpent,
    rabbitSoundHint: computeRabbitSoundHint(rx, ry, survivors, flute.onRabbitNeck),
    rabbitTurnSteps: steps,
    lastLog: allDead
      ? `地兔消耗 ${apSpent}/${turnMaxAp} AP 淘汰了最后一名队员——全队覆没！`
      : sunsetSurvived
        ? "🌅 酉时日落天黑！触发原著《蓬莱》不限时隐藏铁律——卯兔轻叹一声摘下【紫金竹笛】留在原地准点下班离场，存活队员全员安全通关！"
        : caughtNames.length > 0
          ? `地兔消耗 ${apSpent}/${turnMaxAp} AP 淘汰了【${caughtNames.join("、")}】，剩余 ${remainingAlive.length} 名队员全员恢复 3 AP！`
          : `地兔消耗 ${apSpent}/${turnMaxAp} AP 行动完毕。进入第 ${nextTurn}/${state.sunsetTurn} 回合，小队全员恢复 3 AP！`,
    status: allDead ? "lost" : sunsetSurvived ? "won" : "active"
  };
}

// ==================== 7. 亥猪 · 《黑白概率局》 ====================
export type BowlProbState = {
  stage: 1 | 2;
  leftBlack: number;
  leftWhite: number;
  wins: number;
  attemptsLeft: number;
  lastWinChancePct: number;
  lastDraw: { bowl: "left" | "right"; stone: "black" | "white" } | null;
  lastLog: string;
  status: "active" | "won" | "lost";
};

export function createBowlProbState(): BowlProbState {
  return {
    stage: 1,
    leftBlack: 25,
    leftWhite: 25,
    wins: 0,
    attemptsLeft: 4,
    lastWinChancePct: 50,
    lastDraw: null,
    lastLog: "50 颗黑子、50 颗白子分入左右两碗。亥猪蒙眼随机挑一碗抽一子，抽中黑子即胜！试着把胜率推向理论极限！",
    status: "active"
  };
}

export function calcBowlWinProbability(leftBlack: number, leftWhite: number, stage: 1 | 2): number {
  const rightBlack = 50 - leftBlack;
  const rightWhite = 50 - leftWhite + (stage === 2 ? 10 : 0); // Stage 2: Pig sneaks +10 white balls into fuller bowl
  const leftTotal = leftBlack + leftWhite;
  const rightTotal = rightBlack + rightWhite;
  const pLeft = leftTotal > 0 ? leftBlack / leftTotal : 0;
  const pRight = rightTotal > 0 ? rightBlack / rightTotal : 0;
  return Number((((pLeft + pRight) / 2) * 100).toFixed(2));
}

export function drawBlackWhiteBowl(state: BowlProbState, leftBlack: number, leftWhite: number): BowlProbState {
  if (state.status !== "active") return state;
  const lb = Math.max(0, Math.min(50, Math.floor(leftBlack)));
  const lw = Math.max(0, Math.min(50, Math.floor(leftWhite)));
  if (lb + lw === 0 || lb + lw === 100) {
    return { ...state, lastLog: "两只碗都不能为空，请至少在每只碗里放 1 颗棋子！" };
  }
  const pct = calcBowlWinProbability(lb, lw, state.stage);
  // Deterministic reward for discovering the mathematical optimal strategy (>= 70%)
  const optimalHit = pct >= 70;
  const nextWins = state.wins + (optimalHit ? 1 : 0);
  const nextAttempts = state.attemptsLeft - 1;

  const pickedBowl: "left" | "right" = lb <= 2 && lw === 0 ? "left" : "right";
  if (optimalHit && state.stage === 1) {
    return {
      ...state,
      stage: 2,
      leftBlack: lb,
      leftWhite: lw,
      wins: nextWins,
      lastWinChancePct: pct,
      lastDraw: { bowl: pickedBowl, stone: "black" },
      lastLog: `绝妙数学破局！你的黑子胜率高达 ${pct}%（单碗放 1 黑极致拉升概率），一举抽中黑子！进入进阶局（亥猪往右碗偷加了 10 颗白子）！`
    };
  }
  if (optimalHit && state.stage === 2) {
    return {
      ...state,
      leftBlack: lb,
      leftWhite: lw,
      wins: nextWins,
      lastWinChancePct: pct,
      lastDraw: { bowl: pickedBowl, stone: "black" },
      lastLog: `哪怕亥猪暗加毒白子，你的分配依然将胜率锁定在 ${pct}%！连续抽中黑子，亥猪彻底服气！`,
      status: "won"
    };
  }
  return {
    ...state,
    leftBlack: lb,
    leftWhite: lw,
    attemptsLeft: nextAttempts,
    lastWinChancePct: pct,
    lastDraw: { bowl: "right", stone: "white" },
    lastLog: `当前分配的黑子胜率仅为 ${pct}%，亥猪蒙眼抽中了白子！（提示：试试把一只碗做成「100% 必出黑子」的极简碗！）`,
    status: nextAttempts <= 0 ? "lost" : "active"
  };
}

// ==================== 8. 地虎（赔钱虎）· 《狭路相逢》 ====================
export type BridgeMove = "charge" | "shield" | "sidestep" | "feint";

export type NarrowBridgeState = {
  seed: number;
  turn: number;
  position: number; // 0..8 (starts at 4; >= 8 win, <= 0 lose)
  tigerScript: BridgeMove[];
  tigerIntent: BridgeMove;
  lastPlayerMove: BridgeMove | null;
  lastTigerMove: BridgeMove | null;
  lastDelta: number;
  qiaoUsed: boolean;
  chenUsed: boolean;
  forcedCharge: boolean;
  lastLog: string;
  status: "active" | "won" | "lost";
};

const TIGER_BRIDGE_SCRIPT: BridgeMove[] = ["charge", "feint", "shield", "charge", "sidestep", "charge"];

export function createNarrowBridgeState(seed?: number): NarrowBridgeState {
  const moves: BridgeMove[] = ["charge", "shield", "sidestep", "feint"];
  let tigerScript = [...TIGER_BRIDGE_SCRIPT];
  if (seed !== undefined) {
    const rng = createSeededRng(seed);
    tigerScript = Array.from({ length: 8 }, () => moves[Math.floor(rng() * moves.length)]);
  }
  return {
    seed: seed ?? 0,
    turn: 1,
    position: 4,
    tigerScript,
    tigerIntent: tigerScript[0],
    lastPlayerMove: null,
    lastTigerMove: null,
    lastDelta: 0,
    qiaoUsed: false,
    chenUsed: false,
    forcedCharge: false,
    lastLog: "二十米悬空细钢独木桥！把地虎推下桥或推进到最右端摸到虎旗即胜！",
    status: "active"
  };
}

export function stepNarrowBridge(state: NarrowBridgeState, move: BridgeMove): NarrowBridgeState {
  if (state.status !== "active") return state;
  const enemy: BridgeMove = state.forcedCharge ? "charge" : state.tigerIntent;
  let delta = 0;
  let log = "";

  if (move === "charge" && enemy === "feint") { delta = 2; log = "你迎头【全力冲锋】撞碎地虎虚晃，猛推 +2 格！"; }
  else if (move === "sidestep" && enemy === "charge") { delta = 2; log = "精准【侧身卸力】把猛冲的赔钱虎借力甩退，前推 +2 格！"; }
  else if (move === "shield" && enemy === "charge") { delta = 1; log = "【铁壁架盾】死扛虎爪并反震，推进 +1 格！"; }
  else if (move === "feint" && enemy === "shield") { delta = 2; log = "【虚晃诱敌】骗开地虎架势，抢步前推 +2 格！"; }
  else if (move === enemy) { delta = 0; log = "双方招式相撞，桥面剧震，僵持在原地！"; }
  else { delta = -1; log = "地虎借力反推，我方脚步后滑 -1 格！"; }

  const nextPos = Math.max(0, Math.min(8, state.position + delta));
  const nextTurn = state.turn + 1;
  const status = nextPos >= 8 ? "won" : nextPos <= 0 ? "lost" : "active";
  return {
    ...state,
    turn: nextTurn,
    position: nextPos,
    tigerIntent: state.tigerScript[(nextTurn - 1) % state.tigerScript.length],
    lastPlayerMove: move,
    lastTigerMove: enemy,
    lastDelta: delta,
    forcedCharge: false,
    lastLog: status === "won" ? "你一把摸到右端虎旗！赔钱虎哈哈大笑认输结盟！" : log,
    status
  };
}

// ==================== 9. 丑牛（女 · 刑官）· 《拔河》 ====================
export type TugOfWarState = {
  round: number;
  ropeGauge: number; // 0..100 (starts at 42; >= 100 win, <= 0 lose)
  galeUsed: boolean;
  refusedSacrifices: number;
  sacrificedAny: boolean;
  temptationOpen: boolean;
  lastPullFeedback: "perfect" | "good" | "miss" | "refuse" | null;
  lastLog: string;
  status: "active" | "won" | "lost";
};

export function createTugOfWarState(): TugOfWarState {
  return {
    round: 1,
    ropeGauge: 42,
    galeUsed: false,
    refusedSacrifices: 0,
    sacrificedAny: false,
    temptationOpen: false,
    lastPullFeedback: null,
    lastLog: "女地牛单手抓绳气场惊人！看准节拍点击共振拉绳，千万别落入「献祭队友翻倍奖励」的致命陷阱！",
    status: "active"
  };
}

export function pullTugRope(state: TugOfWarState, accuracy: "perfect" | "good" | "miss"): TugOfWarState {
  if (state.status !== "active") return state;
  const gain = accuracy === "perfect" ? 24 : accuracy === "good" ? 13 : -8;
  const oxPull = state.galeUsed ? 6 : 11;
  const nextGauge = Math.max(0, Math.min(100, state.ropeGauge + gain - oxPull));
  const nextRound = state.round + 1;
  const openTempt = !state.sacrificedAny && state.refusedSacrifices < 2 && nextRound % 2 === 0 && nextGauge < 80;
  return {
    ...state,
    round: nextRound,
    ropeGauge: nextGauge,
    temptationOpen: openTempt,
    lastPullFeedback: accuracy,
    lastLog:
      nextGauge >= 100
        ? "全员零牺牲硬生生把女地牛拉过中线！丑牛眼露赞许，暗中托付列车「对位击杀」最高调度权！"
        : accuracy === "perfect"
          ? `完美共振！齐心猛拉（净推进 +${gain - oxPull}）！`
          : accuracy === "good"
            ? `稳步发力（净推进 +${gain - oxPull}）。`
            : "节拍失误！女地牛趁机猛拽麻绳！",
    status: nextGauge >= 100 ? "won" : nextGauge <= 0 ? "lost" : "active"
  };
}

export function respondTugTemptation(state: TugOfWarState, acceptSacrifice: boolean): TugOfWarState {
  if (!state.temptationOpen) return state;
  if (acceptSacrifice) {
    return {
      ...state,
      temptationOpen: false,
      sacrificedAny: true,
      ropeGauge: Math.max(0, state.ropeGauge - 20),
      lastPullFeedback: "miss",
      lastLog: "你动摇选择了献祭——队友的信任瞬间瓦解，信念暴跌，反倒被女地牛冷笑着一拽到底！（零牺牲方为真解！）",
      status: "lost"
    };
  }
  return {
    ...state,
    temptationOpen: false,
    refusedSacrifices: state.refusedSacrifices + 1,
    ropeGauge: Math.min(95, state.ropeGauge + 14),
    lastPullFeedback: "refuse",
    lastLog: "你当场撕碎了「开业大酬宾」血契！全队信念暴涨，麻绳猛然回拉 +14！"
  };
}

// ==================== 10. 辰龙（道城地阴龙 · 女）· 《仓颉棋》 ====================
export const CANGJIE_RADICAL_DICT: Record<string, { char: string; pinyin: string }> = {
  "木+相": { char: "想", pinyin: "xiǎng" },
  "心+相": { char: "想", pinyin: "xiǎng" },
  "人+木": { char: "休", pinyin: "xiū" },
  "日+月": { char: "明", pinyin: "míng" },
  "田+力": { char: "男", pinyin: "nán" },
  "女+子": { char: "好", pinyin: "hǎo" },
  "人+言": { char: "信", pinyin: "xìn" },
  "言+舌": { char: "话", pinyin: "huà" },
  "火+包": { char: "炮", pinyin: "pào" },
  "口+鸟": { char: "鸣", pinyin: "míng" },
  "手+目": { char: "看", pinyin: "kàn" },
  "木+目": { char: "相", pinyin: "xiāng" },
  "人+王": { char: "全", pinyin: "quán" },
  "口+十": { char: "叶", pinyin: "yè" },
  "日+生": { char: "星", pinyin: "xīng" },
  "水+木": { char: "沐", pinyin: "mù" },
  "火+木": { char: "焚", pinyin: "fén" },
  "木+子": { char: "李", pinyin: "lǐ" },
  "女+马": { char: "妈", pinyin: "mā" },
  "口+马": { char: "吗", pinyin: "ma" },
  "人+云": { char: "会", pinyin: "huì" },
  "言+午": { char: "许", pinyin: "xǔ" },
  "木+风": { char: "枫", pinyin: "fēng" },
  "日+青": { char: "晴", pinyin: "qíng" },
  "水+青": { char: "清", pinyin: "qīng" },
  "心+青": { char: "情", pinyin: "qíng" },
  "人+主": { char: "住", pinyin: "zhù" },
  "手+分": { char: "扮", pinyin: "bàn" },
  "口+门": { char: "问", pinyin: "wèn" },
  "耳+门": { char: "闻", pinyin: "wén" },
  "日+门": { char: "间", pinyin: "jiān" },
  "心+门": { char: "闷", pinyin: "mèn" },
  "木+寸": { char: "村", pinyin: "cūn" },
  "人+门": { char: "们", pinyin: "men" },
  "口+天": { char: "吞", pinyin: "tūn" },
  "人+本": { char: "体", pinyin: "tǐ" }
};

export function combineCangjieRadicals(a: string, b: string): { char: string; pinyin: string } | null {
  return CANGJIE_RADICAL_DICT[`${a}+${b}`] ?? CANGJIE_RADICAL_DICT[`${b}+${a}`] ?? null;
}

export type CangjieState = {
  phase: "draft" | "board" | "wager";
  draftedAllies: string[];
  wenQiaoyunSummoned: boolean;
  tray: string[];
  formedWords: Array<{ char: string; pinyin: string }>;
  targetWords: number;
  enemyWords: number;
  raidCharges: number;
  lastLog: string;
  status: "active" | "won" | "lost";
};

const INITIAL_CANGJIE_TRAY = ["人", "木", "日", "月", "田", "力", "女", "子", "言", "口", "门", "青", "心", "水", "火", "包"];

export function createCangjieState(seed?: number): CangjieState {
  const tray = [...INITIAL_CANGJIE_TRAY];
  if (seed !== undefined) {
    const rng = createSeededRng(seed);
    for (let i = tray.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      [tray[i], tray[j]] = [tray[j], tray[i]];
    }
  }
  return {
    phase: "draft",
    draftedAllies: ["楚天秋", "乔家劲", "陈俊南"],
    wenQiaoyunSummoned: false,
    tray,
    formedWords: [],
    targetWords: 6,
    enemyWords: 1,
    raidCharges: 2,
    lastLog: "道城《仓颉棋》红门点将台开启！先点选最后一位奇兵，再登上「凤凰衔书台」拆字造字！",
    status: "active"
  };
}

export function summonWenQiaoyunInDraft(state: CangjieState): CangjieState {
  if (state.phase !== "draft") return state;
  return {
    ...state,
    phase: "board",
    draftedAllies: [...state.draftedAllies, "文巧云"],
    wenQiaoyunSummoned: true,
    lastLog: "名册落下「文巧云」三字——青龙冷笑一声，红门却轰然洞开！早已逝去多年的文巧云神智清明地踏入棋局！请任选两枚木块在凤凰衔书台拼字（目标 6 字）！"
  };
}

export function craftCangjieWord(state: CangjieState, idxA: number, idxB: number): CangjieState {
  if (state.phase !== "board" || idxA === idxB) return state;
  const a = state.tray[idxA];
  const b = state.tray[idxB];
  if (!a || !b) return state;
  const match = combineCangjieRadicals(a, b);
  if (!match) {
    return {
      ...state,
      enemyWords: state.enemyWords + 1,
      lastLog: `「${a}」与「${b}」无法组成合法汉字，凤凰衔书台驳回！对手趁机先成 1 字（对手 ${state.enemyWords + 1} 字）。`
    };
  }
  if (state.formedWords.some(w => w.char === match.char)) {
    return { ...state, lastLog: `「${match.char}」已经在天秤上了，换一组偏旁再造新字！` };
  }
  const formedWords = [...state.formedWords, match];
  if (formedWords.length >= state.targetWords) {
    return {
      ...state,
      formedWords,
      phase: "wager",
      lastLog: `天秤轰然压胜！你造出【${match.char} (${match.pinyin})】凑齐 ${state.targetWords} 字！青龙悍然犯规引动玄武重伤——现在进入终局「文巧云赌命」节点！`
    };
  }
  return {
    ...state,
    formedWords,
    lastLog: `金光落秤！拼出汉字【${match.char} (${match.pinyin})】！（进度 ${formedWords.length}/${state.targetWords}）`
  };
}

export function raidCangjieOpponent(state: CangjieState): CangjieState {
  if (state.phase !== "board" || state.raidCharges <= 0) return state;
  const nextEnemy = Math.max(0, state.enemyWords - 1);
  return {
    ...state,
    enemyWords: nextEnemy,
    raidCharges: state.raidCharges - 1,
    lastLog: `乔家劲冲入战场区硬生生夺回对手一枚成品字！（对手降至 ${nextEnemy} 字）`
  };
}

export function resolveCangjieWager(state: CangjieState): CangjieState {
  if (state.phase !== "wager") return state;
  return {
    ...state,
    status: "won",
    lastLog: "文巧云直面地阴龙赌命，地阴龙甘愿赴死——天穹之上的【隔断】如琉璃般寸寸崩碎，全城参与者尘封的记忆如暴雨回归！"
  };
}
