/**
 * HSR-Inspired NvN Tactical Combat Engine (崩铁式多对多回响回合制战斗引擎).
 *
 * Pure & deterministic — no React/DOM/Node imports.
 * Features:
 * - Up to 3v3 NvN formations (Player + Companion + Faction/Co-op Ally vs 1-3 Enemies)
 * - Action Value (AV) Speed Turn Bar with live 6-step turn order preview
 * - Shared Team Skill Points (0..5 SP): Basic (+1 SP), Echo Skill (-1/-2 SP),
 *   and Interrupting Ultimates (100 Energy, 0 SP, does not consume current turn)
 * - Single / Blast (主目标+相邻溅射) / AoE / Team Buff targeting
 * - Echo Weakness & Toughness Break (action delay + stun + Break bonus dmg)
 * - Per-skill animation choreography events consumed by WorldBattleCanvas
 */
import type { CompanionTraitId } from "./traits";
import type { WorldAbilityId } from "./types";
import { COMBAT_CONSUMABLES, COMBAT_ENEMIES, type CombatConsumableId, type CombatPartnerInfo, type EnemyIntent } from "./combat";
import {
  ALL_ECHO_IDS,
  convictionMood,
  createInitialProgression,
  echoConvictionCost,
  echoMasteryMultiplier,
  ENCOUNTER_META,
  partnerStatsForBond,
  playerStatsForLevel,
  progressionFromTrial,
  type PlayerProgressionState,
  type StoryTrialLoadout
} from "./progression";

export type BattleSpriteKind =
  | "player"
  | "partner"
  | "coop_ally"
  | "jidao"
  | "tiantangkou"
  | "cat_guild"
  | "stalker"
  | "golem"
  | "drone"
  | "eel"
  | "horse"
  | "tian_horse"
  | "goat"
  | "guard"
  | "qiao";

export type BattleAnimKind =
  | "basic_slash"
  | "origin_shield"
  | "shift_boulder"
  | "craft_turret"
  | "leap_blink"
  | "verdant_vine"
  | "keen_sonar"
  | "snatch_drain"
  | "blaze_nova"
  | "partner_skill"
  | "ultimate_burst"
  | "enemy_strike"
  | "enemy_heavy"
  | "enemy_storm"
  | "enemy_guard"
  | "consumable";

export type TargetScope = "single" | "blast" | "aoe_enemy" | "all_allies";

export type NvnSkillDef = {
  id: string;
  ability?: WorldAbilityId;
  name: string;
  spCost: number;
  energyGain: number;
  scope: TargetScope;
  animKind: BattleAnimKind;
  summary: string;
};

export const NVN_ECHO_SKILLS: Record<WorldAbilityId, NvnSkillDef> = {
  origin: {
    id: "origin",
    ability: "origin",
    name: "岩壁筑盾",
    spCost: 1,
    energyGain: 30,
    scope: "all_allies",
    animKind: "origin_shield",
    summary: "【全队】凝造石壁为全体友军提供 26 护盾，并附加反伤棘刺"
  },
  shift: {
    id: "shift",
    ability: "shift",
    name: "错位冲击",
    spCost: 1,
    energyGain: 32,
    scope: "blast",
    animKind: "shift_boulder",
    summary: "【扩散】挪移巨石砸击主目标(28伤/2破韧)并溅射相邻敌军(16伤/1破韧)"
  },
  craft: {
    id: "craft",
    ability: "craft",
    name: "机关箭匣",
    spCost: 2,
    energyGain: 35,
    scope: "aoe_enemy",
    animKind: "craft_turret",
    summary: "【群体】部署自动箭匣齐射全体敌军(20伤/1破韧)，并在下2回合追加自动射击"
  },
  leap: {
    id: "leap",
    ability: "leap",
    name: "瞬步奇袭",
    spCost: 1,
    energyGain: 34,
    scope: "single",
    animKind: "leap_blink",
    summary: "【单体】瞬移至敌后造成 34 无视护盾伤害 + 2 破韧，自身获得下次攻击必闪避"
  },
  verdant: {
    id: "verdant",
    ability: "verdant",
    name: "生机藤蔓",
    spCost: 1,
    energyGain: 30,
    scope: "all_allies",
    animKind: "verdant_vine",
    summary: "【全队】全体友军回复 26 HP，并缠绕全体敌军使其下回合伤害降低 30%"
  },
  keen_ear: {
    id: "keen_ear",
    ability: "keen_ear",
    name: "破绽洞察",
    spCost: 1,
    energyGain: 28,
    scope: "aoe_enemy",
    animKind: "keen_sonar",
    summary: "【群体】声波扫查全体敌军施加 2 回合「易伤」(+40%承伤且必暴击) 并造成 12 伤"
  },
  snatch: {
    id: "snatch",
    ability: "snatch",
    name: "隔空缴械",
    spCost: 1,
    energyGain: 32,
    scope: "single",
    animKind: "snatch_drain",
    summary: "【单体】夺取目标护盾转化为全队护盾，造成 24 伤害 + 2 破韧并推条 +20 AV"
  },
  blaze: {
    id: "blaze",
    ability: "blaze",
    name: "赤烬爆燃",
    spCost: 2,
    energyGain: 40,
    scope: "blast",
    animKind: "blaze_nova",
    summary: "【扩散】引爆烈焰对主目标造成 42 伤(3破韧)、相邻目标 24 伤(1破韧)，并附加 2 回合灼烧"
  },
  gale: {
    id: "gale",
    ability: "gale",
    name: "凌波劲风",
    spCost: 2,
    energyGain: 38,
    scope: "aoe_enemy",
    animKind: "keen_sonar",
    summary: "【群体】狂风席卷全体敌军造成 26 伤害 + 2 破韧，并将全体敌军行动条推后 +25 AV"
  }
};

export type BattleUnit = {
  id: string;
  name: string;
  roleTitle: string;
  side: "ally" | "enemy";
  slot: number; // 0, 1, 2 (top, mid, bottom)
  spriteKind: BattleSpriteKind;
  paletteIndex?: number;
  hp: number;
  maxHp: number;
  shield: number;
  speed: number;
  av: number; // Action Value (lower acts sooner)
  energy: number;
  maxEnergy: number;
  toughness: number;
  maxToughness: number;
  weaknesses: WorldAbilityId[];
  stunned: boolean;
  enraged: boolean;
  evadeNext: boolean;
  thorns: boolean;
  burnTurns: number;
  weakTurns: number;
  tangleTurns: number;
  trait?: CompanionTraitId;
  intents?: EnemyIntent[];
  intentIndex?: number;
  ultimateName?: string;
  ultimateDesc?: string;
};

