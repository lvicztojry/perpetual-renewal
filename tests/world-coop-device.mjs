import assert from "node:assert/strict";
import { AsyncLocalStorage } from "node:async_hooks";
import * as crypto from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import ts from "typescript";

const root = fileURLToPath(new URL("../", import.meta.url));
const compiled = new Map();
const origin = "https://coop.example.test";
const devicePath = "/api/world/coop/device";
const coopPath = "/api/world/coop";
const digest = value => crypto.createHash("sha256").update(value).digest("hex");
const authorization = token => ({ authorization: `Bearer ${token}` });

function fixture() {
  const cache = new Map();
  const cookieContext = new AsyncLocalStorage();
  const env = { AUTH_APP_URL: origin, SESSION_COOKIE_SECRET: "test-only-session-signing-secret-32-bytes", RENEWAL_REPOSITORY: "memory" };
  const users = new Map(["alice", "bob", "eve"].map(id => [id, {
    id, email: `${id}@example.test`, authCredential: { sessionVersion: "original" }
  }]));
  const controls = { now: Date.now(), onAccountRead: async () => {} };
  class Clock extends Date {
    constructor(...args) { super(...(args.length ? args : [controls.now])); }
    static now() { return controls.now; }
  }
  const ctx = vm.createContext({
    process: { env }, crypto: { randomUUID: crypto.randomUUID, getRandomValues: values => { values[0] = 2; return values; } },
    Request, Response, Headers, Buffer, URL, TextDecoder, TextEncoder, structuredClone, Date: Clock, Error
  });
  const forbidden = () => { throw new Error("Unexpected external operation"); };
  const stubs = {
    "node:crypto": crypto,
    "node:os": { networkInterfaces: () => ({}) },
    "next/server": { NextResponse: Response },
    "next/headers": { cookies: async () => cookieContext.getStore() },
    "@/lib/prisma": { prisma: { user: { findUnique: async ({ where }) => {
      const snapshot = structuredClone(users.get(where.id) ?? null);
      await controls.onAccountRead(where.id);
      return snapshot;
    } } } },
    "@/lib/llm/user-provider": { createUserLlmProvider: forbidden },
    "@/lib/usage": { recordModelUsage: forbidden }
  };

  function load(id, parent = path.join(root, "entry.ts")) {
    if (Object.hasOwn(stubs, id)) return stubs[id];
    const base = id.startsWith("@/") ? path.join(root, "src", id.slice(2)) :
      id.startsWith(".") ? path.resolve(path.dirname(parent), id) : null;
    assert.ok(base?.startsWith(root), `Unexpected import ${id}`);
    const filename = [`${base}.ts`, path.join(base, "index.ts")].find(existsSync);
    assert.ok(filename, `Missing import ${id}`);
    if (cache.has(filename)) return cache.get(filename).exports;
    const mod = { exports: {} };
    cache.set(filename, mod);
    if (!compiled.has(filename)) {
      const { outputText } = ts.transpileModule(readFileSync(filename, "utf8"), {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }, fileName: filename
      });
      compiled.set(filename, new vm.Script(`(function(exports,require,module){${outputText}\n})`, { filename }));
    }
    compiled.get(filename).runInContext(ctx)(mod.exports, child => load(child, filename), mod);
    return mod.exports;
  }

  const auth = load("@/lib/auth/session");
  async function issueCookie(operation) {
    let cookie;
    await cookieContext.run({ set: (name, value) => { cookie = `${name}=${value}`; } }, operation);
    return cookie;
  }
  function passwordCookie(id) {
    const user = users.get(id);
    return issueCookie(() => auth.createPasswordSession({ userId: id, email: user.email, sessionVersion: user.authCredential.sessionVersion }));
  }
  const localCookie = email => issueCookie(() => auth.createEmailSession({ email }));

  async function call(api, body, headers = {}, target = origin) {
    const method = body === undefined ? "GET" : "POST";
    const request = new Request(`${target}${api}`, {
      method,
      headers: { "content-type": "application/json", ...headers },
      body: body === undefined ? undefined : JSON.stringify(body)
    });
    const jar = new Map((request.headers.get("cookie") ?? "").split("; ").filter(Boolean).map(cookie => cookie.split("=")));
    const response = await cookieContext.run({ get: name => jar.has(name) ? { value: jar.get(name) } : undefined }, () =>
      load(`@/app${api}/route`)[method](request));
    return { status: response.status, data: await response.json(), headers: response.headers };
  }

  const device = (body, headers, target) => call(devicePath, body, headers, target);
  const coop = (body, headers, target) => call(coopPath, body, headers, target);
  const create = cookie => device({ action: "create" }, { cookie, origin });
  const redeem = code => device({ action: "redeem", code });
  async function pair(cookie) {
    const issued = await create(cookie);
    assert.equal(issued.status, 200);
    const granted = await redeem(issued.data.code);
    assert.equal(granted.status, 200);
    return granted.data.token;
  }

  return { call, controls, coop, create, ctx, device, env, load, localCookie, pair, passwordCookie, redeem, users };
}

