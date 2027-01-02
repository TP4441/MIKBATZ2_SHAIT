"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const zlib = require("node:zlib");
const cosmetics = require("../cat-cosmetics.js");
const shop = require("../cat-shop.js");
const ledger = require("../cat-ledger.js");

test("catalog: every slot has a free default and paid items", () => {
  for (const slot of cosmetics.SLOTS) {
    const entries = cosmetics.CATALOG.filter((e) => e.slot === slot.id);
    assert.ok(entries.length >= (slot.id === "character" ? 2 : 3), slot.id);
    assert.ok(entries.some((e) => e.price === 0), slot.id);
    assert.ok(entries.some((e) => e.price > 0), slot.id);
  }
  const ids = cosmetics.CATALOG.map((e) => e.id);
  assert.equal(new Set(ids).size, ids.length);
});

test("every level from 1 to 10 opens 6-7 of the tiered items, and later levels cost more", () => {
  const items = cosmetics.CATALOG.filter((e) => e.tiered);
  assert.equal(items.length, 64);
  const prices = [];
  for (let level = 1; level <= 10; level += 1) {
    const opened = items.filter((e) => e.level === level);
    assert.ok(opened.length === 6 || opened.length === 7, `level ${level}: ${opened.length}`);
    assert.equal(new Set(opened.map((e) => e.price)).size, 1, `level ${level} has one price`);
    prices.push(opened[0].price);
  }
  assert.deepEqual(prices, [...prices].sort((a, b) => a - b));
  // No category gets two of these items in the same level.
  assert.equal(new Set(items.map((e) => `${e.slot}:${e.level}`)).size, items.length);
});

test("renderCatSvg composes extreme combination", () => {
  const svg = cosmetics.renderCatSvg({
    hat: "hat-crown", glasses: "glasses-monocle", shirt: "shirt-hoodie",
    pants: "pants-suit", coat: "coat-gold", shoes: "shoes-gold",
    item: "item-syringe", bg: "bg-space", fx: "fx-hearts",
  });
  assert.match(svg, /viewBox="0 0 400 400"/);
  assert.ok(svg.length > 2000);
});

test("fur color repaints the cat only, and black and white are free", () => {
  const eq = { ...shop.DEFAULT_EQUIPPED, bg: "bg-rooftop" }; // its sky uses a fur color
  const orange = cosmetics.renderCatSvg(eq);
  const backdrop = cosmetics.byId("bg-rooftop").svg;
  for (const entry of cosmetics.CATALOG.filter((e) => e.slot === "color")) {
    const svg = cosmetics.renderCatSvg({ ...eq, color: entry.id });
    assert.doesNotMatch(svg, /undefined|NaN/, entry.id);
    assert.ok(svg.includes(backdrop), `${entry.id} keeps the background`);
    if (entry.id === eq.color) assert.equal(svg, orange);
    else assert.ok(!svg.replace(backdrop, "").includes(cosmetics.PALETTE.o), `${entry.id} repaints the fur`);
  }
  const state = shop.defaultState();
  assert.ok(["color-orange", "color-black", "color-white"].every((id) => state.owned.includes(id)));
  assert.ok(!state.owned.includes("color-rainbow"));
});

test("chat cat: every mood has a face and the backdrop is the chosen background", () => {
  const eq = shop.DEFAULT_EQUIPPED;
  const plain = cosmetics.renderCatSvg(eq, { noBackground: true });
  for (const mood of ["thinking", "talking", "happy", "sleeping", "sad", "confused"]) {
    const svg = cosmetics.renderCatSvg(eq, { noBackground: true, mood });
    assert.match(svg, /class="cat-face"/, mood);
    assert.notEqual(svg, plain, mood);
  }
  assert.equal(cosmetics.renderCatSvg(eq, { noBackground: true, mood: "idle" }), plain);
  assert.match(cosmetics.renderBackdropSvg({ ...eq, bg: "bg-space" }), /class="cat-backdrop-svg"/);
  assert.notEqual(cosmetics.renderBackdropSvg({ ...eq, bg: "bg-space" }), cosmetics.renderBackdropSvg(eq));
  assert.equal(cosmetics.renderBackdropSvg({ bg: "hat-crown" }), "");
});

test("admin corrections are applied once and never leave a negative balance", () => {
  const state = shop.defaultState();
  state.points = 40;
  state.lifetime = 90;
  const server = () => ledger.merge(null, shop.toShared(state, "u1"));
  const first = server();
  assert.equal(shop.applyShared(state, first, "u1", 60), 60);
  assert.deepEqual([state.points, state.lifetime], [100, 150]);
  assert.equal(shop.applyShared(state, first, "u1", 60), 0);
  assert.equal(shop.applyShared(state, first, "u1", -500), -560);
  assert.deepEqual([state.points, state.lifetime], [0, 0]);
  assert.equal(shop.applyShared(state, first, "", 5), 0);
  assert.equal(shop.normalizeState(JSON.parse(JSON.stringify(state))).adminApplied.u1, -500);
});

// Reads the 160x160 sprite as its 40x40 pixel grid of "#rrggbb" ("" = transparent).
function readSprite(file) {
  const png = fs.readFileSync(file);
  const chunks = [];
  for (let at = 8; at < png.length;) {
    const length = png.readUInt32BE(at);
    if (png.toString("latin1", at + 4, at + 8) === "IDAT") chunks.push(png.subarray(at + 8, at + 8 + length));
    at += length + 12;
  }
  assert.deepEqual([png.readUInt32BE(16), png[24], png[25]], [160, 8, 6], "160px, 8-bit RGBA");
  const raw = zlib.inflateSync(Buffer.concat(chunks));
  const stride = 640;
  let previous = Buffer.alloc(stride);
  const grid = [];
  for (let y = 0; y < 160; y += 1) {
    const filter = raw[y * (stride + 1)];
    const line = Buffer.from(raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)));
    for (let i = 0; i < stride; i += 1) {
      const a = i >= 4 ? line[i - 4] : 0;
      const b = previous[i];
      const c = i >= 4 ? previous[i - 4] : 0;
      const p = a + b - c;
      const [pa, pb, pc] = [Math.abs(p - a), Math.abs(p - b), Math.abs(p - c)];
      const paeth = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      line[i] = (line[i] + [0, a, b, (a + b) >> 1, paeth][filter]) & 255;
    }
    previous = line;
    if (y % 4 === 0) {
      grid.push(Array.from({ length: 40 }, (_, x) =>
        line[x * 16 + 3] ? `#${line.toString("hex", x * 16, x * 16 + 3)}` : ""));
    }
  }
  return grid;
}

