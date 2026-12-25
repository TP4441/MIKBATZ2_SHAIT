"use strict";
const assert = require("node:assert/strict");
const { test } = require("node:test");

const prog = require("../cat-progression.js");

test("daily goal defaults and normalizes allowed options", () => {
  assert.deepEqual(prog.DAILY_GOAL_OPTIONS, [10, 20, 40, 60]);
  assert.equal(prog.normalizeGoal(undefined), 20);
  assert.equal(prog.normalizeGoal(15), 20);
  assert.equal(prog.normalizeGoal("40"), 40);
  assert.equal(prog.normalizeGoal(60), 60);
});

test("computeDailyGoal tracks today progress and completed days in the last week", () => {
  const stats = {
    "2026-12-19": { answered: 25 },
    "2026-12-21": { answered: 20 },
    "2026-12-24": { answered: 12 },
    "2026-12-25": { answered: 15 },
    "2026-12-01": { answered: 99 },
  };
  const g20 = prog.computeDailyGoal(stats, "2026-12-25", 20);
  assert.equal(g20.goal, 20);
  assert.equal(g20.todayAnswered, 15);
  assert.equal(g20.remaining, 5);
  assert.equal(g20.pct, 75);
  assert.equal(g20.completed, false);
  assert.equal(g20.weekCompletedDays, 2);
  assert.equal(g20.weekDays.length, 7);

  const g10 = prog.computeDailyGoal(stats, "2026-12-25", 10);
  assert.equal(g10.completed, true);
  assert.equal(g10.remaining, 0);
  assert.equal(g10.pct, 100);
  assert.equal(g10.weekCompletedDays, 4);
});

test("evaluateAchievements unlocks all 12 achievements deterministically", () => {
  assert.equal(prog.ACHIEVEMENTS.length, 12);

  const empty = prog.evaluateAchievements({});
  assert.equal(empty.totalCount, 12);
  assert.equal(empty.unlockedCount, 0);
  assert.deepEqual(empty.unlockedIds, []);

  const dailyStats = {};
  for (let i = 0; i < 14; i += 1) {
    const day = new Date(Date.parse("2026-12-12T00:00:00Z") + i * 86400000).toISOString().slice(0, 10);
    dailyStats[day] = { answered: 5 };
  }
  const drillStreak = {};
  for (let i = 0; i < 50; i += 1) drillStreak[`q${i}`] = 2;

  const full = prog.evaluateAchievements({
    attempts: { q1: { isCorrect: true } },
    drillStreak,
    dailyStats,
    todayKey: "2026-12-25",
    simHistory: [{ totalCount: 30, correctCount: 25 }],
    subjectRows: [{ total: 100, answered: 75, correct: 60 }],
    localNotes: { q1: "הסבר מועיל" },
    catLevel: 10,
  });
  assert.equal(full.unlockedCount, 12);
  assert.deepEqual(full.unlockedIds, prog.ACHIEVEMENTS.map((a) => a.id));
});

test("sim-ace requires 30+ questions and 80%+, subject-master requires 75% coverage and accuracy", () => {
  const res = prog.evaluateAchievements({
    simHistory: [{ totalCount: 20, scorePct: 95 }, { totalCount: 40, scorePct: 79 }],
    subjectRows: [
      { total: 100, answered: 74, correct: 74 },
      { total: 100, answered: 80, correct: 59 },
    ],
    localNotes: { q1: "   " },
  });
  assert.equal(res.byId["sim-first"].unlocked, true);
  assert.equal(res.byId["sim-ace"].unlocked, false);
  assert.equal(res.byId["subject-master"].unlocked, false);
  assert.equal(res.byId["peer-pearl"].unlocked, false);
});

test("diffNewAchievements filters out previously seen IDs", () => {
  assert.deepEqual(prog.diffNewAchievements(["first-step", "streak-3", "sim-first"], ["first-step"]), [
    "streak-3",
    "sim-first",
  ]);
  assert.deepEqual(prog.diffNewAchievements(["first-step"], ["first-step"]), []);
});
