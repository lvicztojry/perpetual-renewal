// Run only once the shared SceneWorkspace and native scene routes are ready:
//   node tests/scenes-browser.mjs
// Real local API, encrypted browser storage and shared React UI; only the model
// gateway and explicitly injected transport failures are fake. No production build.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import { chromium, expect } from "@playwright/test";

const artifacts = fileURLToPath(new URL("../.tmp-native-qa/screenshots/", import.meta.url));
mkdirSync(artifacts, { recursive: true });
const key = "fixture-scenes-local-key";
const model = "fixture-scenes-model";
const password = "fixture-scenes-password";
const people = ["场景同行甲", "场景同行乙"];
const sceneName = "雨窗边的本地晚饭";
const utterance = "我把面碗轻轻推到桌子中央。";
const summary = "我们在雨窗边的本地晚饭场景里，把面碗推到桌子中央，一起听雨。";
const firstReply = "我看见桌子中央的面碗了，先坐下来一起听雨吧。";
const secondReply = "我也坐在桌旁，陪你听窗外的雨声。";
const modelRequests = [];
const gatewayErrors = [];
const slots = [];
const sockets = new Set();
let phase = "scaffold startup";
let serverLog = "";
let server;
let serverExited;
let browser;
let page;
let watchdog;
let caseWatchdog;
const cases = [];
function enterCase(name, limitMs = 45000) {
  clearTimeout(caseWatchdog);
  phase = name;
  cases.push({ name, limitMs, startedAt: new Date().toISOString() });
  console.log(`CASE ${name} (limit ${limitMs}ms)`);
  caseWatchdog = setTimeout(() => {
    console.error(`Case exceeded ${limitMs}ms: ${name}`);
    server?.kill();
    void browser?.close();
  }, limitMs);
}
const pageErrors = [];
const browserConsole = [];
const externalRequests = [];
const pending = new Set();

async function until(predicate, label, timeout = 15000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    if (await predicate()) return;
    await delay(50);
  }
  throw new Error(`Timed out (${timeout}ms): ${label}; phase=${phase}`);
}
function plan(content, status = 200) {
  let release;
  const ready = new Promise(resolve => { release = resolve; });
  const slot = { content, status, ready, release, received: false };
  slots.push(slot);
  return slot;
}
// The final backend model contract calls the speaker's reply `content`.
const structured = content => JSON.stringify({ narration: "雨轻轻落在窗外，面碗放在桌子中央。", content, objectUpdates: [] });
const gateway = createServer(async (request, response) => {
  response.setHeader("access-control-allow-origin", "*");
  response.setHeader("access-control-allow-headers", "authorization,content-type");
  response.setHeader("access-control-allow-methods", "GET,POST,OPTIONS");
  response.setHeader("content-type", "application/json");
  if (request.method === "OPTIONS") { response.writeHead(204).end(); return; }
  try {
    assert.equal(request.headers.authorization, `Bearer ${key}`);
    if (request.url === "/v1/models") { response.end(JSON.stringify({ data: [{ id: model }] })); return; }
    assert.equal(request.url, "/v1/chat/completions");
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    assert.equal(body.model, model);
    assert(Array.isArray(body.messages));
    modelRequests.push(body);
    const slot = slots.find(item => !item.received);
    assert(slot, "Unexpected model generation: every paid-equivalent call must be planned");
    slot.received = true;
    // A held reply proves intermediate UI state without relying on model speed.
    await Promise.race([slot.ready, delay(30000, undefined, { ref: false }).then(() => { throw new Error("Unreleased gateway response"); })]);
    response.writeHead(slot.status);
    response.end(JSON.stringify(slot.status === 200 ? {
      id: `fixture-${modelRequests.length}`, model,
      choices: [{ message: { role: "assistant", content: slot.content }, finish_reason: "stop" }],
      usage: { prompt_tokens: 10, completion_tokens: 20, total_tokens: 30 }
    } : { error: { message: "本地假模型：本次请求失败，请重试。", type: "fixture_error" } }));
  } catch (error) {
    gatewayErrors.push(String(error));
    response.writeHead(500).end(JSON.stringify({ error: "Invalid fixture request" }));
  }
});
gateway.on("connection", socket => { sockets.add(socket); socket.on("close", () => sockets.delete(socket)); });