export type BattlePopup = {
  unitId: string;
  text: string;
  kind: "dmg" | "crit" | "break" | "heal" | "shield" | "buff" | "miss";
};

export type BattleActionEvent = {
  seq: number;
  actorId: string;
  actorName: string;
  targetIds: string[];
  animKind: BattleAnimKind;
  skillName: string;
  isUltimate?: boolean;
  popups: BattlePopup[];
  summary: string;
};

export type NvnCombatState = {
  encounterId: string;
  encounterName: string;
  regionTheme: "oldcity" | "rustyard" | "rainport" | "duel" | "prison";
  round: number;
  status: "ally_turn" | "enemy_turn" | "won" | "lost";
  activeUnitId: string;
  sp: number;
  maxSp: number;
  conviction: number;
  maxConviction: number;
  playerAtkMult: number;
  partnerAtkMult: number;
  echoMastery: Record<WorldAbilityId, number>;
  usedAbilities: WorldAbilityId[];
  recommendedLevel: number;
  /** "story" = fixed trial loadout (no grind, no items); "practice" = personal progression. */
  mode: "story" | "practice";
  /** Echoes usable in this battle when in story mode. */
  trialAbilities: WorldAbilityId[] | null;
  trialTitle: string | null;
  turretTurns: number;
  units: BattleUnit[];
  selectedTargetId: string;
  log: string[];
  eventSeq: number;
  lastEvent: BattleActionEvent | null;
  factionId: "jidao" | "tiantangkou" | "cat_guild" | null;
  factionRank: 1 | 2 | 3;
};

function baseAv(speed: number): number {
  return Math.max(20, Math.round(10000 / Math.max(40, speed)));
}

type EnemyTemplate = {
  name: string;
  roleTitle: string;
  spriteKind: BattleSpriteKind;
  maxHp: number;
  speed: number;
  maxToughness: number;
  weaknesses: WorldAbilityId[];
  intents: EnemyIntent[];
};

