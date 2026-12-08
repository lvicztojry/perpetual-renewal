/**
 * Echo Tactical Combat System (回响战术战斗系统).
 *
 * Pure & deterministic — no React/DOM/Node imports.
 * Combines turn-based Echo skill strategy, Enemy Toughness Break, Companion Trait
 * Combo Ultimates, Cafe/Homestead consumable buffs, and a real-time QTE Parry step.
 */
import type { CompanionTraitId } from "./traits";
import type { WorldAbilityId } from "./types";

export type CombatConsumableId = "latte_focus" | "mint_brew" | "tomato_soup" | "berry_tart";

export type CombatConsumableMeta = {
  id: CombatConsumableId;
  name: string;
  icon: string;
  desc: string;
  source: string;
};

export const COMBAT_CONSUMABLES: Record<CombatConsumableId, CombatConsumableMeta> = {
  latte_focus: {
    id: "latte_focus",
    name: "焦糖拿铁",
    icon: "☕",
    desc: "立刻回复 +3 点信念值 (SP)，并获得 15 点专注护盾",
    source: "余烬咖啡馆手冲出品"
  },
  mint_brew: {
    id: "mint_brew",
    name: "夜光薄荷冷萃",
    icon: "🍵",
    desc: "下 2 回合弹反判定区间大幅拓宽，并标记敌方弱点",
    source: "余烬咖啡馆 · 夜光薄荷特调"
  },
  tomato_soup: {
    id: "tomato_soup",
    name: "暖阳番茄浓汤",
    icon: "🍲",
    desc: "立刻恢复 40 点生命值 (HP)，驱散负面状态",
    source: "家园暖阳番茄烹制"
  },
  berry_tart: {
    id: "berry_tart",
    name: "萤火浆果挞",
    icon: "🧁",
    desc: "立刻回复 25 HP + 40% 伙伴连携槽，激发斗志",
    source: "余烬咖啡馆 · 萤火浆果烘焙"
  }
};

export type EchoCombatSkill = {
  ability: WorldAbilityId;
  name: string;
  spCost: number;
  summary: string;
};

export const ECHO_COMBAT_SKILLS: Record<WorldAbilityId, EchoCombatSkill> = {
  origin: { ability: "origin", name: "岩壁筑盾", spCost: 2, summary: "凝造石壁获得 26 护盾，受击反弹 8 伤害" },
  shift: { ability: "shift", name: "错位冲击", spCost: 2, summary: "挪移巨石砸击造成 22 伤害 + 大量破韧 (2)" },
  craft: { ability: "craft", name: "机关箭匣", spCost: 3, summary: "架设自动箭匣（3 回合），每回合自动追击 14 伤害" },
  leap: { ability: "leap", name: "瞬步奇袭", spCost: 2, summary: "无视护盾造成 24 伤害，并必定闪避下次敌方攻击" },
  verdant: { ability: "verdant", name: "生机藤蔓", spCost: 2, summary: "回复 28 HP，并缠绕敌人使其下回合攻击降低 35%" },
  keen_ear: { ability: "keen_ear", name: "破绽洞察", spCost: 1, summary: "洞察弱点（2 回合）：我方攻击伤害 +50% 且必暴击" },
  snatch: { ability: "snatch", name: "隔空缴械", spCost: 2, summary: "窃取敌方护盾或削弱敌攻，同时造成 18 伤害 + 1 破韧" },
  blaze: { ability: "blaze", name: "赤烬爆燃", spCost: 3, summary: "引爆烈焰造成 38 高额伤害 + 2 重破韧，并附加 2 回合「灼烧」(10 伤/回合)" },
  gale: { ability: "gale", name: "凌波劲风", spCost: 2, summary: "唤起狂风席卷敌阵，造成高额群体伤害、破韧并大幅推后敌方行动" }
};

export type EnemyIntent = {
  kind: "strike" | "heavy" | "guard" | "storm";
  label: string;
  damage: number;
  shieldGain?: number;
};

