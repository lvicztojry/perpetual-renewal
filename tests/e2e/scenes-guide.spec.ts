import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import type { APIRequestContext, APIResponse, Locator, Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import type { JourneyResponse } from "../../src/lib/journey/types";
import type { SceneView } from "../../src/lib/scenes/types";

// Parent owns the isolated memory/local-email Next server. This spec starts only
// a loopback compatible gateway: scene/journey/auth APIs are never intercepted.
test.use({ showJourney: true, showIntro: false });
const model = "fake-compatible/scenes-guide-browser";
const reply = "好，我们就坐在这里，慢慢吃面，说说今天的事。";
const userText = "我想和你一起吃面，聊聊今天。";

async function json<T>(response: Pick<APIResponse, "status" | "url" | "json">, status = 200): Promise<T> {
  expect(response.status(), new URL(response.url()).pathname).toBe(status);
  return response.json() as Promise<T>;
}
const readJourney = (api: APIRequestContext) => api.get("/api/me/journey").then(response => json<JourneyResponse>(response));
const readScene = async (api: APIRequestContext, id: string) =>
  (await json<{ scene: SceneView }>(await api.get(`/api/scenes/${id}`))).scene;

async function atStep(page: Page, id: string) {
  await expect.poll(async () => (await readJourney(page.request)).journey.activeCourse?.stepId).toBe(id);
  await expect(page.locator("[data-guide-card]")).toHaveAttribute("data-step-id", id);
}

async function advance(page: Page, from: string, to: string) {
  await atStep(page, from);
  // Reading/input confirmations must work without a provider call or business write.
  await page.locator("[data-guide-card]").getByRole("button", { name: /^(知道了|下一步|继续|写好了)$/ }).click();
  await atStep(page, to);
}

async function reachable(page: Page, target: Locator, nativeDialog = false) {
  await expect(target).toBeVisible();
  // Real scrolling is allowed in long mobile forms; never force-click through an overlay.
  await target.scrollIntoViewIfNeeded();
  const card = page.locator("[data-guide-card]");
  await expect(card).toBeVisible();
  await expect.poll(async () => {
    const viewport = await page.evaluate(() => ({
      width: visualViewport?.width ?? innerWidth, height: visualViewport?.height ?? innerHeight
    }));
    const inside = (box: Awaited<ReturnType<Locator["boundingBox"]>>) => Boolean(box && box.x >= -1 && box.y >= -1
      && box.x + box.width <= viewport.width + 2 && box.y + box.height <= viewport.height + 2);
    const hit = await target.evaluate(node => {
      const box = node.getBoundingClientRect();
      const top = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
      return Boolean(top && (top === node || node.contains(top)));
    });
    return {
      targetInside: inside(await target.boundingBox()), cardInside: inside(await card.boundingBox()), hit,
      hostMatches: await card.evaluate((node, expected) => Boolean(node.closest("dialog[open][data-guide-expected]")) === expected, nativeDialog),
      noHorizontalOverflow: await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      cardFits: await card.evaluate(node => node.scrollWidth <= node.clientWidth + 1)
    };
  }, { message: "320px target and guide must fit, remain hit-testable, and share the native dialog top layer" }).toEqual({
    targetInside: true, cardInside: true, hit: true, hostMatches: true, noHorizontalOverflow: true, cardFits: true
  });
}

test("scenes guide creates, resumes after reload, receives one real fixture reply and saves memory at 320px", async ({ page, baseURL }, testInfo) => {
  test.setTimeout(120_000);
  page.setDefaultTimeout(15_000);
  expect(["localhost", "127.0.0.1", "[::1]"]).toContain(new URL(baseURL!).hostname);
  expect(process.env.E2E_REAL_PROVIDER).not.toBe("1");
  expect(process.env.E2E_REPOSITORY ?? "memory").toBe("memory");
  expect(process.env.E2E_AUTH_MODE ?? "local-email").toBe("local-email");
  await page.setViewportSize({ width: 320, height: 568 });
  const api = page.request, headers = { origin: new URL(baseURL!).origin };
  const gateway = await startSceneGateway();
  const pageErrors: string[] = [];
  const externalRequests: string[] = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  await page.context().route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.origin === new URL(baseURL!).origin || ["data:", "blob:"].includes(url.protocol)) return route.continue();
    externalRequests.push(url.origin + url.pathname);
    return route.abort("blockedbyclient");
  });
  const card = page.locator("[data-guide-card]");
  const anchor = (name: string) => page.locator(`[data-guide="${name}"]`);
  try {
    await test.step("isolated account and existing character; no model needed for browsing", async () => {
      const login = await json<{ session: { userId: string; provider: string } }>(await api.post("/api/auth/login", {
        headers, data: { email: `scenes-guide-${crypto.randomUUID()}@example.invalid`, nickname: "场景教程验收" }
      }));
      expect(login.session.provider).toBe("local-email");
      expect(login.session.userId).toMatch(/^memory-user-/);
      const readiness = await json<{ configStatus: { items: Array<{ id: string; status: string }> } }>(await api.get("/api/me/config-status"));
      // Repository isolation is checked by the memory-user ID above; database
      // readiness describes host configuration, even with the memory repository.
      expect(readiness.configStatus.items.find(item => item.id === "llm_key")?.status).toBe("missing");
      expect((await json<{ credential: { configured: boolean } }>(await api.get("/api/me/llm-credential"))).credential.configured).toBe(false);
      await json(await api.post("/api/companions", { headers, data: {
        name: "同行验收朋友", relationshipKind: "FRIEND", personality: ["耐心"], speakingStyle: "自然简短",
        proactiveMessagesEnabled: false, immersionEnabled: true
      } }), 201);
      const initial = await readJourney(api);
      // Seed only the course entry. Every subsequent checkpoint comes from real guide controls/evidence.
      await json(await api.post("/api/me/journey", { headers, data: {
        action: "course-start", courseId: "scenes", expectedRevision: initial.journey.revision
      } }));
      await page.goto("/scenes");
      await atStep(page, "scenes-create");
    });

    const sceneName = `一起吃面-${crypto.randomUUID().slice(0, 8)}`;
    await test.step("real native editor, preview and creation evidence without any model", async () => {
      await reachable(page, anchor("scene-create"));
      await anchor("scene-create").click();
      await expect(page.getByRole("dialog", { name: "描绘场景", exact: true })).toBeVisible();
      await advance(page, "scenes-create", "scenes-template");
      await reachable(page, anchor("scene-template"), true);
      await anchor("scene-template").click();
      await advance(page, "scenes-template", "scenes-name");
      // A genuinely absent anchor must retain recovery. Only the documented
      // editor/preview and pause/resume replacements may bypass that state.
      const beforeMissingTarget = await readJourney(api);
      await anchor("scene-name").evaluate(node => { node.setAttribute("hidden", ""); });
      await expect(card.getByText("还没找到这一步的位置。", { exact: true })).toBeVisible();
      await expect(card.getByRole("button", { name: "重新定位", exact: true })).toBeVisible();
      await expect(card.getByRole("button", { name: "知道了", exact: true })).toHaveCount(0);
      expect(await readJourney(api)).toEqual(beforeMissingTarget);
      await anchor("scene-name").evaluate(node => { node.removeAttribute("hidden"); });
      await expect(card.getByRole("button", { name: "知道了", exact: true })).toBeVisible();
      await reachable(page, anchor("scene-name"), true);
      await anchor("scene-name").fill(sceneName);
      await advance(page, "scenes-name", "scenes-description");
      await reachable(page, anchor("scene-description"), true);
      await anchor("scene-description").fill("傍晚窗外有雨，桌上有两碗面。我想与同行的人坐下来聊聊今天。");
      await advance(page, "scenes-description", "scenes-participants");
      const participant = anchor("scene-participants").getByRole("checkbox", { name: /同行验收朋友/ });
      await reachable(page, participant, true);
      await participant.check();
      await advance(page, "scenes-participants", "scenes-preview");
      await reachable(page, anchor("scene-preview"), true);
      await anchor("scene-preview").click();
      const preview = page.getByRole("dialog", { name: "场景预览", exact: true });
      await expect(preview).toContainText(sceneName);
      await expect(preview).toContainText("同行验收朋友");
      // Read and inspect the preview before acknowledging its explanation.
      await advance(page, "scenes-preview", "scenes-confirm");
      await atStep(page, "scenes-confirm");
      expect((await json<{ scenes: SceneView[] }>(await api.get("/api/scenes"))).scenes).toEqual([]);
      expect((await readJourney(api)).journey.courses.scenes?.milestones ?? []).not.toContain("scenes-confirm");
      expect(gateway.calls).toHaveLength(0);
      await reachable(page, anchor("scene-confirm-create"), true);
      await page.screenshot({ path: testInfo.outputPath("scenes-guide-preview-320.png") });
      const creation = page.waitForResponse(response => new URL(response.url()).pathname === "/api/scenes" && response.request().method() === "POST");
      await anchor("scene-confirm-create").click();
      const created = await json<{ created: boolean; scene: SceneView }>(await creation);
      expect(created.created).toBe(true);
      expect(created.scene.turns).toEqual([]);
      await expect(page).toHaveURL(`/scenes/${created.scene.id}`);
      // A successful navigation can unmount the evidence listener before its POST
      // completes. The public recovery control must verify the persisted scene.
      await expect(card).toBeVisible({ timeout: 20_000 });
      if ((await readJourney(api)).journey.activeCourse?.stepId === "scenes-confirm") {
        await card.getByRole("button", { name: "核验已完成操作", exact: true }).click();
      }
      await atStep(page, "scenes-workspace");
      const state = (await readJourney(api)).journey;
      expect(state.activeCourse?.context.sceneId).toBe(created.scene.id);
      expect(state.courses.scenes.milestones).toContain("scenes-confirm");
      expect(state.courses.scenes.result).not.toBe("practiced");
      expect(gateway.calls).toHaveLength(0);
    });

    const sceneId = (await readJourney(api)).journey.activeCourse!.context.sceneId!;
    let resumedRunStartedAt = "";
    await test.step("tutorial pause, page reload and UI resume preserve checkpoint and scene ownership", async () => {
      const before = await readScene(api, sceneId);
      await card.getByRole("button", { name: "暂歇", exact: true }).click();
      await expect(card).toBeHidden();
      const paused = await readJourney(api);
      expect(paused.journey.activeCourse).toBeNull();
      expect(paused.journey.courses.scenes).toMatchObject({ result: "deferred", checkpoint: "scenes-workspace", context: { sceneId } });
      await page.reload();
      await expect(page.getByLabel("引导已暂停", { exact: true })).toBeVisible();
      expect(await readJourney(api)).toEqual(paused);
      expect(await readScene(api, sceneId)).toEqual(before);
      await page.getByLabel("引导已暂停", { exact: true }).getByRole("button", { name: "继续", exact: true }).click();
      const directory = page.getByRole("dialog", { name: "主线与支线", exact: true });
      const lesson = directory.getByRole("listitem").filter({ has: page.getByText("创造场景与共同经历", { exact: true }) });
      await lesson.getByRole("button", { name: "继续", exact: true }).click();
      await atStep(page, "scenes-workspace");
      const active = (await readJourney(api)).journey.activeCourse!;
      expect(active.context.sceneId).toBe(sceneId);
      expect(active.mode).toBe("first");
      resumedRunStartedAt = active.startedAt;
      expect(await readScene(api, sceneId)).toEqual(before);
      expect(gateway.calls).toHaveLength(0);
      await advance(page, "scenes-workspace", "scenes-input");
    });

    await test.step("one compatible gateway completion crosses the real scene-turn evidence gate", async () => {
      const saved = await json<{ credential: { configured: boolean; provider: string; model: string } }>(await api.put("/api/me/llm-credential", {
        headers, data: { provider: "compatible", model, baseUrl: gateway.baseUrl, apiKey: gateway.dummyKey }
      }));
      expect(saved.credential).toMatchObject({ configured: true, provider: "compatible", model });
      const input = page.getByRole("textbox", { name: "说句话，或描述你的行动", exact: true });
      await reachable(page, input);
      await input.fill(userText);
      await advance(page, "scenes-input", "scenes-send");
      await reachable(page, anchor("scene-send"));
      const sent = page.waitForResponse(response => new URL(response.url()).pathname === `/api/scenes/${sceneId}`
        && response.request().method() === "POST" && response.request().postDataJSON()?.action === "turn");
      await anchor("scene-send").click();
      await expect.poll(() => gateway.calls.length).toBe(1);
      // Hold the actual HTTP generation open: a click/pending model response is not evidence.
      await atStep(page, "scenes-send");
      expect((await readJourney(api)).journey.courses.scenes.milestones).not.toContain("scenes-send");
      expect((await readScene(api, sceneId)).turns.some(turn => turn.replies.length > 0 && turn.pendingCompanionIds.length === 0)).toBe(false);
      gateway.release();
      await json(await sent);
      await atStep(page, "scenes-pause");
      const scene = await readScene(api, sceneId);
      expect(scene.turns).toHaveLength(1);
      expect(scene.turns[0]).toMatchObject({ content: userText, pendingCompanionIds: [], replies: [{ content: reply }] });
      expect(Date.parse(scene.turns[0].createdAt)).toBeGreaterThan(Date.parse(resumedRunStartedAt));
      expect((await readJourney(api)).journey.courses.scenes.milestones).toContain("scenes-send");
      expect(gateway.calls[0]).toMatchObject({ model, authenticated: true });
      expect(gateway.calls[0].body).toContain(userText);
    });

    await test.step("pause and resume scene, review and save real memory, then finish practiced", async () => {
      await reachable(page, anchor("scene-pause"));
      await anchor("scene-pause").click();
      await expect.poll(async () => (await readScene(api, sceneId)).status).toBe("paused");
      await advance(page, "scenes-pause", "scenes-resume");
      await reachable(page, anchor("scene-resume"));
      await anchor("scene-resume").click();
      await expect.poll(async () => (await readScene(api, sceneId)).status).toBe("active");
      await advance(page, "scenes-resume", "scenes-review");
      await reachable(page, anchor("scene-review"));
      await anchor("scene-review").click();
      const review = page.getByRole("dialog", { name: "共同经历回顾", exact: true });
      await expect(review).toBeVisible();
      await expect(review.getByRole("textbox", { name: "共同经历回顾", exact: true })).toHaveValue(new RegExp(userText));
      await expect(review.getByRole("textbox", { name: "共同经历回顾", exact: true })).toHaveValue(new RegExp(reply));
      await advance(page, "scenes-review", "scenes-remember");
      expect((await readScene(api, sceneId)).memorySavedThroughTurn).toBe(0);
      expect((await readJourney(api)).journey.courses.scenes.milestones).not.toContain("scenes-remember");
      await reachable(page, anchor("scene-remember"), true);
      await page.screenshot({ path: testInfo.outputPath("scenes-guide-memory-320.png") });
      const remembered = page.waitForResponse(response => new URL(response.url()).pathname === `/api/scenes/${sceneId}`
        && response.request().method() === "POST" && response.request().postDataJSON()?.action === "remember");
      await anchor("scene-remember").click();
      await json(await remembered);
      await atStep(page, "scenes-end");
      const scene = await readScene(api, sceneId);
      expect(scene.memorySavedThroughTurn).toBe(1);
      expect(Date.parse(scene.memoryRememberedAt!)).toBeGreaterThan(Date.parse(resumedRunStartedAt));
      const memories = await json<{ memories: Array<{ content: string; status: string }> }>(await api.get(`/api/companions/${scene.companionIds[0]}/memories`));
      expect(memories.memories.some(memory => memory.status === "active" && memory.content.includes(userText))).toBe(true);
      await card.getByRole("button", { name: /^(继续|下一步)$/ }).click();
      await expect.poll(async () => (await readJourney(api)).journey.courses.scenes.result).toBe("practiced");
      expect((await readJourney(api)).journey.activeCourse).toBeNull();
      await expect(card).toBeHidden();
      await page.reload();
      expect((await readJourney(api)).journey.courses.scenes).toMatchObject({ result: "practiced", milestones: expect.arrayContaining(["scenes-confirm", "scenes-send", "scenes-remember"]) });
      expect((await json<{ scenes: SceneView[] }>(await api.get("/api/scenes"))).scenes).toHaveLength(1);
      expect((await readScene(api, sceneId)).turns).toHaveLength(1);
      expect(gateway.calls).toHaveLength(1);
      expect(gateway.unexpectedRoutes).toBe(0);
      expect(gateway.errors).toEqual([]);
      expect(pageErrors).toEqual([]);
      expect(externalRequests).toEqual([]);
      expect((await json<{ dashboard: { persistence: string; recent: Array<{ purpose: string; provider: string; model: string; status: string }> } }>(await api.get("/api/usage/model-calls"))).dashboard).toMatchObject({
        persistence: "memory", recent: expect.arrayContaining([expect.objectContaining({ purpose: "scene_reply", provider: "compatible", model, status: "success" })])
      });
    });
  } catch (error) {
    await page.screenshot({ path: testInfo.outputPath("scenes-guide-failure.png"), timeout: 5000 }).catch(() => undefined);
    throw error;
  } finally {
    await testInfo.attach("scenes-fixture-diagnostics", { contentType: "application/json", body: Buffer.from(JSON.stringify({
      calls: gateway.calls.map(call => ({ model: call.model, authenticated: call.authenticated })),
      fixtureErrors: gateway.errors, unexpectedRoutes: gateway.unexpectedRoutes, pageErrors, externalRequests
    }, null, 2)) });
    await gateway.close();
  }
});

