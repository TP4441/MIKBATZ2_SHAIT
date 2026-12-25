"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");

const cel = require("../celebration.js");

function makeMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

test("all 6 celebration WebP animations and posters exist on disk", () => {
  assert.equal(cel.CELEBRATION_ITEMS.length, 6);
  const root = path.join(__dirname, "..");
  const ids = new Set();
  for (const item of cel.CELEBRATION_ITEMS) {
    assert.ok(!ids.has(item.id), `duplicate id ${item.id}`);
    ids.add(item.id);
    assert.ok(fs.existsSync(path.join(root, item.src)), `missing ${item.src}`);
    assert.ok(fs.existsSync(path.join(root, item.poster)), `missing ${item.poster}`);
    assert.ok(item.durationMs >= 4000, `duration too short for ${item.id}`);
    assert.ok(item.alt && item.alt.length > 0, `missing alt for ${item.id}`);
  }
  const extraFiles = fs
    .readdirSync(path.join(root, "assets", "celebrations"))
    .filter((f) => f.includes("whisk-1") || f.includes("whisk-2"));
  assert.deepEqual(extraFiles, []);
});

test("pickNextItem selects across items and avoids repeating lastId", () => {
  const items = [{ id: "a" }, { id: "b" }, { id: "c" }];
  assert.equal(cel.pickNextItem(items, "b", () => 0).id, "a");
  assert.equal(cel.pickNextItem(items, "b", () => 0.99).id, "c");
  assert.equal(cel.pickNextItem(items, "a", () => 0).id, "b");
  assert.equal(cel.pickNextItem([{ id: "only" }], "only", () => 0.5).id, "only");
});

test("daily goal celebration flag is tracked per date and goal value", () => {
  const store = makeMemoryStorage();
  assert.equal(cel.hasCelebratedDailyGoal("2026-12-25", 20, store), false);
  assert.equal(cel.markDailyGoalCelebrated("2026-12-25", 20, store), true);
  assert.equal(cel.hasCelebratedDailyGoal("2026-12-25", 20, store), true);
  // Raising the goal lets the user celebrate the new goal on the same day.
  assert.equal(cel.hasCelebratedDailyGoal("2026-12-25", 40, store), false);
  // Next day resets cleanly.
  assert.equal(cel.hasCelebratedDailyGoal("2026-12-26", 20, store), false);
});

test("daily goal celebration storage caps history at 30 tokens", () => {
  const store = makeMemoryStorage();
  for (let i = 1; i <= 40; i += 1) {
    const day = `2026-12-${String(i).padStart(2, "0")}`;
    cel.markDailyGoalCelebrated(day, 20, store);
  }
  const saved = JSON.parse(store.getItem(cel.GOAL_CELEBRATED_KEY));
  assert.equal(saved.length, 30);
  assert.equal(cel.hasCelebratedDailyGoal("2026-12-01", 20, store), false);
  assert.equal(cel.hasCelebratedDailyGoal("2026-12-40", 20, store), true);
});

test("mergePendingEvents coalesces simultaneous daily-goal and level-up events", () => {
  const merged = cel.mergePendingEvents([
    { reason: "level-up", level: 4 },
    { reason: "daily-goal", goal: 20, todayAnswered: 20 },
    { reason: "level-up", level: 5 },
  ]);
  assert.deepEqual(merged, {
    dailyGoal: { goal: 20, todayAnswered: 20 },
    levelUp: { level: 5 },
  });
  assert.equal(cel.formatAnnouncement(merged), "יעד יומי הושלם ועלית לרמה 5!");
  assert.equal(
    cel.formatAnnouncement(cel.mergePendingEvents([{ reason: "daily-goal", goal: 20, todayAnswered: 20 }])),
    "יעד יומי הושלם! 20 מתוך 20 שאלות",
  );
  assert.equal(
    cel.formatAnnouncement(cel.mergePendingEvents([{ reason: "level-up", level: 3 }])),
    "עלית לרמה 3!",
  );
});