export type CombatEnemyDef = {
  id: string;
  name: string;
  title: string;
  regionLabel: string;
  icon: string;
  maxHp: number;
  maxToughness: number;
  intents: EnemyIntent[];
  rewardTokens: number;
  rewardSeed: "starwheat" | "sun_tomato" | "moon_mint" | "firefly_berry";
  rewardSummary: string;
};

export const COMBAT_ENEMIES: CombatEnemyDef[] = [
  {
    id: "enc:station_stalker",
    name: "旧车站夜巡影",
    title: "旧城残影遭遇",
    regionLabel: "旧城环 · 旧车站",
    icon: "👤",
    maxHp: 90,
    maxToughness: 3,
    intents: [
      { kind: "strike", label: "暗影挥击", damage: 14 },
      { kind: "guard", label: "雾幕凝聚", damage: 8, shieldGain: 14 },
      { kind: "heavy", label: "夜幕突袭", damage: 22 }
    ],
    rewardTokens: 15,
    rewardSeed: "starwheat",
    rewardSummary: "电玩代币 ×15 · 星露麦种子 ×1"
  },
  {
    id: "enc:rust_golem",
    name: "锈铁巡逻机傀",
    title: "外域一巡逻遭遇",
    regionLabel: "外域一 · 锈铁仓库区",
    icon: "🤖",
    maxHp: 125,
    maxToughness: 4,
    intents: [
      { kind: "strike", label: "铁钳横扫", damage: 18 },
      { kind: "guard", label: "钢板加固", damage: 10, shieldGain: 20 },
      { kind: "heavy", label: "过载冲撞", damage: 28 }
    ],
    rewardTokens: 25,
    rewardSeed: "sun_tomato",
    rewardSummary: "电玩代币 ×25 · 暖阳番茄种子 ×1"
  },
  {
    id: "enc:rain_eel",
    name: "暴雨电鳗傀儡",
    title: "外域二巡逻遭遇",
    regionLabel: "外域二 · 沉雨黄门镇",
    icon: "⚡",
    maxHp: 140,
    maxToughness: 4,
    intents: [
      { kind: "storm", label: "酸雨电弧", damage: 20 },
      { kind: "strike", label: "暗渠甩尾", damage: 16 },
      { kind: "heavy", label: "高压雷涌", damage: 30 }
    ],
    rewardTokens: 30,
    rewardSeed: "moon_mint",
    rewardSummary: "电玩代币 ×30 · 夜光薄荷种子 ×1"
  },
  {
    id: "duel:di_horse_clash",
    name: "地马 · 雷蹄幻影",
    title: "生肖武斗切磋",
    regionLabel: "外域二 · 东岸高架",
    icon: "🐴",
    maxHp: 175,
    maxToughness: 5,
    intents: [
      { kind: "strike", label: "雷蹄连踏", damage: 22 },
      { kind: "storm", label: "暴雨雷网", damage: 26 },
      { kind: "heavy", label: "奔雷绝尘斩", damage: 36 }
    ],
    rewardTokens: 45,
    rewardSeed: "firefly_berry",
    rewardSummary: "电玩代币 ×45 · 萤火浆果种子 ×1"
  },
  {
    id: "duel:tian_goat_echo",
    name: "天羊 · 读心终局",
    title: "天级武斗演练",
    regionLabel: "外域一 · 极东高台",
    icon: "🐏",
    maxHp: 210,
    maxToughness: 6,
    intents: [
      { kind: "guard", label: "【读心】预判架招", damage: 16, shieldGain: 24 },
      { kind: "storm", label: "【读心】心防瓦解", damage: 28 },
      { kind: "heavy", label: "终焉裁决", damage: 40 }
    ],
    rewardTokens: 60,
    rewardSeed: "firefly_berry",
    rewardSummary: "电玩代币 ×60 · 萤火浆果种子 ×2"
  },
  {
    id: "duel:qiao_jiajin",
    name: "乔家劲（猫队 · 二娃）",
    title: "破万法实战切磋",
    regionLabel: "猫队切磋 · 锈铁区",
    icon: "🥊",
    maxHp: 165,
    maxToughness: 5,
    intents: [
      { kind: "strike", label: "凌厉直拳", damage: 20 },
      { kind: "heavy", label: "【破万法】轰击", damage: 32 },
      { kind: "guard", label: "蓄势架招", damage: 12, shieldGain: 20 }
    ],
    rewardTokens: 40,
    rewardSeed: "moon_mint",
    rewardSummary: "电玩代币 ×40 · 夜光薄荷种子 ×1"
  },
  {
    id: "enc:fog_siren",
    name: "迷雾沉船海傀小队",
    title: "外域三沉船遭遇",
    regionLabel: "外域三 · 迷雾沉船港",
    icon: "⚓",
    maxHp: 210,
    maxToughness: 6,
    intents: [
      { kind: "storm", label: "浓雾蚀浪", damage: 26 },
      { kind: "strike", label: "铁锚重砸", damage: 28 },
      { kind: "heavy", label: "深海漩涡", damage: 42 }
    ],
    rewardTokens: 55,
    rewardSeed: "firefly_berry",
    rewardSummary: "电玩代币 ×55 · 萤火浆果种子 ×2"
  },
  {
    id: "duel:tian_horse_echo",
    name: "天马 · 天马时刻",
    title: "第二卷天级武斗演练",
    regionLabel: "外域三 · 极东高台",
    icon: "🐎",
    maxHp: 280,
    maxToughness: 8,
    intents: [
      { kind: "storm", label: "【疯长】棘刺狂潮", damage: 34 },
      { kind: "guard", label: "【硬化】铁壁护身", damage: 22, shieldGain: 38 },
      { kind: "heavy", label: "【寻踪】硬化贯杀", damage: 54 }
    ],
    rewardTokens: 85,
    rewardSeed: "firefly_berry",
    rewardSummary: "电玩代币 ×85 · 萤火浆果种子 ×3"
  },
  {
    id: "enc:ashpit_patrol",
    name: "矿坑巡逻生肖卫队",
    title: "第三卷 · 戌狗外围截击战",
    regionLabel: "外域四 · 炽灰矿坑",
    icon: "⛏️",
    maxHp: 240,
    maxToughness: 7,
    intents: [
      { kind: "strike", label: "矿镐合击", damage: 30 },
      { kind: "guard", label: "铁栅封锁", damage: 20, shieldGain: 32 },
      { kind: "heavy", label: "炽灰爆破", damage: 46 }
    ],
    rewardTokens: 65,
    rewardSeed: "moon_mint",
    rewardSummary: "电玩代币 ×65 · 夜光薄荷种子 ×2"
  },
  {
    id: "duel:peiqian_tiger",
    name: "地虎（赔钱虎）· 造反试锋",
    title: "第三卷 · 枯林独木桥试锋",
    regionLabel: "外域五 · 枯林猎场",
    icon: "🐯",
    maxHp: 290,
    maxToughness: 8,
    intents: [
      { kind: "strike", label: "猛虎扑桥", damage: 34 },
      { kind: "guard", label: "霸体架势", damage: 22, shieldGain: 40 },
      { kind: "heavy", label: "裂木虎啸斩", damage: 52 }
    ],
    rewardTokens: 78,
    rewardSeed: "firefly_berry",
    rewardSummary: "电玩代币 ×78 · 萤火浆果种子 ×2"
  },
  {
    id: "duel:dao_ox_trial",
    name: "丑牛（女 · 刑官）· 铁壁考校",
    title: "第三卷 · 道城刑官对位考校",
    regionLabel: "外域五 · 道城拔河场",
    icon: "🐂",
    maxHp: 330,
    maxToughness: 9,
    intents: [
      { kind: "guard", label: "刑官铁壁", damage: 24, shieldGain: 48 },
      { kind: "storm", label: "铁链横扫", damage: 38 },
      { kind: "heavy", label: "镇狱重压", damage: 58 }
    ],
    rewardTokens: 95,
    rewardSeed: "firefly_berry",
    rewardSummary: "电玩代币 ×95 · 萤火浆果种子 ×3"
  }
];