async function startSceneGateway() {
  const calls: Array<{ model?: string; authenticated: boolean; body: string }> = [];
  const errors: string[] = [];
  const dummyKey = `e2e-dummy-scenes-${crypto.randomUUID()}`;
  let release!: () => void, unexpectedRoutes = 0;
  const completion = new Promise<void>(resolve => { release = resolve; });
  const server = createServer(async (request: IncomingMessage, response: ServerResponse) => {
    try {
      const pathname = new URL(request.url ?? "/", "http://127.0.0.1").pathname;
      if (request.method === "GET" && pathname === "/v1/models") {
        writeJson(response, 200, { object: "list", data: [{ id: model, object: "model", owned_by: "e2e" }] });
        return;
      }
      if (request.method !== "POST" || pathname !== "/v1/chat/completions") {
        unexpectedRoutes++; writeJson(response, 404, { error: "Unexpected fixture route" }); return;
      }
      const chunks: Buffer[] = [];
      for await (const chunk of request) chunks.push(Buffer.from(chunk));
      const body = Buffer.concat(chunks).toString("utf8");
      const parsed = JSON.parse(body) as { model?: string };
      calls.push({ model: parsed.model, body, authenticated: request.headers.authorization === `Bearer ${dummyKey}` });
      if (parsed.model !== model || request.headers.authorization !== `Bearer ${dummyKey}`) {
        errors.push("Fixture model or authorization mismatch");
        writeJson(response, 400, { error: errors.at(-1) }); return;
      }
      if (calls.length > 1) { writeJson(response, 400, { error: "Fixture completion already consumed" }); return; }
      await completion;
      writeJson(response, 200, {
        id: "chatcmpl-scenes-guide", object: "chat.completion", model,
        choices: [{ index: 0, message: { role: "assistant", content: JSON.stringify({ content: reply, narration: "窗外的雨仍落着。", objectUpdates: [] }) }, finish_reason: "stop" }],
        usage: { prompt_tokens: 24, completion_tokens: 20, total_tokens: 44 }
      });
    } catch { errors.push("Invalid fixture request"); if (!response.destroyed) writeJson(response, 400, { error: "Invalid fixture request" }); }
  });
  await new Promise<void>((resolve, reject) => { server.once("error", reject); server.listen(0, "127.0.0.1", resolve); });
  return {
    calls, errors, dummyKey, release, baseUrl: `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`,
    get unexpectedRoutes() { return unexpectedRoutes; },
    close: () => new Promise<void>((resolve, reject) => {
      release(); server.close(error => error ? reject(error) : resolve()); server.closeAllConnections();
    })
  };
}

function writeJson(response: ServerResponse, status: number, payload: unknown) {
  response.writeHead(status, { "Content-Type": "application/json" }); response.end(JSON.stringify(payload));
}
