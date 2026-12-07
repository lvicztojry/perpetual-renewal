"use client";

import { useEffect, useRef, useState } from "react";
import {
  COMPANION_DOWN,
  COMPANION_RIGHT,
  FACTION_NPC_SPRITES,
  PLAYER_DOWN,
  PLAYER_RIGHT,
  ZODIAC_HOST_SPRITES
} from "../sprites";
import {
  IMMORTAL_RELIC_META,
  isPenglaiRoomVisible,
  penglaiDoorKey,
  penglaiRoomLabel,
  penglaiRoomNumber,
  type CangjieState,
  type DoorState,
  type NarrowBridgeState,
  type PenglaiState,
  type PenglaiSurvivorId,
  type TugOfWarState
} from "@/lib/world/vol3-minigames";
import {
  drawGlowOrb,
  drawPixelSprite,
  drawVignette,
  VOL3_SPRITES
} from "./canvas-kit";

const canvasStyle: React.CSSProperties = {
  width: "100%",
  height: "auto",
  display: "block",
  borderRadius: 10,
  border: "1px solid rgba(232, 200, 140, 0.3)",
  background: "#0c0b14"
};

// ==================== 6. 卯兔 · 《蓬莱》4×4 十六宫格建筑俯视交互画布 ====================
const PL_PAD_X = 62;
const PL_PAD_Y = 20;
const PL_CELL = 82;
const PL_WALL = 18;
const PL_STEP = PL_CELL + PL_WALL;

