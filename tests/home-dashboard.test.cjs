const assert = require("node:assert/strict");
const { test } = require("node:test");

const home = require("../home-dashboard.js");

const renderHtml = (m) => Object.values(home.renderSections(m)).join("\n");
const day = (answered) => ({ answered, correct: 0 });

function model(overrides = {}) {
  return {
    activeSim: null,
    hasHistory: false,
    next: null,
    totalQuestions: 1096,
    unsolved: 1096,
    lastSimScore: null,
    drillCount: 0,
    subjects: [{ key: "כבד", total: 10, answered: 0, correct: 0 }],
    week: home.lastSevenDays({}, "2026-12-22"),
    streak: 0,
    community: { status: "offline", top: [], me: null, onlineCount: null, notes: [] },
    cat: { level: 1, points: 0, into: 0, span: 50, svg: "" },
    ...overrides,
  };
}

test("seven days include empty days and end today", () => {
  const week = home.lastSevenDays({ "2026-12-20": day(5), "2026-12-22": day(2), "2026-12-01": day(9) }, "2026-12-22");
  assert.deepEqual(week.map((d) => d.key), [
    "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20", "2026-12-21", "2026-12-22",
  ]);
  assert.deepEqual(week.map((d) => d.count), [0, 0, 0, 0, 5, 0, 2]);
  assert.equal(week[6].label, "היום");
  assert.equal(week[5].label, "ב׳"); // 2026-12-21 is a Monday
});

test("streak counts back from today, or from yesterday before the first answer", () => {
  const stats = { "2026-12-19": day(1), "2026-12-20": day(3), "2026-12-21": day(2) };
  assert.equal(home.computeStreak(stats, "2026-12-22"), 3);
  assert.equal(home.computeStreak({ ...stats, "2026-12-22": day(1) }, "2026-12-22"), 4);
  assert.equal(home.computeStreak(stats, "2026-12-23"), 0);
  assert.equal(home.computeStreak({}, "2026-12-22"), 0);
});

test("readiness counts attempts per subject and marks the weakest with 3+ answers", () => {
  const questions = ["a1", "a2", "a3", "a4", "b1", "b2", "b3", "c1"].map((id) => ({ id, s: id[0] }));
  const attempts = {
    a1: { isCorrect: true }, a2: { isCorrect: true }, a3: { isCorrect: false },
    b1: { isCorrect: true }, b2: { isCorrect: false }, b3: { isCorrect: false },
    c1: { isCorrect: false },
  };
  const rows = home.subjectReadiness(questions, attempts, (q) => q.s, ["a", "b", "c"]);
  assert.deepEqual(rows[0], { key: "a", total: 4, answered: 3, correct: 2 });
  assert.equal(home.weakestSubject(rows), "b"); // "c" has a single answer
  assert.equal(home.weakestSubject([{ key: "a", total: 3, answered: 3, correct: 3 }]), null);
});

test("new user sees the welcome card and explicit empty states", () => {
  const html = renderHtml(model());
  assert.equal(home.heroKind({ activeSim: null, hasHistory: false }), "new");
  assert.match(html, /התחל לתרגל/);
  assert.match(html, /עדיין לא נעשתה/);
  assert.match(html, /אין נתון/);
  assert.match(html, /הדירוג לא זמין כרגע/);
  assert.doesNotMatch(html, /NaN|undefined|null/);
});

test("an open simulation takes priority over continue", () => {
  assert.equal(home.heroKind({ activeSim: {}, hasHistory: true }), "sim");
  assert.equal(home.heroKind({ activeSim: null, hasHistory: true }), "continue");
  const html = renderHtml(model({
    hasHistory: true,
    activeSim: { label: "מבחן 2025", answered: 41, total: 100, timeText: "ללא טיימר" },
  }));
  assert.match(html, /data-home-action="resume-sim"/);
  assert.doesNotMatch(html, /data-home-action="continue"/);
});

test("names and question labels are HTML-escaped", () => {
  const evil = '<img src=x onerror="alert(1)">';
  const html = renderHtml(model({
    community: {
      status: "ready",
      top: [{ rank: 1, emoji: "🍎", name: evil, score: 3, isMe: false }],
      me: null,
      onlineCount: 2,
      notes: [{ qId: '"><script>', author: evil, emoji: "🍎", where: evil }],
    },
  }));
  assert.doesNotMatch(html, /<img src=x|<script>/);
  assert.match(html, /&lt;img src=x/);
});