const ENEMY_FORMATIONS: Record<string, { theme: NvnCombatState["regionTheme"]; squad: EnemyTemplate[] }> = {
  "enc:station_stalker": {
    theme: "oldcity",
    squad: [
      {
        name: "旧车站夜巡影",
        roleTitle: "暗影哨兵",
        spriteKind: "stalker",
        maxHp: 95,
        speed: 96,
        maxToughness: 4,
        weaknesses: ["blaze", "shift", "leap"],
        intents: [
          { kind: "strike", label: "暗影挥击", damage: 15 },
          { kind: "guard", label: "雾幕凝聚", damage: 8, shieldGain: 16 },
          { kind: "heavy", label: "夜幕突袭", damage: 22 }
        ]
      },
      {
        name: "游荡残响影",
        roleTitle: "夜雾斥候",
        spriteKind: "stalker",
        maxHp: 72,
        speed: 105,
        maxToughness: 3,
        weaknesses: ["shift", "snatch", "craft"],
        intents: [
          { kind: "strike", label: "冷锋掠影", damage: 13 },
          { kind: "storm", label: "灰雾齐袭", damage: 10 }
        ]
      }
    ]
  },
  "enc:rust_golem": {
    theme: "rustyard",
    squad: [
      {
        name: "警戒无人机 · 甲",
        roleTitle: "外域侦察",
        spriteKind: "drone",
        maxHp: 92,
        speed: 114,
        maxToughness: 3,
        weaknesses: ["leap", "craft", "snatch"],
        intents: [
          { kind: "strike", label: "脉冲点射", damage: 17 },
          { kind: "guard", label: "力场护盾", damage: 9, shieldGain: 22 }
        ]
      },
      {
        name: "锈铁巡逻机傀",
        roleTitle: "重装核心",
        spriteKind: "golem",
        maxHp: 175,
        speed: 90,
        maxToughness: 5,
        weaknesses: ["blaze", "shift", "snatch"],
        intents: [
          { kind: "strike", label: "铁钳横扫", damage: 24 },
          { kind: "guard", label: "钢板加固", damage: 14, shieldGain: 28 },
          { kind: "heavy", label: "过载冲撞", damage: 34 }
        ]
      },
      {
        name: "警戒无人机 · 乙",
        roleTitle: "外域火力",
        spriteKind: "drone",
        maxHp: 92,
        speed: 108,
        maxToughness: 3,
        weaknesses: ["blaze", "leap", "keen_ear"],
        intents: [
          { kind: "storm", label: "散射弹幕", damage: 15 },
          { kind: "strike", label: "锁定狙击", damage: 21 }
        ]
      }
    ]
  },
  "enc:rain_eel": {
    theme: "rainport",
    squad: [
      {
        name: "暴雨电鳗傀儡",
        roleTitle: "高压核心",
        spriteKind: "eel",
        maxHp: 255,
        speed: 105,
        maxToughness: 6,
        weaknesses: ["blaze", "verdant", "leap"],
        intents: [
          { kind: "storm", label: "酸雨电弧", damage: 24 },
          { kind: "strike", label: "暗渠甩尾", damage: 26 },
          { kind: "heavy", label: "高压雷涌", damage: 38 }
        ]
      },
      {
        name: "沉雨导电浮标",
        roleTitle: "雷网增幅",
        spriteKind: "drone",
        maxHp: 135,
        speed: 112,
        maxToughness: 4,
        weaknesses: ["shift", "snatch", "craft"],
        intents: [
          { kind: "storm", label: "连锁感电", damage: 19 },
          { kind: "guard", label: "蓄电屏障", damage: 12, shieldGain: 28 }
        ]
      }
    ]
  },
  "duel:di_horse_clash": {
    theme: "rainport",
    squad: [
      {
        name: "地马 · 雷蹄幻影",
        roleTitle: "地级生肖",
        spriteKind: "horse",
        maxHp: 320,
        speed: 118,
        maxToughness: 7,
        weaknesses: ["blaze", "leap", "shift"],
        intents: [
          { kind: "strike", label: "雷蹄连踏", damage: 32 },
          { kind: "storm", label: "暴雨雷网", damage: 26 },
          { kind: "heavy", label: "奔雷绝尘斩", damage: 46 }
        ]
      },
      {
        name: "雷鸣策士影",
        roleTitle: "生肖副官",
        spriteKind: "guard",
        maxHp: 165,
        speed: 102,
        maxToughness: 5,
        weaknesses: ["snatch", "craft", "keen_ear"],
        intents: [
          { kind: "guard", label: "阵法加固", damage: 16, shieldGain: 32 },
          { kind: "strike", label: "疾风刺击", damage: 25 }
        ]
      }
    ]
  },
  "duel:tian_goat_echo": {
    theme: "duel",
    squad: [
      {
        name: "金面护卫 · 左",
        roleTitle: "天级仪仗",
        spriteKind: "guard",
        maxHp: 180,
        speed: 104,
        maxToughness: 5,
        weaknesses: ["shift", "blaze", "craft"],
        intents: [
          { kind: "strike", label: "金戈劈斩", damage: 26 },
          { kind: "guard", label: "律令盾墙", damage: 16, shieldGain: 34 }
        ]
      },
      {
        name: "天羊 · 终焉残影",
        roleTitle: "天级生肖 · 【读心】",
        spriteKind: "goat",
        maxHp: 420,
        speed: 112,
        maxToughness: 8,
        weaknesses: ["blaze", "leap", "snatch", "shift"],
        intents: [
          { kind: "guard", label: "【读心】预判架招", damage: 26, shieldGain: 40 },
          { kind: "storm", label: "【读心】心防瓦解", damage: 32 },
          { kind: "heavy", label: "终焉裁决", damage: 52 }
        ]
      },
      {
        name: "金面护卫 · 右",
        roleTitle: "天级仪仗",
        spriteKind: "guard",
        maxHp: 180,
        speed: 100,
        maxToughness: 5,
        weaknesses: ["leap", "snatch", "blaze"],
        intents: [
          { kind: "storm", label: "金羽齐射", damage: 22 },
          { kind: "strike", label: "审判长枪", damage: 28 }
        ]
      }
    ]
  },
  "duel:qiao_jiajin": {
    theme: "prison",
    squad: [
      {
        name: "乔家劲（猫队 · 二娃）",
        roleTitle: "【破万法】武者",
        spriteKind: "qiao",
        maxHp: 235,
        speed: 112,
        maxToughness: 6,
        weaknesses: ["leap", "shift", "blaze"],
        intents: [
          { kind: "strike", label: "凌厉直拳", damage: 28 },
          { kind: "heavy", label: "【破万法】轰击", damage: 38 },
          { kind: "guard", label: "蓄势架招", damage: 16, shieldGain: 28 }
        ]
      },
      {
        name: "猫队陪练先锋",
        roleTitle: "废弃监狱教官",
        spriteKind: "cat_guild",
        maxHp: 115,
        speed: 104,
        maxToughness: 4,
        weaknesses: ["blaze", "craft", "snatch"],
        intents: [
          { kind: "strike", label: "组合连打", damage: 19 },
          { kind: "guard", label: "铁布衫", damage: 12, shieldGain: 22 }
        ]
      }
    ]
  },
  "enc:fog_siren": {
    theme: "rainport",
    squad: [
      {
        name: "潮汐锚傀 · 左",
        roleTitle: "沉船守卫",
        spriteKind: "golem",
        maxHp: 175,
        speed: 100,
        maxToughness: 5,
        weaknesses: ["blaze", "gale", "shift"],
        intents: [
          { kind: "strike", label: "铁锚横扫", damage: 26 },
          { kind: "guard", label: "锈甲覆盾", damage: 16, shieldGain: 30 }
        ]
      },
      {
        name: "迷雾海傀核心",
        roleTitle: "外域三精英",
        spriteKind: "eel",
        maxHp: 310,
        speed: 112,
        maxToughness: 7,
        weaknesses: ["gale", "blaze", "leap"],
        intents: [
          { kind: "storm", label: "浓雾蚀浪", damage: 26 },
          { kind: "heavy", label: "深海漩涡", damage: 44 }
        ]
      },
      {
        name: "潮汐锚傀 · 右",
        roleTitle: "沉船守卫",
        spriteKind: "drone",
        maxHp: 160,
        speed: 114,
        maxToughness: 4,
        weaknesses: ["gale", "snatch", "craft"],
        intents: [
          { kind: "storm", label: "酸雾齐射", damage: 22 },
          { kind: "strike", label: "高压水箭", damage: 28 }
        ]
      }
    ]
  },
  "duel:tian_horse_echo": {
    theme: "duel",
    squad: [
      {
        name: "硬化木傀 · 左",
        roleTitle: "天马造物",
        spriteKind: "guard",
        maxHp: 210,
        speed: 114,
        maxToughness: 5,
        weaknesses: ["gale", "blaze", "shift"],
        intents: [
          { kind: "strike", label: "【硬化】重砸", damage: 28 },
          { kind: "guard", label: "【硬化】铁壳", damage: 18, shieldGain: 36 }
        ]
      },
      {
        name: "天马（天级生肖）",
        roleTitle: "【疯长】【硬化】【寻踪】",
        spriteKind: "tian_horse",
        maxHp: 490,
        speed: 122,
        maxToughness: 9,
        weaknesses: ["gale", "blaze", "leap", "snatch"],
        intents: [
          { kind: "storm", label: "【疯长】棘刺狂潮", damage: 34 },
          { kind: "guard", label: "【硬化】铁壁护身", damage: 22, shieldGain: 42 },
          { kind: "heavy", label: "【寻踪】硬化贯杀", damage: 56 }
        ]
      },
      {
        name: "硬化木傀 · 右",
        roleTitle: "天马造物",
        spriteKind: "guard",
        maxHp: 210,
        speed: 110,
        maxToughness: 5,
        weaknesses: ["leap", "snatch", "gale"],
        intents: [
          { kind: "storm", label: "【疯长】荆棘散射", damage: 26 },
          { kind: "strike", label: "【寻踪】飞刺", damage: 30 }
        ]
      }
    ]
  }
};

function factionVanguardFor(factionId: "jidao" | "tiantangkou" | "cat_guild" | null): BattleUnit | null {
  if (!factionId) return null;
  if (factionId === "jidao") {
    return {
      id: "ally:vanguard",
      name: "燕知春",
      roleTitle: "极道援军",
      side: "ally",
      slot: 2,
      spriteKind: "jidao",
      hp: 105,
      maxHp: 105,
      shield: 12,
      speed: 100,
      av: baseAv(100),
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
      trait: "insight",
      ultimateName: "极道 · 因果合围",
      ultimateDesc: "全体敌军造成 32 伤害 + 2 破韧，并附加 2 回合易伤"
    };
  }
  if (factionId === "tiantangkou") {
    return {
      id: "ally:vanguard",
      name: "楚天秋",
      roleTitle: "天堂口援军",
      side: "ally",
      slot: 2,
      spriteKind: "tiantangkou",
      hp: 108,
      maxHp: 108,
      shield: 20,
      speed: 98,
      av: baseAv(98),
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
      trait: "resolve",
      ultimateName: "天堂口 · 弈局天行",
      ultimateDesc: "全体友军回复 24 HP + 24 护盾，并对主目标造成 34 伤害"
    };
  }
  return {
    id: "ally:vanguard",
    name: "陈俊南",
    roleTitle: "猫队援军",
    side: "ally",
    slot: 2,
    spriteKind: "cat_guild",
    hp: 102,
    maxHp: 102,
    shield: 10,
    speed: 108,
    av: baseAv(108),
    energy: 55,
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
    trait: "fortune",
    ultimateName: "猫队 · 替罪反杀",
    ultimateDesc: "对主目标轰出 46 高额伤害 + 3 破韧，并为全队恢复 1 点战技点"
  };
}