test("the default cat is the original mascot, undressed", () => {
  const sprite = readSprite(path.join(__dirname, "..", "assets", "dr-gemma", "idle.png"));
  cosmetics.HEAD_ROWS.forEach((row, dy) => {
    const drawn = [...row].map((ch) => (ch === "." ? "" : cosmetics.PALETTE[ch]));
    assert.deepEqual(drawn, sprite[5 + dy].slice(8, 32), `head row ${dy}`);
  });
  for (const slot of ["hat", "glasses", "shirt", "pants", "coat", "shoes", "item", "fx"]) {
    assert.equal(cosmetics.byId(shop.DEFAULT_EQUIPPED[slot]).svg, "", slot);
  }
});

test("every item is drawn on the pixel grid with palette colors", () => {
  for (const entry of cosmetics.CATALOG) {
    if (!entry.svg) continue;
    assert.doesNotMatch(entry.svg, /undefined|NaN|<(circle|ellipse|rect|text)|stroke/, entry.id);
    for (const [, d] of entry.svg.matchAll(/ d="([^"]+)"/g)) {
      assert.match(d, /^(M\d+ -?\d+h\d+v1h-\d+z)+$/, entry.id);
    }
  }
});

test("client catalog and Worker catalog hold the same items", () => {
  const source = fs.readFileSync(path.join(__dirname, "..", "worker", "src", "index.js"), "utf8");
  const block = source.slice(source.indexOf("const CAT_CATALOG_BY_SLOT"), source.indexOf("const CAT_DEFAULT_EQUIPPED"));
  const serverIds = [...block.matchAll(/"([a-z0-9]+(?:-[a-z0-9]+)+)"/g)].map((m) => m[1]).sort();
  assert.deepEqual(serverIds, cosmetics.CATALOG.map((e) => e.id).sort());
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

test("history: existing answers, notes and uploads are credited exactly once", () => {
  const state = shop.defaultState();
  const now = new Date(2026, 11, 22, 12, 0);
  const activity = {
    attempts: {
      q1: { selected: 0, isCorrect: true, ts: new Date(2026, 10, 1).getTime() },
      q2: { selected: 1, isCorrect: false, ts: now.getTime() - 1000 },
    },
    notes: { q1: 40, q2: 5, q3: 20, q4: 90, q5: 90 },
    uploads: ["cp_1", "cp_2"],
  };
  assert.deepEqual(shop.creditHistoryInState(state, activity, now), { points: 43, answers: 2, notes: 4, uploads: 2 });
  assert.equal(state.points, 43);
  assert.equal(state.lifetime, 43);
  const reloaded = shop.normalizeState(JSON.parse(JSON.stringify(state)));
  assert.equal(shop.creditHistoryInState(reloaded, activity, now).points, 0);
  assert.equal(shop.awardInState(reloaded, "answer-correct", "q2", {}, now), 0, "already answered today");
  assert.equal(shop.awardInState(reloaded, "answer-correct", "q1", {}, now), 2, "a new day pays again, as before");
});

test("history: live awards are not credited a second time", () => {
  const state = shop.defaultState();
  const now = new Date(2026, 11, 22, 12, 0);
  shop.awardInState(state, "answer-correct", "q1", {}, now);
  for (const q of ["q1", "q2", "q3", "q4"]) shop.awardInState(state, "note", q, { textLength: 30 }, now);
  shop.awardInState(state, "upload", "cp_1", {}, now);
  assert.equal(state.points, 27);
  const result = shop.creditHistoryInState(state, {
    attempts: { q1: { isCorrect: true, ts: now.getTime() } },
    notes: { q1: 30, q2: 30, q3: 30, q4: 30 },
    uploads: ["cp_1"],
  }, now);
  assert.equal(result.points, 0);
});

test("version 1 state: keeps points and its outfit, does not pay twice", () => {
  const day = shop.todayKey();
  const state = shop.normalizeState({
    points: 17, lifetime: 17, owned: ["shirt-tee", "hat-surgical"],
    equipped: { hat: "hat-surgical", shirt: "shirt-tee", pants: "pants-jeans", coat: "coat-white", shoes: "shoes-sneakers" },
    rewarded: { day, answers: { q1: true, "note:q2": true }, notes: 1, uploads: 1 },
    log: [{ action: "answer-correct", ref: "q0", pts: 2 }, { action: "upload", ref: "stem text", pts: 10 }],
  });
  assert.deepEqual(state.equipped, { ...shop.DEFAULT_EQUIPPED, ...shop.FREE_CLOTHES, hat: "hat-surgical" });
  const result = shop.creditHistoryInState(state, {
    attempts: { q0: { isCorrect: true }, q1: { isCorrect: true }, q9: { isCorrect: true } },
    notes: { q2: 50 },
    uploads: ["cp_known", "cp_old"],
  });
  assert.deepEqual(result, { points: 12, answers: 1, notes: 0, uploads: 1 });
  state.equipped.coat = "coat-none";
  const again = shop.normalizeState(JSON.parse(JSON.stringify(state)));
  assert.equal(again.equipped.coat, "coat-none", "a coat taken off stays off");
});

test("undressed cats: older ones get the first clothes back, newer ones do not", () => {
  const stored = (ts) => ({
    version: 2, points: 2, lifetime: 2, owned: ["coat-blue"], equipped: { coat: "coat-blue" },
    log: [{ ts, action: "answer-correct", ref: "q1", pts: 2 }],
  });
  const old = shop.normalizeState(stored(Date.parse("2026-12-22T12:00:00Z")));
  assert.deepEqual(old.equipped, { ...shop.DEFAULT_EQUIPPED, ...shop.FREE_CLOTHES, coat: "coat-blue" });
  const born = shop.normalizeState(stored(Date.parse("2026-12-22T13:00:00Z")));
  assert.deepEqual(born.equipped, { ...shop.DEFAULT_EQUIPPED, coat: "coat-blue" });
  assert.deepEqual(shop.normalizeState(null).equipped, shop.DEFAULT_EQUIPPED);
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

test("the show/hide choice belongs to one identity", () => {
  const state = shop.defaultState();
  assert.equal(shop.setPublicInState(state, "", true), false);
  shop.setPublicInState(state, "u_a", true);
  assert.equal(shop.isPublicFor(state, "u_a"), true);
  assert.equal(shop.isPublicFor(state, "u_b"), true); // never chose: shown by default
  assert.equal(shop.normalizeState({ publicCat: true }).publicUsers.u_a, undefined);
});

// Runs the real browser code of cat-shop.js against a shared fake localStorage.
function openTab(store, { userId = "u_a", fetchImpl, activity, adjustTotal = 0, server = {} } = {}) {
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
      assert.ok(url.endsWith("/api/cats/state"), url);
      const { state } = JSON.parse(options.body);
      calls.push(state);
      if (fetchImpl) return fetchImpl(state);
      server.state = ledger.merge(server.state || null, state);
      return { ok: true, status: 200, json: async () => ({ state: server.state, adjustTotal }) };
    },
  };
  context.window = context;
  context.addEventListener = () => {};
  context.CatLedger = ledger;
  context.CatCosmetics = cosmetics;
  context.MikbatzCatContext = () => ({ apiBase: "https://api.test", userId, clientSecret: "secret-123456" });
  if (activity) context.MikbatzCatActivity = () => activity;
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
  assert.equal(offline.calls[0].public.on, false);
  assert.equal(JSON.parse(store.get(KEY)).pendingRemovals.u_a, true);

  const online = openTab(store);
  await flush();
  assert.equal(online.calls[0].public.on, false);
  assert.equal(JSON.parse(store.get(KEY)).pendingRemovals.u_a, undefined);
});

test("another identity on the same device follows its own choice", async () => {
  const state = shop.defaultState();
  shop.setPublicInState(state, "u_a", false);
  const store = new Map([[KEY, JSON.stringify(state)]]);
  const other = openTab(store, { userId: "u_b" });
  await flush();
  assert.ok(other.calls.length > 0);
  assert.ok(other.calls.every((sent) => sent.public.on === true));
});

test("loading the shop credits existing activity after the queued live awards", () => {
  const store = new Map([["med_exam_cluster2_cat_queue_v1",
    JSON.stringify([{ action: "answer-correct", refId: "q1", meta: {}, ts: Date.now() }])]]);
  const activity = { attempts: { q1: { isCorrect: true, ts: Date.now() } }, notes: {}, uploads: [] };
  for (let i = 0; i < 30; i += 1) activity.attempts[`old${i}`] = { isCorrect: true, ts: 1 };
  const { cat } = openTab(store, { activity });
  assert.equal(JSON.parse(store.get(KEY)).points, 62);
  assert.equal(shop.levelForLifetime(cat.getState().lifetime).level, 2);
  assert.equal(cat.syncHistory(), 0);
  openTab(store, { activity });
  assert.equal(JSON.parse(store.get(KEY)).points, 62);
});

test("an outfit worn here reaches the server with the clothes it replaced", async () => {
  const state = shop.defaultState();
  shop.setPublicInState(state, "u_a", true);
  state.owned.push("hat-crown");
  state.equipped.hat = "hat-crown";
  const { calls } = openTab(new Map([[KEY, JSON.stringify(state)]]));
  await flush();
  assert.equal(calls[0].public.on, true);
  assert.deepEqual(calls[0].equipped.hat, ["hat-crown", 0]);
  assert.deepEqual(calls[0].join.prepaid, { "hat-crown": true });
});

test("client and Worker agree on when the cats were undressed", () => {
  const read = (file) => fs.readFileSync(path.join(__dirname, "..", file), "utf8");
  const stamp = /UNDRESSED_AT = Date\.parse\("([^"]+)"\)/;
  assert.equal(read("cat-shop.js").match(stamp)[1], read("worker/src/index.js").match(stamp)[1]);
});

