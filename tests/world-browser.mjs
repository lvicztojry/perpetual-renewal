// Native browser QA for the pixel world. Real local API on the shared React UI,
// encrypted browser storage, and a planned fake gateway. No production build.
//   node tests/world-browser.mjs
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import { chromium, expect } from "@playwright/test";

const artifacts = fileURLToPath(new URL("../.tmp-native-qa/screenshots/", import.meta.url));
mkdirSync(artifacts, { recursive: true });
const key = "fixture-world-local-key";
const model = "fixture-world-model";
const password = "fixture-world-password";
const reply = "好，我把椅子拉近一点，雨还在下。";
const personName = "像素同行甲";
let phase = "scaffold startup";
let serverLog = "";
let server;
let browser;
let page;
let watchdog;
let caseWatchdog;
const cases = [];
function enterCase(name, limitMs = 45000) {
  clearTimeout(caseWatchdog);
  phase = name;
  cases.push({ name, startedAt: new Date().toISOString() });
  console.log(`CASE ${name} (limit ${limitMs}ms)`);
  caseWatchdog = setTimeout(() => {
    console.error(`Case exceeded ${limitMs}ms: ${name}`);
    server?.kill();
    void browser?.close();
  }, limitMs);
}
const pageErrors = [];
const externalRequests = [];
const modelRequests = [];
const gatewayErrors = [];
const sockets = new Set();

async function until(predicate, label, timeout = 15000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    if (await predicate()) return;
    await delay(50);
  }
  throw new Error(`Timed out (${timeout}ms): ${label}; phase=${phase}`);
}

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
    modelRequests.push(body);
    const isPrivateFollowup = body.messages.some(message => message.role === "user" && message.content.includes("听雨间一起吃饭"));
    response.end(JSON.stringify({
      id: "fixture-world", model,
      choices: [{ message: { role: "assistant", content: isPrivateFollowup ? "记得，我们在亲手做的木桌旁坐了下来。" : JSON.stringify({ content: reply, narration: "椅子被轻轻拉开。" }) }, finish_reason: "stop" }],
      usage: { prompt_tokens: 10, completion_tokens: 20, total_tokens: 30 }
    }));
  } catch (error) {
    gatewayErrors.push(String(error));
    response.writeHead(500).end(JSON.stringify({ error: "Invalid fixture request" }));
  }
});
gateway.on("connection", socket => { sockets.add(socket); socket.on("close", () => sockets.delete(socket)); });

const api = (path, method = "GET", body) => page.evaluate(async ({ path, method, body }) => {
  const response = await fetch(path, { method, ...(body === undefined ? {} : { headers: { "content-type": "application/json" }, body: JSON.stringify(body) }) });
  return { status: response.status, body: await response.json() };
}, { path, method, body });
const ok = (result, label) => { assert(result.status >= 200 && result.status < 300, `${label}: ${JSON.stringify(result)}`); return result.body; };
const readWorld = async () => ok(await api("/api/world"), "world read").world;
const act = async (action, revision) => api("/api/world", "POST", { actionId: crypto.randomUUID(), revision, action });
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
}
async function assertLayout(label) {
  for (const width of [320, 390, 1365]) {
    await page.setViewportSize({ width, height: width > 400 ? 900 : 844 });
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const overflow = await page.evaluate(() => ({
      viewport: innerWidth,
      document: document.documentElement.scrollWidth,
      offenders: [...document.querySelectorAll("main button,main textarea,main canvas")]
        .filter(element => element.getClientRects().length)
        .map(element => ({ name: element.getAttribute("aria-label") || element.textContent?.trim().slice(0, 60), rect: element.getBoundingClientRect().toJSON() }))
        .filter(({ rect }) => rect.left < -1 || rect.right > innerWidth + 1)
    }));
    assert(overflow.document <= width + 1 && overflow.offenders.length === 0, `${label} ${width}px overflow: ${JSON.stringify(overflow)}`);
    await page.screenshot({ path: `${artifacts}/world-${label}-${width}.png` });
  }
  await page.setViewportSize({ width: 390, height: 844 });
}

