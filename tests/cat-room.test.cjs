"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");

const room = require("../cat-room.js");

test("findPath finds shortest unobstructed path and avoids walls/desks", () => {
  const pathSteps = room.findPath({ col: 2, row: 2 }, { col: 10, row: 4 }, room.isWalkable);
  assert.ok(pathSteps.length > 0, "expected valid path");
  const last = pathSteps[pathSteps.length - 1];
  assert.equal(last.col, 10);
  assert.equal(last.row, 4);
  for (const step of pathSteps) {
    assert.equal(room.isWalkable(step.col, step.row), true, `step ${step.col},${step.row} must be walkable`);
  }
});

test("findPath returns empty array for non-walkable or out-of-bounds goals", () => {
  assert.deepEqual(room.findPath({ col: 2, row: 2 }, { col: 0, row: 0 }, room.isWalkable), []);
  assert.deepEqual(room.findPath({ col: 2, row: 2 }, { col: 5, row: 3 }, room.isWalkable), []);
  assert.deepEqual(room.findPath({ col: 2, row: 2 }, { col: 99, row: 99 }, room.isWalkable), []);
});

test("findPath avoids occupied tiles when possible and falls back if blocked", () => {
  const occupied = new Set(["3,2"]);
  const detoured = room.findPath({ col: 2, row: 2 }, { col: 4, row: 2 }, room.isWalkable, occupied);
  assert.ok(detoured.length > 2, "expected detour around occupied tile");
  assert.equal(
    detoured.some((p) => p.col === 3 && p.row === 2),
    false,
    "expected occupied tile to be avoided"
  );

  // When every neighbor of start is occupied, falls back to unobstructed path
  const boxed = new Set(["3,2", "1,2", "2,1", "2,3"]);
  const fallback = room.findPath({ col: 2, row: 2 }, { col: 4, row: 2 }, room.isWalkable, boxed);
  assert.ok(fallback.length > 0, "expected fallback path when completely blocked by occupied tiles");
});

test("cat-agent-fsm caps agents at MAX_ROOM_CATS, stays in bounds, and transitions states", () => {
  const ids = Array.from({ length: 25 }, (_, i) => `cat-${i + 1}`);
  let agents = room.syncAgentsWithCats([], ids);
  assert.equal(agents.length, room.MAX_ROOM_CATS);

  for (const a of agents) {
    assert.equal(room.isWalkable(a.col, a.row), true);
    assert.ok(a.col >= 0 && a.col < room.ROOM_COLS);
    assert.ok(a.row >= 0 && a.row < room.ROOM_ROWS);
  }

  const seenStates = new Set();
  for (let tick = 0; tick < 450; tick += 1) {
    agents = room.stepRoomAgents(agents, 0.1);
    for (const a of agents) {
      seenStates.add(a.state);
      assert.ok(a.col >= 0 && a.col < room.ROOM_COLS);
      assert.ok(a.row >= 0 && a.row < room.ROOM_ROWS);
    }
  }

  assert.equal(seenStates.has("ROAMING"), true);
  assert.ok(
    seenStates.has("STUDYING") || seenStates.has("READING") || seenStates.has("NAPPING"),
    "expected agents to reach activity states over time"
  );
});

test("triggerCatWave switches cat to WAVING, spawns heart pulse, and expires cleanly", () => {
  let agents = room.syncAgentsWithCats([], ["cat-wave"]);
  agents = room.triggerCatWave(agents, "cat-wave", true);

  assert.equal(agents[0].state, "WAVING");
  assert.equal(room.agentStateToMood(agents[0].state), "happy");
  assert.equal(agents[0].hearts.length, 1);

  for (let i = 0; i < 20; i += 1) {
    agents = room.stepRoomAgents(agents, 0.1);
  }
  assert.equal(agents[0].hearts.length, 0);
  assert.notEqual(agents[0].state, "WAVING");
});