export function PenglaiBlueprintCanvas({
  state,
  mode,
  disabled,
  keenEarUsed,
  onRoomClick,
  onDoorClick,
  onSelectSurvivor
}: {
  state: PenglaiState;
  mode: "move" | "toggle" | "lock" | "gale";
  disabled: boolean;
  keenEarUsed?: boolean;
  onRoomClick: (tx: number, ty: number) => void;
  onDoorClick: (tx: number, ty: number) => void;
  onSelectSurvivor?: (id: PenglaiSurvivorId) => void;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const [hoverTarget, setHoverTarget] = useState<string | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let raf = 0;

    const draw = (now: number) => {
      const t = now / 1000;
      const W = canvas.width;
      const H = canvas.height;
      ctx.clearRect(0, 0, W, H);

      // Stone dungeon background
      ctx.fillStyle = "#0b0d12";
      ctx.fillRect(0, 0, W, H);

      // Outer blueprint frame
      const boardW = PL_CELL * 4 + PL_WALL * 3;
      const boardH = PL_CELL * 4 + PL_WALL * 3;
      ctx.fillStyle = "#171922";
      ctx.fillRect(PL_PAD_X - 10, PL_PAD_Y - 10, boardW + 20, boardH + 20);
      ctx.strokeStyle = "rgba(218, 186, 128, 0.45)";
      ctx.lineWidth = 2;
      ctx.strokeRect(PL_PAD_X - 10, PL_PAD_Y - 10, boardW + 20, boardH + 20);

      // Draw 16 stone rooms
      for (let y = 0; y < 4; y += 1) {
        for (let x = 0; x < 4; x += 1) {
          const rx = PL_PAD_X + x * PL_STEP;
          const ry = PL_PAD_Y + y * PL_STEP;
          const roomNo = penglaiRoomNumber(x, y);
          const isSearched = state.searchedRooms.includes(roomNo);
          const visible = isPenglaiRoomVisible(state, x, y, Boolean(keenEarUsed));
          const isActiveRoom = state.playerPos.x === x && state.playerPos.y === y;
          const roomSurvivors = state.survivors.filter(s => s.alive && s.x === x && s.y === y);
          const isRabbit = state.rabbitPos.x === x && state.rabbitPos.y === y;
          const isExit = state.exitPos.x === x && state.exitPos.y === y;
          const groundRelics = state.relics.filter(r => !r.collected && !r.onRabbitNeck && r.x === x && r.y === y);
          const fluteOnRabbit = state.relics.find(r => r.id === "flute")?.onRabbitNeck ?? false;
          const isDecoy = state.decoyPos?.x === x && state.decoyPos?.y === y;
          const adj = Boolean(penglaiDoorKey(state.playerPos.x, state.playerPos.y, x, y));
          const isHovered = hoverTarget === `r:${x},${y}`;

          // Floor stone tile gradient (with Fog of War shading — zero spoilers for hidden relics!)
          ctx.fillStyle = !visible
            ? "#131722"
            : isActiveRoom
              ? state.controlMode === "rabbit" ? "#3b1b22" : "#24362e"
              : roomSurvivors.length > 0
                ? "#1e2e36"
                : isRabbit
                  ? "#381c22"
                  : isExit
                    ? "#2d2618"
                    : "#1d212b";
          ctx.fillRect(rx, ry, PL_CELL, PL_CELL);

          ctx.strokeStyle = "rgba(255,255,255,0.045)";
          ctx.lineWidth = 1;
          ctx.strokeRect(rx + 6, ry + 6, PL_CELL - 12, PL_CELL - 12);

          // Authentic Chinese Room Name (房间一 .. 房间十六) — NO spoiler tags!
          ctx.fillStyle = isExit ? "rgba(245, 212, 145, 0.85)" : "rgba(220, 212, 194, 0.48)";
          ctx.font = "bold 10px sans-serif";
          ctx.textAlign = "left";
          ctx.fillText(penglaiRoomLabel(x, y), rx + 5, ry + 13);

          // Adjacent interactive room highlight
          if (adj && state.status === "active") {
            ctx.strokeStyle = isHovered ? "#fff0b8" : "rgba(245, 201, 122, 0.6)";
            ctx.lineWidth = isHovered ? 2.5 : 1.5;
            ctx.strokeRect(rx + 1.5, ry + 1.5, PL_CELL - 3, PL_CELL - 3);
          }

          // Active survivor room selection frame
          if (isActiveRoom) {
            ctx.strokeStyle = "#6be5a4";
            ctx.lineWidth = 2.5;
            ctx.strokeRect(rx + 1.5, ry + 1.5, PL_CELL - 3, PL_CELL - 3);
          }

          // Noise decoy acoustic rings!
          if (isDecoy) {
            const ringR = 14 + ((t * 42) % 28);
            ctx.strokeStyle = `rgba(255, 210, 90, ${1 - (ringR - 14) / 28})`;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(rx + PL_CELL / 2, ry + PL_CELL / 2, ringR, 0, Math.PI * 2);
            ctx.stroke();
          }

          // Diagonal Exit Gate at Room 16 (房间十六 · 八仙对联门)
          if (isExit) {
            const allRelics = state.relics.every(r => r.collected);
            drawGlowOrb(ctx, rx + PL_CELL / 2, ry + PL_CELL / 2, 36, allRelics ? "#6be5a4" : "#f5c97a", 0.34);
            ctx.strokeStyle = allRelics ? "#6be5a4" : "#f5c97a";
            ctx.lineWidth = 2;
            ctx.strokeRect(rx + 14, ry + 18, PL_CELL - 28, PL_CELL - 34);
            ctx.fillStyle = allRelics ? "#a8ffd0" : "#ffe6a8";
            ctx.font = "bold 10px sans-serif";
            ctx.textAlign = "center";
            ctx.fillText(allRelics ? "仙门已开" : "蓬莱出口", rx + PL_CELL / 2, ry + PL_CELL - 6);
          }

          // Ground Eight-Immortals treasures (shown only when room is visible or already searched!)
          if ((visible || isSearched) && groundRelics.length > 0) {
            const rel = groundRelics[0];
            const ky = ry + PL_CELL / 2 + 2 + Math.sin(t * 3.5 + x) * 2.5;
            drawGlowOrb(ctx, rx + PL_CELL / 2, ky - 4, 24, rel.id === "flute" ? "#d988ff" : "#ffd95e", 0.45);
            ctx.font = "18px sans-serif";
            ctx.textAlign = "center";
            ctx.fillText(IMMORTAL_RELIC_META[rel.id].icon, rx + PL_CELL / 2, ky + 3);
            ctx.fillStyle = "#ffe8b0";
            ctx.font = "bold 9px sans-serif";
            ctx.fillText(IMMORTAL_RELIC_META[rel.id].name, rx + PL_CELL / 2, ry + PL_CELL - 6);
          }

          // Render visible alive survivors in this room (respects Fog of War when playing as Rabbit!)
          if (roomSurvivors.length > 0 && (visible || state.controlMode !== "rabbit")) {
            if (isActiveRoom) {
              drawGlowOrb(ctx, rx + PL_CELL / 2, ry + PL_CELL / 2, 46 + Math.sin(t * 5) * 3, "#80f0be", 0.28);
            }
            roomSurvivors.forEach((sv, idx) => {
              const sprite =
                sv.id === "player"
                  ? PLAYER_DOWN
                  : sv.id === "chen"
                    ? COMPANION_DOWN
                    : sv.id === "song"
                      ? FACTION_NPC_SPRITES.cat_guild
                      : FACTION_NPC_SPRITES.tiantangkou;
              const offsetX = roomSurvivors.length === 1 ? 0 : (idx - (roomSurvivors.length - 1) / 2) * 22;
              const scale = roomSurvivors.length === 1 ? 2.35 : 1.85;
              drawPixelSprite(ctx, sprite, rx + PL_CELL / 2 - (16 * scale) / 2 + offsetX, ry + PL_CELL / 2 - (16 * scale) / 2 - 1, scale);
              const carriesFlute = state.relics.some(r => r.id === "flute" && r.collected && r.carrierId === sv.id);
              ctx.fillStyle = sv.id === state.activeSurvivorId ? "#9bf5c4" : "#b8e0ff";
              ctx.font = "bold 10px sans-serif";
              ctx.textAlign = "center";
              ctx.fillText(`${carriesFlute ? "🪈" : ""}${sv.shortLabel}(${sv.ap})`, rx + PL_CELL / 2 + offsetX, ry + PL_CELL - 5);
            });
          }

          // Earth Rabbit rendering (respects Fog of War!)
          if (isRabbit && visible) {
            drawGlowOrb(ctx, rx + PL_CELL / 2, ry + PL_CELL / 2, 48 + Math.sin(t * 6) * 4, "#ff4455", 0.38);
            drawPixelSprite(ctx, VOL3_SPRITES.rabbit, rx + PL_CELL / 2 - 20, ry + PL_CELL / 2 - 21, 2.45);
            if (fluteOnRabbit) {
              // Glowing purple-gold Bamboo Flute hanging around Rabbit's neck!
              ctx.strokeStyle = "#e09eff";
              ctx.lineWidth = 3;
              ctx.beginPath();
              ctx.moveTo(rx + PL_CELL / 2 - 11, ry + PL_CELL / 2 + 2);
              ctx.lineTo(rx + PL_CELL / 2 + 12, ry + PL_CELL / 2 - 3);
              ctx.stroke();
              ctx.fillStyle = "#ffd95e";
              ctx.font = "bold 9px sans-serif";
              ctx.textAlign = "center";
              ctx.fillText("🪈颈挂竹笛", rx + PL_CELL / 2, ry + 24);
            }
          } else if (!visible) {
            // Fog-of-war shroud over unseen room
            ctx.fillStyle = "rgba(10, 14, 24, 0.52)";
            ctx.fillRect(rx + 2, ry + 16, PL_CELL - 4, PL_CELL - 18);
            // Acoustic pulse when enemy is 1 wall away behind closed/locked door!
            const enemyRightBehindWall = state.controlMode === "rabbit"
              ? roomSurvivors.length > 0 && Math.abs(state.rabbitPos.x - x) + Math.abs(state.rabbitPos.y - y) === 1
              : isRabbit && state.survivors.some(s => s.alive && Math.abs(s.x - x) + Math.abs(s.y - y) === 1);
            if (enemyRightBehindWall) {
              const pulse = 10 + ((t * 30) % 22);
              ctx.strokeStyle = `rgba(255, 85, 85, ${0.85 - (pulse - 10) / 26})`;
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.arc(rx + PL_CELL / 2, ry + PL_CELL / 2 + 4, pulse, 0, Math.PI * 2);
              ctx.stroke();
              ctx.fillStyle = "rgba(255, 155, 155, 0.85)";
              ctx.font = "bold 10px sans-serif";
              ctx.textAlign = "center";
              ctx.fillText("👂异响!", rx + PL_CELL / 2, ry + PL_CELL / 2 + 8);
            } else if (!isExit) {
              ctx.fillStyle = "rgba(165, 180, 205, 0.3)";
              ctx.font = "10px sans-serif";
              ctx.textAlign = "center";
              ctx.fillText(isSearched ? "已探" : "未知", rx + PL_CELL / 2, ry + PL_CELL / 2 + 8);
            }
          }
        }
      }

      // Draw all 12 Horizontal Doors & 12 Vertical Doors
      const drawDoorBar = (dx: number, dy: number, dw: number, dh: number, door: DoorState, adj: boolean, key: string) => {
        const hovered = hoverTarget === key;
        if (door === "open") {
          drawGlowOrb(ctx, dx + dw / 2, dy + dh / 2, 18, "#6be5a4", 0.35);
          ctx.fillStyle = "rgba(107, 229, 164, 0.45)";
          ctx.strokeStyle = hovered ? "#ffffff" : "#6be5a4";
        } else if (door === "locked") {
          drawGlowOrb(ctx, dx + dw / 2, dy + dh / 2, 16, "#f5c97a", 0.35);
          ctx.fillStyle = "rgba(245, 201, 122, 0.65)";
          ctx.strokeStyle = hovered ? "#ffffff" : "#ffe69e";
        } else {
          ctx.fillStyle = adj ? "rgba(185, 195, 212, 0.52)" : "rgba(130, 138, 154, 0.38)";
          ctx.strokeStyle = hovered ? "#ffe69e" : adj ? "#f5c97a" : "rgba(170, 178, 192, 0.6)";
        }
        ctx.lineWidth = hovered ? 2.5 : adj ? 2 : 1;
        ctx.fillRect(dx, dy, dw, dh);
        ctx.strokeRect(dx, dy, dw, dh);

        ctx.fillStyle = door === "locked" ? "#1c140a" : "#ffffff";
        ctx.font = "bold 10px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(door === "open" ? "开" : door === "locked" ? "锁" : "关", dx + dw / 2, dy + dh / 2 + 0.5);
        ctx.textBaseline = "alphabetic";
      };

      for (let y = 0; y < 4; y += 1) {
        for (let x = 0; x < 3; x += 1) {
          const key = `h:${x},${y}`;
          const adj = (state.playerPos.x === x && state.playerPos.y === y) || (state.playerPos.x === x + 1 && state.playerPos.y === y);
          drawDoorBar(
            PL_PAD_X + x * PL_STEP + PL_CELL + 1,
            PL_PAD_Y + y * PL_STEP + 16,
            PL_WALL - 2,
            PL_CELL - 32,
            state.hDoors[key],
            adj,
            key
          );
        }
      }
      for (let y = 0; y < 3; y += 1) {
        for (let x = 0; x < 4; x += 1) {
          const key = `v:${x},${y}`;
          const adj = (state.playerPos.x === x && state.playerPos.y === y) || (state.playerPos.x === x && state.playerPos.y === y + 1);
          drawDoorBar(
            PL_PAD_X + x * PL_STEP + 16,
            PL_PAD_Y + y * PL_STEP + PL_CELL + 1,
            PL_CELL - 32,
            PL_WALL - 2,
            state.vDoors[key],
            adj,
            key
          );
        }
      }

      drawVignette(ctx, W, H);
      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [state, hoverTarget, keenEarUsed]);

  const hitTest = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = ref.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const my = ((e.clientY - rect.top) / rect.height) * canvas.height;

    // Check adjacent horizontal doors first
    for (let y = 0; y < 4; y += 1) {
      for (let x = 0; x < 3; x += 1) {
        const dx = PL_PAD_X + x * PL_STEP + PL_CELL;
        const dy = PL_PAD_Y + y * PL_STEP + 10;
        if (mx >= dx - 4 && mx <= dx + PL_WALL + 4 && my >= dy && my <= dy + PL_CELL - 20) {
          const p1 = state.playerPos.x === x && state.playerPos.y === y;
          const p2 = state.playerPos.x === x + 1 && state.playerPos.y === y;
          if (p1 || p2) return { kind: "door" as const, key: `h:${x},${y}`, tx: p1 ? x + 1 : x, ty: y };
        }
      }
    }
    // Check adjacent vertical doors
    for (let y = 0; y < 3; y += 1) {
      for (let x = 0; x < 4; x += 1) {
        const dx = PL_PAD_X + x * PL_STEP + 10;
        const dy = PL_PAD_Y + y * PL_STEP + PL_CELL;
        if (mx >= dx && mx <= dx + PL_CELL - 20 && my >= dy - 4 && my <= dy + PL_WALL + 4) {
          const p1 = state.playerPos.x === x && state.playerPos.y === y;
          const p2 = state.playerPos.x === x && state.playerPos.y === y + 1;
          if (p1 || p2) return { kind: "door" as const, key: `v:${x},${y}`, tx: x, ty: p1 ? y + 1 : y };
        }
      }
    }
    // Check adjacent rooms OR clicking another alive survivor's room to switch to them
    for (let y = 0; y < 4; y += 1) {
      for (let x = 0; x < 4; x += 1) {
        const rx = PL_PAD_X + x * PL_STEP;
        const ry = PL_PAD_Y + y * PL_STEP;
        if (mx >= rx && mx <= rx + PL_CELL && my >= ry && my <= ry + PL_CELL) {
          if (penglaiDoorKey(state.playerPos.x, state.playerPos.y, x, y)) {
            return { kind: "room" as const, key: `r:${x},${y}`, tx: x, ty: y };
          }
          const otherSv = state.survivors.find(s => s.alive && s.id !== state.activeSurvivorId && s.x === x && s.y === y);
          if (otherSv) {
            return { kind: "survivor" as const, key: `s:${otherSv.id}`, survivorId: otherSv.id };
          }
        }
      }
    }
    return null;
  };

  return (
    <canvas
      ref={ref}
      width={506}
      height={422}
      style={{ ...canvasStyle, maxWidth: 506, margin: "0 auto", cursor: hoverTarget && !disabled ? "pointer" : "default" }}
      onMouseMove={e => {
        if (disabled || state.status !== "active") {
          setHoverTarget(null);
          return;
        }
        const hit = hitTest(e);
        setHoverTarget(hit ? hit.key : null);
      }}
      onMouseLeave={() => setHoverTarget(null)}
      onClick={e => {
        if (disabled || state.status !== "active") return;
        const hit = hitTest(e);
        if (!hit) return;
        if (hit.kind === "door") onDoorClick(hit.tx, hit.ty);
        else if (hit.kind === "survivor") onSelectSurvivor?.(hit.survivorId);
        else onRoomClick(hit.tx, hit.ty);
      }}
      aria-label={`蓬莱4×4十六宫格俯视交互棋盘（当前模式：${mode}）`}
    />
  );
}

