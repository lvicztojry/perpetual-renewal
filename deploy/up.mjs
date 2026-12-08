import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { cloudIdentity, configPaths, existingConfigPaths, initializeCloud } from "./init.mjs";

const directory = fileURLToPath(new URL("./", import.meta.url));
const root = fileURLToPath(new URL("../", import.meta.url));
const usage = "首次运行：node deploy/up.mjs --url https://YOUR_DOMAIN --emails owner@example.com,friend@example.com\n继续启动：node deploy/up.mjs";

function readConfig(name) {
  const values = Object.create(null);
  const lines = readFileSync(join(directory, name), "utf8").replace(/^\uFEFF/, "").split(/\r?\n/);
  for (const [index, line] of lines.entries()) {
    if (!line.trim() || line.trimStart().startsWith("#")) continue;
    const match = /^([A-Z][A-Z0-9_]*)=([^\0\r]*)$/.exec(line);
    if (!match || Object.hasOwn(values, match[1])) {
      throw new Error(`deploy/${name} 第 ${index + 1} 行格式有误。请使用单行 KEY=value，每个变量填写一次。`);
    }
    values[match[1]] = match[2];
  }
  return values;
}

function up() {
  let options;
  try {
    options = parseArgs({ options: { url: { type: "string" }, emails: { type: "string" }, help: { type: "boolean", short: "h" } } }).values;
  } catch {
    throw new Error(usage);
  }
  if (options.help) {
    console.log(usage);
    return 0;
  }

  const existing = existingConfigPaths(directory);
  if (!existing.length) {
    if (!options.url || !options.emails) throw new Error(usage);
    initializeCloud(directory, options);
    console.log("已生成部署配置，服务尚未启动。请在 deploy/cloud.env 填写 SMTP 设置，然后运行 node deploy/up.mjs。");
    console.log("SMTP 设置包括 AUTH_MAIL_FROM、AUTH_SMTP_HOST、AUTH_SMTP_PORT、AUTH_SMTP_USER、AUTH_SMTP_PASSWORD。可以在网页设置中配置个人模型 Key。");
    return 0;
  }
  if (existing.length !== configPaths.length) {
    const missing = configPaths.filter(path => !existing.includes(path)).map(path => `deploy/${path}`).join("、");
    throw new Error(`部署配置不完整，缺少 ${missing}。请恢复同一套配置的缺失文件后再启动。`);
  }

  const cloud = readConfig("cloud.env");
  const site = readConfig("site.env");
  const scheduler = readConfig("scheduler.env");
  const identity = cloudIdentity({ url: cloud.AUTH_APP_URL, emails: cloud.AUTH_ALLOWED_EMAILS });
  if (site.SITE_ADDRESS !== identity.url.hostname) throw new Error("deploy/site.env 的 SITE_ADDRESS 必须与 AUTH_APP_URL 的域名一致。");
  if (!cloud.PROACTIVE_CRON_SECRET || cloud.PROACTIVE_CRON_SECRET !== scheduler.PROACTIVE_CRON_SECRET) {
    throw new Error("应用与调度器的 PROACTIVE_CRON_SECRET 必须一致。");
  }
  if (options.url !== undefined || options.emails !== undefined) {
    const requested = cloudIdentity(options);
    if (requested.url.origin !== identity.url.origin || requested.emails.sort().join(",") !== identity.emails.sort().join(",")) {
      throw new Error("启动参数与现有域名或邀请名单不一致。请核对 deploy/cloud.env 和 deploy/site.env 后运行 node deploy/up.mjs。");
    }
  }

  // Validate the same production requirements as the container using only its env_file values.
  const check = spawnSync(process.execPath, ["deploy/start.mjs", "--check"], { cwd: root, env: cloud, stdio: "inherit", windowsHide: true });
  if (check.status !== 0) throw new Error("部署配置检查失败。请检查 deploy/cloud.env 中的 SMTP 等必填项，然后重试。");

  const env = { ...process.env, COMPOSE_DISABLE_ENV_FILE: "1" };
  delete env.COMPOSE_ENV_FILES;
  const compose = ["compose", "-f", join(directory, "compose.yaml")];
  const run = (args, stdio) => spawnSync("docker", [...compose, ...args], { cwd: root, env, stdio, windowsHide: true });
  const config = run(["config", "--quiet"], "ignore");
  if (config.error?.code === "ENOENT") throw new Error("找不到 Docker。请安装 Docker 和 Docker Compose 2.30.0 或更新版本。");
  if (config.status !== 0) throw new Error("Docker Compose 配置校验失败。请检查 Compose 版本和部署文件。");
  const started = run(["up", "-d", "--build"], "inherit");
  if (started.status !== 0) {
    console.error("Docker Compose 启动失败。请检查输出，修复后重新运行 node deploy/up.mjs。");
    return started.status ?? 1;
  }
  console.log(`Compose 服务已启动。域名解析和证书就绪后可访问 ${identity.url.origin}。`);
  return 0;
}

try {
  process.exitCode = up();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