test("getRoomPalette returns distinct palettes for all 4 theme x uiStyle combinations", () => {
  const combos = [
    room.getRoomPalette("light", "classic"),
    room.getRoomPalette("dark", "classic"),
    room.getRoomPalette("light", "rpg"),
    room.getRoomPalette("dark", "rpg"),
  ];
  const serialized = new Set(combos.map((p) => JSON.stringify(p)));
  assert.equal(serialized.size, 4);
  for (const p of combos) {
    assert.ok(p.wall && p.floorA && p.rugBase && p.deskTop && p.plantLeaf);
    assert.equal(p.bookColors.length, 4);
  }
});

test("renderRoomTilesSvg outputs crisp-edges SVG with 24x13 viewBox", () => {
  const svg = room.renderRoomTilesSvg(room.getRoomPalette("light", "classic"));
  assert.match(svg, /^<svg\b/);
  assert.match(svg, /viewBox="0 0 768 416"/);
  assert.match(svg, /shape-rendering="crispEdges"/);
  assert.match(svg, /<\/svg>$/);
});

test("agentStateLabelHe returns Hebrew labels for all 5 FSM states", () => {
  const states = ["ROAMING", "STUDYING", "READING", "NAPPING", "WAVING"];
  for (const st of states) {
    const label = room.agentStateLabelHe(st);
    assert.ok(label && /[\u0590-\u05FF]/.test(label), `expected Hebrew label for ${st}`);
  }
});

test("cat-area.js wires room/grid toggle, reduced-motion default, and pulseLike", () => {
  const source = fs.readFileSync(path.join(__dirname, "..", "cat-area.js"), "utf8");
  assert.match(source, /חדר חי/);
  assert.match(source, /רשת/);
  assert.match(source, /prefers-reduced-motion:\s*reduce/);
  assert.match(source, /pulseLike/);
  assert.match(source, /MikbatzCatRoom/);
});

test("cat-room background music asset, mute toggle, and sw range bypass are wired", () => {
  assert.equal(room.ROOM_BGM_SRC, "assets/cat-room/bgm.mp3");
  assert.equal(typeof room.ROOM_MUTE_KEY, "string");
  assert.equal(typeof room.ROOM_BGM_VOLUME, "number");
  assert.ok(room.ROOM_BGM_VOLUME > 0 && room.ROOM_BGM_VOLUME <= 1);

  const bgmPath = path.join(__dirname, "..", "assets", "cat-room", "bgm.mp3");
  assert.equal(fs.existsSync(bgmPath), true, "expected assets/cat-room/bgm.mp3 to exist");
  const stat = fs.statSync(bgmPath);
  assert.ok(stat.size >= 100 * 1024 && stat.size <= 10 * 1024 * 1024, `unexpected bgm.mp3 size: ${stat.size}`);

  const roomSource = fs.readFileSync(path.join(__dirname, "..", "cat-room.js"), "utf8");
  assert.match(roomSource, /cat-room-mute/);
  assert.match(roomSource, /השתק מוזיקת רקע/);
  assert.match(roomSource, /הפעל מוזיקת רקע/);
  assert.match(roomSource, /\.loop\s*=\s*true/);
  assert.match(roomSource, /audioEl\.pause\(\)/);

  const swSource = fs.readFileSync(path.join(__dirname, "..", "sw.js"), "utf8");
  assert.match(swSource, /request\.headers\.has\("range"\)/);
  assert.match(swSource, /response\.status === 200/);
});