export function startNvnCombat(
  encounterId: string,
  partner: CombatPartnerInfo | null,
  options?: {
    catBlessing?: boolean;
    factionId?: "jidao" | "tiantangkou" | "cat_guild" | null;
    factionRank?: 1 | 2 | 3;
    coopPeerName?: string | null;
    progression?: PlayerProgressionState;
    storyTrial?: StoryTrialLoadout | null;
  }
): NvnCombatState {
  const def = COMBAT_ENEMIES.find(e => e.id === encounterId) ?? COMBAT_ENEMIES[0];
  const formation = ENEMY_FORMATIONS[def.id] ?? ENEMY_FORMATIONS["enc:station_stalker"];
  const trial = options?.storyTrial ?? null;
  if (trial) {
    // Story trial: ignore everything the player has grinded or brought along.
    partner = { name: trial.partner.name, trait: trial.partner.trait };
    options = {
      progression: progressionFromTrial(trial),
      factionId: trial.vanguardFaction,
      factionRank: 1,
      catBlessing: false,
      coopPeerName: null
    };
  }
  const prog = options?.progression ?? createInitialProgression();
  const pStats = playerStatsForLevel(prog.level);
  const partnerName = partner?.name ?? "余念安";
  const bondLv = prog.partnerBonds[partnerName]?.level ?? 1;
  const partnerStats = partnerStatsForBond(bondLv);
  const echoMastery = {} as Record<WorldAbilityId, number>;
  for (const id of ALL_ECHO_IDS) echoMastery[id] = prog.echoMastery[id]?.level ?? 1;

  const factionId = options?.factionId ?? null;
  const factionRank = options?.factionRank ?? 1;
  const startShield = (options?.catBlessing ? 16 : 0) + (factionId === "tiantangkou" ? 20 : 0);

  const playerUnit: BattleUnit = {
    id: "ally:player",
    name: "你",
    roleTitle: `Lv.${prog.level} 终焉行者`,
    side: "ally",
    slot: 0,
    spriteKind: "player",
    hp: pStats.maxHp,
    maxHp: pStats.maxHp,
    shield: startShield,
    speed: pStats.speed,
    av: baseAv(pStats.speed),
    energy: 45,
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
    ultimateName: "生生不息 · 终焉破晓",
    ultimateDesc: "对全体敌军造成高额破晓伤害 + 2 破韧，并为全体友军回复生命、护盾与 12 信念"
  };

  const partnerTrait: CompanionTraitId = partner?.trait ?? "empathy";
  const partnerUnit: BattleUnit = {
    id: "ally:partner",
    name: partnerName,
    roleTitle: `羁绊 Lv.${bondLv}`,
    side: "ally",
    slot: 1,
    spriteKind: "partner",
    paletteIndex: 0,
    hp: partnerStats.maxHp,
    maxHp: partnerStats.maxHp,
    shield: startShield > 0 ? Math.round(startShield * 0.7) : 0,
    speed: partnerStats.speed,
    av: baseAv(partnerStats.speed),
    energy: 40,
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
    trait: partnerTrait,
    ultimateName: `${partnerName} · 羁绊共鸣`,
    ultimateDesc: "对主目标及相邻目标造成扩散伤害 + 2 破韧，并回复全队生命"
  };

  const allies: BattleUnit[] = [playerUnit, partnerUnit];
  if (options?.coopPeerName) {
    allies.push({
      id: "ally:coop",
      name: options.coopPeerName,
      roleTitle: "联机队友",
      side: "ally",
      slot: 2,
      spriteKind: "coop_ally",
      paletteIndex: 2,
      hp: 112,
      maxHp: 112,
      shield: 15,
      speed: 106,
      av: baseAv(106),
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
      trait: "might",
      ultimateName: `${options.coopPeerName} · 联机合击`,
      ultimateDesc: "释放联机共鸣冲击，对全体敌军造成 36 伤害 + 2 破韧！"
    });
  } else {
    const vanguard = factionVanguardFor(factionId);
    if (vanguard) allies.push(vanguard);
  }

  const enemies: BattleUnit[] = formation.squad.map((e, idx) => ({
    id: `enemy:${idx}`,
    name: e.name,
    roleTitle: e.roleTitle,
    side: "enemy",
    slot: idx,
    spriteKind: e.spriteKind,
    hp: e.maxHp,
    maxHp: e.maxHp,
    shield: 0,
    speed: e.speed,
    av: baseAv(e.speed) + idx * 4,
    energy: 0,
    maxEnergy: 100,
    toughness: e.maxToughness,
    maxToughness: e.maxToughness,
    weaknesses: [...e.weaknesses],
    stunned: false,
    enraged: false,
    evadeNext: false,
    thorns: false,
    burnTurns: 0,
    weakTurns: 0,
    tangleTurns: 0,
    intents: e.intents,
    intentIndex: 0
  }));

  const state: NvnCombatState = {
    encounterId: def.id,
    encounterName: def.name,
    regionTheme: formation.theme,
    round: 1,
    status: "ally_turn",
    activeUnitId: "ally:player",
    sp: factionId === "jidao" ? 4 : 3,
    maxSp: 5,
    conviction: prog.conviction,
    maxConviction: prog.maxConviction,
    playerAtkMult: pStats.atkMult,
    partnerAtkMult: partnerStats.atkMult,
    echoMastery,
    usedAbilities: [],
    recommendedLevel: ENCOUNTER_META[def.id]?.recommendedLevel ?? 1,
    mode: trial ? "story" : "practice",
    trialAbilities: trial ? [...trial.echoes] : null,
    trialTitle: trial ? trial.title : null,
    turretTurns: 0,
    units: [...allies, ...enemies],
    selectedTargetId: enemies[Math.min(1, enemies.length - 1)].id,
    log: [
      `⚔️ 遭遇「${def.name}」小队（推荐 Lv.${ENCOUNTER_META[def.id]?.recommendedLevel ?? 1}）！当前信念 ${prog.conviction}/${prog.maxConviction}（${convictionMood(prog.conviction).label}）。`
    ],
    eventSeq: 0,
    lastEvent: null,
    factionId,
    factionRank
  };

  return advanceToNextUnit(state, true);
}

