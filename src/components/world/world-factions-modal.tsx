"use client";

import { useState } from "react";
import { BookOpen, Check, Compass, Flag, MessageCircle, Sparkles, Swords, X } from "lucide-react";
import {
  claimFactionBounty,
  FACTION_BOUNTIES,
  FACTION_MEMBERS,
  FACTION_ORDER,
  factionRank,
  FACTIONS,
  interactWithFactionMember,
  pledgeFaction,
  type FactionId,
  type FactionState
} from "@/lib/world/factions";
import {
  completeFactionQuestAct,
  questActsOf,
  type FactionQuestAct
} from "@/lib/world/faction-quests";
import type { HomesteadState } from "@/lib/world/homestead";
import type { WorldState } from "@/lib/world/types";
import styles from "./world-modals.module.css";

export function WorldFactionsModal({
  world,
  homestead,
  factions,
  initialFaction,
  initialMemberId,
  trackedActId,
  onTrackAct,
  onUpdate,
  onStartSpar,
  onClose
}: {
  world: WorldState;
  homestead: HomesteadState;
  factions: FactionState;
  initialFaction?: FactionId | null;
  initialMemberId?: string | null;
  trackedActId: string | null;
  onTrackAct: (actId: string | null) => void;
  onUpdate: (nextFactions: FactionState, nextHomestead: HomesteadState, notice?: string) => void;
  onStartSpar: (enemyId: string, isStory?: boolean) => void;
  onClose: () => void;
}) {
  const [selected, setSelected] = useState<FactionId>(initialFaction ?? factions.activeFaction ?? "tiantangkou");
  const [subTab, setSubTab] = useState<"story" | "members" | "bounties">(initialMemberId ? "members" : "story");
  const [activeMemberId, setActiveMemberId] = useState<string | null>(initialMemberId ?? null);
  const [chatReply, setChatReply] = useState<string | null>(null);

  // Interactive canon story-act scene playback state
  const [playingAct, setPlayingAct] = useState<FactionQuestAct | null>(null);
  const [actChoiceReply, setActChoiceReply] = useState<string | null>(null);

  const def = FACTIONS[selected];
  const pts = factions.standing[selected] ?? 0;
  const rank = factionRank(pts);
  const rankName = def.ranks[rank - 1];
  const isPledged = factions.activeFaction === selected;
  const bounties = FACTION_BOUNTIES.filter(b => b.factionId === selected);
  const reunited = new Set(factions.reunitedCatMembers ?? []);
  const members = FACTION_MEMBERS.filter(
    m => m.factionId === selected && (!m.reunionRequired || reunited.has(m.id) || m.id === "mem:qiao_jiajin")
  );
  const activeMember = members.find(m => m.id === activeMemberId) ?? members[0];
  const visitedMembers = factions.visitedMembers ?? [];
  const acts = questActsOf(selected);
  const completedActs = factions.completedQuestActs ?? [];

  return (
    <div className={styles.backdrop} role="dialog" aria-modal="true" aria-label="终焉组织势力">
      <div className={`${styles.modal} ${styles.combatModal}`}>
        <header className={styles.header}>
          <div className={styles.headerTitle}>
            <Flag size={18} />
            <h2>终焉组织 · 极道 / 天堂口 / 猫队</h2>
            <span className={styles.headerMeta}>
              当前结盟：{factions.activeFaction ? `${FACTIONS[factions.activeFaction].badge} ${FACTIONS[factions.activeFaction].name}` : "自由行者"}
            </span>
          </div>
          <div className={styles.tabs} role="tablist">
            {FACTION_ORDER.map(fid => {
              const f = FACTIONS[fid];
              return (
                <button
                  key={fid}
                  type="button"
                  data-active={selected === fid}
                  onClick={() => {
                    setSelected(fid);
                    setActiveMemberId(null);
                    setChatReply(null);
                    setPlayingAct(null);
                    setActChoiceReply(null);
                  }}
                >
                  {f.badge} {f.name}
                </button>
              );
            })}
          </div>
          <button type="button" className={styles.closeBtn} aria-label="关闭组织界面" onClick={onClose}>
            <X size={16} />
          </button>
        </header>

        <div className={styles.combatSelectBody}>
          {/* Faction Header Card */}
          <div className={styles.combatEnemyBanner} style={{ borderColor: def.color }}>
            <div className={styles.combatEnemyInfo}>
              <span className={styles.combatBigIcon}>{def.badge}</span>
              <div>
                <strong style={{ color: def.color }}>{def.name} · {def.liaison}</strong>
                <small>{def.motto}</small>
                <small>
                  据点入口：{def.areaId === "oldcity" ? "旧城环 · 天堂口废弃学校" : def.areaId === "rustyard" ? "外域一 · 极道暗线接头室" : "外域二 · 猫队废弃监狱"} ({def.x}, {def.y})
                  {selected === "cat_guild" ? ` · 已重聚前四号 ${reunited.size}/4` : ""}
                </small>
              </div>
            </div>
            <div className={styles.combatPlayerBar}>
              <div>
                <strong>声望 Lv.{rank}（{rankName}）</strong>
                <span>声望值：{pts} / {rank === 1 ? 50 : rank === 2 ? 120 : 200}</span>
              </div>
              <button
                type="button"
                className={styles.miniActionBtn}
                disabled={isPledged}
                onClick={() => onUpdate(pledgeFaction(factions, selected), homestead, `已与「${def.name}」结盟！激活被动【${def.perkTitle}】。`)}
              >
                {isPledged ? "已结盟 · 被动生效中" : `与「${def.name}」结盟`}
              </button>
            </div>
            <p className={styles.combatReward}>
              <Sparkles size={12} style={{ verticalAlign: "middle" }} /> <strong>结盟被动 · {def.perkTitle}</strong>：{def.perkDesc}
            </p>
          </div>

          {/* Sub-Tab Switcher: Canon Story Questline / Member Visits / Bounties */}
          <div className={styles.miniControls}>
            <button type="button" className={styles.drinkBtn} data-active={subTab === "story"} onClick={() => setSubTab("story")}>
              <BookOpen size={12} /> 原著传说任务 ({acts.filter(a => completedActs.includes(a.id)).length}/{acts.length})
            </button>
            <button type="button" className={styles.drinkBtn} data-active={subTab === "members"} onClick={() => setSubTab("members")}>
              <MessageCircle size={12} /> 成员拜访 ({members.length})
            </button>
            <button type="button" className={styles.drinkBtn} data-active={subTab === "bounties"} onClick={() => setSubTab("bounties")}>
              日常委托 ({bounties.filter(b => !factions.claimedBounties.includes(b.id) && b.check(world, homestead, factions.battlesWon)).length} 可领)
            </button>
          </div>

          {/* TAB 1: Canon Multi-Act Organization Questline */}
          {subTab === "story" && (
            playingAct ? (
              <div className={styles.combatEnemyCard} data-active="true">
                <strong>{playingAct.title} · {playingAct.speaker}（{playingAct.speakerRole}）</strong>
                {playingAct.lines.map((ln, idx) => (
                  <p key={idx} className={styles.zodiacQuote} style={{ margin: "4px 0" }}>{ln}</p>
                ))}
                {actChoiceReply ? (
                  <>
                    <p className={styles.miniHint} style={{ color: "#ffe394" }}>{actChoiceReply}</p>
                    <div className={styles.miniControls}>
                      <button
                        type="button"
                        className={styles.miniActionBtn}
                        onClick={() => {
                          const res = completeFactionQuestAct(factions, homestead, playingAct.id, world);
                          if (res.act) {
                            const extra = res.act.reuniteMembers?.length ? "（重聚成员已正式入驻废弃监狱！）" : "";
                            onUpdate(res.factions, res.homestead, `完成「${def.name}」传说任务【${res.act.title}】！声望 +${res.act.standingReward}，代币 +${res.act.tokenReward}${extra}`);
                          }
                          setPlayingAct(null);
                          setActChoiceReply(null);
                        }}
                      >
                        {completedActs.includes(playingAct.id) ? "结束重温" : "完成本幕并领取奖励"}
                      </button>
                    </div>
                  </>
                ) : (
                  <div className={styles.combatActionRow}>
                    {playingAct.choices.map(ch => (
                      <button key={ch.label} type="button" className={styles.miniActionBtn} onClick={() => setActChoiceReply(ch.reply)}>
                        「{ch.label}」
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className={styles.combatEnemyGrid}>
                {acts.map(act => {
                  const done = completedActs.includes(act.id);
                  const prevDone = acts.filter(p => p.actNumber < act.actNumber).every(p => completedActs.includes(p.id));
                  const ready = !done && prevDone && act.checkReady(world, factions);
                  const isTracked = trackedActId === act.id;
                  return (
                    <div key={act.id} className={styles.combatEnemyCard} data-active={ready || isTracked}>
                      <strong>{act.title} {done ? "✓" : ""}</strong>
                      <p className={styles.combatReward}>{act.objective}</p>
                      <small style={{ color: done ? "#9fd8be" : ready ? "#ffe394" : "#b8ae9c" }}>
                        {done ? "已完成（可点击重温剧情）" : ready ? "条件已达成！点击展开原著剧情！" : act.requirementHint}
                      </small>
                      <div className={styles.farmBtns}>
                        {ready || done ? (
                          <button
                            type="button"
                            className={ready ? styles.miniActionBtn : undefined}
                            onClick={() => {
                              setPlayingAct(act);
                              setActChoiceReply(null);
                            }}
                          >
                            {done ? "重温剧情" : "推进剧情 · 领奖"}
                          </button>
                        ) : prevDone ? (
                          <>
                            <button
                              type="button"
                              onClick={() => onTrackAct(isTracked ? null : act.id)}
                            >
                              <Compass size={12} /> {isTracked ? "取消路标" : "追踪路标"}
                            </button>
                            {act.battleEnemyId && (
                              <button
                                type="button"
                                className={styles.miniActionBtn}
                                onClick={() => onStartSpar(act.battleEnemyId!, true)}
                              >
                                <Swords size={12} /> 剧情迎战（试用编队）
                              </button>
                            )}
                          </>
                        ) : (
                          <button type="button" disabled>需先完成上一幕</button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          )}

          {/* TAB 2: Canon Member Visits */}
          {subTab === "members" && activeMember && (
            <div className={styles.miniWrap}>
              <div className={styles.seedBar}>
                {members.map(m => (
                  <button
                    key={m.id}
                    type="button"
                    className={styles.drinkBtn}
                    data-active={activeMember.id === m.id}
                    onClick={() => {
                      setActiveMemberId(m.id);
                      setChatReply(null);
                    }}
                  >
                    {m.name} · {m.echo}{visitedMembers.includes(m.id) ? " ✓" : ""}
                  </button>
                ))}
              </div>

              <div className={styles.combatEnemyCard} data-active="true">
                <div className={styles.combatEnemyHead}>
                  <div>
                    <strong>{activeMember.name}（{activeMember.role} · {activeMember.echo}）</strong>
                    <small style={{ display: "block", color: "#b8ae9c" }}>{activeMember.bio}</small>
                  </div>
                </div>
                <p className={styles.zodiacQuote}>{chatReply ?? activeMember.greeting}</p>
                <div className={styles.combatActionRow}>
                  {activeMember.choices.map(ch => (
                    <button key={ch.label} type="button" onClick={() => setChatReply(ch.reply)}>
                      「{ch.label}」
                    </button>
                  ))}
                  <button
                    type="button"
                    className={styles.miniActionBtn}
                    onClick={() => {
                      const res = interactWithFactionMember(factions, homestead, activeMember.id);
                      setChatReply(res.reply);
                      if (res.sparEnemyId) {
                        onStartSpar(res.sparEnemyId, false);
                      } else {
                        onUpdate(res.factions, res.homestead, res.reply);
                      }
                    }}
                  >
                    {activeMember.actionLabel}
                    {activeMember.interaction.kind !== "spar" && visitedMembers.includes(activeMember.id) ? "（已领）" : ""}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: Daily Bounties */}
          {subTab === "bounties" && (
            <div className={styles.combatEnemyGrid}>
              {bounties.map(b => {
                const claimed = factions.claimedBounties.includes(b.id);
                const ready = !claimed && b.check(world, homestead, factions.battlesWon);
                return (
                  <div key={b.id} className={styles.combatEnemyCard} data-active={ready}>
                    <strong>{b.title}</strong>
                    <p className={styles.combatReward}>{b.desc}</p>
                    <small style={{ color: "#f0cf82" }}>
                      奖励：声望 +{b.standingReward} · 代币 +{b.tokenReward}
                      {b.drinkReward ? " · 咖啡馆特饮 ×1" : ""}
                      {b.seedReward ? " · 稀有种子 ×2" : ""}
                    </small>
                    <button
                      type="button"
                      className={ready ? styles.miniActionBtn : undefined}
                      disabled={!ready}
                      onClick={() => {
                        const res = claimFactionBounty(factions, homestead, b.id, world);
                        if (res.claimed) {
                          onUpdate(res.factions, res.homestead, `完成「${def.name}」委托【${b.title}】！声望 +${b.standingReward}，代币 +${b.tokenReward}！`);
                        }
                      }}
                    >
                      {claimed ? <><Check size={12} /> 已领取</> : ready ? "领取委托奖励" : "尚未达成条件"}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
