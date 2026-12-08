/**
 * Character Progression, Echo Mastery & Conviction System (角色成长、回响掌握度与信念系统).
 *
 * Pure & deterministic — no React/DOM/Node imports.
 * Implements 《十日终焉》-faithful combat growth:
 * - Conviction (信念值 0..100): required to cast Echoes; low Conviction enters "低迷/动摇"
 *   state with a real chance of Echo misfire; high Conviction enters "坚定" (+15% Echo power).
 * - Echo Mastery (回响掌握度 Lv.1..5 per Echo): grows by using Echoes in battle or training;
 *   scales Echo damage/healing/shield and lowers Conviction cost.
 * - Player Level (Lv.1..15) & Partner Bond Level (Lv.1..10): scales HP, ATK & Speed so
 *   higher-tier encounters require genuine progression rather than button-mashing.
 * - Story-Gated Encounter Unlocking: dungeon-style rematches unlock only after reaching
 *   the corresponding region/story milestone.
 */
import type { FactionState } from "./factions";
import type { CompanionTraitId } from "./traits";
import type { WorldAbilityId, WorldState } from "./types";

export type MasteryEntry = {
  level: number; // 1..5
  xp: number;
};

export type BondEntry = {
  level: number; // 1..10
  xp: number;
};

export type PlayerProgressionState = {
  level: number; // 1..15
  xp: number;
  conviction: number; // 0..100
  maxConviction: number;
  trainingPoints: number;
  echoMastery: Record<WorldAbilityId, MasteryEntry>;
  partnerBonds: Record<string, BondEntry>;
};

export const ALL_ECHO_IDS: WorldAbilityId[] = [
  "origin",
  "shift",
  "craft",
  "leap",
  "verdant",
  "keen_ear",
  "snatch",
  "blaze",
  "gale"
];

export const MASTERY_TITLES: Record<number, string> = {
  1: "初窥",
  2: "熟稔",
  3: "贯通",
  4: "化境",
  5: "登峰"
};

export const BASE_ECHO_CONVICTION_COST: Record<WorldAbilityId, number> = {
  origin: 12,
  shift: 14,
  craft: 18,
  leap: 15,
  verdant: 14,
  keen_ear: 10,
  snatch: 14,
  blaze: 22,
  gale: 18
};

export function createInitialProgression(): PlayerProgressionState {
  const echoMastery = {} as Record<WorldAbilityId, MasteryEntry>;
  for (const id of ALL_ECHO_IDS) {
    echoMastery[id] = { level: 1, xp: 0 };
  }
  return {
    level: 1,
    xp: 0,
    conviction: 80,
    maxConviction: 100,
    trainingPoints: 2,
    echoMastery,
    partnerBonds: {
      余念安: { level: 1, xp: 0 }
    }
  };
}

export function xpToNextPlayerLevel(level: number): number {
  return 60 + level * 45;
}

export function xpToNextMasteryLevel(level: number): number {
  return 40 + level * 35;
}

export function xpToNextBondLevel(level: number): number {
  return 50 + level * 35;
}

export type ConvictionMood = {
  id: "steadfast" | "calm" | "low" | "shaken";
  label: string;
  color: string;
  failChance: number; // 0..1
  powerMult: number;
  desc: string;
};

export function convictionMood(conviction: number): ConvictionMood {
  if (conviction >= 75) {
    return {
      id: "steadfast",
      label: "信念坚定",
      color: "#79e2c4",
      failChance: 0,
      powerMult: 1.15,
      desc: "心志如铁：回响稳定发动，且威力与效果 +15%"
    };
  }
  if (conviction > 35) {
    return {
      id: "calm",
      label: "心神沉着",
      color: "#e8d6a8",
      failChance: 0,
      powerMult: 1.0,
      desc: "状态平稳：回响可正常稳定发动"
    };
  }
  if (conviction > 20) {
    return {
      id: "low",
      label: "低迷",
      color: "#ffae5c",
      failChance: 0.3,
      powerMult: 0.88,
      desc: "信念低迷：回响威力 -12%，发动有 30% 概率失灵！"
    };
  }
  return {
    id: "shaken",
    label: "信念动摇",
    color: "#ff6b6b",
    failChance: 0.55,
    powerMult: 0.78,
    desc: "濒临崩溃：回响威力 -22%，发动有 55% 概率失灵！请普攻稳心或饮用咖啡恢复信念"
  };
}