const api = (path, method = "GET", body) => page.evaluate(async ({ path, method, body }) => {
  const response = await fetch(path, { method, ...(body === undefined ? {} : {
    headers: { "content-type": "application/json" }, body: JSON.stringify(body)
  }) });
  return { status: response.status, body: await response.json() };
}, { path, method, body });
function ok(result, label) {
  assert(result.status >= 200 && result.status < 300, `${label}: ${JSON.stringify(result)}`);
  return result.body;
}
async function navigate(path) {
  await page.evaluate(path => { location.hash = path; }, path);
}
async function installFaultProbe() {
  await page.evaluate(() => {
    if (window.__sceneQaFetchInstalled) return;
    window.__sceneQaFetchInstalled = true;
    const original = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      const path = input instanceof Request ? new URL(input.url).pathname : String(input);
      const method = init?.method ?? (input instanceof Request ? input.method : "GET");
      if (path === "/api/scenes" && method === "POST" && window.__sceneQa.failCreate) {
        window.__sceneQa.failCreate = false;
        window.__sceneQa.failedCreations++;
        return Response.json({ error: "本地测试：保存失败，请重试。" }, { status: 503 });
      }
      const response = await original(input, init);
      if (path.startsWith("/api/scenes")) {
        const body = await response.clone().json().catch(() => null);
        window.__sceneQa.calls.push({ path, method, status: response.status, body });
      }
      return response;
    };
  });
}
async function bellEvents() { return page.evaluate(() => window.__sceneQa.abilities); }
async function register(email) {
  await page.getByRole("button", { name: "创建账户", exact: true }).click();
  await page.getByLabel("邮箱标识").fill(email);
  await page.getByLabel("密码", { exact: true }).fill(password);
  await page.locator("form button").click();
  await expect(page.getByLabel("恢复码")).toBeVisible();
  await page.getByRole("button", { name: "我已保存，进入应用", exact: true }).click();
  await expect(page.getByRole("button", { name: "锁定", exact: true })).toBeVisible();
}
async function unlock(email) {
  await page.getByLabel("邮箱标识").fill(email);
  await page.getByLabel("密码", { exact: true }).fill(password);
  await page.locator("form button").click();
  await expect(page.getByRole("button", { name: "锁定", exact: true })).toBeVisible();
  await installFaultProbe();
}
async function assertLayout(label) {
  const animation = page.locator('dialog[data-ability][data-active="true"]');
  if (await animation.isVisible()) await animation.getByRole("button", { name: "跳过开场动画", exact: true }).click();
  await expect(animation).toHaveCount(0);
  for (const width of [320, 390, 1365]) {
    await page.setViewportSize({ width, height: width > 400 ? 900 : 844 });
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const overflow = await page.evaluate(() => ({ viewport: innerWidth, document: document.documentElement.scrollWidth,
      offenders: [...document.querySelectorAll("main input,main textarea,main select,main button,main a,[role=dialog]")]
        .filter(element => element.getClientRects().length)
        .map(element => ({ name: element.getAttribute("aria-label") || element.textContent?.trim().slice(0, 70), rect: element.getBoundingClientRect().toJSON() }))
        .filter(({ rect }) => rect.left < -1 || rect.right > innerWidth + 1)
    }));
    assert(overflow.document <= width + 1 && overflow.offenders.length === 0, `${label} ${width}px horizontal overflow: ${JSON.stringify(overflow)}`);
    await expect(page.locator('dialog[data-ability][data-active="true"]')).toHaveCount(0);
    await page.screenshot({ path: `${artifacts}/scenes-${label}-${width}.png` });
  }
  await page.setViewportSize({ width: 390, height: 844 });
}

