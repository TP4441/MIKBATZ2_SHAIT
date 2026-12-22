"use strict";
// Dr. Cat state rides along with the progress save instead of making a request
// of its own after every answer.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const cosmetics = require("../cat-cosmetics.js");
const ledger = require("../cat-ledger.js");

function openShop({ pending }) {
  const store = new Map();
  const timers = new Map();
  const requests = [];
  let nextTimer = 1;
  let adjustTotal = 0;
  let shared = null;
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
      const body = JSON.parse(options.body);
      requests.push({ url, body });
      shared = ledger.merge(shared, body.state);
      return { ok: true, status: 200, json: async () => ({ state: shared, adjustTotal }) };
    },
  };
  context.window = context;
  context.addEventListener = () => {};
  context.CatLedger = ledger;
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
    stateRequests: () => requests.filter((r) => r.url.endsWith("/api/cats/state")),
    // The server's answer to a progress save that carried the state.
    ack: (report, adjust = adjustTotal) => {
      shared = ledger.merge(shared, report);
      context.MikbatzCat.applySyncAck({ state: structuredClone(shared), adjustTotal: adjust });
    },
    timers,
    runTimers,
    setAdjust: (value) => { adjustTotal = value; },
  };
}

const flush = () => new Promise((resolve) => setImmediate(resolve));

// The shop asks once for other devices' changes when it loads.
async function loaded(options) {
  const shop = openShop(options);
  shop.runTimers();
  await flush();
  return shop;
}

test("ten answers in a row send no request of their own while a save is waiting", async () => {
  const shop = await loaded({ pending: { value: true } });
  const before = shop.stateRequests().length;
  for (let i = 0; i < 10; i++) shop.cat.award("answer-correct", `q${i}`);
  for (let i = 0; i < 3; i++) shop.runTimers();
  await flush();
  assert.equal(shop.stateRequests().length, before);
});

test("without a progress save the change goes out after a minute", async () => {
  const shop = await loaded({ pending: { value: false } });
  const before = shop.stateRequests().length;
  shop.cat.award("answer-correct", "q1");
  assert.ok([...shop.timers.values()].some((t) => t.delay === 60000));
  shop.runTimers();
  await flush();
  assert.equal(shop.stateRequests().length, before + 1);
});

test("an acknowledged state is not sent again", async () => {
  const pending = { value: true };
  const shop = await loaded({ pending });
  const before = shop.stateRequests().length;
  shop.cat.award("answer-correct", "q1");
  shop.ack(shop.cat.syncReport());
  assert.equal(shop.cat.syncReport(), null);
  pending.value = false;
  shop.runTimers();
  await flush();
  assert.equal(shop.stateRequests().length, before);
});

test("an answer given while the state was on its way is not lost", async () => {
  const shop = await loaded({ pending: { value: true } });
  shop.cat.award("answer-correct", "q1");
  const report = shop.cat.syncReport();
  shop.cat.award("answer-correct", "q2");
  shop.ack(report);
  assert.equal(shop.cat.getState().points, 4);
  const next = shop.cat.syncReport();
  assert.ok(next, "the second answer still has to be sent");
  shop.ack(next);
  assert.equal(shop.cat.getState().points, 4);
});

test("an admin correction is applied once", async () => {
  const shop = await loaded({ pending: { value: true } });
  shop.cat.award("answer-correct", "q1");
  const before = shop.cat.getState().points;
  shop.ack(shop.cat.syncReport(), 50);
  shop.cat.award("answer-correct", "q2");
  shop.ack(shop.cat.syncReport(), 50);
  assert.equal(shop.cat.getState().points, before + 2 + 50);
});
