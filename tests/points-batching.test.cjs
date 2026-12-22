"use strict";
// Dr. Cat points ride along with the progress save instead of making a request
// of their own after every answer.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const cosmetics = require("../cat-cosmetics.js");

function openShop({ pending }) {
  const store = new Map();
  const timers = new Map();
  const requests = [];
  let nextTimer = 1;
  let adjustTotal = 0;
  const context = {
    console,
    setTimeout: (fn, delay) => {
      timers.set(nextTimer, { fn, delay });
      return nextTimer++;
    },
    clearTimeout: (id) => timers.delete(id),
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
      requests.push({ url, body: JSON.parse(options.body) });
      return { ok: true, status: 200, json: async () => ({ adjustTotal }) };
    },
  };
  context.window = context;
  context.addEventListener = () => {};
  context.CatCosmetics = cosmetics;
  context.MikbatzCatContext = () => ({
    apiBase: "https://api.test",
    userId: "u_a",
    clientSecret: "secret-123456",
    progressPending: () => pending.value,
  });
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "cat-shop.js"), "utf8"), context);
  const runTimers = () => {
    const due = [...timers.entries()];
    timers.clear();
    for (const [, timer] of due) timer.fn();
  };
  return {
    cat: context.MikbatzCat,
    pointRequests: () => requests.filter((r) => r.url.endsWith("/api/cats/points")),
    timers,
    runTimers,
    setAdjust: (value) => { adjustTotal = value; },
  };
}

const flush = () => new Promise((resolve) => setImmediate(resolve));

test("ten answers in a row send no points request while a save is waiting", async () => {
  const pending = { value: true };
  const shop = openShop({ pending });
  for (let i = 0; i < 10; i++) shop.cat.award("answer-correct", `q${i}`);
  for (let i = 0; i < 3; i++) shop.runTimers();
  await flush();
  assert.equal(shop.pointRequests().length, 0);
});

test("without a progress save the report goes out after a minute", async () => {
  const pending = { value: false };
  const shop = openShop({ pending });
  shop.cat.award("answer-correct", "q1");
  assert.ok([...shop.timers.values()].some((t) => t.delay === 60000));
  shop.runTimers();
  await flush();
  assert.equal(shop.pointRequests().length, 1);
});

test("an acknowledged report is not sent again", async () => {
  const pending = { value: true };
  const shop = openShop({ pending });
  shop.cat.award("answer-correct", "q1");
  const report = shop.cat.pointsReport();
  assert.equal(report.points, shop.cat.getState().points);
  shop.cat.applyPointsAck(0);
  pending.value = false;
  shop.runTimers();
  await flush();
  assert.equal(shop.pointRequests().length, 0);
});

test("an admin correction is applied once", () => {
  const shop = openShop({ pending: { value: true } });
  shop.cat.award("answer-correct", "q1");
  const before = shop.cat.getState().points;
  shop.cat.pointsReport();
  shop.cat.applyPointsAck(50);
  shop.cat.applyPointsAck(50);
  assert.equal(shop.cat.getState().points, before + 50);
});