/** Preview next N acting unit IDs & projected AVs for the HSR left-side Turn Order Rail. */
export function previewTurnOrder(state: NvnCombatState, count = 6): Array<{ unitId: string; av: number }> {
  const sim = state.units
    .filter(u => u.hp > 0)
    .map(u => ({ id: u.id, speed: u.speed, av: u.av }));
  if (sim.length === 0) return [];
  const result: Array<{ unitId: string; av: number }> = [];
  for (let i = 0; i < count; i++) {
    sim.sort((a, b) => a.av - b.av || b.speed - a.speed);
    const next = sim[0];
    const delta = next.av;
    for (const u of sim) u.av = Math.max(0, u.av - delta);
    result.push({ unitId: next.id, av: delta });
    next.av = baseAv(next.speed);
  }
  return result;
}

function ensureValidTarget(state: NvnCombatState): string {
  const cur = state.units.find(u => u.id === state.selectedTargetId && u.side === "enemy" && u.hp > 0);
  if (cur) return cur.id;
  const fallback = state.units.find(u => u.side === "enemy" && u.hp > 0);
  return fallback?.id ?? state.selectedTargetId;
}

function checkOutcome(state: NvnCombatState): NvnCombatState {
  const anyEnemy = state.units.some(u => u.side === "enemy" && u.hp > 0);
  const anyAlly = state.units.some(u => u.side === "ally" && u.hp > 0);
  if (!anyEnemy) {
    state.status = "won";
    state.log = [...state.log.slice(-7), `🎉 战斗胜利！成功击退「${state.encounterName}」小队！`];
  } else if (!anyAlly) {
    state.status = "lost";
    state.log = [...state.log.slice(-7), "💫 我方全员力竭，暂时撤回旧城休整。"];
  }
  state.selectedTargetId = ensureValidTarget(state);
  return state;
}

export function advanceToNextUnit(state: NvnCombatState, isInitial = false): NvnCombatState {
  const next = structuredClone(state);
  checkOutcome(next);
  if (next.status === "won" || next.status === "lost") return next;

  const alive = next.units.filter(u => u.hp > 0);
  if (!isInitial) {
    const prevActor = alive.find(u => u.id === next.activeUnitId);
    if (prevActor) prevActor.av = baseAv(prevActor.speed);
  }

  alive.sort((a, b) => a.av - b.av || b.speed - a.speed);
  const active = alive[0];
  const minAv = active.av;
  for (const u of alive) {
    u.av = Math.max(0, u.av - minAv);
  }

  next.activeUnitId = active.id;
  next.status = active.side === "ally" ? "ally_turn" : "enemy_turn";
  if (active.id === "ally:player" && !isInitial) {
    next.round += 1;
    // Tiantangkou Rank 2 passive regen
    if (next.factionId === "tiantangkou" && next.factionRank >= 2) {
      for (const a of next.units) {
        if (a.side === "ally" && a.hp > 0) a.hp = Math.min(a.maxHp, a.hp + 6);
      }
    }
  }
  next.selectedTargetId = ensureValidTarget(next);
  return next;
}

function getBlastTargets(units: BattleUnit[], mainTargetId: string): BattleUnit[] {
  const enemies = units.filter(u => u.side === "enemy" && u.hp > 0).sort((a, b) => a.slot - b.slot);
  const idx = enemies.findIndex(e => e.id === mainTargetId);
  if (idx === -1) return enemies.slice(0, 1);
  const list = [enemies[idx]];
  if (idx > 0) list.push(enemies[idx - 1]);
  if (idx < enemies.length - 1) list.push(enemies[idx + 1]);
  return list;
}

function dealDamageToEnemy(
  state: NvnCombatState,
  enemy: BattleUnit,
  rawDmg: number,
  toughnessDmg: number,
  abilityTag: WorldAbilityId | null,
  ignoreShield: boolean,
  popups: BattlePopup[]
): void {
  const isWeakHit = abilityTag ? enemy.weaknesses.includes(abilityTag) : false;
  const critMult = enemy.weakTurns > 0 ? 1.4 : 1.0;
  const factionMult = state.factionId === "jidao" && state.factionRank >= 2 ? 1.15 : 1.0;
  let dmg = Math.round(rawDmg * critMult * factionMult);

  if (!ignoreShield && enemy.shield > 0) {
    const blocked = Math.min(enemy.shield, dmg);
    enemy.shield -= blocked;
    dmg -= blocked;
  }
  enemy.hp = Math.max(0, enemy.hp - dmg);
  popups.push({
    unitId: enemy.id,
    text: enemy.weakTurns > 0 ? `暴击 -${dmg}` : `-${dmg}`,
    kind: enemy.weakTurns > 0 ? "crit" : "dmg"
  });

  if (enemy.hp > 0 && !enemy.enraged && enemy.hp <= enemy.maxHp * 0.5 && enemy.maxHp >= 130) {
    enemy.enraged = true;
    state.log = [...state.log.slice(-7), `💢 「${enemy.name}」进入狂暴阶段！攻击力提升！`];
  }

  const tDmg = isWeakHit ? toughnessDmg + 1 : toughnessDmg;
  if (enemy.hp > 0 && enemy.toughness > 0 && tDmg > 0) {
    enemy.toughness = Math.max(0, enemy.toughness - tDmg);
    if (enemy.toughness === 0) {
      enemy.stunned = true;
      enemy.av += 45; // HSR Weakness Break Action Delay!
      const breakDmg = 18;
      enemy.hp = Math.max(0, enemy.hp - breakDmg);
      popups.push({ unitId: enemy.id, text: `弱点击破! -${breakDmg}`, kind: "break" });
      state.log = [...state.log.slice(-7), `💥 「${enemy.name}」弱点击破！行动推后并陷入眩晕！`];
    }
  }
}

function runAutoTurretTick(state: NvnCombatState, popups: BattlePopup[]) {
  if (state.turretTurns <= 0) return;
  state.turretTurns -= 1;
  const target = state.units.find(u => u.side === "enemy" && u.hp > 0);
  if (target) {
    dealDamageToEnemy(state, target, 14, 1, "craft", false, popups);
  }
}

export function selectBattleTarget(state: NvnCombatState, targetId: string): NvnCombatState {
  const valid = state.units.find(u => u.id === targetId && u.side === "enemy" && u.hp > 0);
  if (!valid) return state;
  return { ...state, selectedTargetId: targetId };
}

