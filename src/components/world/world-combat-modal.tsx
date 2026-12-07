"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Flame, Lock, Radio, Shield, Sparkles, Swords, Users, X } from "lucide-react";
import {
  COMBAT_CONSUMABLES,
  COMBAT_ENEMIES,
  type CombatConsumableId,
  type CombatPartnerInfo
} from "@/lib/world/combat";
import {
  NVN_ECHO_SKILLS,
  performAllyBasic,
  performAllySkill,
  performAllyUltimate,
  performNvnConsumable,
  previewTurnOrder,
  resolveNvnEnemyTurn,
  selectBattleTarget,
  startNvnCombat,
  type BattleActionEvent,
  type BattleAnimKind,
  type NvnCombatState,
  type TargetScope
} from "@/lib/world/combat-nvn";
import type { CoopRoomSnapshot } from "@/lib/world/coop-store";
import type { FactionState } from "@/lib/world/factions";
import {
  convictionMood,
  echoConvictionCost,
  echoMasteryMultiplier,
  encounterUnlockStatus,
  MASTERY_TITLES,
  partnerStatsForBond,
  playerStatsForLevel,
  restRecoverConviction,
  storyTrialFor,
  trainEchoMastery,
  trainPartnerBond,
  xpToNextBondLevel,
  xpToNextMasteryLevel,
  xpToNextPlayerLevel,
  type PlayerProgressionState
} from "@/lib/world/progression";
import type { WorldAbilityId, WorldState } from "@/lib/world/types";
import { WorldBattleCanvas } from "./world-battle-canvas";
import { playBattleSfx } from "./world-bgm";
import styles from "./world-modals.module.css";

function sfxForAnim(kind: BattleAnimKind): Parameters<typeof playBattleSfx>[0] {
  if (kind === "blaze_nova") return "blaze";
  if (kind === "origin_shield" || kind === "enemy_guard") return "shield";
  if (kind === "verdant_vine" || kind === "consumable") return "heal";
  if (kind === "ultimate_burst") return "combo";
  if (kind === "enemy_strike" || kind === "enemy_heavy" || kind === "enemy_storm") return "enemy_hit";
  if (kind === "leap_blink") return "evade";
  return "slash";
}

