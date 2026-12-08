"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import type {
  BattleActionEvent,
  BattleSpriteKind,
  BattleUnit,
  TargetScope
} from "@/lib/world/combat-nvn";
import type { WorldAbilityId } from "@/lib/world/types";
import {
  COMPANION_PALETTES,
  COMPANION_RIGHT,
  FACTION_NPC_SPRITES,
  PLAYER_RIGHT,
  PLAYER_RIGHT_STEP,
  ZODIAC_HOST_SPRITES,
  type Sprite
} from "./sprites";

const STAGE_W = 640;
const STAGE_H = 268;
const PIXEL_SCALE = 3; // 16x16 sprite -> 48x48 crisp pixel character

const ABILITY_SHORT: Record<WorldAbilityId, { label: string; color: string }> = {
  origin: { label: "原", color: "#d6a46e" },
  shift: { label: "挪", color: "#88c0f0" },
  craft: { label: "巧", color: "#f0c869" },
  leap: { label: "跃", color: "#79e2c4" },
  verdant: { label: "木", color: "#7ed468" },
  keen_ear: { label: "闻", color: "#ffe382" },
  snatch: { label: "探", color: "#c996f2" },
  blaze: { label: "燃", color: "#ff6b4a" },
  gale: { label: "风", color: "#80f0d8" }
};

// Dedicated crisp 16x16 enemy pixel sprites for battle stage
const ENEMY_BATTLE_SPRITES: Record<string, Sprite> = {
  stalker: {
    w: 16, h: 16,
    colors: { K: "#0b0d12", C: "#232a3a", c: "#161b26", E: "#ff5c6c", G: "#5a6b8c", W: "#9cb2d6" },
    rows: [
      "....KKKKKKKK....",
      "...KCCCCCCCCK...",
      "..KCCGGGGGGCCK..",
      "..KCCKECCEKCCK..",
      "..KCCCCCCCCCCK..",
      "...KCCcCCcCCK...",
      "..KCCCCCCCCCCK..",
      ".KCCcCCCCCCcCCK.",
      ".KCCcCCWWCCcCCK.",
      "..KCCccccccCCK..",
      "..KCCCCCCCCCCK..",
      "...KCCc..cCCK...",
      "...KCc....cCK...",
      "..KCc......cCK..",
      "..KK........KK..",
      "................"
    ]
  },
  golem: {
    w: 16, h: 16,
    colors: { K: "#120e0c", M: "#8a5a44", m: "#5c392a", L: "#b88262", E: "#ff8c3a", S: "#6e6a64", s: "#46433e" },
    rows: [
      "...KKKKKKKKKK...",
      "..KLLLLLLLLLLK..",
      "..KMMKKEEKMMMK..",
      "..KMMMMMMMMMMK..",
      ".KKSSSSSSSSSSKK.",
      "KLMMSSSEESSSMMMK",
      "KMMMSSSSSSSSMMMK",
      "KmmmSSSSSSSSmmmK",
      ".KKMssssssssMKK.",
      "..KMMMMMMMMMMK..",
      "..KMMmMMMMmMMK..",
      "..KSSs....sSSK..",
      "..KSSs....sSSK..",
      "..KMMm....mMMK..",
      ".KKKKK....KKKKK.",
      "................"
    ]
  },
  drone: {
    w: 16, h: 16,
    colors: { K: "#0e1217", S: "#7a8a9c", L: "#b5c6d8", d: "#424d59", E: "#52e0ff", R: "#ff5c5c" },
    rows: [
      "................",
      ".....KKKKKK.....",
      "...KKLLLLLLKK...",
      "..KLLSSSSSSLLK..",
      ".KLSSKKEEKSSSLK.",
      ".KSSSKEEEKSSSK..",
      ".KSSSKKEEKSSSK..",
      "..KddSSSSSSddK..",
      "...KKddddddKK...",
      "....KR....RK....",
      "...K.K....K.K...",
      "................",
      "................",
      "................",
      "................",
      "................"
    ]
  },
  eel: {
    w: 16, h: 16,
    colors: { K: "#0b121c", B: "#2a5d8a", b: "#193a59", L: "#62b5e6", Y: "#fff078", E: "#ffef5c" },
    rows: [
      ".....KKKKKK.....",
      "...KKLLLLLLKK...",
      "..KLLBBBBBBLLK..",
      "..KBBEYBBEBBBK..",
      "..KBBBBBBBBbbK..",
      "...KBBYYYYbbK...",
      "....KBBBBbbK....",
      "...KLLBBBBbbK...",
      "..KLBBYYYYBbbK..",
      "..KBBBBBBBBbbK..",
      "...KbbBBBBBBK...",
      "....KbbBBYYK....",
      ".....KbbBBK.....",
      "......KbbK......",
      ".......KK.......",
      "................"
    ]
  },
  guard: {
    w: 16, h: 16,
    colors: { K: "#14100a", G: "#e8be5a", g: "#a87e2d", W: "#fff0c4", C: "#2e241b", c: "#4d3c2b", E: "#ff5252" },
    rows: [
      "....KKKKKKKK....",
      "...KGGGGGGGGK...",
      "..KGWGGGGGGWGK..",
      "..KGGKEGGKEGGK..",
      "..KGGGGGGGGGGK..",
      "...KggGGGGggK...",
      "..KCCCCCCCCCCK..",
      ".KCCCGGGGGGCCCK.",
      ".KCCcGGWWGGcCCK.",
      "..KCCccccccCCK..",
      "..KCCCCCCCCCCK..",
      "...KCCc..cCCK...",
      "...KGGg..gGGK...",
      "...KCCc..cCCK...",
      "...KKKK..KKKK...",
      "................"
    ]
  },
  qiao: {
    w: 16, h: 16,
    colors: { K: "#120e0e", H: "#2c221e", h: "#4a3830", S: "#f4d2b0", s: "#cc9f78", E: "#1a1414", C: "#b5483a", c: "#7a2c22", W: "#f0e4d2", P: "#242830" },
    rows: [
      "...KKKKKKKKKK...",
      "..KHHHHHHHHHHK..",
      "..KHhhhhhhhhHK..",
      "..KSSSSSSSSSSK..",
      "..KSSESSSSESsK..",
      "..KSSSSSSSSSsK..",
      "...KWWWWWWWWK...",
      "..KCCCCCCCCCCK..",
      ".KCCCWWWWWWCCCK.",
      ".KCCcCCCCCCcCCK.",
      "..KCCccccccCCK..",
      "...KCCCCCCCCK...",
      "...KPPP..PPPK...",
      "...KPPP..PPPK...",
      "...KKKK..KKKK...",
      "................"
    ]
  }
};

