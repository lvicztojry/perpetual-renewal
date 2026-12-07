"use client";

import { useState } from "react";
import { BookOpen, ChevronDown, ChevronUp, Ear, Hand, Shield, Sparkles, Users, Wind, X } from "lucide-react";
import { allyRecruitedByTrial } from "@/lib/world/allies";
import { COMPANION_TRAITS } from "@/lib/world/traits";
import {
  getTrialDetailedRules,
  optionsForSession,
  TIER_LABELS,
  trialById,
  WEAPON_DUEL_TRIAL_ID,
  type ZodiacGameView
} from "@/lib/world/zodiac-games";
import { encodeWeaponDuelChoice } from "@/lib/world/weapon-duel";
import type { WorldAbilityId } from "@/lib/world/types";
import {
  HorseLaneDash,
  PigDiceDuel,
  RabbitTimingEscape,
  RatStealthBoard,
  SnakeSluicePuzzle,
  TianBossPhase1Dodge,
  TianBossPhase2Parry
} from "./world-zodiac-minigames";
import {
  BlackWhiteBowlBoard,
  CalamityGlassRoomsBoard,
  CangjieChessBoard,
  FourEmotionFanBoard,
  MajorityRingBoard,
  MoonphaseBoard,
  NarrowBridgeBoard,
  PenglaiGridBoard,
  TugOfWarBoard
} from "./world-vol3-minigames";
import { WeaponDuelBoard } from "./weapon-duel-board";
import styles from "./world-modals.module.css";