export function echoConvictionCost(abilityId: WorldAbilityId, masteryLevel: number): number {
  const base = BASE_ECHO_CONVICTION_COST[abilityId] ?? 14;
  const discount = masteryLevel >= 5 ? 4 : masteryLevel >= 3 ? 2 : 0;
  return Math.max(6, base - discount);
}

export function echoMasteryMultiplier(masteryLevel: number): number {
  const table = [0.82, 0.82, 1.0, 1.16, 1.32, 1.5];
  return table[Math.max(1, Math.min(5, masteryLevel))] ?? 1.0;
}

export function playerStatsForLevel(level: number): { maxHp: number; atkMult: number; speed: number } {
  const lv = Math.max(1, Math.min(15, level));
  return {
    maxHp: 96 + (lv - 1) * 14,
    atkMult: 0.85 + (lv - 1) * 0.11,
    speed: 106 + Math.floor((lv - 1) * 1.5)
  };
}

export function partnerStatsForBond(bondLevel: number): { maxHp: number; atkMult: number; speed: number } {
  const lv = Math.max(1, Math.min(10, bondLevel));
  return {
    maxHp: 84 + (lv - 1) * 12,
    atkMult: 0.82 + (lv - 1) * 0.11,
    speed: 100 + Math.floor((lv - 1) * 1.4)
  };
}

export const ENCOUNTER_META: Record<string, { recommendedLevel: number; xpReward: number; tpReward: number }> = {
  "enc:station_stalker": { recommendedLevel: 1, xpReward: 55, tpReward: 1 },
  "enc:rust_golem": { recommendedLevel: 3, xpReward: 95, tpReward: 1 },
  "duel:qiao_jiajin": { recommendedLevel: 4, xpReward: 120, tpReward: 2 },
  "enc:rain_eel": { recommendedLevel: 5, xpReward: 145, tpReward: 2 },
  "duel:di_horse_clash": { recommendedLevel: 7, xpReward: 190, tpReward: 2 },
  "duel:tian_goat_echo": { recommendedLevel: 9, xpReward: 260, tpReward: 3 },
  "enc:fog_siren": { recommendedLevel: 8, xpReward: 230, tpReward: 2 },
  "duel:tian_horse_echo": { recommendedLevel: 11, xpReward: 340, tpReward: 3 },
  "enc:ashpit_patrol": { recommendedLevel: 10, xpReward: 280, tpReward: 2 },
  "duel:peiqian_tiger": { recommendedLevel: 11, xpReward: 320, tpReward: 2 },
  "duel:dao_ox_trial": { recommendedLevel: 12, xpReward: 380, tpReward: 3 }
};

/**
 * Story Trial Loadouts (剧情试用编队).
 *
 * Story battles never inherit the player's grind: level, Echo mastery, Conviction,
 * partner bond, available Echoes and the vanguard are all fixed per story beat, and
 * consumables are disabled. Personal progression only applies to replayable
 * practice stages opened from the menu.
 */
export type StoryTrialLoadout = {
  encounterId: string;
  title: string;
  level: number;
  conviction: number;
  echoes: WorldAbilityId[];
  masteryLevel: number;
  partner: { name: string; trait: CompanionTraitId };
  bondLevel: number;
  vanguardFaction: "jidao" | "tiantangkou" | "cat_guild" | null;
  note: string;
};

