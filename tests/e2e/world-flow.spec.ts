import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import type { APIRequestContext, Locator } from "@playwright/test";
import { test, expect } from "./fixtures";
import type { WorldView } from "../../src/lib/world/types";

// Parent owns the isolated memory/local-email Next server. This spec only starts a
// loopback compatible gateway so one real reply can be verified without a network.
test.use({ showJourney: false, showIntro: false, viewport: { width: 1280, height: 1000 } });
const model = "fake-compatible/world-flow-browser";
const reply = "好，我坐下了，外面的雨还没停。";

async function startGateway() {
  let chatCalls = 0;
  const server = createServer((request: IncomingMessage, response: ServerResponse) => {
    if (request.url?.endsWith("/models")) {
      response.writeHead(200, { "content-type": "application/json" });
      response.end(JSON.stringify({ data: [{ id: model }] }));
      return;
    }
    if (request.method !== "POST" || request.url !== "/v1/chat/completions") {
      response.writeHead(404).end();
      return;
    }
    chatCalls += 1;
    request.on("data", () => {});
    request.on("end", () => {
      response.writeHead(200, { "content-type": "application/json" });
      response.end(JSON.stringify({
        model,
        choices: [{ message: { role: "assistant", content: JSON.stringify({ content: reply, narration: "椅子被轻轻拉开。" }) }, finish_reason: "stop" }],
        usage: { prompt_tokens: 12, completion_tokens: 12, total_tokens: 24 }
      }));
    });
  });
  await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`,
    chatCalls: () => chatCalls,
    close: () => new Promise<void>(resolve => server.close(() => resolve()))
  };
}

async function readWorld(api: APIRequestContext) {
  const response = await api.get("/api/world");
  await expect(response).toBeOK();
  return (await response.json()) as { world: WorldView; companions: { id: string; name: string }[] };
}

const act = async (api: APIRequestContext, headers: Record<string, string>, action: Record<string, unknown>, revision: number) =>
  api.post("/api/world", { headers, data: { actionId: crypto.randomUUID(), revision, action } });

async function clickWorldTile(canvas: Locator, x: number, y: number) {
  const position = await canvas.evaluate((element: HTMLCanvasElement, { x, y }) => ({
    x: (x + 0.5) * 16 * element.clientWidth / element.width,
    y: (y + 0.5) * 16 * element.clientHeight / element.height
  }), { x, y });
  await canvas.click({ position });
}

// Walks a list of adjacent tiles as one `path` action, facing the way it moves.
async function walkSteps(api: APIRequestContext, headers: Record<string, string>, tiles: [number, number][]) {
  const current = (await readWorld(api)).world;
  let x = current.x, y = current.y;
  const steps = tiles.map(([tx, ty]) => {
    const facing = tx > x ? "right" : tx < x ? "left" : ty > y ? "down" : "up";
    x = tx; y = ty;
    return { x: tx, y: ty, facing };
  });
  const response = await act(api, headers, { kind: "path", steps }, current.revision);
  await expect(response).toBeOK();
}

test("world: doors, movement persistence, refusals, idempotent awakening, one real reply and memory", async ({ page, baseURL }, testInfo) => {
  test.setTimeout(120_000);
  page.setDefaultTimeout(15_000);
  expect(["localhost", "127.0.0.1", "[::1]"]).toContain(new URL(baseURL!).hostname);
  expect(process.env.E2E_REPOSITORY ?? "memory").toBe("memory");
  const api = page.request, headers = { origin: new URL(baseURL!).origin };
  const world = page.locator("[data-guide='world-workspace']");
  const canvas = world.locator("canvas[data-view]");
  const minimap = world.getByRole("button", { name: "打开大世界地图" });
  const gateway = await startGateway();
  const pageErrors: string[] = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  try {
    await test.step("isolated account, one companion, configured provider", async () => {
      await expect(await api.post("/api/auth/login", { headers, data: { email: `world-${crypto.randomUUID()}@example.invalid`, nickname: "像素验收" } })).toBeOK();
      await expect(await api.post("/api/companions", { headers, data: { name: "像素同行", relationshipKind: "FRIEND", personality: ["安静"], speakingStyle: "短句", proactiveMessagesEnabled: false, immersionEnabled: true } })).toBeOK();
      await expect(await api.put("/api/me/llm-credential", { headers, data: { provider: "compatible", apiKey: "test-key", baseUrl: gateway.url, model } })).toBeOK();
    });

    await test.step("entering the world renders the map and plays no ability animation", async () => {
      await page.goto("/world");
      await expect(canvas).toBeVisible();
      await expect(minimap.locator("canvas")).toBeVisible();
      await expect(page.locator('dialog[data-ability][data-active="true"]')).toHaveCount(0);
      await expect(world.getByRole("region", { name: "下一步" })).toContainText("醒来");
      await world.getByRole("button", { name: "日志", exact: true }).click();
      const questLog = page.getByRole("dialog", { name: "任务日志" });
      const route = questLog.getByRole("region", { name: "终焉之地的路" });
      await expect(route.getByRole("listitem")).toHaveCount(5);
      await expect(route.locator("li[data-visited='true']")).toHaveCount(1);
      await questLog.getByRole("button", { name: "关闭任务日志" }).click();
      expect(pageErrors).toEqual([]);
    });

    await test.step("clicking an object selects it, clicking open floor walks there", async () => {
      await clickWorldTile(canvas, 3, 2);
      await expect(page.getByRole("region", { name: "选中的物件" })).toContainText("桌子");
      await clickWorldTile(canvas, 3, 6);
      await expect.poll(async () => { const w = (await readWorld(api)).world; return `${w.x},${w.y}`; }).toBe("3,6");
      // Back to the entry, so the next step starts where it expects to.
      await clickWorldTile(canvas, 6, 7);
      await expect.poll(async () => { const w = (await readWorld(api)).world; return `${w.x},${w.y}`; }).toBe("6,7");
    });

    await test.step("a door step enters the station; a forged jump is refused", async () => {
      const cabin = (await readWorld(api)).world;
      expect(cabin.roomId).toBe("room-cabin");
      // One tile per report: two tiles away must be refused.
      const jump = await act(api, headers, { kind: "sync", x: 7, y: 2, facing: "up" }, cabin.revision);
      expect(jump.status()).toBe(400);
      expect((await readWorld(api)).world.revision).toBe(cabin.revision);
      // The south door is itself the exit step: reporting that tile travels.
      const entered = await act(api, headers, { kind: "sync", x: 6, y: 8, facing: "down" }, cabin.revision);
      expect(entered.status()).toBe(200);
      const station = (await readWorld(api)).world;
      expect(station.rooms.some(room => room.templateId === "station")).toBe(true);
      expect(station.roomId).not.toBe(cabin.roomId);
    });

    await test.step("keyboard movement persists across a reload", async () => {
      // Earlier steps moved through the API; refresh so the page holds the newest revision.
      await page.reload();
      await expect(canvas).toBeVisible();
      const before = (await readWorld(api)).world;
      await page.keyboard.press("ArrowUp");
      await expect.poll(async () => (await readWorld(api)).world.y).toBe(before.y - 1);
      await page.reload();
      await expect(canvas).toHaveAccessibleName(new RegExp(`第 ${before.x} 列第 ${before.y - 1} 行`));
    });

    await test.step("a refused action reports its reason and changes nothing", async () => {
      const before = (await readWorld(api)).world;
      const refused = await act(api, headers, { kind: "shift", objectId: "missing", x: 1, y: 1 }, before.revision);
      expect(refused.status()).toBe(403);
      const after = (await readWorld(api)).world;
      expect(after.revision).toBe(before.revision);
    });

    await test.step("awakening is idempotent under a repeated action id", async () => {
      const before = (await readWorld(api)).world;
      const actionId = crypto.randomUUID();
      const body = { actionId, revision: before.revision, action: { kind: "awaken", ability: "shift" } };
      const first = await (await api.post("/api/world", { headers, data: body })).json() as { world: WorldView; replayed: boolean };
      const retried = await (await api.post("/api/world", { headers, data: body })).json() as { world: WorldView; replayed: boolean };
      expect(first.replayed).toBe(false);
      expect(retried.replayed).toBe(true);
      expect(retried.world.revision).toBe(first.world.revision);
      expect(retried.world.abilities.filter(item => item === "shift")).toHaveLength(1);
    });

    await test.step("talk produces exactly one real reply, then only confirmed events become memory", async () => {
      const state = (await readWorld(api)).world;
      const person = (await readWorld(api)).companions[0];
      const invited = await (await act(api, headers, { kind: "invite", companionId: person.id }, state.revision)).json() as { world: WorldView };
      const talked = await (await api.post("/api/world", { headers, data: { kind: "talk", actionId: crypto.randomUUID(), revision: invited.world.revision, companionId: person.id, content: "我坐下了。" } })).json() as { world: WorldView; reply?: { content: string } };
      expect(talked.reply?.content).toBe(reply);
      expect(gateway.chatCalls()).toBe(1);
      expect(talked.world.events.some(event => event.text === `像素同行：${reply}`)).toBe(true);
      expect(talked.world.events.some(event => event.text.includes("椅子被轻轻拉开"))).toBe(true);

      // Awakening and entering a room record no participants, so they never become memory.
      const withoutParticipants = talked.world.events.find(event => !event.companionIds?.length);
      expect(withoutParticipants).toBeTruthy();
      const withoutPeople = await (await api.post("/api/world", { headers, data: { kind: "remember", eventIds: [withoutParticipants!.id] } })).json() as { memories: number };
      expect(withoutPeople.memories).toBe(0);

      const participated = talked.world.events.find(event => event.companionIds?.includes(person.id));
      const remembered = await (await api.post("/api/world", { headers, data: { kind: "remember", eventIds: [participated!.id] } })).json() as { world: WorldView; memories: number };
      expect(remembered.memories).toBe(1);
      expect(remembered.world.rememberedEventIds).toContain(participated!.id);
    });

    await test.step("390px viewport keeps the map, pad and text legible", async () => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.reload();
      await expect(canvas).toBeVisible();
      const box = await canvas.boundingBox();
      expect(box!.width).toBeLessThanOrEqual(390);
      expect(await page.locator("button[aria-label='上']").count()).toBe(1);
      await page.screenshot({ path: testInfo.outputPath("world-390.png") });
    });

    await test.step("desktop viewport renders the map and opens the right-side drawer", async () => {
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.reload();
      await expect(canvas).toBeVisible();
      await world.getByRole("button", { name: "记录", exact: true }).click();
      const drawer = world.getByRole("complementary", { name: "侧边菜单" });
      await expect(drawer.getByRole("region", { name: "最近发生" })).toBeVisible();
      const stage = (await canvas.boundingBox())!;
      const side = (await drawer.boundingBox())!;
      expect(stage.width).toBeGreaterThan(side.width);
      expect(side.x).toBeGreaterThan(stage.x + stage.width / 2);
      await page.screenshot({ path: testInfo.outputPath("world-desktop.png") });
    });

    await test.step("the plaza's east door opens the free-exploration region", async () => {
      // Reach the plaza by the rules' own doors: bridge the station's water,
      // walk north to the street, then north once more into the plaza.
      expect((await act(api, headers, { kind: "awaken", ability: "origin" }, (await readWorld(api)).world.revision)).status()).toBe(200);
      expect((await act(api, headers, { kind: "origin", itemId: "stone", x: 4, y: 5 }, (await readWorld(api)).world.revision)).status()).toBe(200);
      // Cross the stone at (4,5) from the saved position and take the north door (7,0).
      await walkSteps(api, headers, [[6, 6], [5, 6], [4, 6], [4, 5], [4, 4], [5, 4], [6, 4], [7, 4], [7, 3], [7, 2], [7, 1], [7, 0]]);
      expect((await readWorld(api)).world.rooms.some(room => room.templateId === "street")).toBe(true);
      // Enter at the south side of the street and cross the cobbles beside the gap.
      await walkSteps(api, headers, [[6, 7], [6, 6], [6, 5], [6, 4], [7, 4], [7, 3], [7, 2], [7, 1], [7, 0]]);
      expect((await readWorld(api)).world.rooms.some(room => room.templateId === "plaza")).toBe(true);
      // Enter at the south side of the plaza and follow the cobbles to the east door.
      await walkSteps(api, headers, [[6, 8], [6, 7], [6, 6], [6, 5], [7, 5], [8, 5], [9, 5], [10, 5], [11, 5], [12, 5], [13, 5]]);
      const region = (await readWorld(api)).world;
      expect(region.rooms.find(room => room.id === region.roomId)?.templateId).toBe("oldcity");
      expect(`${region.x},${region.y}`).toBe("5,22");
    });

    await test.step("the region scrolls under a camera and a far click walks in one route", async () => {
      await page.setViewportSize({ width: 1280, height: 1000 });
      await page.reload();
      await expect(canvas).toHaveAttribute("data-view", "16,12");
      await expect(canvas).toHaveAttribute("width", "256");
      await expect(canvas).toHaveAttribute("height", "192");
      // At the entry the camera is aligned with the west edge, so canvas (15,6) is map (15,22).
      await clickWorldTile(canvas, 15, 6);
      await expect.poll(async () => { const w = (await readWorld(api)).world; return `${w.x},${w.y}`; }).toBe("15,22");
      // The camera has followed: the player now draws at canvas column 8, so
      // canvas (10,6) is map (17,22) — clicks resolve through the camera.
      await clickWorldTile(canvas, 10, 6);
      await expect.poll(async () => { const w = (await readWorld(api)).world; return `${w.x},${w.y}`; }).toBe("17,22");
      await expect(canvas).toHaveAccessibleName(/第 17 列第 22 行/);
    });

    await test.step("the cabin's exterior door enters the interior and its side door comes back", async () => {
      // From (17,22) the facade's door is a real portal, and the inside is the
      // same cabin as ever.
      await walkSteps(api, headers, [[16, 22], [15, 22], [14, 22], [14, 21], [14, 20], [14, 19], [14, 18], [14, 17], [14, 16], [14, 15]]);
      const inside = (await readWorld(api)).world;
      expect(inside.rooms.find(room => room.id === inside.roomId)?.templateId).toBe("cabin");
      expect(`${inside.x},${inside.y}`).toBe("1,4");
      // The facade opens by the cabin's west door, which returns to the region.
      await walkSteps(api, headers, [[0, 4]]);
      const outside = (await readWorld(api)).world;
      expect(outside.rooms.find(room => room.id === outside.roomId)?.templateId).toBe("oldcity");
      expect(`${outside.x},${outside.y}`).toBe("14,16");
    });

    await test.step("lighting an anchor, awakening 跃迁 and leaping back from the minimap", async () => {
      await walkSteps(api, headers, [[13, 16], [13, 17], [12, 17], [11, 17], [10, 17], [9, 17], [8, 17], [7, 17], [6, 17], [6, 18], [6, 19], [6, 20], [6, 21], [6, 22], [6, 23]]);
      const atAnchor = (await readWorld(api)).world;
      expect(`${atAnchor.x},${atAnchor.y}`).toBe("6,23");
      expect(atAnchor.anchors ?? []).toHaveLength(0);
      // 跃迁 is a real ability: before awakening it, the leap is refused.
      const early = await act(api, headers, { kind: "leap", anchorId: "oldcity:west" }, atAnchor.revision);
      expect(early.status()).toBe(403);
      const lit = await act(api, headers, { kind: "anchor:light", anchorId: "oldcity:west" }, atAnchor.revision);
      expect(lit.status()).toBe(200);
      expect((await readWorld(api)).world.anchors).toContain("oldcity:west");
      expect((await act(api, headers, { kind: "awaken", ability: "leap" }, (await readWorld(api)).world.revision)).status()).toBe(200);
      // Walk east, then go back through the panel instead of retracing the route.
      await walkSteps(api, headers, [[7, 23], [8, 23], [9, 23], [10, 23], [11, 23], [12, 23], [13, 23], [14, 23], [15, 23], [16, 23], [17, 23], [18, 23], [19, 23], [20, 23], [20, 22]]);
      expect(`${(await readWorld(api)).world.x},${(await readWorld(api)).world.y}`).toBe("20,22");
      await page.reload();
      await minimap.click();
      const map = page.getByRole("dialog", { name: "世界地图" });
      await map.getByRole("button", { name: "西阶锚点", exact: true }).click();
      await expect(map).toHaveCount(0);
      await expect.poll(async () => { const w = (await readWorld(api)).world; return `${w.x},${w.y}`; }).toBe("7,24");
      expect((await readWorld(api)).world.events.some(event => event.text.includes("跃迁到了西阶锚点"))).toBe(true);
    });

    await test.step("390px keeps the region viewport inside the screen", async () => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.reload();
      // The region keeps its 16×12 bitmap; it is only drawn at a smaller scale.
      await expect(canvas).toHaveAttribute("data-view", "16,12");
      const box = await canvas.boundingBox();
      expect(box!.width).toBeLessThanOrEqual(390);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
      expect(overflow).toBe(false);
      await expect(page.locator("button[aria-label='上']")).toHaveCount(1);
    });

    expect(pageErrors).toEqual([]);
  } finally {
    await gateway.close();
  }
});