test("the shop shares its state and applies an admin correction once", async () => {
  const state = shop.defaultState();
  state.points = 10;
  state.lifetime = 10;
  const store = new Map([[KEY, JSON.stringify(state)]]);
  const server = {};
  openTab(store, { adjustTotal: 100, server });
  await flush();
  await flush();
  openTab(store, { adjustTotal: 100, server });
  await flush();
  await flush();
  assert.equal(JSON.parse(store.get(KEY)).points, 110);
  assert.deepEqual(ledger.totals(server.state, 100), { points: 110, lifetime: 110 });
});

test("shop files load in dependency order", () => {
  const source = fs.readFileSync(path.join(__dirname, "..", "lazy-loader.js"), "utf8");
  assert.match(source, /"cat-ledger\.js", "cat-cosmetics\.js", "cat-room\.js", "cat-area\.js", "cat-shop\.js"/);
});

test("app.js initializes the progress limits before it loads saved progress", () => {
  const source = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
  const loadAt = source.indexOf("let progress = loadProgress();");
  for (const name of ["VALID_STUDY_MODES", "MAX_SESSION_ARRAY_LEN", "MAX_SIM_HISTORY_LEN"]) {
    const at = source.indexOf(`const ${name} =`);
    assert.ok(at > 0 && at < loadAt, name);
  }
});

