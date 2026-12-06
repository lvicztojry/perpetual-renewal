/**
 * Twelve Zodiac × 天/地/人 Challenge Engine (十二生肖挑战关卡引擎).
 *
 * Pure & deterministic — no React/DOM/Node imports.
 *   - 人级 (ren): entry-level trials with real deduction / ordering puzzles
 *   - 地级 (di): intermediate high-tension multi-liar trials (beast-headed hosts)
 *   - 天级时刻 (tian): pure climax challenge unlocked ONLY at the chapter climax
 */
import type { CompanionTraitId } from "./traits";
import type { WorldAbilityId } from "./types";

export type ZodiacTier = "ren" | "di" | "tian";
export type ZodiacAnimal =
  | "rat" | "ox" | "tiger" | "rabbit" | "dragon" | "snake"
  | "horse" | "goat" | "monkey" | "rooster" | "dog" | "pig";
export type ZodiacGameKind = "search" | "escape" | "deception";

export const TIER_LABELS: Record<ZodiacTier, string> = {
  ren: "人级",
  di: "地级",
  tian: "天级时刻"
};

export type ZodiacOption = {
  id: string;
  label: string;
  sublabel?: string;
  statement?: string;
};

export type ZodiacTrialDef = {
  id: string;
  title: string;
  tier: ZodiacTier;
  zodiac: ZodiacAnimal;
  kind: ZodiacGameKind;
  hostName: string;
  hostRole: string;
  areaId: "rustyard";
  x: number;
  y: number;
  /** True for 天级时刻: hidden from the map until the chapter climax unlocks it. */
  storyClimax?: boolean;
  requiresCleared?: string[];
  intro: string;
  ruleSummary: string;
  recommendedEchoes: WorldAbilityId[];
  recommendedTraits: CompanionTraitId[];
  maxTurns: number;
  maxPhases: 1 | 3;
  rewardDao: number;
  rewardItems: Record<string, number>;
};

export type ZodiacGameSession = {
  gameId: string;
  status: "active" | "won" | "lost";
  phase: 1 | 2 | 3;
  turnsLeft: number;
  /** Inspected crate ids, opened lock ids, or eliminated/checked seat ids. */
  revealed: string[];
  /** Echoes already used this session. */
  echoUsed: string[];
  /** Whether the accompanying companion/ally has already lent a hand this session. */
  companionAssisted: boolean;
  companionId?: string;
  companionName?: string;
  companionTrait?: CompanionTraitId;
  log: string[];
};

