"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Copy, Link, Unplug } from "lucide-react";
import { normalizeCoopOrigin } from "@/lib/world/coop-device-client";
import modalStyles from "./world-modals.module.css";
import styles from "./world-coop-connection-panel.module.css";

export type WorldCoopRemoteConnection = {
  state: "disconnected" | "connecting" | "connected";
  origin?: string;
  error?: string;
  connect: (origin: string, code: string) => Promise<void>;
  disconnect: () => void;
};

export function WorldCoopConnectionPanel({ connection }: { connection: WorldCoopRemoteConnection }) {
  const [originInput, setOriginInput] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const connecting = submitting || connection.state === "connecting";

  async function connect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (connecting || !code.trim()) return;
    setFormError("");
    let origin: string;
    try {
      origin = normalizeCoopOrigin(originInput ?? connection.origin ?? "");
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "请输入联机服务的完整 HTTPS 地址。");
      return;
    }
    setSubmitting(true);
    try {
      await connection.connect(origin, code.trim());
      setCode("");
    } catch {
      setFormError("连接失败。请检查服务地址和连接码后重试。");
    } finally {
      setSubmitting(false);
    }
  }

  if (connection.state === "connected") {
    return (
      <section className={modalStyles.combatEnemyCard} aria-label="共享联机服务">
        <div className={styles.row}>
          <span role="status" className={styles.connected}>
            <Link size={15} aria-hidden="true" /> 已连接{connection.origin && <code>{connection.origin}</code>}
          </span>
          <button type="button" className={styles.button} onClick={connection.disconnect}>
            <Unplug size={15} aria-hidden="true" /> 断开连接
          </button>
        </div>
        <p className={styles.hint}>请和好友使用同一个 Web 联机服务。兵器牌合作授权与领奖记录跟随配对时的 Web 账号。</p>
        {connection.error && <p className={styles.error} role="alert">{connection.error}</p>}
      </section>
    );
  }

  const error = formError || (!connecting && connection.error);
  return (
    <section className={modalStyles.combatEnemyCard} aria-label="连接共享联机服务">
      <strong className={styles.title}><Link size={16} aria-hidden="true" /> 连接共享联机服务</strong>
      <p className={styles.hint}>在与好友共用的 Web 服务上登录，打开网页版「联机大厅」，生成一次性连接码。兵器牌合作授权与领奖记录跟随该 Web 账号。</p>
      <form className={styles.form} onSubmit={connect} aria-busy={connecting}>
        <label>
          共享 Web 服务 HTTPS 地址
          <input
            type="url"
            placeholder="https://world.example.com"
            value={originInput ?? connection.origin ?? ""}
            onChange={event => { setOriginInput(event.target.value); setFormError(""); }}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            disabled={connecting}
            required
          />
        </label>
        <label>
          一次性连接码
          <input
            value={code}
            onChange={event => { setCode(event.target.value); setFormError(""); }}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            disabled={connecting}
            required
          />
        </label>
        <div className={styles.row}>
          <button type="submit" className={styles.button} disabled={connecting || !code.trim()}>
            {connecting ? "正在连接…" : "连接联机服务"}
          </button>
          {connecting && <span role="status" className={styles.hint}>正在验证连接码</span>}
        </div>
        {error && <p className={styles.error} role="alert">{error}</p>}
      </form>
    </section>
  );
}

type PairingCode = { code: string; expiresAt: number };

export function WorldCoopPairingPanel() {
  const [pairing, setPairing] = useState<PairingCode | null>(null);
  const [pending, setPending] = useState(false);
  const [expired, setExpired] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!pairing) return;
    const timer = window.setTimeout(() => {
      setPairing(null);
      setExpired(true);
      setError("");
    }, Math.max(0, pairing.expiresAt - Date.now()));
    return () => window.clearTimeout(timer);
  }, [pairing]);

  async function generateCode() {
    setPending(true);
    setPairing(null);
    setExpired(false);
    setCopied(false);
    setError("");
    try {
      const response = await fetch("/api/world/coop/device", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "create" }),
        cache: "no-store"
      });
      if (!response.ok) {
        if (response.status === 401) setError("请先登录网页版，再生成连接码。");
        else if (response.status === 403) setError("请在已开启设备配对的 HTTPS Web 服务上生成连接码。");
        else setError("暂时无法生成连接码，请稍后重试。");
        return;
      }
      const data = await response.json() as { code?: unknown; expiresAt?: unknown } | null;
      const expiry = data?.expiresAt;
      const expiresAt = typeof expiry === "string" ? Date.parse(expiry) : typeof expiry === "number" ? expiry : NaN;
      if (typeof data?.code !== "string" || !data.code.trim() || !Number.isFinite(expiresAt) || expiresAt <= Date.now()) {
        setError("服务返回的连接码无效，请重新生成。");
        return;
      }
      setPairing({ code: data.code, expiresAt });
    } catch {
      setError("暂时无法生成连接码，请稍后重试。");
    } finally {
      setPending(false);
    }
  }

  async function copyCode() {
    if (!pairing || pairing.expiresAt <= Date.now()) return;
    setError("");
    try {
      await navigator.clipboard.writeText(pairing.code);
      setCopied(true);
    } catch {
      setError("无法访问剪贴板，请选中连接码手动复制。");
    }
  }

  return (
    <section className={modalStyles.combatEnemyCard} aria-label="连接 Windows / Android 安装版">
      <strong className={styles.title}><Link size={16} aria-hidden="true" /> 连接 Windows / Android 安装版</strong>
      <p className={styles.hint}>将当前 Web 服务的 HTTPS 地址与连接码填入安装版的「联机大厅」。连接码仅可使用一次。与安装版好友同玩时，网页版请选择「本地 / 局域网 / Tunnel」通道。</p>
      <div className={styles.row}>
        <button type="button" className={styles.button} disabled={pending} onClick={() => void generateCode()}>
          {pending ? "正在生成…" : pairing ? "生成新连接码" : "生成一次性连接码"}
        </button>
        <span role="status" className={styles.hint}>
          {pairing ? `有效至 ${new Date(pairing.expiresAt).toLocaleTimeString()}` : expired ? "连接码已过期，请重新生成。" : ""}
        </span>
      </div>
      {pairing && (
        <div className={styles.row}>
          <code className={styles.code} aria-label="一次性连接码">{pairing.code}</code>
          <button type="button" className={styles.button} onClick={() => void copyCode()}>
            <Copy size={15} aria-hidden="true" /> {copied ? "已复制连接码" : "复制连接码"}
          </button>
        </div>
      )}
      {error && <p className={styles.error} role="alert">{error}</p>}
    </section>
  );
}
