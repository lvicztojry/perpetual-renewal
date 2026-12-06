"use client";

import { Ear, Hand, Shield, Sparkles, Users, X } from "lucide-react";
import { allyRecruitedByTrial } from "@/lib/world/allies";
import { COMPANION_TRAITS } from "@/lib/world/traits";
import {
  optionsForSession,
  TIER_LABELS,
  trialById,
  type ZodiacGameSession
} from "@/lib/world/zodiac-games";
import type { WorldAbilityId } from "@/lib/world/types";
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
  session: ZodiacGameSession;
  abilities: WorldAbilityId[];
  busy: boolean;
  onChoice: (choiceId: string) => void;
  onEcho: (ability: WorldAbilityId) => void;
  onAssist: () => void;
  onRetry: () => void;
  onLeave: () => void;
}) {
  const trial = trialById(session.gameId);
  if (!trial) return null;
  const options = optionsForSession(session);
  const canKeenEar = abilities.includes("keen_ear") && !session.echoUsed.includes("keen_ear");
  const canSnatch = abilities.includes("snatch") && !session.echoUsed.includes("snatch");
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
              {session.status === "active" ? ` · 剩余机会 ${session.turnsLeft}` : ""}
            </span>
          </div>
          <button type="button" className={styles.closeBtn} aria-label="离开生肖场地" onClick={onLeave}>
            <X size={16} />
          </button>
        </header>

        <div className={styles.zodiacBody}>
          <p className={styles.zodiacRule}>{trial.ruleSummary}</p>

          {/* Interactive choice cards */}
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

          {/* Echo Skills & Companion Co-op Assist bar */}
          {session.status === "active" && (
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
          <ul className={styles.zodiacLog} aria-label="局势记录">
            {session.log.slice(-5).map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ul>

          {/* End-of-trial footer */}
          {session.status !== "active" && (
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
