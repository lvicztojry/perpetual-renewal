"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { isNativeCoopRuntime, postRemoteCoop, redeemCoopDevice, revokeCoopDevice, type CoopDeviceConnection } from "@/lib/world/coop-device-client";

export function useCoopDevice(resetRoom: () => void) {
  const native = isNativeCoopRuntime();
  const active = useRef<CoopDeviceConnection | null>(null);
  const pending = useRef<AbortController | null>(null);
  const [origin, setOrigin] = useState<string>();
  const [expiresAt, setExpiresAt] = useState(0);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState("");

  const clear = useCallback((message: string) => {
    const previous = active.current;
    active.current = null;
    setOrigin(undefined);
    setExpiresAt(0);
    setError(message);
    resetRoom();
    return previous;
  }, [resetRoom]);

  const connect = useCallback(async (url: string, code: string) => {
    if (!native || pending.current || active.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setConnecting(true);
    setError("");
    try {
      const session = await redeemCoopDevice(url, code, controller.signal);
      if (controller.signal.aborted) { void revokeCoopDevice(session).catch(() => {}); return; }
      active.current = session;
      setOrigin(session.origin);
      setExpiresAt(session.expiresAt);
      resetRoom();
    } catch (failure) {
      if (!controller.signal.aborted) {
        setError(failure instanceof Error && failure.message.startsWith("请") ? failure.message
          : failure instanceof Error && /^(无法使用此连接码|联机服务)/.test(failure.message) ? failure.message
            : "连接失败。请检查 HTTPS 地址、证书和网络后重试。");
      }
    } finally {
      if (pending.current === controller) {
        pending.current = null;
        setConnecting(false);
      }
    }
  }, [native, resetRoom]);

  const disconnect = useCallback(() => {
    pending.current?.abort();
    const session = clear("");
    if (session) void revokeCoopDevice(session).catch(() => {});
  }, [clear]);

  const request = useCallback(async (payload: Record<string, unknown>, signal?: AbortSignal) => {
    const session = active.current;
    if (!session) throw new Error("请先连接联机服务。");
    const response = await postRemoteCoop(session, payload, signal);
    if (active.current !== session) throw new Error("联机连接已更换，请重新加入房间。");
    if (response.status === 401) clear("联机授权已失效，请在网页联机大厅重新生成连接码。");
    return response;
  }, [clear]);

  useEffect(() => {
    if (!expiresAt) return;
    const timer = window.setTimeout(() => clear("联机授权已到期，请重新连接。"), Math.max(0, expiresAt - Date.now()));
    return () => window.clearTimeout(timer);
  }, [expiresAt, clear]);

  useEffect(() => () => {
    pending.current?.abort();
    const session = active.current;
    active.current = null;
    if (session) void revokeCoopDevice(session).catch(() => {});
  }, []);

  return {
    native,
    request,
    connection: native ? {
      state: connecting ? "connecting" as const : origin ? "connected" as const : "disconnected" as const,
      origin,
      error,
      connect,
      disconnect
    } : undefined
  };
}