// ==================== 7. 亥猪 · 《黑白概率局》双木碗百子实景 ====================
export function BlackWhiteBowlCanvas({
  leftBlack,
  leftWhite,
  stage,
  lastDraw
}: {
  leftBlack: number;
  leftWhite: number;
  stage: 1 | 2;
  lastDraw: { bowl: "left" | "right"; stone: "black" | "white" } | null;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let raf = 0;

    const drawBowl = (cx: number, cy: number, blacks: number, whites: number, title: string, highlighted: boolean) => {
      // Bowl shadow
      ctx.fillStyle = "rgba(0,0,0,0.45)";
      ctx.beginPath();
      ctx.ellipse(cx, cy + 28, 76, 20, 0, 0, Math.PI * 2);
      ctx.fill();

      // Carved wooden bowl exterior
      const bowlGrad = ctx.createLinearGradient(cx - 72, cy, cx + 72, cy + 36);
      bowlGrad.addColorStop(0, "#6e4729");
      bowlGrad.addColorStop(0.5, "#8f5f39");
      bowlGrad.addColorStop(1, "#4d301a");
      ctx.fillStyle = bowlGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, 70, 0, Math.PI);
      ctx.fill();

      // Bowl rim & dark interior
      ctx.fillStyle = "#2b1c12";
      ctx.beginPath();
      ctx.ellipse(cx, cy, 70, 26, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = highlighted ? "#ffe27a" : "#b88454";
      ctx.lineWidth = highlighted ? 3 : 2;
      ctx.stroke();

      // Render actual individual Go stones inside the bowl (up to 110 stones!)
      const total = blacks + whites;
      for (let i = 0; i < total; i += 1) {
        const isBlack = i < blacks;
        // Golden-angle spiral packing inside the bowl ellipse
        const r = Math.sqrt((i + 0.5) / Math.max(total, 1)) * 54;
        const a = i * 2.39996;
        const sx = cx + Math.cos(a) * r;
        const sy = cy + Math.sin(a) * r * 0.36;
        ctx.fillStyle = isBlack ? "#181c24" : "#f2efe6";
        ctx.beginPath();
        ctx.arc(sx, sy, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = isBlack ? "rgba(180,205,245,0.45)" : "rgba(120,120,120,0.45)";
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }

      ctx.fillStyle = "#ffe8b0";
      ctx.font = "bold 12px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`${title}（⚫${blacks} / ⚪${whites}）`, cx, cy + 56);
    };

    const draw = (now: number) => {
      const t = now / 1000;
      const W = canvas.width;
      const H = canvas.height;
      ctx.clearRect(0, 0, W, H);

      // Warm tavern wood table backdrop
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, "#1c1512");
      bg.addColorStop(1, "#2c1e16");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Pig host centered behind table with blindfold
      drawGlowOrb(ctx, W / 2, 46, 56, "#f5c97a", 0.22);
      drawPixelSprite(ctx, ZODIAC_HOST_SPRITES["rainport:ren_pig"], W / 2 - 24, 14 + Math.sin(t * 2) * 1.5, 3);
      // Black blindfold band across Pig's eyes
      ctx.fillStyle = "#121014";
      ctx.fillRect(W / 2 - 18, 24, 36, 6);

      const rb = 50 - leftBlack;
      const rw = 50 - leftWhite + (stage === 2 ? 10 : 0);
      drawBowl(155, 118, leftBlack, leftWhite, "左木碗", lastDraw?.bowl === "left");
      drawBowl(W - 155, 118, rb, rw, stage === 2 ? "右木碗（+10毒白）" : "右木碗", lastDraw?.bowl === "right");

      if (lastDraw) {
        const rx = W / 2;
        const ry = 104;
        drawGlowOrb(ctx, rx, ry, 28, lastDraw.stone === "black" ? "#6be5a4" : "#ff6b6b", 0.45);
        ctx.fillStyle = lastDraw.stone === "black" ? "#161a22" : "#f5f2ea";
        ctx.beginPath();
        ctx.arc(rx, ry, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = lastDraw.stone === "black" ? "#6be5a4" : "#ff6b6b";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = "#ffe8b0";
        ctx.font = "bold 11px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(lastDraw.stone === "black" ? "抽中黑子！" : "抽中白子", rx, ry + 26);
      }

      drawVignette(ctx, W, H);
      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [leftBlack, leftWhite, stage, lastDraw]);

  return <canvas ref={ref} width={580} height={192} style={canvasStyle} aria-label="亥猪黑白概率局双碗百子画面" />;
}

// ==================== 8. 地虎 · 《狭路相逢》二十米悬空钢梁独木桥 ====================
export function NarrowBridgeCanvas({ state }: { state: NarrowBridgeState }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const clashRef = useRef<number>(0);

  useEffect(() => {
    clashRef.current = performance.now();
  }, [state.turn, state.position]);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let raf = 0;

    const draw = (now: number) => {
      const t = now / 1000;
      const since = Math.min(1, (now - clashRef.current) / 450);
      const W = canvas.width;
      const H = canvas.height;
      ctx.clearRect(0, 0, W, H);

      // Misty abyss sky
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, "#141824");
      bg.addColorStop(0.65, "#1f2432");
      bg.addColorStop(1, "#0d0f16");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Crisscrossed rusted ropes in the abyss below (canon detail!)
      ctx.strokeStyle = "rgba(138, 86, 52, 0.32)";
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 6; i += 1) {
        ctx.beginPath();
        ctx.moveTo(0, 145 + i * 10);
        ctx.quadraticCurveTo(W / 2, 175 + Math.sin(t + i) * 5, W, 150 + i * 9);
        ctx.stroke();
      }

      // Left & Right cliff platforms
      ctx.fillStyle = "#2b2f3c";
      ctx.fillRect(0, 114, 58, H - 114);
      ctx.fillRect(W - 58, 114, 58, H - 114);

      // Suspended narrow steel girder bridge (9 segments: 0..8)
      const bx = 54;
      const bw = W - 108;
      const by = 118;
      ctx.fillStyle = "#5e6778";
      ctx.fillRect(bx, by, bw, 14);
      ctx.fillStyle = "#8a95a8";
      ctx.fillRect(bx, by, bw, 3);
      for (let i = 0; i <= 8; i += 1) {
        const sx = bx + (i / 8) * bw;
        ctx.fillStyle = i === state.position ? "#6be5a4" : "rgba(255,255,255,0.28)";
        ctx.fillRect(sx - 1, by, 2, 14);
      }

      // Left Blue Team Flag (0)
      ctx.strokeStyle = "#d8e0ec";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(30, 114);
      ctx.lineTo(30, 56);
      ctx.stroke();
      ctx.fillStyle = "#4fa3ff";
      ctx.beginPath();
      ctx.moveTo(30, 56);
      ctx.lineTo(54, 64 + Math.sin(t * 5) * 3);
      ctx.lineTo(30, 74);
      ctx.closePath();
      ctx.fill();

      // Right Crimson Tiger Flag (8)
      ctx.beginPath();
      ctx.moveTo(W - 30, 114);
      ctx.lineTo(W - 30, 56);
      ctx.stroke();
      ctx.fillStyle = "#ff5e4a";
      ctx.beginPath();
      ctx.moveTo(W - 30, 56);
      ctx.lineTo(W - 56, 64 + Math.cos(t * 5) * 3);
      ctx.lineTo(W - 30, 74);
      ctx.closePath();
      ctx.fill();

      // Animated Player vs Tiger clashing at `state.position`
      const clashX = bx + (state.position / 8) * bw;
      const recoil = Math.sin(since * Math.PI) * 8;
      drawPixelSprite(ctx, PLAYER_RIGHT, clashX - 48 + recoil, by - 46, 3);
      drawPixelSprite(ctx, VOL3_SPRITES.tiger, clashX + 2 - recoil, by - 48, 3, { flipX: true });

      if (since < 0.7 && state.turn > 1) {
        drawGlowOrb(ctx, clashX, by - 22, 30 * (1 - since * 0.5), state.lastDelta > 0 ? "#ffe27a" : "#ff6655", 0.55 * (1 - since));
      }

      ctx.fillStyle = "#ffe8b0";
      ctx.font = "bold 11px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`当前战线：第 ${state.position} / 8 格（推进至第 8 格摸旗即胜）`, W / 2, 24);

      drawVignette(ctx, W, H);
      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [state]);

  return <canvas ref={ref} width={580} height={192} style={canvasStyle} aria-label="地虎狭路相逢悬空独木桥画面" />;
}