try {
  // Bound the entire run, including cold Vite startup. Closing the browser
  // rejects any outstanding UI operation and enters the diagnostic/finally path.
  watchdog = setTimeout(() => {
    server?.kill();
    for (const socket of sockets) socket.destroy();
    void browser?.close();
  }, 240000);
  await new Promise(resolve => gateway.listen(0, "127.0.0.1", resolve));
  const gatewayOrigin = `http://127.0.0.1:${gateway.address().port}`;
  const probe = createServer();
  await new Promise(resolve => probe.listen(0, "127.0.0.1", resolve));
  const port = probe.address().port;
  await new Promise(resolve => probe.close(resolve));
  const base = `http://127.0.0.1:${port}`;
  // Keep QA output separate from native/dist, which packaging may use concurrently.
  // Preview serves completed transforms, avoiding the dev optimizer/crawler gate.
  const bootstrap = `import { build, preview } from "vite";
    const buildOptions = { outDir: "../.tmp-native-qa/scenes-preview", emptyOutDir: true, minify: false };
    await build({ build: buildOptions });
    const server = await preview({ build: buildOptions,
      preview: { host: "127.0.0.1", port: ${port}, strictPort: true } });
    server.printUrls();`;
  server = spawn(process.execPath, ["--input-type=module", "--eval", bootstrap], {
    cwd: fileURLToPath(new URL("../native/", import.meta.url)),
    env: { ...process.env, NATIVE_BROWSER_TEST: "1" }, stdio: ["ignore", "pipe", "pipe"], windowsHide: true
  });
  let spawnError;
  server.on("error", error => { spawnError = error; });
  serverExited = new Promise(resolve => server.once("exit", resolve));
  for (const stream of [server.stdout, server.stderr]) stream.on("data", chunk => { serverLog = (serverLog + chunk).slice(-32000); });
  enterCase("isolated QA build and preview readiness", 60000);
  await until(async () => {
    if (spawnError) throw spawnError;
    assert.equal(server.exitCode, null, serverLog);
    try { return (await fetch(base, { signal: AbortSignal.timeout(1000) })).ok; } catch { return false; }
  }, "QA preview ready", 45000);
  browser = await chromium.launch({ channel: "msedge", headless: true });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
  // The browser may reach only this Vite instance and this fake provider.
  await context.route("**/*", route => {
    const url = new URL(route.request().url());
    if ([base, gatewayOrigin].includes(url.origin) || ["data:", "blob:"].includes(url.protocol)) return route.continue();
    externalRequests.push(url.origin + url.pathname);
    return route.abort("blockedbyclient");
  });
  await context.addInitScript(() => {
    sessionStorage.setItem("renewal:journey-suppress:v1", "1");
    sessionStorage.setItem("renewal:intro-seen:v1", "1");
    window.__sceneQa = { abilities: [], calls: [], failedCreations: 0, failCreate: false };
    window.addEventListener("renewal:ability-intro", event => window.__sceneQa.abilities.push(event.detail));
  });
  page = await context.newPage();
  page.setDefaultTimeout(15000);
  page.setDefaultNavigationTimeout(20000);
  page.on("pageerror", error => pageErrors.push(error.message));
  page.on("console", message => { browserConsole.push(`${message.type()}: ${message.text()}`); if (browserConsole.length > 60) browserConsole.shift(); });
  page.on("request", request => pending.add(request.url()));
  page.on("requestfinished", request => pending.delete(request.url()));
  page.on("requestfailed", request => pending.delete(request.url()));
  await page.addLocatorHandler(page.getByRole("dialog", { name: "更新公告", exact: true }), dialog => dialog.getByRole("button", { name: "我知道了", exact: true }).click());
  await page.goto(base, { waitUntil: "domcontentloaded" });
  enterCase("register local account, two people and browser-only BYOK", 90000);
  await expect(page.getByLabel("邮箱标识")).toBeVisible({ timeout: 60000 });
  await register("scenes-a@example.test");
  await installFaultProbe();
  const companions = [];
  for (const name of people) {
    const created = ok(await api("/api/companions", "POST", { name, relationshipKind: "FRIEND", personality: ["自然"],
      speakingStyle: "自然简短", background: "本地场景测试人物，无现实共同过去", boundaries: "尊重用户", userAddress: "你", companionAddress: "我",
      immersionEnabled: true, proactiveMessagesEnabled: false }), "create fixture person");
    assert(created.companion.id && created.companion.conversationId);
    companions.push(created.companion);
  }
  ok(await api("/api/me/llm-credential", "PUT", { provider: "compatible", apiKey: key, baseUrl: `${gatewayOrigin}/v1`, model }), "local HTTP BYOK in native browser fixture");
  await page.evaluate(() => { window.__sceneQa.abilities = []; });
  ok(await api("/api/scenes"), "scene directory API must load before inviting people");
  await navigate("/scenes");
  await expect(page.getByRole("heading", { name: "想和谁，去哪里？", exact: true })).toBeVisible();
  await assertLayout("directory");

  enterCase("editable template, preview, failed creation and successful renewal", 60000);
  await page.getByRole("button", { name: "创造场景", exact: true }).click();
  await page.getByRole("button", { name: "坐下来吃一顿饭", exact: true }).click();
  const fields = { "场景名称": sceneName, "想进入的场景": "傍晚的房间，窗外下雨，桌上有两碗面。", "地点": "雨窗边的房间", "时间": "傍晚", "天气": "细雨", "关键物件（每行一件）": "面碗\n木桌", "想一起做什么": "一起听雨吃面" };
  for (const [label, value] of Object.entries(fields)) await page.getByLabel(label).fill(value);
  for (const [label, limit] of Object.entries({ "场景名称": 80, "想进入的场景": 2000, "地点": 120, "时间": 80, "天气": 80, "关键物件（每行一件）": 1800, "想一起做什么": 300 })) {
    await expect(page.getByLabel(label)).toHaveAttribute("maxlength", String(limit));
  }
  const invitees = page.getByRole("group", { name: "邀请同行的人", exact: true });
  // Labels include the person's speaking style as accessible supporting text.
  for (const name of people) await invitees.getByRole("checkbox", { name: new RegExp(`^${name}`) }).check();
  await assertLayout("editor");
  await page.getByRole("button", { name: "预览场景", exact: true }).click();
  const preview = page.getByRole("dialog", { name: "场景预览", exact: true });
  await expect(preview).toBeVisible();
  for (const value of [sceneName, ...people]) await expect(preview).toContainText(value);
  assert.equal(modelRequests.length, 0, "editing and preview must not call the model");
  assert.deepEqual(await bellEvents(), [], "preview must not announce creation");
  await assertLayout("preview");
  await page.evaluate(() => { window.__sceneQa.failCreate = true; });
  await preview.getByRole("button", { name: "发动生生不息", exact: true }).click();
  await until(() => page.evaluate(() => window.__sceneQa.failedCreations === 1), "injected save failure");
  await expect(preview.getByRole("alert")).toHaveText("本地测试：保存失败，请重试。");
  assert.deepEqual(await bellEvents(), [], "failed persistence must not play renewal");
  assert.equal(ok(await api("/api/scenes"), "list after failure").scenes.length, 0);
  // Implementations may leave the preview open or return to the populated editor.
  if (!await preview.isVisible()) {
    for (const [label, value] of Object.entries(fields)) await expect(page.getByLabel(label)).toHaveValue(value);
    await page.getByRole("button", { name: "预览场景", exact: true }).click();
  } else await expect(preview).toContainText(sceneName);
  await preview.getByRole("button", { name: "发动生生不息", exact: true }).click();
  await expect(page.getByRole("heading", { name: sceneName, exact: true })).toBeVisible();
  await until(async () => (await bellEvents()).length > 0, "successful renewal event");
  assert.deepEqual((await bellEvents()).map(event => event.kind), ["renewal"]);
  const renewalAnimation = page.locator('dialog[data-ability="renewal"][data-active="true"]');
  await expect(renewalAnimation).toBeVisible();
  await page.screenshot({ path: `${artifacts}/scenes-renewal-animation-390.png` });
  await renewalAnimation.getByRole("button", { name: "跳过开场动画", exact: true }).click();
  await expect(renewalAnimation).toHaveCount(0);
  const scenes = ok(await api("/api/scenes"), "created scene list").scenes;
  assert.equal(scenes.length, 1);
  const id = scenes[0].id;
  const scenePath = `/api/scenes/${id}`;
  const readScene = async () => ok(await api(scenePath), "read owned scene").scene;
  assert.deepEqual(new Set((await readScene()).companionIds), new Set(companions.map(person => person.id)));
  assert.equal(modelRequests.length, 0, "scene persistence must not fabricate a model opening");
  await assertLayout("workspace");
  await page.getByRole("link", { name: "所有场景", exact: true }).click();
  await expect(page.getByRole("heading", { name: "想和谁，去哪里？", exact: true })).toBeVisible();
  await navigate(`/scenes/${id}`);
  await expect(page.getByRole("heading", { name: sceneName, exact: true })).toBeVisible();
  assert.equal((await bellEvents()).length, 1, "reentry must not replay renewal");

  enterCase("failed first generation retains draft; retry is optimistic");
  const input = page.getByRole("textbox", { name: "说句话，或描述你的行动", exact: true });
  const send = page.getByRole("button", { name: "发送", exact: true });
  const userTurn = page.locator("p").filter({ hasText: utterance });
  await expect(input).toHaveAttribute("maxlength", "1200");
  await page.getByRole("combobox", { name: "这次想做什么", exact: true }).selectOption("act");
  const failure = plan("", 400);
  await input.fill(utterance);
  await send.click();
  await until(() => failure.received, "first generation held");
  await expect(userTurn).toBeVisible();
  assert.equal(failure.received, true, "optimistic turn must render before gateway release");
  failure.release();
  await expect(send).toBeEnabled();
  await expect(input).toHaveValue(utterance);
  assert.equal((await readScene()).turns.length, 0, "failed first reply cannot persist invented progress");
  const first = plan(structured(firstReply));
  const secondFailure = plan("", 400);
  await send.click();
  await until(() => first.received, "retried first speaker held");
  await expect(userTurn).toBeVisible();
  first.release();
  await expect(page.getByText(firstReply, { exact: true })).toBeVisible();
  // Some workspaces automatically request the next speaker; others expose the
  // same continuation control immediately. Both must expose retry on failure.
  await until(async () => secondFailure.received || await page.getByRole("button", { name: "继续听他们说", exact: true }).isVisible(), "pending second speaker");
  if (!secondFailure.received) await page.getByRole("button", { name: "继续听他们说", exact: true }).click();
  await until(() => secondFailure.received, "second speaker held");
  await expect(page.getByText(firstReply, { exact: true })).toBeVisible();
  await expect(page.getByText(secondReply, { exact: true })).toHaveCount(0);
  await page.screenshot({ path: `${artifacts}/scenes-first-reply-second-held.png` });
  secondFailure.release();
  const retry = page.getByRole("button", { name: "继续听他们说", exact: true });
  await expect(retry).toBeEnabled();
  const partial = await readScene();
  assert.equal(partial.turns.length, 1);
  assert.equal(partial.turns[0].replies.length, 1);
  assert.equal(partial.turns[0].pendingCompanionIds.length, 1);
  const second = plan(structured(secondReply));
  await retry.click();
  await until(() => second.received, "second speaker retry held");
  second.release();
  await expect(page.getByText(secondReply, { exact: true })).toBeVisible();
  let scene = await readScene();
  assert.equal(scene.turns.length, 1, "retry must not duplicate the user turn");
  assert.equal(scene.turns[0].replies.length, 2);
  assert.deepEqual(scene.turns[0].pendingCompanionIds, []);
  assert.equal((await bellEvents()).length, 1, "ordinary interaction must not replay renewal");

  enterCase("pause, reload, unlock and resume encrypted scene");
  await page.getByRole("button", { name: "暂歇片刻", exact: true }).click();
  await expect(page.getByRole("button", { name: "继续相处", exact: true })).toBeVisible();
  assert.equal((await readScene()).status, "paused");
  const beforeReloadCalls = modelRequests.length;
  await page.reload({ waitUntil: "domcontentloaded" });
  await unlock("scenes-a@example.test");
  await navigate(`/scenes/${id}`);
  await expect(page.getByRole("button", { name: "继续相处", exact: true })).toBeVisible();
  await expect(page.getByText(firstReply, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "继续相处", exact: true }).click();
  await expect(input).toBeEnabled();
  assert.equal((await readScene()).status, "active");
  assert.deepEqual(await bellEvents(), [], "reload and resume must not replay renewal");
  assert.equal(modelRequests.length, beforeReloadCalls, "resume must not regenerate replies");

  enterCase("confirmed shared memory, idempotence and later private prompt");
  await page.getByRole("button", { name: "回顾这段经历", exact: true }).click();
  await expect(page.getByRole("textbox", { name: /^共同经历回顾/ })).toHaveAttribute("maxlength", "2000");
  await page.getByRole("textbox", { name: /^共同经历回顾/ }).fill(summary);
  await page.getByRole("button", { name: "记住这段共同经历", exact: true }).click();
  await until(async () => (await readScene()).memorySavedThroughTurn > 0, "confirmed memory saved");
  scene = await readScene();
  const memories = async person => ok(await api(`/api/companions/${person.id}/memories`), "read participant memory").memories;
  const originalMemories = await Promise.all(companions.map(memories));
  for (const list of originalMemories) assert.equal(list.filter(memory => memory.content.includes(summary)).length, 1, "one confirmed memory per participant");
  ok(await api(scenePath, "POST", { action: "remember", revision: scene.revision, summary }), "repeat confirmed summary");
  const repeatedMemories = await Promise.all(companions.map(memories));
  for (let i = 0; i < companions.length; i++) assert.deepEqual(repeatedMemories[i].map(memory => memory.id).sort(), originalMemories[i].map(memory => memory.id).sort(), "remember is idempotent");
  const privateReply = plan("记得，这是我们在终焉之地创造的场景中的共同经历。");
  const privateRequest = api(`/api/conversations/${companions[0].conversationId}/messages`, "POST", { content: "还记得我们听雨吃面的共同经历吗？", clientMessageId: "scenes-private-followup" });
  await until(() => privateReply.received, "private chat reaches fake gateway");
  const prompt = modelRequests.at(-1).messages.map(message => message.content).join("\n");
  assert(prompt.includes(summary), "later private chat must retrieve the confirmed scene memory");
  assert.match(prompt, /终焉之地|虚构|创造的场景/, "prompt must identify the scene memory as fictional");
  assert.match(prompt, /现实/, "prompt must distinguish scene experience from real-world past");
  privateReply.release();
  ok(await privateRequest, "private chat with confirmed scene memory");
  await page.getByRole("button", { name: "结束这次相处", exact: true }).click();
  await until(async () => (await readScene()).status === "ended", "ended scene persisted");
  await assertLayout("ended");

  enterCase("cross-account scene and memory isolation");
  await page.getByRole("button", { name: "锁定", exact: true }).click();
  await register("scenes-b@example.test");
  assert.equal(ok(await api("/api/scenes"), "account B scene list").scenes.length, 0);
  assert.equal((await api(scenePath)).status, 404, "foreign scene read must be hidden");
  for (const action of ["pause", "resume", "end", "remember", "turn", "continue"]) {
    const result = await api(scenePath, "POST", { action, revision: scene.revision, summary, kind: "speak", content: "越权测试", clientTurnId: "foreign-turn", turnId: scene.turns[0].id });
    assert.equal(result.status, 404, `foreign scene ${action} must be hidden`);
  }
  assert.equal(ok(await api("/api/me/llm-credential"), "account B credential").credential.configured, false);
  assert.equal(ok(await api("/api/companions"), "account B companions").companions.length, 0);
  const exported = JSON.stringify(ok(await api("/api/me/export"), "account B export"));
  for (const secret of [sceneName, summary, ...companions.map(person => person.id)]) assert(!exported.includes(secret), "other account export must not expose scene data");
  await navigate("/scenes");
  await expect(page.getByRole("heading", { name: "想和谁，去哪里？", exact: true })).toBeVisible();
  await expect(page.getByText(sceneName, { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "锁定", exact: true }).click();
  await unlock("scenes-a@example.test");
  await navigate(`/scenes/${id}`);
  await expect(page.getByRole("heading", { name: sceneName, exact: true })).toBeVisible();
  assert.equal((await readScene()).status, "ended", "foreign writes must leave original state intact");
  assert.deepEqual(await bellEvents(), [], "account switches must not announce creation");
  assert.deepEqual(externalRequests, [], "all browser HTTP traffic must remain in the fixture");
  assert.deepEqual(gatewayErrors, []);
  assert.deepEqual(pageErrors, []);
  assert(slots.every(slot => slot.received), "every planned generation must be exercised");
  assert.equal(modelRequests.length, 5, "two speaker failures, two successful speakers and one private followup only");
  writeFileSync(`${artifacts}/scenes-result.json`, JSON.stringify({ ok: true, modelRequests: modelRequests.length,
    viewports: [320, 390, 1365], cases, transport: "native browser local API, fake compatible gateway", scope: "shared scene UI; excludes native device bridge and tutorial evidence" }, null, 2));
  console.log("PASS scenes native browser: creation/preview/ability events, optimistic turns, partial replies/retry, encrypted resume, confirmed memory/private prompt, account isolation; 320/390/desktop.");
} catch (error) {
  const probe = await Promise.race([page?.evaluate(() => window.__sceneQa).catch(() => null), delay(2000).then(() => null)]);
  writeFileSync(`${artifacts}/scenes-failure.json`, JSON.stringify({ phase, error: String(error), pageErrors, browserConsole, gatewayErrors, externalRequests,
    pending: [...pending], modelRequests: modelRequests.length, probe, serverLog }, null, 2));
  await page?.screenshot({ path: `${artifacts}/scenes-failure.png`, timeout: 5000 }).catch(() => undefined);
  throw error;
} finally {
  clearTimeout(watchdog);
  clearTimeout(caseWatchdog);
  for (const slot of slots) slot.release();
  await browser?.close();
  if (server?.exitCode === null) server.kill();
  if (serverExited) await Promise.race([serverExited, delay(5000)]);
  for (const socket of sockets) socket.destroy();
  await new Promise(resolve => gateway.close(resolve));
}