export const ZODIAC_TRIALS: ZodiacTrialDef[] = [
  {
    id: "rustyard:ren_rat",
    title: "人鼠 · 仓库寻道",
    tier: "ren",
    zodiac: "rat",
    kind: "search",
    hostName: "人鼠",
    hostRole: "寻找类裁判",
    areaId: "rustyard",
    x: 18,
    y: 8,
    intro: "“九只编号铁箱排成三行三列，只有一只藏着真「道」。你只有三次开箱机会——盲猜可赢不了我。”",
    ruleSummary: "寻找类（人级）：3×3 共 9 只铁箱，仅 3 次机会。每次开空箱会得到行/列/奇偶线索，需交叉推理锁定目标；【探囊】可免费探查两只箱子。",
    recommendedEchoes: ["snatch"],
    recommendedTraits: ["agility", "insight"],
    maxTurns: 3,
    maxPhases: 1,
    rewardDao: 2,
    rewardItems: { timber: 1 }
  },
  {
    id: "rustyard:ren_rabbit",
    title: "人兔 · 锁死密室",
    tier: "ren",
    zodiac: "rabbit",
    kind: "escape",
    hostName: "人兔",
    hostRole: "逃脱类看守",
    areaId: "rustyard",
    x: 20,
    y: 44,
    intro: "铁门反锁，角落里还困着一位魁梧大汉「周铁」。人兔敲着玻璃：“四道联动机关，四步之内脱身——乱碰通电门会多吃一击哦。”",
    ruleSummary: "逃脱类（人级 · 场内遇良人周铁）：4 步内解开全部 4 道联动机关。须先拉断「配电总闸」再开「通电防盗门」；「铜钥匙」可助解转盘或用【探囊】0 步取出。脱困后可结识周铁。",
    recommendedEchoes: ["snatch", "keen_ear"],
    recommendedTraits: ["might", "agility", "insight"],
    maxTurns: 4,
    maxPhases: 1,
    rewardDao: 3,
    rewardItems: { stone: 1, parts: 1 }
  },
  {
    id: "rustyard:di_goat",
    title: "地羊 · 说谎者之桌",
    tier: "di",
    zodiac: "goat",
    kind: "deception",
    hostName: "地羊",
    hostRole: "欺诈类主持（兽首人身）",
    areaId: "rustyard",
    x: 54,
    y: 26,
    intro: "兽首人身的地羊重重按住桌面：“五位参与者里，恰有两人在说谎——一主谋、一同谋。找出真正偷走「道」的主谋！你只有两次指认机会。”",
    ruleSummary: "欺诈类（地级 · 同桌遇良人陆明）：5 人中恰有 2 人说谎（主谋+同谋），需交叉推演揪出「真主谋」。通关后同桌幸存者「陆明」将与你结识。",
    recommendedEchoes: ["keen_ear"],
    recommendedTraits: ["insight", "empathy"],
    maxTurns: 2,
    maxPhases: 1,
    rewardDao: 5,
    rewardItems: { lantern_post: 1 }
  },
  {
    id: "rustyard:tian_goat",
    title: "天级时刻 · 天羊终局",
    tier: "tian",
    zodiac: "goat",
    kind: "deception",
    hostName: "天羊",
    hostRole: "第一章高潮 · 天级时刻纯挑战",
    areaId: "rustyard",
    x: 76,
    y: 26,
    storyClimax: true,
    requiresCleared: ["rustyard:ren_rat", "rustyard:ren_rabbit", "rustyard:di_goat"],
    intro: "暗红天幕骤然撕裂，巨钟回响震彻外域——「天级时刻」降临！天羊立于极东高台：“通过了三场试炼，才配直面我的三重终局。准备好了吗？”",
    ruleSummary: "天级时刻（三阶段纯挑战）：①五人单真局 → ②天羊回响反转（五人单谎局）→ ③终局四面假面指认。全程仅 2 点容错，失败撤回锚点且保留线索与记忆。",
    recommendedEchoes: ["keen_ear", "snatch"],
    recommendedTraits: ["insight", "resolve", "empathy", "might"],
    maxTurns: 2,
    maxPhases: 3,
    rewardDao: 12,
    rewardItems: { flower_box: 1, lantern_post: 1 }
  }
];

export function trialById(id: string): ZodiacTrialDef | null {
  return ZODIAC_TRIALS.find(t => t.id === id) ?? null;
}

export function trialsOf(areaId: string): ZodiacTrialDef[] {
  return ZODIAC_TRIALS.filter(t => t.areaId === areaId);
}

/** A 天级时刻 climax trial only appears on the map once its story prerequisites are met. */
export function isTrialVisible(trial: ZodiacTrialDef, clearedGames: string[]): boolean {
  if (!trial.storyClimax) return true;
  return trialLockedReason(trial, clearedGames) === null;
}

export function trialAt(areaId: string, x: number, y: number, clearedGames?: string[]): ZodiacTrialDef | null {
  const found = ZODIAC_TRIALS.find(t => t.areaId === areaId && t.x === x && t.y === y) ?? null;
  if (!found) return null;
  if (clearedGames && !isTrialVisible(found, clearedGames)) return null;
  return found;
}

export function trialLockedReason(trial: ZodiacTrialDef, clearedGames: string[]): string | null {
  if (!trial.requiresCleared?.length) return null;
  const missing = trial.requiresCleared.filter(id => !clearedGames.includes(id));
  if (!missing.length) return null;
  const names = missing.map(id => trialById(id)?.hostName ?? id).join("、");
  return `「天级时刻」尚未降临：需先通过「${names}」三场试炼，触发第一章高潮。`;
}

