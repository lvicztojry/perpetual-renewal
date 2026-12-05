// One-off visual capture of the pixel world for design review.
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";

const out = ".tmp-art-check";
mkdirSync(out, { recursive: true });
const base = process.env.BASE ?? "http://localhost:3000";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
await page.addInitScript(() => {
  sessionStorage.setItem("renewal:journey-suppress:v1", "1");
  sessionStorage.setItem("renewal:intro-seen:v1", "1");
});
const api = (path, method = "GET", body) => page.evaluate(async ({ path, method, body }) => {
  const response = await fetch(path, { method, ...(body === undefined ? {} : { headers: { "content-type": "application/json" }, body: JSON.stringify(body) }) });
  return response.json().catch(() => ({}));
}, { path, method, body });
await page.goto(base, { waitUntil: "domcontentloaded" });
await page.evaluate(async () => {
  await fetch("/api/auth/login", { method: "POST", headers: { "content-type": "application/json", origin: location.origin }, body: JSON.stringify({ email: `art-${crypto.randomUUID()}@example.invalid`, nickname: "美术校验" }) });
});
const people = ["坐得近的人", "站得远的人"];
for (const name of people) await api("/api/companions", "POST", { name, relationshipKind: "FRIEND", personality: ["安静"], speakingStyle: "短句", proactiveMessagesEnabled: false, immersionEnabled: true });
await page.evaluate(() => { location.hash = "/world"; });
await page.goto(`${base}/world`, { waitUntil: "domcontentloaded" });
await page.waitForSelector("[data-guide='world-workspace']");
await delay(800);
// invite both people, awaken origin/shift/craft so every sprite path is drawn
let world = (await api("/api/world")).world;
for (const person of (await api("/api/world")).companions) {
  const result = await api("/api/world", "POST", { actionId: crypto.randomUUID(), revision: world.revision, action: { kind: "invite", companionId: person.id } });
  world = result.world ?? world;
}
await delay(400);
await page.locator("canvas").screenshot({ path: `${out}/cabin.png` });
// Walk to the station for the water/plank/platform art.
for (const dir of ["left", "down", "down"]) {
  world = (await api("/api/world")).world;
  await api("/api/world", "POST", { actionId: crypto.randomUUID(), revision: world.revision, action: { kind: "move", dir } });
}
await delay(800);
await page.locator("canvas").screenshot({ path: `${out}/station.png` });
// The free-exploration region: walk the journey to the plaza, then east into it.
world = (await api("/api/world")).world;
// Teleport through the journey doors with real sync steps, as a player would.
for (const [x, y, facing] of [[6, 8, "down"], [6, 1, "up"], [7, 0, "up"]]) {
  world = (await api("/api/world")).world;
  const result = await api("/api/world", "POST", { actionId: crypto.randomUUID(), revision: world.revision, action: { kind: "sync", x, y, facing } });
  world = result.world ?? world;
}
await delay(500);
await page.reload({ waitUntil: "domcontentloaded" });
await page.waitForSelector("[data-guide='world-workspace']");
await delay(600);
await page.locator("canvas").screenshot({ path: `${out}/plaza.png` });
// East door of the plaza into the region.
world = (await api("/api/world")).world;
const regionRoom = world.rooms.find(room => room.templateId === "oldcity");
if (!regionRoom) {
  const east = await api("/api/world", "POST", { actionId: crypto.randomUUID(), revision: world.revision, action: { kind: "sync", x: 12, y: 5, facing: "right" } });
  world = east.world ?? world;
}
const eastDoor = await api("/api/world", "POST", { actionId: crypto.randomUUID(), revision: world.revision, action: { kind: "sync", x: 13, y: 5, facing: "right" } });
world = eastDoor.world ?? world;
await delay(600);
await page.reload({ waitUntil: "domcontentloaded" });
await page.waitForSelector("[data-guide='world-workspace']");
await delay(700);
await page.locator("canvas").screenshot({ path: `${out}/region-entry.png` });
// Walk east along the corridor for the tower, then south for the bridge.
const walk = async (steps) => {
  for (const [x, y, facing] of steps) {
    world = (await api("/api/world")).world;
    const result = await api("/api/world", "POST", { actionId: crypto.randomUUID(), revision: world.revision, action: { kind: "sync", x, y, facing } });
    world = result.world ?? world;
  }
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector("[data-guide='world-workspace']");
  await delay(700);
};
await walk([[6, 22, "right"], [16, 22, "right"], [26, 22, "right"], [33, 22, "right"]]);
await page.locator("canvas").screenshot({ path: `${out}/region-tower.png` });
await walk([[34, 28, "down"], [34, 32, "down"], [36, 33, "down"], [36, 34, "down"]]);
await page.locator("canvas").screenshot({ path: `${out}/region-bridge.png` });
await page.screenshot({ path: `${out}/page.png` });
await browser.close();
console.log("captured", out);
