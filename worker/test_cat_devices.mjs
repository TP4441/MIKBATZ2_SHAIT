#!/usr/bin/env node
// Two devices of one user, each running the real cat-shop.js against the real
// Worker handlers over an in-memory D1.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { DatabaseSync } from "node:sqlite";
import vm from "node:vm";
import {
  handlePutMyCatState,
  handlePutMyCat,
  handlePutMyCatPoints,
  handleAdminSetCatPoints,
  handleListCats,
} from "./src/index.js";

const require = createRequire(import.meta.url);
const ledger = require("../cat-ledger.js");
const cosmetics = require("../cat-cosmetics.js");
const shop = require("../cat-shop.js");
const SHOP_SOURCE = readFileSync(new URL("../cat-shop.js", import.meta.url), "utf8");
const KEY = "med_exam_cluster2_cat_v1";
const LINK_KEY = "med_exam_cluster2_cat_link_v1";

function makeEnv() {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec(readFileSync(new URL("./schema.sql", import.meta.url), "utf8"));
  const wrap = (stmt, args) => ({
    all: async () => ({ results: stmt.all(...args) }),
    first: async () => stmt.get(...args) ?? null,
    run: async () => ({ meta: { changes: Number(stmt.run(...args).changes) || 0 } }),
  });
  const db = {
    prepare(sql) {
      const stmt = sqlite.prepare(sql);
      return { ...wrap(stmt, []), bind: (...args) => wrap(stmt, args) };
    },
    batch: async (statements) => Promise.all(statements.map((statement) => statement.run())),
  };
  return { env: { DB: db }, sqlite };
}

const sha256 = (value) => createHash("sha256").update(value).digest("hex");

// A server with one registered user per name.
function makeServer(...users) {
  const server = makeEnv();
  for (const user of users) {
    server.sqlite
      .prepare(
        `INSERT INTO identities (user_id, name, emoji, category, client_secret_hash, first_seen_at, last_seen_at)
         VALUES (?, ?, '🐱', '', ?, 1, 1)`
      )
      .run(user.userId, user.userId, sha256(user.secret));
  }
  return server;
}

const alice = { userId: "u_alice", secret: "alice-secret-123" };
const bob = { userId: "u_bob", secret: "bob-secret-456" };