export type CombatPartnerInfo = {
  name: string;
  trait: CompanionTraitId;
};

export type CombatVfxKind =
  | "slash"
  | "blaze"
  | "shield"
  | "heal"
  | "break"
  | "combo"
  | "enemy_hit"
  | "parry"
  | "evade";

export type CombatVfx = {
  kind: CombatVfxKind;
  target: "enemy" | "player" | "both";
  text: string;
  seq: number;
};

export type CombatState = {
  enemyId: string;
  turn: number;
  status: "player_turn" | "parry_qte" | "won" | "lost";
  playerHp: number;
  playerMaxHp: number;
  playerShield: number;
  sp: number;
  maxSp: number;
  comboGauge: number; // 0..100
  /** Turns remaining before QTE Parry can be used again (prevents infinite parry spam). */
  parryCooldown: number;
  turretTurns: number; // 【巧物】自动箭匣剩余回合
  burnTurns: number; // 【爆燃】敌方灼烧剩余回合
  weakTurns: number; // 【灵闻】敌方弱点剩余回合
  tangleTurns: number; // 【茂木】敌方缠绕降攻剩余回合
  evadeNext: boolean; // 【跃迁】必定闪避下次攻击
  thornsActive: boolean; // 【原物】反伤
  parryBoostTurns: number; // 薄荷冷萃拓宽弹反窗口
  enemyHp: number;
  enemyMaxHp: number;
  enemyShield: number;
  enemyToughness: number;
  enemyMaxToughness: number;
  enemyStunned: boolean;
  /** Triggers at <= 50% HP for a tense Phase 2 escalation. */
  enemyEnraged: boolean;
  factionId: "jidao" | "tiantangkou" | "cat_guild" | null;
  factionRank: 1 | 2 | 3;
  partner: CombatPartnerInfo | null;
  lastVfx: CombatVfx | null;
  vfxSeq: number;
  log: string[];
};

