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

test("all 7 celebration WebP animations and posters exist on disk", () => {
  assert.equal(cel.CELEBRATION_ITEMS.length, 7);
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

test("isStreakMilestone triggers on every multiple of 5 starting at 5", () => {
  assert.equal(cel.STREAK_STEP, 5);
  for (const ok of [5, 10, 15, 20, 50]) {
    assert.equal(cel.isStreakMilestone(ok), true, `expected ${ok} to be a milestone`);
  }
  for (const no of [0, 1, 2, 3, 4, 6, 9, 11, -5, 5.5, NaN, Infinity, "abc", null]) {
    assert.equal(cel.isStreakMilestone(no), false, `expected ${no} not to be a milestone`);
  }
});

test("mergePendingEvents merges streak milestones with daily-goal and level-up", () => {
  const onlyStreak = cel.mergePendingEvents([
    { reason: "streak", streak: 4 },
    { reason: "streak", streak: 5 },
  ]);
  assert.deepEqual(onlyStreak, {
    dailyGoal: null,
    levelUp: null,
    streak: { count: 5 },
  });
  assert.equal(cel.formatAnnouncement(onlyStreak), "רצף של 5 תשובות נכונות!");

  const withGoal = cel.mergePendingEvents([
    { reason: "daily-goal", goal: 20, todayAnswered: 20 },
    { reason: "streak", streak: 10 },
  ]);
  assert.equal(cel.formatAnnouncement(withGoal), "יעד יומי הושלם ורצף של 10 תשובות נכונות!");

  const withLevel = cel.mergePendingEvents([
    { reason: "level-up", level: 3 },
    { reason: "streak", streak: 15 },
  ]);
  assert.equal(cel.formatAnnouncement(withLevel), "עלית לרמה 3 ורצף של 15 תשובות נכונות!");

  const allThree = cel.mergePendingEvents([
    { reason: "daily-goal", goal: 20, todayAnswered: 20 },
    { reason: "level-up", level: 5 },
    { reason: "streak", streak: 10 },
    { reason: "streak", streak: 5 },
  ]);
  assert.deepEqual(allThree.streak, { count: 10 });
  assert.equal(
    cel.formatAnnouncement(allThree),
    "יעד יומי הושלם, עלית לרמה 5 ורצף של 10 תשובות נכונות!",
  );
});

test("app.js wires streak celebrations and blocks them in simulation and focus modes", () => {
  const appSource = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
  assert.match(appSource, /function isStreakCelebrationBlocked\(\)/);
  assert.match(appSource, /simState\.active/);
  assert.match(appSource, /currentMode === "exam"/);
  assert.match(appSource, /focusModeEnabled/);
  assert.match(appSource, /focus-study/);
  assert.match(appSource, /exam-focus-mode/);
  assert.match(appSource, /maybeCelebrateStreak\(isCorrect\)/);
  assert.match(appSource, /maybeCelebrateStreak\(knew\)/);
});