/** Basic Attack: +1 SP, +25 Energy, single-target strike + 1 Toughness */
export function performAllyBasic(state: NvnCombatState): NvnCombatState {
  if (state.status !== "ally_turn") return state;
  const next = structuredClone(state);
  const actor = next.units.find(u => u.id === next.activeUnitId && u.side === "ally" && u.hp > 0);
  const target = next.units.find(u => u.id === next.selectedTargetId && u.side === "enemy" && u.hp > 0)
    ?? next.units.find(u => u.side === "enemy" && u.hp > 0);
  if (!actor || !target) return state;

  const popups: BattlePopup[] = [];
  next.sp = Math.min(next.maxSp, next.sp + 1);
  next.conviction = Math.min(next.maxConviction, next.conviction + 8);
  actor.energy = Math.min(actor.maxEnergy, actor.energy + 25);

  const atkScale = actor.id === "ally:player" ? next.playerAtkMult : next.partnerAtkMult;
  const baseDmg = Math.round((actor.id === "ally:player" ? 19 : 16) * atkScale);
  dealDamageToEnemy(next, target, baseDmg, 1, null, false, popups);
  runAutoTurretTick(next, popups);

  const summary = `${actor.name} 稳心斩击命中「${target.name}」（战技点 +1 · 信念 +8）！`;
  next.eventSeq += 1;
  next.lastEvent = {
    seq: next.eventSeq,
    actorId: actor.id,
    actorName: actor.name,
    targetIds: [target.id],
    animKind: "basic_slash",
    skillName: "回响普攻",
    popups,
    summary
  };
  next.log = [...next.log.slice(-7), summary];
  return advanceToNextUnit(next);
}

/** Ally Echo Skill (Player uses awakened Echoes with Conviction cost & Mastery scaling; Partners use Bond-scaled skills) */
export function performAllySkill(state: NvnCombatState, abilityId?: WorldAbilityId, rngRoll?: number): NvnCombatState {
  if (state.status !== "ally_turn") return state;
  const next = structuredClone(state);
  const actor = next.units.find(u => u.id === next.activeUnitId && u.side === "ally" && u.hp > 0);
  if (!actor) return state;

  const popups: BattlePopup[] = [];
  const mainTarget = next.units.find(u => u.id === next.selectedTargetId && u.side === "enemy" && u.hp > 0)
    ?? next.units.find(u => u.side === "enemy" && u.hp > 0);
  if (!mainTarget) return state;

  // Companion / Ally signature skill (-1 SP)
  if (actor.id !== "ally:player" || !abilityId) {
    if (next.sp < 1) return state;
    next.sp -= 1;
    actor.energy = Math.min(actor.maxEnergy, actor.energy + 35);
    const blast = getBlastTargets(next.units, mainTarget.id);
    blast.forEach((e, i) => {
      dealDamageToEnemy(
        next,
        e,
        Math.round((i === 0 ? 26 : 15) * next.partnerAtkMult),
        i === 0 ? 2 : 1,
        "shift",
        false,
        popups
      );
    });
    if (actor.trait === "empathy" || actor.trait === "resolve") {
      const allies = next.units.filter(u => u.side === "ally" && u.hp > 0).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp);
      if (allies[0]) {
        const healAmt = Math.round(16 * next.partnerAtkMult);
        allies[0].hp = Math.min(allies[0].maxHp, allies[0].hp + healAmt);
        popups.push({ unitId: allies[0].id, text: `+${healAmt} HP`, kind: "heal" });
      }
    }
    const summary = `${actor.name} 发动伙伴战技，扩散压制「${mainTarget.name}」阵线！`;
    next.eventSeq += 1;
    next.lastEvent = {
      seq: next.eventSeq,
      actorId: actor.id,
      actorName: actor.name,
      targetIds: blast.map(e => e.id),
      animKind: "partner_skill",
      skillName: `${actor.name} · 协战技`,
      popups,
      summary
    };
    next.log = [...next.log.slice(-7), summary];
    return advanceToNextUnit(next);
  }

  // Player Echo Skill: requires SP + Conviction!
  if (next.trialAbilities && !next.trialAbilities.includes(abilityId)) return state;
  const skill = NVN_ECHO_SKILLS[abilityId];
  const masteryLv = next.echoMastery[abilityId] ?? 1;
  const convCost = echoConvictionCost(abilityId, masteryLv);
  if (!skill || next.sp < skill.spCost || next.conviction < convCost) return state;

  const mood = convictionMood(next.conviction);
  const roll = rngRoll ?? Math.random();

  // Low-Conviction Echo Misfire check!
  if (mood.failChance > 0 && roll < mood.failChance) {
    next.conviction = Math.max(0, next.conviction - Math.ceil(convCost * 0.5));
    next.sp = Math.max(0, next.sp - 1);
    const summary = `⚠️ 【${mood.label}】信念动摇，「${skill.name}」回响发动失败！（消耗 ${Math.ceil(convCost * 0.5)} 信念）`;
    next.eventSeq += 1;
    next.lastEvent = {
      seq: next.eventSeq,
      actorId: actor.id,
      actorName: actor.name,
      targetIds: [actor.id],
      animKind: "consumable",
      skillName: "回响失灵",
      popups: [{ unitId: actor.id, text: "信念动摇·失灵!", kind: "miss" }],
      summary
    };
    next.log = [...next.log.slice(-7), summary];
    return advanceToNextUnit(next);
  }

  next.sp -= skill.spCost;
  next.conviction = Math.max(0, next.conviction - convCost);
  actor.energy = Math.min(actor.maxEnergy, actor.energy + skill.energyGain);
  if (!next.usedAbilities.includes(abilityId)) next.usedAbilities.push(abilityId);

  const powerMult = next.playerAtkMult * echoMasteryMultiplier(masteryLv) * mood.powerMult;
  let targetIds: string[] = [mainTarget.id];
  const aliveEnemies = next.units.filter(u => u.side === "enemy" && u.hp > 0);
  const aliveAllies = next.units.filter(u => u.side === "ally" && u.hp > 0);

  if (abilityId === "origin") {
    targetIds = aliveAllies.map(a => a.id);
    const sh = Math.round(24 * powerMult);
    for (const a of aliveAllies) {
      a.shield += sh;
      a.thorns = true;
      popups.push({ unitId: a.id, text: `+${sh} 护盾`, kind: "shield" });
    }
  } else if (abilityId === "shift") {
    const blast = getBlastTargets(next.units, mainTarget.id);
    targetIds = blast.map(e => e.id);
    blast.forEach((e, i) => dealDamageToEnemy(next, e, Math.round((i === 0 ? 28 : 16) * powerMult), i === 0 ? 2 : 1, "shift", false, popups));
  } else if (abilityId === "craft") {
    targetIds = aliveEnemies.map(e => e.id);
    next.turretTurns = 2;
    for (const e of aliveEnemies) dealDamageToEnemy(next, e, Math.round(20 * powerMult), 1, "craft", false, popups);
  } else if (abilityId === "leap") {
    targetIds = [mainTarget.id];
    actor.evadeNext = true;
    dealDamageToEnemy(next, mainTarget, Math.round(34 * powerMult), 2, "leap", true, popups);
    popups.push({ unitId: actor.id, text: "瞬步闪避", kind: "buff" });
  } else if (abilityId === "verdant") {
    targetIds = aliveAllies.map(a => a.id);
    const heal = Math.round(24 * powerMult);
    for (const a of aliveAllies) {
      a.hp = Math.min(a.maxHp, a.hp + heal);
      popups.push({ unitId: a.id, text: `+${heal} HP`, kind: "heal" });
    }
    for (const e of aliveEnemies) {
      e.tangleTurns = 2;
      popups.push({ unitId: e.id, text: "缠绕降攻", kind: "buff" });
    }
  } else if (abilityId === "keen_ear") {
    targetIds = aliveEnemies.map(e => e.id);
    for (const e of aliveEnemies) {
      e.weakTurns = 2;
      dealDamageToEnemy(next, e, Math.round(12 * powerMult), 1, "keen_ear", false, popups);
    }
  } else if (abilityId === "snatch") {
    targetIds = [mainTarget.id];
    const stolen = mainTarget.shield;
    mainTarget.shield = 0;
    mainTarget.av += 20;
    dealDamageToEnemy(next, mainTarget, Math.round(24 * powerMult), 2, "snatch", false, popups);
    const gain = Math.max(Math.round(12 * powerMult), stolen);
    for (const a of aliveAllies) {
      a.shield += gain;
      popups.push({ unitId: a.id, text: `+${gain} 夺盾`, kind: "shield" });
    }
  } else if (abilityId === "blaze") {
    const blast = getBlastTargets(next.units, mainTarget.id);
    targetIds = blast.map(e => e.id);
    blast.forEach((e, i) => {
      e.burnTurns = 2;
      dealDamageToEnemy(next, e, Math.round((i === 0 ? 42 : 24) * powerMult), i === 0 ? 3 : 1, "blaze", false, popups);
    });
  } else if (abilityId === "gale") {
    targetIds = aliveEnemies.map(e => e.id);
    for (const e of aliveEnemies) {
      e.av += 25;
      dealDamageToEnemy(next, e, Math.round(26 * powerMult), 2, "gale", false, popups);
    }
  }

  runAutoTurretTick(next, popups);
  const summary = `你消耗 ${convCost} 信念发动【${skill.name} · Lv.${masteryLv}】！（剩余信念 ${next.conviction}）`;
  next.eventSeq += 1;
  next.lastEvent = {
    seq: next.eventSeq,
    actorId: actor.id,
    actorName: actor.name,
    targetIds,
    animKind: skill.animKind,
    skillName: skill.name,
    popups,
    summary
  };
  next.log = [...next.log.slice(-7), summary];
  return advanceToNextUnit(next);
}