export function WorldZodiacModal({
  session,
  abilities,
  busy,
  onChoice,
  onEcho,
  onAssist,
  onRetry,
  onLeave
}: {
  session: ZodiacGameView;
  abilities: WorldAbilityId[];
  busy: boolean;
  onChoice: (choiceId: string) => void;
  onEcho: (ability: WorldAbilityId) => void;
  onAssist: () => void;
  onRetry: () => void;
  onLeave: () => void;
}) {
  const trial = trialById(session.gameId);
  const isWeaponDuel = session.gameId === WEAPON_DUEL_TRIAL_ID;
  const [rulesExpanded, setRulesExpanded] = useState(!isWeaponDuel);
  if (!trial) return null;
  const rules = getTrialDetailedRules(trial.id);
  const options = optionsForSession(session);
  const canKeenEar = abilities.includes("keen_ear") && !session.echoUsed.includes("keen_ear");
  const canSnatch = abilities.includes("snatch") && !session.echoUsed.includes("snatch");
  const canGale = abilities.includes("gale") && !session.echoUsed.includes("gale");
  const companionTraitMeta = session.companionTrait ? COMPANION_TRAITS[session.companionTrait] : null;
  const recruitedAlly = session.status === "won" ? allyRecruitedByTrial(trial.id) : null;

  return (
    <div className={styles.backdrop} role="dialog" aria-modal="true" aria-label={trial.title}>
      <div className={`${styles.modal} ${styles.zodiacModal}`} data-tier={trial.tier}>
        <header className={styles.header}>
          <div className={styles.headerTitle}>
            <Shield size={18} />
            <span className={styles.tierBadge} data-tier={trial.tier}>{TIER_LABELS[trial.tier]}</span>
            <h2>{trial.title}</h2>
            <span className={styles.headerMeta}>
              {trial.hostRole}
              {trial.maxPhases > 1 ? ` · 阶段 ${session.phase}/${trial.maxPhases}` : ""}
              {!isWeaponDuel && session.status === "active" ? ` · 剩余机会 ${session.turnsLeft}` : ""}
            </span>
          </div>
          <button type="button" className={styles.closeBtn} aria-label="离开生肖场地" onClick={onLeave}>
            <X size={16} />
          </button>
        </header>

        <div className={styles.zodiacBody}>
          <div className={styles.zodiacRuleBox}>
            <button
              type="button"
              className={styles.zodiacRuleToggle}
              onClick={() => setRulesExpanded(v => !v)}
              aria-expanded={rulesExpanded}
            >
              <span className={styles.zodiacRuleTitle}>
                <BookOpen size={14} />
                <span>游戏规则说明</span>
                <small>{trial.ruleSummary}</small>
              </span>
              <span className={styles.zodiacRuleCaret}>
                {rulesExpanded ? <><span>收起</span><ChevronUp size={14} /></> : <><span>展开详细规则</span><ChevronDown size={14} /></>}
              </span>
            </button>
            {rulesExpanded && (
              <div className={styles.zodiacRuleDetails}>
                <div className={styles.zodiacRuleMeta}>
                  <div><strong>🎯 通关条件：</strong>{rules.goal}</div>
                  <div><strong>⚠️ 受挫条件：</strong>{rules.fail}</div>
                </div>
                <ol className={styles.zodiacRuleSteps}>
                  {rules.steps.map((step, idx) => (
                    <li key={idx}>{step}</li>
                  ))}
                </ol>
                <div className={styles.zodiacRuleEcho}>
                  <strong>{isWeaponDuel ? "场内提示 " : "✨ 回响与搭档提示："}</strong>{rules.echoTips}
                </div>
              </div>
            )}
          </div>

          {/* Diverse genre gameplay per Zodiac trial */}
          {session.status === "active" && trial.id === "rustyard:ren_rat" ? (
            <RatStealthBoard
              disabled={busy}
              snatchUsed={session.echoUsed.includes("snatch")}
              assisted={session.companionAssisted}
              onWin={() => onChoice("minigame_win")}
              onHit={() => onChoice("minigame_hit")}
            />
          ) : session.status === "active" && trial.id === "rustyard:ren_rabbit" ? (
            <RabbitTimingEscape
              disabled={busy}
              snatchUsed={session.echoUsed.includes("snatch")}
              assisted={session.companionAssisted}
              onStageClear={idx => { if (idx >= 3) onChoice("minigame_win"); }}
              onMiss={() => onChoice("minigame_hit")}
            />
          ) : session.status === "active" && trial.id === "rustyard:tian_goat" && session.phase === 1 ? (
            <TianBossPhase1Dodge
              disabled={busy}
              onClearPhase={() => onChoice("minigame_phase_clear")}
              onHit={() => onChoice("minigame_hit")}
            />
          ) : session.status === "active" && trial.id === "rustyard:tian_goat" && session.phase === 2 ? (
            <TianBossPhase2Parry
              disabled={busy}
              assisted={session.companionAssisted}
              onClearPhase={() => onChoice("minigame_phase_clear")}
              onHit={() => onChoice("minigame_hit")}
            />
          ) : session.status === "active" && trial.id === "rainport:ren_snake" ? (
            <SnakeSluicePuzzle
              disabled={busy}
              assisted={session.companionAssisted}
              onWin={() => onChoice("minigame_win")}
            />
          ) : session.status === "active" && trial.id === "rainport:ren_pig" ? (
            <PigDiceDuel
              disabled={busy}
              keenEarUsed={session.echoUsed.includes("keen_ear")}
              assisted={session.companionAssisted}
              onWin={() => onChoice("minigame_win")}
              onLose={() => onChoice("minigame_hit")}
            />
          ) : session.status === "active" && trial.id === "rainport:di_horse" ? (
            <HorseLaneDash
              disabled={busy}
              assisted={session.companionAssisted}
              onWin={() => onChoice("minigame_win")}
              onHit={() => onChoice("minigame_hit")}
            />
          ) : session.status === "active" && trial.id === "ashpit:di_monkey" ? (
            <MoonphaseBoard
              disabled={busy}
              keenEarUsed={session.echoUsed.includes("keen_ear")}
              snatchUsed={session.echoUsed.includes("snatch")}
              onWin={() => onChoice("minigame_win")}
              onHit={() => onChoice("minigame_hit")}
            />
          ) : isWeaponDuel ? (
            session.weaponDuelView ? (
              <WeaponDuelBoard
                view={session.weaponDuelView}
                disabled={busy}
                companionName={session.companionName}
                onCommand={command => onChoice(encodeWeaponDuelChoice(session.weaponDuelView!.revision, command))}
                onExit={onLeave}
              />
            ) : (
              <button type="button" className={styles.primaryBtn} disabled={busy} onClick={onRetry}>按新版规则重新开局</button>
            )
          ) : session.status === "active" && trial.id === "ashpit:di_dog" ? (
            <CalamityGlassRoomsBoard
              disabled={busy}
              onWin={() => onChoice("minigame_win")}
              onHit={() => onChoice("minigame_hit")}
            />
          ) : session.status === "active" && trial.id === "ashpit:di_snake" ? (
            <MajorityRingBoard
              disabled={busy}
              keenEarUsed={session.echoUsed.includes("keen_ear")}
              onWin={() => onChoice("minigame_win")}
              onHit={() => onChoice("minigame_hit")}
            />
          ) : session.status === "active" && trial.id === "ashpit:di_goat" ? (
            <FourEmotionFanBoard
              disabled={busy}
              keenEarUsed={session.echoUsed.includes("keen_ear")}
              snatchUsed={session.echoUsed.includes("snatch")}
              onWin={() => onChoice("minigame_win")}
              onHit={() => onChoice("minigame_hit")}
            />
          ) : session.status === "active" && trial.id === "deadwood:di_rabbit" ? (
            <PenglaiGridBoard
              disabled={busy}
              keenEarUsed={session.echoUsed.includes("keen_ear")}
              snatchUsed={session.echoUsed.includes("snatch")}
              galeUsed={session.echoUsed.includes("gale")}
              onWin={() => onChoice("minigame_win")}
              onHit={() => onChoice("minigame_hit")}
            />
          ) : session.status === "active" && trial.id === "deadwood:di_pig" ? (
            <BlackWhiteBowlBoard
              disabled={busy}
              onWin={() => onChoice("minigame_win")}
              onHit={() => onChoice("minigame_hit")}
            />
          ) : session.status === "active" && trial.id === "deadwood:di_tiger" ? (
            <NarrowBridgeBoard
              disabled={busy}
              onWin={() => onChoice("minigame_win")}
              onHit={() => onChoice("minigame_hit")}
            />
          ) : session.status === "active" && trial.id === "deadwood:di_ox" ? (
            <TugOfWarBoard
              disabled={busy}
              galeUsed={session.echoUsed.includes("gale")}
              onWin={() => onChoice("minigame_win")}
              onHit={() => onChoice("minigame_hit")}
            />
          ) : session.status === "active" && trial.id === "deadwood:di_dragon" ? (
            <CangjieChessBoard
              disabled={busy}
              onWin={() => onChoice("minigame_win")}
              onHit={() => onChoice("minigame_hit")}
            />
          ) : (
            <div className={styles.zodiacGrid}>
              {options.map(opt => {
                const disabled = busy || session.status !== "active" || session.revealed.includes(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    className={styles.zodiacCard}
                    data-revealed={session.revealed.includes(opt.id)}
                    disabled={disabled}
                    onClick={() => onChoice(opt.id)}
                  >
                    <strong>{opt.label}</strong>
                    {opt.statement && <p className={styles.zodiacQuote}>{opt.statement}</p>}
                    {opt.sublabel && <small>{opt.sublabel}</small>}
                  </button>
                );
              })}
            </div>
          )}

          {/* Echo Skills & Companion Co-op Assist bar */}
          {!isWeaponDuel && session.status === "active" && (
            <div className={styles.zodiacActions}>
              <button
                type="button"
                className={styles.zodiacSkillBtn}
                disabled={busy || !canKeenEar}
                onClick={() => onEcho("keen_ear")}
                title={abilities.includes("keen_ear") ? "发动【灵闻】辨别谎言或机关共鸣" : "尚未觉醒「灵闻」"}
              >
                <Ear size={14} />
                <span>{session.echoUsed.includes("keen_ear") ? "灵闻（本局已用）" : abilities.includes("keen_ear") ? "发动【灵闻】" : "灵闻（未觉醒）"}</span>
              </button>

              <button
                type="button"
                className={styles.zodiacSkillBtn}
                disabled={busy || !canSnatch}
                onClick={() => onEcho("snatch")}
                title={abilities.includes("snatch") ? "发动【探囊】隔空取物或免费探测" : "尚未觉醒「探囊」"}
              >
                <Hand size={14} />
                <span>{session.echoUsed.includes("snatch") ? "探囊（本局已用）" : abilities.includes("snatch") ? "发动【探囊】" : "探囊（未觉醒）"}</span>
              </button>

              <button
                type="button"
                className={styles.zodiacSkillBtn}
                disabled={busy || !canGale}
                onClick={() => onEcho("gale")}
                title={abilities.includes("gale") ? "发动【劲风】隔空吹关房门或扰乱对手重心" : "尚未觉醒「劲风」"}
              >
                <Wind size={14} />
                <span>{session.echoUsed.includes("gale") ? "劲风（本局已用）" : abilities.includes("gale") ? "发动【劲风】" : "劲风（未觉醒）"}</span>
              </button>

              {session.companionId && (
                <button
                  type="button"
                  className={styles.zodiacAssistBtn}
                  disabled={busy || session.companionAssisted}
                  onClick={onAssist}
                >
                  <Users size={14} />
                  <span>
                    {session.companionAssisted
                      ? `${session.companionName}已协助`
                      : `请 ${session.companionName} 协助${companionTraitMeta ? `（${companionTraitMeta.shortLabel}）` : ""}`}
                  </span>
                </button>
              )}
            </div>
          )}

          {/* Narrative log */}
          {(!isWeaponDuel || session.weaponDuelView?.revision === 0) && (
            <ul className={styles.zodiacLog} aria-label="局势记录">
              {session.log.slice(-5).map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
          )}
          {isWeaponDuel && session.status === "won" && session.weaponDuelView && (
            <p className={styles.headerMeta}>首通获得 {trial.rewardDao} 枚「道」与物资，奖励已计入旅程。</p>
          )}

          {/* End-of-trial footer */}
          {!isWeaponDuel && session.status !== "active" && (
            <div className={styles.zodiacResult} data-status={session.status}>
              <div>
                <strong>{session.status === "won" ? (trial.tier === "tian" ? "「天级时刻」破局！" : "试炼通关！") : "本局受挫"}</strong>
                <small>
                  {session.status === "won"
                    ? `获得 ${trial.rewardDao} 枚「道」与物资奖励。${recruitedAlly ? `并肩脱险，正式结识「${recruitedAlly.name}（${recruitedAlly.title}）」！` : ""}`
                    : "线索与共同记忆均已保留，随时可以重开本局。"}
                </small>
              </div>
              <div className={styles.zodiacResultBtns}>
                {session.status === "lost" && (
                  <button type="button" className={styles.primaryBtn} disabled={busy} onClick={onRetry}>
                    <Sparkles size={14} />
                    <span>重新挑战</span>
                  </button>
                )}
                <button type="button" className={session.status === "won" ? styles.primaryBtn : undefined} disabled={busy} onClick={onLeave}>
                  {session.status === "won" ? "收下「道」并离开" : "暂且退出"}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
