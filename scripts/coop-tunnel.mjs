#!/usr/bin/env node
/**
 * Zero-Cost Cross-Network Quick Tunnel Launcher (Cloudflare Tunnel).
 *
 * Exposes local `http://localhost:3000` over a temporary HTTPS `*.trycloudflare.com`
 * URL so remote friends can directly join your `/world` co-op rooms and synced NvN
 * battles with 0 server cost.
 *
 * Usage:
 *   npm run coop:tunnel
 *   npm run coop:tunnel -- 3001
 */
import { spawn } from "node:child_process";

const port = process.argv[2] || process.env.PORT || "3000";
const target = `http://localhost:${port}`;

console.log(`\n[终焉联机穿透] 正在启动 Cloudflare Tunnel -> ${target}`);
console.log("[终焉联机穿透] 启动成功后，把下方输出的 https://xxxx.trycloudflare.com/world 发给异地好友即可直连！\n");

const child = spawn("cloudflared", ["tunnel", "--url", target], {
  stdio: "inherit",
  shell: process.platform === "win32"
});

child.on("error", () => {
  console.error("\n[终焉联机穿透] 未检测到 cloudflared 命令。请先一键安装（免费、无需注册）：");
  console.error("  Windows (PowerShell): winget install --id Cloudflare.cloudflared");
  console.error("  macOS (Homebrew):     brew install cloudflared");
  console.error(`安装完成后重新运行：npm run coop:tunnel  或  cloudflared tunnel --url ${target}\n`);
  process.exit(1);
});

child.on("exit", code => {
  process.exit(code ?? 0);
});
