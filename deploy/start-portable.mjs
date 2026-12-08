import { spawn } from "node:child_process";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, realpath, rename, rm, writeFile } from "node:fs/promises";
import { connect, createServer } from "node:net";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { startLocalInbox } from "./local-inbox.mjs";
import { createScheduler } from "./scheduler.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const app = join(root, "app");
const data = join(root, "data");
const db = join(data, "postgres");
const pg = join(root, "runtime", "postgres", "bin");
const host = "127.0.0.1";
const windowsEnv = Object.fromEntries(Object.entries(process.env).filter(([key]) =>
  ["SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "TEMP", "TMP", "COMSPEC", "PATH", "PATHEXT", "USERPROFILE", "APPDATA", "LOCALAPPDATA"].includes(key.toUpperCase())
));
const controller = new AbortController();

function run(binary, args, { env = windowsEnv, cwd = root, stdio = "inherit" } = {}) {
  const child = spawn(binary, args, { cwd, env, stdio, windowsHide: true });
  const done = new Promise(resolve => {
    child.once("exit", code => resolve(code));
    child.once("error", () => resolve(1));
  });
  return { child, done };
}

async function checked(binary, args, failure, options) {
  if (await run(binary, args, options).done !== 0) throw new Error(failure);
}

async function freePort(port = 0) {
  const probe = createServer();
  const selected = await new Promise((resolve, reject) => {
    probe.once("error", reject);
    probe.listen(port, host, () => resolve(probe.address().port));
  });
  await new Promise(resolve => probe.close(resolve));
  return selected;
}

function acceptsConnections(port) {
  return new Promise(resolve => {
    const socket = connect({ host, port });
    function finish(ok) {
      socket.destroy();
      resolve(ok);
    }
    socket.setTimeout(500, () => finish(false));
    socket.once("error", () => finish(false));
    socket.once("connect", () => finish(true));
  });
}

async function ready(service, probe, name) {
  const end = Date.now() + 45_000;
  while (Date.now() < end) {
    controller.signal.throwIfAborted();
    const status = await Promise.race([service.done.then(() => "exited"), probe()]);
    if (status === true) return;
    if (status === "exited") break;
    await delay(250, undefined, { signal: controller.signal });
  }
  throw new Error(`${name} did not start. Check the messages above.`);
}

async function acquireLaunchLock() {
  const id = createHash("sha256").update((await realpath(root)).toLowerCase()).digest("hex").slice(0, 24);
  const lock = createServer(socket => socket.destroy());
  await new Promise((resolve, reject) => {
    lock.once("error", error => reject(error.code === "EADDRINUSE"
      ? new Error("This copy of Renewal is already running.") : error));
    lock.listen(`\\\\.\\pipe\\renewal-portable-${id}`, resolve);
  });
  return lock;
}

async function loadSecrets() {
  const file = join(data, "keys.json");
  const names = ["database", "cookie", "vault", "cron"];
  if (!existsSync(file)) {
    if (existsSync(join(db, "PG_VERSION"))) throw new Error("Restore data/keys.json from your backup before starting.");
    const initial = Object.fromEntries(names.map(name => [name, randomBytes(32).toString("hex")]));
    const pending = join(data, `keys-${randomUUID()}.tmp`);
    await writeFile(pending, JSON.stringify(initial), { mode: 0o600, flag: "wx" });
    await rename(pending, file);
  }
  const secrets = JSON.parse(await readFile(file, "utf8"));
  if (!names.every(name => typeof secrets[name] === "string" && /^[0-9a-f]{64}$/.test(secrets[name]))) {
    throw new Error("The local keys file is invalid. Restore it from your backup.");
  }
  return secrets;
}

async function initializeDatabase(password) {
  if (existsSync(join(db, "PG_VERSION"))) return;
  const temporary = join(data, `init-${randomUUID()}`);
  const passwordFile = `${temporary}.key`;
  console.log("Preparing the local database for first use...");
  try {
    await writeFile(passwordFile, `${password}\n`, { mode: 0o600, flag: "wx" });
    await checked(join(pg, "initdb.exe"), [
      "-D", temporary, "--username=renewal", "--auth=scram-sha-256", "--encoding=UTF8",
      "--locale=C", "--no-instructions", `--pwfile=${passwordFile}`
    ], "Local database setup failed.");
    await rename(temporary, db);
  } finally {
    await rm(passwordFile, { force: true });
  }
}

async function main() {
  if (/[^\x20-\x7e]/.test(root)) {
    throw new Error("请将整个解压目录移到英文路径，例如 D:\\Renewal，再启动应用。");
  }
  const { values } = parseArgs({ options: { port: { type: "string", default: "3301" }, "no-browser": { type: "boolean" } } });
  const port = Number(values.port);
  if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error("Use a port between 1024 and 65535.");
  for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => controller.abort());
  if (values["no-browser"] && !process.stdin.isTTY) {
    process.stdin.once("end", () => controller.abort());
    process.stdin.resume();
  }
  await mkdir(data, { recursive: true });
  const lock = await acquireLaunchLock();
  const origin = `http://${host}:${port}`;
  let database;
  let server;
  let inbox;
  let scheduler;
  try {
    await freePort(port).catch(() => { throw new Error(`Port ${port} is in use. Close that app or start Renewal with --port 3302.`); });
    const secrets = await loadSecrets();
    await initializeDatabase(secrets.database);
    controller.signal.throwIfAborted();
    const dbPort = await freePort();
    database = run(join(pg, "postgres.exe"), ["-D", db, "-h", host, "-p", String(dbPort)]);
    await ready(database, async () => {
      const status = await readFile(join(db, "postmaster.pid"), "utf8").catch(() => "");
      return status.split(/\r?\n/)[7]?.trim() === "ready" && acceptsConnections(dbPort);
    }, "PostgreSQL");
    const databaseUrl = new URL(`postgresql://${host}:${dbPort}/postgres?sslmode=disable`);
    databaseUrl.username = "renewal";
    databaseUrl.password = secrets.database;
    console.log("Checking database updates...");
    await checked(process.execPath, [
      join(app, "node_modules", "prisma", "build", "index.js"), "migrate", "deploy", "--schema", join(app, "prisma", "schema.prisma")
    ], "Local database update failed.", { env: { ...windowsEnv, DATABASE_URL: databaseUrl.href }, cwd: app });
    controller.signal.throwIfAborted();
    const mailKey = randomBytes(32).toString("hex");
    inbox = await startLocalInbox({ appOrigin: origin, key: mailKey });
    const env = {
      ...windowsEnv,
      DATABASE_URL: databaseUrl.href,
      NODE_ENV: "production",
      NEXT_TELEMETRY_DISABLED: "1",
      HOSTNAME: host,
      PORT: String(port),
      RENEWAL_PORTABLE_LOCAL: "1",
      SESSION_COOKIE_SECRET: secrets.cookie,
      USER_KEY_VAULT_SECRET: secrets.vault,
      PROACTIVE_CRON_SECRET: secrets.cron,
      AUTH_APP_URL: origin,
      AUTH_MAIL_TRANSPORT: "http",
      AUTH_MAIL_FROM: "Renewal <renewal@local.invalid>",
      AUTH_MAIL_API_URL: `${inbox.origin}/mail`,
      AUTH_MAIL_API_KEY: mailKey
    };
    server = run(process.execPath, [join(app, "server.js")], { cwd: app, env });
    await ready(server, async () => {
      const response = await fetch(`${origin}/login`, { signal: AbortSignal.timeout(1500) }).catch(() => null);
      if (!response) return false;
      await response.body?.cancel();
      return response.ok;
    }, "Renewal");
    console.log(`Renewal is ready: ${origin}`);
    console.log("Keep this window open. Press Ctrl+C to stop.");
    if (!values["no-browser"]) {
      run(join(windowsEnv.SystemRoot ?? windowsEnv.SYSTEMROOT ?? "C:\\Windows", "System32", "rundll32.exe"),
        ["url.dll,FileProtocolHandler", origin], { stdio: "ignore" });
    }
    const tick = createScheduler({ origin, secret: secrets.cron });
    scheduler = Promise.all(["private", "groups"].map(async kind => {
      while (!controller.signal.aborted) {
        await tick(kind, controller.signal).catch(() => {});
        await delay(60_000, undefined, { signal: controller.signal }).catch(() => {});
      }
    }));
    const exitMessage = await Promise.race([
      server.done.then(() => "The local web service stopped."),
      database.done.then(() => "The local database stopped."),
      scheduler.then(() => null)
    ]);
    if (exitMessage && !controller.signal.aborted) throw new Error(exitMessage);
  } finally {
    controller.abort();
    await scheduler;
    if (server?.child.exitCode === null) {
      server.child.kill();
      await server.done;
    }
    await inbox?.close();
    if (database?.child.exitCode === null) {
      const stop = run(join(pg, "pg_ctl.exe"), ["stop", "-D", db, "-m", "fast", "-w", "-t", "15"], { stdio: "ignore" });
      if (await stop.done !== 0 && database.child.exitCode === null) database.child.kill();
      await database.done;
    }
    lock.close();
    process.stdin.pause();
  }
}

main().catch(error => {
  if (error.name === "AbortError") return;
  console.error(error instanceof SyntaxError ? "A local configuration file could not be read." : error.message);
  process.exitCode = 1;
  process.stdin.pause();
});