// ------------------------------------------------ trial-specific puzzle data --

// 3×3 grid: row 1 (1,2,3), row 2 (4,5,6), row 3 (7,8,9). Target = crate_8 (row 3, col 2, even).
const RAT_CRATES: Record<string, { label: string; isTarget?: boolean; clue: string }> = {
  crate_1: { label: "1号箱（上左）", clue: "1号为空。箱壁回声偏沉——真「道」不在第一行，也不在第一列。" },
  crate_2: { label: "2号箱（上中）", clue: "2号为空。同列下方隐约有金属共鸣（真「道」就在中列 2/5/8 之中）。" },
  crate_3: { label: "3号箱（上右）", clue: "3号为空。箱底粉笔写着：“编号大于 5。”" },
  crate_4: { label: "4号箱（中左）", clue: "4号为空。第二行所有箱子都轻飘飘的（真「道」不在 4/5/6）。" },
  crate_5: { label: "5号箱（正中）", clue: "5号为空。它的正下方紧挨着一只很沉的箱子！" },
  crate_6: { label: "6号箱（中右）", clue: "6号为空。右侧整列（3/6/9）都是空壳。" },
  crate_7: { label: "7号箱（下左）", clue: "7号为空。箱盖刻着提示：“真「道」在偶数号箱，且就在第三行。”" },
  crate_8: { label: "8号箱（下中）", isTarget: true, clue: "暗扣弹开——你从 8 号箱夹层中取出了温热的真「道」！" },
  crate_9: { label: "9号箱（下右）", clue: "9号为空。它的左边紧挨着真「道」所在的箱子！" }
};

const RABBIT_LOCKS: Record<string, { label: string; sublabel: string }> = {
  lock_power: { label: "配电总闸", sublabel: "1 步切断通电门高压电（先拉闸可避免触电）" },
  lock_mesh: { label: "铁丝网后的铜钥匙", sublabel: "常规 2 步（【探囊】0 步隔空取出；拿到后解锁转盘捷径）" },
  lock_door: { label: "通电防盗门", sublabel: "断电后仅 1 步（未断电硬拉触电耗 2 步；周铁在旁协助）" },
  lock_dial: { label: "铭文密码转盘", sublabel: "常规 2 步（【灵闻】或已拿铜钥匙可 1 步解开）" }
};

// 5 seats: exactly 2 liars (4号主谋 + 5号同谋).
const DI_GOAT_SEATS: Record<string, { label: string; statement: string; isMastermind?: boolean; isAccomplice?: boolean }> = {
  seat_1: { label: "1号 · 灰袍", statement: "“主谋既不是 2 号，也不是 5 号。”" },
  seat_2: { label: "2号 · 红巾", statement: "“4 号在说谎，真主谋就在 3 号和 4 号之间。”" },
  seat_3: { label: "3号 · 陆明", statement: "“我没拿！如果 1 号说的是真话，那 4 号就是主谋。”" },
  seat_4: { label: "4号 · 铁面", statement: "“我没拿！其实是 2 号偷的，5 号可以替我作证！”", isMastermind: true },
  seat_5: { label: "5号 · 断袖", statement: "“没错，4 号是清白的，我亲眼看见 2 号动了手脚。”", isAccomplice: true }
};

// Tian-Goat Phase 1: 5 speakers, EXACTLY 1 tells the truth (丙).
const TIAN_GOAT_P1: Record<string, { label: string; statement: string; isTruth?: boolean }> = {
  p1_a: { label: "甲 · 守门人", statement: "“乙和戊之中有一人说的是真话。”" },
  p1_b: { label: "乙 · 拾荒者", statement: "“丙在撒谎，真「道」在我手里。”" },
  p1_c: { label: "丙 · 失忆者", statement: "“除了我之外，桌上所有人都在说谎。”", isTruth: true },
  p1_d: { label: "丁 · 观局人", statement: "“甲说的是真话。”" },
  p1_e: { label: "戊 · 盲眼人", statement: "“丙不是唯一说真话的人。”" }
};