test("daily expansion: 25 entries, dog & companions integrate cleanly", () => {
  assert.equal(cosmetics.CATALOG.length, 382);
  assert.equal(cosmetics.SLOTS.length, 12);
  assert.equal(cosmetics.DAILY1_ITEMS.length, 25);
  const paid = cosmetics.DAILY1_ITEMS.filter((e) => e.price > 0);
  assert.equal(paid.length, 23);
  for (const slot of cosmetics.SLOTS) {
    const entries = paid.filter((e) => e.slot === slot.id);
    const expected = slot.id === "character" ? 1 : 2;
    assert.equal(entries.length, expected, `${slot.id}: ${entries.length}`);
  }
  assert.equal(shop.DEFAULT_EQUIPPED.character, "character-cat");
  assert.equal(shop.DEFAULT_EQUIPPED.pet, "pet-none");
  assert.equal(cosmetics.byId("character-cat").price, 0);
  assert.equal(cosmetics.byId("pet-none").price, 0);

  // No duplicate IDs or names against the original 117 items.
  const prior = cosmetics.CATALOG.filter(
    (e) => !cosmetics.DAILY1_ITEMS.includes(e) && !cosmetics.DAILY2_ITEMS.includes(e)
  );
  const priorIds = new Set(prior.map((e) => e.id));
  const priorNames = new Set(prior.map((e) => e.name));
  for (const entry of cosmetics.DAILY1_ITEMS) {
    assert.ok(!priorIds.has(entry.id), `dup id: ${entry.id}`);
    assert.ok(!priorNames.has(entry.name), `dup name: ${entry.name}`);
  }

  // Dog wears clothes, fur colors, moods and companions without cat ears or cat eyes.
  const dressedDog = cosmetics.renderCatSvg({
    ...shop.DEFAULT_EQUIPPED, character: "character-dog", hat: "hat-santa",
    glasses: "glasses-round", coat: "coat-white", color: "color-galaxy", pet: "pet-kitten",
  }, { mood: "happy" });
  assert.match(dressedDog, /dog-base-head/);
  assert.match(dressedDog, /cat-face/);
  assert.doesNotMatch(dressedDog, /class="cat-ears"/);
  assert.ok(dressedDog.includes("#4b3a8f"), "fur color repaints the dog");
  assert.ok(!dressedDog.includes("#f49a42"), "orange fur gone under galaxy");
  for (const hatId of ["hat-surgical", "hat-santa", "hat-headlamp", "hat-wizard", "hat-beret"]) {
    const onCat = cosmetics.renderCatSvg({ ...shop.DEFAULT_EQUIPPED, hat: hatId });
    const onDog = cosmetics.renderCatSvg({ ...shop.DEFAULT_EQUIPPED, character: "character-dog", hat: hatId });
    assert.match(onCat, /class="cat-ears"/, `${hatId} keeps ears on cat`);
    assert.doesNotMatch(onDog, /class="cat-ears"/, `${hatId} hides cat ears on dog`);
  }
  const dogMonocle = cosmetics.renderCatSvg({
    ...shop.DEFAULT_EQUIPPED, character: "character-dog", glasses: "glasses-monocle",
  });
  assert.match(dogMonocle, /aria-label="דוקטור כלב"/);
  assert.notEqual(dogMonocle, cosmetics.renderCatSvg({ ...shop.DEFAULT_EQUIPPED, glasses: "glasses-monocle" }));
  assert.match(cosmetics.renderCatSvg({ character: "character-nope" }), /cat-base-head/);
  for (const mood of ["thinking", "talking", "happy", "sleeping", "sad", "confused"]) {
    assert.match(cosmetics.renderCatSvg({ ...shop.DEFAULT_EQUIPPED, character: "character-dog" }, { mood }), /cat-face/);
  }
  // Companions stand beside the character.
  const baseLen = cosmetics.renderCatSvg(shop.DEFAULT_EQUIPPED).length;
  assert.ok(cosmetics.renderCatSvg({ ...shop.DEFAULT_EQUIPPED, pet: "pet-dog" }).length > baseLen);
  assert.ok(cosmetics.renderCatSvg({ ...shop.DEFAULT_EQUIPPED, pet: "pet-kitten" }).length > baseLen);
});

test("daily expansion day 2: 21 entries, panda integrates cleanly with hats/glasses/colors/worker", () => {
  const daily = cosmetics.DAILY2_ITEMS;
  assert.equal(daily.length, 21);
  assert.ok(daily.every((e) => e.price > 0 && !e.tiered && !e.beta));
  for (const slot of cosmetics.SLOTS) {
    const entries = daily.filter((e) => e.slot === slot.id);
    const expected = slot.id === "character" ? 1 : slot.id === "pet" ? 0 : 2;
    assert.equal(entries.length, expected, `${slot.id}: ${entries.length}`);
  }
  assert.equal(daily.filter((e) => e.rarity === "epic").length, 3);
  assert.equal(daily.filter((e) => e.rarity === "legendary").length, 0);

  // No duplicate IDs or names against everything before day 2.
  const prior = cosmetics.CATALOG.filter((e) => !daily.includes(e));
  const priorIds = new Set(prior.map((e) => e.id));
  const priorNames = new Set(prior.map((e) => e.name));
  for (const entry of daily) {
    assert.ok(!priorIds.has(entry.id), `dup id: ${entry.id}`);
    assert.ok(!priorNames.has(entry.name), `dup name: ${entry.name}`);
  }

  // Panda wears clothes, fur colors, moods, and hides cat ears on all cat-ear hats.
  const dressedPanda = cosmetics.renderCatSvg({
    ...shop.DEFAULT_EQUIPPED, character: "character-panda", hat: "hat-mushroom",
    glasses: "glasses-cloud", coat: "coat-denim", color: "color-aurora",
    bg: "bg-bamboo-forest", fx: "fx-butterflies",
  }, { mood: "happy" });
  assert.match(dressedPanda, /panda-base-head/);
  assert.match(dressedPanda, /aria-label="דוקטור פנדה"/);
  assert.match(dressedPanda, /cat-face/);
  assert.ok(dressedPanda.includes("#d9fff4"), "fur color light tone repaints the panda");
  assert.ok(dressedPanda.includes("#161b24"), "black panda markings stay");
  assert.ok(!dressedPanda.includes("#f49a42"), "orange fur gone under aurora");
  for (const hatId of ["hat-surgical", "hat-santa", "hat-headlamp", "hat-wizard", "hat-beret"]) {
    const onPanda = cosmetics.renderCatSvg({ ...shop.DEFAULT_EQUIPPED, character: "character-panda", hat: hatId });
    assert.doesNotMatch(onPanda, /class="cat-ears"/, `${hatId} hides cat ears on panda`);
  }
  for (const glassesId of ["glasses-round", "glasses-monocle", "glasses-cloud"]) {
    const onPanda = cosmetics.renderCatSvg({ ...shop.DEFAULT_EQUIPPED, character: "character-panda", glasses: glassesId });
    const onCat = cosmetics.renderCatSvg({ ...shop.DEFAULT_EQUIPPED, glasses: glassesId });
    const onDog = cosmetics.renderCatSvg({ ...shop.DEFAULT_EQUIPPED, character: "character-dog", glasses: glassesId });
    assert.notEqual(onPanda, onCat, `${glassesId} keeps panda eyes instead of cat`);
    assert.notEqual(onPanda, onDog, `${glassesId} keeps panda eyes instead of dog`);
    assert.ok(onPanda.includes("#161b24"), `${glassesId} retains panda black eye patch`);
  }
  for (const mood of ["thinking", "talking", "happy", "sleeping", "sad", "confused"]) {
    assert.match(cosmetics.renderCatSvg({ ...shop.DEFAULT_EQUIPPED, character: "character-panda" }, { mood }), /cat-face/);
  }
  // Every catalog item and min-level in cat-cosmetics.js mirrors worker/src/index.js.
  const workerSrc = fs.readFileSync(path.join(__dirname, "..", "worker", "src", "index.js"), "utf8");
  const catalogMatch = workerSrc.match(/const CAT_CATALOG_BY_SLOT = (\{[\s\S]*?\n\});/);
  const levelMatch = workerSrc.match(/const CAT_ITEM_MIN_LEVEL = (\{[\s\S]*?\n\});/);
  assert.ok(catalogMatch && levelMatch, "worker catalog constants found");
  const workerCatalog = vm.runInNewContext(`(${catalogMatch[1]})`);
  const workerLevels = vm.runInNewContext(`(${levelMatch[1]})`);
  for (const slot of cosmetics.SLOTS) {
    const clientIds = cosmetics.CATALOG.filter((e) => e.slot === slot.id).map((e) => e.id).sort();
    const serverIds = [...(workerCatalog[slot.id] || [])].sort();
    assert.deepEqual(serverIds, clientIds, `worker slot ${slot.id} mirrors catalog`);
  }
  for (const entry of cosmetics.CATALOG) {
    assert.equal(workerLevels[entry.id] || 1, entry.level, `worker min level matches ${entry.id}`);
  }
});

