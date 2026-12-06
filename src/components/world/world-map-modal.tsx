"use client";

import { useEffect, useRef, useState } from "react";
import { Map as MapIcon, Waypoints, X } from "lucide-react";
import { tileAt, type TileKind } from "@/lib/world/maps";
import { areaOf } from "@/lib/world/atlas";
import { ANCHORS, type WorldAnchor } from "@/lib/world/anchors";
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
    { name: "极东高台 · 天级时刻", x: 75, y: 22, climax: true }
  ]
};

const MAP_REGIONS = [
  { id: "oldcity", label: "旧城环" },
  { id: "rustyard", label: "外域一 · 锈铁仓库区" }
] as const;
const NO_CLEARED_GAMES: string[] = [];

export function WorldMapModal({
  world,
  currentTemplateId,
  rustyardFog,
  busy,
  leapMode = false,
  onLeap,
  onClose
}: {
  world: WorldState;
  currentTemplateId: string;
  rustyardFog: Set<string>;
  busy: boolean;
  leapMode?: boolean;
  onLeap: (anchorId: string, anchorName: string) => void;
  onClose: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [regionId, setRegionId] = useState<"oldcity" | "rustyard">(() =>
    currentTemplateId === "rustyard" ? "rustyard" : "oldcity"
  );
  const inViewedRegion = currentTemplateId === regionId;
  const [selectedAnchor, setSelectedAnchor] = useState<WorldAnchor | null>(() => {
    const lit = ANCHORS.filter(a => world.anchors.includes(a.id));
    return lit.find(a => a.templateId !== currentTemplateId || Math.abs(a.x - world.x) + Math.abs(a.y - world.y) > 1) ?? lit[0] ?? null;
  });

  const region = areaOf(regionId)!;
  const cols = region.grid[0].length;
  const rows = region.grid.length;
  const isCrimson = regionId === "rustyard";
  const leapAwake = world.abilities.includes("leap");
  const explorePct = isCrimson ? fogExplorePercent(rustyardFog, cols, rows) : 100;
  const regionAnchors = ANCHORS.filter(a => a.templateId === regionId);
  const clearedList = world.clearedGames ?? NO_CLEARED_GAMES;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const cell = 10;
    const palette = isCrimson ? CRIMSON_MAP_COLORS : MAP_COLORS;

    ctx.fillStyle = isCrimson ? "#0e0405" : "#0a0d0b";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    for (let y = 0; y < rows; y += 1) {
      for (let x = 0; x < cols; x += 1) {
        const kind = tileAt(region, x, y);
        if (kind === "void") continue;
        if (isCrimson && !isTileRevealed(rustyardFog, x, y)) {
          // Dark crimson fog-of-war shroud
          const checker = (x + y) % 3 === 0;
          ctx.fillStyle = checker ? "#160708" : "#110506";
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
      if (isCrimson && !isTileRevealed(rustyardFog, door.x, door.y)) continue;
      ctx.fillStyle = door.art === "arch" || door.art === "stairs" ? "#9fd8be" : "#ffe2a0";
      ctx.fillRect(door.x * cell - 1, door.y * cell - 1, cell + 2, cell + 2);
    }

    // Zodiac host markers in explored tiles of Rustyard
    if (isCrimson) {
      for (const trial of trialsOf(regionId)) {
        if (!isTrialVisible(trial, clearedList)) continue;
        if (!isTileRevealed(rustyardFog, trial.x, trial.y)) continue;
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
  }, [clearedList, cols, inViewedRegion, isCrimson, region, regionId, rows, rustyardFog, world.x, world.y]);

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
    if (!isCrimson) return true;
    if (lbl.climax) {
      const tian = trialsOf("rustyard").find(t => t.id === "rustyard:tian_goat");
      if (tian && !isTrialVisible(tian, clearedList)) return false;
    }
    return isTileRevealed(rustyardFog, lbl.x, lbl.y);
  });

  return (
    <div className={styles.backdrop} role="dialog" aria-modal="true" aria-label="世界地图" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`${styles.modal} ${styles.mapModal}`}>
        <header className={styles.header}>
          <div className={styles.headerTitle}>
            <MapIcon size={18} />
            <h2>{leapMode ? "跃迁 · 选择已点亮锚点" : `${region.name} · 世界地图`}</h2>
            <span className={styles.headerMeta}>
              {isCrimson ? `迷雾探索度 ${explorePct}% · ` : ""}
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
                {tab.label}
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