export const STORY_TRIAL_LOADOUTS: Record<string, StoryTrialLoadout> = {
  "enc:station_stalker": {
    encounterId: "enc:station_stalker",
    title: "旧车站的夜",
    level: 2,
    conviction: 80,
    echoes: ["origin", "shift"],
    masteryLevel: 1,
    partner: { name: "余念安", trait: "empathy" },
    bondLevel: 2,
    vanguardFaction: null,
    note: "刚刚醒来的你只摸到了「原物」与「挪移」的门槛，余念安陪你守住旧车站。"
  },
  "enc:rust_golem": {
    encounterId: "enc:rust_golem",
    title: "锈铁仓库的巡逻",
    level: 4,
    conviction: 75,
    echoes: ["origin", "shift", "craft"],
    masteryLevel: 2,
    partner: { name: "乔家劲", trait: "might" },
    bondLevel: 3,
    vanguardFaction: null,
    note: "初入外域一，乔家劲以拳头开路，你用「巧物」补上火力。"
  },
  "duel:qiao_jiajin": {
    encounterId: "duel:qiao_jiajin",
    title: "破万法的切磋",
    level: 5,
    conviction: 75,
    echoes: ["origin", "shift", "craft", "leap"],
    masteryLevel: 2,
    partner: { name: "陈俊南", trait: "fortune" },
    bondLevel: 4,
    vanguardFaction: null,
    note: "猫队试炼：乔家劲不会手下留情，陈俊南在旁边嘴上不饶人。"
  },
  "duel:tian_goat_echo": {
    encounterId: "duel:tian_goat_echo",
    title: "天级的审视",
    level: 9,
    conviction: 85,
    echoes: ["origin", "shift", "craft", "leap", "keen_ear", "blaze"],
    masteryLevel: 3,
    partner: { name: "乔家劲", trait: "might" },
    bondLevel: 6,
    vanguardFaction: "cat_guild",
    note: "面对天羊，猫队倾巢而出——陈俊南亲自压阵。"
  },
  "enc:fog_siren": {
    encounterId: "enc:fog_siren",
    title: "沉船雾潮截击",
    level: 8,
    conviction: 80,
    echoes: ["origin", "shift", "craft", "leap", "verdant", "blaze"],
    masteryLevel: 3,
    partner: { name: "苏晚", trait: "agility" },
    bondLevel: 5,
    vanguardFaction: null,
    note: "浓雾涌进沉船坟场，苏晚陪你死守甲板通道。"
  },
  "duel:tian_horse_echo": {
    encounterId: "duel:tian_horse_echo",
    title: "第二卷终局 · 天马时刻",
    level: 11,
    conviction: 90,
    echoes: ["origin", "shift", "craft", "leap", "verdant", "blaze", "gale"],
    masteryLevel: 4,
    partner: { name: "顾远", trait: "insight" },
    bondLevel: 7,
    vanguardFaction: "jidao",
    note: "极东高台「天马时刻」降临，顾远与燕知春并肩助你抗衡天马的【疯长】【硬化】【寻踪】！"
  },
  "enc:ashpit_patrol": {
    encounterId: "enc:ashpit_patrol",
    title: "第三卷 · 戌狗外围截击",
    level: 10,
    conviction: 85,
    echoes: ["origin", "shift", "craft", "leap", "keen_ear", "snatch", "blaze", "gale"],
    masteryLevel: 4,
    partner: { name: "乔家劲", trait: "might" },
    bondLevel: 7,
    vanguardFaction: "cat_guild",
    note: "巡逻生肖察觉《灾厄年》场地异动，乔家劲与陈俊南联手掩护猫队突围！"
  },
  "duel:peiqian_tiger": {
    encounterId: "duel:peiqian_tiger",
    title: "第三卷 · 赔钱虎试锋",
    level: 11,
    conviction: 88,
    echoes: ["origin", "shift", "craft", "leap", "verdant", "blaze", "gale"],
    masteryLevel: 4,
    partner: { name: "乔家劲", trait: "might" },
    bondLevel: 8,
    vanguardFaction: "jidao",
    note: "独木桥外赔钱虎要亲手试探你的成色——打服他，地虎造反小队全员合流！"
  },
  "duel:dao_ox_trial": {
    encounterId: "duel:dao_ox_trial",
    title: "第三卷 · 丑牛刑官考校",
    level: 12,
    conviction: 92,
    echoes: ["origin", "shift", "craft", "leap", "verdant", "keen_ear", "blaze", "gale"],
    masteryLevel: 4,
    partner: { name: "楚天秋", trait: "insight" },
    bondLevel: 8,
    vanguardFaction: "tiantangkou",
    note: "女地牛以刑官铁壁考校你的终局魄力——楚天秋与张山同台压阵！"
  }
};