test("Eosinophilic Granuloma: a 9999-point fur color, black with one bright pink paw", () => {
  const entry = cosmetics.byId("color-granuloma");
  assert.equal(cosmetics.byId("character-granuloma"), null);
  assert.equal(entry.slot, "color");
  assert.equal(entry.name, "אאוזנופיליק גרנולומה");
  assert.equal(entry.price, 9999);
  assert.equal(entry.level, 1);
  assert.equal(Math.max(...cosmetics.CATALOG.map((e) => e.price)), 9999);

  const pink = "#ff5fae";
  const bare = { ...shop.DEFAULT_EQUIPPED, color: entry.id, bg: "" };
  const pinkRuns = (svg) => [...svg.matchAll(new RegExp(`fill="${pink}" d="([^"]+)"`, "g"))].map((m) => m[1]).join("");
  const paw = pinkRuns(cosmetics.renderCatSvg(bare));
  assert.equal(paw, "M25 32h4v1h-4zM25 33h4v1h-4z", "only the left hind paw is pink");
  for (const { id } of cosmetics.CATALOG.filter((e) => e.slot === "character")) {
    assert.equal(pinkRuns(cosmetics.renderCatSvg({ ...bare, character: id })), paw, id);
  }
  // Clothes and companions never pick up the pink.
  for (const other of cosmetics.CATALOG.filter((e) => e.slot !== "color" && e.slot !== "character")) {
    assert.equal(pinkRuns(cosmetics.renderCatSvg({ ...bare, [other.slot]: other.id })), paw, other.id);
  }
  for (const mood of ["thinking", "talking", "happy", "sleeping", "sad", "confused"]) {
    const dressed = cosmetics.renderCatSvg({ ...bare, hat: "hat-santa", glasses: "glasses-round" }, { mood });
    assert.ok(!dressed.includes(cosmetics.PALETTE.o), mood);
    assert.match(dressed, /cat-face/);
  }

  const state = shop.defaultState();
  state.points = 9998;
  assert.deepEqual(shop.buyInState(state, entry), { ok: false, reason: "insufficient" });
  state.points = 9999;
  assert.equal(shop.buyInState(state, entry).ok, true);
  assert.equal(state.points, 0);
  assert.equal(state.equipped.color, entry.id);
});

test("expansion of 2026-12-26: days 3-4, swag, facial hair and birds", () => {
  const groups = [cosmetics.DAILY3_ITEMS, cosmetics.DAILY4_ITEMS, cosmetics.SWAG_ITEMS, cosmetics.FARM_ITEMS];
  assert.deepEqual(groups.map((items) => items.length), [21, 21, 14, 8]);
  const added = groups.flat();
  assert.ok(added.every((e) => e.price > 0 && !e.tiered));
  assert.equal(new Set(cosmetics.CATALOG.map((e) => e.name)).size, cosmetics.CATALOG.length, "names are unique");
  const workerSrc = fs.readFileSync(path.join(__dirname, "..", "worker", "src", "index.js"), "utf8");
  const levelBlock = workerSrc.slice(workerSrc.indexOf("const CAT_ITEM_MIN_LEVEL"), workerSrc.indexOf("const CAT_MAX_LIST_OFFSET"));
  const workerLevels = Object.fromEntries([...levelBlock.matchAll(/"([a-z0-9-]+)":\s*(\d+)/g)].map((m) => [m[1], Number(m[2])]));
  for (const entry of added) assert.equal(workerLevels[entry.id] || 1, entry.level, entry.id);
});

test("new characters: own look, every mood, every fur color, no cat parts", () => {
  const orange = [cosmetics.PALETTE.o, cosmetics.PALETTE.O];
  for (const name of ["amoeba", "frog", "rooster", "goose", "owl", "dragonfly"]) {
    const bare = { ...shop.DEFAULT_EQUIPPED, character: `character-${name}`, bg: "" };
    const plain = cosmetics.renderCatSvg(bare);
    assert.match(plain, new RegExp(`${name}-base-head`));
    // Holding an item must not bring back the orange paw of the cat.
    const holding = cosmetics.renderCatSvg({ ...bare, item: "item-flask" });
    for (const color of orange) assert.ok(!plain.includes(color) && !holding.includes(color), name);
    for (const mood of ["thinking", "talking", "happy", "sleeping", "sad", "confused"]) {
      const svg = cosmetics.renderCatSvg(bare, { mood });
      assert.match(svg, /cat-face/, `${name} ${mood}`);
      for (const color of orange) assert.ok(!svg.includes(color), `${name} ${mood}`);
    }
    for (const entry of cosmetics.CATALOG.filter((e) => e.slot === "color" && e.id !== "color-orange")) {
      assert.notEqual(cosmetics.renderCatSvg({ ...bare, color: entry.id }), plain, `${name} ${entry.id}`);
    }
    for (const hat of cosmetics.CATALOG.filter((e) => e.slot === "hat")) {
      assert.doesNotMatch(cosmetics.renderCatSvg({ ...bare, hat: hat.id }), /class="cat-ears"/, `${name} ${hat.id}`);
    }
  }
});

