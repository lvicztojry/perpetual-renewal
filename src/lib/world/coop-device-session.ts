import { createHash, randomBytes } from "node:crypto";
import { isEmailAllowed } from "@/lib/auth/allowed-emails";
import { isLocalEmailAuthEnabled } from "@/lib/auth/errors";
import { AuthenticationRequiredError, getOptionalSession, type AppSession } from "@/lib/auth/session";
import { shouldUseMemoryFallback } from "@/lib/persistence/memory-fallback";
import { prisma } from "@/lib/prisma";
import { WorldError } from "./rules";

const CODE_TTL_MS = 5 * 60_000;
const TOKEN_TTL_MS = 60 * 60_000;
const MAX_CODES = 1024;
const MAX_TOKENS = 4096;
const MAX_TOKENS_PER_ACCOUNT = 8;
const NATIVE_WEBVIEW_ORIGINS = new Set(["tauri://localhost", "http://tauri.localhost", "https://tauri.localhost"]);

type Grant = {
  account: AppSession;
  version: string | null;
  expiresAt: number;
};

declare global {
  var __perpetualCoopDeviceSessions: { codes: Map<string, Grant>; tokens: Map<string, Grant> } | undefined;
}

function getStore() {
  return globalThis.__perpetualCoopDeviceSessions ??= { codes: new Map(), tokens: new Map() };
}

export function isCoopDeviceOrigin(request: Request, client: "device" | "browser" = "device"): boolean {
  try {
    const configured = new URL(process.env.AUTH_APP_URL ?? "");
    if (configured.protocol !== "https:" || configured.username || configured.password ||
        configured.hostname === "local.renewal.invalid" || configured.hostname.includes("*")) return false;
    const target = new URL(request.url);
    // Next retains the proxy's HTTPS protocol while using its internal listener in request.url.
    const host = request.headers.get("host") ?? target.host;
    const origin = request.headers.get("origin");
    const allowedOrigin = origin === configured.origin || (client === "device" && (origin === null || NATIVE_WEBVIEW_ORIGINS.has(origin)));
    return target.protocol === "https:" && target.hostname !== "local.renewal.invalid" && host === configured.host &&
      allowedOrigin && request.headers.get("sec-fetch-site") !== "cross-site";
  } catch {
    return false;
  }
}

// Undefined means the account no longer qualifies. Null is the local-email mode without a credential.
async function accountVersion(account: AppSession): Promise<string | null | undefined> {
  if (!isEmailAllowed(account.email)) return undefined;
  if (account.provider !== "password") {
    if (!isLocalEmailAuthEnabled()) return undefined;
    if (shouldUseMemoryFallback()) {
      const record = globalThis.__perpetualRenewalFallbackSessions?.get(account.userId);
      return record?.email === account.email ? null : undefined;
    }
    if (account.provider === "mock-dev") return undefined;
  }

  const user = await prisma.user.findUnique({
    where: { id: account.userId },
    select: { email: true, authCredential: { select: { sessionVersion: true } } }
  });
  if (!user || user.email !== account.email) return undefined;
  if (account.provider === "password") return user.authCredential?.sessionVersion || undefined;
  return user.authCredential ? undefined : null;
}

function digest(secret: string) {
  return createHash("sha256").update(secret).digest("hex");
}

function liveGrant(grants: Map<string, Grant>, key: string) {
  const grant = grants.get(key);
  if (grant && grant.expiresAt <= Date.now()) {
    grants.delete(key);
    return undefined;
  }
  return grant;
}

function prune(grants: Map<string, Grant>, now: number) {
  for (const [key, grant] of grants) {
    if (grant.expiresAt <= now) grants.delete(key);
  }
}

export async function createCoopDeviceCode(account: AppSession) {
  const version = await accountVersion(account);
  if (version === undefined) throw new AuthenticationRequiredError();
  // Confirm the cookie again after reading the version so a concurrent password reset
  // cannot give a cookie authenticated against the old version a grant for the new one.
  if (account.provider === "password") {
    const confirmed = await getOptionalSession();
    if (confirmed?.userId !== account.userId || confirmed.email !== account.email || confirmed.provider !== account.provider) {
      throw new AuthenticationRequiredError();
    }
  }

  const { codes } = getStore();
  const now = Date.now();
  prune(codes, now);
  for (const [key, pending] of codes) {
    if (pending.account.userId === account.userId) codes.delete(key);
  }
  if (codes.size >= MAX_CODES) throw new WorldError(429, "coop_device_capacity", "待授权设备过多，请稍后重试。");
  const code = randomBytes(24).toString("base64url");
  const expiresAt = now + CODE_TTL_MS;
  codes.set(digest(code), { account, version, expiresAt });
  return { code, expiresAt: new Date(expiresAt).toISOString() };
}

export async function redeemCoopDeviceCode(code: unknown) {
  if (typeof code !== "string" || !/^[A-Za-z0-9_-]{32}$/.test(code)) throw new AuthenticationRequiredError();
  const { codes, tokens } = getStore();
  const key = digest(code);
  const grant = liveGrant(codes, key);
  if (!grant || await accountVersion(grant.account) !== grant.version || liveGrant(codes, key) !== grant) {
    throw new AuthenticationRequiredError();
  }

  const now = Date.now();
  prune(tokens, now);
  let accountTokens = 0;
  for (const [tokenKey, existing] of tokens) {
    if (existing.account.userId !== grant.account.userId) continue;
    if (existing.version !== grant.version || existing.account.email !== grant.account.email ||
        existing.account.provider !== grant.account.provider) {
      tokens.delete(tokenKey);
    } else {
      accountTokens++;
    }
  }
  if (tokens.size >= MAX_TOKENS || accountTokens >= MAX_TOKENS_PER_ACCOUNT) {
    throw new WorldError(429, "coop_device_capacity", "已达设备联机授权上限，请断开设备或等待授权到期。");
  }

  const token = randomBytes(32).toString("base64url");
  const expiresAt = now + TOKEN_TTL_MS;
  codes.delete(key);
  tokens.set(digest(token), { ...grant, expiresAt });
  return { token, expiresAt: new Date(expiresAt).toISOString() };
}

function bearerKey(request: Request) {
  const match = /^Bearer +([A-Za-z0-9_-]{43})$/i.exec(request.headers.get("authorization") ?? "");
  if (!match || !isCoopDeviceOrigin(request)) throw new AuthenticationRequiredError();
  return digest(match[1]);
}

export async function authenticateCoopDevice(request: Request): Promise<string> {
  const key = bearerKey(request);
  const { tokens } = getStore();
  const grant = liveGrant(tokens, key);
  if (!grant || await accountVersion(grant.account) !== grant.version || liveGrant(tokens, key) !== grant) {
    throw new AuthenticationRequiredError();
  }
  return grant.account.userId;
}

export function disconnectCoopDevice(request: Request) {
  const key = bearerKey(request);
  const { tokens } = getStore();
  if (!liveGrant(tokens, key)) throw new AuthenticationRequiredError();
  tokens.delete(key);
}
