"use client";

import { useEffect, useRef } from "react";
import { DECOR_SPRITES, ITEM_SPRITES, type Sprite } from "./sprites";

/** Renders a pixel-art sprite onto a crisp upscaled canvas icon. */
export function PixelIcon({
  itemId,
  sprite,
  size = 36,
  className
}: {
  itemId?: string;
  sprite?: Sprite;
  size?: number;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const resolved = sprite ?? (itemId
    ? ITEM_SPRITES[itemId]
      ?? DECOR_SPRITES[itemId as keyof typeof DECOR_SPRITES]
      ?? (itemId === "timber" ? ITEM_SPRITES.plank : itemId === "parts" ? ITEM_SPRITES.broken_lamp : ITEM_SPRITES.crate)
    : undefined);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !resolved) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    resolved.rows.forEach((row, y) => {
      [...row].forEach((key, x) => {
        const color = resolved.colors[key];
        if (!color) return;
        ctx.fillStyle = color;
        ctx.fillRect(x, y, 1, 1);
      });
    });
  }, [resolved]);

  if (!resolved) return null;
  return (
    <canvas
      ref={canvasRef}
      width={resolved.w}
      height={resolved.h}
      className={className}
      style={{ width: size, height: size, imageRendering: "pixelated", display: "block" }}
      aria-hidden="true"
    />
  );
}
