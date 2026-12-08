"use client";

import { useEffect, useRef } from "react";
import {
  COMPANION_DOWN,
  FACTION_NPC_SPRITES,
  PLAYER_DOWN,
  PLAYER_RIGHT,
  ZODIAC_HOST_SPRITES
} from "../sprites";
import {
  SOLAR_TERM_CARD_META,
  SLIP_META,
  type CalamityYearState,
  type EmotionFan,
  type FourEmotionFanState,
  type MajorityRingState,
  type MoonphaseState
} from "@/lib/world/vol3-minigames";
import {
  drawGlassPanel,
  drawGlowOrb,
  drawHangingBulb,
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

// ==================== 1. 申猴 · 《朔望月》 ====================
export function MoonphaseStageCanvas({ state, keenEarUsed, snatchUsed }: { state: MoonphaseState; keenEarUsed?: boolean; snatchUsed?: boolean }) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let raf = 0;
    const start = performance.now();

    const draw = (now: number) => {
      const t = (now - start) / 1000;
      const W = canvas.width;
      const H = canvas.height;
      ctx.clearRect(0, 0, W, H);

      // Night sky gradient
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, "#0b0e1c");
      bg.addColorStop(0.65, "#191526");
      bg.addColorStop(1, "#241918");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Twinkling stars
      for (let i = 0; i < 28; i += 1) {
        const sx = (i * 97 + 23) % W;
        const sy = (i * 43 + 11) % 95;
        const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.8 + i));
        ctx.fillStyle = `rgba(255, 240, 200, ${tw * 0.7})`;
        ctx.fillRect(sx, sy, i % 3 === 0 ? 2 : 1.5, i % 3 === 0 ? 2 : 1.5);
      }

      // Central bronze lunar phase dial
      const cx = W / 2;
      const cy = 78;
      const dialR = 46;
      const isFull = state.announcedPhase === "full";
      drawGlowOrb(ctx, cx, cy, 74, isFull ? "#ffd97d" : "#78b4ff", 0.28);

      // Outer ornate ring with 12 solar-term ticks
      ctx.save();
      ctx.strokeStyle = "#c9a25e";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx, cy, dialR, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 12; i += 1) {
        const a = (i / 12) * Math.PI * 2 + t * 0.08;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * (dialR - 5), cy + Math.sin(a) * (dialR - 5));
        ctx.lineTo(cx + Math.cos(a) * (dialR + 3), cy + Math.sin(a) * (dialR + 3));
        ctx.stroke();
      }

      // Moon disc
      ctx.fillStyle = isFull ? "#ffe69e" : "#26334d";
      ctx.beginPath();
      ctx.arc(cx, cy, 28, 0, Math.PI * 2);
      ctx.fill();
      if (!isFull) {
        // Crescent highlight
        ctx.fillStyle = "#b8d6ff";
        ctx.beginPath();
        ctx.arc(cx - 5, cy, 24, 0.35 * Math.PI, 1.65 * Math.PI);
        ctx.fill();
      } else {
        // Subtle lunar craters
        ctx.fillStyle = "rgba(185, 138, 60, 0.28)";
        ctx.beginPath();
        ctx.arc(cx - 9, cy - 6, 7, 0, Math.PI * 2);
        ctx.arc(cx + 8, cy + 7, 9, 0, Math.PI * 2);
        ctx.arc(cx + 5, cy - 10, 4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Flip warning needle tremor
      const needleAngle = (isFull ? -Math.PI / 2 : Math.PI / 2) + (state.willFlip && snatchUsed ? Math.sin(t * 10) * 0.25 : Math.sin(t * 2) * 0.05);
      ctx.strokeStyle = state.willFlip && snatchUsed ? "#ff6868" : "#ffe6a0";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(needleAngle) * (dialR - 6), cy + Math.sin(needleAngle) * (dialR - 6));
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = "#ffe8b0";
      ctx.font = "bold 12px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(isFull ? "公示：满月（比大）" : "公示：朔月（比小）", cx, cy + dialR + 18);

      // Walnut gambling table
      ctx.fillStyle = "#2b1c17";
      ctx.fillRect(28, 152, W - 56, 54);
      ctx.strokeStyle = "#8a6842";
      ctx.lineWidth = 2;
      ctx.strokeRect(28, 152, W - 56, 54);
      ctx.fillStyle = "#1b3328";
      ctx.fillRect(36, 158, W - 72, 42);

      // Left: Player sprite
      drawPixelSprite(ctx, PLAYER_RIGHT, 62, 108, 3);
      ctx.fillStyle = "#9bf5c4";
      ctx.font = "11px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("你", 86, 104);

      // Right: Monkey host sprite + animated rising cigarette smoke rings
      drawPixelSprite(ctx, VOL3_SPRITES.monkey, W - 114, 106, 3, { flipX: true });
      ctx.fillStyle = "#ffd89b";
      ctx.fillText("申猴", W - 90, 102);

      for (let i = 0; i < 4; i += 1) {
        const phase = (t * 0.7 + i * 0.25) % 1;
        const rx = W - 118 - phase * 22 + Math.sin(t * 3 + i) * 4;
        const ry = 122 - phase * 46;
        ctx.strokeStyle = `rgba(220, 224, 235, ${(1 - phase) * 0.55})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(rx, ry, 4 + phase * 8, 2.5 + phase * 4, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Revealed cards on table
      if (state.lastReveal) {
        const pMeta = SOLAR_TERM_CARD_META[state.lastReveal.playerCard];
        const mMeta = SOLAR_TERM_CARD_META[state.lastReveal.monkeyCard];
        // Player card
        ctx.fillStyle = "#f5ecd8";
        ctx.fillRect(195, 162, 74, 34);
        ctx.strokeStyle = state.lastReveal.won ? "#6be5a4" : "#ff7878";
        ctx.lineWidth = 2;
        ctx.strokeRect(195, 162, 74, 34);
        ctx.fillStyle = "#1b1612";
        ctx.font = "bold 12px sans-serif";
        ctx.fillText(`${pMeta?.term ?? ""} ${state.lastReveal.playerCard}`, 232, 183);

        // Monkey card
        ctx.fillStyle = "#f5ecd8";
        ctx.fillRect(W - 269, 162, 74, 34);
        ctx.strokeStyle = "#d9a252";
        ctx.strokeRect(W - 269, 162, 74, 34);
        ctx.fillStyle = "#1b1612";
        ctx.fillText(`${mMeta?.term ?? ""} ${state.lastReveal.monkeyCard}`, W - 232, 183);

        ctx.fillStyle = state.lastReveal.won ? "#6be5a4" : "#ff8585";
        ctx.font = "bold 13px sans-serif";
        ctx.fillText(state.lastReveal.won ? "胜" : "负", cx, 184);
      } else {
        ctx.fillStyle = "rgba(255, 232, 180, 0.72)";
        ctx.font = "12px sans-serif";
        ctx.fillText(
          keenEarUsed ? `【灵闻】申猴暗牌：${state.monkeyCard >= 7 ? "高位 7~9" : state.monkeyCard <= 3 ? "低位 1~3" : "中位 4~6"}` : "选择下方节气牌暗扣开牌",
          cx,
          183
        );
      }

      drawVignette(ctx, W, H);
      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [state, keenEarUsed, snatchUsed]);

  return <canvas ref={ref} width={580} height={216} style={canvasStyle} aria-label="申猴朔望月月相牌桌画面" />;
}

// ==================== 3. 戌狗 · 《灾厄年》2×2 隔音玻璃房实景 ====================
export function CalamityGlassRoomsCanvas({ state }: { state: CalamityYearState }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const transferRef = useRef<number>(0);

  useEffect(() => {
    if (state.lastTransfer) transferRef.current = performance.now();
  }, [state.lastTransfer]);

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

      // Dark concrete facility hall
      ctx.fillStyle = "#0e1118";
      ctx.fillRect(0, 0, W, H);

      // Top center: 3 hanging incandescent bulbs (canon 3 white bulbs!)
      for (let i = 0; i < 3; i += 1) {
        drawHangingBulb(ctx, W / 2 - 44 + i * 44, 24, i < state.shieldHp, t);
      }

      // Looming Nian Beast / 地狗 silhouette in center corridor
      drawGlowOrb(ctx, W / 2, 134, 48, "#ff4a38", 0.16 + Math.sin(t * 2.5) * 0.05);
      drawPixelSprite(ctx, VOL3_SPRITES.dog, W / 2 - 24, 108, 3);
      ctx.fillStyle = "#ffb8a8";
      ctx.font = "bold 10px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("戌狗 · 年兽", W / 2, 166);

      // 4 glass rooms (2x2 layout around center corridor)
      const roomRects = [
        { x: 18, y: 42, w: 232, h: 86, sprite: PLAYER_DOWN },
        { x: W - 250, y: 42, w: 232, h: 86, sprite: COMPANION_DOWN },
        { x: 18, y: 138, w: 232, h: 86, sprite: FACTION_NPC_SPRITES.tiantangkou },
        { x: W - 250, y: 138, w: 232, h: 86, sprite: FACTION_NPC_SPRITES.cat_guild }
      ];

      state.rooms.forEach((room, idx) => {
        const r = roomRects[idx];
        const solved = room.plugged === room.need;
        // Room interior floor & back wall
        ctx.fillStyle = "#161d28";
        ctx.fillRect(r.x, r.y, r.w, r.h);
        ctx.fillStyle = "#202938";
        ctx.fillRect(r.x, r.y + r.h - 24, r.w, 24);

        // Character visibly standing inside the glass room!
        drawPixelSprite(ctx, r.sprite, r.x + 18, r.y + 26 + Math.sin(t * 2.6 + idx) * 1.5, 3);

        // Right-side wooden desk with 3 physical holes
        const deskX = r.x + r.w - 78;
        const deskY = r.y + r.h - 32;
        ctx.fillStyle = "#5a3c24";
        ctx.fillRect(deskX, deskY, 64, 24);
        ctx.strokeStyle = "#8a623c";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(deskX, deskY, 64, 24);

        // 3 holes on right desk
        for (let h = 0; h < 3; h += 1) {
          const hx = deskX + 14 + h * 18;
          const hy = deskY + 12;
          ctx.fillStyle = h === 0 && room.plugged ? SLIP_META[room.plugged].color : "#18120e";
          ctx.beginPath();
          ctx.arc(hx, hy, 4.5, 0, Math.PI * 2);
          ctx.fill();
          if (h === 0 && room.plugged) {
            // Wooden slip sticking up out of hole
            ctx.fillStyle = SLIP_META[room.plugged].color;
            ctx.fillRect(hx - 2.5, hy - 14, 5, 13);
          }
        }

        // Speech/gesture bubble pressed against glass
        ctx.fillStyle = solved ? "rgba(70, 180, 120, 0.25)" : "rgba(255, 215, 130, 0.16)";
        ctx.fillRect(r.x + 74, r.y + 22, 146, 24);
        ctx.fillStyle = solved ? "#9bf5c4" : "#ffe6a8";
        ctx.font = "11px sans-serif";
        ctx.textAlign = "left";
        ctx.fillText(
          solved
            ? `✅ 已插【${SLIP_META[room.need].icon}${SLIP_META[room.need].name}】`
            : `✋ 急需 ${SLIP_META[room.need].icon}${SLIP_META[room.need].name}`,
          r.x + 80,
          r.y + 38
        );

        // Thick glass wall panel on top of character
        drawGlassPanel(ctx, r.x, r.y, r.w, r.h, { solved });

        // Room title plaque
        ctx.fillStyle = "#e8f2ff";
        ctx.font = "bold 11px sans-serif";
        ctx.textAlign = "left";
        ctx.fillText(room.name, r.x + 10, r.y + 15);
      });

      // Animated slip sliding through chute on gift
      if (state.lastTransfer) {
        const p = Math.min(1, (now - transferRef.current) / 650);
        if (p < 1) {
          const targetIdx = state.lastTransfer.to === "sushan" ? 1 : state.lastTransfer.to === "linqin" ? 2 : 3;
          const from = { x: 134, y: 85 };
          const to = { x: roomRects[targetIdx].x + 116, y: roomRects[targetIdx].y + 43 };
          const sx = from.x + (to.x - from.x) * p;
          const sy = from.y + (to.y - from.y) * p;
          drawGlowOrb(ctx, sx, sy, 22, SLIP_META[state.lastTransfer.slip].color, 0.7);
          ctx.fillStyle = SLIP_META[state.lastTransfer.slip].color;
          ctx.fillRect(sx - 8, sy - 4, 16, 8);
        }
      }

      drawVignette(ctx, W, H);
      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [state]);

  return <canvas ref={ref} width={580} height={236} style={canvasStyle} aria-label="戌狗灾厄年四间隔音玻璃房画面" />;
}

// ==================== 4. 巳蛇 · 《少数与多数》环形密室 + 悬吊铁球 ====================
export function MajorityRingCanvas({ state, keenEarUsed }: { state: MajorityRingState; keenEarUsed?: boolean }) {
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

      ctx.fillStyle = "#0e1018";
      ctx.fillRect(0, 0, W, H);

      // ===== LEFT: Top-down hexagonal 6-room ring =====
      const cx = 165;
      const cy = 114;
      const ringR = 72;

      // Central Snake host chamber
      drawGlowOrb(ctx, cx, cy, 34, "#6be5a4", 0.14);
      drawPixelSprite(ctx, ZODIAC_HOST_SPRITES["rainport:ren_snake"], cx - 16, cy - 18, 2);

      const roomColors: Array<{ label: string; visible: boolean; color: "red" | "blue" | null }> = [
        { label: "1号(你)", visible: true, color: null },
        { label: "2号(左邻)", visible: true, color: state.otherVotes[0] },
        { label: "3号", visible: Boolean(keenEarUsed), color: keenEarUsed ? state.otherVotes[1] : null },
        { label: "4号", visible: false, color: null },
        { label: "5号", visible: false, color: null },
        { label: "6号(右邻)", visible: true, color: state.otherVotes[4] }
      ];

      // Phone wire connecting Room 1 to Room 2
      const a0 = -Math.PI / 2;
      const a1 = -Math.PI / 2 + Math.PI / 3;
      ctx.strokeStyle = state.phoneUsed ? "#ffe27a" : "rgba(255,215,130,0.4)";
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a0) * ringR, cy + Math.sin(a0) * ringR);
      ctx.lineTo(cx + Math.cos(a1) * ringR, cy + Math.sin(a1) * ringR);
      ctx.stroke();
      ctx.setLineDash([]);

      roomColors.forEach((rm, i) => {
        const a = -Math.PI / 2 + (i / 6) * Math.PI * 2;
        const rx = cx + Math.cos(a) * ringR;
        const ry = cy + Math.sin(a) * ringR;
        const fill =
          rm.color === "red"
            ? "rgba(235, 65, 65, 0.45)"
            : rm.color === "blue"
              ? "rgba(65, 145, 245, 0.45)"
              : i === 0
                ? "rgba(245, 205, 120, 0.25)"
                : "rgba(45, 50, 62, 0.7)";
        if (rm.color) {
          drawGlowOrb(ctx, rx, ry, 28, rm.color === "red" ? "#ff5252" : "#4da6ff", 0.35);
        }
        ctx.fillStyle = fill;
        ctx.strokeStyle = i === 0 ? "#ffe29a" : rm.color === "red" ? "#ff7878" : rm.color === "blue" ? "#6ec0ff" : "#5a6274";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(rx, ry, 23, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#f2ede0";
        ctx.font = "bold 10px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(rm.label, rx, ry - 2);
        ctx.font = "10px sans-serif";
        ctx.fillText(rm.color === "red" ? "🔴红" : rm.color === "blue" ? "🔵蓝" : i === 0 ? "待选" : "❓盲区", rx, ry + 11);
      });

      // ===== RIGHT: Room 1 cross-section with hanging iron ball & rotary phone =====
      const ix = 330;
      const iy = 18;
      const iw = W - 348;
      const ih = H - 36;
      ctx.fillStyle = "#181a24";
      ctx.fillRect(ix, iy, iw, ih);
      ctx.strokeStyle = "rgba(210, 185, 140, 0.35)";
      ctx.lineWidth = 2;
      ctx.strokeRect(ix, iy, iw, ih);

      // Floor
      ctx.fillStyle = "#242734";
      ctx.fillRect(ix + 2, iy + ih - 32, iw - 4, 30);

      // Hanging heavy iron ball on chains (drops lower when hp drops!)
      const ballX = ix + iw * 0.44;
      const dropOffset = (2 - state.hp) * 32;
      const ballY = iy + 36 + dropOffset + Math.sin(t * 2.2) * 2;
      ctx.strokeStyle = "#8a92a4";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ballX, iy);
      ctx.lineTo(ballX, ballY - 14);
      ctx.stroke();
      const ballGrad = ctx.createRadialGradient(ballX - 5, ballY - 5, 3, ballX, ballY, 18);
      ballGrad.addColorStop(0, "#8d96a8");
      ballGrad.addColorStop(1, "#252932");
      ctx.fillStyle = ballGrad;
      ctx.beginPath();
      ctx.arc(ballX, ballY, 17, 0, Math.PI * 2);
      ctx.fill();

      // Player seated below the iron ball
      drawPixelSprite(ctx, PLAYER_DOWN, ballX - 24, iy + ih - 72, 3);

      // CRT monitor on right wall
      ctx.fillStyle = "#122624";
      ctx.fillRect(ix + iw - 74, iy + 24, 60, 38);
      ctx.strokeStyle = "#52a898";
      ctx.strokeRect(ix + iw - 74, iy + 24, 60, 38);
      ctx.fillStyle = state.ruleMode === "majority_lives" ? "#9bf5c4" : "#ff8888";
      ctx.font = "bold 10px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(state.ruleMode === "majority_lives" ? "多数存活" : "少数存活", ix + iw - 44, iy + 47);

      // Vintage rotary phone on small desk
      ctx.fillStyle = "#4b3828";
      ctx.fillRect(ix + iw - 66, iy + ih - 48, 48, 18);
      ctx.fillStyle = state.phoneUsed ? "#8a94a0" : "#d94e4e";
      ctx.fillRect(ix + iw - 54, iy + ih - 58, 24, 10);
      ctx.fillStyle = "#ffe8b0";
      ctx.font = "10px sans-serif";
      ctx.fillText(state.phoneUsed ? "已通话" : "📞电话", ix + iw - 42, iy + ih - 12);

      ctx.fillStyle = "#d8cdb8";
      ctx.font = "bold 11px sans-serif";
      ctx.textAlign = "left";
      ctx.fillText("1号密室内景（头顶铁球）", ix + 10, iy + 15);

      drawVignette(ctx, W, H);
      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [state, keenEarUsed]);

  return <canvas ref={ref} width={580} height={224} style={canvasStyle} aria-label="巳蛇少数与多数环形密室与铁球画面" />;
}

// ==================== 5. 地羊 · 《四情扇》地下赌厅与墙边配对机 ====================
const FAN_COLOR: Record<EmotionFan, string> = {
  "喜": "#ff6b6b",
  "怒": "#f5b041",
  "哀": "#5dade2",
  "乐": "#58d68d"
};

export function FourEmotionFanCanvas({
  state,
  pickedIndices,
  partnerId,
  keenEarUsed
}: {
  state: FourEmotionFanState;
  pickedIndices: number[];
  partnerId: string;
  keenEarUsed?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let raf = 0;

    const drawFan = (x: number, y: number, fan: EmotionFan, scale = 1) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      ctx.fillStyle = FAN_COLOR[fan];
      ctx.beginPath();
      ctx.moveTo(0, 8);
      ctx.arc(0, 8, 16, -Math.PI * 0.85, -Math.PI * 0.15);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#f5e6c8";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = "#161212";
      ctx.font = "bold 9px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(fan, 0, 1);
      ctx.restore();
    };

    const draw = (now: number) => {
      const t = now / 1000;
      const W = canvas.width;
      const H = canvas.height;
      ctx.clearRect(0, 0, W, H);

      // Warm underground casino backdrop
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, "#1c1318");
      bg.addColorStop(1, "#120c10");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      drawHangingBulb(ctx, 185, 20, true, t);
      drawHangingBulb(ctx, 465, 20, true, t);

      // Left: 4 NPC seats in underground hall
      const npcSprites = [
        FACTION_NPC_SPRITES.jidao,
        COMPANION_DOWN,
        FACTION_NPC_SPRITES.tiantangkou,
        FACTION_NPC_SPRITES.cat_guild
      ];
      state.traders.forEach((npc, i) => {
        const col = i % 2;
        const row = Math.floor(i / 2);
        const bx = 20 + col * 165;
        const by = 42 + row * 82;
        const selected = npc.id === partnerId;

        ctx.fillStyle = selected ? "rgba(245, 201, 122, 0.16)" : "rgba(255, 255, 255, 0.04)";
        ctx.strokeStyle = selected ? "#f5c97a" : "rgba(212, 182, 124, 0.25)";
        ctx.lineWidth = selected ? 2 : 1;
        ctx.fillRect(bx, by, 152, 72);
        ctx.strokeRect(bx, by, 152, 72);

        drawPixelSprite(ctx, npcSprites[i % npcSprites.length], bx + 8, by + 18, 2.5);
        // Draw their 2 claimed fans
        drawFan(bx + 76, by + 44, npc.claimedFans[0], 0.9);
        drawFan(bx + 114, by + 44, npc.claimedFans[1], 0.9);

        ctx.fillStyle = selected ? "#ffe8b0" : "#dfd5c0";
        ctx.font = "bold 11px sans-serif";
        ctx.textAlign = "left";
        ctx.fillText(npc.name, bx + 54, by + 16);

        if (keenEarUsed && npc.isLiar) {
          ctx.fillStyle = "#ff7878";
          ctx.font = "bold 10px sans-serif";
          ctx.fillText("💧心虚说谎", bx + 98, by + 16);
        }
      });

      // Right wall: Glowing 4-slot Wall Pairing Machine (配对机)
      const mx = 368;
      const my = 38;
      const mw = 194;
      const mh = 160;
      ctx.fillStyle = "#20242e";
      ctx.fillRect(mx, my, mw, mh);
      ctx.strokeStyle = state.lastPairResult?.success ? "#6be5a4" : "#c8a464";
      ctx.lineWidth = 2.5;
      ctx.strokeRect(mx, my, mw, mh);

      ctx.fillStyle = "#ffe8b0";
      ctx.font = "bold 12px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("墙边 · 四情配对机", mx + mw / 2, my + 22);

      // Indicator lamp
      const lampColor = state.lastPairResult
        ? state.lastPairResult.success
          ? "#6be5a4"
          : "#ff5c5c"
        : "#ffd27d";
      drawGlowOrb(ctx, mx + mw / 2, my + 42, 22, lampColor, 0.45);
      ctx.fillStyle = lampColor;
      ctx.beginPath();
      ctx.arc(mx + mw / 2, my + 42, 7, 0, Math.PI * 2);
      ctx.fill();

      // 4 fan sockets
      const partner = state.traders.find(tr => tr.id === partnerId);
      const previewFans: Array<EmotionFan | null> = [
        pickedIndices[0] !== undefined ? state.playerFans[pickedIndices[0]] : null,
        pickedIndices[1] !== undefined ? state.playerFans[pickedIndices[1]] : null,
        partner ? partner.claimedFans[0] : null,
        partner ? partner.claimedFans[1] : null
      ];

      previewFans.forEach((fan, idx) => {
        const sx = mx + 26 + idx * 42;
        const sy = my + 98;
        ctx.fillStyle = "#12151c";
        ctx.fillRect(sx - 14, sy - 24, 32, 42);
        ctx.strokeStyle = "rgba(232, 200, 140, 0.4)";
        ctx.strokeRect(sx - 14, sy - 24, 32, 42);
        if (fan) drawFan(sx + 2, sy + 2, fan, 0.85);
      });

      ctx.fillStyle = "#c8bea7";
      ctx.font = "10px sans-serif";
      ctx.fillText(`剩余配对机会：${state.pairAttemptsLeft}/3 次`, mx + mw / 2, my + 144);

      drawVignette(ctx, W, H);
      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [state, pickedIndices, partnerId, keenEarUsed]);

  return <canvas ref={ref} width={580} height={212} style={canvasStyle} aria-label="地羊四情扇地下赌厅与配对机画面" />;
}