test("rooster comb hides under hats, and beaks stay in front of facial hair", () => {
  const rooster = { ...shop.DEFAULT_EQUIPPED, character: "character-rooster", bg: "" };
  assert.match(cosmetics.renderCatSvg(rooster), /rooster-comb/);
  assert.match(cosmetics.renderCatSvg({ ...rooster, hat: "hat-halo" }), /rooster-comb/);
  assert.doesNotMatch(cosmetics.renderCatSvg({ ...rooster, hat: "hat-tophat" }), /rooster-comb/);
  const facial = cosmetics.CATALOG.filter((e) => e.whiskers);
  assert.equal(facial.length, 7);
  for (const id of ["character-rooster", "character-goose", "character-owl"]) {
    const { beak } = cosmetics.CHARACTERS[id];
    for (const entry of facial) {
      assert.equal(entry.slot, "glasses");
      const svg = cosmetics.renderCatSvg({ ...rooster, character: id, glasses: entry.id });
      assert.ok(svg.indexOf(beak) > svg.indexOf(entry.svg), `${id} ${entry.id}`);
    }
  }
});

test("expansion of 2026-12-27 (day 5): owl, bat companion & night/library set", () => {
  const daily = cosmetics.DAILY5_ITEMS;
  assert.equal(daily.length, 22);
  assert.ok(daily.every((e) => e.price > 0 && !e.tiered && !e.beta));
  for (const slot of cosmetics.SLOTS) {
    const entries = daily.filter((e) => e.slot === slot.id);
    const expected = slot.id === "character" || slot.id === "pet" ? 1 : 2;
    assert.equal(entries.length, expected, `${slot.id}: ${entries.length}`);
  }
  assert.equal(daily.filter((e) => e.rarity === "epic").length, 3);
  assert.equal(daily.filter((e) => e.rarity === "legendary").length, 0);
  // Owl ear tufts hide under hats (visible with none/halo), and bat renders cleanly beside it.
  const owl = { ...shop.DEFAULT_EQUIPPED, character: "character-owl", bg: "" };
  assert.match(cosmetics.renderCatSvg(owl), /owl-tufts/);
  assert.match(cosmetics.renderCatSvg({ ...owl, hat: "hat-halo" }), /owl-tufts/);
  assert.doesNotMatch(cosmetics.renderCatSvg({ ...owl, hat: "hat-nightcap" }), /owl-tufts/);
  assert.doesNotMatch(cosmetics.renderCatSvg({ ...owl, hat: "hat-feather" }), /owl-tufts/);
  assert.ok(cosmetics.renderCatSvg({ ...owl, pet: "pet-bat" }).length > cosmetics.renderCatSvg(owl).length);
  // Owl keeps its own eyes under translucent glasses (including the new moon glasses).
  for (const glassesId of ["glasses-round", "glasses-monocle", "glasses-cloud", "glasses-moon"]) {
    const onOwl = cosmetics.renderCatSvg({ ...owl, glasses: glassesId });
    const onCat = cosmetics.renderCatSvg({ ...shop.DEFAULT_EQUIPPED, bg: "", glasses: glassesId });
    assert.notEqual(onOwl, onCat, glassesId);
  }
  // Worker mirror covers all day 5 items and min-levels.
  const workerSrc = fs.readFileSync(path.join(__dirname, "..", "worker", "src", "index.js"), "utf8");
  const levelBlock = workerSrc.slice(workerSrc.indexOf("const CAT_ITEM_MIN_LEVEL"), workerSrc.indexOf("const CAT_MAX_LIST_OFFSET"));
  const workerLevels = Object.fromEntries([...levelBlock.matchAll(/"([a-z0-9-]+)":\s*(\d+)/g)].map((m) => [m[1], Number(m[2])]));
  for (const entry of daily) assert.equal(workerLevels[entry.id] || 1, entry.level, entry.id);
});

test("monster tail sits on the left side and never overlaps any companion pet", () => {
  const pixels = (svg) => {
    const out = [];
    for (const [, d] of svg.matchAll(/ d="([^"]+)"/g)) {
      for (const [, x, y, w] of d.matchAll(/M(\d+) (-?\d+)h(\d+)v1h-\d+z/g)) {
        out.push({ x0: Number(x), x1: Number(x) + Number(w) - 1, y: Number(y) });
      }
    }
    return out;
  };
  const tail = pixels(cosmetics.byId("item-monster-tail").svg);
  assert.ok(tail.length > 0);
  const tailMaxX = Math.max(...tail.map((r) => r.x1));
  const tailMinX = Math.min(...tail.map((r) => r.x0));
  assert.equal(tailMinX, 0);
  assert.ok(tailMaxX <= 11, `tail ends at x=${tailMaxX}`);
  for (const pet of cosmetics.CATALOG.filter((e) => e.slot === "pet" && e.svg)) {
    const petMinX = Math.min(...pixels(pet.svg).map((r) => r.x0));
    assert.ok(tailMaxX < petMinX, `${pet.id} starts at x=${petMinX}, overlaps tail ending at x=${tailMaxX}`);
  }
});