/**
 * HSR-style Interrupting Ultimate!
 * Can be triggered by ANY ally with 100 Energy during ally_turn without consuming SP or the current turn!
 */
export function performAllyUltimate(state: NvnCombatState, unitId: string): NvnCombatState {
  if (state.status !== "ally_turn") return state;
  const next = structuredClone(state);
  const caster = next.units.find(u => u.id === unitId && u.side === "ally" && u.hp > 0);
  if (!caster || caster.energy < caster.maxEnergy) return state;

  caster.energy = 0;
  const popups: BattlePopup[] = [];
  const aliveEnemies = next.units.filter(u => u.side === "enemy" && u.hp > 0);
  const aliveAllies = next.units.filter(u => u.side === "ally" && u.hp > 0);
  const mainTarget = aliveEnemies.find(e => e.id === next.selectedTargetId) ?? aliveEnemies[0];
  let targetIds = aliveEnemies.map(e => e.id);

  if (caster.id === "ally:player") {
    next.conviction = Math.min(next.maxConviction, next.conviction + 12);
    for (const e of aliveEnemies) dealDamageToEnemy(next, e, Math.round(36 * next.playerAtkMult), 2, "blaze", false, popups);
    for (const a of aliveAllies) {
      a.hp = Math.min(a.maxHp, a.hp + Math.round(20 * next.playerAtkMult));
      a.shield += Math.round(18 * next.playerAtkMult);
      popups.push({ unitId: a.id, text: "+20HP/+18盾", kind: "heal" });
    }
  } else if (caster.id === "ally:vanguard" && caster.spriteKind === "cat_guild" && mainTarget) {
    targetIds = [mainTarget.id];
    dealDamageToEnemy(next, mainTarget, 46, 3, "leap", false, popups);
    next.sp = Math.min(next.maxSp, next.sp + 1);
  } else if (caster.id === "ally:vanguard" && caster.spriteKind === "tiantangkou" && mainTarget) {
    targetIds = [mainTarget.id];
    dealDamageToEnemy(next, mainTarget, 34, 2, "shift", false, popups);
    for (const a of aliveAllies) {
      a.hp = Math.min(a.maxHp, a.hp + 24);
      a.shield += 24;
      popups.push({ unitId: a.id, text: "+24HP/+24盾", kind: "shield" });
    }
  } else if (mainTarget) {
    const blast = getBlastTargets(next.units, mainTarget.id);
    targetIds = blast.map(e => e.id);
    blast.forEach(e => dealDamageToEnemy(next, e, 34, 2, "blaze", false, popups));
    for (const a of aliveAllies) {
      a.hp = Math.min(a.maxHp, a.hp + 18);
      popups.push({ unitId: a.id, text: "+18 HP", kind: "heal" });
    }
  }

  const ultName = caster.ultimateName ?? `${caster.name} · 终结技`;
  const summary = `⚡【终结技插队】${caster.name} 释放「${ultName}」！`;
  next.eventSeq += 1;
  next.lastEvent = {
    seq: next.eventSeq,
    actorId: caster.id,
    actorName: caster.name,
    targetIds,
    animKind: "ultimate_burst",
    skillName: ultName,
    isUltimate: true,
    popups,
    summary
  };
  next.log = [...next.log.slice(-7), summary];
  return checkOutcome(next); // Does NOT consume current turn!
}