export function enemyById(id: string): CombatEnemyDef | null {
  return COMBAT_ENEMIES.find(e => e.id === id) ?? null;
}

export function currentEnemyIntent(state: CombatState): EnemyIntent {
  const def = enemyById(state.enemyId) ?? COMBAT_ENEMIES[0];
  return def.intents[(state.turn - 1) % def.intents.length];
}

export function startCombat(
  enemyId: string,
  partner: CombatPartnerInfo | null,
  options?: { catBlessing?: boolean; factionId?: "jidao" | "tiantangkou" | "cat_guild" | null; factionRank?: 1 | 2 | 3 }
): CombatState {
  const def = enemyById(enemyId) ?? COMBAT_ENEMIES[0];
  const fId = options?.factionId ?? null;
  const fRank = options?.factionRank ?? 1;
  const initialShield = (options?.catBlessing ? 18 : 0) + (fId === "tiantangkou" ? 20 : 0);
  const initialSp = fId === "jidao" ? 4 : 3;
  const initialWeak = fId === "cat_guild" && fRank >= 2 ? 1 : 0;
  const factionLog =
    fId === "jidao" ? ["【极道 · 因果布阵】生效：开局 +1 信念值，连携增速！"] :
    fId === "tiantangkou" ? ["【天堂口 · 天行健】生效：开局获得 +20 护盾！"] :
    fId === "cat_guild" ? [`【猫队 · 破法替罪】生效：弹反区间常驻拓宽${initialWeak ? "，开局洞察敌方弱点" : ""}！`] :
    [];
  return {
    enemyId: def.id,
    turn: 1,
    status: "player_turn",
    playerHp: 100,
    playerMaxHp: 100,
    playerShield: initialShield,
    sp: initialSp,
    maxSp: 6,
    comboGauge: 25,
    parryCooldown: 0,
    turretTurns: 0,
    burnTurns: 0,
    weakTurns: initialWeak,
    tangleTurns: 0,
    evadeNext: false,
    thornsActive: false,
    parryBoostTurns: 0,
    enemyHp: def.maxHp,
    enemyMaxHp: def.maxHp,
    enemyShield: 0,
    enemyToughness: def.maxToughness,
    enemyMaxToughness: def.maxToughness,
    enemyStunned: false,
    enemyEnraged: false,
    factionId: fId,
    factionRank: fRank,
    partner,
    lastVfx: null,
    vfxSeq: 0,
    log: [
      `遭遇「${def.name}」（${def.title}）！`,
      ...(partner ? [`${partner.name}并肩上阵，连携槽蓄满即可释放合击终结技！`] : []),
      ...(options?.catBlessing ? ["小橘猫的「好心情祝福」生效，开局额外获得 18 点护盾！"] : []),
      ...factionLog
    ]
  };
}

