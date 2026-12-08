export class WorldRequestError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) { super(message); }
}
export const invalid = () => new WorldRequestError(400, "world_invalid", "输入无效或超出限制。");
export const failure = () => new WorldRequestError(502, "world_generation_failed", "人物暂时无法回应，请检查模型配置后重试。");
export function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw invalid();
  return value as Record<string, unknown>;
}
export function text(value: unknown, max: number, empty = false): string {
  if (typeof value !== "string" || value.length > max || (!empty && !value.trim())) throw invalid();
  return value.trim();
}
export function list(value: unknown, min: number, max: number): unknown[] {
  if (!Array.isArray(value) || value.length < min || value.length > max) throw invalid();
  return value;
}
export function integer(value: unknown, min: number, max: number): number {
  if (!Number.isSafeInteger(value) || (value as number) < min || (value as number) > max) throw invalid();
  return value as number;
}
export function revision(value: unknown): number {
  if (!Number.isSafeInteger(value) || (value as number) < 1) throw invalid();
  return value as number;
}
export async function readWorldBody(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) throw invalid();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let body = "", bytes = 0;
  try {
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      bytes += part.value.byteLength;
      if (bytes > 64000) { await reader.cancel(); throw invalid(); }
      body += decoder.decode(part.value, { stream: true });
    }
    return JSON.parse(body + decoder.decode()) as unknown;
  } catch { throw invalid(); } finally { reader.releaseLock(); }
}