test("pairing requires a signed browser cookie, trusted Origin and explicit HTTPS service", async () => {
  const { create, device, env, passwordCookie, redeem } = fixture();
  const cookie = await passwordCookie("alice");
  const body = { action: "create" };
  assert.equal((await device(body, { origin })).status, 401);
  assert.equal((await create(`${cookie}tampered`)).status, 401);
  assert.equal((await device(body, { cookie })).status, 403);
  assert.equal((await device(body, { cookie, origin: "https://other.example.test" })).status, 403);
  assert.equal((await device(body, { cookie, origin: "http://tauri.localhost" })).status, 403);
  assert.equal((await device(body, { cookie, origin, "sec-fetch-site": "cross-site" })).status, 403);
  assert.equal((await device(body, { cookie, origin, "content-type": "text/plain" })).status, 415);
  assert.equal((await device({ ...body, padding: "x".repeat(1024) }, { cookie, origin })).status, 400);
  assert.equal((await device(body, { cookie, origin }, "http://coop.example.test")).status, 403);
  assert.equal((await device(body, { cookie, origin, "x-forwarded-host": "coop.example.test", "x-forwarded-proto": "https" }, "https://other.example.test")).status, 403);
  delete env.AUTH_APP_URL;
  assert.equal((await create(cookie)).status, 403);
  env.AUTH_APP_URL = "http://coop.example.test";
  assert.equal((await create(cookie)).status, 403);
  env.AUTH_APP_URL = "https://local.renewal.invalid";
  assert.equal((await device(body, { cookie, origin: env.AUTH_APP_URL }, env.AUTH_APP_URL)).status, 403);
  env.AUTH_APP_URL = origin;

  const issued = await create(cookie);
  assert.equal(issued.status, 200);
  const { code } = issued.data;
  assert.equal((await device({ action: "redeem", code }, { cookie })).status, 401);
  assert.equal((await device({ action: "redeem", code }, { origin: "null" })).status, 403);
  assert.equal((await device({ action: "redeem", code }, {}, "https://other.example.test")).status, 403);
  assert.equal((await redeem(code)).status, 200);
});

test("an HTTPS reverse proxy can preserve the canonical Host when Next uses its internal listener URL", async () => {
  const { coop, device, passwordCookie } = fixture();
  const internal = "https://localhost:3000";
  const host = new URL(origin).host;
  const cookie = await passwordCookie("alice");
  const browser = { cookie, origin, host };
  const issued = await device({ action: "create" }, browser, internal);
  assert.equal(issued.status, 200);
  const redeem = { action: "redeem", code: issued.data.code };
  assert.equal((await device(redeem, { "x-forwarded-host": host }, internal)).status, 403);
  assert.equal((await device(redeem, { host: `${host}:8443`, "x-forwarded-host": host }, internal)).status, 403);
  assert.equal((await device(redeem, { host, "x-forwarded-proto": "https" }, "http://localhost:3000")).status, 403);
  assert.equal((await device(redeem, { host: "other.example.test" }, origin)).status, 403);
  const granted = await device(redeem, { host, origin: "http://tauri.localhost" }, internal);
  assert.equal(granted.status, 200);
  const bearer = authorization(granted.data.token);
  assert.equal((await coop(undefined, { ...bearer, host }, internal)).status, 200);
  assert.equal((await coop(undefined, { ...bearer, host, origin: "http://tauri.localhost" }, internal)).status, 200);
  assert.equal((await coop(undefined, { ...bearer, host, origin: "https://tauri.localhost" }, internal)).status, 200);
  assert.equal((await coop(undefined, { ...bearer, host, origin: "tauri://localhost" }, internal)).status, 200);
  assert.equal((await coop(undefined, { ...bearer, host, origin: "http://tauri.localhost.example.test" }, internal)).status, 401);
  assert.equal((await coop(undefined, { ...bearer, host, origin, "sec-fetch-site": "cross-site" }, internal)).status, 401);
  assert.equal((await device({ action: "disconnect" }, { ...bearer, host }, internal)).status, 200);
});

