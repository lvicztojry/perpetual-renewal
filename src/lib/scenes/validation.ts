import type { SceneDefinition } from "./types";
export class SceneError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) { super(message); }
}
export const invalid = () => new SceneError(400, "scene_invalid", "场景输入无效或超出限制。");
export const conflict = () => new SceneError(409, "scene_conflict", "场景已变化，请刷新后重试。");
export const missing = () => new SceneError(404, "scene_missing", "未找到场景或参与人物。");
export const failure = () => new SceneError(502, "scene_generation_failed", "人物暂时无法回应，请检查模型配置后重试。");
export function object(value: unknown): Record<string, unknown> { if (!value || typeof value !== "object" || Array.isArray(value)) throw invalid(); return value as Record<string, unknown>; }
export function text(value: unknown, max: number, empty = false): string { if (typeof value !== "string" || value.length > max || (!empty && !value.trim())) throw invalid(); return value.trim(); }
export function ids(value: unknown, max = 2, min = 1): string[] { if (!Array.isArray(value) || value.length < min || value.length > max) throw invalid(); const result = value.map(v => text(v, 128)); if (new Set(result).size !== result.length) throw invalid(); return result; }
export function revision(value: unknown): number { if (!Number.isSafeInteger(value) || (value as number) < 1) throw invalid(); return value as number; }
export function definition(value: unknown): SceneDefinition {
  const d = object(value);
  if (!Array.isArray(d.objects) || d.objects.length > 12) throw invalid();
  const objects = d.objects.map(v => { const o = object(v); return { id: text(o.id, 128), name: text(o.name, 80), state: text(o.state, 500, true) }; });
  if (new Set(objects.map(o => o.id)).size !== objects.length) throw invalid();
  return { name: text(d.name, 80), description: text(d.description, 4000), location: text(d.location, 240, true), timeOfDay: text(d.timeOfDay, 120, true), weather: text(d.weather, 120, true), intention: text(d.intention, 1000, true), objects };
}
export async function readSceneBody(request: Request) {
  const reader = request.body?.getReader(); if (!reader) throw invalid();
  const decoder = new TextDecoder("utf-8", { fatal: true }); let body = "", bytes = 0;
  try { while (true) { const part = await reader.read(); if (part.done) break; bytes += part.value.byteLength; if (bytes > 48000) { await reader.cancel(); throw invalid(); } body += decoder.decode(part.value, { stream: true }); } return JSON.parse(body + decoder.decode()) as unknown; }
  catch { throw invalid(); } finally { reader.releaseLock(); }
}