// Tian-Goat Phase 2: Rule Reversal! 5 speakers, EXACTLY 1 is lying (丁).
const TIAN_GOAT_P2: Record<string, { label: string; statement: string; isLiar?: boolean }> = {
  p2_a: { label: "甲 · 守门人", statement: "“规则已经反转，现在场上只有一位说谎者。”" },
  p2_b: { label: "乙 · 拾荒者", statement: "“我刚才说谎了，但这一轮我说的是真话：丙没有说谎。”" },
  p2_c: { label: "丙 · 失忆者", statement: "“戊说的是真话，说谎的人藏在丁和甲之间。”" },
  p2_d: { label: "丁 · 观局人", statement: "“乙和丙都在说谎，别信他们！”", isLiar: true },
  p2_e: { label: "戊 · 盲眼人", statement: "“甲这一轮没有说谎。”" }
};

// Tian-Goat Phase 3: 4 masks. Target = veil_cracked.
const TIAN_GOAT_P3: Record<string, { label: string; sublabel: string; isTarget?: boolean; clue: string }> = {
  veil_white: { label: "白羊假面", sublabel: "毫无瑕疵的纯白面具（刻着“唯真”）", clue: "白羊假面轰然碎裂，只是天羊的空壳诱饵！" },
  veil_black: { label: "黑羊假面", sublabel: "缠绕暗红血雾的漆黑面具", clue: "黑羊假面反噬出一道血雾冲击，你稳住脚步退开半步！" },
  veil_bronze: { label: "赤铜假面", sublabel: "仿造巨钟纹理的假面", clue: "赤铜假面发出一声刺耳空响——真正的巨钟绝非如此！" },
  veil_cracked: { label: "裂纹假面", sublabel: "眼角渗出微弱巨钟金光的旧面具", isTarget: true, clue: "你直指裂纹假面——金光穿透暗红天幕，天羊的三重规则场彻底瓦解！" }
};

export function optionsForSession(session: ZodiacGameSession): ZodiacOption[] {
  if (session.gameId === "rustyard:ren_rat") {
    return Object.entries(RAT_CRATES).map(([id, c]) => ({
      id,
      label: c.label,
      sublabel: session.revealed.includes(id) ? "已查验（空）" : "未开启"
    }));
  }
  if (session.gameId === "rustyard:ren_rabbit") {
    return Object.entries(RABBIT_LOCKS).map(([id, l]) => ({
      id,
      label: l.label,
      sublabel: session.revealed.includes(id) ? "已解开 ✓" : l.sublabel
    }));
  }
  if (session.gameId === "rustyard:di_goat") {
    return Object.entries(DI_GOAT_SEATS).map(([id, s]) => ({
      id,
      label: s.label,
      statement: s.statement,
      sublabel: session.revealed.includes(id) ? "已排除" : undefined
    }));
  }
  if (session.gameId === "rustyard:tian_goat") {
    if (session.phase === 1) {
      return Object.entries(TIAN_GOAT_P1).map(([id, s]) => ({
        id,
        label: s.label,
        statement: s.statement,
        sublabel: session.revealed.includes(id) ? "已排除" : undefined
      }));
    }
    if (session.phase === 2) {
      return Object.entries(TIAN_GOAT_P2).map(([id, s]) => ({
        id,
        label: s.label,
        statement: s.statement,
        sublabel: session.revealed.includes(id) ? "已排除" : undefined
      }));
    }
    return Object.entries(TIAN_GOAT_P3).map(([id, m]) => ({
      id,
      label: m.label,
      sublabel: session.revealed.includes(id) ? "已碎裂（假）" : m.sublabel
    }));
  }
  return [];
}