function getSpriteForUnit(unit: BattleUnit, stepFrame: boolean): { sprite: Sprite; palette?: Record<string, string> } {
  const kind: BattleSpriteKind = unit.spriteKind;
  if (kind === "player") return { sprite: stepFrame ? PLAYER_RIGHT_STEP : PLAYER_RIGHT };
  if (kind === "partner" || kind === "coop_ally") {
    const pal = COMPANION_PALETTES[(unit.paletteIndex ?? 0) % COMPANION_PALETTES.length];
    return { sprite: COMPANION_RIGHT, palette: pal };
  }
  if (kind === "jidao") return { sprite: FACTION_NPC_SPRITES.jidao };
  if (kind === "tiantangkou") return { sprite: FACTION_NPC_SPRITES.tiantangkou };
  if (kind === "cat_guild") return { sprite: FACTION_NPC_SPRITES.cat_guild };
  if (kind === "horse") return { sprite: ZODIAC_HOST_SPRITES["rainport:di_horse"] };
  if (kind === "tian_horse") return { sprite: ZODIAC_HOST_SPRITES["mistport:tian_horse"] };
  if (kind === "goat") return { sprite: ZODIAC_HOST_SPRITES["rustyard:tian_goat"] };
  return { sprite: ENEMY_BATTLE_SPRITES[kind] ?? ENEMY_BATTLE_SPRITES.stalker };
}

function drawPixelSprite(
  ctx: CanvasRenderingContext2D,
  sprite: Sprite,
  cx: number,
  bottomY: number,
  scale: number,
  flipX: boolean,
  paletteOverride?: Record<string, string>,
  alpha = 1,
  tintWhite = false
) {
  const w = sprite.w * scale;
  const h = sprite.h * scale;
  const x0 = Math.round(cx - w / 2);
  const y0 = Math.round(bottomY - h);
  const colors = paletteOverride ?? sprite.colors;
  ctx.save();
  ctx.globalAlpha = alpha;
  for (let r = 0; r < sprite.h; r++) {
    const row = sprite.rows[r];
    for (let c = 0; c < sprite.w; c++) {
      const ch = row[c];
      if (ch === "." || !ch) continue;
      const col = tintWhite ? "#ffffff" : colors[ch];
      if (!col) continue;
      ctx.fillStyle = col;
      const drawCol = flipX ? sprite.w - 1 - c : c;
      ctx.fillRect(x0 + drawCol * scale, y0 + r * scale, scale, scale);
    }
  }
  ctx.restore();
}

function unitBasePos(unit: BattleUnit, countOnSide: number): { x: number; y: number } {
  const slot = unit.slot;
  const yTable = countOnSide === 1
    ? [172]
    : countOnSide === 2
      ? [136, 206]
      : [112, 168, 222];
  const y = yTable[Math.min(slot, yTable.length - 1)] ?? 168;
  if (unit.side === "ally") {
    const xOffsets = countOnSide === 3 ? [118, 168, 128] : [132, 174];
    return { x: xOffsets[slot % xOffsets.length], y };
  }
  const xOffsets = countOnSide === 3 ? [512, 464, 522] : [492, 454];
  return { x: xOffsets[slot % xOffsets.length], y };
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
}

