export type CoopDeviceConnection = {
  origin: string;
  token: string;
  expiresAt: number;
};

const ROOM_PATH = "/api/world/coop";
const DEVICE_PATH = "/api/world/coop/device";

export function isNativeCoopRuntime(): boolean {
  const runtime = globalThis as typeof globalThis & { __RENEWAL_ENV__?: { AUTH_APP_URL?: string } };
  return runtime.__RENEWAL_ENV__?.AUTH_APP_URL === "https://local.renewal.invalid";
}

export function normalizeCoopOrigin(value: string): string {
  let url: URL;
  try { url = new URL(value.trim()); }
  catch { throw new Error("请输入联机服务的完整 HTTPS 地址。"); }
  if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash || (url.pathname !== "/" && url.pathname !== "/world")) {
    throw new Error("请输入联机服务的 HTTPS 首页或终焉之地地址。");
  }
  return url.origin;
}

function postCoopDevice(origin: string, path: typeof DEVICE_PATH | typeof ROOM_PATH, data: Record<string, unknown>, token?: string, signal?: AbortSignal) {
  // Tauri's HTTP transport also accepts maxRedirections. Both transports keep the grant on the selected origin.
  const options: RequestInit & { maxRedirections: number; connectTimeout: number } = {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(data), credentials: "omit", cache: "no-store", redirect: "error", maxRedirections: 0, connectTimeout: 10_000,
    signal
  };
  return fetch(origin + path, options);
}

export async function redeemCoopDevice(originInput: string, codeInput: string, signal?: AbortSignal): Promise<CoopDeviceConnection> {
  const origin = normalizeCoopOrigin(originInput);
  const code = codeInput.trim();
  if (!/^[A-Za-z0-9_-]{12,128}$/.test(code)) throw new Error("请粘贴网页联机大厅生成的完整连接码。");
  const response = await postCoopDevice(origin, DEVICE_PATH, { action: "redeem", code }, undefined, signal);
  if (!response.ok) {
    if ([400, 401, 403, 404, 409, 410].includes(response.status)) throw new Error("无法使用此连接码。请确认服务器地址，或在网页联机大厅重新生成一个。");
    throw new Error("联机服务暂时无法连接。请检查服务地址和网络。");
  }
  const data = await response.json() as { token?: unknown; expiresAt?: unknown };
  const expiresAt = typeof data.expiresAt === "number" ? data.expiresAt : typeof data.expiresAt === "string" ? Date.parse(data.expiresAt) : NaN;
  if (typeof data.token !== "string" || !/^[A-Za-z0-9_-]{24,128}$/.test(data.token) || !Number.isFinite(expiresAt) || expiresAt <= Date.now()) {
    throw new Error("联机服务没有返回有效授权，请确认服务器与客户端版本一致。");
  }
  return { origin, token: data.token, expiresAt };
}

export function postRemoteCoop(session: CoopDeviceConnection, payload: Record<string, unknown>, signal?: AbortSignal) {
  return postCoopDevice(session.origin, ROOM_PATH, payload, session.token, signal);
}

export function revokeCoopDevice(session: CoopDeviceConnection) {
  return postCoopDevice(session.origin, DEVICE_PATH, { action: "disconnect" }, session.token);
}
