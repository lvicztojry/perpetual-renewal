/**
 * Camera and viewport maths for `/world`, kept pure so a Node test can check it.
 *
 * One code path serves both kinds of place. The canvas is sized to
 * `effectiveView(w, h)`: for every room that is the room itself, so the camera
 * stays at 0 and the padding at 0, and drawing is pixel-identical to before the
 * camera existed. Only a place wider or taller than the viewport scrolls.
 */

export const TILE = 16;
/** Smallest upscale used when the stage is very narrow. */
export const SCALE = 3;
/** Widest and tallest viewport, in tiles. Every existing room fits inside. */
export const VIEW_COLS = 16;
export const VIEW_ROWS = 12;

export type Camera = {
  /** Canvas size in tiles. */
  cols: number;
  rows: number;
  /** Tile coordinate of the canvas origin: map (0,0) is drawn here. */
  originX: number;
  originY: number;
  /** Visible tile of the map at the top-left; clamped to the map. */
  camX: number;
  camY: number;
};

const clampInt = (value: number, low: number, high: number) =>
  Math.min(high, Math.max(low, Math.floor(value)));

/** The canvas is never bigger than the place, so small rooms stay centred by size. */
export function effectiveView(gridWidth: number, gridHeight: number) {
  return { cols: Math.min(VIEW_COLS, gridWidth), rows: Math.min(VIEW_ROWS, gridHeight) };
}

export function cameraFor(
  gridWidth: number,
  gridHeight: number,
  cols: number,
  rows: number,
  focus: { x: number; y: number }
): Camera {
  const padX = Math.max(0, Math.floor((cols - gridWidth) / 2));
  const padY = Math.max(0, Math.floor((rows - gridHeight) / 2));
  // A place smaller than the viewport never scrolls: it is centred by padding.
  const camX = gridWidth <= cols ? 0 : clampInt(focus.x - Math.floor(cols / 2), 0, gridWidth - cols);
  const camY = gridHeight <= rows ? 0 : clampInt(focus.y - Math.floor(rows / 2), 0, gridHeight - rows);
  return { cols, rows, camX, camY, originX: padX - camX, originY: padY - camY };
}

/** Tile under a canvas pixel, or null when the pixel is outside the place. */
export function tileAtPoint(
  camera: Camera,
  pixelX: number,
  pixelY: number,
  gridWidth: number,
  gridHeight: number
): { x: number; y: number } | null {
  const x = Math.floor(pixelX / TILE) - camera.originX;
  const y = Math.floor(pixelY / TILE) - camera.originY;
  if (x < 0 || y < 0 || x >= gridWidth || y >= gridHeight) return null;
  return { x, y };
}

/** Inclusive tile range to draw, so a frame touches only what is on screen. */
export function visibleRange(camera: Camera, gridWidth: number, gridHeight: number) {
  return {
    x0: Math.max(0, -camera.originX),
    x1: Math.min(gridWidth, camera.cols - camera.originX),
    y0: Math.max(0, -camera.originY),
    y1: Math.min(gridHeight, camera.rows - camera.originY)
  };
}
