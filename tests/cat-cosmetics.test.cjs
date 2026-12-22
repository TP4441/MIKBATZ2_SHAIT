"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const cosmetics = require("../cat-cosmetics.js");
const shop = require("../cat-shop.js");

test("catalog: every slot has a free default and paid items", () => {
  for (const slot of cosmetics.SLOTS) {
    const entries = cosmetics.CATALOG.filter((e) => e.slot === slot.id);
    assert.ok(entries.length >= 3, slot.id);
    assert.ok(entries.some((e) => e.price === 0), slot.id);
    assert.ok(entries.some((e) => e.price > 0), slot.id);
  }
  const ids = cosmetics.CATALOG.map((e) => e.id);
  assert.equal(new Set(ids).size, ids.length);
});

test("renderCatSvg composes extreme combination", () => {
  const svg = cosmetics.renderCatSvg({
    hat: "hat-crown", glasses: "glasses-monocle", shirt: "shirt-hoodie",
    pants: "pants-suit", coat: "coat-gold", shoes: "shoes-gold",
    item: "item-syringe", bg: "bg-space", fx: "fx-hearts",
  });
  assert.match(svg, /viewBox="0 0 400 400"/);
  assert.ok(svg.length > 2000);
  assert.equal(cosmetics.isDressed(shop.DEFAULT_EQUIPPED), false);
  assert.equal(cosmetics.isDressed({ ...shop.DEFAULT_EQUIPPED, bg: "bg-space" }), false);
  assert.equal(cosmetics.isDressed({ ...shop.DEFAULT_EQUIPPED, hat: "hat-crown" }), true);
});

test("points: correct 2, wrong 1, first answer per day only", () => {
  const state = shop.defaultState();
  const now = new Date(2026, 11, 22, 12, 0);
  assert.equal(shop.awardInState(state, "answer-correct", "q1", {}, now), 2);
  assert.equal(shop.awardInState(state, "answer-correct", "q1", {}, now), 0);
  assert.equal(shop.awardInState(state, "answer-wrong", "q2", {}, now), 1);
  assert.equal(state.points, 3);
  const tomorrow = new Date(2026, 11, 23, 12, 0);
  assert.equal(shop.awardInState(state, "answer-correct", "q1", {}, tomorrow), 2);
});

test("points: note needs length, no edits, daily cap 3", () => {
  const state = shop.defaultState();
  const now = new Date(2026, 11, 22, 12, 0);
  assert.equal(shop.awardInState(state, "note", "q1", { textLength: 5 }, now), 0);
  assert.equal(shop.awardInState(state, "note", "q1", { textLength: 30, isEditing: true }, now), 0);
  for (const q of ["q1", "q2", "q3"]) {
    assert.equal(shop.awardInState(state, "note", q, { textLength: 30 }, now), 5);
  }
  assert.equal(shop.awardInState(state, "note", "q1", { textLength: 40 }, now), 0);
  assert.equal(shop.awardInState(state, "note", "q4", { textLength: 30 }, now), 0);
});

test("points: upload 10 with daily cap 5", () => {
  const state = shop.defaultState();
  const now = new Date(2026, 11, 22, 12, 0);
  for (let i = 0; i < 5; i += 1) assert.equal(shop.awardInState(state, "upload", `u${i}`, {}, now), 10);
  assert.equal(shop.awardInState(state, "upload", "u6", {}, now), 0);
  assert.equal(state.points, 50);
});

test("buy: insufficient, success equips, no double buy", () => {
  const state = shop.defaultState();
  const santa = cosmetics.byId("hat-santa");
  assert.deepEqual(shop.buyInState(state, santa), { ok: false, reason: "level", requiredLevel: 2 });
  state.points = 100;
  assert.deepEqual(shop.buyInState(state, santa), { ok: false, reason: "level", requiredLevel: 2 });
  state.lifetime = 50;
  assert.deepEqual(shop.buyInState(state, santa), { ok: true });
  assert.equal(state.points, 20);
  assert.equal(state.equipped.hat, "hat-santa");
  assert.deepEqual(shop.buyInState(state, santa), { ok: false, reason: "owned" });
});

test("normalizeState repairs corrupt/old state", () => {
  const state = shop.normalizeState({ points: -5, owned: ["hat-santa"], equipped: { hat: "hat-crown" } });
  assert.equal(state.points, 0);
  assert.ok(state.owned.includes("coat-white"));
  assert.equal(state.equipped.hat, "hat-none");
});