test("expansion of 2026-12-28 (day 6): dragonfly, tadpole companion & pond/reeds set", () => {
  const daily = cosmetics.DAILY6_ITEMS;
  assert.equal(daily.length, 22);
  assert.ok(daily.every((e) => e.price > 0 && !e.tiered && !e.beta));
  for (const slot of cosmetics.SLOTS) {
    const entries = daily.filter((e) => e.slot === slot.id);
    const expected = slot.id === "character" || slot.id === "pet" ? 1 : 2;
    assert.equal(entries.length, expected, `${slot.id}: ${entries.length}`);
  }
  assert.equal(daily.filter((e) => e.rarity === "epic").length, 3);
  assert.equal(daily.filter((e) => e.rarity === "legendary").length, 0);
  // Wings are in coat, compound eyes in glasses, antennae in hat, one pet in pet slot.
  assert.equal(cosmetics.byId("coat-dragonfly-wings").slot, "coat");
  assert.equal(cosmetics.byId("glasses-compound").slot, "glasses");
  assert.equal(cosmetics.byId("hat-antennae").slot, "hat");
  assert.equal(cosmetics.byId("pet-tadpole").slot, "pet");
  // Dragonfly antennae hide under solid hats (visible with none/halo).
  const df = { ...shop.DEFAULT_EQUIPPED, character: "character-dragonfly", bg: "" };
  assert.match(cosmetics.renderCatSvg(df), /dragonfly-antennae/);
  assert.match(cosmetics.renderCatSvg({ ...df, hat: "hat-halo" }), /dragonfly-antennae/);
  assert.doesNotMatch(cosmetics.renderCatSvg({ ...df, hat: "hat-wizard" }), /dragonfly-antennae/);
  assert.doesNotMatch(cosmetics.renderCatSvg({ ...df, hat: "hat-antennae" }), /dragonfly-antennae/);
  // Translucent glasses (including new dewdrop glasses) preserve each character's own eyes.
  for (const glassesId of ["glasses-round", "glasses-monocle", "glasses-cloud", "glasses-moon", "glasses-dew"]) {
    const onDf = cosmetics.renderCatSvg({ ...df, glasses: glassesId });
    const onCat = cosmetics.renderCatSvg({ ...shop.DEFAULT_EQUIPPED, bg: "", glasses: glassesId });
    assert.notEqual(onDf, onCat, glassesId);
  }
  // Worker mirror covers all day 6 items and min-levels.
  const workerSrc = fs.readFileSync(path.join(__dirname, "..", "worker", "src", "index.js"), "utf8");
  const levelBlock = workerSrc.slice(workerSrc.indexOf("const CAT_ITEM_MIN_LEVEL"), workerSrc.indexOf("const CAT_MAX_LIST_OFFSET"));
  const workerLevels = Object.fromEntries([...levelBlock.matchAll(/"([a-z0-9-]+)":\s*(\d+)/g)].map((m) => [m[1], Number(m[2])]));
  for (const entry of daily) assert.equal(workerLevels[entry.id] || 1, entry.level, entry.id);
});

test("expansions of 2026-12-29 to 2027-01-01 (days 7-10): turtle, fox, penguin, snail & themed sets", () => {
  const packs = [
    { key: "DAILY7_ITEMS", char: "character-turtle", pet: "pet-crab", coat: "coat-turtle-shell", color: "color-deep-ocean", bg: "bg-tropical-island", fx: "fx-wave-foam", glasses: ["glasses-diving", "glasses-shell"] },
    { key: "DAILY8_ITEMS", char: "character-fox", pet: "pet-squirrel", coat: "coat-fox-tail", color: "color-campfire-glow", bg: "bg-campfire-night", fx: "fx-embers", glasses: ["glasses-wood-frame", "glasses-fox"] },
    { key: "DAILY9_ITEMS", char: "character-penguin", pet: "pet-seal-pup", coat: "coat-penguin-flippers", color: "color-blizzard", bg: "bg-glacier", fx: "fx-ice-crystals", glasses: ["glasses-icicle", "glasses-penguin"] },
    { key: "DAILY10_ITEMS", char: "character-snail", pet: "pet-ladybug", coat: "coat-snail-shell", color: "color-spiral-shell", bg: "bg-mushroom-grove", fx: "fx-pollen", glasses: ["glasses-spiral", "glasses-leaf"] },
  ];
  const workerSrc = fs.readFileSync(path.join(__dirname, "..", "worker", "src", "index.js"), "utf8");
  const levelBlock = workerSrc.slice(workerSrc.indexOf("const CAT_ITEM_MIN_LEVEL"), workerSrc.indexOf("const CAT_MAX_LIST_OFFSET"));
  const workerLevels = Object.fromEntries([...levelBlock.matchAll(/"([a-z0-9-]+)":\s*(\d+)/g)].map((m) => [m[1], Number(m[2])]));
  assert.equal(cosmetics.CATALOG.length, 382);
  assert.equal(new Set(cosmetics.CATALOG.map((e) => e.name)).size, cosmetics.CATALOG.length);
  for (const pack of packs) {
    const daily = cosmetics[pack.key];
    assert.equal(daily.length, 22, pack.key);
    assert.ok(daily.every((e) => e.price > 0 && !e.tiered && !e.beta), pack.key);
    for (const slot of cosmetics.SLOTS) {
      const entries = daily.filter((e) => e.slot === slot.id);
      const expected = slot.id === "character" || slot.id === "pet" ? 1 : 2;
      assert.equal(entries.length, expected, `${pack.key} ${slot.id}: ${entries.length}`);
    }
    assert.equal(daily.filter((e) => e.rarity === "epic").length, 3, pack.key);
    assert.equal(daily.filter((e) => e.rarity === "legendary").length, 0, pack.key);
    assert.equal(cosmetics.byId(pack.coat).slot, "coat");
    assert.equal(cosmetics.byId(pack.pet).slot, "pet");
    // Every mood renders cleanly, including under color-granuloma.
    for (const mood of ["thinking", "talking", "happy", "sleeping", "sad", "confused"]) {
      const svg = cosmetics.renderCatSvg(
        { ...shop.DEFAULT_EQUIPPED, character: pack.char, bg: "" }, { mood });
      assert.match(svg, /cat-face/, `${pack.char} ${mood}`);
    }
    const granSvg = cosmetics.renderCatSvg({
      ...shop.DEFAULT_EQUIPPED, character: pack.char, color: "color-granuloma", bg: "",
    });
    assert.ok(granSvg.includes("#ff5fae"), `${pack.char} granuloma pink paw`);
    // Translucent glasses preserve each character's own eyes.
    for (const gId of ["glasses-round", "glasses-monocle", ...pack.glasses]) {
      const onChar = cosmetics.renderCatSvg({ ...shop.DEFAULT_EQUIPPED, character: pack.char, bg: "", glasses: gId });
      const onCat = cosmetics.renderCatSvg({ ...shop.DEFAULT_EQUIPPED, bg: "", glasses: gId });
      assert.notEqual(onChar, onCat, `${pack.char} ${gId}`);
    }
    // Worker min-levels mirror every item.
    for (const entry of daily) assert.equal(workerLevels[entry.id] || 1, entry.level, entry.id);
  }
  // Penguin beak draws over all whiskers (mustaches/beards).
  const penguinBeak = cosmetics.CHARACTERS["character-penguin"].beak;
  for (const entry of cosmetics.CATALOG.filter((e) => e.whiskers)) {
    const svg = cosmetics.renderCatSvg({ ...shop.DEFAULT_EQUIPPED, character: "character-penguin", glasses: entry.id });
    assert.ok(svg.indexOf(penguinBeak) > svg.indexOf(entry.svg), `penguin beak over ${entry.id}`);
  }
  // Snail eyestalks show without hat / with halo, hide under hats; spiral shell & ladybug stay green/brown.
  const snailOpen = cosmetics.renderCatSvg({ ...shop.DEFAULT_EQUIPPED, character: "character-snail", hat: "hat-none", bg: "" });
  const snailStraw = cosmetics.renderCatSvg({ ...shop.DEFAULT_EQUIPPED, character: "character-snail", hat: "hat-straw-garden", bg: "" });
  assert.match(snailOpen, /snail-stalks/);
  assert.doesNotMatch(snailStraw, /snail-stalks/);
  assert.doesNotMatch(snailStraw, /cat-ears/);
  const dressedSnail = cosmetics.renderCatSvg({
    ...shop.DEFAULT_EQUIPPED, character: "character-snail", hat: "hat-eyestalks",
    glasses: "glasses-spiral", coat: "coat-snail-shell", color: "color-spiral-shell",
    pet: "pet-ladybug", bg: "bg-vegetable-garden", fx: "fx-pollen",
  }, { mood: "happy" });
  assert.match(dressedSnail, /snail-base-head/);
  assert.ok(dressedSnail.includes("#a6e3a1"), "green snail head/body stays snail");
  assert.ok(dressedSnail.includes("#9a5f35"), "brown shell stays snail");
  assert.ok(!dressedSnail.includes("#f49a42"), "cat orange gone under spiral shell");
});