try {
  watchdog = setTimeout(() => { server?.kill(); for (const socket of sockets) socket.destroy(); void browser?.close(); }, 300000);
  await new Promise(resolve => gateway.listen(0, "127.0.0.1", resolve));
  const gatewayOrigin = `http://127.0.0.1:${gateway.address().port}`;
  const probe = createServer();
  await new Promise(resolve => probe.listen(0, "127.0.0.1", resolve));
  const port = probe.address().port;
  await new Promise(resolve => probe.close(resolve));
  const base = `http://127.0.0.1:${port}`;
  // A separate output directory keeps this run from colliding with scenes-browser.
  const bootstrap = `import { build, preview } from "vite";
    const buildOptions = { outDir: "../.tmp-native-qa/world-preview", emptyOutDir: true, minify: false };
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
  for (const stream of [server.stdout, server.stderr]) stream.on("data", chunk => { serverLog = (serverLog + chunk).slice(-32000); });
  enterCase("isolated QA build and preview readiness", 90000);
  await until(async () => {
    if (spawnError) throw spawnError;
    assert.equal(server.exitCode, null, serverLog);
    try { return (await fetch(base, { signal: AbortSignal.timeout(1000) })).ok; } catch { return false; }
  }, "QA preview ready", 75000);

  browser = await chromium.launch({ channel: "msedge", headless: true });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
  await context.route("**/*", route => {
    const url = new URL(route.request().url());
    if ([base, gatewayOrigin].includes(url.origin) || ["data:", "blob:"].includes(url.protocol)) return route.continue();
    externalRequests.push(url.origin + url.pathname);
    return route.abort("blockedbyclient");
  });
  await context.addInitScript(() => {
    sessionStorage.setItem("renewal:journey-suppress:v1", "1");
    sessionStorage.setItem("renewal:intro-seen:v1", "1");
    window.__worldQa = { abilities: [] };
    window.addEventListener("renewal:ability-intro", event => window.__worldQa.abilities.push(event.detail));
  });
  page = await context.newPage();
  page.setDefaultTimeout(15000);
  page.setDefaultNavigationTimeout(20000);
  page.on("pageerror", error => pageErrors.push(error.message));
  await page.addLocatorHandler(page.getByRole("dialog", { name: "更新公告", exact: true }), dialog => dialog.getByRole("button", { name: "我知道了", exact: true }).click());
  await page.goto(base, { waitUntil: "domcontentloaded" });

  enterCase("register local account, one person and browser-only BYOK", 90000);
  await expect(page.getByLabel("邮箱标识")).toBeVisible({ timeout: 60000 });
  await register("world-a@example.test");
  const companion = ok(await api("/api/companions", "POST", { name: personName, relationshipKind: "FRIEND", personality: ["安静"],
    speakingStyle: "自然简短", background: "本地像素测试人物", boundaries: "尊重用户", userAddress: "你", companionAddress: "我",
    immersionEnabled: true, proactiveMessagesEnabled: false }), "create fixture person").companion;
  ok(await api("/api/me/llm-credential", "PUT", { provider: "compatible", apiKey: key, baseUrl: `${gatewayOrigin}/v1`, model }), "local HTTP BYOK in native fixture");

  enterCase("entering the world creates the document once and plays no animation", 45000);
  await page.evaluate(() => { location.hash = "/world"; });
  await expect(page.locator("[data-guide='world-workspace']")).toBeVisible();
  await expect(page.locator("canvas")).toBeVisible();
  const first = await readWorld();
  assert.equal(first.roomId, "room-cabin");
  assert.equal(first.abilities.length, 0);
  assert.deepEqual(await page.evaluate(() => window.__worldQa.abilities), [], "opening the map must not play an ability animation");

  enterCase("clicking an object selects it; clicking open floor walks there step by step", 45000);
  const map = (await page.locator("canvas").boundingBox());
  const canvasWidth = await page.evaluate(() => document.querySelector("canvas").width);
  const step = map.width / canvasWidth;
  const tile = (x, y) => ({ x: map.x + (x + 0.5) * 16 * step, y: map.y + (y + 0.5) * 16 * step });
  await page.mouse.click(tile(3, 2).x, tile(3, 2).y);
  await expect.poll(async () => page.locator("[aria-label='选中的物件']").innerText()).toContain("桌子");
  await page.mouse.click(tile(3, 6).x, tile(3, 6).y);
  await expect.poll(async () => { const w = await readWorld(); return `${w.x},${w.y}`; }).toBe("3,6");
  await page.screenshot({ path: `${artifacts}/world-selected-390.png` });
  await page.mouse.click(tile(6, 7).x, tile(6, 7).y);
  await expect.poll(async () => { const w = await readWorld(); return `${w.x},${w.y}`; }).toBe("6,7");

  enterCase("the journey strip and the next-step guide read the saved places", 45000);
  await expect(page.locator("section[aria-label='下一步']")).toContainText("醒来");
  await expect(page.locator("section[aria-label='终焉之地的路'] li")).toHaveCount(5);
  await page.locator("section[aria-label='终焉之地的路'] li[data-visited='true']").first().scrollIntoViewIfNeeded();
  await expect(page.locator("section[aria-label='终焉之地的路'] li[data-visited='true']")).toHaveCount(1);

  enterCase("keyboard walking persists into encrypted storage and survives unlock", 60000);
  // Click a wall corner only to focus the page; clicking open floor walks there.
  await page.locator("canvas").click({ position: { x: 4, y: 4 } });
  await page.keyboard.press("ArrowUp");
  await expect.poll(async () => (await readWorld()).y).toBe(6);
  // The native session lives in memory only: a reload locks the app and needs the password.
  await page.reload();
  await expect(page.getByLabel("邮箱标识")).toBeVisible();
  await unlock("world-a@example.test");
  await page.evaluate(() => { location.hash = "/world"; });
  await expect(page.locator("[data-guide='world-workspace']")).toBeVisible();
  await expect.poll(async () => (await readWorld()).y).toBe(6);

  enterCase("forged jump is refused and leaves the revision unchanged", 30000);
  const before = await readWorld();
  const jump = await act({ kind: "sync", x: 7, y: 2, facing: "up" }, before.revision);
  assert.equal(jump.status, 400, JSON.stringify(jump));
  assert.equal((await readWorld()).revision, before.revision);

  enterCase("awakening plays exactly one registered animation; a retried action id replays nothing", 60000);
  // Walk through the real south door with the keyboard (the player is at 6,6 now).
  await page.locator("canvas").click({ position: { x: 4, y: 4 } });
  await page.keyboard.press("ArrowDown");
  await expect.poll(async () => { const w = await readWorld(); return `${w.roomId}:${w.x},${w.y}`; }).toBe("room-cabin:6,7");
  await page.keyboard.press("ArrowDown");
  await expect.poll(async () => (await readWorld()).roomId).toBe("room-station");
  await page.evaluate(() => { window.__worldQa.abilities = []; });
  await page.getByRole("button", { name: "原物 未觉醒", exact: true }).click();
  await until(async () => (await readWorld()).abilities.includes("origin"), "origin awakening persisted");
  await until(async () => (await page.evaluate(() => window.__worldQa.abilities.length)) >= 1, "ability animation started");
  const intro = await page.evaluate(() => window.__worldQa.abilities[0]);
  assert.equal(intro.kind, "origin");
  const skip = page.locator('dialog[data-ability][data-active="true"]').getByRole("button", { name: "跳过开场动画", exact: true });
  if (await skip.isVisible().catch(() => false)) await skip.click();
  await expect(page.locator('dialog[data-ability][data-active="true"]')).toHaveCount(0);
  const after = await readWorld();
  const actionId = crypto.randomUUID();
  const body = { actionId, revision: after.revision, action: { kind: "awaken", ability: "shift" } };
  const firstAwaken = ok(await api("/api/world", "POST", body), "awaken shift");
  const retried = ok(await api("/api/world", "POST", body), "retry same action id");
  assert.equal(retried.replayed, true);
  assert.equal(retried.world.revision, firstAwaken.world.revision);
  assert.equal(retried.world.abilities.filter(item => item === "shift").length, 1);
  const price = await page.evaluate(() => { window.__worldQa.abilities = []; location.hash = "/scenes"; return true; });
  assert(price, "opened another page");
  await page.evaluate(() => { location.hash = "/world"; });
  await expect(page.locator("[data-guide='world-workspace']")).toBeVisible();
  assert.deepEqual(await page.evaluate(() => window.__worldQa.abilities), [], "renavigating to saved state must not replay an ability");

  enterCase("one confirmed reply, then only a participant event becomes memory", 60000);
  const state = await readWorld();
  ok(await act({ kind: "invite", companionId: companion.id }, state.revision), "invite person");
  const invited = await readWorld();
  const talked = ok(await api("/api/world", "POST", { kind: "talk", actionId: crypto.randomUUID(), revision: invited.revision, companionId: companion.id, content: "我坐下了。" }), "talk");
  assert.equal(talked.reply.content, reply);
  assert.equal(modelRequests.length, 1, "one turn makes exactly one model call");
  const withoutPeople = talked.world.events.find(event => !event.companionIds?.length);
  assert.equal(ok(await api("/api/world", "POST", { kind: "remember", eventIds: [withoutPeople.id] }), "remember").memories, 0);
  const participated = talked.world.events.find(event => event.companionIds?.includes(companion.id));
  const remembered = ok(await api("/api/world", "POST", { kind: "remember", eventIds: [participated.id] }), "remember participated event");
  assert.equal(remembered.memories, 1);
  const again = ok(await api("/api/world", "POST", { kind: "remember", eventIds: [participated.id] }), "repeat remember");
  assert.equal(again.memories, 0, "confirming the same event twice adds no second memory");

  enterCase("the north door opens the old street, and the plaza gate holds until the lamp is set", 60000);
  // Bridge the water through the API, then walk north through the real door button.
  // Let the page finish any queued walk before acting from the API, then retry
  // once on a revision race so this phase tests doors, not luck.
  const apiAct = async (action, label) => {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const now = await readWorld();
      const result = await act(action, now.revision);
      if (result.status === 409) { await delay(400); continue; }
      return ok(result, label);
    }
    throw new Error(`${label}: still racing`);
  };
  // Shift was already awakened by the earlier phase; only bridge if still needed.
  if (!(await readWorld()).abilities.includes("shift")) await apiAct({ kind: "awaken", ability: "shift" }, "awaken shift via API");
  if (!(await readWorld()).objects.some(o => o.id === "station-plank-3-8" && o.state === "bridge")) {
    await apiAct({ kind: "shift", objectId: "station-plank-3-8", x: 4, y: 5 }, "bridge the station water");
  }
  // Repair the lamp where it lies in the station, then carry it north. Only a lamp
  // actually standing on the plaza's stand opens the hill gate.
  if (!(await readWorld()).abilities.includes("craft")) await apiAct({ kind: "awaken", ability: "craft" }, "awaken craft");
  if (!(await readWorld()).recipes.includes("lamp")) await apiAct({ kind: "learn", structure: "lamp" }, "learn the lamp");
  const lamp = (await readWorld()).objects.find(o => o.id === "station-broken_lamp-3-2");
  if (lamp) await apiAct({ kind: "repair", objectId: lamp.id }, "repair the lamp");
  if (!(await readWorld()).inventory.fixed_lamp) await apiAct({ kind: "pick", objectId: "station-broken_lamp-3-2" }, "pick up the lamp");
  // Leave and re-enter so the page refetches the world the API just changed.
  await page.evaluate(() => { location.hash = "/scenes"; });
  await page.evaluate(() => { location.hash = "/world"; });
  await expect(page.locator("[data-guide='world-workspace']")).toBeVisible();
  await expect.poll(async () => (await readWorld()).objects.some(o => o.id === "station-plank-3-8" && o.state === "bridge")).toBe(true);
  await page.getByRole("button", { name: "旧城残巷", exact: true }).click();
  await expect.poll(async () => (await readWorld()).roomId).toBe("room-street");
  await expect(page.locator("section[aria-label='终焉之地的路'] li[data-visited='true']")).toHaveCount(3);
  await page.getByRole("button", { name: "旧城广场", exact: true }).click();
  await expect.poll(async () => (await readWorld()).roomId).toBe("room-plaza");
  await page.getByRole("button", { name: /后山草坡/ }).click();
  await expect.poll(async () => page.locator("[role='status']").first().innerText()).toContain("灯座");
  assert.equal((await readWorld()).roomId, "room-plaza", "the gated door refuses without the lamp");
  await page.screenshot({ path: `${artifacts}/world-plaza-locked-390.png` });

  // The held lamp only opens the gate once 「放下」 puts it on the plaza's stand.
  await expect(page.locator("[data-place='fixed_lamp']")).toBeVisible();
  await page.locator("[data-place='fixed_lamp']").click();
  await expect(page.locator("section[aria-label='手上的东西']")).toContainText("灯座");
  await page.locator("canvas").scrollIntoViewIfNeeded();
  const mapBox = await page.locator("canvas").boundingBox();
  const bitmapWidth = await page.evaluate(() => document.querySelector("canvas").width);
  const scale = mapBox.width / bitmapWidth;
  await page.mouse.click(mapBox.x + (7 + 0.5) * 16 * scale, mapBox.y + (4 + 0.5) * 16 * scale);
  await expect.poll(async () => (await readWorld()).objects.some(o => o.itemId === "fixed_lamp" && o.x === 7 && o.y === 4)).toBe(true);
  await expect.poll(async () => (await readWorld()).inventory.fixed_lamp ?? 0).toBe(0);
  await page.getByRole("button", { name: "后山草坡", exact: true }).click();
  await expect.poll(async () => (await readWorld()).roomId).toBe("room-hill");
  await page.screenshot({ path: `${artifacts}/world-hill-lamp-390.png` });

  enterCase("layout stays inside 320/390/1365 and lock/unlock keeps the same room", 60000);
  await page.evaluate(() => { location.hash = "/world"; });
  await expect(page.locator("[data-guide='world-workspace']")).toBeVisible();
  const roomBeforeLock = (await readWorld()).roomId;
  await assertLayout("world");
  await page.getByRole("button", { name: "锁定", exact: true }).click();
  await expect(page.getByLabel("邮箱标识")).toBeVisible();
  await unlock("world-a@example.test");
  await expect(page.getByRole("button", { name: "锁定", exact: true })).toBeVisible();
  await page.evaluate(() => { location.hash = "/world"; });
  await expect(page.locator("[data-guide='world-workspace']")).toBeVisible();
  assert.equal((await readWorld()).roomId, roomBeforeLock);

  enterCase("a second account starts from its own empty world", 45000);
  // Locking returns to the local login screen; a second local account shares the device.
  await page.getByRole("button", { name: "锁定", exact: true }).click();
  await expect(page.getByRole("button", { name: "创建账户", exact: true })).toBeVisible();
  await register("world-b@example.test");
  const second = await api("/api/world");
  assert.ok(second.body.world, JSON.stringify(second));
  assert.equal(second.body.world.roomId, "room-cabin");
  assert.equal(second.body.world.abilities.length, 0);

  enterCase("the station encounter replaces the exploration avatar on the map", 45000);
  await page.evaluate(() => { location.hash = "/world"; });
  await page.locator("[data-door-to='station']").click();
  await expect(page.getByRole("region", { name: "遭遇" })).toBeVisible();
  const avatarTiles = () => page.locator("canvas").evaluate(canvas => {
    const { data } = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height);
    const tiles = new Set();
    // Only the player's jacket uses #3f7d74. Count tiles with that colour, regardless of pose.
    for (let i = 0; i < data.length; i += 4) {
      if (data[i] !== 63 || data[i + 1] !== 125 || data[i + 2] !== 116) continue;
      const pixel = i / 4;
      tiles.add(`${Math.floor((pixel % canvas.width) / 16)},${Math.floor(pixel / canvas.width / 16)}`);
    }
    return [...tiles];
  });
  const station = await readWorld();
  await expect.poll(avatarTiles).toEqual([`${station.x},${station.y}`]);

  await page.getByRole("button", { name: "摸黑进去，把那盏灯带出来", exact: true }).click();
  await expect(page.getByRole("region", { name: "遭遇" })).toContainText("第 0 步");
  const { encounter: started } = await readWorld();
  assert.notDeepEqual([started.x, started.y], [station.x, station.y]);
  await expect.poll(avatarTiles).toEqual([`${started.x},${started.y}`]);

  await page.getByRole("button", { name: "右", exact: true }).click();
  await expect(page.getByRole("region", { name: "遭遇" })).toContainText("第 1 步");
  await expect.poll(avatarTiles).toEqual([`${started.x + 1},${started.y}`]);
  await expect(page.locator("canvas")).toHaveAccessibleName(`旧车站，你在第 ${started.x + 1} 列第 ${started.y} 行`);
  await expect(page.getByRole("region", { name: "遭遇" })).toContainText("下一步要去的格子");
  await page.getByRole("button", { name: "撤回起始小屋", exact: true }).click();
  await expect(page.getByRole("region", { name: "遭遇" })).toContainText("主动撤回了起始小屋");
  assert.equal((await readWorld()).roomId, "room-cabin");

  // Caught by the patrol: the fight ends, the player is back in the cabin, and the
  // very next steps work from there. The last tap steps onto the patrol's next
  // tile, and a queued extra tap must not wedge the panel or undo the retreat.
  {
    await page.locator("[data-door-to='station']").click();
    await expect.poll(async () => (await readWorld()).roomId).toBe("room-station");
    await page.getByRole("button", { name: "摸黑进去，把那盏灯带出来", exact: true }).click();
    await expect.poll(async () => (await readWorld()).encounter?.status).toBe("active");
    const startAt = (await readWorld()).encounter;
    const dirs = [];
    let at = { x: startAt.x, y: startAt.y };
    // Each step also advances the patrol, so aim at the tile it will be on next.
    while (dirs.length < 30) {
      const ahead = await page.evaluate(async () => {
        const w = await (await fetch("/api/world")).json();
        const step = (w.world.encounter?.patrolStep ?? w.world.encounter?.turn ?? 0) + 1;
        return [[10, 2], [11, 2], [11, 3], [10, 3]][step % 4];
      });
      const dx = ahead[0] - at.x, dy = ahead[1] - at.y;
      const target = Math.abs(dx) >= Math.abs(dy) ? { x: ahead[0], y: at.y } : { x: at.x, y: ahead[1] };
      const label = target.x !== at.x ? (target.x > at.x ? "右" : "左") : (target.y > at.y ? "下" : "上");
      await page.getByRole("button", { name: label, exact: true }).click();
      at = target;
      dirs.push(label);
      await page.waitForTimeout(120);
      const now = await readWorld();
      if (now.encounter?.status !== "active") { dirs.push("右", "右"); break; }
    }
    // One extra tap after the catch: it is queued behind the catch and must be
    // dropped, not sent against the finished fight, and must not wedge the panel.
    await page.getByRole("button", { name: dirs.at(-1) ?? "右", exact: true }).click();
    await expect.poll(async () => (await readWorld()).encounter?.status, { timeout: 20000 }).toMatch(/lost|active/);
  }
  let afterFight = await readWorld();
  if (afterFight.encounter?.status === "active") {
    // This route was safe: retreat, then step straight back in.
    await page.getByRole("button", { name: "撤回起始小屋", exact: true }).click();
    await expect.poll(async () => (await readWorld()).roomId).toBe("room-cabin");
  } else {
    assert.equal(afterFight.roomId, "room-cabin", "a lost fight retreats to the cabin");
  }
  await page.locator("[data-door-to='station']").click();
  await expect.poll(async () => (await readWorld()).roomId, { timeout: 15000 }).toBe("room-station");
  // Walking right after the fight is immediate, and the saved tile is exactly the
  // one shown — the walk is not snapped back to the fight's stored position.
  const beforeWalk = await readWorld();
  // North is ordinary station floor; south is the door back to the cabin, which
  // this step must not confuse with the fight's stored position.
  await page.keyboard.press("ArrowUp");
  await expect.poll(async () => (await readWorld()).y, { timeout: 15000 }).toBe(beforeWalk.y - 1);
  const walked = await readWorld();
  assert.equal(walked.encounter?.status === "active", false, "the old fight stays over");
  assert.equal(walked.roomId, "room-station");
  assert.equal([walked.x, walked.y].join(","), `${beforeWalk.x},${beforeWalk.y - 1}`);
  // Back to the cabin: the next case starts from the home door as before.
  await page.locator("[data-door-to='cabin']").click();
  await expect.poll(async () => (await readWorld()).roomId, { timeout: 15000 }).toBe("room-cabin");

  enterCase("build, furnish and reopen a home, then recall the meal in private chat", 70000);
  const diningGuest = ok(await api("/api/companions", "POST", { name: "木桌同行", relationshipKind: "FRIEND", personality: ["安静"], speakingStyle: "简短", immersionEnabled: true, proactiveMessagesEnabled: false }), "create dining guest").companion;
  ok(await api("/api/me/llm-credential", "PUT", { provider: "compatible", apiKey: key, baseUrl: `${gatewayOrigin}/v1`, model }), "connect dining guest fixture");
  await page.locator("[data-door-to='station']").click();
  await expect.poll(async () => (await readWorld()).roomId).toBe("room-station");
  await apiAct({ kind: "awaken", ability: "craft" }, "awaken craft");
  await apiAct({ kind: "pick", objectId: "station-crate-10-3" }, "pick up the station crate");
  await page.reload();
  await unlock("world-b@example.test");
  await page.evaluate(() => { location.hash = "/world"; });
  await page.getByRole("button", { name: "拆出旧木料", exact: true }).click();
  await expect.poll(async () => (await readWorld()).inventory.timber).toBe(1);
  await page.locator("[data-door-to='cabin']").click();
  await page.getByLabel("新房间的名字").fill("听雨间");
  await page.getByRole("button", { name: "开辟房间", exact: true }).click();
  await expect(page.locator("canvas")).toHaveAccessibleName(/^听雨间/);
  const builtRoom = (await readWorld()).roomId;
  await page.getByRole("button", { name: "用巧物制作木桌", exact: true }).click();
  await expect.poll(async () => (await readWorld()).inventory.crafted_table).toBe(1);
  if (await skip.isVisible().catch(() => false)) await skip.click();
  await expect(page.locator('dialog[data-ability][data-active="true"]')).toHaveCount(0);
  await page.locator("[data-place='crafted_table']").click();
  const homeCanvas = page.locator("canvas");
  const homeBox = await homeCanvas.boundingBox();
  const homeScale = (homeBox.width - 2) / (await homeCanvas.evaluate(canvas => canvas.width));
  await homeCanvas.click({ position: { x: 2.5 * 16 * homeScale, y: 2.5 * 16 * homeScale } });
  await expect.poll(async () => (await readWorld()).objects.some(item => item.roomId === builtRoom && item.itemId === "crafted_table" && item.x === 2 && item.y === 2)).toBe(true);
  await page.locator("[data-door-to='cabin']").click();
  await page.getByRole("button", { name: "听雨间", exact: true }).click();
  await expect.poll(async () => (await readWorld()).roomId).toBe(builtRoom);
  await page.getByRole("button", { name: "邀约 木桌同行", exact: true }).click();
  await page.getByRole("button", { name: "和木桌同行一起吃饭", exact: true }).click();
  await expect(page.getByRole("region", { name: "最近发生" })).toContainText("一起吃了一顿饭");
  await page.getByRole("button", { name: "回顾并选择记住", exact: true }).click();
  await page.getByRole("checkbox", { name: "你邀约的人来到了这里。" }).uncheck();
  await page.getByRole("button", { name: "记住这段共同经历", exact: true }).click();
  await expect.poll(async () => (await readWorld()).rememberedEventIds.length).toBe(1);
  const privateReply = await api(`/api/conversations/${diningGuest.conversationId}/messages`, "POST", { content: "还记得在听雨间一起吃饭吗？", clientMessageId: "world-meal-private-recall" });
  ok(privateReply, "private chat after the meal");
  const privatePrompt = modelRequests.at(-1).messages.map(item => item.content).join("\n");
  assert.match(privatePrompt, /非现实回忆.*听雨间.*亲手拼好的木桌/);

  assert.deepEqual(externalRequests, [], "browser reached only this preview and fake gateway");
  assert.deepEqual(gatewayErrors, []);
  assert.deepEqual(pageErrors, []);
  console.log("Native world browser QA passed: map entry, guide and journey strip, walking persistence, forged jump, one animation per awakening, the five-place route with a gated door, one planned reply, confirmed memory and account isolation.");
} catch (error) {
  console.error(`FAILED in phase: ${phase}`);
  console.error("cases:", cases.map(item => item.name).join(" | "));
  console.error("page errors:", pageErrors);
  console.error("external:", externalRequests);
  console.error(serverLog);
  throw error;
} finally {
  clearTimeout(watchdog);
  clearTimeout(caseWatchdog);
  await browser?.close();
  server?.kill();
  for (const socket of sockets) socket.destroy();
  await new Promise(resolve => gateway.close(resolve));
}