test("recent notes are newest first and never carry the note text", () => {
  const notes = home.recentNotes({
    q1: { u1: { author: "א", text: "התשובה היא ד", updatedAt: 10 } },
    q2: { u2: { author: "ב", text: "  ", images: [], updatedAt: 99 } },
    q3: { u3: { author: "ג", text: "", images: ["x.png"], updatedAt: 20 } },
  }, 3);
  assert.deepEqual(notes.map((n) => n.qId), ["q3", "q1"]);
  assert.ok(notes.every((n) => !("text" in n)));
});

test("block order drops unknown ids and appends missing blocks", () => {
  assert.deepEqual(home.normalizeOrder(null), ["hero", "entries", "subjects", "community", "week"]);
  // "cat" was merged into the hero; orders saved before that still load.
  assert.deepEqual(home.normalizeOrder(["cat", "week", "nope", "week", "hero"]), ["week", "hero", "entries", "subjects", "community"]);
});

test("moving a block clamps to the ends", () => {
  assert.deepEqual(home.moveBlock(["a", "b", "c"], "c", 0), ["c", "a", "b"]);
  assert.deepEqual(home.moveBlock(["a", "b", "c"], "a", 9), ["b", "c", "a"]);
  assert.deepEqual(home.moveBlock(["a", "b", "c"], "a", -1), ["a", "b", "c"]);
});

test("a half block with no partner spans the row, so the grid has no holes", () => {
  assert.deepEqual(home.wideBlocks(home.normalizeOrder(null)), ["hero", "entries", "week"]);
  assert.deepEqual(home.wideBlocks(["subjects", "hero", "week", "community", "entries"]), ["subjects", "hero", "entries"]);
  assert.deepEqual(home.wideBlocks(["hero", "entries", "week"]), ["hero", "entries", "week"]);
});

test("daily goal, quest doors, overall readiness, and achievements render cleanly", () => {
  const html = renderHtml(model({
    hasHistory: true,
    next: { modeLabel: "תרגול", exam: "2025", num: 49, count: 1096, scope: "כל השאלות" },
    subjects: [
      { key: "כבד", total: 10, answered: 8, correct: 6 },
      { key: "עיכול", total: 10, answered: 4, correct: 2 },
    ],
    week: [
      { key: "2026-12-21", count: 25, label: "ב׳" },
      { key: "2026-12-22", count: 16, label: "היום" },
    ],
    streak: 2,
    dailyGoal: { goal: 20, todayAnswered: 16, remaining: 4, pct: 80, completed: false, weekCompletedDays: 1 },
    flashcards: { dueCount: 7, personalCount: 3 },
    achievements: { unlockedCount: 3, totalCount: 12 },
    cat: { level: 73, points: 88849, into: 1409, span: 1500, svg: "" },
  }));
  assert.match(html, /המרפאה של ד״ר חתול/);
  assert.match(html, /<span>16 \/ 20<\/span>/);
  assert.match(html, /<span>1409 \/ 1500<\/span>/);
  assert.match(html, /הדרך לרמה 74<\/span>\s*<span class="hero-meter-note">עוד 91 נקודות</);
  assert.match(html, /id="catPointsBalance">88,849</);
  for (const id of ["btnCatShop", "catPointsBalance"]) assert.equal(html.split(`id="${id}"`).length, 2);
  assert.match(html, /data-home-action="cat-area"/);
  assert.match(html, /עוד 4 להשלמה/);
  assert.match(html, /data-home-action="daily-goal" data-goal="40"/);
  assert.match(html, /data-home-action="flashcard"/);
  assert.match(html, /7 כרטיסיות ממתינות לחזרה היום/);
  assert.match(html, /60% כללי/);
  assert.match(html, /1\/7 ימי יעד/);
  assert.match(html, /data-home-action="achievements"/);
  assert.match(html, /3\/12/);
  assert.match(html, /data-home-action="flashcard-personal"/);
});