test("expansion of 2027-01-02 (day 11): Persian leopard, peace dove & home-front humor set", () => {
  const daily = cosmetics.DAILY11_ITEMS;
  assert.equal(daily.length, 22);
  assert.ok(daily.every((e) => e.price > 0 && !e.tiered && !e.beta));
  for (const slot of cosmetics.SLOTS) {
    const entries = daily.filter((e) => e.slot === slot.id);
    const expected = slot.id === "character" || slot.id === "pet" ? 1 : 2;
    assert.equal(entries.length, expected, `${slot.id}: ${entries.length}`);
  }
  assert.equal(daily.filter((e) => e.rarity === "epic").length, 4);
  assert.equal(daily.filter((e) => e.rarity === "legendary").length, 0);
  assert.equal(cosmetics.byId("glasses-gas-mask").slot, "glasses");
  assert.equal(cosmetics.byId("coat-protective-vest").slot, "coat");
  assert.equal(cosmetics.byId("pet-peace-dove").slot, "pet");
  // Single Persian carpet only (coat-persian-carpet).
  const carpets = daily.filter((e) => e.id.includes("carpet"));
  assert.deepEqual(carpets.map((e) => e.id), ["coat-persian-carpet"]);
  for (const old of ["pants-camo", "coat-hazmat", "glasses-aviator", "glasses-safety",
    "pants-pajama", "shoes-slippers", "item-teapot", "hat-knight-helmet"]) {
    assert.ok(!daily.some((e) => e.id === old), old);
  }
  // Every mood renders cleanly; color-granuloma turns the leopard body dark with pink paw.
  for (const mood of ["thinking", "talking", "happy", "sleeping", "sad", "confused"]) {
    const svg = cosmetics.renderCatSvg(
      { ...shop.DEFAULT_EQUIPPED, character: "character-persian-leopard", bg: "" }, { mood });
    assert.match(svg, /cat-face/, mood);
  }
  const granSvg = cosmetics.renderCatSvg({
    ...shop.DEFAULT_EQUIPPED, character: "character-persian-leopard", color: "color-granuloma", bg: "",
  });
  assert.ok(granSvg.includes("#ff5fae"), "leopard granuloma pink paw");
  // Translucent glasses preserve the leopard's own eyes; hats strip cat ears on leopard.
  for (const gId of ["glasses-round", "glasses-monocle", "glasses-gas-mask", "glasses-night-vision"]) {
    const onLeopard = cosmetics.renderCatSvg({ ...shop.DEFAULT_EQUIPPED, character: "character-persian-leopard", bg: "", glasses: gId });
    const onCat = cosmetics.renderCatSvg({ ...shop.DEFAULT_EQUIPPED, bg: "", glasses: gId });
    assert.notEqual(onLeopard, onCat, gId);
  }
  for (const hId of ["hat-homefront-helmet", "hat-tambel"]) {
    const onCat = cosmetics.renderCatSvg({ ...shop.DEFAULT_EQUIPPED, hat: hId, bg: "" });
    const onLeopard = cosmetics.renderCatSvg({ ...shop.DEFAULT_EQUIPPED, character: "character-persian-leopard", hat: hId, bg: "" });
    assert.match(onCat, /cat-ears/, hId);
    assert.doesNotMatch(onLeopard, /cat-ears/, hId);
  }
  const dressedLeopard = cosmetics.renderCatSvg({
    ...shop.DEFAULT_EQUIPPED, character: "character-persian-leopard",
    hat: "hat-homefront-helmet", glasses: "glasses-night-vision",
    coat: "coat-protective-vest", color: "color-pistachio-tea",
    pet: "pet-peace-dove", bg: "bg-iron-dome", fx: "fx-interceptions",
  }, { mood: "happy" });
  assert.match(dressedLeopard, /leopard-base-head/);
  assert.match(dressedLeopard, /cat-face/);
  assert.ok(dressedLeopard.includes("#e8b27c"), "tan leopard coat stays leopard");
  assert.ok(dressedLeopard.includes("#161b24"), "dark leopard spots stay leopard");
  assert.ok(!dressedLeopard.includes("#f49a42"), "cat orange gone under pistachio-tea");
  // Unique IDs and names across catalog + Worker min-levels mirror.
  const prior = cosmetics.CATALOG.filter((e) => !daily.includes(e));
  const priorIds = new Set(prior.map((e) => e.id));
  const priorNames = new Set(prior.map((e) => e.name));
  for (const entry of daily) {
    assert.ok(!priorIds.has(entry.id), entry.id);
    assert.ok(!priorNames.has(entry.name), entry.name);
  }
  const workerSrc = fs.readFileSync(path.join(__dirname, "..", "worker", "src", "index.js"), "utf8");
  const levelBlock = workerSrc.slice(workerSrc.indexOf("const CAT_ITEM_MIN_LEVEL"), workerSrc.indexOf("const CAT_MAX_LIST_OFFSET"));
  const workerLevels = Object.fromEntries([...levelBlock.matchAll(/"([a-z0-9-]+)":\s*(\d+)/g)].map((m) => [m[1], Number(m[2])]));
  for (const entry of daily) assert.equal(workerLevels[entry.id] || 1, entry.level, entry.id);
});