export function startZodiacSession(
  trial: ZodiacTrialDef,
  companion?: { id: string; name: string; trait: CompanionTraitId } | null
): ZodiacGameSession {
  return {
    gameId: trial.id,
    status: "active",
    phase: 1,
    turnsLeft: trial.maxTurns,
    revealed: [],
    echoUsed: [],
    companionAssisted: false,
    ...(companion ? { companionId: companion.id, companionName: companion.name, companionTrait: companion.trait } : {}),
    log: [
      `${trial.hostName}（${TIER_LABELS[trial.tier]}）：${trial.intro}`,
      ...(trial.id === "rustyard:ren_rabbit" ? ["同室被困者「周铁」低声喊道：“别直接摸那扇通电防盗门，先把配电总闸拉下来！”"] : []),
      ...(companion ? [`${companion.name}站在你身旁，随时可以发动搭档援手。`] : [])
    ]
  };
}

export type ZodiacStepResult = {
  session: ZodiacGameSession;
  won?: boolean;
  lost?: boolean;
  echoPlayed?: WorldAbilityId;
};

/** Apply a player choice inside the active Zodiac trial. */
export function applyZodiacChoice(session: ZodiacGameSession, choiceId: string): ZodiacStepResult {
  if (session.status !== "active") return { session };
  const next = structuredClone(session);

  if (next.gameId === "rustyard:ren_rat") {
    const crate = RAT_CRATES[choiceId];
    if (!crate || next.revealed.includes(choiceId)) return { session };
    if (crate.isTarget) {
      next.status = "won";
      next.log.push(`你打开了${crate.label}：${crate.clue}`);
      return { session: next, won: true };
    }
    next.revealed.push(choiceId);
    next.turnsLeft -= 1;
    next.log.push(crate.clue);
    if (next.turnsLeft <= 0) {
      next.status = "lost";
      next.log.push("人鼠合上怀表：“三次机会用尽。记住刚才的行列线索，随时可以再来。”");
      return { session: next, lost: true };
    }
    return { session: next };
  }

  if (next.gameId === "rustyard:ren_rabbit") {
    const lock = RABBIT_LOCKS[choiceId];
    if (!lock || next.revealed.includes(choiceId)) return { session };
    let cost = 1;
    let note = "";
    if (choiceId === "lock_power") {
      cost = 1;
      note = "你果断拉下配电总闸，防盗门上的蓝白电弧瞬间熄灭！";
    } else if (choiceId === "lock_mesh") {
      cost = 2;
      note = "你借铁棍费力勾出了铁丝网后的铜钥匙——钥匙柄上还刻着转盘暗码！";
    } else if (choiceId === "lock_door") {
      const powered = !next.revealed.includes("lock_power");
      cost = powered ? 2 : 1;
      if (powered) note = "未断电硬拉防盗门遭到电击反震（多耗 1 步）！周铁一把拉住你合力掰开了门栓。";
      else note = "防盗门已断电，你和周铁合力 1 步拉开了沉重的铁栓！";
    } else if (choiceId === "lock_dial") {
      const hasShortcut = next.echoUsed.includes("keen_ear") || next.revealed.includes("lock_mesh");
      cost = hasShortcut ? 1 : 2;
      note = hasShortcut
        ? "借助暗码/灵闻轻响，你 1 步精准旋开了铭文密码转盘！"
        : "你逐位试探铭文转盘，耗费 2 步才听见锁舌弹开。";
    }

    if (cost > next.turnsLeft) {
      next.status = "lost";
      next.turnsLeft = 0;
      next.log.push(`解开「${lock.label}」需要 ${cost} 步，但剩余步数不够了。提示：先拉总闸，并用【探囊】0 步取铜钥匙！`);
      return { session: next, lost: true };
    }
    next.turnsLeft -= cost;
    next.revealed.push(choiceId);
    next.log.push(`${note}（耗 ${cost} 步）`);
    if (Object.keys(RABBIT_LOCKS).every(id => next.revealed.includes(id))) {
      next.status = "won";
      next.log.push("四道联动机关全部破解！你和周铁一同冲出人兔密室，周铁拍着胸口决定以后跟你同行！");
      return { session: next, won: true };
    }
    if (next.turnsLeft <= 0) {
      next.status = "lost";
      next.log.push("步数用尽，密室铁闸重新落下。记好顺序随时可以重开。");
      return { session: next, lost: true };
    }
    return { session: next };
  }

  if (next.gameId === "rustyard:di_goat") {
    const seat = DI_GOAT_SEATS[choiceId];
    if (!seat || next.revealed.includes(choiceId)) return { session };
    if (seat.isMastermind) {
      next.status = "won";
      next.log.push("你直指「4号 · 铁面」：“你和 5 号串通说谎，真「道」就在你手里！”铁面碎裂，真「道」滚落桌面！同桌的陆明松了口气，起身向你伸出手。");
      return { session: next, won: true };
    }
    next.revealed.push(choiceId);
    next.turnsLeft -= 1;
    if (seat.isAccomplice) {
      next.log.push("5 号脸色大变——他确实在说谎，但他只是替人打掩护的「同谋」，不是拿走真「道」的主谋！");
    } else {
      next.log.push(`${seat.label}神色坦然，他并没有说谎！仔细比对 1/2/3 号与 4/5 号的矛盾阵营。`);
    }
    if (next.turnsLeft <= 0) {
      next.status = "lost";
      next.log.push("地羊低笑一声终止了牌局：“两次机会用尽。记住这桌证词，随时可以再坐回来。”");
      return { session: next, lost: true };
    }
    return { session: next };
  }

  if (next.gameId === "rustyard:tian_goat") {
    if (next.phase === 1) {
      const seat = TIAN_GOAT_P1[choiceId];
      if (!seat || next.revealed.includes(choiceId)) return { session };
      if (seat.isTruth) {
        next.phase = 2;
        next.revealed = [];
        next.log.push("【阶段 1 破局】你指认了唯一说真话的「丙 · 失忆者」！天羊发动第一回响——桌面规则瞬间反转：现在场上「恰有一人说谎」，找出说谎者！");
        return { session: next };
      }
      next.revealed.push(choiceId);
      next.turnsLeft -= 1;
      next.log.push(`${seat.label}的证词经不起推敲——他也在说谎！剩余信念容错：${next.turnsLeft}。`);
      if (next.turnsLeft <= 0) {
        next.status = "lost";
        next.log.push("天级时刻的威压将你震退回西门锚点（所有线索与记忆已保留，随时可再度登台）。");
        return { session: next, lost: true };
      }
      return { session: next };
    }

    if (next.phase === 2) {
      const seat = TIAN_GOAT_P2[choiceId];
      if (!seat || next.revealed.includes(choiceId)) return { session };
      if (seat.isLiar) {
        next.phase = 3;
        next.revealed = [];
        next.log.push("【阶段 2 破局】你当场拆穿了唯一说谎的「丁 · 观局人」！天羊面具崩裂，进入最终阶段：四面悬浮假面中，指出真正藏着终局出口的那一面！");
        return { session: next };
      }
      next.revealed.push(choiceId);
      next.turnsLeft -= 1;
      next.log.push(`${seat.label}这一轮说的是真话！剩余信念容错：${next.turnsLeft}。`);
      if (next.turnsLeft <= 0) {
        next.status = "lost";
        next.log.push("规则反转的威压击碎了防线，你退回西门锚点重整状态。");
        return { session: next, lost: true };
      }
      return { session: next };
    }

    const mask = TIAN_GOAT_P3[choiceId];
    if (!mask || next.revealed.includes(choiceId)) return { session };
    if (mask.isTarget) {
      next.status = "won";
      next.log.push(mask.clue);
      next.log.push("「天级时刻」平息！天羊缓缓摘下半边碎裂假面：“第一章的终局，你赢了。”");
      return { session: next, won: true };
    }
    next.revealed.push(choiceId);
    next.turnsLeft -= 1;
    next.log.push(mask.clue);
    if (next.turnsLeft <= 0) {
      next.status = "lost";
      next.log.push("假面反噬将你震退回西门锚点。整理好思路，随时可再次开启天级时刻！");
      return { session: next, lost: true };
    }
    return { session: next };
  }

  return { session };
}