// ==================== 9. 丑牛 · 《拔河》全员对抗单手女刑官 ====================
export function TugOfWarCanvas({ state }: { state: TugOfWarState }) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let raf = 0;

    const draw = (now: number) => {
      const t = now / 1000;
      const W = canvas.width;
      const H = canvas.height;
      ctx.clearRect(0, 0, W, H);

      // Arena spotlight backdrop
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, "#15121c");
      bg.addColorStop(1, "#221a18");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Ground
      ctx.fillStyle = "#2b2420";
      ctx.fillRect(0, 134, W, H - 134);

      // Center line (white chalk line)
      ctx.strokeStyle = "rgba(255, 255, 255, 0.5)";
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(W / 2, 134);
      ctx.lineTo(W / 2, H);
      ctx.stroke();
      ctx.setLineDash([]);

      // Gale wind streaks if 【劲风】 active
      if (state.galeUsed) {
        ctx.strokeStyle = "rgba(128, 240, 216, 0.45)";
        ctx.lineWidth = 1.5;
        for (let i = 0; i < 8; i += 1) {
          const wx = W - ((t * 280 + i * 85) % (W + 80));
          const wy = 40 + i * 14;
          ctx.beginPath();
          ctx.moveTo(wx, wy);
          ctx.lineTo(wx + 42, wy);
          ctx.stroke();
        }
      }

      // Rope shift based on ropeGauge (0..100; 100 = pulled all the way left to our win!)
      const shift = (50 - state.ropeGauge) * 1.4; // negative = pulled left (good!)
      const strain = Math.sin(t * 18) * 1.6;
      const ropeY = 112 + strain * 0.5;

      // Left team pulling hard (3 sprites)
      drawPixelSprite(ctx, COMPANION_RIGHT, 52 + shift * 0.25, 88, 3);
      drawPixelSprite(ctx, PLAYER_RIGHT, 102 + shift * 0.3, 88, 3);
      drawPixelSprite(ctx, COMPANION_RIGHT, 152 + shift * 0.35, 88, 3);

      // Right: Tall imposing Ox executioner pulling ONE-HANDED!
      drawGlowOrb(ctx, W - 110 + shift * 0.3, 98, 56, "#ff4d5a", 0.25);
      drawPixelSprite(ctx, VOL3_SPRITES.ox, W - 138 + shift * 0.3, 72, 3.6, { flipX: true });

      // Taut hemp rope
      ctx.strokeStyle = "#d9a966";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(64 + shift * 0.25, ropeY);
      ctx.lineTo(W - 116 + shift * 0.3, ropeY - 4);
      ctx.stroke();

      // Red silk ribbon center marker
      const markerX = W / 2 + shift;
      ctx.fillStyle = "#ff4d5a";
      ctx.fillRect(markerX - 4, ropeY - 4, 8, 22);
      drawGlowOrb(ctx, markerX, ropeY + 4, 18, state.ropeGauge >= 60 ? "#6be5a4" : "#ff5c5c", 0.45);

      ctx.fillStyle = "#9bf5c4";
      ctx.font = "bold 11px sans-serif";
      ctx.textAlign = "left";
      ctx.fillText("◀ 我方零牺牲阵营", 16, 22);
      ctx.textAlign = "right";
      ctx.fillStyle = "#ffb8b8";
      ctx.fillText("女地牛刑官（单手） ▶", W - 16, 22);

      drawVignette(ctx, W, H);
      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [state]);

  return <canvas ref={ref} width={580} height={176} style={canvasStyle} aria-label="丑牛拔河竞技场画面" />;
}