function emitVfx(next: CombatState, kind: CombatVfxKind, target: "enemy" | "player" | "both", text: string) {
  next.vfxSeq += 1;
  next.lastVfx = { kind, target, text, seq: next.vfxSeq };
}

function dealDamageToEnemy(next: CombatState, rawDmg: number, breakPower: number, ignoreShield = false): number {
  let dmg = rawDmg;
  if (next.factionId === "jidao" && next.factionRank >= 2) dmg = Math.round(dmg * 1.15);
  if (next.weakTurns > 0) dmg = Math.round(dmg * 1.5);
  if (next.enemyStunned) dmg = Math.round(dmg * 1.25);
  let hpDmg = dmg;
  if (!ignoreShield && next.enemyShield > 0) {
    const absorbed = Math.min(next.enemyShield, hpDmg);
    next.enemyShield -= absorbed;
    hpDmg -= absorbed;
  }
  next.enemyHp = Math.max(0, next.enemyHp - hpDmg);
  if (!next.enemyEnraged && next.enemyHp > 0 && next.enemyHp <= Math.floor(next.enemyMaxHp * 0.5)) {
    next.enemyEnraged = true;
    next.log.push("【敌方狂暴二阶段！】敌人周身泛起赤红威压，攻击伤害提升 25%！");
  }
  if (breakPower > 0 && !next.enemyStunned && next.enemyHp > 0) {
    next.enemyToughness = Math.max(0, next.enemyToughness - breakPower);
    if (next.enemyToughness === 0) {
      next.enemyStunned = true;
      next.log.push("【破韧击破】敌方韧性槽击碎！下回合陷入眩晕且易伤 +25%！");
    }
  }
  return dmg;
}

function finishPlayerTurn(next: CombatState): CombatState {
  // 【巧物】自动箭匣回合末追击
  if (next.turretTurns > 0 && next.enemyHp > 0) {
    const tDmg = dealDamageToEnemy(next, 14, 1);
    next.turretTurns -= 1;
    next.log.push(`【巧物 · 机关箭匣】自动追击造成 ${tDmg} 点伤害！`);
  }
  // 【爆燃】灼烧回合末真实伤害
  if (next.burnTurns > 0 && next.enemyHp > 0) {
    next.enemyHp = Math.max(0, next.enemyHp - 10);
    next.burnTurns -= 1;
    next.log.push("【爆燃 · 灼烧】余烬烈焰灼伤敌人，造成 10 点真实伤害！");
  }
  if (next.enemyHp <= 0) {
    next.status = "won";
    next.log.push("战斗胜利！敌方已被彻底击退！");
    return next;
  }
  if (next.enemyStunned) {
    next.enemyStunned = false;
    next.enemyToughness = next.enemyMaxToughness;
    next.turn += 1;
    next.sp = Math.min(next.maxSp, next.sp + 1);
    next.parryCooldown = Math.max(0, next.parryCooldown - 1);
    next.weakTurns = Math.max(0, next.weakTurns - 1);
    next.tangleTurns = Math.max(0, next.tangleTurns - 1);
    next.parryBoostTurns = Math.max(0, next.parryBoostTurns - 1);
    next.status = "player_turn";
    next.log.push("敌人从破韧眩晕中苏醒，跳过本次攻击！轮到你继续行动！");
    return next;
  }
  // Only allow QTE Parry when parryCooldown === 0 (and not auto-evading); otherwise enemy strikes directly!
  if (next.parryCooldown > 0 || next.evadeNext) {
    next.status = "parry_qte";
    return resolveEnemyTurn(next, "miss", true);
  }
  next.status = "parry_qte";
  return next;
}

