"use client";

import { useMemo, useState } from "react";
import { Check, Compass, Crosshair, X } from "lucide-react";
import { ROOM_ORDER } from "@/lib/world/maps";
import { areaOf } from "@/lib/world/atlas";
import { QUEST_CATEGORIES, type QuestCategory, type WorldQuest } from "@/lib/world/quests";
import styles from "./world-modals.module.css";

const CATEGORY_BADGE: Record<QuestCategory, string> = {
  main: "主线",
  side: "支线",
  explore: "探索"
};

export function WorldQuestModal({
  quests,
  trackedId,
  visitedIds,
  currentTemplateId,
  onTrack,
  onClose
}: {
  quests: WorldQuest[];
  trackedId: string | null;
  visitedIds: string[];
  currentTemplateId: string | null;
  onTrack: (questId: string | null) => void;
  onClose: () => void;
}) {
  const [category, setCategory] = useState<"all" | QuestCategory>("all");
  const filtered = useMemo(
    () => category === "all" ? quests : quests.filter(q => q.category === category),
    [category, quests]
  );
  const [selectedId, setSelectedId] = useState<string>(() => trackedId ?? quests[0]?.id ?? "");
  const active = filtered.find(q => q.id === selectedId) ?? filtered[0] ?? null;

  return (
    <div className={styles.backdrop} role="dialog" aria-modal="true" aria-label="任务日志" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={styles.modal}>
        <header className={styles.header}>
          <div className={styles.headerTitle}>
            <Compass size={18} />
            <h2>任务日志</h2>
            <span className={styles.headerMeta}>
              进行中 {quests.filter(q => q.status === "active").length} · 已完成 {quests.filter(q => q.status === "completed").length}
            </span>
          </div>
          <div className={styles.tabs} role="tablist" aria-label="任务分类">
            {QUEST_CATEGORIES.map(tab => {
              const count = tab.id === "all" ? quests.length : quests.filter(q => q.category === tab.id).length;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={category === tab.id}
                  className={styles.tab}
                  data-active={category === tab.id}
                  onClick={() => setCategory(tab.id)}
                >
                  {tab.label}
                  <small>{count}</small>
                </button>
              );
            })}
          </div>
          <button type="button" className={styles.closeBtn} aria-label="关闭任务日志" onClick={onClose}><X size={16} /></button>
        </header>

        <div className={styles.questBody}>
          <div className={styles.questList}>
            {filtered.map(q => {
              const isTracked = q.id === trackedId && q.status === "active";
              return (
                <button
                  key={q.id}
                  type="button"
                  className={styles.questCard}
                  data-category={q.category}
                  data-selected={active?.id === q.id}
                  data-done={q.status === "completed"}
                  onClick={() => setSelectedId(q.id)}
                >
                  <div className={styles.questCardTop}>
                    <span className={styles.catBadge} data-category={q.category}>{CATEGORY_BADGE[q.category]}</span>
                    {isTracked && <span className={styles.trackTag}>追踪中</span>}
                    {q.status === "completed" && <span className={styles.doneTag}><Check size={11} />已完成</span>}
                    <small className={styles.questCount}>{q.progress}/{q.total}</small>
                  </div>
                  <strong>{q.title}</strong>
                  <small className={styles.questRegion}>{q.region}</small>
                </button>
              );
            })}
          </div>

          <section className={styles.questDetail}>
            {active ? (
              <>
                <div className={styles.questDetailHead}>
                  <div>
                    <div className={styles.questCardTop}>
                      <span className={styles.catBadge} data-category={active.category}>{CATEGORY_BADGE[active.category]}</span>
                      <span className={styles.questRegion}>{active.region}</span>
                    </div>
                    <h3>{active.title}</h3>
                  </div>
                  {active.status === "active" && (
                    <button
                      type="button"
                      className={active.id === trackedId ? styles.trackedBtn : styles.primaryBtn}
                      onClick={() => onTrack(active.id === trackedId ? null : active.id)}
                    >
                      <Crosshair size={14} />
                      <span>{active.id === trackedId ? "取消追踪" : "追踪此任务"}</span>
                    </button>
                  )}
                </div>

                <p className={styles.detailDesc}>{active.summary}</p>

                {active.category === "main" && (
                  <section className={styles.routeStrip} aria-label="终焉之地的路">
                    <ol>
                      {ROOM_ORDER.map((id, idx) => {
                        const visited = visitedIds.includes(id);
                        const current = currentTemplateId === id;
                        return (
                          <li key={id} data-visited={visited} data-current={current} data-guide={current ? "world-place-current" : undefined}>
                            <span>{idx + 1}</span>
                            <strong>{areaOf(id)?.name ?? id}</strong>
                            <small>{visited ? "已抵达" : "未抵达"}</small>
                          </li>
                        );
                      })}
                    </ol>
                  </section>
                )}

                <div className={styles.stepList}>
                  {active.steps.map(step => {
                    const isCurrent = active.currentStep?.id === step.id;
                    return (
                      <div key={step.id} className={styles.stepItem} data-done={step.done} data-current={isCurrent}>
                        <span className={styles.stepMark}>{step.done ? <Check size={12} /> : isCurrent ? "◆" : "○"}</span>
                        <div>
                          <strong>{step.title}</strong>
                          <p>{step.hint}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {active.rewardHint && (
                  <div className={styles.detailMetaBox}>
                    <strong>探索收获</strong>
                    <span>{active.rewardHint}</span>
                  </div>
                )}
              </>
            ) : (
              <div className={styles.emptyState}>
                <p>当前分类下还没有任务，继续探索世界以触发更多故事。</p>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