export function storyTrialFor(encounterId: string): StoryTrialLoadout {
  const preset = STORY_TRIAL_LOADOUTS[encounterId];
  if (preset) return preset;
  const lv = ENCOUNTER_META[encounterId]?.recommendedLevel ?? 1;
  return {
    encounterId,
    title: "剧情战斗",
    level: lv,
    conviction: 80,
    echoes: ["origin", "shift", "craft"],
    masteryLevel: lv >= 7 ? 3 : 2,
    partner: { name: "余念安", trait: "empathy" },
    bondLevel: Math.max(1, Math.ceil(lv / 2)),
    vanguardFaction: null,
    note: "剧情战斗使用固定试用编队。"
  };
}

/** Builds a throwaway progression snapshot for a story trial (never persisted). */
export function progressionFromTrial(trial: StoryTrialLoadout): PlayerProgressionState {
  const base = createInitialProgression();
  for (const id of ALL_ECHO_IDS) base.echoMastery[id] = { level: trial.masteryLevel, xp: 0 };
  return {
    ...base,
    level: trial.level,
    conviction: trial.conviction,
    trainingPoints: 0,
    partnerBonds: { [trial.partner.name]: { level: trial.bondLevel, xp: 0 } }
  };
}

/**
 * Story-Gated Encounter Unlocking:
 * Players cannot skip ahead to every dungeon battle from the menu — each stage unlocks
 * only after reaching the corresponding area or story milestone.
 */