export function applyPlayerBasicAttack(state: CombatState): CombatState {
  if (state.status !== "player_turn") return state;
  const next = structuredClone(state);
  const dealt = dealDamageToEnemy(next, 16, 1);
  next.sp = Math.min(next.maxSp, next.sp + 1);
  next.comboGauge = Math.min(100, next.comboGauge + 25);
  emitVfx(next, next.enemyStunned ? "break" : "slash", "enemy", `-${dealt}`);
  next.log.push(`你发动普攻斩击，造成 ${dealt} 点伤害（+1 SP，连携 +25%）。`);
  return finishPlayerTurn(next);
}

export function applyPlayerEchoSkill(state: CombatState, ability: WorldAbilityId): CombatState {
  if (state.status !== "player_turn") return state;
  const skill = ECHO_COMBAT_SKILLS[ability];
  if (!skill || state.sp < skill.spCost) return state;
  const next = structuredClone(state);
  next.sp -= skill.spCost;
  next.comboGauge = Math.min(100, next.comboGauge + 30);

  if (ability === "origin") {
    next.playerShield += 26;
    next.thornsActive = true;
    emitVfx(next, "shield", "player", "🛡+26 岩壁");
    next.log.push("【原物 · 岩壁筑盾】凝造石壁获得 26 护盾，并附加受击反伤！");
  } else if (ability === "shift") {
    const dealt = dealDamageToEnemy(next, 22, 2);
    emitVfx(next, next.enemyStunned ? "break" : "slash", "enemy", `-${dealt} 重破韧`);
    next.log.push(`【挪移 · 错位冲击】隔空砸击造成 ${dealt} 点伤害与 2 点重破韧！`);
  } else if (ability === "craft") {
    next.turretTurns = 3;
    emitVfx(next, "shield", "player", "⚙ 机关箭匣");
    next.log.push("【巧物 · 机关箭匣】架设完毕！接下来 3 回合自动追击敌人！");
  } else if (ability === "leap") {
    const dealt = dealDamageToEnemy(next, 24, 1, true);
    next.evadeNext = true;
    emitVfx(next, "slash", "enemy", `-${dealt} 穿盾`);
    next.log.push(`【跃迁 · 瞬步奇袭】穿盾造成 ${dealt} 点伤害，并进入闪避姿态！`);
  } else if (ability === "verdant") {
    const heal = Math.min(next.playerMaxHp - next.playerHp, 28);
    next.playerHp += heal;
    next.tangleTurns = 2;
    emitVfx(next, "heal", "player", `+${heal} HP 🌿`);
    next.log.push(`【茂木 · 生机藤蔓】回复 ${heal} HP，藤蔓缠绕使敌方攻击降低 35%！`);
  } else if (ability === "keen_ear") {
    next.weakTurns = 2;
    emitVfx(next, "break", "enemy", "🎯 弱点洞察");
    next.log.push("【灵闻 · 破绽洞察】听穿敌方呼吸！未来 2 回合我方伤害 +50%！");
  } else if (ability === "snatch") {
    const stolen = Math.min(next.enemyShield, 20);
    if (stolen > 0) {
      next.enemyShield -= stolen;
      next.playerShield += stolen;
    }
    const dealt = dealDamageToEnemy(next, 18, 1);
    emitVfx(next, "slash", "enemy", `-${dealt}${stolen > 0 ? ` 窃盾+${stolen}` : ""}`);
    next.log.push(`【探囊 · 隔空缴械】造成 ${dealt} 点伤害${stolen > 0 ? `并窃取 ${stolen} 点护盾` : ""}！`);
  } else if (ability === "blaze") {
    const dealt = dealDamageToEnemy(next, 38, 2);
    next.burnTurns = 2;
    emitVfx(next, "blaze", "enemy", `🔥 -${dealt} 爆燃!`);
    next.log.push(`【爆燃 · 赤烬轰鸣】烈焰炸裂造成 ${dealt} 点高额爆发伤害与 2 点重破韧，并附加 2 回合灼烧！`);
  }

  return finishPlayerTurn(next);
}