/** Use a canon Echo ability (【灵闻】 or 【探囊】) inside an active Zodiac trial. */
export function applyZodiacEcho(
  session: ZodiacGameSession,
  ability: WorldAbilityId,
  unlockedAbilities: WorldAbilityId[]
): ZodiacStepResult {
  if (session.status !== "active") return { session };
  if (!unlockedAbilities.includes(ability)) return { session };
  if (session.echoUsed.includes(ability)) return { session };

  const next = structuredClone(session);
  next.echoUsed.push(ability);

  if (ability === "snatch") {
    if (next.gameId === "rustyard:ren_rat") {
      const toReveal = ["crate_1", "crate_6"].filter(id => !next.revealed.includes(id));
      next.revealed.push(...toReveal);
      next.log.push("【探囊】发动：你隔空探查了 1 号与 6 号箱，确认它们为空箱，并带回线索：“真「道」不在第一行，也不在右列（3/6/9）。”");
      return { session: next, echoPlayed: "snatch" };
    }
    if (next.gameId === "rustyard:ren_rabbit") {
      if (!next.revealed.includes("lock_mesh")) {
        next.revealed.push("lock_mesh");
        next.log.push("【探囊】发动：你隔着铁丝网 0 步直接将铜钥匙收入掌心（并看到了刻在钥匙上的转盘暗码）！");
        if (Object.keys(RABBIT_LOCKS).every(id => next.revealed.includes(id))) {
          next.status = "won";
          next.log.push("四道机关全部破解，你和周铁一同逃出人兔密室！");
          return { session: next, won: true, echoPlayed: "snatch" };
        }
        return { session: next, echoPlayed: "snatch" };
      }
    }
    if (next.gameId === "rustyard:tian_goat" && next.phase === 3) {
      if (!next.revealed.includes("veil_black")) next.revealed.push("veil_black");
      next.log.push("【探囊】发动：你隔空扯断了「黑羊假面」背后的操控丝线，排除了一个假面诱饵！");
      return { session: next, echoPlayed: "snatch" };
    }
    next.log.push("【探囊】发动：你隔空试探了桌下暗格，未发现藏匿机关，但摸清了地形布局。");
    return { session: next, echoPlayed: "snatch" };
  }

  if (ability === "keen_ear") {
    if (next.gameId === "rustyard:di_goat") {
      if (!next.revealed.includes("seat_1")) next.revealed.push("seat_1");
      next.log.push("【灵闻】发动：你听见 1 号心跳平稳（说真话），而 4 号与 5 号方向同时传来剧烈的说谎回响波动——需分辨谁才是主谋！");
      return { session: next, echoPlayed: "keen_ear" };
    }
    if (next.gameId === "rustyard:tian_goat") {
      if (next.phase === 1) {
        if (!next.revealed.includes("p1_a")) next.revealed.push("p1_a");
        if (!next.revealed.includes("p1_b")) next.revealed.push("p1_b");
        next.log.push("【灵闻】发动：甲与乙的话语里满是虚浮的杂音（均在说谎），真正的破局者藏在剩下三人之中！");
      } else if (next.phase === 2) {
        if (!next.revealed.includes("p2_a")) next.revealed.push("p2_a");
        if (!next.revealed.includes("p2_e")) next.revealed.push("p2_e");
        next.log.push("【灵闻】发动：甲与戊这一轮心跳如常（说真话），唯一说谎者在乙、丙、丁之间！");
      } else {
        if (!next.revealed.includes("veil_white")) next.revealed.push("veil_white");
        next.log.push("【灵闻】发动：白羊假面背后一片死寂（已排除），而某面旧假面里传来熟悉的巨钟回响！");
      }
      return { session: next, echoPlayed: "keen_ear" };
    }
    if (next.gameId === "rustyard:ren_rabbit") {
      next.log.push("【灵闻】发动：你听清了「铭文密码转盘」内部锁芯的落位声——现在解开转盘只需 1 步！");
      return { session: next, echoPlayed: "keen_ear" };
    }
    if (next.gameId === "rustyard:ren_rat") {
      if (!next.revealed.includes("crate_4")) next.revealed.push("crate_4");
      next.log.push("【灵闻】发动：你听见第二行一片空洞（排除 4 号），而第三行中段传出低沉的金属共鸣！");
      return { session: next, echoPlayed: "keen_ear" };
    }
  }

  return { session: next };
}