test("codes and tokens are hashed, expire on schedule and can only be redeemed once", async () => {
  const { call, controls, coop, create, ctx, device, passwordCookie, redeem } = fixture();
  const cookie = await passwordCookie("alice");
  const replaced = await create(cookie);
  const issued = await create(cookie);
  const { code, expiresAt } = issued.data;
  assert.match(code, /^[A-Za-z0-9_-]{32}$/);
  assert.equal(expiresAt, new Date(controls.now + 5 * 60_000).toISOString());
  assert.match(issued.headers.get("cache-control"), /no-store/);
  const store = ctx.__perpetualCoopDeviceSessions;
  assert.deepEqual([...store.codes.keys()], [digest(code)]);
  assert.equal((await redeem(replaced.data.code)).status, 401);

  const concurrent = await Promise.all([redeem(code), redeem(code)]);
  assert.deepEqual(concurrent.map(result => result.status).sort(), [200, 401]);
  const granted = concurrent.find(result => result.status === 200);
  const { token } = granted.data;
  const bearer = authorization(token);
  assert.match(token, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(granted.data.expiresAt, new Date(controls.now + 60 * 60_000).toISOString());
  assert.match(granted.headers.get("cache-control"), /no-store/);
  assert.equal(store.codes.size, 0);
  assert.deepEqual([...store.tokens.keys()], [digest(token)]);
  assert.equal((await redeem(token)).status, 401);
  assert.equal((await coop(undefined, authorization(code))).status, 401);
  assert.equal((await coop(undefined, bearer)).status, 200);
  assert.equal((await call("/api/world", undefined, bearer)).status, 401);
  assert.equal((await device({ action: "create" }, { origin, ...bearer })).status, 401);
  assert.equal((await coop(undefined, bearer, "http://coop.example.test")).status, 401);
  assert.equal((await coop(undefined, bearer, "https://other.example.test")).status, 401);

  const pending = await create(cookie);
  controls.now = Date.parse(pending.data.expiresAt);
  assert.equal((await redeem(pending.data.code)).status, 401);
  assert.equal(store.codes.size, 0);
  controls.now = Date.parse(granted.data.expiresAt);
  assert.equal((await coop(undefined, bearer)).status, 401);
  assert.equal(store.tokens.size, 0);
});

test("disconnect revokes only its bearer and capacity is bounded per account", async () => {
  const { coop, create, ctx, device, pair, passwordCookie, redeem } = fixture();
  const cookie = await passwordCookie("alice");
  const bearers = [];
  for (let index = 0; index < 8; index++) bearers.push(authorization(await pair(cookie)));
  const pending = await create(cookie);
  assert.equal((await redeem(pending.data.code)).status, 429);
  assert.equal(ctx.__perpetualCoopDeviceSessions.tokens.size, 8);

  assert.deepEqual((await device({ action: "disconnect" }, bearers[0])).data, { ok: true });
  assert.equal((await device({ action: "disconnect" }, bearers[0])).status, 401);
  assert.equal((await coop({ action: "create", peerId: "p1" }, { cookie, origin, ...bearers[0] })).status, 401);
  assert.equal((await coop(undefined, bearers[1])).status, 200);
  assert.equal((await redeem(pending.data.code)).status, 200);
});

test("disconnect wins while a bearer request is waiting for its account check", async () => {
  const { controls, coop, device, pair, passwordCookie } = fixture();
  const bearer = authorization(await pair(await passwordCookie("alice")));
  let enter;
  let resume;
  const entered = new Promise(resolve => { enter = resolve; });
  const resumed = new Promise(resolve => { resume = resolve; });
  controls.onAccountRead = () => {
    enter();
    return resumed;
  };
  const inFlight = coop(undefined, bearer);
  await entered;
  const disconnected = await device({ action: "disconnect" }, bearer);
  resume();
  assert.equal(disconnected.status, 200);
  assert.equal((await inFlight).status, 401);
});

test("account allowlisting and password session changes invalidate both kinds of grant", async () => {
  const { controls, coop, create, env, pair, passwordCookie, redeem, users } = fixture();
  const cookie = await passwordCookie("alice");
  const bearer = authorization(await pair(cookie));
  const pending = await create(cookie);
  env.AUTH_ALLOWED_EMAILS = "bob@example.test";
  assert.equal((await coop(undefined, bearer)).status, 401);
  assert.equal((await redeem(pending.data.code)).status, 401);
  delete env.AUTH_ALLOWED_EMAILS;
  users.get("alice").authCredential.sessionVersion = "rotated";
  assert.equal((await coop(undefined, bearer)).status, 401);
  assert.equal((await redeem(pending.data.code)).status, 401);
  assert.equal((await create(cookie)).status, 401);

  const freshCookie = await passwordCookie("alice");
  let reads = 0;
  controls.onAccountRead = async () => {
    if (++reads === 1) users.get("alice").authCredential.sessionVersion = "rotated-during-issue";
  };
  assert.equal((await create(freshCookie)).status, 401);
  controls.onAccountRead = async () => {};
  const freshBearer = authorization(await pair(await passwordCookie("alice")));
  users.delete("alice");
  assert.equal((await coop(undefined, freshBearer)).status, 401);
});

test("an explicitly enabled local-email cookie can pair in development and loses access when the mode is disabled", async () => {
  const { coop, create, env, localCookie, pair, redeem } = fixture();
  env.NODE_ENV = "development";
  env.AUTH_MODE = "local-email";
  const cookie = await localCookie("local@example.test");
  const bearer = authorization(await pair(cookie));
  const pending = await create(cookie);
  assert.equal((await coop(undefined, bearer)).status, 200);
  env.NODE_ENV = "production";
  assert.equal((await coop(undefined, bearer)).status, 401);
  assert.equal((await redeem(pending.data.code)).status, 401);
});

test("native and browser share the duel while only the paired web account can claim its cloud reward", async () => {
  const { coop, load, pair, passwordCookie } = fixture();
  const hostCookie = await passwordCookie("alice");
  const guestCookie = await passwordCookie("bob");
  const host = authorization(await pair(hostCookie));
  const guest = authorization(await pair(guestCookie));
  const outsider = authorization(await pair(await passwordCookie("eve")));
  const { WorldService } = load("@/lib/world/service");
  const { MemoryWorldRepository, newWorldShell } = load("@/lib/world/repository");
  const { createInitialWorld, enterTemplate } = load("@/lib/world/rules");
  const repository = new MemoryWorldRepository();
  const world = new WorldService(repository);
  for (const id of ["alice", "native-local"]) {
    await repository.ensure(id, () => newWorldShell(id, enterTemplate(createInitialWorld(id), "ashpit")));
  }
  await world.read("bob");

  const created = await coop({ action: "create", peerId: "host", userId: "eve" }, host);
  assert.equal(created.status, 200);
  const { code } = created.data.room;
  const action = (headers, payload) => coop({ code, ...payload }, headers);
  const status = headers => action(headers, { action: "weapon_status" });
  assert.equal((await status()).status, 401);
  assert.equal((await status({ cookie: hostCookie, origin: "https://other.example.test" })).status, 403);
  assert.equal((await status(outsider)).status, 403);
  assert.equal((await status(host)).data.weapon.role, "strategist");
  assert.equal((await status({ cookie: hostCookie, origin })).data.weapon.role, "strategist");
  assert.equal((await action(guest, { action: "join", peerId: "fighter", templateId: "ashpit" })).status, 200);
  assert.equal((await status(guest)).data.weapon.role, "fighter");
  assert.equal((await status({ cookie: guestCookie, origin })).data.weapon.role, "fighter");

  const started = await action(host, { action: "weapon_start" });
  assert.equal(started.status, 200);
  let weapon = started.data.weapon;
  assert.equal(weapon.duel.view.hand.length, 5);
  assert.equal((await status(guest)).data.weapon.duel.view.hand.length, 0);
  const command = (headers, input) => action(headers, {
    action: "weapon_command", duelId: weapon.duel.id, revision: weapon.duel.revision, command: input
  });
  async function play(headers, input) {
    const response = await command(headers, input);
    assert.equal(response.status, 200, JSON.stringify(response.data));
    weapon = response.data.weapon;
  }
  assert.equal((await command(guest, { type: "play", card: "c2" })).status, 403);
  assert.equal((await command(outsider, { type: "play", card: "c2" })).status, 403);
  for (const card of ["c2", "c10", "c0"]) {
    await play(host, { type: "play", card });
    await play(guest, { type: "act", action: { type: "aim", target: 3 } });
    if (weapon.victoryId) break;
    await play(guest, { type: "act", action: { type: "recover" } });
    await play(guest, { type: "act", action: { type: "guard" } });
  }
  assert.equal(weapon.duel.view.outcome, "win");
  assert.ok(weapon.victoryId);
  const claim = (headers, duelId = weapon.victoryId) => action(headers, {
    action: "weapon_claim", duelId, userId: "native-local", templateId: "ashpit"
  });
  assert.equal((await claim(outsider)).status, 403);
  assert.equal((await claim(host, "wrong-duel")).status, 409);
  assert.equal((await claim(guest)).data.code, "world_trial_locked");
  assert.equal((await claim(host)).status, 200);
  assert.equal((await claim(host)).status, 200);
  assert.equal((await world.read("alice")).world.dao, 8);
  assert.equal((await world.read("bob")).world.dao, 0);
  assert.equal((await world.read("native-local")).world.dao, 0);
});