export function applyPartnerCombo(state: CombatState): CombatState {
  if (state.status !== "player_turn" || !state.partner || state.comboGauge < 100) return state;
  const next = structuredClone(state);
  next.comboGauge = 0;
  const { name, trait } = next.partner!;

  if (trait === "might") {
    const dmg = dealDamageToEnemy(next, 48, 3);
    emitVfx(next, "combo", "both", `⚔ ${name}合击 -${dmg}!`);
    next.log.push(`【合击 · ${name}破阵重斩】造成 ${dmg} 点巨额爆发伤害与 3 点破韧！`);
  } else if (trait === "insight") {
    next.weakTurns = 3;
    const dmg = dealDamageToEnemy(next, 32, 3);
    emitVfx(next, "combo", "both", `👁 ${name}合击 -${dmg}!`);
    next.log.push(`【合击 · ${name}万象拆解】看破全局造成 ${dmg} 点伤害，附加 3 回合弱点！`);
  } else if (trait === "resolve") {
    next.playerShield += 40;
    const dmg = dealDamageToEnemy(next, 28, 2);
    emitVfx(next, "combo", "both", `🛡 ${name}铁壁 -${dmg}!`);
    next.log.push(`【合击 · ${name}铁壁共守】全队获得 40 护盾并反击造成 ${dmg} 点伤害！`);
  } else if (trait === "empathy") {
    const heal = Math.min(next.playerMaxHp - next.playerHp, 45);
    next.playerHp += heal;
    next.playerShield += 20;
    emitVfx(next, "heal", "player", `💖 ${name}回生 +${heal} HP`);
    next.log.push(`【合击 · ${name}心火回生】恢复 ${heal} HP 并获得 20 护盾！`);
  } else if (trait === "fortune") {
    const dmg = dealDamageToEnemy(next, 42, 2);
    next.sp = Math.min(next.maxSp, next.sp + 3);
    emitVfx(next, "combo", "both", `✨ ${name}鸿运 -${dmg}!`);
    next.log.push(`【合击 · ${name}鸿运三连】造成 ${dmg} 点暴击伤害并回复 +3 SP！`);
  } else {
    const dmg = dealDamageToEnemy(next, 38, 2, true);
    next.evadeNext = true;
    emitVfx(next, "combo", "both", `⚡ ${name}疾影 -${dmg}!`);
    next.log.push(`【合击 · ${name}疾影穿袭】穿盾造成 ${dmg} 点伤害并必定闪避下次攻击！`);
  }

  return finishPlayerTurn(next);
}

export function applyCombatConsumable(state: CombatState, id: CombatConsumableId): CombatState {
  if (state.status !== "player_turn") return state;
  const next = structuredClone(state);
  if (id === "latte_focus") {
    next.sp = Math.min(next.maxSp, next.sp + 3);
    next.playerShield += 15;
    next.log.push("饮用【焦糖拿铁】：回复 +3 SP 并获得 15 点专注护盾！（不消耗回合）");
  } else if (id === "mint_brew") {
    next.parryBoostTurns = 2;
    next.weakTurns = Math.max(next.weakTurns, 2);
    next.log.push("饮用【夜光薄荷冷萃】：弹反判定大幅拓宽，并标记敌方弱点！（不消耗回合）");
  } else if (id === "tomato_soup") {
    const heal = Math.min(next.playerMaxHp - next.playerHp, 40);
    next.playerHp += heal;
    next.log.push(`食用【暖阳番茄浓汤】：回复 ${heal} HP！（不消耗回合）`);
  } else if (id === "berry_tart") {
    const heal = Math.min(next.playerMaxHp - next.playerHp, 25);
    next.playerHp += heal;
    next.comboGauge = Math.min(100, next.comboGauge + 40);
    next.log.push(`食用【萤火浆果挞】：回复 ${heal} HP，伙伴连携槽 +40%！（不消耗回合）`);
  }
  return next;
}