test("cat-area.js filters to online users only in room view and shows everyone in grid view", async () => {
  const vm = require("node:vm");
  const source = fs.readFileSync(path.join(__dirname, "..", "cat-area.js"), "utf8");
  assert.match(source, /payload\.online\s*=\s*true/);
  assert.match(source, /params\.set\("online",\s*"1"\)/);
  assert.match(source, /\/api\/online/);
  assert.match(source, /onlineOnly/);
  assert.match(source, /מחוברים/);

  // Minimal DOM stub to execute cat-area.js in VM
  function makeEl(tag = "div") {
    const classes = new Set();
    const attrs = new Map();
    const listeners = new Map();
    const el = {
      tagName: tag.toUpperCase(),
      className: "",
      textContent: "",
      innerHTML: "",
      children: [],
      dataset: {},
      disabled: false,
      style: {},
      classList: {
        add: (...cs) => cs.forEach((c) => classes.add(c)),
        remove: (...cs) => cs.forEach((c) => classes.delete(c)),
        toggle: (c, force) => {
          const on = force === undefined ? !classes.has(c) : Boolean(force);
          if (on) classes.add(c); else classes.delete(c);
          return on;
        },
        contains: (c) => classes.has(c),
      },
      setAttribute: (k, v) => attrs.set(k, String(v)),
      getAttribute: (k) => attrs.get(k),
      addEventListener: (ev, fn) => listeners.set(ev, fn),
      removeEventListener: (ev) => listeners.delete(ev),
      appendChild: (child) => { el.children.push(child); return child; },
      append: (...children) => el.children.push(...children),
      getClientRects: () => [],
      focus: () => {},
      scrollIntoView: () => {},
      querySelector: (sel) => el._map?.get(sel) || null,
      querySelectorAll: (sel) => el._all?.get(sel) || [],
    };
    return el;
  }

  function runScenario({ initialView = "room", simplePost, fetchHandler, refreshOnlineUsers, getOnlineUsers }) {
    let modal = null;
    const msgEl = makeEl("p");
    const subEl = makeEl("p");
    const gridEl = makeEl("div");
    const roomEl = makeEl("div");
    const moreEl = makeEl("button");
    const detailEl = makeEl("div");
    const closeBtn = makeEl("button");
    const searchEl = makeEl("input");
    const createdNodes = new Map([
      [".cat-area-message", msgEl],
      [".cat-area-sub", subEl],
      [".cat-area-grid", gridEl],
      [".cat-area-room", roomEl],
      [".cat-area-more", moreEl],
      [".cat-area-detail", detailEl],
      [".cat-area-close", closeBtn],
      [".cat-area-search", searchEl],
    ]);
    const roomStates = [];
    const intervals = [];
    const ctx = {
      console,
      URLSearchParams,
      setTimeout: (fn) => { fn(); return 1; },
      clearTimeout: () => {},
      setInterval: (fn) => { intervals.push(fn); return intervals.length; },
      clearInterval: () => {},
      localStorage: {
        getItem: () => initialView,
        setItem: () => {},
      },
      matchMedia: () => ({ matches: false }),
      fetch: fetchHandler,
      document: {
        activeElement: null,
        visibilityState: "visible",
        body: { appendChild: (el) => { modal = el; } },
        createElement: (tag) => {
          const el = makeEl(tag);
          el._map = createdNodes;
          el._all = new Map([[".cat-area-view-btn", []], [".cat-area-sort", []]]);
          return el;
        },
        addEventListener: () => {},
        removeEventListener: () => {},
      },
    };
    ctx.window = ctx;
    ctx.MikbatzCatRoom = {
      createRoomController: () => ({
        setCats: (list) => roomStates.push(list.map((c) => c.catId)),
        start: () => {},
        stop: () => {},
        pulseLike: () => {},
      }),
    };
    vm.createContext(ctx);
    vm.runInContext(source, ctx);

    ctx.MikbatzCatArea.open({
      cosmetics: {
        icon: () => "<svg/>",
        renderCatSvg: () => "<svg/>",
      },
      apiContext: () => ({
        apiBase: "https://api.test",
        simplePost,
        userId: "u1",
        clientSecret: "s1",
        emojiFor: () => "🐱",
        refreshOnlineUsers,
        getOnlineUsers,
      }),
      shareSvg: () => {},
    });
    return new Promise((resolve) => {
      setImmediate(() => {
        setImmediate(() => {
          ctx.MikbatzCatArea.close();
          resolve({ roomStates, msgEl, subEl, gridEl, roomEl, moreEl, modal, intervalsCount: intervals.length });
        });
      });
    });
  }

  // Case A: Older Worker without onlineOnly filters strictly against /api/online (plus isMine)
  const fallbackRes = await runScenario({
    simplePost: false,
    fetchHandler: async (url) => {
      if (url.includes("/api/online")) {
        return {
          ok: true,
          json: async () => ({ ok: true, onlineUsers: [{ name: "תפוח" }] }),
        };
      }
      assert.match(url, /online=1/);
      return {
        ok: true,
        json: async () => ({
          ok: true,
          hasMore: false,
          cats: [
            { catId: "cat_on", nickname: "תפוח", emoji: "🍎", level: 2, updatedAt: 2000, isMine: false, equipped: {} },
            { catId: "cat_off", nickname: "בננה", emoji: "🍌", level: 3, updatedAt: 3000, isMine: false, equipped: {} },
            { catId: "cat_me", nickname: "אגס", emoji: "🍐", level: 1, updatedAt: 1000, isMine: true, equipped: {} },
          ],
        }),
      };
    },
  });
  assert.deepEqual(Array.from(fallbackRes.roomStates.at(-1)), ["cat_on", "cat_me"]);
  assert.equal(fallbackRes.intervalsCount, 1);

  // Case B: New Worker with onlineOnly=true trusts server list directly
  const serverRes = await runScenario({
    simplePost: true,
    fetchHandler: async (url, opts) => {
      if (url.includes("/api/online")) {
        return { ok: false, status: 500, json: async () => ({ ok: false }) };
      }
      const parsed = JSON.parse(opts.body);
      assert.equal(parsed.online, true);
      return {
        ok: true,
        json: async () => ({
          ok: true,
          onlineOnly: true,
          hasMore: false,
          cats: [{ catId: "cat_srv", nickname: "לימון", emoji: "🍋", level: 4, isMine: false, equipped: {} }],
        }),
      };
    },
  });
  assert.deepEqual(Array.from(serverRes.roomStates.at(-1)), ["cat_srv"]);

  // Case C: Older Worker + /api/online failure fails closed (never shows offline cats)
  const failClosedRes = await runScenario({
    simplePost: false,
    fetchHandler: async (url) => {
      if (url.includes("/api/online")) {
        return { ok: false, status: 503, json: async () => ({ ok: false }) };
      }
      return {
        ok: true,
        json: async () => ({
          ok: true,
          hasMore: false,
          cats: [{ catId: "cat_off", nickname: "בננה", emoji: "🍌", level: 3, isMine: false, equipped: {} }],
        }),
      };
    },
  });
  assert.equal(failClosedRes.roomStates.length, 0);
  assert.match(failClosedRes.msgEl.textContent, /לא ניתן לבדוק מי מחובר/);

  // Case D: Grid view ("רשת") requests everyone (no online filter, no /api/online, no polling timer, keeps hasMore)
  let gridCalledOnline = false;
  const gridRes = await runScenario({
    initialView: "grid",
    simplePost: true,
    fetchHandler: async (url, opts) => {
      if (url.includes("/api/online")) {
        gridCalledOnline = true;
        return { ok: false, status: 500, json: async () => ({ ok: false }) };
      }
      const parsed = JSON.parse(opts.body);
      assert.equal("online" in parsed, false, "grid view must not filter by online");
      return {
        ok: true,
        json: async () => ({
          ok: true,
          hasMore: true,
          cats: [
            { catId: "cat_on", nickname: "תפוח", emoji: "🍎", level: 2, isMine: false, equipped: {} },
            { catId: "cat_off", nickname: "בננה", emoji: "🍌", level: 3, isMine: false, equipped: {} },
          ],
        }),
      };
    },
  });
  assert.equal(gridCalledOnline, false);
  assert.equal(gridRes.intervalsCount, 0);
  assert.equal(gridRes.gridEl.children.length, 2);
  assert.equal(gridRes.moreEl.classList.contains("hidden"), false);
  assert.match(gridRes.subEl.textContent, /החתולים של כולם/);
});