export function WorldCombatModal({
  world,
  factions,
  progression,
  onChangeProgression,
  abilities,
  partner,
  consumables,
  catBlessing,
  factionId,
  factionRank,
  initialEnemyId,
  storyBattle,
  coopRoom,
  coopPeerId,
  onStartCoopBattle,
  onSubmitCoopMove,
  onCloseCoopBattle,
  onUseConsumable,
  onBattleFinished,
  onClose
}: {
  world: WorldState;
  factions: FactionState;
  progression: PlayerProgressionState;
  onChangeProgression: (next: PlayerProgressionState, notice?: string) => void;
  abilities: WorldAbilityId[];
  partner: CombatPartnerInfo | null;
  consumables: Record<CombatConsumableId, number>;
  catBlessing: boolean;
  factionId?: "jidao" | "tiantangkou" | "cat_guild" | null;
  factionRank?: 1 | 2 | 3;
  initialEnemyId?: string | null;
  /** When true, initialEnemyId is a story battle that must use the fixed trial loadout. */
  storyBattle?: boolean;
  coopRoom?: CoopRoomSnapshot | null;
  coopPeerId?: string;
  onStartCoopBattle?: () => Promise<void>;
  onSubmitCoopMove?: (move: { moveType: "basic" | "skill" | "ult"; abilityId?: WorldAbilityId; targetId: string }) => Promise<void>;
  onCloseCoopBattle?: () => Promise<void>;
  onUseConsumable: (id: CombatConsumableId) => void;
  onBattleFinished: (result: {
    encounterId: string;
    won: boolean;
    partnerName: string;
    usedAbilities: WorldAbilityId[];
    endConviction: number;
    storyMode?: boolean;
  }) => void;
  onClose: () => void;
}) {
  const [selectTab, setSelectTab] = useState<"stages" | "growth">("stages");
  const [battle, setBattle] = useState<NvnCombatState | null>(() =>
    initialEnemyId
      ? startNvnCombat(initialEnemyId, partner, {
        catBlessing,
        factionId,
        factionRank,
        progression,
        storyTrial: storyBattle ? storyTrialFor(initialEnemyId) : null,
        coopPeerName: coopRoom?.peers.find(p => p.peerId !== coopPeerId)?.name ?? null
      })
      : null
  );
  const [coopMode, setCoopMode] = useState<boolean>(() => Boolean(!initialEnemyId && coopRoom?.coopBattle));
  const [coopTargetId, setCoopTargetId] = useState("coop_enemy:1");
  const [coopReplayEvent, setCoopReplayEvent] = useState<BattleActionEvent | null>(null);
  const [hoveredSkill, setHoveredSkill] = useState<WorldAbilityId | "basic" | null>(null);
  const [showEnemyKit, setShowEnemyKit] = useState(false);
  const [busyCoop, setBusyCoop] = useState(false);
  const [ultBanner, setUltBanner] = useState<{ key: number; actorName: string; skillName: string } | null>(null);

  const awardedRef = useRef(false);
  const lastSeqRef = useRef(0);
  const lastCoopRoundRef = useRef(0);
  const ultSeqRef = useRef(0);

  const launchSoloNvn = (id: string) => {
    awardedRef.current = false;
    lastSeqRef.current = 0;
    setCoopMode(false);
    setBattle(
      startNvnCombat(id, partner, {
        catBlessing,
        factionId,
        factionRank,
        progression,
        coopPeerName: coopRoom?.peers.find(p => p.peerId !== coopPeerId)?.name ?? null
      })
    );
  };

  // Play Battle SFX on every solo NvN action event
  useEffect(() => {
    const ev = battle?.lastEvent;
    if (ev && ev.seq !== lastSeqRef.current) {
      lastSeqRef.current = ev.seq;
      playBattleSfx(sfxForAnim(ev.animKind));
    }
  }, [battle?.lastEvent]);

  const triggerUltBanner = (actorName: string, skillName: string) => {
    ultSeqRef.current += 1;
    const key = ultSeqRef.current;
    setUltBanner({ key, actorName, skillName });
    window.setTimeout(() => setUltBanner(cur => (cur?.key === key ? null : cur)), 950);
  };

  // Auto-pace enemy turns in solo NvN so every enemy action animates smoothly
  useEffect(() => {
    if (!battle || battle.status !== "enemy_turn") return;
    const t = window.setTimeout(() => {
      setBattle(prev => (prev && prev.status === "enemy_turn" ? resolveNvnEnemyTurn(prev) : prev));
    }, 760);
    return () => window.clearTimeout(t);
  }, [battle]);

  // Trigger progression & victory rewards once when battle ends
  useEffect(() => {
    if ((battle?.status === "won" || battle?.status === "lost") && !awardedRef.current) {
      awardedRef.current = true;
      if (battle.status === "won") playBattleSfx("victory");
      const partnerUnit = battle.units.find(u => u.id === "ally:partner");
      onBattleFinished({
        encounterId: battle.encounterId,
        won: battle.status === "won",
        partnerName: partnerUnit?.name ?? partner?.name ?? "余念安",
        usedAbilities: battle.usedAbilities,
        endConviction: battle.conviction,
        storyMode: battle.mode === "story"
      });
    }
  }, [battle, onBattleFinished, partner?.name]);

  // Roco Kingdom-style sequential animation replay when a synced Co-op round resolves!
  const cb = coopRoom?.coopBattle ?? null;
  useEffect(() => {
    if (!coopMode || !cb || cb.roundSeq === lastCoopRoundRef.current || cb.lastEvents.length === 0) return;
    lastCoopRoundRef.current = cb.roundSeq;
    const timers: number[] = [];
    cb.lastEvents.forEach((ev, idx) => {
      const id = window.setTimeout(() => {
        setCoopReplayEvent(ev);
        playBattleSfx(sfxForAnim(ev.animKind));
      }, idx * 720);
      timers.push(id);
    });
    return () => timers.forEach(t => window.clearTimeout(t));
  }, [cb, coopMode]);

  const previewScope: TargetScope =
    hoveredSkill && hoveredSkill !== "basic" ? NVN_ECHO_SKILLS[hoveredSkill].scope : "single";

  const turnQueue = battle ? previewTurnOrder(battle, 6) : [];
  const activeUnit = battle ? battle.units.find(u => u.id === battle.activeUnitId) ?? null : null;
  const inspectedEnemy = battle
    ? battle.units.find(u => u.id === battle.selectedTargetId) ?? battle.units.find(u => u.side === "enemy" && u.hp > 0) ?? null
    : null;

  // Co-op mode derived values
  const myCoopUnit = cb && coopPeerId ? cb.units.find(u => u.id === coopPeerId) ?? null : null;
  const myMoveLocked = Boolean(cb && coopPeerId && cb.pendingMoves[coopPeerId]);
  const aliveCoopAllies = cb ? cb.units.filter(u => u.side === "ally" && u.hp > 0) : [];
  const lockedCount = cb ? aliveCoopAllies.filter(a => Boolean(cb.pendingMoves[a.id])).length : 0;

  const fireCoopMove = async (moveType: "basic" | "skill" | "ult", abilityId?: WorldAbilityId) => {
    if (!onSubmitCoopMove || busyCoop || myMoveLocked) return;
    setBusyCoop(true);
    try {
      await onSubmitCoopMove({ moveType, abilityId, targetId: coopTargetId });
    } finally {
      setBusyCoop(false);
    }
  };

  return (
    <div className={styles.backdrop} role="dialog" aria-modal="true" aria-label="回响编队战斗">
      <motion.div
        className={`${styles.modal} ${styles.combatModal}`}
        style={{ width: "min(960px, 96vw)" }}
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 360, damping: 28 }}
      >
        <header className={styles.header}>
          <div className={styles.headerTitle}>
            <Swords size={18} />
            <h2>
              {coopMode && cb
                ? `联机共斗 · 第 ${cb.round} 回合`
                : battle
                  ? `回响对决 · ${battle.encounterName}`
                  : "终焉回响 · 编队迎战"}
            </h2>
            {battle && !coopMode && (
              <span className={styles.headerMeta}>
                第 {battle.round} 轮 · {battle.status === "ally_turn" ? `我方行动：${activeUnit?.name}` : battle.status === "enemy_turn" ? `敌方行动：${activeUnit?.name}` : battle.status === "won" ? "胜利" : "败北"}
              </span>
            )}
          </div>
          <button type="button" className={styles.closeBtn} aria-label="关闭战斗窗口" onClick={onClose}>
            <X size={16} />
          </button>
        </header>

        {/* ================= MODE 1: ENCOUNTER SELECT & GROWTH ================= */}
        {!battle && !coopMode && (
          <div className={styles.combatSelectBody}>
            {/* Top Sub-Tabs: Stages vs Growth/Training */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 10 }}>
              <div className={styles.tabs} role="tablist">
                <button type="button" data-active={selectTab === "stages"} onClick={() => setSelectTab("stages")}>
                  剧情演练关卡
                </button>
                <button type="button" data-active={selectTab === "growth"} onClick={() => setSelectTab("growth")}>
                  成长与回响修行（修行点 {progression.trainingPoints}）
                </button>
              </div>
              <div style={{ fontSize: 12, color: convictionMood(progression.conviction).color, fontWeight: 700 }}>
                <Flame size={13} style={{ display: "inline", verticalAlign: "-2px" }} /> Lv.{progression.level} · 信念 {progression.conviction}/{progression.maxConviction}（{convictionMood(progression.conviction).label}）
              </div>
            </div>

            {selectTab === "stages" ? (
              <>
                <div className={styles.combatEnemyCard} style={{ borderColor: "rgba(121,226,196,0.45)", marginBottom: 10 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                    <div>
                      <strong style={{ color: "#79e2c4", display: "flex", alignItems: "center", gap: 6 }}>
                        <Radio size={15} /> 联机同屏共斗
                      </strong>
                      <small style={{ color: "#c8beaa", display: "block", marginTop: 3 }}>
                        {coopRoom
                          ? `当前房间 ${coopRoom.code}（${coopRoom.peers.length} 人在线）：全员同屏并肩迎敌，每回合各自锁定出招后统一结算！`
                          : "先从主菜单「联机大厅」创建或加入房间，即可与好友同屏共斗天羊残影！"}
                      </small>
                    </div>
                    {coopRoom && onStartCoopBattle && (
                      <button
                        type="button"
                        className={styles.miniActionBtn}
                        onClick={async () => {
                          if (!coopRoom.coopBattle) await onStartCoopBattle();
                          setCoopMode(true);
                        }}
                      >
                        <Users size={13} /> {coopRoom.coopBattle ? "进入进行中的联机战" : "发起全房同步共斗"}
                      </button>
                    )}
                  </div>
                </div>

                <p className={styles.zodiacRule}>
                  <strong>剧情推进解锁</strong>：演练关卡随剧情与探索进度逐步开放。发动回响消耗<strong>信念值</strong>，信念低于 35 将陷入低迷并有失灵风险；请合理提升等级、伙伴羁绊与回响掌握度再挑战高阶强敌！
                </p>
                <div className={styles.combatEnemyGrid}>
                  {COMBAT_ENEMIES.map(enemy => {
                    const gate = encounterUnlockStatus(enemy.id, world, factions);
                    const underLeveled = gate.unlocked && progression.level + 1 < gate.recommendedLevel;
                    return (
                      <div
                        key={enemy.id}
                        className={styles.combatEnemyCard}
                        style={{ opacity: gate.unlocked ? 1 : 0.62, borderColor: underLeveled ? "rgba(255,140,92,0.5)" : undefined }}
                      >
                        <div className={styles.combatEnemyHead}>
                          <span className={styles.combatIcon}>{gate.unlocked ? enemy.icon : "🔒"}</span>
                          <div>
                            <strong>{enemy.name}</strong>
                            <small>
                              {enemy.regionLabel} · 推荐 Lv.{gate.recommendedLevel}
                              {underLeveled ? " ⚠️战力偏低" : ""}
                            </small>
                          </div>
                        </div>
                        <p className={styles.combatReward}>
                          {gate.unlocked ? `胜利奖励：${enemy.rewardSummary}` : `解锁条件：${gate.reason}`}
                        </p>
                        <button
                          type="button"
                          className={styles.miniActionBtn}
                          disabled={!gate.unlocked}
                          onClick={() => launchSoloNvn(enemy.id)}
                        >
                          {gate.unlocked ? "编队迎战" : <><Lock size={12} /> 剧情未解锁</>}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </>
            ) : (
              <div className={styles.miniWrap}>
                {/* Character Level & Conviction Panel */}
                {(() => {
                  const pStats = playerStatsForLevel(progression.level);
                  const mood = convictionMood(progression.conviction);
                  const partnerName = partner?.name ?? "余念安";
                  const bond = progression.partnerBonds[partnerName] ?? { level: 1, xp: 0 };
                  const bStats = partnerStatsForBond(bond.level);
                  return (
                    <>
                      <div className={styles.combatEnemyCard}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                          <div>
                            <strong>终焉行者 · Lv.{progression.level}</strong>
                            <small style={{ display: "block", color: "#c8beaa" }}>
                              历练 {progression.xp}/{xpToNextPlayerLevel(progression.level)} · 生命 {pStats.maxHp} · 伤害倍率 {Math.round(pStats.atkMult * 100)}% · 速度 {pStats.speed}
                            </small>
                          </div>
                          <div style={{ textAlign: "right" }}>
                            <strong style={{ color: mood.color }}>信念 {progression.conviction}/{progression.maxConviction}（{mood.label}）</strong>
                            <small style={{ display: "block", color: "#c8beaa" }}>{mood.desc}</small>
                          </div>
                        </div>
                        <div className={styles.miniControls} style={{ marginTop: 8 }}>
                          <button
                            type="button"
                            className={styles.miniActionBtn}
                            disabled={progression.conviction >= progression.maxConviction}
                            onClick={() => onChangeProgression(restRecoverConviction(progression, 35), "🧘 静心冥想片刻，信念值大幅恢复！")}
                          >
                            🧘 静心冥想（恢复 +35 信念）
                          </button>
                          <span style={{ fontSize: 12, color: "#ffd66b" }}>可用修行点：{progression.trainingPoints}</span>
                        </div>
                      </div>

                      {/* Partner Bond Training */}
                      <div className={styles.combatEnemyCard}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                          <div>
                            <strong>当前编队伙伴：{partnerName} · 羁绊 Lv.{bond.level}</strong>
                            <small style={{ display: "block", color: "#c8beaa" }}>
                              羁绊经验 {bond.xp}/{xpToNextBondLevel(bond.level)} · 生命 {bStats.maxHp} · 协战倍率 {Math.round(bStats.atkMult * 100)}% · 速度 {bStats.speed}
                            </small>
                          </div>
                          <button
                            type="button"
                            className={styles.miniActionBtn}
                            disabled={progression.trainingPoints < 1 || bond.level >= 10}
                            onClick={() => {
                              const next = trainPartnerBond(progression, partnerName);
                              if (next) onChangeProgression(next, `🤝 与「${partnerName}」合练默契，羁绊经验提升！`);
                            }}
                          >
                            {bond.level >= 10 ? "羁绊已满" : "消耗 1 修行点合练"}
                          </button>
                        </div>
                      </div>

                      {/* Echo Mastery Grid */}
                      <div className={styles.combatEnemyGrid}>
                        {abilities.map(ab => {
                          const sk = NVN_ECHO_SKILLS[ab];
                          const m = progression.echoMastery[ab] ?? { level: 1, xp: 0 };
                          const cost = echoConvictionCost(ab, m.level);
                          const mult = Math.round(echoMasteryMultiplier(m.level) * 100);
                          return (
                            <div key={ab} className={styles.combatEnemyCard}>
                              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                <strong>{sk.name} · Lv.{m.level} {MASTERY_TITLES[m.level]}</strong>
                                <small style={{ color: "#79e2c4" }}>威力 {mult}%</small>
                              </div>
                              <small style={{ color: "#c8beaa", display: "block", margin: "4px 0" }}>
                                熟练度 {m.xp}/{xpToNextMasteryLevel(m.level)} · 耗信念 {cost} · {sk.summary}
                              </small>
                              <button
                                type="button"
                                className={styles.drinkBtn}
                                disabled={progression.trainingPoints < 1 || m.level >= 5}
                                onClick={() => {
                                  const next = trainEchoMastery(progression, ab);
                                  if (next) onChangeProgression(next, `✨ 研习【${sk.name}】熟练度精进！`);
                                }}
                              >
                                {m.level >= 5 ? "已达登峰" : "消耗 1 修行点研习"}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </>
                  );
                })()}
              </div>
            )}
          </div>
        )}

        {/* ================= MODE 2: SOLO HSR NvN BATTLE ================= */}
        {battle && !coopMode && (
          <div className={styles.combatArena} style={{ gap: 8 }}>
            {/* Main Stage Row: Left HSR Action Order Rail + Center 60fps Pixel Battle Canvas */}
            <div style={{ display: "grid", gridTemplateColumns: "126px 1fr", gap: 10, alignItems: "stretch" }}>
              {/* HSR Action Order Rail */}
              <aside
                aria-label="行动顺序条"
                style={{
                  background: "rgba(12,16,18,0.85)",
                  border: "1px solid rgba(255,224,150,0.22)",
                  borderRadius: 10,
                  padding: "6px 7px",
                  display: "flex",
                  flexDirection: "column",
                  gap: 5
                }}
              >
                <div style={{ fontSize: 11, fontWeight: 700, color: "#f0d48f", textAlign: "center", borderBottom: "1px solid rgba(255,255,255,0.1)", paddingBottom: 4 }}>
                  行动顺序 (AV)
                </div>
                {turnQueue.map((entry, idx) => {
                  const u = battle.units.find(x => x.id === entry.unitId);
                  if (!u) return null;
                  const isNow = idx === 0;
                  return (
                    <motion.div
                      key={`${entry.unitId}-${idx}`}
                      layout
                      transition={{ type: "spring", stiffness: 420, damping: 32 }}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        padding: "4px 6px",
                        borderRadius: 6,
                        fontSize: 11,
                        background: isNow
                          ? (u.side === "ally" ? "rgba(74,216,157,0.25)" : "rgba(235,87,87,0.25)")
                          : "rgba(255,255,255,0.04)",
                        borderLeft: `3px solid ${u.side === "ally" ? "#4ad89d" : "#eb5757"}`,
                        color: isNow ? "#fff" : "#c8beaa"
                      }}
                    >
                      <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: 74 }}>
                        {isNow ? "▶ " : ""}{u.name}
                      </span>
                      <span style={{ fontSize: 10, opacity: 0.78 }}>{entry.av}</span>
                    </motion.div>
                  );
                })}
                <button
                  type="button"
                  className={styles.miniActionBtn}
                  style={{ marginTop: "auto", fontSize: 11, padding: "4px 6px" }}
                  onClick={() => setShowEnemyKit(v => !v)}
                >
                  {showEnemyKit ? "收起敌方招式" : "查敌方招式"}
                </button>
              </aside>

              {/* 60fps Full-Character Pixel Battle Stage */}
              <div style={{ position: "relative", overflow: "hidden", borderRadius: 10 }}>
                <WorldBattleCanvas
                  units={battle.units}
                  activeUnitId={battle.activeUnitId}
                  selectedTargetId={battle.selectedTargetId}
                  previewScope={previewScope}
                  regionTheme={battle.regionTheme}
                  lastEvent={battle.lastEvent}
                  onSelectEnemy={id => setBattle(prev => (prev ? selectBattleTarget(prev, id) : prev))}
                />
                {/* Motion Kinetic HSR Ultimate Cut-in Banner */}
                <AnimatePresence>
                  {ultBanner && (
                    <motion.div
                      key={ultBanner.key}
                      initial={{ opacity: 0, x: -90, skewX: -12 }}
                      animate={{ opacity: 1, x: 0, skewX: -6 }}
                      exit={{ opacity: 0, x: 110, skewX: -12 }}
                      transition={{ type: "spring", stiffness: 420, damping: 28 }}
                      style={{
                        position: "absolute",
                        inset: "22% 0 auto 0",
                        padding: "10px 18px",
                        background: "linear-gradient(90deg, rgba(16,12,8,0.92), rgba(185,126,32,0.88), rgba(16,12,8,0.92))",
                        borderTop: "2px solid #ffe48f",
                        borderBottom: "2px solid #ffe48f",
                        textAlign: "center",
                        pointerEvents: "none",
                        boxShadow: "0 0 24px rgba(255,214,107,0.45)"
                      }}
                    >
                      <div style={{ fontSize: 11, letterSpacing: 2, color: "#ffe7a8", fontWeight: 700 }}>
                        终结回响 · {ultBanner.actorName}
                      </div>
                      <div style={{ fontSize: 17, fontWeight: 900, color: "#fff", textShadow: "0 2px 10px rgba(0,0,0,0.8)" }}>
                        ⚡ {ultBanner.skillName} ⚡
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
                {showEnemyKit && inspectedEnemy && (
                  <div
                    style={{
                      position: "absolute",
                      top: 8,
                      right: 8,
                      width: 240,
                      background: "rgba(12,15,18,0.94)",
                      border: "1px solid rgba(255,186,102,0.45)",
                      borderRadius: 8,
                      padding: 8,
                      fontSize: 11,
                      color: "#e6dcc8"
                    }}
                  >
                    <strong style={{ color: "#ffd685" }}>{inspectedEnemy.name} · 已知技能组</strong>
                    <p style={{ margin: "4px 0", opacity: 0.75 }}>（不剧透下回合具体招式，请依弱点与状态博弈）</p>
                    {(inspectedEnemy.intents ?? []).map((it, i) => (
                      <div key={i} style={{ marginTop: 3 }}>
                        • <strong>{it.label}</strong>：伤害 ~{it.damage}{it.shieldGain ? ` / 护盾 +${it.shieldGain}` : ""}{it.kind === "storm" ? "（全体）" : ""}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* HSR Party Cards + Interrupting Ultimate Rings + Shared SP Bar */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 10, alignItems: "center" }}>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {battle.units.filter(u => u.side === "ally").map(a => {
                  const ultReady = a.hp > 0 && a.energy >= a.maxEnergy && battle.status === "ally_turn";
                  const isAct = a.id === battle.activeUnitId;
                  return (
                    <motion.button
                      key={a.id}
                      type="button"
                      disabled={!ultReady}
                      whileHover={ultReady ? { y: -2, scale: 1.02 } : undefined}
                      whileTap={ultReady ? { scale: 0.97 } : undefined}
                      animate={ultReady ? { boxShadow: ["0 0 0px rgba(255,214,107,0.2)", "0 0 14px rgba(255,214,107,0.65)", "0 0 0px rgba(255,214,107,0.2)"] } : undefined}
                      transition={ultReady ? { duration: 1.4, repeat: Infinity } : undefined}
                      onClick={() => {
                        triggerUltBanner(a.name, a.ultimateName ?? `${a.name} · 终结技`);
                        setBattle(prev => (prev ? performAllyUltimate(prev, a.id) : prev));
                      }}
                      title={ultReady ? `点击插队释放终结技：${a.ultimateName}（${a.ultimateDesc}）` : `${a.name} 终结技能量 ${a.energy}/${a.maxEnergy}`}
                      style={{
                        flex: "1 1 150px",
                        textAlign: "left",
                        padding: "6px 9px",
                        borderRadius: 8,
                        background: isAct ? "rgba(74,216,157,0.16)" : "rgba(18,22,24,0.85)",
                        border: ultReady
                          ? "2px solid #ffd66b"
                          : isAct
                            ? "1.5px solid #4ad89d"
                            : "1px solid rgba(255,255,255,0.14)",
                        color: "#f4ede0",
                        cursor: ultReady ? "pointer" : "default",
                        opacity: a.hp <= 0 ? 0.45 : 1
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
                        <strong>{a.name} {a.shield > 0 ? `🛡${a.shield}` : ""}</strong>
                        <span style={{ color: ultReady ? "#ffd66b" : "#9dc4b8", fontWeight: 700 }}>
                          {ultReady ? "⚡点击放大!" : `能量 ${a.energy}%`}
                        </span>
                      </div>
                      <div style={{ fontSize: 11, color: "#c8beaa", marginTop: 2 }}>
                        HP {a.hp}/{a.maxHp} · {a.roleTitle}
                      </div>
                    </motion.button>
                  );
                })}
              </div>

              {/* Shared Team SP Diamonds + Live Conviction Meter */}
              <div style={{ display: "flex", gap: 8 }}>
                <div
                  style={{
                    padding: "6px 10px",
                    borderRadius: 8,
                    background: "rgba(18,22,24,0.9)",
                    border: `1px solid ${convictionMood(battle.conviction).color}`,
                    minWidth: 132
                  }}
                  title={convictionMood(battle.conviction).desc}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: convictionMood(battle.conviction).color, fontWeight: 700 }}>
                    <span>信念 {battle.conviction}</span>
                    <span>{convictionMood(battle.conviction).label}</span>
                  </div>
                  <div style={{ height: 5, background: "rgba(255,255,255,0.12)", borderRadius: 3, marginTop: 4, overflow: "hidden" }}>
                    <div style={{ width: `${(battle.conviction / battle.maxConviction) * 100}%`, height: "100%", background: convictionMood(battle.conviction).color }} />
                  </div>
                  {convictionMood(battle.conviction).failChance > 0 && (
                    <div style={{ fontSize: 10, color: "#ff8c6b", marginTop: 2 }}>
                      ⚠️ 失灵率 {Math.round(convictionMood(battle.conviction).failChance * 100)}%
                    </div>
                  )}
                </div>

                <div
                  style={{
                    padding: "6px 10px",
                    borderRadius: 8,
                    background: "rgba(18,22,24,0.9)",
                    border: "1px solid rgba(255,224,150,0.28)",
                    textAlign: "center"
                  }}
                >
                  <div style={{ fontSize: 11, color: "#f0d48f", marginBottom: 4 }}>战技点 (SP)</div>
                  <div style={{ display: "flex", gap: 4, justifyContent: "center" }}>
                    {Array.from({ length: battle.maxSp }).map((_, i) => (
                      <motion.span
                        key={i}
                        animate={{ scale: i < battle.sp ? 1 : 0.72, rotate: 45 }}
                        transition={{ type: "spring", stiffness: 500, damping: 24 }}
                        style={{
                          width: 11,
                          height: 11,
                          display: "inline-block",
                          background: i < battle.sp ? "#ffd66b" : "rgba(255,255,255,0.14)",
                          border: "1px solid rgba(255,214,107,0.65)"
                        }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Story Trial Loadout Banner */}
            {battle.mode === "story" && (() => {
              const trial = storyTrialFor(battle.encounterId);
              return (
                <div
                  style={{
                    padding: "6px 10px",
                    borderRadius: 8,
                    background: "rgba(40,30,12,0.85)",
                    border: "1px solid rgba(255,214,107,0.45)",
                    fontSize: 12,
                    color: "#f3e2b4"
                  }}
                >
                  <strong style={{ color: "#ffd66b" }}>剧情战斗 · {trial.title}（试用编队）</strong>
                  <span style={{ marginLeft: 8 }}>
                    固定 Lv.{trial.level} · 回响掌握 Lv.{trial.masteryLevel} · 同行：{trial.partner.name}（羁绊 Lv.{trial.bondLevel}）
                    · 本战不继承养成、不可使用道具
                  </span>
                  <div style={{ opacity: 0.75, marginTop: 2 }}>{trial.note}</div>
                </div>
              );
            })()}

            {/* Battle Log Ticker */}
            <div className={styles.combatLog} style={{ maxHeight: 54, padding: "5px 10px" }}>
              {battle.log.slice(-2).map((line, i) => <p key={i} style={{ margin: "2px 0", fontSize: 12 }}>{line}</p>)}
            </div>

            {/* Command Deck */}
            {battle.status === "ally_turn" && activeUnit && (
              <div className={styles.combatActions}>
                <div style={{ fontSize: 11, color: "#e8d6a8", marginBottom: 4 }}>
                  {hoveredSkill === "basic"
                    ? "【回响普攻】稳心斩击，回复 +1 战技点、+8 信念与 +25 终结技能量。"
                    : hoveredSkill
                      ? `【${NVN_ECHO_SKILLS[hoveredSkill].name} · Lv.${battle.echoMastery[hoveredSkill] ?? 1}】耗 ${NVN_ECHO_SKILLS[hoveredSkill].spCost} SP / ${echoConvictionCost(hoveredSkill, battle.echoMastery[hoveredSkill] ?? 1)} 信念：${NVN_ECHO_SKILLS[hoveredSkill].summary}`
                      : activeUnit.id === "ally:player"
                        ? "当前由你行动：普攻可恢复战技点与信念；发动回响需消耗信念（信念低迷时有概率失灵）"
                        : `当前由「${activeUnit.name}」行动：普攻回复战技点与信念，或耗 1 SP 发动伙伴扩散战技！`}
                </div>

                <div className={styles.combatSkillRow}>
                  <motion.button
                    type="button"
                    className={styles.combatSkillBtn}
                    whileHover={{ y: -2, scale: 1.03 }}
                    whileTap={{ scale: 0.96 }}
                    onMouseEnter={() => setHoveredSkill("basic")}
                    onMouseLeave={() => setHoveredSkill(null)}
                    onClick={() => setBattle(prev => (prev ? performAllyBasic(prev) : prev))}
                  >
                    <Swords size={13} /> 普攻 (+1 SP)
                  </motion.button>

                  {activeUnit.id === "ally:player" ? (
                    (battle.trialAbilities ?? abilities).map(ab => {
                      const sk = NVN_ECHO_SKILLS[ab];
                      if (!sk) return null;
                      const mLv = battle.echoMastery[ab] ?? 1;
                      const convCost = echoConvictionCost(ab, mLv);
                      const canCast = battle.sp >= sk.spCost && battle.conviction >= convCost;
                      return (
                        <motion.button
                          key={ab}
                          type="button"
                          className={styles.combatSkillBtn}
                          disabled={!canCast}
                          whileHover={canCast ? { y: -2, scale: 1.03 } : undefined}
                          whileTap={canCast ? { scale: 0.96 } : undefined}
                          onMouseEnter={() => setHoveredSkill(ab)}
                          onMouseLeave={() => setHoveredSkill(null)}
                          onClick={() => setBattle(prev => (prev ? performAllySkill(prev, ab) : prev))}
                        >
                          <Sparkles size={13} /> {sk.name} ({sk.spCost}SP·{convCost}信)
                        </motion.button>
                      );
                    })
                  ) : (
                    <motion.button
                      type="button"
                      className={styles.combatSkillBtn}
                      disabled={battle.sp < 1}
                      whileHover={battle.sp >= 1 ? { y: -2, scale: 1.03 } : undefined}
                      whileTap={battle.sp >= 1 ? { scale: 0.96 } : undefined}
                      onClick={() => setBattle(prev => (prev ? performAllySkill(prev) : prev))}
                    >
                      <Sparkles size={13} /> {activeUnit.name} · 扩散协战技 (1SP)
                    </motion.button>
                  )}
                </div>

                {battle.mode !== "story" && (
                <div className={styles.combatItemRow}>
                  {(Object.keys(COMBAT_CONSUMABLES) as CombatConsumableId[]).map(cid => {
                    const count = consumables[cid] ?? 0;
                    const meta = COMBAT_CONSUMABLES[cid];
                    return (
                      <button
                        key={cid}
                        type="button"
                        className={styles.combatItemBtn}
                        disabled={count <= 0}
                        title={meta.desc}
                        onClick={() => {
                          onUseConsumable(cid);
                          setBattle(prev => (prev ? performNvnConsumable(prev, cid) : prev));
                        }}
                      >
                        {meta.icon} {meta.name} ×{count}
                      </button>
                    );
                  })}
                </div>
                )}
              </div>
            )}

            {battle.status === "enemy_turn" && (
              <p className={styles.miniHint} style={{ textAlign: "center", color: "#ffba82" }}>
                <Shield size={13} /> 敌方回合「{activeUnit?.name}」行动演出中…
              </p>
            )}

            {(battle.status === "won" || battle.status === "lost") && (
              <div className={styles.combatResultBar}>
                <strong>{battle.status === "won" ? "🎉 战斗胜利！" : "💫 我方全员力竭"}</strong>
                <div className={styles.miniControls}>
                  <button
                    type="button"
                    className={styles.miniActionBtn}
                    onClick={() => {
                      if (battle.mode === "story") {
                        awardedRef.current = false;
                        lastSeqRef.current = 0;
                        setBattle(startNvnCombat(battle.encounterId, null, { storyTrial: storyTrialFor(battle.encounterId) }));
                      } else {
                        launchSoloNvn(battle.encounterId);
                      }
                    }}
                  >
                    {battle.mode === "story" ? "以试用编队重试" : "再战一次"}
                  </button>
                  {battle.mode !== "story" && (
                    <button type="button" className={styles.miniActionBtn} onClick={() => setBattle(null)}>
                      返回选择对手
                    </button>
                  )}
                  <button type="button" className={styles.miniActionBtn} onClick={onClose}>
                    返回世界
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ================= MODE 3: ROCO KINGDOM-STYLE SYNCED CO-OP BATTLE ================= */}
        {coopMode && (
          <div className={styles.combatArena} style={{ gap: 8 }}>
            {!cb ? (
              <div className={styles.miniWrap}>
                <p className={styles.zodiacRule}>当前联机房间尚未开启同步共斗战。</p>
                <div className={styles.miniControls}>
                  {onStartCoopBattle && (
                    <button type="button" className={styles.miniActionBtn} onClick={() => void onStartCoopBattle()}>
                      开启联机同步共斗
                    </button>
                  )}
                  <button type="button" className={styles.miniActionBtn} onClick={() => setCoopMode(false)}>
                    返回单人编队战
                  </button>
                </div>
              </div>
            ) : (
              <>
                <WorldBattleCanvas
                  units={cb.units}
                  activeUnitId={coopReplayEvent?.actorId ?? (coopPeerId ?? "")}
                  selectedTargetId={coopTargetId}
                  previewScope={previewScope}
                  regionTheme="duel"
                  lastEvent={coopReplayEvent}
                  onSelectEnemy={id => setCoopTargetId(id)}
                />

                {/* Co-op Teammate Lock-in Status Bar */}
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, padding: "6px 10px", borderRadius: 8, background: "rgba(18,24,24,0.9)", border: "1px solid rgba(121,226,196,0.3)" }}>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    {cb.units.filter(u => u.side === "ally").map(a => {
                      const ready = Boolean(cb.pendingMoves[a.id]);
                      return (
                        <span key={a.id} style={{ fontSize: 12, color: ready ? "#79e2c4" : "#e8d6a8" }}>
                          {a.name} (HP {a.hp}/{a.maxHp} · 能量 {a.energy}%) {ready ? "✅已锁定" : "⏳选招中"}
                        </span>
                      );
                    })}
                  </div>
                  <strong style={{ fontSize: 12, color: "#ffd66b" }}>
                    全队战技点：{cb.sp}/{cb.maxSp} · 就绪 {lockedCount}/{aliveCoopAllies.length}
                  </strong>
                </div>

                <div className={styles.combatLog} style={{ maxHeight: 58, padding: "5px 10px" }}>
                  {cb.log.slice(-3).map((line, i) => <p key={i} style={{ margin: "2px 0", fontSize: 12 }}>{line}</p>)}
                </div>

                {cb.status === "selecting" ? (
                  myMoveLocked ? (
                    <p className={styles.miniHint} style={{ textAlign: "center", color: "#79e2c4" }}>
                      ✅ 你已锁定本回合行动！等待其他联机队友出招后将自动同步结算…
                    </p>
                  ) : (
                    <div className={styles.combatActions}>
                      <div className={styles.combatSkillRow}>
                        <button
                          type="button"
                          className={styles.combatSkillBtn}
                          disabled={busyCoop}
                          onClick={() => void fireCoopMove("basic")}
                        >
                          <Swords size={13} /> 普攻 (+1 SP)
                        </button>
                        {myCoopUnit && myCoopUnit.energy >= myCoopUnit.maxEnergy && (
                          <button
                            type="button"
                            className={styles.combatSkillBtn}
                            style={{ borderColor: "#ffd66b", color: "#ffd66b" }}
                            disabled={busyCoop}
                            onClick={() => void fireCoopMove("ult")}
                          >
                            ⚡ 释放联机终结技！
                          </button>
                        )}
                        {abilities.map(ab => {
                          const sk = NVN_ECHO_SKILLS[ab];
                          if (!sk) return null;
                          return (
                            <button
                              key={ab}
                              type="button"
                              className={styles.combatSkillBtn}
                              disabled={busyCoop || cb.sp < sk.spCost}
                              onMouseEnter={() => setHoveredSkill(ab)}
                              onMouseLeave={() => setHoveredSkill(null)}
                              onClick={() => void fireCoopMove("skill", ab)}
                            >
                              <Sparkles size={13} /> {sk.name} ({sk.spCost}SP)
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )
                ) : (
                  <div className={styles.combatResultBar}>
                    <strong>{cb.status === "won" ? "🎉 联机同步共斗大胜！全房奖励已发放！" : "💫 联机小队力竭"}</strong>
                    <div className={styles.miniControls}>
                      {onStartCoopBattle && (
                        <button type="button" className={styles.miniActionBtn} onClick={() => void onStartCoopBattle()}>
                          再来一局
                        </button>
                      )}
                      {onCloseCoopBattle && (
                        <button type="button" className={styles.miniActionBtn} onClick={async () => { await onCloseCoopBattle(); setCoopMode(false); }}>
                          结束联机战
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </motion.div>
    </div>
  );
}