/** Resolve the enemy's attack after the player's QTE parry result (or auto-resolve when parry is on cooldown). */
export function resolveEnemyTurn(state: CombatState, parry: "perfect" | "good" | "miss", autoBypass = false): CombatState {
  if (state.status !== "parry_qte") return state;
  const next = structuredClone(state);
  const intent = currentEnemyIntent(next);

  if (intent.shieldGain) {
    next.enemyShield += intent.shieldGain;
    next.log.push(`敌人施展「${intent.label}」，自身获得 ${intent.shieldGain} 点护盾！`);
  }

  let incoming = next.enemyEnraged ? Math.round(intent.damage * 1.25) : intent.damage;
  if (next.tangleTurns > 0) incoming = Math.round(incoming * 0.65);

  if (next.evadeNext) {
    next.evadeNext = false;
    incoming = 0;
    emitVfx(next, "evade", "player", "💨 瞬步闪避!");
    next.log.push(`你凭借瞬步完全闪避了「${intent.label}」！`);
  } else if (!autoBypass && parry === "perfect") {
    incoming = Math.round(incoming * 0.25);
    next.parryCooldown = 2; // 弹反进入 2 回合冷却，不能每回合无脑弹反！
    const counter = dealDamageToEnemy(next, 18, 1);
    next.comboGauge = Math.min(100, next.comboGauge + 20);
    emitVfx(next, "parry", "both", `✨ 完美弹反! -${counter}`);
    next.log.push(`【完美弹反！】大幅减伤 75% 并反击 ${counter} 点伤害！（弹反进入 2 回合冷却）`);
  } else if (!autoBypass && parry === "good") {
    incoming = Math.round(incoming * 0.6);
    next.parryCooldown = 2;
    emitVfx(next, "shield", "player", `🛡 格挡 -${incoming}`);
    next.log.push(`【格挡成功】挡下 40% 伤害！（弹反进入 2 回合冷却）`);
  } else {
    if (!autoBypass) next.parryCooldown = 1;
    else next.parryCooldown = Math.max(0, next.parryCooldown - 1);
    emitVfx(next, "enemy_hit", "player", `-${incoming}`);
    next.log.push(autoBypass
      ? `（弹反冷却中）敌人发动「${intent.label}」，对你造成 ${incoming} 点冲击！`
      : `未挡住「${intent.label}」，承受 ${incoming} 点正面冲击！`);
  }

  if (incoming > 0) {
    if (next.thornsActive) {
      next.thornsActive = false;
      const refl = dealDamageToEnemy(next, 8, 0);
      next.log.push(`【原物反伤】石壁震伤敌人 ${refl} 点！`);
    }
    const absorbed = Math.min(next.playerShield, incoming);
    next.playerShield -= absorbed;
    const hpLoss = incoming - absorbed;
    next.playerHp = Math.max(0, next.playerHp - hpLoss);
  }

  if (next.enemyHp <= 0) {
    next.status = "won";
    next.log.push("漂亮！你在弹反反击中终结了敌人！");
    return next;
  }
  if (next.playerHp <= 0) {
    next.status = "lost";
    next.log.push("你暂时体力不支撤回安全锚点（可去咖啡馆喝杯热饮再战！）。");
    return next;
  }

  next.turn += 1;
  next.sp = Math.min(next.maxSp, next.sp + 1);
  if (next.factionId === "jidao") next.comboGauge = Math.min(100, next.comboGauge + 10);
  if (next.factionId === "tiantangkou" && next.factionRank >= 2) {
    next.playerHp = Math.min(next.playerMaxHp, next.playerHp + 6);
  }
  next.weakTurns = Math.max(0, next.weakTurns - 1);
  next.tangleTurns = Math.max(0, next.tangleTurns - 1);
  next.parryBoostTurns = Math.max(0, next.parryBoostTurns - 1);
  next.status = "player_turn";
  return next;
}