export function encounterUnlockStatus(
  encounterId: string,
  world: WorldState,
  factions: FactionState
): { unlocked: boolean; reason: string; recommendedLevel: number } {
  const meta = ENCOUNTER_META[encounterId] ?? { recommendedLevel: 1, xpReward: 50, tpReward: 1 };
  const visitedTemplates = new Set(world.rooms.map(r => r.templateId));
  const anchors = new Set(world.anchors ?? []);
  const clearedTrials = (world.clearedGames ?? []).length;
  const metAllies = new Set(world.metAllies ?? []);
  const completedActs = new Set(factions.completedQuestActs ?? []);

  if (encounterId === "enc:station_stalker") {
    return { unlocked: true, reason: "旧城环入门演练（已解锁）", recommendedLevel: meta.recommendedLevel };
  }
  if (encounterId === "enc:rust_golem") {
    const ok = visitedTemplates.has("rustyard") || anchors.has("rustyard:gate");
    return {
      unlocked: ok,
      reason: ok ? "已抵达外域一 · 锈铁仓库区" : "需在剧情中先抵达「外域一 · 锈铁仓库区」后解锁",
      recommendedLevel: meta.recommendedLevel
    };
  }
  if (encounterId === "duel:qiao_jiajin") {
    const ok =
      metAllies.has("ally:qiao") ||
      completedActs.has("cat_1") ||
      (factions.reunitedCatMembers ?? []).includes("cat_2") ||
      anchors.has("rustyard:mid");
    return {
      unlocked: ok,
      reason: ok ? "已在外域一结识乔家劲或推进猫队剧情" : "需先结识「乔家劲」或推进猫队剧情 / 抵达锈铁中段后解锁",
      recommendedLevel: meta.recommendedLevel
    };
  }
  if (encounterId === "enc:rain_eel") {
    const ok = visitedTemplates.has("rainport") || anchors.has("rainport:pier");
    return {
      unlocked: ok,
      reason: ok ? "已穿过东面黄门抵达「外域二 · 沉雨黄门镇」" : "需穿过东面黄门抵达「外域二 · 沉雨黄门镇」后解锁",
      recommendedLevel: meta.recommendedLevel
    };
  }
  if (encounterId === "duel:di_horse_clash") {
    const ok =
      anchors.has("rainport:bridge") ||
      (visitedTemplates.has("rainport") && clearedTrials >= 2);
    return {
      unlocked: ok,
      reason: ok ? "已抵达外域二高架区" : "需抵达「外域二」并点亮高架锚点（或通关 2 场生肖局）后解锁",
      recommendedLevel: meta.recommendedLevel
    };
  }
  if (encounterId === "duel:tian_goat_echo") {
    const ok =
      clearedTrials >= 3 ||
      (factions.defeatedEnemies ?? []).includes("duel:di_horse_clash");
    return {
      unlocked: ok,
      reason: ok ? "已通过天级前置考验" : "需先通关 3 场生肖局，或在演练中战胜「地马 · 雷蹄幻影」后解锁",
      recommendedLevel: meta.recommendedLevel
    };
  }
  if (encounterId === "enc:fog_siren") {
    const ok = visitedTemplates.has("mistport") || anchors.has("mistport:quay");
    return {
      unlocked: ok,
      reason: ok ? "已抵达外域三 · 迷雾沉船港" : "需在第四章剧情中抵达「外域三 · 迷雾沉船港」后解锁",
      recommendedLevel: meta.recommendedLevel
    };
  }
  if (encounterId === "duel:tian_horse_echo") {
    const ok = (world.clearedGames ?? []).includes("mistport:tian_horse") || anchors.has("mistport:altar");
    return {
      unlocked: ok,
      reason: ok ? "已抵达极东凌波高台" : "需在「迷雾沉船港」抵达极东凌波高台（或通关天马终局）后解锁",
      recommendedLevel: meta.recommendedLevel
    };
  }
  if (encounterId === "enc:ashpit_patrol") {
    const ok = visitedTemplates.has("ashpit") || anchors.has("ashpit:camp");
    return {
      unlocked: ok,
      reason: ok ? "已抵达外域四 · 炽灰矿坑" : "需在第三卷第五章抵达「炽灰矿坑」后解锁",
      recommendedLevel: meta.recommendedLevel
    };
  }
  if (encounterId === "duel:peiqian_tiger") {
    const ok = visitedTemplates.has("deadwood") || anchors.has("deadwood:canyon");
    return {
      unlocked: ok,
      reason: ok ? "已抵达外域五 · 枯林猎场" : "需在第三卷第六章抵达「枯林猎场」后解锁",
      recommendedLevel: meta.recommendedLevel
    };
  }
  if (encounterId === "duel:dao_ox_trial") {
    const ok = (world.clearedGames ?? []).includes("deadwood:di_ox") || anchors.has("deadwood:yard");
    return {
      unlocked: ok,
      reason: ok ? "已抵达道城刑官拔河场" : "需在「枯林猎场」抵达道城刑官拔河场后解锁",
      recommendedLevel: meta.recommendedLevel
    };
  }

  return { unlocked: true, reason: "已解锁", recommendedLevel: meta.recommendedLevel };
}

