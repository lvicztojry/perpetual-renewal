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
async function clickWorldTile(canvas, x, y) {
  const position = await canvas.evaluate((element, { x, y }) => ({
    x: (x + 0.5) * 16 * element.clientWidth / element.width,
    y: (y + 0.5) * 16 * element.clientHeight / element.height
  }), { x, y });
  await canvas.click({ position });
}
async function assertJourney(visited) {
  await page.getByRole("button", { name: "日志", exact: true }).click();
  const questLog = page.getByRole("dialog", { name: "任务日志" });
  const route = questLog.getByRole("region", { name: "终焉之地的路" });
  await expect(route.getByRole("listitem")).toHaveCount(5);
  await expect(route.locator("li[data-visited='true']")).toHaveCount(visited);
  await questLog.getByRole("button", { name: "关闭任务日志" }).click();
}
async function assertLayout(label) {
  const navigation = page.getByRole("navigation", { name: "世界导航" });
  const navigationControls = [
    ["返回", navigation.getByRole("link", { name: "返回", exact: true })],
    ["文字", navigation.getByRole("link", { name: "文字", exact: true })],
    ["切换时间氛围", navigation.getByRole("button", { name: "切换时间氛围", exact: true })],
    ["静音", navigation.getByRole("button", { name: "静音", exact: true })]
  ];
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
    await page.screenshot({ path: `${artifacts}/world-${label}-${width}.png` });
    assert(overflow.document <= width + 1 && overflow.offenders.length === 0, `${label} ${width}px overflow: ${JSON.stringify(overflow)}`);
    if (width <= 390) {
      for (const [name, control] of navigationControls) {
        const centerHitsControl = await control.evaluate(element => {
          const { x, y, width, height } = element.getBoundingClientRect();
          return element.contains(document.elementFromPoint(x + width / 2, y + height / 2));
        });
        assert(centerHitsControl, `${name} does not receive pointer input at its center at ${width}px`);
      }
    }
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
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, serviceWorkers: "block" });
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
  const world = page.locator("[data-guide='world-workspace']");
  const canvas = world.locator("canvas[data-view]");
  const door = templateId => world.locator(`button[data-door-to='${templateId}']`);
  const bag = page.getByRole("dialog", { name: "背包", exact: true });
  const openBag = () => page.getByTitle("行囊背包 (B)", { exact: true }).click();
  const homeMenu = page.getByTitle("家园房间", { exact: true });
  const peopleMenu = page.getByTitle("同行与特质协作", { exact: true });
  const encounterMenu = page.getByTitle("旧车站遭遇", { exact: true });
  const startEncounter = async () => {
    await encounterMenu.click();
    await page.getByRole("button", { name: "摸黑进去，把那盏灯带出来", exact: true }).click();
  };
  const placeFromBag = async (itemId, label) => {
    await openBag();
    await bag.getByRole("button", { name: label }).click();
    await bag.locator(`[data-place='${itemId}']`).click();
  };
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
  await expect(canvas).toBeVisible();
  await expect(world.getByRole("button", { name: "打开大世界地图" }).locator("canvas")).toBeVisible();
  const first = await readWorld();
  assert.equal(first.roomId, "room-cabin");
  assert.equal(first.abilities.length, 0);
  assert.deepEqual(await page.evaluate(() => window.__worldQa.abilities), [], "opening the map must not play an ability animation");

  enterCase("clicking an object selects it; clicking open floor walks there step by step", 45000);
  await clickWorldTile(canvas, 3, 2);
  await expect(world.getByRole("region", { name: "选中的物件" })).toContainText("桌子");
  await clickWorldTile(canvas, 3, 6);
  await expect.poll(async () => { const w = await readWorld(); return `${w.x},${w.y}`; }).toBe("3,6");
  await page.screenshot({ path: `${artifacts}/world-selected-390.png` });
  await clickWorldTile(canvas, 6, 7);
  await expect.poll(async () => { const w = await readWorld(); return `${w.x},${w.y}`; }).toBe("6,7");

  enterCase("the journey strip and the next-step guide read the saved places", 45000);
  await expect(world.getByRole("region", { name: "下一步" })).toContainText("醒来");
  await assertJourney(1);

  enterCase("keyboard walking persists into encrypted storage and survives unlock", 60000);
  await page.keyboard.press("ArrowUp");
  await expect.poll(async () => (await readWorld()).y).toBe(6);
  // The native session lives in memory only: a reload locks the app and needs the password.
  await page.reload();
  await expect(page.getByLabel("邮箱标识")).toBeVisible();
  await unlock("world-a@example.test");
  await page.evaluate(() => { location.hash = "/world"; });
  await expect(canvas).toBeVisible();
  await expect.poll(async () => (await readWorld()).y).toBe(6);

  enterCase("forged jump is refused and leaves the revision unchanged", 30000);
  const before = await readWorld();
  const jump = await act({ kind: "sync", x: 7, y: 2, facing: "up" }, before.revision);
  assert.equal(jump.status, 400, JSON.stringify(jump));
  assert.equal((await readWorld()).revision, before.revision);

  enterCase("awakening plays exactly one registered animation; a retried action id replays nothing", 60000);
  // Walk through the real south door with the keyboard (the player is at 6,6 now).
  await expect(canvas).toHaveAccessibleName(/第 6 列第 6 行/);
  await page.keyboard.press("ArrowDown");
  await expect.poll(async () => { const w = await readWorld(); return `${w.roomId}:${w.x},${w.y}`; }).toBe("room-cabin:6,7");
  await page.keyboard.press("ArrowDown");
  await expect.poll(async () => (await readWorld()).roomId).toBe("room-station");
  const origin = world.getByRole("region", { name: "回响" }).getByRole("button", { name: /原物.*可觉醒/ });
  await origin.click();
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
  assert.deepEqual(await page.evaluate(() => window.__worldQa.abilities.map(event => event.kind)), ["origin"]);
  await page.evaluate(() => { window.__worldQa.abilities = []; location.hash = "/scenes"; });
  await expect(world).toHaveCount(0);
  await page.evaluate(() => { location.hash = "/world"; });
  await expect(canvas).toBeVisible();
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
  if (!(await readWorld()).recipes.includes("lamp")) await apiAct({ kind: "learn", structure: "lamp" }, "learn the lamp");
  if (!(await readWorld()).abilities.includes("craft")) await apiAct({ kind: "awaken", ability: "craft" }, "awaken craft");
  const lamp = (await readWorld()).objects.find(o => o.id === "station-broken_lamp-3-2");
  if (lamp) await apiAct({ kind: "repair", objectId: lamp.id }, "repair the lamp");
  if (!(await readWorld()).inventory.fixed_lamp) await apiAct({ kind: "pick", objectId: "station-broken_lamp-3-2" }, "pick up the lamp");
  // Leave and re-enter so the page refetches the world the API just changed.
  await page.evaluate(() => { location.hash = "/scenes"; });
  await expect(world).toHaveCount(0);
  await page.evaluate(() => { location.hash = "/world"; });
  await expect(canvas).toBeVisible();
  await expect.poll(async () => (await readWorld()).objects.some(o => o.id === "station-plank-3-8" && o.state === "bridge")).toBe(true);
  await door("street").click();
  await expect.poll(async () => (await readWorld()).roomId).toBe("room-street");
  await assertJourney(3);
  await door("plaza").click();
  await expect.poll(async () => (await readWorld()).roomId).toBe("room-plaza");
  await expect(door("hill")).toHaveAttribute("data-locked", "true");
  await door("hill").click();
  await expect(world.getByRole("status").filter({ hasText: "灯座" })).toBeVisible();
  assert.equal((await readWorld()).roomId, "room-plaza", "the gated door refuses without the lamp");
  await page.screenshot({ path: `${artifacts}/world-plaza-locked-390.png` });

  await placeFromBag("fixed_lamp", /修好的灯/);
  await expect(world.getByRole("status").filter({ hasText: /放置模式.*灯座/ })).toBeVisible();
  await clickWorldTile(canvas, 7, 4);
  await expect.poll(async () => (await readWorld()).objects.some(o => o.itemId === "fixed_lamp" && o.x === 7 && o.y === 4)).toBe(true);
  await expect.poll(async () => (await readWorld()).inventory.fixed_lamp ?? 0).toBe(0);
  await expect(door("hill")).toHaveAttribute("data-locked", "false");
  await door("hill").click();
  await expect.poll(async () => (await readWorld()).roomId).toBe("room-hill");
  await page.screenshot({ path: `${artifacts}/world-hill-lamp-390.png` });

  enterCase("layout fits 320/390/1365, mobile navigation centers receive input, and unlock keeps the room", 60000);
  await page.evaluate(() => { location.hash = "/world"; });
  await expect(canvas).toBeVisible();
  const roomBeforeLock = (await readWorld()).roomId;
  await assertLayout("world");
  await page.getByRole("button", { name: "锁定", exact: true }).click();
  await expect(page.getByLabel("邮箱标识")).toBeVisible();
  await unlock("world-a@example.test");
  await expect(page.getByRole("button", { name: "锁定", exact: true })).toBeVisible();
  await page.evaluate(() => { location.hash = "/world"; });
  await expect(canvas).toBeVisible();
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

  enterCase("the station encounter avatar moves on right D-pad taps at 320px and 390px", 45000);
  await page.evaluate(() => { location.hash = "/world"; });
  await door("station").click();
  await expect.poll(async () => (await readWorld()).roomId).toBe("room-station");
  const encounterStatus = world.getByRole("region", { name: "遭遇状态" });
  const avatarTiles = () => canvas.evaluate(canvas => {
    const { data } = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height);
    const tiles = new Set();
    // The player's bright red scarf retains its hue under the station tint and vignette.
    for (let i = 0; i < data.length; i += 4) {
      const red = data[i], green = data[i + 1], blue = data[i + 2];
      if (red < 130 || green < red * 0.34 || green > red * 0.48 || blue > red * 0.42) continue;
      const pixel = i / 4;
      tiles.add(`${Math.floor((pixel % canvas.width) / 16)},${Math.floor(pixel / canvas.width / 16)}`);
    }
    return [...tiles];
  });
  const station = await readWorld();
  await expect.poll(avatarTiles).toEqual([`${station.x},${station.y}`]);

  await startEncounter();
  await expect(encounterStatus).toContainText(/0\/\d+ 步/);
  const { encounter: started } = await readWorld();
  assert.notDeepEqual([started.x, started.y], [station.x, station.y]);
  await expect.poll(avatarTiles).toEqual([`${started.x},${started.y}`]);

  const right = world.getByRole("button", { name: "右", exact: true });
  for (const [index, width] of [320, 390].entries()) {
    await page.setViewportSize({ width, height: 844 });
    const step = index + 1;
    const x = started.x + step;
    await right.tap();
    await expect.poll(async () => (await readWorld()).encounter, { message: `Right D-pad tap at ${width}px` })
      .toMatchObject({ status: "active", turn: step, x, y: started.y });
    await expect.poll(avatarTiles).toEqual([`${x},${started.y}`]);
    await expect(canvas).toHaveAccessibleName(`旧车站，你在第 ${x} 列第 ${started.y} 行`);
  }
  await expect(encounterStatus).toContainText("避开红框巡逻机关");
  await encounterStatus.getByRole("button", { name: "撤回小屋" }).click();
  await expect(encounterStatus).toHaveCount(0);
  await expect.poll(async () => (await readWorld()).roomId).toBe("room-cabin");
  assert.match((await readWorld()).encounter.log.at(-1), /主动撤回了起始小屋/);

  enterCase("a patrol catch drops queued fight input and leaves normal movement working", 60000);
  await door("station").click();
  await expect.poll(async () => (await readWorld()).roomId).toBe("room-station");
  await apiAct({ kind: "awaken", ability: "shift" }, "awaken shift for the encounter fixture");
  await apiAct({ kind: "shift", objectId: "station-plank-3-8", x: 4, y: 5 }, "bridge the station water for the patrol route");
  await page.evaluate(() => { location.hash = "/scenes"; });
  await expect(world).toHaveCount(0);
  await page.evaluate(() => { location.hash = "/world"; });
  await startEncounter();
  const patrolRoute = ["上", "上", "右", "右", "右", "上", "上", "右", "右", "右", "右", "右", "右", "右", "左"];
  for (const [index, direction] of patrolRoute.entries()) {
    await world.getByRole("button", { name: direction, exact: true }).click();
    await expect(encounterStatus).toContainText(new RegExp(` · ${index + 1}/\\d+ 步`));
  }
  // On turn 15 the patrol occupies (10,3), just above the player at (10,4).
  await expect(canvas).toHaveAccessibleName(/第 10 列第 4 行/);
  await page.evaluate(() => {
    for (const key of ["ArrowUp", "ArrowRight"]) {
      window.dispatchEvent(new KeyboardEvent("keydown", { key }));
    }
  });
  await expect(encounterStatus).toHaveCount(0);
  const afterFight = await readWorld();
  assert.equal(afterFight.encounter?.status, "lost");
  assert.match(afterFight.encounter.log.at(-1), /巡逻机关发现了你/);
  assert.equal(afterFight.roomId, "room-cabin");
  await expect(world.getByRole("alert")).toHaveCount(0);
  await door("station").click();
  await expect.poll(async () => (await readWorld()).roomId, { timeout: 15000 }).toBe("room-station");
  const beforeWalk = await readWorld();
  // North is ordinary station floor; south is the door back to the cabin, which
  // this step must not confuse with the fight's stored position.
  await page.keyboard.press("ArrowUp");
  await expect.poll(async () => (await readWorld()).y, { timeout: 15000 }).toBe(beforeWalk.y - 1);
  const walked = await readWorld();
  assert.equal(walked.encounter?.status === "active", false, "the old fight stays over");
  assert.equal(walked.roomId, "room-station");
  assert.equal([walked.x, walked.y].join(","), `${beforeWalk.x},${beforeWalk.y - 1}`);
  enterCase("build, furnish and reopen a home, then recall the meal in private chat", 70000);
  const diningGuest = ok(await api("/api/companions", "POST", { name: "木桌同行", relationshipKind: "FRIEND", personality: ["安静"], speakingStyle: "简短", immersionEnabled: true, proactiveMessagesEnabled: false }), "create dining guest").companion;
  ok(await api("/api/me/llm-credential", "PUT", { provider: "compatible", apiKey: key, baseUrl: `${gatewayOrigin}/v1`, model }), "connect dining guest fixture");
  await apiAct({ kind: "pick", objectId: "station-crate-10-3" }, "pick up the station crate");
  await page.reload();
  await unlock("world-b@example.test");
  await page.evaluate(() => { location.hash = "/world"; });
  await openBag();
  await bag.getByRole("button", { name: "拆出旧木料", exact: true }).click();
  await expect.poll(async () => (await readWorld()).inventory.timber).toBe(1);
  await bag.getByRole("button", { name: "关闭背包" }).click();
  await world.getByRole("region", { name: "回响" }).getByRole("button", { name: /巧物.*可觉醒/ }).click();
  await expect.poll(async () => (await readWorld()).abilities).toContain("craft");
  await expect(skip).toBeVisible();
  await skip.click();
  await expect(page.locator('dialog[data-ability][data-active="true"]')).toHaveCount(0);
  await door("cabin").click();
  await expect.poll(async () => (await readWorld()).roomId).toBe("room-cabin");
  await homeMenu.click();
  await page.getByLabel("新房间的名字").fill("听雨间");
  await page.getByRole("button", { name: "开辟房间", exact: true }).click();
  await expect(canvas).toHaveAccessibleName(/^听雨间/);
  const builtRoom = (await readWorld()).roomId;
  await homeMenu.click();
  await page.getByRole("button", { name: "用巧物制作木桌", exact: true }).click();
  await expect.poll(async () => (await readWorld()).inventory.crafted_table).toBe(1);
  await expect(skip).toBeVisible();
  await skip.click();
  await expect(page.locator('dialog[data-ability][data-active="true"]')).toHaveCount(0);
  await placeFromBag("crafted_table", /拼好的木桌/);
  await clickWorldTile(canvas, 2, 2);
  await expect.poll(async () => (await readWorld()).objects.some(item => item.roomId === builtRoom && item.itemId === "crafted_table" && item.x === 2 && item.y === 2)).toBe(true);
  await door("cabin").click();
  await expect.poll(async () => (await readWorld()).roomId).toBe("room-cabin");
  await homeMenu.click();
  await page.getByRole("button", { name: "听雨间", exact: true }).click();
  await expect.poll(async () => (await readWorld()).roomId).toBe(builtRoom);
  await peopleMenu.click();
  await page.getByRole("button", { name: "呼唤过来", exact: true }).click();
  await expect(page.getByRole("region", { name: "这里的人" })).toHaveCount(0);
  await peopleMenu.click();
  await page.getByRole("button", { name: "一起吃饭", exact: true }).click();
  await page.getByTitle("最近发生与记忆", { exact: true }).click();
  await expect(page.getByRole("region", { name: "最近发生" })).toContainText("一起吃了一顿饭");
  await page.getByRole("button", { name: "回顾并选择记住", exact: true }).click();
  const review = page.getByRole("dialog", { name: "回顾这段经历" });
  await expect(review.getByRole("checkbox", { name: /一起吃了一顿饭/ })).toBeChecked();
  await page.getByRole("button", { name: "记住这段共同经历", exact: true }).click();
  await expect.poll(async () => (await readWorld()).rememberedEventIds.length).toBe(1);
  const privateReply = await api(`/api/conversations/${diningGuest.conversationId}/messages`, "POST", { content: "还记得在听雨间一起吃饭吗？", clientMessageId: "world-meal-private-recall" });
  ok(privateReply, "private chat after the meal");
  const privatePrompt = modelRequests.at(-1).messages.map(item => item.content).join("\n");
  assert.match(privatePrompt, /非现实回忆.*听雨间.*亲手拼好的木桌/);

  assert.deepEqual(externalRequests, [], "browser reached only this preview and fake gateway");
  assert.deepEqual(gatewayErrors, []);
  assert.deepEqual(pageErrors, []);
  console.log("Native world browser QA passed: map and minimap, quest log, movement persistence, rejected jump, awakening and replay, lamp gate, responsive layout, account isolation, encounter movement and retreat, and home meal recall.");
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