test("mandatory categories exist with 2-3+ paid items each", () => {
  for (const slot of ["hat", "glasses", "shirt", "pants", "coat", "shoes", "item"]) {
    const paid = cosmetics.CATALOG.filter((e) => e.slot === slot && e.price > 0);
    assert.ok(paid.length >= 2, slot);
  }
});

test("level curve: fast start, gradual slowdown", () => {
  assert.equal(shop.levelForLifetime(0).level, 1);
  assert.equal(shop.levelForLifetime(49).level, 1);
  assert.equal(shop.levelForLifetime(50).level, 2);
  assert.equal(shop.levelForLifetime(150).level, 3);
  assert.equal(shop.levelForLifetime(550).level, 5);
  assert.equal(shop.levelForLifetime(2100).level, 8);
  assert.equal(shop.levelForLifetime(4200).level, 10);
  assert.equal(shop.levelForLifetime(5700).level, 11);
  const mid = shop.levelForLifetime(100);
  assert.equal(mid.level, 2);
  assert.equal(mid.nextAt - 100, 50);
});

test("label cannot inject markup or attributes into the SVG", () => {
  const svg = cosmetics.renderCatSvg(shop.DEFAULT_EQUIPPED, { label: `a" onload="x <b> & 'c'` });
  const opening = svg.slice(0, svg.indexOf(">") + 1);
  assert.ok(opening.includes('aria-label="a&quot; onload=&quot;x &lt;b&gt; &amp; &#39;c&#39;"'));
  assert.doesNotMatch(opening, /\sonload="/);
});

test("publishing consent belongs to one identity", () => {
  const state = shop.defaultState();
  assert.equal(shop.setPublicInState(state, "", true), false);
  shop.setPublicInState(state, "u_a", true);
  assert.equal(shop.isPublicFor(state, "u_a"), true);
  assert.equal(shop.isPublicFor(state, "u_b"), false);
  assert.equal(shop.normalizeState({ publicCat: true }).publicUsers.u_a, undefined);
});

// Runs the real browser code of cat-shop.js against a shared fake localStorage.
function openTab(store, { userId = "u_a", fetchImpl } = {}) {
  const calls = [];
  const context = {
    console,
    setTimeout: (fn) => { fn(); return 0; },
    clearTimeout() {},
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
    fetch: async (url, options) => {
      const body = JSON.parse(options.body);
      calls.push(body);
      return fetchImpl ? fetchImpl(body) : { ok: true, status: 200 };
    },
  };
  context.window = context;
  context.addEventListener = () => {};
  context.CatCosmetics = cosmetics;
  context.MikbatzCatContext = () => ({ apiBase: "https://api.test", userId, clientSecret: "secret-123456" });
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "cat-shop.js"), "utf8"), context);
  return { cat: context.MikbatzCat, calls };
}
const KEY = "med_exam_cluster2_cat_v1";
const flush = () => new Promise((resolve) => setImmediate(resolve));

test("two tabs add to the same balance instead of overwriting each other", () => {
  const store = new Map();
  const first = openTab(store);
  const second = openTab(store);
  first.cat.award("answer-correct", "q1");
  second.cat.award("answer-correct", "q2");
  first.cat.award("answer-wrong", "q3");
  assert.equal(JSON.parse(store.get(KEY)).points, 5);
});

test("a failed removal is retried on the next load until the server confirms", async () => {
  const state = shop.defaultState();
  shop.setPublicInState(state, "u_a", false);
  const store = new Map([[KEY, JSON.stringify(state)]]);

  const offline = openTab(store, { fetchImpl: () => Promise.reject(new Error("offline")) });
  await flush();
  assert.deepEqual(offline.calls, [{ visible: false }]);
  assert.equal(JSON.parse(store.get(KEY)).pendingRemovals.u_a, true);

  const online = openTab(store);
  await flush();
  assert.deepEqual(online.calls, [{ visible: false }]);
  assert.equal(JSON.parse(store.get(KEY)).pendingRemovals.u_a, undefined);
});

test("another identity on the same device is not published", async () => {
  const state = shop.defaultState();
  shop.setPublicInState(state, "u_a", true);
  const store = new Map([[KEY, JSON.stringify(state)]]);
  const other = openTab(store, { userId: "u_b" });
  await flush();
  assert.deepEqual(other.calls, []);
});