export function applyBattleProgressionRewards(
  state: PlayerProgressionState,
  input: {
    encounterId: string;
    won: boolean;
    partnerName: string;
    usedAbilities: WorldAbilityId[];
    endConviction: number;
    storyMode?: boolean;
  }
): { next: PlayerProgressionState; summary: string } {
  const meta = ENCOUNTER_META[input.encounterId] ?? { recommendedLevel: 1, xpReward: 50, tpReward: 1 };

  // Story trial battles: fixed loadout, so only grant a small XP reward on victory.
  // Conviction, Echo mastery and partner bonds are NOT touched by trial loadouts.
  if (input.storyMode) {
    const story = structuredClone(state);
    if (!input.won) return { next: story, summary: "剧情试用编队未能取胜，可调整战术后重试" };
    const gain = Math.round(meta.xpReward * 0.6);
    let up = false;
    if (story.level < 15) {
      story.xp += gain;
      while (story.level < 15 && story.xp >= xpToNextPlayerLevel(story.level)) {
        story.xp -= xpToNextPlayerLevel(story.level);
        story.level += 1;
        story.trainingPoints += 1;
        up = true;
      }
    }
    story.trainingPoints += 1;
    return { next: story, summary: `剧情历练 +${gain} · 修行点 +1${up ? ` · 主角升至 Lv.${story.level}！` : ""}` };
  }

  const next = structuredClone(state);

  // Update lingering conviction (recover a little on win so player isn't trapped at 0)
  next.conviction = Math.max(
    10,
    Math.min(next.maxConviction, Math.round(input.endConviction + (input.won ? 18 : 10)))
  );

  // Echo Mastery XP for every Echo actually used in battle (even on defeat, you learn!)
  const masteryUpNames: string[] = [];
  for (const ab of input.usedAbilities) {
    const entry = next.echoMastery[ab] ?? { level: 1, xp: 0 };
    if (entry.level < 5) {
      entry.xp += input.won ? 22 : 10;
      while (entry.level < 5 && entry.xp >= xpToNextMasteryLevel(entry.level)) {
        entry.xp -= xpToNextMasteryLevel(entry.level);
        entry.level += 1;
        masteryUpNames.push(`${ab}→Lv.${entry.level}`);
      }
      next.echoMastery[ab] = entry;
    }
  }

  const gainXp = input.won ? meta.xpReward : Math.round(meta.xpReward * 0.25);
  let leveledUp = false;
  if (next.level < 15) {
    next.xp += gainXp;
    while (next.level < 15 && next.xp >= xpToNextPlayerLevel(next.level)) {
      next.xp -= xpToNextPlayerLevel(next.level);
      next.level += 1;
      next.trainingPoints += 1;
      leveledUp = true;
    }
  }

  // Partner bond XP
  const pName = input.partnerName || "余念安";
  const bond = next.partnerBonds[pName] ?? { level: 1, xp: 0 };
  let bondUp = false;
  if (bond.level < 10) {
    bond.xp += input.won ? Math.round(gainXp * 0.8) : Math.round(gainXp * 0.3);
    while (bond.level < 10 && bond.xp >= xpToNextBondLevel(bond.level)) {
      bond.xp -= xpToNextBondLevel(bond.level);
      bond.level += 1;
      bondUp = true;
    }
    next.partnerBonds[pName] = bond;
  }

  if (input.won) {
    next.trainingPoints += meta.tpReward;
  }

  const parts = [`历练 +${gainXp}`];
  if (input.won) parts.push(`修行点 +${meta.tpReward}`);
  if (leveledUp) parts.push(`主角升至 Lv.${next.level}！`);
  if (bondUp) parts.push(`${pName}羁绊升至 Lv.${bond.level}！`);
  if (masteryUpNames.length > 0) parts.push(`回响掌握度精进！`);

  return { next, summary: parts.join(" · ") };
}

export function trainEchoMastery(
  state: PlayerProgressionState,
  abilityId: WorldAbilityId
): PlayerProgressionState | null {
  if (state.trainingPoints < 1) return null;
  const entry = state.echoMastery[abilityId] ?? { level: 1, xp: 0 };
  if (entry.level >= 5) return null;
  const next = structuredClone(state);
  next.trainingPoints -= 1;
  const e = next.echoMastery[abilityId] ?? { level: 1, xp: 0 };
  e.xp += 45;
  while (e.level < 5 && e.xp >= xpToNextMasteryLevel(e.level)) {
    e.xp -= xpToNextMasteryLevel(e.level);
    e.level += 1;
  }
  next.echoMastery[abilityId] = e;
  return next;
}

export function trainPartnerBond(
  state: PlayerProgressionState,
  partnerName: string
): PlayerProgressionState | null {
  if (state.trainingPoints < 1) return null;
  const bond = state.partnerBonds[partnerName] ?? { level: 1, xp: 0 };
  if (bond.level >= 10) return null;
  const next = structuredClone(state);
  next.trainingPoints -= 1;
  const b = next.partnerBonds[partnerName] ?? { level: 1, xp: 0 };
  b.xp += 55;
  while (b.level < 10 && b.xp >= xpToNextBondLevel(b.level)) {
    b.xp -= xpToNextBondLevel(b.level);
    b.level += 1;
  }
  next.partnerBonds[partnerName] = b;
  return next;
}

export function restRecoverConviction(state: PlayerProgressionState, amount = 35): PlayerProgressionState {
  return {
    ...state,
    conviction: Math.min(state.maxConviction, state.conviction + amount)
  };
}
