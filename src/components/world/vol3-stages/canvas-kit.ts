"use client";

import type { Sprite } from "../sprites";

function makeSprite(colors: Record<string, string>, rows: string[]): Sprite {
  return { w: 16, h: 16, colors, rows };
}

/** Custom 16×16 pixel sprites matching the project's `sprites.ts` visual style. */
export const VOL3_SPRITES = {
  monkey: makeSprite(
    { K: "#120f14", H: "#9c9386", S: "#d8b496", s: "#b0896a", E: "#1f1410", C: "#4e3c2f", c: "#32251c", Y: "#e8c47a", R: "#ff6633", W: "#e6e0d4", P: "#201a16" },
    [
      "....KKKKKKKK....",
      "...KHHHHHHHHK...",
      "..KHSSSSSSSSHK..",
      "..KSSESSSSESsK..",
      "..KSSSSSSSSSsK..",
      "...KSSWWWWssK...",
      "...KCCssWWRCK...",
      "..KCCCCCCCCCCK..",
      ".KCCCCYYYYCCCCK.",
      ".KCCCCCCCCCCCcK.",
      "..KCCCcccccccK..",
      "..KCCCCCCCCCCK..",
      "...KPP....PPK...",
      "...KPP....PPK...",
      "...KKK....KKK...",
      "................"
    ]
  ),
  dog: makeSprite(
    { K: "#110d12", M: "#8a684a", m: "#5e432c", E: "#ff5544", C: "#342838", c: "#201724", Y: "#e5b864", P: "#18141a" },
    [
      "..KK........KK..",
      ".KMMK..KK..KMMK.",
      ".KMMKMMMMMMKMMK.",
      "..KMMMMMMMMMMK..",
      "..KMMEMMMMEMMK..",
      "..KmMMMMMMMMmK..",
      "...KmmKKKKmmK...",
      "..KCCCCCCCCCCK..",
      ".KCCCCYYYYCCCCK.",
      ".KCCCCCCCCCCCcK.",
      ".KCCCCCCCCCCccK.",
      "..KCCccccccccK..",
      "...KPPP..PPPK...",
      "...KPPP..PPPK...",
      "...KKKK..KKKK...",
      "................"
    ]
  ),
  rabbit: makeSprite(
    { K: "#140c10", M: "#ede6df", m: "#c7bbb2", E: "#ff3344", C: "#6e1c24", c: "#461016", Y: "#f2c879", P: "#1f1418" },
    [
      "...KK......KK...",
      "...KMK....KMK...",
      "...KMK....KMK...",
      "...KMmKKKKmMK...",
      "..KMMMMMMMMMMK..",
      "..KMMEMMMMEMMK..",
      "..KMMMMMMMMMMK..",
      "...KCCCCCCCCK...",
      "..KCCCCYYCCCCK..",
      "..KCCCCCCCCCCK..",
      "..KCCCCCCCCccK..",
      "..KCCCcccccccK..",
      "...KCCCCCCCCK...",
      "....KPP..PPK....",
      "....KPP..PPK....",
      "....KKK..KKK...."
    ]
  ),
  tiger: makeSprite(
    { K: "#120c0a", M: "#e28a38", m: "#9c4d18", W: "#f5e3c6", E: "#ffe044", C: "#4a241c", c: "#2b130e", Y: "#f2c258", P: "#1c1412" },
    [
      ".KK..KKKKKK..KK.",
      ".KMKMMMMMMMMKMK.",
      "..KMMKMMMMKMMK..",
      "..KMMEMMMMEMMK..",
      "..KMMWWWWWWMMK..",
      "...KmWWKKWWmK...",
      ".KKCCCCCCCCCCKK.",
      "KYYCCCCCCCCCCYYK",
      "KCCCCCCCCCCCCCCK",
      ".KCCCCYYYYCCCCK.",
      ".KCCCCCCCCCCccK.",
      "..KCCccccccccK..",
      "...KPPP..PPPK...",
      "...KPPP..PPPK...",
      "...KKKK..KKKK...",
      "................"
    ]
  ),
  ox: makeSprite(
    { K: "#0d0e14", H: "#d8d4c8", M: "#3d4656", m: "#252b36", E: "#ff4d5a", C: "#1c2230", c: "#11151f", Y: "#d9b468", P: "#10121a" },
    [
      "KK............KK",
      "KHK..KKKKKK..KHK",
      ".KHKMMMMMMMMKHK.",
      "..KMMMMMMMMMMK..",
      "..KMMEMMMMEMMK..",
      "..KmMMMMMMMMmK..",
      "...KmmYYYYmmK...",
      "..KCCCCCCCCCCK..",
      ".KCCCCYYYYCCCCK.",
      ".KCCCCYCCYCCCcK.",
      ".KCCCCCCCCCCccK.",
      "..KCCccccccccK..",
      "..KCCCCCCCCCCK..",
      "...KPPP..PPPK...",
      "...KPPP..PPPK...",
      "...KKKK..KKKK..."
    ]
  ),
  dragon: makeSprite(
    { K: "#0b1214", H: "#f0cc74", M: "#3c8c7c", m: "#245c52", E: "#ffe875", C: "#193038", c: "#0f1e24", Y: "#f2ca68", P: "#121b1f" },
    [
      ".KK..........KK.",
      "..KHK.KKKK.KHK..",
      "...KKMMMMMMKK...",
      "..KMMMMMMMMMMK..",
      "..KMMEMMMMEMMK..",
      "..KmMMMMMMMMmK..",
      "...KmmYYYYmmK...",
      "..KCCCCCCCCCCK..",
      ".KCCCCYYYYCCCCK.",
      ".KCCCCYCCYCCCcK.",
      ".KCCCCCCCCCCccK.",
      "..KCCccccccccK..",
      "...KCCCCCCCCK...",
      "...KPPP..PPPK...",
      "...KPPP..PPPK...",
      "...KKKK..KKKK..."
    ]
  ),
  enemyFighter: makeSprite(
    { K: "#121218", H: "#3a3846", S: "#d4ae92", E: "#ff4848", C: "#4a2a32", c: "#2e181e", R: "#ff3333", P: "#1b1922" },
    [
      "....KKKKKKKK....",
      "...KHHHHHHHHK...",
      "..KHHHHHHHHHHK..",
      "..KHSSSSSSSSHK..",
      "..KSSESSSSESsK..",
      "..KSSSSSSSSSsK..",
      "...KKRRRRRRKK...",
      "..KCCCCCCCCCCK..",
      ".KCCCCCCCCCCCcK.",
      ".KCCCCCCCCCCccK.",
      "..KCCccccccccK..",
      "..KCCCCCCCCCCK..",
      "...KPPP..PPPK...",
      "...KPPP..PPPK...",
      "...KKKK..KKKK...",
      "................"
    ]
  )
} as const;

