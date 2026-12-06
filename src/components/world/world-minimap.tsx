"use client";

import { useEffect, useRef } from "react";
import { tileAt, type TileKind } from "@/lib/world/maps";
import { areaOf } from "@/lib/world/atlas";
import { anchorsOf } from "@/lib/world/anchors";
import type { WorldState } from "@/lib/world/types";
import { isTileRevealed } from "./world-fog";

const MINI_COLORS: Record<TileKind, string> = {
  void: "#0a0d0b",
  wall: "#3a3126",
  wreck: "#473a2c",
  facade: "#695542",
  floor: "#5c4d3a",
  cobble: "#7c7566",
  platform: "#8d8474",
  grass: "#4a6338",
  water: "#2d687a",
  gap: "#141817",
  ash: "#524e46",
  rail: "#645848"
};

/** Compact live minimap in the top-left HUD; clicking opens the full world map. */
export function WorldMinimap({
  world,
  templateId,
  fog,
  onOpenMap,
  className
}: {
  world: WorldState;
  templateId: string;
  fog?: Set<string>;
  onOpenMap: () => void;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const template = areaOf(templateId);
    if (!ctx || !template) return;

    const w = canvas.width;
    const h = canvas.height;
    const cols = template.grid[0].length;
    const rows = template.grid.length;

    const isCrimson = templateId === "rustyard";
    ctx.fillStyle = isCrimson ? "#100506" : "#0b0e0c";
    ctx.fillRect(0, 0, w, h);

    // For large regions, show a zoomed local window centered around the player;
    // for small rooms, fit the whole room cleanly.
    const isRegion = cols > 24 || rows > 24;
    const spanX = isRegion ? 34 : cols;
    const spanY = isRegion ? 24 : rows;
    const camX = isRegion ? Math.max(0, Math.min(cols - spanX, world.x - Math.floor(spanX / 2))) : 0;
    const camY = isRegion ? Math.max(0, Math.min(rows - spanY, world.y - Math.floor(spanY / 2))) : 0;
    const cell = Math.min(w / spanX, h / spanY);
    const offX = (w - spanX * cell) / 2;
    const offY = (h - spanY * cell) / 2;

    for (let y = 0; y < spanY; y += 1) {
      for (let x = 0; x < spanX; x += 1) {
        const gx = camX + x;
        const gy = camY + y;
        const kind = tileAt(template, gx, gy);
        if (kind === "void") continue;
        if (isCrimson && fog && !isTileRevealed(fog, gx, gy)) {
          ctx.fillStyle = "#140607";
          ctx.fillRect(offX + x * cell, offY + y * cell, Math.ceil(cell), Math.ceil(cell));
          continue;
        }
        ctx.fillStyle = isCrimson && kind === "ash" ? "#5a2423" : isCrimson && kind === "cobble" ? "#874740" : MINI_COLORS[kind];
        ctx.fillRect(offX + x * cell, offY + y * cell, Math.ceil(cell), Math.ceil(cell));
      }
    }

    // Doors
    for (const door of template.doors) {
      if (door.x < camX || door.x >= camX + spanX || door.y < camY || door.y >= camY + spanY) continue;
      ctx.fillStyle = door.art === "arch" || door.art === "stairs" ? "#9fd8be" : "#ffe2a0";
      ctx.fillRect(offX + (door.x - camX) * cell - 1, offY + (door.y - camY) * cell - 1, Math.max(3, cell + 1), Math.max(3, cell + 1));
    }

    // Anchors
    for (const anchor of anchorsOf(templateId)) {
      if (anchor.x < camX || anchor.x >= camX + spanX || anchor.y < camY || anchor.y >= camY + spanY) continue;
      const lit = world.anchors.includes(anchor.id);
      const ax = offX + (anchor.x - camX + 0.5) * cell;
      const ay = offY + (anchor.y - camY + 0.5) * cell;
      ctx.fillStyle = lit ? "#ffe8a6" : "#8b8578";
      ctx.beginPath();
      ctx.moveTo(ax, ay - 3);
      ctx.lineTo(ax + 3, ay);
      ctx.lineTo(ax, ay + 3);
      ctx.lineTo(ax - 3, ay);
      ctx.closePath();
      ctx.fill();
    }

    // Companions in current room
    for (const actor of world.actors.filter(a => a.roomId === world.roomId)) {
      if (actor.x < camX || actor.x >= camX + spanX || actor.y < camY || actor.y >= camY + spanY) continue;
      ctx.fillStyle = "#e8a8b0";
      ctx.fillRect(offX + (actor.x - camX) * cell, offY + (actor.y - camY) * cell, Math.max(3, cell), Math.max(3, cell));
    }

    // Player marker
    const px = offX + (world.x - camX + 0.5) * cell;
    const py = offY + (world.y - camY + 0.5) * cell;
    ctx.fillStyle = "rgba(255, 240, 196, 0.35)";
    ctx.beginPath();
    ctx.arc(px, py, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff8df";
    ctx.beginPath();
    ctx.arc(px, py, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }, [fog, templateId, world]);

  return (
    <button
      type="button"
      className={className}
      onClick={onOpenMap}
      title="打开大世界地图 (M)"
      aria-label="打开大世界地图"
    >
      <canvas ref={canvasRef} width={116} height={82} style={{ display: "block", width: 116, height: 82 }} />
    </button>
  );
}