/** Use a Cafe/Homestead consumable without ending the turn */
export function performNvnConsumable(state: NvnCombatState, itemId: CombatConsumableId): NvnCombatState {
  if (state.status !== "ally_turn" || state.mode === "story") return state;
  const next = structuredClone(state);
  const meta = COMBAT_CONSUMABLES[itemId];
  const aliveAllies = next.units.filter(u => u.side === "ally" && u.hp > 0);
  const popups: BattlePopup[] = [];

  if (itemId === "latte_focus") {
    next.sp = Math.min(next.maxSp, next.sp + 2);
    next.conviction = Math.min(next.maxConviction, next.conviction + 22);
    for (const a of aliveAllies) {
      a.shield += 14;
      popups.push({ unitId: a.id, text: "+14盾/+22信念", kind: "shield" });
    }
  } else if (itemId === "tomato_soup") {
    next.conviction = Math.min(next.maxConviction, next.conviction + 15);
    for (const a of aliveAllies) {
      a.hp = Math.min(a.maxHp, a.hp + 34);
      popups.push({ unitId: a.id, text: "+34 HP", kind: "heal" });
    }
  } else if (itemId === "berry_tart") {
    next.conviction = Math.min(next.maxConviction, next.conviction + 25);
    for (const a of aliveAllies) {
      a.hp = Math.min(a.maxHp, a.hp + 20);
      a.energy = Math.min(a.maxEnergy, a.energy + 35);
      popups.push({ unitId: a.id, text: "+35能/+25信念", kind: "buff" });
    }
  } else if (itemId === "mint_brew") {
    next.conviction = Math.min(next.maxConviction, next.conviction + 12);
    for (const e of next.units) {
      if (e.side === "enemy" && e.hp > 0) {
        e.weakTurns = 2;
        popups.push({ unitId: e.id, text: "易伤", kind: "buff" });
      }
    }
  }

  const summary = `☕ 使用「${meta.name}」为小队提供战术补给！`;
  next.eventSeq += 1;
  next.lastEvent = {
    seq: next.eventSeq,
    actorId: next.activeUnitId,
    actorName: "战术补给",
    targetIds: aliveAllies.map(a => a.id),
    animKind: "consumable",
    skillName: meta.name,
    popups,
    summary
  };
  next.log = [...next.log.slice(-7), summary];
  return next;
}

/** Resolve one Enemy Turn cleanly */
export function resolveNvnEnemyTurn(state: NvnCombatState): NvnCombatState {
  if (state.status !== "enemy_turn") return state;
  const next = structuredClone(state);
  const enemy = next.units.find(u => u.id === next.activeUnitId && u.side === "enemy" && u.hp > 0);
  if (!enemy) return advanceToNextUnit(next);

  const popups: BattlePopup[] = [];

  // Tick burn DoT at start of enemy turn
  if (enemy.burnTurns > 0) {
    enemy.burnTurns -= 1;
    enemy.hp = Math.max(0, enemy.hp - 12);
    popups.push({ unitId: enemy.id, text: "灼烧 -12", kind: "dmg" });
    if (enemy.hp <= 0) {
      next.eventSeq += 1;
      next.lastEvent = {
        seq: next.eventSeq,
        actorId: enemy.id,
        actorName: enemy.name,
        targetIds: [enemy.id],
        animKind: "blaze_nova",
        skillName: "赤烬灼烧",
        popups,
        summary: `🔥 「${enemy.name}」在灼烧中倒下！`
      };
      next.log = [...next.log.slice(-7), `🔥 「${enemy.name}」在灼烧中倒下！`];
      return advanceToNextUnit(next);
    }
  }

  if (enemy.weakTurns > 0) enemy.weakTurns -= 1;

  // Stunned from Weakness Break: recover toughness & skip action
  if (enemy.stunned) {
    enemy.stunned = false;
    enemy.toughness = enemy.maxToughness;
    const summary = `💫 「${enemy.name}」从弱点击破中苏醒，本回合无法攻击！`;
    next.eventSeq += 1;
    next.lastEvent = {
      seq: next.eventSeq,
      actorId: enemy.id,
      actorName: enemy.name,
      targetIds: [enemy.id],
      animKind: "enemy_guard",
      skillName: "破韧恢复",
      popups: [{ unitId: enemy.id, text: "韧性恢复", kind: "buff" }],
      summary
    };
    next.log = [...next.log.slice(-7), summary];
    return advanceToNextUnit(next);
  }

  const intents = enemy.intents ?? [{ kind: "strike", label: "暗影攻击", damage: 16 }];
  const idx = enemy.intentIndex ?? 0;
  const intent = intents[idx % intents.length];
  enemy.intentIndex = idx + 1;

  const mult = (enemy.enraged ? 1.25 : 1.0) * (enemy.tangleTurns > 0 ? 0.7 : 1.0);
  if (enemy.tangleTurns > 0) enemy.tangleTurns -= 1;

  const aliveAllies = next.units.filter(u => u.side === "ally" && u.hp > 0);
  if (aliveAllies.length === 0) return checkOutcome(next);

  if (intent.shieldGain) {
    enemy.shield += intent.shieldGain;
    popups.push({ unitId: enemy.id, text: `+${intent.shieldGain} 盾`, kind: "shield" });
  }

  const targets = intent.kind === "storm"
    ? aliveAllies
    : [aliveAllies[(next.round + idx) % aliveAllies.length]];

  for (const ally of targets) {
    if (ally.evadeNext) {
      ally.evadeNext = false;
      popups.push({ unitId: ally.id, text: "瞬步闪避!", kind: "miss" });
      continue;
    }
    let dmg = Math.max(4, Math.round(intent.damage * mult));
    if (ally.shield > 0) {
      const blk = Math.min(ally.shield, dmg);
      ally.shield -= blk;
      dmg -= blk;
    }
    ally.hp = Math.max(0, ally.hp - dmg);
    ally.energy = Math.min(ally.maxEnergy, ally.energy + 12);
    if (ally.id === "ally:player" && dmg > 0) {
      next.conviction = Math.max(0, next.conviction - 3);
    }
    popups.push({ unitId: ally.id, text: dmg > 0 ? `-${dmg}` : "格挡", kind: dmg > 0 ? "dmg" : "shield" });

    if (ally.thorns) {
      ally.thorns = false;
      enemy.hp = Math.max(0, enemy.hp - 10);
      popups.push({ unitId: enemy.id, text: "反伤 -10", kind: "dmg" });
    }
  }

  const animKind: BattleAnimKind =
    intent.kind === "heavy" ? "enemy_heavy"
      : intent.kind === "storm" ? "enemy_storm"
        : intent.kind === "guard" ? "enemy_guard"
          : "enemy_strike";

  const summary = `⚠️ 「${enemy.name}」施放【${intent.label}】！`;
  next.eventSeq += 1;
  next.lastEvent = {
    seq: next.eventSeq,
    actorId: enemy.id,
    actorName: enemy.name,
    targetIds: targets.map(t => t.id),
    animKind,
    skillName: intent.label,
    popups,
    summary
  };
  next.log = [...next.log.slice(-7), summary];
  return advanceToNextUnit(next);
}