function drawArenaBackdrop(
  ctx: CanvasRenderingContext2D,
  theme: "oldcity" | "rustyard" | "rainport" | "duel" | "prison",
  frame: number
) {
  const horizonY = 104;

  // 1. Sky gradient tuned to story region
  const grad = ctx.createLinearGradient(0, 0, 0, STAGE_H);
  if (theme === "rustyard") {
    grad.addColorStop(0, "#1d0d0f");
    grad.addColorStop(0.42, "#421a16");
    grad.addColorStop(0.65, "#281412");
    grad.addColorStop(1, "#160d0c");
  } else if (theme === "rainport") {
    grad.addColorStop(0, "#09131e");
    grad.addColorStop(0.42, "#172d42");
    grad.addColorStop(0.65, "#11202e");
    grad.addColorStop(1, "#0a1118");
  } else if (theme === "duel") {
    grad.addColorStop(0, "#120c1c");
    grad.addColorStop(0.42, "#2c1e3a");
    grad.addColorStop(0.65, "#221826");
    grad.addColorStop(1, "#130e17");
  } else if (theme === "prison") {
    grad.addColorStop(0, "#0f1116");
    grad.addColorStop(0.42, "#22252e");
    grad.addColorStop(0.65, "#1d1d22");
    grad.addColorStop(1, "#121215");
  } else {
    // oldcity: moonlit old station & twilight ruins
    grad.addColorStop(0, "#0c141a");
    grad.addColorStop(0.42, "#1f2e33");
    grad.addColorStop(0.65, "#1c2422");
    grad.addColorStop(1, "#121715");
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, STAGE_W, STAGE_H);

  ctx.save();

  // 2. Story-specific skyline, architecture & landmarks!
  if (theme === "oldcity") {
    // Pale twilight moon
    ctx.fillStyle = "rgba(255,238,185,0.12)";
    ctx.beginPath(); ctx.arc(490, 44, 34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(255,244,208,0.62)";
    ctx.beginPath(); ctx.arc(490, 44, 15, 0, Math.PI * 2); ctx.fill();

    // Distant old city buildings silhouette
    ctx.fillStyle = "#121c20";
    const bldgs = [[10, 56, 48], [62, 42, 42], [110, 62, 54], [180, 48, 38], [390, 50, 46], [442, 60, 40], [520, 44, 52], [578, 58, 56]];
    for (const [bx, by, bw] of bldgs) {
      ctx.fillRect(bx, by, bw, horizonY - by);
      // Warm lit apartment windows
      ctx.fillStyle = "rgba(255,216,132,0.38)";
      for (let wy = by + 8; wy < horizonY - 10; wy += 12) {
        for (let wx = bx + 6; wx < bx + bw - 8; wx += 10) {
          if ((wx + wy) % 3 !== 0) ctx.fillRect(wx, wy, 4, 5);
        }
      }
      ctx.fillStyle = "#121c20";
    }

    // Old Train Station Canopy & Pillars in midground
    ctx.fillStyle = "#1d2626";
    ctx.fillRect(216, 44, 174, 10);
    ctx.fillStyle = "#2b3736";
    ctx.fillRect(210, 40, 186, 6);
    ctx.fillRect(232, 54, 8, horizonY - 54);
    ctx.fillRect(366, 54, 8, horizonY - 54);
    // Warm Station Streetlamps with soft halo
    for (const lx of [148, 456]) {
      ctx.fillStyle = "#2c2824";
      ctx.fillRect(lx, 54, 4, horizonY - 54);
      ctx.fillRect(lx - 4, 54, 12, 3);
      const glow = 0.22 + Math.sin(frame * 0.06 + lx) * 0.04;
      ctx.fillStyle = `rgba(255,218,130,${glow})`;
      ctx.beginPath(); ctx.arc(lx + 2, 60, 22, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fff2c2";
      ctx.fillRect(lx - 1, 57, 6, 5);
    }

    // Cobble station platform floor + abandoned rail tracks
    ctx.fillStyle = "#19201e";
    ctx.fillRect(0, horizonY, STAGE_W, STAGE_H - horizonY);
    ctx.fillStyle = "#2b3330";
    ctx.fillRect(0, horizonY, STAGE_W, 6);
    // Yellow platform warning line
    ctx.fillStyle = "rgba(218,176,82,0.35)";
    ctx.fillRect(0, horizonY + 14, STAGE_W, 3);
    // Subtle cobble lines
    ctx.strokeStyle = "rgba(170,196,184,0.1)";
    for (let i = 1; i <= 5; i++) {
      const y = horizonY + Math.pow(i / 5, 1.3) * (STAGE_H - horizonY);
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(STAGE_W, y); ctx.stroke();
    }
  } else if (theme === "rustyard") {
    // Crimson foundry sky glow
    ctx.fillStyle = "rgba(255,96,52,0.16)";
    ctx.beginPath(); ctx.arc(320, 94, 150, Math.PI, 0); ctx.fill();

    // Sawtooth industrial warehouse roofs & smokestacks
    ctx.fillStyle = "#210f0f";
    for (let x = 0; x < STAGE_W; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, horizonY);
      ctx.lineTo(x, 62);
      ctx.lineTo(x + 44, 44);
      ctx.lineTo(x + 64, 62);
      ctx.lineTo(x + 64, horizonY);
      ctx.closePath();
      ctx.fill();
    }
    // Tall chimneys + furnace vents
    ctx.fillStyle = "#180b0b";
    ctx.fillRect(88, 18, 16, horizonY - 18);
    ctx.fillRect(512, 22, 18, horizonY - 22);
    // Overhead crane girder & hanging chain
    ctx.fillStyle = "#2b1614";
    ctx.fillRect(0, 26, STAGE_W, 6);
    ctx.fillStyle = "#3d221e";
    ctx.fillRect(306, 32, 3, 38);
    ctx.fillRect(300, 68, 15, 6);

    // Chain-link fence along horizon
    ctx.strokeStyle = "rgba(180,108,82,0.28)";
    ctx.lineWidth = 1;
    for (let x = 0; x < STAGE_W; x += 14) {
      ctx.beginPath(); ctx.moveTo(x, horizonY - 22); ctx.lineTo(x + 12, horizonY); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + 12, horizonY - 22); ctx.lineTo(x, horizonY); ctx.stroke();
    }
    // Rusted steel plate floor
    ctx.fillStyle = "#211211";
    ctx.fillRect(0, horizonY, STAGE_W, STAGE_H - horizonY);
    ctx.fillStyle = "#3a1e1a";
    ctx.fillRect(0, horizonY, STAGE_W, 5);
    ctx.strokeStyle = "rgba(255,132,88,0.14)";
    for (let i = 1; i <= 5; i++) {
      const y = horizonY + Math.pow(i / 5, 1.3) * (STAGE_H - horizonY);
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(STAGE_W, y); ctx.stroke();
    }
  } else if (theme === "rainport") {
    // Occasional distant storm lightning pulse
    if (frame % 220 < 5) {
      ctx.fillStyle = "rgba(175,220,255,0.14)";
      ctx.fillRect(0, 0, STAGE_W, horizonY);
    }
    // Elevated viaduct bridge & piers in background
    ctx.fillStyle = "#102030";
    ctx.fillRect(0, 56, STAGE_W, 10);
    for (let px = 44; px < STAGE_W; px += 120) {
      ctx.fillRect(px, 66, 16, horizonY - 66);
    }
    // Shipping containers silhouette
    ctx.fillStyle = "#162a3a";
    ctx.fillRect(68, 72, 76, 32);
    ctx.fillStyle = "#1d364a";
    ctx.fillRect(470, 68, 86, 36);

    // Iconic Giant Yellow Door ("沉雨黄门") monument in center!
    ctx.fillStyle = "#6e5518";
    ctx.fillRect(284, 34, 72, 70);
    ctx.fillStyle = "#c9a038";
    ctx.fillRect(290, 40, 60, 64);
    ctx.fillStyle = "#152430";
    ctx.fillRect(298, 48, 44, 56);
    ctx.fillStyle = "rgba(255,218,108,0.22)";
    ctx.beginPath(); ctx.arc(320, 74, 42, 0, Math.PI * 2); ctx.fill();

    // Wet rain-slicked dock floor with yellow & cyan reflections
    ctx.fillStyle = "#0e1924";
    ctx.fillRect(0, horizonY, STAGE_W, STAGE_H - horizonY);
    ctx.fillStyle = "#1b2f40";
    ctx.fillRect(0, horizonY, STAGE_W, 5);
    ctx.fillStyle = "rgba(230,188,80,0.12)";
    ctx.fillRect(288, horizonY + 8, 64, STAGE_H - horizonY - 12);
    ctx.strokeStyle = "rgba(120,196,240,0.14)";
    for (let i = 1; i <= 5; i++) {
      const y = horizonY + Math.pow(i / 5, 1.3) * (STAGE_H - horizonY);
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(STAGE_W, y); ctx.stroke();
    }
  } else if (theme === "prison") {
    // Abandoned Cat Squad Prison Yard: concrete walls, watchtower, iron bars & sweeping spotlight
    ctx.fillStyle = "#181a20";
    ctx.fillRect(0, 42, STAGE_W, horizonY - 42);
    // Watchtower silhouette
    ctx.fillStyle = "#111318";
    ctx.fillRect(496, 14, 48, horizonY - 14);
    ctx.fillStyle = "#2b2f3a";
    ctx.fillRect(490, 26, 60, 8);
    // Sweeping searchlight beam
    const beamX = 240 + Math.sin(frame * 0.025) * 140;
    ctx.fillStyle = "rgba(255,244,200,0.08)";
    ctx.beginPath();
    ctx.moveTo(516, 30);
    ctx.lineTo(beamX - 48, STAGE_H);
    ctx.lineTo(beamX + 48, STAGE_H);
    ctx.closePath();
    ctx.fill();

    // Cell block barred windows
    for (let wx = 44; wx < 440; wx += 92) {
      ctx.fillStyle = "#0d0f14";
      ctx.fillRect(wx, 58, 42, 24);
      ctx.fillStyle = "#484e5c";
      for (let bx = wx + 7; bx < wx + 40; bx += 8) ctx.fillRect(bx, 58, 2, 24);
    }
    // Concrete prison yard floor + cracked court lines
    ctx.fillStyle = "#1d1e24";
    ctx.fillRect(0, horizonY, STAGE_W, STAGE_H - horizonY);
    ctx.fillStyle = "#323540";
    ctx.fillRect(0, horizonY, STAGE_W, 5);
    ctx.strokeStyle = "rgba(200,186,230,0.12)";
    ctx.beginPath(); ctx.ellipse(STAGE_W / 2, 178, 120, 36, 0, 0, Math.PI * 2); ctx.stroke();
  } else {
    // duel: Celestial Zodiac Altar (天级高台 / 终焉祭坛)
    // Golden eclipse halo
    ctx.fillStyle = "rgba(255,212,108,0.14)";
    ctx.beginPath(); ctx.arc(STAGE_W / 2, 56, 56, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#140e1f";
    ctx.beginPath(); ctx.arc(STAGE_W / 2, 56, 26, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(255,222,128,0.72)";
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(STAGE_W / 2, 56, 27, 0, Math.PI * 2); ctx.stroke();

    // Twelve broken stone obelisks along the horizon
    for (let i = 0; i < 12; i++) {
      const px = 22 + i * 52;
      const ph = 30 + ((i * 19) % 28);
      ctx.fillStyle = "#22192e";
      ctx.fillRect(px, horizonY - ph, 14, ph);
      ctx.fillStyle = "rgba(255,216,120,0.28)";
      ctx.fillRect(px + 5, horizonY - ph + 6, 4, 10);
    }

    // Cracked marble altar floor + glowing golden magic circle
    ctx.fillStyle = "#1a1322";
    ctx.fillRect(0, horizonY, STAGE_W, STAGE_H - horizonY);
    ctx.fillStyle = "#382a45";
    ctx.fillRect(0, horizonY, STAGE_W, 5);
    ctx.strokeStyle = "rgba(255,214,112,0.22)";
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(STAGE_W / 2, 178, 176, 48, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(STAGE_W / 2, 178, 118, 30, 0, 0, Math.PI * 2); ctx.stroke();
  }

  // 3. Ambient weather / particles
  if (theme === "rainport") {
    ctx.strokeStyle = "rgba(140,210,255,0.28)";
    ctx.lineWidth = 1;
    for (let i = 0; i < 32; i++) {
      const rx = ((i * 73 + frame * 3) % (STAGE_W + 40)) - 20;
      const ry = ((i * 47 + frame * 8) % STAGE_H);
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 4, ry + 12);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = theme === "rustyard" ? "rgba(255,126,64,0.45)" : theme === "duel" ? "rgba(255,224,132,0.38)" : "rgba(255,232,160,0.28)";
    for (let i = 0; i < 18; i++) {
      const px = (i * 97 + Math.sin(frame * 0.02 + i) * 18 + STAGE_W) % STAGE_W;
      const py = (STAGE_H - ((i * 41 + frame * 0.65) % STAGE_H));
      ctx.fillRect(Math.round(px), Math.round(py), 2, 2);
    }
  }
  ctx.restore();
}

export function WorldBattleCanvas({
  units,
  activeUnitId,
  selectedTargetId,
  previewScope,
  regionTheme,
  lastEvent,
  onSelectEnemy
}: {
  units: BattleUnit[];
  activeUnitId: string;
  selectedTargetId: string;
  previewScope: TargetScope;
  regionTheme: "oldcity" | "rustyard" | "rainport" | "duel" | "prison";
  lastEvent: BattleActionEvent | null;
  onSelectEnemy: (enemyId: string) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef({ units, activeUnitId, selectedTargetId, previewScope, regionTheme, lastEvent });
  const animEventRef = useRef<BattleActionEvent | null>(null);
  const lastSeqRef = useRef(0);
  // GSAP-driven cinematic camera & impact rig (zoom, pan, hit-stop flash, dim, shake, progress)
  const rigRef = useRef({ zoom: 1, panX: 0, panY: 0, shake: 0, flash: 0, dim: 0, progress: 1 });
  const tlRef = useRef<gsap.core.Timeline | null>(null);

  useEffect(() => {
    stateRef.current = { units, activeUnitId, selectedTargetId, previewScope, regionTheme, lastEvent };
    if (lastEvent && lastEvent.seq !== lastSeqRef.current) {
      lastSeqRef.current = lastEvent.seq;
      animEventRef.current = lastEvent;
      tlRef.current?.kill();

      const rig = rigRef.current;
      rig.progress = 0;
      rig.zoom = 1;
      rig.panX = 0;
      rig.panY = 0;
      rig.shake = 0;
      rig.flash = 0;
      rig.dim = 0;

      const isUlt = Boolean(lastEvent.isUltimate);
      const isHeavy =
        isUlt ||
        lastEvent.animKind === "blaze_nova" ||
        lastEvent.animKind === "shift_boulder" ||
        lastEvent.animKind === "leap_blink" ||
        lastEvent.animKind === "enemy_heavy";
      const targetPanX = lastEvent.actorId.startsWith("enemy") ? 28 : -28;
      const totalDur = isUlt ? 0.96 : isHeavy ? 0.72 : 0.64;

      const tl = gsap.timeline({
        onComplete: () => {
          animEventRef.current = null;
          rig.zoom = 1;
          rig.panX = 0;
          rig.panY = 0;
          rig.shake = 0;
          rig.flash = 0;
          rig.dim = 0;
          rig.progress = 1;
        }
      });

      tl.to(rig, { progress: 1, duration: totalDur, ease: "none" }, 0);

      if (isUlt) {
        tl.to(rig, { zoom: 1.12, panX: -targetPanX * 0.6, dim: 0.52, duration: 0.22, ease: "power3.out" }, 0)
          .to(rig, { panX: targetPanX, flash: 0.45, shake: 9, duration: 0.14, ease: "power2.in" }, 0.24)
          .to(rig, { flash: 0, shake: 0, duration: 0.34, ease: "power3.out" }, 0.38)
          .to(rig, { zoom: 1, panX: 0, panY: 0, dim: 0, duration: 0.32, ease: "power2.inOut" }, 0.64);
      } else if (isHeavy) {
        tl.to(rig, { zoom: 1.07, panX: targetPanX * 0.7, dim: 0.2, duration: 0.2, ease: "power2.out" }, 0)
          .to(rig, { flash: 0.26, shake: 6, duration: 0.08, ease: "power1.in" }, 0.2)
          .to(rig, { flash: 0, shake: 0, duration: 0.26, ease: "power3.out" }, 0.28)
          .to(rig, { zoom: 1, panX: 0, dim: 0, duration: 0.24, ease: "back.out(1.2)" }, 0.48);
      } else {
        tl.to(rig, { zoom: 1.035, panX: targetPanX * 0.35, duration: 0.18, ease: "power2.out" }, 0)
          .to(rig, { shake: 2.5, duration: 0.06 }, 0.2)
          .to(rig, { shake: 0, duration: 0.18, ease: "power2.out" }, 0.26)
          .to(rig, { zoom: 1, panX: 0, duration: 0.22, ease: "power2.out" }, 0.4);
      }

      tlRef.current = tl;
    }
  }, [units, activeUnitId, selectedTargetId, previewScope, regionTheme, lastEvent]);

  useEffect(() => () => { tlRef.current?.kill(); }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;

    let raf = 0;
    let frame = 0;

    const render = () => {
      frame += 1;
      const { units: curUnits, activeUnitId: curActive, selectedTargetId: curTarget, previewScope: scope, regionTheme: theme } = stateRef.current;
      const rig = rigRef.current;
      const animEv = animEventRef.current;
      const progress = animEv ? rig.progress : 1;
      const anim = animEv && progress < 1 ? { event: animEv } : null;

      // GSAP-driven damped camera shake + zoom + pan
      const shakeX = rig.shake > 0.1 ? Math.round((Math.random() - 0.5) * rig.shake * 2) : 0;
      const shakeY = rig.shake > 0.1 ? Math.round((Math.random() - 0.5) * rig.shake * 2) : 0;

      ctx.save();
      ctx.translate(STAGE_W / 2 + rig.panX + shakeX, STAGE_H / 2 + rig.panY + shakeY);
      ctx.scale(rig.zoom, rig.zoom);
      ctx.translate(-STAGE_W / 2, -STAGE_H / 2);
      drawArenaBackdrop(ctx, theme, frame);

      if (rig.dim > 0.01) {
        ctx.fillStyle = `rgba(5, 7, 12, ${rig.dim})`;
        ctx.fillRect(0, 0, STAGE_W, STAGE_H);
      }

      const allies = curUnits.filter(u => u.side === "ally").sort((a, b) => a.slot - b.slot);
      const enemies = curUnits.filter(u => u.side === "enemy").sort((a, b) => a.slot - b.slot);

      // Compute preview blast/AoE highlight targets
      const aliveEnemies = enemies.filter(e => e.hp > 0);
      const highlightedTargets = new Set<string>();
      if (scope === "aoe_enemy") {
        aliveEnemies.forEach(e => highlightedTargets.add(e.id));
      } else if (scope === "blast") {
        const idx = aliveEnemies.findIndex(e => e.id === curTarget);
        if (idx >= 0) {
          highlightedTargets.add(aliveEnemies[idx].id);
          if (idx > 0) highlightedTargets.add(aliveEnemies[idx - 1].id);
          if (idx < aliveEnemies.length - 1) highlightedTargets.add(aliveEnemies[idx + 1].id);
        }
      } else if (scope === "single") {
        highlightedTargets.add(curTarget);
      }

      const posMap = new Map<string, { x: number; y: number }>();
      for (const a of allies) posMap.set(a.id, unitBasePos(a, allies.length));
      for (const e of enemies) posMap.set(e.id, unitBasePos(e, enemies.length));

      // Draw each unit (sorted by Y for proper 2.5D depth)
      const ordered = [...curUnits].sort((a, b) => (posMap.get(a.id)?.y ?? 0) - (posMap.get(b.id)?.y ?? 0));

      for (const u of ordered) {
        const base = posMap.get(u.id);
        if (!base) continue;
        const dead = u.hp <= 0;
        let x = base.x;
        let y = base.y;
        const bob = dead ? 0 : Math.sin(frame * 0.08 + u.slot * 1.7) * 2.2;
        let hitFlash = false;
        const ghostAlpha = dead ? 0.25 : 1;

        // Per-skill motion choreography!
        if (anim && !dead) {
          const ev = anim.event;
          const isActor = ev.actorId === u.id;
          const isTarget = ev.targetIds.includes(u.id);
          const firstTargetPos = ev.targetIds[0] ? posMap.get(ev.targetIds[0]) : null;

          if (isActor && firstTargetPos) {
            const k = ev.animKind;
            if (k === "basic_slash" || k === "partner_skill" || k === "enemy_strike" || k === "enemy_heavy") {
              // Dash toward target, strike, dash back
              const dashT = progress < 0.4 ? easeOutCubic(progress / 0.4) : Math.max(0, 1 - easeOutCubic((progress - 0.5) / 0.45));
              const stopX = u.side === "ally" ? firstTargetPos.x - 58 : firstTargetPos.x + 58;
              x = base.x + (stopX - base.x) * dashT;
              y = base.y + (firstTargetPos.y - base.y) * dashT;
            } else if (k === "leap_blink") {
              // Teleport behind target with cyan afterimages!
              if (progress > 0.15 && progress < 0.72) {
                for (let g = 1; g <= 3; g++) {
                  const gx = base.x + (firstTargetPos.x + 36 - base.x) * (g / 4);
                  const { sprite, palette } = getSpriteForUnit(u, true);
                  drawPixelSprite(ctx, sprite, gx, base.y, PIXEL_SCALE, false, palette, 0.22);
                }
                x = firstTargetPos.x + 36;
                y = firstTargetPos.y;
              }
            } else if (k === "blaze_nova" || k === "shift_boulder" || k === "ultimate_burst") {
              // Dramatic hop & cast lunge
              const hop = Math.sin(progress * Math.PI) * 16;
              y -= hop;
              x += (u.side === "ally" ? 1 : -1) * Math.sin(progress * Math.PI) * 22;
            } else if (k === "origin_shield" || k === "verdant_vine" || k === "keen_sonar" || k === "craft_turret") {
              y -= Math.sin(progress * Math.PI) * 8;
            }
          }

          if (isTarget && !isActor && progress > 0.3 && progress < 0.7) {
            const offensive = ev.animKind !== "origin_shield" && ev.animKind !== "verdant_vine" && ev.animKind !== "consumable";
            if (offensive) {
              hitFlash = Math.floor(frame / 2) % 2 === 0;
              const knock = Math.sin(((progress - 0.3) / 0.4) * Math.PI) * 11;
              x += u.side === "enemy" ? knock : -knock;
            }
          }
        }

        // Ground shadow
        ctx.fillStyle = "rgba(0,0,0,0.42)";
        ctx.beginPath();
        ctx.ellipse(x, y + 2, 22, 7, 0, 0, Math.PI * 2);
        ctx.fill();

        // Active turn glowing floor ring
        if (!dead && u.id === curActive) {
          ctx.save();
          ctx.strokeStyle = u.side === "ally" ? "#79e2c4" : "#ff6b6b";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(x, y + 2, 27 + Math.sin(frame * 0.14) * 2, 9, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // Target lock-on reticle for enemies
        if (!dead && u.side === "enemy" && highlightedTargets.has(u.id)) {
          const isPrimary = u.id === curTarget;
          ctx.save();
          ctx.strokeStyle = isPrimary ? "#ff5252" : "#ffba52";
          ctx.lineWidth = isPrimary ? 2.2 : 1.5;
          const r = (isPrimary ? 28 : 23) + Math.sin(frame * 0.16) * 2;
          ctx.beginPath();
          ctx.arc(x, y - 24, r, 0, Math.PI * 2);
          ctx.stroke();
          if (isPrimary) {
            // Crosshair ticks
            ctx.beginPath();
            ctx.moveTo(x - r - 5, y - 24); ctx.lineTo(x - r + 4, y - 24);
            ctx.moveTo(x + r - 4, y - 24); ctx.lineTo(x + r + 5, y - 24);
            ctx.moveTo(x, y - 24 - r - 5); ctx.lineTo(x, y - 24 - r + 4);
            ctx.moveTo(x, y - 24 + r - 4); ctx.lineTo(x, y - 24 + r + 5);
            ctx.stroke();
          }
          ctx.restore();
        }

        // Draw crisp hand-drawn pixel character!
        const { sprite, palette } = getSpriteForUnit(u, anim?.event.actorId === u.id && progress < 0.5);
        const flipX = u.side === "enemy" && (u.spriteKind === "player" || u.spriteKind === "partner");
        drawPixelSprite(ctx, sprite, x, y + bob, PIXEL_SCALE, flipX, palette, ghostAlpha, hitFlash);

        // Shield aura bubble if unit has shield
        if (!dead && u.shield > 0) {
          ctx.save();
          ctx.strokeStyle = "rgba(120,210,255,0.65)";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(x, y - 24, 27, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // Overhead UI: Name, Weakness badges (enemies), Toughness bar, HP bar
        if (!dead) {
          const barW = 58;
          const barX = Math.round(x - barW / 2);
          const barY = Math.round(y - 60);

          // Nameplate
          ctx.font = "bold 10px sans-serif";
          ctx.textAlign = "center";
          ctx.fillStyle = u.side === "ally" ? "#e9f6ef" : u.enraged ? "#ff9b70" : "#f5dec0";
          ctx.fillText(u.name.length > 7 ? `${u.name.slice(0, 7)}…` : u.name, x, barY - (u.side === "enemy" ? 13 : 4));

          // Enemy Weakness icons + White Toughness bar
          if (u.side === "enemy") {
            const wList = u.weaknesses.slice(0, 4);
            const totalW = wList.length * 14;
            wList.forEach((wId, wi) => {
              const meta = ABILITY_SHORT[wId];
              const wx = x - totalW / 2 + wi * 14 + 7;
              ctx.fillStyle = "rgba(12,16,18,0.85)";
              ctx.fillRect(wx - 6, barY - 12, 12, 10);
              ctx.fillStyle = meta.color;
              ctx.font = "bold 8px sans-serif";
              ctx.fillText(meta.label, wx, barY - 4);
            });

            // White Toughness bar
            ctx.fillStyle = "rgba(0,0,0,0.65)";
            ctx.fillRect(barX, barY, barW, 3);
            ctx.fillStyle = u.stunned ? "#778899" : "#f4f6fa";
            ctx.fillRect(barX, barY, Math.round(barW * (u.toughness / Math.max(1, u.maxToughness))), 3);
          }

          // HP bar
          const hpY = u.side === "enemy" ? barY + 4 : barY;
          ctx.fillStyle = "rgba(0,0,0,0.72)";
          ctx.fillRect(barX, hpY, barW, 5);
          ctx.fillStyle = u.side === "ally" ? "#4ad89d" : "#eb5757";
          ctx.fillRect(barX, hpY, Math.round(barW * (u.hp / Math.max(1, u.maxHp))), 5);
          if (u.shield > 0) {
            ctx.fillStyle = "#6cc8ff";
            ctx.fillRect(barX, hpY, Math.round(barW * Math.min(1, u.shield / Math.max(1, u.maxHp))), 2);
          }
        }
      }

      // ================= SKILL VFX OVERLAYS =================
      if (anim) {
        const ev = anim.event;
        const k = ev.animKind;
        const actorPos = posMap.get(ev.actorId) ?? { x: 160, y: 160 };
        const tPositions = ev.targetIds.map(id => posMap.get(id)).filter((p): p is { x: number; y: number } => Boolean(p));

        ctx.save();
        if (k === "basic_slash" || k === "partner_skill" || k === "enemy_strike" || k === "enemy_heavy") {
          if (progress > 0.28 && progress < 0.78) {
            const st = (progress - 0.28) / 0.5;
            for (const tp of tPositions) {
              ctx.strokeStyle = k === "enemy_heavy" ? "#ff5252" : k === "partner_skill" ? "#79e2c4" : "#ffe082";
              ctx.lineWidth = k === "enemy_heavy" ? 5 : 3.5;
              ctx.beginPath();
              ctx.arc(tp.x, tp.y - 24, 24 + st * 14, -Math.PI * 0.75, Math.PI * 0.25);
              ctx.stroke();
            }
          }
        } else if (k === "blaze_nova" || k === "ultimate_burst") {
          for (const tp of tPositions) {
            const r = easeOutCubic(progress) * (k === "ultimate_burst" ? 68 : 54);
            const alpha = Math.max(0, 1 - progress);
            ctx.fillStyle = k === "ultimate_burst" ? `rgba(255,214,102,${alpha * 0.45})` : `rgba(255,96,48,${alpha * 0.5})`;
            ctx.beginPath();
            ctx.arc(tp.x, tp.y - 24, r, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = `rgba(255,235,140,${alpha})`;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(tp.x, tp.y - 24, r * 0.72, 0, Math.PI * 2);
            ctx.stroke();
          }
        } else if (k === "shift_boulder") {
          // Falling glowing boulders from top
          const drop = easeOutCubic(Math.min(1, progress * 1.6));
          for (const tp of tPositions) {
            const by = -20 + (tp.y - 22 + 20) * drop;
            ctx.fillStyle = "#88c0f0";
            ctx.fillRect(tp.x - 14, by - 14, 28, 24);
            ctx.fillStyle = "#d8f0ff";
            ctx.fillRect(tp.x - 10, by - 10, 12, 8);
            if (progress > 0.55) {
              ctx.strokeStyle = `rgba(180,225,255,${1 - progress})`;
              ctx.lineWidth = 2.5;
              ctx.beginPath();
              ctx.ellipse(tp.x, tp.y, (progress - 0.55) * 110, (progress - 0.55) * 32, 0, 0, Math.PI * 2);
              ctx.stroke();
            }
          }
        } else if (k === "craft_turret") {
          // Rapid golden bolts flying from ally to every enemy
          for (const tp of tPositions) {
            for (let b = 0; b < 3; b++) {
              const bt = Math.max(0, Math.min(1, progress * 1.4 - b * 0.14));
              const bx = actorPos.x + (tp.x - actorPos.x) * bt;
              const by = actorPos.y - 28 + (tp.y - actorPos.y) * bt;
              ctx.fillStyle = "#ffe074";
              ctx.fillRect(bx - 8, by - 2, 16, 4);
            }
          }
        } else if (k === "leap_blink") {
          for (const tp of tPositions) {
            ctx.strokeStyle = `rgba(121,226,196,${1 - progress * 0.7})`;
            ctx.lineWidth = 3.5;
            ctx.beginPath();
            ctx.moveTo(tp.x - 24, tp.y - 44); ctx.lineTo(tp.x + 24, tp.y - 4);
            ctx.moveTo(tp.x + 24, tp.y - 44); ctx.lineTo(tp.x - 24, tp.y - 4);
            ctx.stroke();
          }
        } else if (k === "origin_shield") {
          for (const tp of tPositions) {
            ctx.strokeStyle = `rgba(240,196,110,${1 - progress * 0.5})`;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(tp.x, tp.y - 24, 24 + progress * 14, 0, Math.PI * 2);
            ctx.stroke();
          }
        } else if (k === "verdant_vine") {
          for (const tp of tPositions) {
            ctx.fillStyle = `rgba(116,224,132,${1 - progress * 0.6})`;
            for (let p = 0; p < 5; p++) {
              ctx.fillRect(tp.x - 16 + p * 8, tp.y - 10 - progress * 42 - (p % 2) * 8, 4, 4);
            }
          }
        } else if (k === "keen_sonar") {
          ctx.strokeStyle = `rgba(255,228,120,${1 - progress})`;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(actorPos.x, actorPos.y - 24, progress * 340, 0, Math.PI * 2);
          ctx.stroke();
        } else if (k === "snatch_drain") {
          for (const tp of tPositions) {
            ctx.strokeStyle = "#c996f2";
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(tp.x, tp.y - 24);
            ctx.lineTo(actorPos.x, actorPos.y - 24);
            ctx.stroke();
          }
        } else if (k === "enemy_storm") {
          // Lightning bolts from top onto allies
          for (const tp of tPositions) {
            ctx.strokeStyle = "#79d4ff";
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(tp.x + 8, 0);
            ctx.lineTo(tp.x - 10, tp.y - 54);
            ctx.lineTo(tp.x + 6, tp.y - 34);
            ctx.lineTo(tp.x, tp.y - 8);
            ctx.stroke();
          }
        }

        // HSR-style Ultimate Cut-in Banner!
        if (ev.isUltimate && progress < 0.75) {
          const slide = easeOutCubic(Math.min(1, progress * 3));
          ctx.fillStyle = "rgba(10, 12, 18, 0.72)";
          ctx.fillRect(0, 14, STAGE_W, 44);
          ctx.fillStyle = "#ffd66b";
          ctx.fillRect(0, 14, STAGE_W * slide, 2);
          ctx.fillRect(0, 56, STAGE_W * slide, 2);
          ctx.font = "bold 17px sans-serif";
          ctx.textAlign = "center";
          ctx.fillStyle = "#fff5d6";
          ctx.fillText(`⚡ ${ev.skillName} ⚡`, STAGE_W / 2, 42);
        }

        // Bouncing Floating Damage / Break / Heal Popups
        for (let i = 0; i < ev.popups.length; i++) {
          const pop = ev.popups[i];
          const tp = posMap.get(pop.unitId);
          if (!tp) continue;
          const floatY = tp.y - 52 - easeOutCubic(progress) * 28 - (i % 2) * 14;
          ctx.font = pop.kind === "break" || pop.kind === "crit" ? "bold 14px sans-serif" : "bold 12px sans-serif";
          ctx.textAlign = "center";
          ctx.fillStyle = "#000000";
          ctx.fillText(pop.text, tp.x + 1, floatY + 1);
          ctx.fillStyle =
            pop.kind === "break" ? "#ffe375"
              : pop.kind === "crit" ? "#ff9e5e"
                : pop.kind === "heal" ? "#6df0a8"
                  : pop.kind === "shield" ? "#7cd2ff"
                    : pop.kind === "miss" ? "#79e2c4"
                      : pop.kind === "buff" ? "#d9b8ff"
                        : "#ff6b6b";
          ctx.fillText(pop.text, tp.x, floatY);
        }
        ctx.restore();
      }

      // GSAP hit-stop flash overlay
      if (rig.flash > 0.01) {
        ctx.fillStyle = `rgba(255, 246, 214, ${rig.flash})`;
        ctx.fillRect(0, 0, STAGE_W, STAGE_H);
      }

      ctx.restore();
      raf = requestAnimationFrame(render);
    };

    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, []);

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * STAGE_W;
    const my = ((e.clientY - rect.top) / rect.height) * STAGE_H;
    const enemies = units.filter(u => u.side === "enemy" && u.hp > 0).sort((a, b) => a.slot - b.slot);
    let best: { id: string; dist: number } | null = null;
    for (const en of enemies) {
      const pos = unitBasePos(en, enemies.length);
      const dist = Math.hypot(mx - pos.x, my - (pos.y - 24));
      if (dist < 48 && (!best || dist < best.dist)) {
        best = { id: en.id, dist };
      }
    }
    if (best) onSelectEnemy(best.id);
  };

  return (
    <canvas
      ref={canvasRef}
      width={STAGE_W}
      height={STAGE_H}
      onClick={handleClick}
      aria-label="回合制像素战斗舞台（点击敌方角色可切换目标）"
      style={{
        width: "100%",
        height: "auto",
        display: "block",
        borderRadius: 10,
        border: "1px solid rgba(255,224,150,0.22)",
        cursor: "crosshair",
        imageRendering: "pixelated"
      }}
    />
  );
}
