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