export function drawPixelSprite(
  ctx: CanvasRenderingContext2D,
  sprite: Sprite,
  x: number,
  y: number,
  scale = 3,
  options?: { flipX?: boolean; shadow?: boolean; alpha?: number }
) {
  const flipX = options?.flipX ?? false;
  const shadow = options?.shadow ?? true;
  const w = sprite.w * scale;
  const h = sprite.h * scale;

  ctx.save();
  if (options?.alpha !== undefined) ctx.globalAlpha = options.alpha;

  if (shadow) {
    ctx.fillStyle = "rgba(0, 0, 0, 0.38)";
    ctx.beginPath();
    ctx.ellipse(x + w / 2, y + h - scale * 0.5, w * 0.38, scale * 1.4, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let row = 0; row < sprite.h; row += 1) {
    const line = sprite.rows[row];
    if (!line) continue;
    for (let col = 0; col < sprite.w; col += 1) {
      const ch = line[col];
      if (!ch || ch === ".") continue;
      const color = sprite.colors[ch];
      if (!color) continue;
      const drawCol = flipX ? sprite.w - 1 - col : col;
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x + drawCol * scale), Math.round(y + row * scale), scale, scale);
    }
  }
  ctx.restore();
}

export function drawGlowOrb(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: string,
  alpha = 0.35
) {
  ctx.save();
  ctx.globalAlpha = alpha;
  const grad = ctx.createRadialGradient(x, y, 0, x, y, radius);
  grad.addColorStop(0, color);
  grad.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawGlassPanel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  options?: { tint?: string; border?: string; solved?: boolean }
) {
  ctx.save();
  // Frosted chamber interior tint
  const grad = ctx.createLinearGradient(x, y, x + w, y + h);
  if (options?.solved) {
    grad.addColorStop(0, "rgba(92, 224, 152, 0.16)");
    grad.addColorStop(0.5, "rgba(70, 165, 130, 0.08)");
    grad.addColorStop(1, "rgba(92, 224, 152, 0.14)");
  } else {
    grad.addColorStop(0, options?.tint ?? "rgba(145, 205, 245, 0.14)");
    grad.addColorStop(0.45, "rgba(95, 145, 185, 0.05)");
    grad.addColorStop(1, "rgba(170, 220, 255, 0.12)");
  }
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);

  // Diagonal specular glass reflections
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.fillStyle = "rgba(255, 255, 255, 0.07)";
  ctx.beginPath();
  ctx.moveTo(x + w * 0.12, y);
  ctx.lineTo(x + w * 0.32, y);
  ctx.lineTo(x + w * 0.06, y + h);
  ctx.lineTo(x - w * 0.14, y + h);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "rgba(255, 255, 255, 0.045)";
  ctx.beginPath();
  ctx.moveTo(x + w * 0.42, y);
  ctx.lineTo(x + w * 0.49, y);
  ctx.lineTo(x + w * 0.24, y + h);
  ctx.lineTo(x + w * 0.17, y + h);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Steel frame border + corner rivets
  ctx.strokeStyle = options?.border ?? (options?.solved ? "#6be5a4" : "rgba(165, 215, 245, 0.55)");
  ctx.lineWidth = 2.5;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);

  ctx.fillStyle = "rgba(210, 225, 240, 0.65)";
  for (const [rx, ry] of [[x + 6, y + 6], [x + w - 6, y + 6], [x + 6, y + h - 6], [x + w - 6, y + h - 6]]) {
    ctx.beginPath();
    ctx.arc(rx, ry, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawHangingBulb(ctx: CanvasRenderingContext2D, x: number, y: number, lit: boolean, t: number) {
  ctx.save();
  // Wire
  ctx.strokeStyle = "#484e5e";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x, 0);
  ctx.lineTo(x, y - 6);
  ctx.stroke();

  // Socket
  ctx.fillStyle = "#5c6270";
  ctx.fillRect(x - 4, y - 8, 8, 5);

  if (lit) {
    const flicker = 0.88 + Math.sin(t * 7 + x) * 0.08;
    drawGlowOrb(ctx, x, y + 2, 34 * flicker, "#ffdf85", 0.36);
    ctx.fillStyle = "#fff3b8";
    ctx.beginPath();
    ctx.arc(x, y + 2, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(x - 1.5, y, 2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Shattered dark bulb
    ctx.fillStyle = "#2b2f3a";
    ctx.beginPath();
    ctx.arc(x, y + 2, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#5a6070";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x - 3, y - 1);
    ctx.lineTo(x + 2, y + 5);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawVignette(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.save();
  const grad = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.72);
  grad.addColorStop(0, "rgba(0,0,0,0)");
  grad.addColorStop(1, "rgba(4,4,10,0.58)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}
