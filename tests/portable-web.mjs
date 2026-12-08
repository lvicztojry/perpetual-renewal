import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { createServer } from "node:net";
import { basename, join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "@playwright/test";

const { version } = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));
const artifact = resolve(process.argv[2] ?? `dist/renewal-web-local-${version}-windows-x64.tar.gz`);
const parent = resolve(".tmp-cloud-build");
const folder = basename(artifact, ".tar.gz");
assert.match(folder, /^renewal-web-local-[a-z0-9.-]+-windows-x64$/i);
await mkdir(parent, { recursive: true });
const stage = await mkdtemp(join(parent, "portable test "));
const cwd = join(stage, folder);

const reservation = createServer();
reservation.listen(0, "127.0.0.1");
await once(reservation, "listening");
const port = reservation.address().port;
await new Promise(resolveClose => reservation.close(resolveClose));
const origin = `http://127.0.0.1:${port}`;
let launcher;
let stopped;
let browser;

function boot() {
  launcher = spawn(process.env.ComSpec ?? "cmd.exe", ["/d", "/c", "Start-Renewal.cmd", "--no-browser", "--port", String(port)], {
    cwd, stdio: ["pipe", "pipe", "pipe"], windowsHide: true
  });
  stopped = once(launcher, "close");
  let output = "";
  launcher.stdout.on("data", chunk => { output += chunk; });
  launcher.stderr.on("data", chunk => { output += chunk; });
  return (async () => {
    for (let attempts = 0; attempts < 360; attempts++) {
      if (output.includes(`Renewal is ready: ${origin}`)) return;
      assert.equal(launcher.exitCode, null, output);
      await delay(250);
    }
    assert.fail(`Portable launcher never became ready.\n${output}`);
  })();
}

async function stop() {
  if (!launcher) return;
  launcher.stdin.end();
  const [code] = await Promise.race([
    stopped,
    delay(20_000, [null], { ref: false })
  ]);
  if (code === null && launcher.exitCode === null) launcher.kill();
  launcher = undefined;
  assert.equal(code, 0, "Shutdown must cleanly stop the launcher");
  await assert.rejects(() => fetch(`${origin}/login`, { signal: AbortSignal.timeout(1_000) }));
}

async function submit(page, route) {
  const [response] = await Promise.all([
    page.waitForResponse(item => item.url() === `${origin}/api/auth/${route}`),
    page.locator("button[type=submit]").click()
  ]);
  assert.equal(response.ok(), true, `${route} failed (HTTP ${response.status()})`);
}

async function mailLink(page, label) {
  const popupReady = page.waitForEvent("popup");
  await page.getByRole("link", { name: "打开本地收件箱" }).click();
  const inbox = await popupReady;
  await inbox.getByRole("link", { name: label }).click();
  return inbox;
}

async function login(page, email, password) {
  await page.goto(`${origin}/login?mode=password`);
  await page.locator("#auth-email").fill(email);
  await page.locator("#auth-password").fill(password);
  await submit(page, "login");
  await page.waitForURL(`${origin}/`);
  const user = await request(page, `${origin}/api/me`);
  assert.equal(user.status, 200, "The browser must keep the session cookie on the loopback URL");
}

function request(page, url, body) {
  return page.evaluate(async ({ target, body }) => {
    const response = await fetch(target, body ? {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body)
    } : { cache: "no-store" });
    return { status: response.status, body: await response.json() };
  }, { target: url, body });
}

try {
  const unpack = spawnSync("tar.exe", ["-xzf", artifact, "-C", stage], { windowsHide: true });
  assert.ifError(unpack.error);
  assert.equal(unpack.status, 0, unpack.stderr?.toString());
  await boot();
  browser = await chromium.launch({ channel: "msedge", headless: true });
  const page = await browser.newPage();
  const email = "portable-user@example.test";
  const originalPassword = randomBytes(24).toString("base64url");
  const newPassword = randomBytes(24).toString("base64url");
  await page.goto(`${origin}/login?mode=register`);
  await page.locator("#auth-email").fill(email);
  await page.locator("#auth-nickname").fill("便携版测试");
  await page.locator("#auth-password").fill(originalPassword);
  await page.locator("#auth-confirmation").fill(originalPassword);
  await submit(page, "register");
  const verification = await mailLink(page, "验证邮箱");
  await submit(verification, "verify-email");
  await verification.close();
  await login(page, email, originalPassword);
  const name = "便携版测试人物";
  const created = await request(page, `${origin}/api/companions`, {
    name, relationshipKind: "FRIEND", personality: ["温和"], speakingStyle: "自然", background: "认识多年的朋友"
  });
  assert.equal(created.status, 201, created.body.error);
  const { companion } = created.body;
  const messages = `${origin}/api/conversations/${companion.conversationId}/messages`;
  const content = "重启之后还能看到这条消息。";
  const sent = await request(page, messages, { content });
  assert.equal(sent.status, 201, sent.body.error);
  const { userMessage, assistantMessage } = sent.body;
  assert.equal(userMessage.content, content);
  assert.equal(assistantMessage.metadata.provider, "mock");

  await stop();
  await boot();
  await login(page, email, originalPassword);
  const list = await request(page, `${origin}/api/companions`);
  assert(list.body.companions.some(item => item.id === companion.id && item.name === name));
  const history = await request(page, messages);
  assert(history.body.messages.some(item => item.id === userMessage.id && item.content === content));
  await page.goto(`${origin}/login?mode=forgot`);
  await page.locator("#auth-email").fill(email);
  await submit(page, "forgot-password");
  const reset = await mailLink(page, "重设密码");
  await reset.locator("#auth-password").fill(newPassword);
  await reset.locator("#auth-confirmation").fill(newPassword);
  await submit(reset, "reset-password");
  await reset.close();
  await login(page, email, newPassword);
  console.log("Portable Web archive passed: extracted launch, browser registration, verification, chat, restart persistence, and password recovery.");
} finally {
  await browser?.close();
  await stop();
  await rm(stage, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
