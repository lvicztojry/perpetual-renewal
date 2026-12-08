"use client";

import { useState } from "react";
import { Heart, Sprout, X } from "lucide-react";
import {
  adoptPet,
  collectPetGift,
  CROPS,
  feedPet,
  harvestPlot,
  PETS,
  plantCrop,
  PRODUCE_LABELS,
  waterPlot,
  type CropId,
  type HomesteadState,
  type PetId,
  type ProduceId
} from "@/lib/world/homestead";
import styles from "./world-modals.module.css";

export function WorldHomesteadModal({
  homestead,
  hasVerdant,
  onChange,
  onClose
}: {
  homestead: HomesteadState;
  hasVerdant: boolean;
  onChange: (next: HomesteadState, notice?: string) => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<"farm" | "ranch">("farm");
  const [selectedSeed, setSelectedSeed] = useState<CropId>("starwheat");

  return (
    <div className={styles.backdrop} role="dialog" aria-modal="true" aria-label="家园种植与萌宠养殖">
      <div className={`${styles.modal} ${styles.combatModal}`}>
        <header className={styles.header}>
          <div className={styles.headerTitle}>
            <Sprout size={18} />
            <h2>家园农牧 · 种植与萌宠</h2>
            <span className={styles.headerMeta}>电玩代币 {homestead.arcadeTokens} 🪙{homestead.catBlessing ? " · 🐱护盾祝福生效中" : ""}</span>
          </div>
          <div className={styles.tabs} role="tablist">
            <button type="button" data-active={tab === "farm"} onClick={() => setTab("farm")}>田园种植 (6 块地)</button>
            <button type="button" data-active={tab === "ranch"} onClick={() => setTab("ranch")}>萌宠牧栏 (4 种小动物)</button>
          </div>
          <button type="button" className={styles.closeBtn} aria-label="关闭家园农牧" onClick={onClose}>
            <X size={16} />
          </button>
        </header>

        <div className={styles.combatSelectBody}>
          {/* Produce inventory strip */}
          <div className={styles.produceStrip}>
            {(Object.keys(PRODUCE_LABELS) as ProduceId[]).map(pid => (
              <span key={pid} className={styles.produceChip}>
                {PRODUCE_LABELS[pid].icon} {PRODUCE_LABELS[pid].name} ×{homestead.produce[pid] ?? 0}
              </span>
            ))}
          </div>

          {tab === "farm" ? (
            <>
              <div className={styles.seedBar}>
                <small>选择要播种的种子：</small>
                {(Object.keys(CROPS) as CropId[]).map(cid => (
                  <button
                    key={cid}
                    type="button"
                    className={styles.drinkBtn}
                    data-active={selectedSeed === cid}
                    onClick={() => setSelectedSeed(cid)}
                  >
                    {CROPS[cid].icon} {CROPS[cid].name}（剩 {homestead.seeds[cid] ?? 0}）
                  </button>
                ))}
              </div>
              <div className={styles.farmGrid}>
                {homestead.plots.map(plot => {
                  const meta = plot.cropId ? CROPS[plot.cropId] : null;
                  const stageIcon = meta && plot.stage > 0 ? meta.stages[plot.stage - 1] : "🟫";
                  const ripe = plot.stage >= 3;
                  return (
                    <div key={plot.id} className={styles.farmPlot} data-ripe={ripe}>
                      <div className={styles.farmGlyph}>{stageIcon}</div>
                      <strong>{meta ? `${meta.name}${ripe ? " · 已成熟！" : ` (${plot.stage}/3)`}` : "空闲耕地"}</strong>
                      <div className={styles.farmBtns}>
                        {!plot.cropId ? (
                          <button
                            type="button"
                            className={styles.miniActionBtn}
                            disabled={(homestead.seeds[selectedSeed] ?? 0) <= 0}
                            onClick={() => onChange(plantCrop(homestead, plot.id, selectedSeed), `播下了「${CROPS[selectedSeed].name}」种子！`)}
                          >
                            播种
                          </button>
                        ) : ripe ? (
                          <button
                            type="button"
                            className={styles.miniActionBtn}
                            onClick={() => onChange(harvestPlot(homestead, plot.id), `收获「${meta?.name} ×2」与 1 枚返还种子！`)}
                          >
                            收获 ×2
                          </button>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => onChange(waterPlot(homestead, plot.id, false), `给「${meta?.name}」浇了水，长高了一截！`)}
                            >
                              浇水
                            </button>
                            {hasVerdant && (
                              <button
                                type="button"
                                className={styles.miniActionBtn}
                                onClick={() => onChange(waterPlot(homestead, plot.id, true), `【茂木】催生生效！「${meta?.name}」瞬间成熟！`)}
                              >
                                【茂木】催熟
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <div className={styles.combatEnemyGrid}>
              {(Object.keys(PETS) as PetId[]).map(pid => {
                const meta = PETS[pid];
                const st = homestead.pets[pid];
                return (
                  <div key={pid} className={styles.combatEnemyCard}>
                    <div className={styles.combatEnemyHead}>
                      <span className={styles.combatIcon}>{meta.icon}</span>
                      <div>
                        <strong>{meta.name}</strong>
                        <small>{st.adopted ? `亲密度 ${"♥".repeat(st.happiness)}${"♡".repeat(5 - st.happiness)}` : `领养需 ${meta.adoptCost} 电玩代币`}</small>
                      </div>
                    </div>
                    <p className={styles.combatReward}>{meta.desc}（{meta.productLabel}）</p>
                    <div className={styles.farmBtns}>
                      {!st.adopted ? (
                        <button
                          type="button"
                          className={styles.miniActionBtn}
                          disabled={homestead.arcadeTokens < meta.adoptCost}
                          onClick={() => onChange(adoptPet(homestead, pid), `欢迎「${meta.name}」加入家园牧栏！`)}
                        >
                          领养 ({meta.adoptCost} 🪙)
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            disabled={homestead.produce.starwheat <= 0}
                            onClick={() => onChange(feedPet(homestead, pid), `给「${meta.name}」喂了星露麦，它开心地蹭了蹭你！`)}
                          >
                            喂星露麦 (剩{homestead.produce.starwheat})
                          </button>
                          <button
                            type="button"
                            className={styles.miniActionBtn}
                            disabled={!st.ready}
                            onClick={() => {
                              const res = collectPetGift(homestead, pid);
                              onChange(res.state, res.message);
                            }}
                          >
                            <Heart size={12} /> {st.ready ? "抚摸并收获" : "已收获(喂食重置)"}
                          </button>
                        </>
                      )}
                    </div>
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
