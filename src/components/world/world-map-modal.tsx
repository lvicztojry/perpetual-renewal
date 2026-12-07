"use client";

import { useEffect, useRef, useState } from "react";
import { Map as MapIcon, Waypoints, X } from "lucide-react";
import { tileAt, type TileKind } from "@/lib/world/maps";
import { areaOf } from "@/lib/world/atlas";
import { ANCHORS, type WorldAnchor } from "@/lib/world/anchors";
import {
  EXPLORATION_MILESTONES,
  regionExplorationProgress,
  type ExplorationState,
  type MilestoneTier
} from "@/lib/world/exploration";
import { isTrialVisible, trialsOf } from "@/lib/world/zodiac-games";
import type { WorldState } from "@/lib/world/types";
import { fogExplorePercent, isTileRevealed } from "./world-fog";
import styles from "./world-modals.module.css";

const MAP_COLORS: Record<TileKind, string> = {
  void: "#0a0d0b",
  wall: "#362d22",
  wreck: "#46392a",
  facade: "#755d47",
  floor: "#63523d",
  cobble: "#8a8272",
  platform: "#9c9382",
  grass: "#4e693b",
  water: "#2f6d80",
  gap: "#111514",
  ash: "#555148",
  rail: "#6b5d4c"
};

const CRIMSON_MAP_COLORS: Record<TileKind, string> = {
  void: "#0d0405",
  wall: "#3b1718",
  wreck: "#4f1e1f",
  facade: "#7a302d",
  floor: "#662b26",
  cobble: "#8c4a42",
  platform: "#a85c4e",
  grass: "#592c28",
  water: "#3d1a24",
  gap: "#140607",
  ash: "#5c2524",
  rail: "#73342c"
};

const RAIN_MAP_COLORS: Record<TileKind, string> = {
  void: "#080d14",
  wall: "#253140",
  wreck: "#334254",
  facade: "#56687d",
  floor: "#4e5e70",
  cobble: "#728496",
  platform: "#8b7a62",
  grass: "#3d695c",
  water: "#1f5470",
  gap: "#0c121a",
  ash: "#3b4754",
  rail: "#56616e"
};

const REGION_LABELS: Record<string, readonly { name: string; x: number; y: number; climax?: boolean }[]> = {
  oldcity: [
    { name: "断轨月台", x: 28, y: 6 },
    { name: "旧车站", x: 47, y: 10 },
    { name: "起始小屋", x: 14, y: 14 },
    { name: "中央巨钟", x: 36, y: 18 },
    { name: "西阶 · 旧城广场", x: 6, y: 21 },
    { name: "候车亭", x: 62, y: 20 },
    { name: "东北铁门 · 外域一", x: 64, y: 12 },
    { name: "东门 · 后山草坡", x: 67, y: 18 },
    { name: "南岸水渠", x: 36, y: 36 }
  ],
  rustyard: [
    { name: "西门 · 返旧城环", x: 8, y: 24 },
    { name: "废弃北仓 · 人鼠", x: 18, y: 8 },
    { name: "封锁地库 · 人兔", x: 20, y: 44 },
    { name: "血锈集会坪 · 地羊", x: 54, y: 23 },
    { name: "极东高台 · 天级时刻", x: 75, y: 22, climax: true },
    { name: "废弃机车坟场", x: 46, y: 62 },
    { name: "赤红熔炉高塔", x: 103, y: 38 },
    { name: "东崖观景栈道", x: 118, y: 26 }
  ],
  rainport: [
    { name: "黄门雨棚码头", x: 9, y: 24 },
    { name: "沉水菜市 · 人蛇水闸", x: 26, y: 8 },
    { name: "骑楼雨巷 · 人猪赌坊", x: 26, y: 46 },
    { name: "中央退水闸桥", x: 48, y: 24 },
    { name: "东岸高架 · 地马雷道", x: 72, y: 23 },
    { name: "沉没旧街 · 钟楼遗迹", x: 67, y: 58 },
    { name: "搁浅巨型货轮", x: 108, y: 15 },
    { name: "深海灯塔岬角", x: 110, y: 60 }
  ],
  mistport: [
    { name: "迷雾西码头 · 顾远", x: 12, y: 50 },
    { name: "潮汐礁石滩 · 人蛇", x: 28, y: 16 },
    { name: "沉船坟场 · 地猪", x: 76, y: 18 },
    { name: "迷雾灯塔岛 · 地蛇", x: 76, y: 46 },
    { name: "暗礁海蚀洞 · 人马", x: 30, y: 82 },
    { name: "风暴干船坞 · 地猪", x: 118, y: 80 },
    { name: "极东高台 · 天马时刻", x: 148, y: 50, climax: true }
  ],
  ashpit: [
    { name: "矿坑西营 · 钱五", x: 15, y: 50 },
    { name: "朔望矿井 · 申猴", x: 28, y: 18 },
    { name: "铁笼斗技场 · 酉鸡", x: 76, y: 18 },
    { name: "炽灰熔渣枢纽", x: 76, y: 50 },
    { name: "玻璃房旧驿 · 戌狗", x: 30, y: 80 },
    { name: "环形矿道 · 巳蛇", x: 118, y: 82 },
    { name: "地下赌厅 · 地羊", x: 148, y: 50 }
  ],
  deadwood: [
    { name: "枯林哨口 · 白九", x: 15, y: 50 },
    { name: "蓬莱迷宫 · 卯兔", x: 28, y: 18 },
    { name: "概率赌棚 · 亥猪", x: 76, y: 18 },
    { name: "独木桥峡谷 · 地虎", x: 76, y: 42 },
    { name: "蝼蚁暗道遗址", x: 30, y: 80 },
    { name: "道城刑官场 · 丑牛", x: 118, y: 82 },
    { name: "道城书台 · 辰龙仓颉棋", x: 150, y: 50, climax: true }
  ]
};