// ==================== 10. 辰龙 · 《仓颉棋》红门 / 凤凰衔书台 / 破隔断 ====================
export function CangjieAltarCanvas({ state }: { state: CangjieState }) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let raf = 0;

    const draw = (now: number) => {
      const t = now / 1000;
      const W = canvas.width;
      const H = canvas.height;
      ctx.clearRect(0, 0, W, H);

      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, "#101620");
      bg.addColorStop(1, "#1c1318");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      if (state.phase === "draft") {
        // Towering Crimson Gate (红门) glowing from cracks
        drawGlowOrb(ctx, W / 2, 100, 96, "#ff5c4a", 0.3 + Math.sin(t * 2) * 0.08);
        ctx.fillStyle = "#6e1b1b";
        ctx.fillRect(W / 2 - 68, 24, 136, 152);
        ctx.strokeStyle = "#f2c879";
        ctx.lineWidth = 3;
        ctx.strokeRect(W / 2 - 68, 24, 136, 152);
        // Golden light leaking from center crack
        ctx.fillStyle = `rgba(255, 232, 148, ${0.5 + Math.sin(t * 4) * 0.3})`;
        ctx.fillRect(W / 2 - 3, 24, 6, 152);
        drawPixelSprite(ctx, VOL3_SPRITES.dragon, W - 120, 96, 3, { flipX: true });
        drawPixelSprite(ctx, PLAYER_RIGHT, 74, 102, 3);
        ctx.fillStyle = "#ffe8b0";
        ctx.font = "bold 13px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("道城 · 红门点将台", W / 2, 194);
      } else if (state.phase === "board") {
        // Phoenix-holding-Scroll Altar + Brass Balance Scale
        drawGlowOrb(ctx, W / 2, 86, 84, "#ffd97d", 0.25);

        // Brass balance scale beam tilting by word score difference
        const diff = Math.max(-4, Math.min(4, state.formedWords.length - state.enemyWords));
        const tilt = -diff * 0.06; // tilts left (our side heavier/winning!)
        ctx.save();
        ctx.translate(W / 2, 74);
        ctx.strokeStyle = "#d9b468";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, 76);
        ctx.stroke();
        ctx.fillRect(-34, 74, 68, 8);

        ctx.rotate(tilt);
        ctx.beginPath();
        ctx.moveTo(-110, 0);
        ctx.lineTo(110, 0);
        ctx.stroke();

        // Left pan (Our forged words)
        ctx.fillStyle = "rgba(107, 229, 164, 0.25)";
        ctx.strokeStyle = "#6be5a4";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(-110, 32, 26, 0, Math.PI);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#b6ffd8";
        ctx.font = "bold 14px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(`${state.formedWords.length} 字`, -110, 24);

        // Right pan (Opponent words)
        ctx.fillStyle = "rgba(255, 110, 110, 0.25)";
        ctx.strokeStyle = "#ff7878";
        ctx.beginPath();
        ctx.arc(110, 32, 26, 0, Math.PI);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#ffc2c2";
        ctx.fillText(`${state.enemyWords} 字`, 110, 24);
        ctx.restore();

        // Formed golden characters floating along bottom altar
        state.formedWords.slice(-6).forEach((w, idx) => {
          const fx = 115 + idx * 70;
          const fy = 178 + Math.sin(t * 3 + idx) * 2.5;
          ctx.fillStyle = "rgba(245, 201, 122, 0.2)";
          ctx.strokeStyle = "#f5c97a";
          ctx.lineWidth = 1.5;
          ctx.fillRect(fx - 18, fy - 18, 36, 26);
          ctx.strokeRect(fx - 18, fy - 18, 36, 26);
          ctx.fillStyle = "#fff0b8";
          ctx.font = "bold 15px serif";
          ctx.textAlign = "center";
          ctx.fillText(w.char, fx, fy);
        });

        drawPixelSprite(ctx, PLAYER_RIGHT, 24, 96, 3);
        drawPixelSprite(ctx, VOL3_SPRITES.dragon, W - 76, 94, 3, { flipX: true });
      } else {
        // Phase 3: Shattering stained-glass sky 【隔断】
        drawGlowOrb(ctx, W / 2, H / 2, 130, "#ffe69e", 0.45);
        ctx.strokeStyle = "#fff3c4";
        ctx.lineWidth = 2;
        for (let i = 0; i < 14; i += 1) {
          const a = (i / 14) * Math.PI * 2 + 0.12;
          ctx.beginPath();
          ctx.moveTo(W / 2, H / 2);
          ctx.lineTo(W / 2 + Math.cos(a) * 240, H / 2 + Math.sin(a) * 140);
          ctx.stroke();
        }
        drawPixelSprite(ctx, COMPANION_DOWN, W / 2 - 64, 114, 3);
        drawPixelSprite(ctx, VOL3_SPRITES.dragon, W / 2 + 16, 110, 3, { flipX: true });
        ctx.fillStyle = "#fff4c8";
        ctx.font = "bold 14px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("天穹【隔断】寸寸崩裂——全城记忆回归！", W / 2, 34);
      }

      drawVignette(ctx, W, H);
      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [state]);

  return <canvas ref={ref} width={580} height={206} style={canvasStyle} aria-label="辰龙仓颉棋凤凰衔书台与天秤画面" />;
}