/** Invoke the accompanying Companion or Pixel-World Ally's trait-driven Co-op Assist. */
export function applyZodiacCompanionAssist(session: ZodiacGameSession): ZodiacStepResult {
  if (session.status !== "active" || session.companionAssisted || !session.companionId) {
    return { session };
  }
  const next = structuredClone(session);
  next.companionAssisted = true;
  const name = next.companionName ?? "同行者";
  const trait = next.companionTrait ?? "resolve";

  if (next.gameId === "rustyard:ren_rat") {
    if (trait === "agility" || trait === "insight") {
      const empties = ["crate_3", "crate_7"].filter(id => !next.revealed.includes(id));
      next.revealed.push(...empties);
      next.log.push(`搭档援手（${name}）：迅速排除了 3 号与 7 号空箱，并确认真「道」就在第三行的偶数编号里！`);
    } else {
      next.turnsLeft += 1;
      next.log.push(`搭档援手（${name}）：帮你拖住人鼠的计时节奏，额外争取到 +1 次开箱机会！`);
    }
    return { session: next };
  }

  if (next.gameId === "rustyard:ren_rabbit") {
    next.turnsLeft += 1;
    if (trait === "might") {
      next.log.push(`搭档援手（${name}）：用蛮力死死卡住下落的防盗闸门，为你们硬生生多撑出 +1 步操作时间！`);
    } else {
      next.log.push(`搭档援手（${name}）：迅速整理好机关顺序并卡住门缝，额外赢得 +1 步！`);
    }
    return { session: next };
  }

  if (next.gameId === "rustyard:di_goat") {
    if (trait === "insight" || trait === "empathy") {
      if (!next.revealed.includes("seat_2")) next.revealed.push("seat_2");
      next.log.push(`搭档援手（${name}）低声分析：“1 号、2 号和 3 号（陆明）的证词彼此严丝合缝，只有 4 号和 5 号在互相包庇！”（已排除 2 号）`);
    } else {
      next.turnsLeft += 1;
      next.log.push(`搭档援手（${name}）稳住你的节奏：“别被兽首吓住，我替你盯着他们的小动作。”（容错 +1）`);
    }
    return { session: next };
  }

  if (next.gameId === "rustyard:tian_goat") {
    if (next.phase === 1 && (trait === "insight" || trait === "agility")) {
      if (!next.revealed.includes("p1_d")) next.revealed.push("p1_d");
      next.log.push(`搭档援手（${name}）冷静拆解：“如果丁说真话，那甲也是真话，就违背了‘仅一人说真话’！”（已排除丁）`);
    } else if (next.phase === 2 && (trait === "insight" || trait === "agility")) {
      if (!next.revealed.includes("p2_b")) next.revealed.push("p2_b");
      next.log.push(`搭档援手（${name}）：“如果乙说谎，丁说乙丙都谎就会与‘仅一人说谎’冲突，所以乙必说真话！”（已排除乙）`);
    } else {
      next.turnsLeft += 1;
      next.log.push(`搭档援手（${name}）迎着天级时刻的威压站到你身侧：“这一局我们一起破！”（信念容错 +1）`);
    }
    return { session: next };
  }

  return { session: next };
}