type MapRegionId = "oldcity" | "rustyard" | "rainport" | "mistport" | "ashpit" | "deadwood";

const MAP_REGIONS: readonly { id: MapRegionId; label: string }[] = [
  { id: "oldcity", label: "旧城环" },
  { id: "rustyard", label: "外域一 · 锈铁仓库区" },
  { id: "rainport", label: "外域二 · 沉雨黄门镇" },
  { id: "mistport", label: "外域三 · 迷雾沉船港" },
  { id: "ashpit", label: "外域四 · 炽灰矿坑" },
  { id: "deadwood", label: "外域五 · 枯林猎场" }
];

function resolveRegionId(templateId: string): MapRegionId {
  return MAP_REGIONS.some(r => r.id === templateId) ? (templateId as MapRegionId) : "oldcity";
}
const NO_CLEARED_GAMES: string[] = [];

export function WorldMapModal({
  world,
  currentTemplateId,
  rustyardFog,
  rainportFog,
  mistportFog,
  exploration,
  storyWaypoint,
  onClaimMilestone,
  busy,
  leapMode = false,
  onLeap,
  onClose
}: {
  world: WorldState;
  currentTemplateId: string;
  rustyardFog: Set<string>;
  rainportFog: Set<string>;
  mistportFog?: Set<string>;
  exploration?: ExplorationState;
  storyWaypoint?: { areaId: string; x: number; y: number; label: string } | null;
  onClaimMilestone?: (areaId: MapRegionId, tier: MilestoneTier) => void;
  busy: boolean;
  leapMode?: boolean;
  onLeap: (anchorId: string, anchorName: string) => void;
  onClose: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [manualRegion, setManualRegion] = useState<{ forTemplate: string; region: MapRegionId } | null>(null);
  const regionId: MapRegionId =
    manualRegion && manualRegion.forTemplate === currentTemplateId
      ? manualRegion.region
      : resolveRegionId(currentTemplateId);
  const setRegionId = (next: MapRegionId) => setManualRegion({ forTemplate: currentTemplateId, region: next });
  const inViewedRegion = currentTemplateId === regionId;
  const [selectedAnchor, setSelectedAnchor] = useState<WorldAnchor | null>(() => {
    const lit = ANCHORS.filter(a => world.anchors.includes(a.id));
    return lit.find(a => a.templateId !== currentTemplateId || Math.abs(a.x - world.x) + Math.abs(a.y - world.y) > 1) ?? lit[0] ?? null;
  });

  const region = areaOf(regionId)!;
  const cols = region.grid[0].length;
  const rows = region.grid.length;
  const isCrimson = regionId === "rustyard" || regionId === "deadwood";
  const isRain = regionId === "rainport" || regionId === "mistport";
  const activeFog = isCrimson ? rustyardFog : regionId === "rainport" ? rainportFog : regionId === "mistport" ? (mistportFog ?? null) : null;
  const leapAwake = world.abilities.includes("leap");
  const explorePct = activeFog ? fogExplorePercent(activeFog, cols, rows) : 100;
  const regionAnchors = ANCHORS.filter(a => a.templateId === regionId);
  const clearedList = world.clearedGames ?? NO_CLEARED_GAMES;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const cell = 10;
    const palette = isCrimson ? CRIMSON_MAP_COLORS : isRain ? RAIN_MAP_COLORS : MAP_COLORS;

    ctx.fillStyle = isCrimson ? "#0e0405" : isRain ? "#080d14" : "#0a0d0b";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    for (let y = 0; y < rows; y += 1) {
      for (let x = 0; x < cols; x += 1) {
        const kind = tileAt(region, x, y);
        if (kind === "void") continue;
        if (activeFog && !isTileRevealed(activeFog, x, y)) {
          // Fog-of-war shroud (crimson in Rustyard, stormy slate in Rainport)
          const checker = (x + y) % 3 === 0;
          ctx.fillStyle = isRain
            ? (checker ? "#0c141e" : "#091018")
            : (checker ? "#160708" : "#110506");
          ctx.fillRect(x * cell, y * cell, cell, cell);
          continue;
        }
        ctx.fillStyle = palette[kind];
        ctx.fillRect(x * cell, y * cell, cell, cell);
      }
    }

    // Subtle grid texture
    ctx.fillStyle = "rgba(0, 0, 0, 0.09)";
    for (let x = 0; x < cols; x += 4) ctx.fillRect(x * cell, 0, 1, rows * cell);
    for (let y = 0; y < rows; y += 4) ctx.fillRect(0, y * cell, cols * cell, 1);

    // Doors (only shown if revealed in fogged regions)
    for (const door of region.doors) {
      if (activeFog && !isTileRevealed(activeFog, door.x, door.y)) continue;
      ctx.fillStyle = door.art === "arch" || door.art === "stairs" ? "#9fd8be" : "#ffe2a0";
      ctx.fillRect(door.x * cell - 1, door.y * cell - 1, cell + 2, cell + 2);
    }

    // Zodiac host markers across all outer regions
    for (const trial of trialsOf(regionId)) {
      if (!isTrialVisible(trial, clearedList)) continue;
      if (activeFog && !isTileRevealed(activeFog, trial.x, trial.y)) continue;
      const tx = (trial.x + 0.5) * cell;
      const ty = (trial.y + 0.5) * cell;
      const cleared = clearedList.includes(trial.id);
      ctx.fillStyle = cleared ? "#9fd8be" : trial.tier === "tian" ? "#ffe49e" : trial.tier === "di" ? "#ff6b6b" : "#f0c877";
      ctx.beginPath();
      ctx.moveTo(tx, ty - 7);
      ctx.lineTo(tx + 7, ty);
      ctx.lineTo(tx, ty + 7);
      ctx.lineTo(tx - 7, ty);
      ctx.closePath();
      ctx.fill();
    }

    // Genshin-style golden ◆ story tracking marker on the big map
    if (storyWaypoint && storyWaypoint.areaId === regionId) {
      const gx = (storyWaypoint.x + 0.5) * cell;
      const gy = (storyWaypoint.y + 0.5) * cell;
      ctx.fillStyle = "rgba(255, 224, 120, 0.34)";
      ctx.beginPath();
      ctx.arc(gx, gy, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffe58a";
      ctx.beginPath();
      ctx.moveTo(gx, gy - 9);
      ctx.lineTo(gx + 9, gy);
      ctx.lineTo(gx, gy + 9);
      ctx.lineTo(gx - 9, gy);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#1b1409";
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Player marker if currently in the viewed region
    if (inViewedRegion) {
      const px = (world.x + 0.5) * cell;
      const py = (world.y + 0.5) * cell;
      ctx.fillStyle = "rgba(255, 244, 200, 0.34)";
      ctx.beginPath();
      ctx.arc(px, py, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff9e6";
      ctx.beginPath();
      ctx.arc(px, py, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }, [activeFog, clearedList, cols, inViewedRegion, isCrimson, isRain, region, regionId, rows, storyWaypoint, world.x, world.y]);

  const litAnchors = ANCHORS.filter(a => world.anchors.includes(a.id));

  const isNearAnchor = (anchor: WorldAnchor) =>
    currentTemplateId === anchor.templateId &&
    Math.abs(anchor.x - world.x) + Math.abs(anchor.y - world.y) <= 1;

  const litSelected = selectedAnchor ? world.anchors.includes(selectedAnchor.id) : false;
  const nearSelected = selectedAnchor ? isNearAnchor(selectedAnchor) : false;

  const handleAnchorClick = (anchor: WorldAnchor) => {
    const lit = world.anchors.includes(anchor.id);
    const near = isNearAnchor(anchor);
    if (lit && leapAwake && !busy && !near && (leapMode || selectedAnchor?.id === anchor.id)) {
      onLeap(anchor.id, anchor.name);
      onClose();
      return;
    }
    setSelectedAnchor(anchor);
  };

  const labels = (REGION_LABELS[regionId] ?? []).filter(lbl => {
    if (!activeFog) return true;
    if (lbl.climax) {
      const tian = trialsOf("rustyard").find(t => t.id === "rustyard:tian_goat");
      if (tian && !isTrialVisible(tian, clearedList)) return false;
    }
    return isTileRevealed(activeFog, lbl.x, lbl.y);
  });

  return (
    <div className={styles.backdrop} role="dialog" aria-modal="true" aria-label="世界地图" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`${styles.modal} ${styles.mapModal}`}>
        <header className={styles.header}>
          <div className={styles.headerTitle}>
            <MapIcon size={18} />
            <h2>{leapMode ? "跃迁 · 选择已点亮锚点" : `${region.name} · 世界地图`}</h2>
            <span className={styles.headerMeta}>
              {activeFog ? `迷雾探索度 ${explorePct}% · ` : ""}
              已点亮锚点 {world.anchors.length}/{ANCHORS.length}
              {leapMode ? " · 点击金色锚点立即跃迁" : ""}
            </span>
          </div>
          <div className={styles.tabs} role="tablist" aria-label="区域切换">
            {MAP_REGIONS.map(tab => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={regionId === tab.id}
                className={styles.tab}
                data-active={regionId === tab.id}
                onClick={() => setRegionId(tab.id)}
              >
                {currentTemplateId === tab.id ? `📍 ${tab.label}` : tab.label}
              </button>
            ))}
          </div>
          <button type="button" className={styles.closeBtn} aria-label="关闭大地图" onClick={onClose}><X size={16} /></button>
        </header>

        <div className={styles.mapStage}>
          <div
            className={styles.mapCanvasWrap}
            style={{
              aspectRatio: `${cols} / ${rows}`,
              width: `min(100%, calc((100dvh - 260px) * ${cols} / ${rows}))`
            }}
          >
            <canvas ref={canvasRef} width={cols * 10} height={rows * 10} className={styles.mapCanvas} />

            {/* District & landmark labels (hidden in fog until explored) */}
            {labels.map(lbl => (
              <span
                key={lbl.name}
                className={styles.mapLabel}
                style={{ left: `${(lbl.x / cols) * 100}%`, top: `${(lbl.y / rows) * 100}%` }}
              >
                {lbl.name}
              </span>
            ))}

            {/* Interactive teleport anchor pins for the viewed region */}
            {regionAnchors.map(anchor => {
              const lit = world.anchors.includes(anchor.id);
              if (isCrimson && !lit && !isTileRevealed(rustyardFog, anchor.x, anchor.y)) return null;
              const isSelected = selectedAnchor?.id === anchor.id;
              return (
                <button
                  key={anchor.id}
                  type="button"
                  className={styles.anchorPin}
                  data-lit={lit}
                  data-selected={isSelected}
                  style={{ left: `${((anchor.x + 0.5) / cols) * 100}%`, top: `${((anchor.y + 0.5) / rows) * 100}%` }}
                  title={`${anchor.name}（${lit ? (leapAwake ? "已点亮 · 点击跃迁" : "已点亮") : "未点亮"}）`}
                  onClick={() => handleAnchorClick(anchor)}
                >
                  <Waypoints size={12} />
                </button>
              );
            })}
          </div>

          {/* Region Exploration % & Genshin-style 30% / 60% / 100% Milestone Rewards */}
          {exploration && (() => {
            const prog = regionExplorationProgress(regionId, exploration);
            return (
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, padding: "7px 10px", marginBottom: 8, borderRadius: 8, background: "rgba(18,24,22,0.9)", border: "1px solid rgba(121,226,196,0.3)" }}>
                <div style={{ fontSize: 12, color: "#e8dec8" }}>
                  <strong style={{ color: "#79e2c4" }}>区域探索度：{prog.pct}%</strong>
                  <span style={{ marginLeft: 8, opacity: 0.8 }}>（已发现宝箱/机关/光核/残碑 {prog.found}/{prog.total}）</span>
                </div>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  {([30, 60, 100] as MilestoneTier[]).map(tier => {
                    const key = `${regionId}:${tier}`;
                    const claimed = exploration.claimedMilestones.includes(key);
                    const reached = prog.pct >= tier;
                    const m = EXPLORATION_MILESTONES[tier];
                    return (
                      <button
                        key={tier}
                        type="button"
                        className={styles.drinkBtn}
                        disabled={claimed || !reached}
                        title={`奖励：代币 +${m.tokens}、修行点 +${m.trainingPoints}`}
                        style={{
                          borderColor: claimed ? "rgba(255,255,255,0.15)" : reached ? "#ffd66b" : undefined,
                          color: claimed ? "#8a928e" : reached ? "#ffd66b" : undefined
                        }}
                        onClick={() => onClaimMilestone?.(regionId, tier)}
                      >
                        {claimed ? `✓ ${tier}%已领` : reached ? `🎁 领${tier}%奖` : `${tier}%`}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {litAnchors.length > 0 && (
            <div className={styles.anchorChips} aria-label="已点亮锚点快捷列表">
              {litAnchors.map(anchor => {
                const near = isNearAnchor(anchor);
                const isSelected = selectedAnchor?.id === anchor.id;
                return (
                  <button
                    key={anchor.id}
                    type="button"
                    className={styles.anchorChip}
                    data-selected={isSelected}
                    data-near={near}
                    disabled={busy}
                    onClick={() => handleAnchorClick(anchor)}
                  >
                    <Waypoints size={12} />
                    <span>{anchor.name}</span>
                    {near && <small>当前</small>}
                  </button>
                );
              })}
            </div>
          )}

          <div className={styles.mapFooter}>
            {selectedAnchor ? (
              <div className={styles.anchorCard}>
                <div>
                  <strong>{selectedAnchor.name}</strong>
                  <small>{selectedAnchor.where} · ({selectedAnchor.x}, {selectedAnchor.y}) · {litSelected ? "已点亮" : "未点亮"}</small>
                </div>
                {litSelected ? (
                  leapAwake ? (
                    <button
                      type="button"
                      className={styles.primaryBtn}
                      disabled={busy || Boolean(nearSelected)}
                      onClick={() => { onLeap(selectedAnchor.id, selectedAnchor.name); onClose(); }}
                    >
                      {nearSelected ? "你已在此处" : "跃迁至此"}
                    </button>
                  ) : (
                    <span className={styles.mapHint}>先在右下角觉醒「跃迁」即可一键传送</span>
                  )
                ) : (
                  <span className={styles.mapHint}>需先走近此锚点并点击点亮</span>
                )}
              </div>
            ) : (
              <div className={styles.mapLegend}>
                <span><i className={styles.legendPlayer} /> 当前位置</span>
                <span><i className={styles.legendLit} /> 已点亮锚点（点击可直接跃迁）</span>
                <span><i className={styles.legendUnlit} /> 未点亮锚点</span>
                <span><i className={styles.legendDoor} /> 区域出入口</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