function request(user, path, body) {
  return new Request(`https://x${path}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", "X-User-Id": user.userId, "X-Client-Secret": user.secret },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

// One browser: its own localStorage, running the shop for `user`.
function makeDevice(server, user, stored = null) {
  const store = new Map(stored ? [[KEY, JSON.stringify(stored)]] : []);
  const device = { store, user, cat: null, activity: null };

  device.open = async () => {
    let timers = [];
    const pending = [];
    const context = {
      console,
      setTimeout: (fn) => { const timer = { fn }; timers.push(timer); return timer; },
      clearTimeout: (timer) => { timers = timers.filter((other) => other !== timer); },
      CustomEvent: class { constructor(type, init) { this.type = type; this.detail = init?.detail; } },
      localStorage: {
        getItem: (key) => (store.has(key) ? store.get(key) : null),
        setItem: (key, value) => store.set(key, String(value)),
        removeItem: (key) => store.delete(key),
      },
      document: {
        getElementById: () => null,
        querySelector: () => null,
        querySelectorAll: () => [],
        addEventListener() {},
        dispatchEvent() {},
      },
      fetch: (url, options) => {
        assert.ok(url.endsWith("/api/cats/state"), url);
        const response = handlePutMyCatState(request(device.user, "/api/cats/state", options.body), server.env);
        pending.push(response);
        return response;
      },
    };
    context.window = context;
    context.addEventListener = () => {};
    context.CatLedger = ledger;
    context.CatCosmetics = cosmetics;
    context.MikbatzCatContext = () => ({
      apiBase: "https://api.test", userId: device.user.userId, clientSecret: device.user.secret,
    });
    context.MikbatzCatActivity = () => device.activity;
    vm.createContext(context);
    vm.runInContext(SHOP_SOURCE, context);
    device.cat = context.MikbatzCat;
    // Runs what is waiting to be sent, until the device is quiet.
    device.settle = async () => {
      for (let round = 0; round < 10 && (timers.length || pending.length); round += 1) {
        for (const timer of timers.splice(0)) timer.fn();
        await Promise.all(pending.splice(0));
        for (let i = 0; i < 5; i += 1) await new Promise((resolve) => setImmediate(resolve));
      }
    };
    await device.settle();
    return device;
  };
  device.state = () => JSON.parse(store.get(KEY));
  return device;
}

// State as saved before devices shared anything.
function legacy({ points, lifetime, owned = [], equipped = {}, answered = [], publicFor = "" }) {
  const state = shop.defaultState();
  delete state.owner;
  delete state.base;
  state.points = points;
  state.lifetime = lifetime;
  state.owned.push(...owned);
  Object.assign(state.equipped, equipped);
  for (const id of answered) state.credited.answers[id] = true;
  if (publicFor) state.publicUsers[publicFor] = true;
  return state;
}

const publicCats = async (server) =>
  (await (await handleListCats(new Request("https://x/api/cats"), server.env, new URL("https://x/api/cats"))).json()).cats;

async function twoDevices(a, b) {
  const server = makeServer(alice, bob);
  const first = await makeDevice(server, alice, a).open();
  const second = await makeDevice(server, alice, b).open();
  await first.open(); // the first device sees what the second brought
  return { server, first, second };
}

const test = async (name, fn) => {
  await fn();
  console.log(`✓ ${name}`);
};

await test("first merge: every item kept, the higher balance and lifetime win", async () => {
  const { first, second, server } = await twoDevices(
    legacy({ points: 100, lifetime: 600, owned: ["hat-crown"], equipped: { hat: "hat-crown" }, publicFor: alice.userId }),
    legacy({ points: 300, lifetime: 400, owned: ["hat-santa"], equipped: { glasses: "glasses-none", hat: "hat-santa" } }),
  );
  for (const device of [first, second]) {
    const state = device.state();
    assert.ok(state.owned.includes("hat-crown") && state.owned.includes("hat-santa"));
    assert.deepEqual([state.points, state.lifetime], [300, 600]);
  }
  assert.equal((await publicCats(server))[0].equipped.hat, "hat-crown");
  // Syncing again changes nothing.
  const before = server.sqlite.prepare("SELECT state_json, version FROM cat_state").get();
  await first.open();
  await second.open();
  assert.deepEqual(server.sqlite.prepare("SELECT state_json, version FROM cat_state").get(), before);
  assert.deepEqual([first.state().points, second.state().points], [300, 300]);
});

await test("a bare device never undresses the published cat", async () => {
  const { server } = await twoDevices(
    legacy({
      points: 50, lifetime: 900, owned: ["coat-gold"], publicFor: alice.userId,
      equipped: { coat: "coat-gold", shirt: "shirt-tee" },
    }),
    null,
  );
  const [cat] = await publicCats(server);
  assert.equal(cat.equipped.coat, "coat-gold");
  assert.equal(cat.equipped.shirt, "shirt-tee");
});

await test("a purchase is charged once and reaches the other device", async () => {
  const { first, second } = await twoDevices(legacy({ points: 500, lifetime: 900 }), null);
  // The shop needs a DOM, so buy through the stored state.
  const state = first.state();
  assert.deepEqual(shop.buyInState(state, cosmetics.byId("hat-santa")), { ok: true });
  first.store.set(KEY, JSON.stringify(state));
  await first.open();
  await second.open();
  await first.open();
  for (const device of [first, second]) {
    assert.equal(device.state().points, 420);
    assert.equal(device.state().equipped.hat, "hat-santa");
  }
});

await test("the latest choice of clothes wins, including taking them off", async () => {
  const { first, second, server } = await twoDevices(
    legacy({ points: 0, lifetime: 0, equipped: { coat: "coat-white" }, publicFor: alice.userId }), null);
  const state = second.state();
  state.equipped.coat = "coat-none";
  state.equippedAt.coat = Date.now();
  second.store.set(KEY, JSON.stringify(state));
  await second.open();
  await first.open();
  assert.equal(first.state().equipped.coat, "coat-none");
  assert.equal((await publicCats(server))[0].equipped.coat, "coat-none");
});

await test("one question pays once although both devices count it", async () => {
  const { first, second } = await twoDevices(legacy({ points: 10, lifetime: 10 }), null);
  first.cat.award("answer-correct", "q1");
  second.cat.award("answer-correct", "q1"); // before either has synced
  second.cat.award("answer-correct", "q2");
  await first.settle();
  await second.settle();
  await first.open();
  assert.deepEqual([first.state().points, second.state().points], [14, 14]);

  // Progress reaches the other device, which finds the answers in its history.
  const attempts = { q1: { isCorrect: true, ts: Date.now() }, q2: { isCorrect: true, ts: Date.now() } };
  second.activity = { attempts, notes: {}, uploads: [] };
  await second.open();
  assert.equal(second.state().points, 14);
});

await test("history of a new device does not add to what the first one was paid", async () => {
  const attempts = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`q${i}`, { isCorrect: true, ts: 1 }]));
  const server = makeServer(alice);
  const first = await makeDevice(server, alice,
    legacy({ points: 40, lifetime: 40, answered: Object.keys(attempts) })).open();
  const second = makeDevice(server, alice);
  second.activity = { attempts, notes: {}, uploads: [] };
  await second.open();
  await first.open();
  assert.deepEqual([first.state().points, second.state().points], [40, 40]);
});

await test("a cat whose owner never chose is shown by default", async () => {
  const server = makeServer(alice);
  const device = await makeDevice(server, alice, legacy({ points: 10, lifetime: 10 })).open();
  assert.equal((await publicCats(server)).length, 1);
  await device.open(); // still shown after the server's answer was applied
  assert.equal(shop.isPublicFor(device.state(), alice.userId), true);
  assert.equal((await publicCats(server)).length, 1);
});

await test("hiding the cat on one device sticks", async () => {
  const { first, second, server } = await twoDevices(
    legacy({ points: 0, lifetime: 0, publicFor: alice.userId }), null);
  assert.equal((await publicCats(server)).length, 1);
  const state = second.state();
  shop.setPublicInState(state, alice.userId, false);
  second.store.set(KEY, JSON.stringify(state));
  await second.open();
  await first.open();
  assert.equal((await publicCats(server)).length, 0);
  assert.equal(shop.isPublicFor(first.state(), alice.userId), false);
});

await test("an admin correction is applied once across devices", async () => {
  const { first, second, server } = await twoDevices(legacy({ points: 40, lifetime: 90 }), null);
  const admin = new Request("https://x/api/admin", { method: "POST", body: JSON.stringify({ points: 100 }) });
  assert.equal((await handleAdminSetCatPoints(admin, server.env, alice.userId)).status, 200);
  await first.open();
  await second.open();
  await first.open();
  for (const device of [first, second]) assert.deepEqual([device.state().points, device.state().lifetime], [100, 150]);
  first.cat.award("answer-correct", "q1");
  await first.settle();
  await second.open();
  assert.equal(second.state().points, 102);
  assert.equal(server.sqlite.prepare("SELECT points FROM cat_points").get().points, 102);
});

await test("a client with old code cannot overwrite the shared cat", async () => {
  const { server, first } = await twoDevices(
    legacy({ points: 80, lifetime: 600, owned: ["hat-crown"], equipped: { hat: "hat-crown" }, publicFor: alice.userId }),
    null);
  const outfit = { visible: true, equipped: {}, level: 1 };
  assert.equal((await handlePutMyCat(request(alice, "/api/cats/me", outfit), server.env)).status, 200);
  const points = { points: 0, lifetime: 0, applied: 0 };
  assert.equal((await handlePutMyCatPoints(request(alice, "/api/cats/points", points), server.env)).status, 200);
  assert.equal((await publicCats(server))[0].equipped.hat, "hat-crown");
  assert.equal(server.sqlite.prepare("SELECT points FROM cat_points").get().points, 80);
  // Opting out from old code still works and is not undone.
  await handlePutMyCat(request(alice, "/api/cats/me", { visible: false }), server.env);
  await first.open();
  assert.equal((await publicCats(server)).length, 0);
});

await test("a cat published before syncing keeps its outfit, and old ones are dressed", async () => {
  const server = makeServer(alice);
  server.sqlite
    .prepare("INSERT INTO cat_profiles (user_id, cat_id, equipped_json, level, created_at, updated_at) VALUES (?, 'cat_a', ?, 5, ?, 1)")
    .run(alice.userId, JSON.stringify({ hat: "hat-crown" }), Date.parse("2026-12-22T12:00:00Z"));
  const device = await makeDevice(server, alice).open();
  const state = device.state();
  assert.ok(state.owned.includes("hat-crown"));
  assert.deepEqual(state.equipped, { ...shop.DEFAULT_EQUIPPED, ...shop.FREE_CLOTHES, hat: "hat-crown" });
  assert.equal(shop.isPublicFor(state, alice.userId), true);
  assert.equal((await publicCats(server))[0].equipped.coat, "coat-white");
});

await test("linking: merge takes the cat along, replace takes the profile's cat", async () => {
  for (const mode of ["merge", "replace"]) {
    const server = makeServer(alice, bob);
    await makeDevice(server, alice,
      legacy({ points: 100, lifetime: 600, owned: ["hat-crown"], equipped: { hat: "hat-crown" } })).open();
    const guest = await makeDevice(server, bob,
      legacy({ points: 500, lifetime: 500, owned: ["fx-hearts"], equipped: { fx: "fx-hearts" } })).open();
    guest.user = alice;
    guest.store.set(LINK_KEY, JSON.stringify({ from: bob.userId, to: alice.userId, mode }));
    await guest.open();
    const state = guest.state();
    assert.equal(state.owner, alice.userId);
    assert.equal(state.owned.includes("fx-hearts"), mode === "merge", mode);
    assert.ok(state.owned.includes("hat-crown"), mode);
    assert.equal(state.points, mode === "merge" ? 500 : 100, mode);
    assert.equal(guest.store.has(LINK_KEY), false);
    assert.ok(JSON.parse(guest.store.get(`${KEY}:${bob.userId}`)).owned.includes("fx-hearts"), "kept aside");
  }
});

await test("a tab left on the previous profile neither sends nor moves the cat", async () => {
  const server = makeServer(alice, bob);
  const device = await makeDevice(server, alice,
    legacy({ points: 100, lifetime: 600, owned: ["hat-crown"] })).open();
  device.store.set("med_exam_cluster2_identity_v1", JSON.stringify({ userId: alice.userId }));
  device.user = bob; // this tab still believes it is the old profile
  await device.open();
  device.cat.award("answer-correct", "q1");
  await device.settle();
  assert.equal(device.state().owner, alice.userId);
  assert.equal(server.sqlite.prepare("SELECT COUNT(*) AS n FROM cat_state").get().n, 1);
});

await test("junk is refused and unknown items are dropped", async () => {
  const server = makeServer(alice);
  const bad = await handlePutMyCatState(request(alice, "/api/cats/state", { state: { v: 2 } }), server.env);
  assert.equal(bad.status, 400);
  const sent = shop.toShared(legacy({ points: 1, lifetime: 1 }), alice.userId);
  sent.join.prepaid = { "hat-nope": true };
  sent.equipped.hat = ["coat-gold", 5];
  const ok = await (await handlePutMyCatState(request(alice, "/api/cats/state", { state: sent }), server.env)).json();
  assert.deepEqual(ok.state.prepaid, {});
  assert.equal(ok.state.equipped.hat, undefined);
  const stranger = await handlePutMyCatState(request(bob, "/api/cats/state", { state: sent }), server.env);
  assert.notEqual(stranger.status, 200);
});

console.log("All cat device tests passed.");
