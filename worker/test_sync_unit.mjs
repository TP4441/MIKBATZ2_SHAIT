#!/usr/bin/env node
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { DatabaseSync } from "node:sqlite";
import {
  adjustLeaderboardNotesInCache,
  fetchLeaderboardBaseEntries,
  handleLeaderboard,
  invalidateLeaderboardCache,
  mergeProgressPayloads,
  normalizeSyncCode,
} from "./src/index.js";

const require = createRequire(import.meta.url);
const QrSvg = require("../qr.js");

console.log("Running QR & mergeProgressPayloads unit tests...");

// 1. Sync code normalization
assert.equal(normalizeSyncCode("abcd-efgh-jklm"), "ABCDEFGHJKLM");
assert.equal(normalizeSyncCode("https://example.github.io/site/#sync=abcd-efgh-jklm"), "ABCDEFGHJKLM");
assert.equal(normalizeSyncCode("01OI-EFGH-JKLM"), null, "Ambiguous 0/1/O/I chars must be rejected");
assert.equal(normalizeSyncCode("ABCD-EFGH"), null, "Short codes must be rejected");

// 2. QR Code SVG structural & encoding checks across Versions 1..10
const payloads = [
  "https://a.co/#sync=ABCD-EFGH-JKLM",
  "https://tal-studiz.github.io/mikbatz1/#sync=2345-ABCD-WXYZ",
  "https://example.org/very/long/path/with/query?foo=bar#sync=2345-6789-ABCD-EFGH-extra-padding-to-test-v7-version-info",
];

for (const payload of payloads) {
  const mat = QrSvg.encodeMatrix(payload);
  assert.ok(mat.version >= 1 && mat.version <= 10);
  const n = mat.size;
  assert.equal(n, mat.version * 4 + 17);

  // Dark module at (4*version + 9, 8) == (n - 8, 8)
  assert.equal(mat.modules[n - 8][8], 1, "Dark module must be 1");

  // Top-left finder pattern center (3,3) and border (0,0..6)
  for (let i = 0; i < 7; i++) {
    assert.equal(mat.modules[0][i], 1);
    assert.equal(mat.modules[6][i], 1);
    assert.equal(mat.modules[i][0], 1);
    assert.equal(mat.modules[i][6], 1);
  }
  assert.equal(mat.modules[3][3], 1);
  assert.equal(mat.modules[1][1], 0);

  // Timing patterns alternating
  for (let i = 8; i < n - 8; i++) {
    assert.equal(mat.modules[6][i], i % 2 === 0 ? 1 : 0);
    assert.equal(mat.modules[i][6], i % 2 === 0 ? 1 : 0);
  }

  const svg = QrSvg.renderSvg(payload, { size: 196 });
  assert.ok(svg.startsWith("<svg "));
  assert.ok(svg.includes('fill="#FFFFFF"'));
  assert.ok(svg.includes('fill="#111827"'));
  assert.ok(!svg.includes("http://") || !svg.includes("cdn"), "QR SVG must be offline with no external refs");
}
console.log("✓ Offline QR SVG unit checks OK");

// 3. mergeProgressPayloads edge cases
{
  // Legacy flag without timestamp gets priority 1; explicit un-flag with ts=500 wins
  const base = {
    attempts: { q1: { selected: 1, isCorrect: true, ts: 100 } },
    flags: { q1: { star: true }, q2: { unsure: true } },
    struck: { q1: [0, 2] },
    highlights: { q1: [[4, 10]], q2: [[0, 5], [3, 9]] },
    notes: { q1: "old note" },
    dailyStats: { "2026-11-24": { answered: 2, correct: 1 } },
  };
  const incoming = {
    attempts: { q1: { selected: 2, isCorrect: false, ts: 200 } },
    clearedAttempts: { q1: 250 },
    flags: { q1: { star: false } },
    flagUpdatedAt: { q1: { star: 500 } },
    struck: { q1: [] },
    struckUpdatedAt: { q1: 600 },
    highlights: { q1: [] },
    highlightUpdatedAt: { q1: 650 },
    notes: { q1: "" },
    noteUpdatedAt: { q1: 700 },
    dailyStatsByDevice: {
      dev_b: { "2026-11-24": { answered: 3, correct: 3 } },
    },
    dailyStatsUpdatedAt: 700,
  };
  const m = mergeProgressPayloads(base, incoming);
  assert.equal(m.attempts.q1, undefined, "q1 cleared at 250 > 200");
  assert.equal(m.clearedAttempts.q1, 250);
  assert.equal(m.flags.q1, undefined, "star un-flagged at 500 > legacy 1");
  assert.equal(m.flags.q2.unsure, true, "q2 legacy flag preserved");
  assert.equal(m.struck.q1, undefined, "struck cleared at 600 > legacy 1");
  assert.equal(m.highlights.q1, undefined, "highlights cleared at 650 > legacy 1");
  assert.deepEqual(m.highlights.q2, [[0, 9]], "overlapping highlights normalized and preserved");
  assert.equal(m.notes.q1, undefined, "note deleted at 700 > legacy 1");
  assert.equal(m.dailyStats["2026-11-24"].answered, 5, "legacy + dev_b summed");
  assert.equal(m.dailyStats["2026-11-24"].correct, 4);

  // Full resetAt clears older attempts, flags, notes, and dailyStats, while keeping newer items
  const afterReset = mergeProgressPayloads(m, {
    resetAt: 1000,
    attempts: { q3: { selected: 0, isCorrect: true, ts: 1200 } },
    dailyStatsByDevice: { dev_a: { "2026-11-24": { answered: 1, correct: 1 } } },
    dailyStatsUpdatedAt: 1200,
  });
  assert.equal(afterReset.flags.q2, undefined, "Older legacy flag wiped by resetAt=1000");
  assert.equal(afterReset.attempts.q3.selected, 0, "Newer attempt after reset preserved");
  assert.equal(afterReset.dailyStats["2026-11-24"].answered, 1, "Older dailyStats wiped by resetAt=1000");

  // 4. studySession LWW across devices + resetAt
  const desktopSess = {
    mode: "practice",
    filters: {
      source: "practice",
      exams: ["2025", "2026"],
      subjects: ["קרדיולוגיה"],
      topics: ["הפרעות קצב"],
      difficulties: ["קשה"],
      statuses: ["unsolved"],
      search: "לב",
      recalledOnly: true,
      mergePathology: false,
    },
    filterCollapsed: true,
    shuffleOptions: true,
    shuffledOrder: ["2025_q10", "2025_q37"],
    drillFilters: {
      source: "exams",
      exams: ["2025"],
      subjects: ["קרדיולוגיה"],
      topics: ["אי ספיקת לב"],
      difficulties: ["בינוני"],
      search: "",
      recalledOnly: true,
    },
    drillShuffledOrder: ["2025_q37", "2025_q10"],
    helpFilters: {
      source: "exams",
      exams: ["2026"],
      subjects: ["המטולוגיה"],
      topics: ["אנמיה"],
      difficulties: ["בינוני"],
      statuses: ["unsolved"],
      search: "ברזל",
      recalledOnly: false,
      mergePathology: true,
      helpStatus: "pending",
    },
    helpShuffledOrder: ["2026_q01"],
    topicsFoldPreference: true,
    lastQIdByMode: { practice: "2025_q37", flashcard: "2024_q12" },
    lastIndexByMode: { practice: 1, flashcard: 5 },
    deviceId: "dev_desktop",
  };
  const phoneSess = {
    mode: "flashcard",
    filters: { source: "all", exams: ["2024"], subjects: [], topics: [], difficulties: [], statuses: [], search: "", recalledOnly: false, mergePathology: true },
    filterCollapsed: false,
    shuffleOptions: false,
    shuffledOrder: null,
    topicsFoldPreference: null,
    lastQIdByMode: { flashcard: "2024_q01" },
    lastIndexByMode: { flashcard: 0 },
    deviceId: "dev_phone",
  };
  const mergedSessNewerDesktop = mergeProgressPayloads(
    { studySession: phoneSess, studySessionUpdatedAt: 1500 },
    { studySession: desktopSess, studySessionUpdatedAt: 2000 }
  );
  assert.equal(mergedSessNewerDesktop.studySession.mode, "practice");
  assert.equal(mergedSessNewerDesktop.studySession.deviceId, "dev_desktop");
  assert.equal(mergedSessNewerDesktop.studySession.lastQIdByMode.practice, "2025_q37");
  assert.equal(mergedSessNewerDesktop.studySession.shuffleOptions, true);
  assert.deepEqual(mergedSessNewerDesktop.studySession.shuffledOrder, ["2025_q10", "2025_q37"]);
  assert.deepEqual(mergedSessNewerDesktop.studySession.filters, {
    source: "practice",
    exams: ["2025", "2026"],
    subjects: ["קרדיולוגיה"],
    topics: ["הפרעות קצב"],
    difficulties: ["קשה"],
    statuses: ["unsolved"],
    search: "לב",
    recalledOnly: true,
    mergePathology: false,
  });
  assert.deepEqual(mergedSessNewerDesktop.studySession.drillFilters, {
    source: "exams",
    exams: ["2025"],
    subjects: ["קרדיולוגיה"],
    topics: ["אי ספיקת לב"],
    difficulties: ["בינוני"],
    search: "",
    recalledOnly: true,
  });
  assert.deepEqual(mergedSessNewerDesktop.studySession.drillShuffledOrder, ["2025_q37", "2025_q10"]);
  assert.deepEqual(mergedSessNewerDesktop.studySession.helpFilters, {
    source: "exams",
    exams: ["2026"],
    subjects: ["המטולוגיה"],
    topics: ["אנמיה"],
    difficulties: ["בינוני"],
    statuses: ["unsolved"],
    search: "ברזל",
    recalledOnly: false,
    mergePathology: true,
    helpStatus: "pending",
  });
  assert.deepEqual(mergedSessNewerDesktop.studySession.helpShuffledOrder, ["2026_q01"]);
  assert.equal(mergedSessNewerDesktop.studySession.topicsFoldPreference, true);
  assert.equal(mergedSessNewerDesktop.studySession.filters.mergePathology, false);
  assert.equal(mergedSessNewerDesktop.studySessionUpdatedAt, 2000);

  // Older incoming session must not overwrite newer base session
  const mergedSessStaleIncoming = mergeProgressPayloads(
    mergedSessNewerDesktop,
    { studySession: phoneSess, studySessionUpdatedAt: 1800 }
  );
  assert.equal(mergedSessStaleIncoming.studySession.deviceId, "dev_desktop");
  assert.equal(mergedSessStaleIncoming.studySessionUpdatedAt, 2000);

  // 5. activeSim LWW + Tombstone deletion + resetAt
  const simObj = {
    label: "2026 (100 שאלות)",
    questionIds: ["2026_q01", "2026_q02", "2026_q03"],
    answers: { "2026_q01": 2 },
    flagged: ["2026_q02"],
    struck: { "2026_q01": [0, 3, 99] }, // invalid index 99 should be sanitized out
    currentIndex: 1,
    secondsLeft: 3852,
    hasTimer: true,
    shuffleOpts: false,
    practiceMode: true,
    deviceId: "dev_desktop",
  };
  const simMerged = mergeProgressPayloads(
    { activeSim: { ...simObj, currentIndex: 0, secondsLeft: 4000 }, activeSimUpdatedAt: 1500 },
    { activeSim: simObj, activeSimUpdatedAt: 2000 }
  );
  assert.equal(simMerged.activeSim.currentIndex, 1);
  assert.equal(simMerged.activeSim.secondsLeft, 3852);
  assert.deepEqual(simMerged.activeSim.struck["2026_q01"], [0, 3]);
  assert.equal(simMerged.activeSim.practiceMode, true, "active practice simulation mode survives sync");
  assert.equal(simMerged.activeSimUpdatedAt, 2000);

  // Tombstone from another device deletes activeSim and prevents stale device from resurrecting it
  const simDeleted = mergeProgressPayloads(
    simMerged,
    { activeSim: null, activeSimUpdatedAt: 2500 }
  );
  assert.equal(simDeleted.activeSim, null, "Tombstone at 2500 must clear activeSim");
  assert.equal(simDeleted.activeSimUpdatedAt, 2500);

  const simNoResurrect = mergeProgressPayloads(
    simDeleted,
    { activeSim: simObj, activeSimUpdatedAt: 2200 }
  );
  assert.equal(simNoResurrect.activeSim, null, "Stale activeSim (2200) must not resurrect tombstone (2500)");
  assert.equal(simNoResurrect.activeSimUpdatedAt, 2500);

  // resetAt wipes both studySession and activeSim when older than resetAt
  const wipedAll = mergeProgressPayloads(
    {
      studySession: desktopSess,
      studySessionUpdatedAt: 2000,
      activeSim: simObj,
      activeSimUpdatedAt: 2400,
    },
    { resetAt: 3000 }
  );
  assert.equal(wipedAll.studySession, null, "resetAt=3000 must wipe older studySession");
  assert.equal(wipedAll.studySessionUpdatedAt, 0);
  assert.equal(wipedAll.activeSim, null, "resetAt=3000 must wipe older activeSim");
  assert.equal(wipedAll.activeSimUpdatedAt, 0);

  // 6. simHistory union + deletion tombstones + resetAt
  const simHist1 = {
    id: "sim_1000_a",
    label: "2026 (3 שאלות)",
    simType: "full",
    examName: "2026",
    completedAt: 1000,
    hasTimer: true,
    initialSeconds: 5400,
    elapsedSeconds: 3200,
    shuffleOpts: false,
    practiceMode: true,
    questionIds: ["2026_q01", "2026_q02", "2026_q03"],
    answers: { "2026_q01": 1, "2026_q02": 2 },
    flagged: ["2026_q02"],
    unsure: ["2026_q03"],
    correctCount: 1,
    wrongCount: 1,
    skippedCount: 1,
    totalCount: 3,
    scorePct: 33,
  };
  const simHist2 = {
    id: "sim_2000_b",
    label: "סימולציה מותאמת (2 שאלות)",
    simType: "custom",
    examName: "",
    completedAt: 2000,
    hasTimer: false,
    initialSeconds: 0,
    elapsedSeconds: 180,
    shuffleOpts: true,
    questionIds: ["2025_q01", "2025_q02"],
    answers: { "2025_q01": 0, "2025_q02": 1 },
    flagged: [],
    unsure: [],
    correctCount: 2,
    wrongCount: 0,
    skippedCount: 0,
    totalCount: 2,
    scorePct: 100,
  };
  const histMerged = mergeProgressPayloads(
    { simHistory: [simHist1] },
    { simHistory: [simHist2] }
  );
  assert.equal(histMerged.simHistory.length, 2);
  assert.equal(histMerged.simHistory[0].id, "sim_2000_b", "Newest simulation must come first");
  assert.equal(histMerged.simHistory[1].id, "sim_1000_a");
  assert.equal(histMerged.simHistory[1].practiceMode, true, "history practice mode survives sync");

  // Deleting sim_1000_a at ts=2500 removes it and prevents stale peer from resurrecting it
  const histAfterDel = mergeProgressPayloads(
    histMerged,
    { simHistoryDeleted: { sim_1000_a: 2500 } }
  );
  assert.equal(histAfterDel.simHistory.length, 1);
  assert.equal(histAfterDel.simHistory[0].id, "sim_2000_b");

  const histNoResurrect = mergeProgressPayloads(
    histAfterDel,
    { simHistory: [simHist1] }
  );
  assert.equal(histNoResurrect.simHistory.length, 1, "Deleted simulation must not resurrect from peer");

  const histReset = mergeProgressPayloads(histNoResurrect, { resetAt: 3000 });
  assert.equal(histReset.simHistory.length, 0, "resetAt=3000 must wipe older simHistory");
  assert.deepEqual(histReset.simHistoryDeleted, {}, "resetAt=3000 must wipe older simHistoryDeleted");

  // 7. Flashcard SRS & Custom Flashcards LWW merge + tombstones + resetAt
  const fcBase = {
    flashcardSrs: {
      q1: { state: "review", reps: 1, intervalDays: 1, ease: 2.5, dueAt: 5000, lapses: 0, lastGrade: 3, updatedAt: 100 },
      q2: { state: "learning", reps: 0, intervalDays: 0, ease: 2.3, dueAt: 2000, lapses: 1, lastGrade: 1, updatedAt: 50 },
    },
    customFlashcards: {
      cfc_1: { id: "cfc_1", front: "old front", back: "old back", pearl: "", subject: "המטולוגיה", topic: "", sourceQuestionId: "q1", createdBy: "dr-cat", createdAt: 100, updatedAt: 100 },
      cfc_2: { id: "cfc_2", front: "keep?", back: "del", createdAt: 120, updatedAt: 120 },
    },
  };
  const fcInc = {
    flashcardSrs: {
      q1: { state: "review", reps: 2, intervalDays: 6, ease: 2.5, dueAt: 9000, lapses: 0, lastGrade: 3, updatedAt: 200 },
      q3: { state: "review", reps: 1, intervalDays: 4, ease: 9.9, dueAt: 7000, lapses: 0, lastGrade: 4, updatedAt: 300 },
    },
    customFlashcards: {
      cfc_1: { id: "cfc_1", front: "new front", back: "new back", pearl: "LDH↑", subject: "המטולוגיה", topic: "המוליזה", sourceQuestionId: "q1", createdBy: "dr-cat", createdAt: 100, updatedAt: 250 },
    },
    customFlashcardsDeleted: { cfc_2: 300 },
  };
  const fcMerged = mergeProgressPayloads(fcBase, fcInc);
  assert.equal(fcMerged.flashcardSrs.q1.reps, 2);
  assert.equal(fcMerged.flashcardSrs.q3.ease, 3.5, "ease must be clamped to 3.5");
  assert.equal(fcMerged.customFlashcards.cfc_1.front, "new front");
  assert.equal(fcMerged.customFlashcards.cfc_1.pearl, "LDH↑");
  assert.equal(fcMerged.customFlashcards.cfc_2, undefined, "deleted custom card must stay deleted");
  assert.equal(fcMerged.customFlashcardsDeleted.cfc_2, 300);

  const fcNoResurrect = mergeProgressPayloads(fcMerged, { customFlashcards: { cfc_2: fcBase.customFlashcards.cfc_2 } });
  assert.equal(fcNoResurrect.customFlashcards.cfc_2, undefined, "stale peer must not resurrect deleted custom card");

  const fcReset = mergeProgressPayloads(fcNoResurrect, { resetAt: 1000 });
  assert.deepEqual(fcReset.flashcardSrs, {});
  assert.deepEqual(fcReset.customFlashcards, {});
  assert.deepEqual(fcReset.customFlashcardsDeleted, {});
}
console.log("✓ mergeProgressPayloads unit checks OK");

// 5. Leaderboard includes Dr. Hatul (dr-hatul) based on community_notes
{
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec(`
    CREATE TABLE identities (
      user_id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      emoji TEXT NOT NULL,
      category TEXT NOT NULL,
      last_seen_at INTEGER NOT NULL,
      blocked INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE user_progress (
      user_id TEXT PRIMARY KEY,
      progress_json TEXT NOT NULL,
      solved_count INTEGER NOT NULL DEFAULT -1
    );
    CREATE TABLE community_notes (
      q_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      author TEXT NOT NULL,
      emoji TEXT NOT NULL,
      category TEXT NOT NULL,
      text TEXT NOT NULL,
      images_json TEXT NOT NULL DEFAULT '[]',
      updated_at INTEGER NOT NULL,
      PRIMARY KEY (q_id, user_id)
    );
    CREATE TABLE blocked_users (user_id TEXT PRIMARY KEY);
    CREATE TABLE cat_profiles (
      user_id TEXT PRIMARY KEY,
      cat_id TEXT NOT NULL UNIQUE,
      equipped_json TEXT NOT NULL DEFAULT '{}',
      level INTEGER NOT NULL DEFAULT 1,
      likes_count INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
  `);
  const now = Date.now();
  sqlite
    .prepare("INSERT INTO identities (user_id, name, emoji, category, last_seen_at, blocked) VALUES (?, ?, ?, ?, ?, 0)")
    .run("u1", "תפוח", "🍎", "פירות", now);
  sqlite
    .prepare("INSERT INTO user_progress (user_id, progress_json) VALUES (?, ?)")
    .run("u1", JSON.stringify({ attempts: { q1: { selected: 0 }, q2: { selected: 1 } } }));
  sqlite
    .prepare("INSERT INTO community_notes (q_id, user_id, author, emoji, category, text, images_json, updated_at) VALUES (?, ?, ?, ?, ?, ?, '[]', ?)")
    .run("q1", "u1", "תפוח", "🍎", "פירות", "הערה של סטודנט", now);
  sqlite
    .prepare("INSERT INTO community_notes (q_id, user_id, author, emoji, category, text, images_json, updated_at) VALUES (?, ?, ?, ?, ?, ?, '[]', ?)")
    .run("q1", "dr-hatul", 'ד"ר חתול', "🐱", "AI", "הסבר קליני 1", now);
  sqlite
    .prepare("INSERT INTO community_notes (q_id, user_id, author, emoji, category, text, images_json, updated_at) VALUES (?, ?, ?, ?, ?, ?, '[]', ?)")
    .run("q2", "dr-hatul", 'ד"ר חתול', "🐱", "AI", "הסבר קליני 2", now);

  let prepareCalls = 0;
  const db = {
    prepare(sql) {
      prepareCalls += 1;
      const stmt = sqlite.prepare(sql);
      const runQuery = (args) => ({
        all: async () => ({ results: stmt.all(...args) }),
        first: async () => stmt.get(...args),
      });
      return {
        all: async () => ({ results: stmt.all() }),
        first: async () => stmt.get(),
        bind: (...args) => runQuery(args),
      };
    },
  };

  invalidateLeaderboardCache();
  const baseEntries = await fetchLeaderboardBaseEntries(db);
  assert.equal(prepareCalls, 1, "fetchLeaderboardBaseEntries must use a single unified SQL query");
  const drBase = baseEntries.find((e) => e.userId === "dr-hatul");
  assert.ok(drBase, "dr-hatul must be included in fetchLeaderboardBaseEntries when it has notes");
  assert.equal(drBase.name, 'ד"ר חתול');
  assert.equal(drBase.emoji, "🐱");
  assert.equal(drBase.solvedCount, 0);
  assert.equal(drBase.notesCount, 2);

  // Warm cache via handleLeaderboard (1 query), then verify in-place note updates avoid extra DB scans
  prepareCalls = 0;
  const lbRes = await handleLeaderboard({ DB: db }, "notes");
  assert.equal(prepareCalls, 1, "Initial uncached handleLeaderboard must issue exactly 1 DB query");
  const lbData = await lbRes.json();
  assert.equal(lbData.ok, true);
  assert.equal(lbData.entries[0].userId, "dr-hatul", "dr-hatul with 2 notes must rank above u1 with 1 note");
  assert.equal(lbData.entries[0].isOnline, false, "dr-hatul must not show as online user");

  // In-place +1 note for dr-hatul and -1/-1 deletion back to 0 without any DB queries
  adjustLeaderboardNotesInCache("dr-hatul", 1, { name: 'ד"ר חתול', emoji: "🐱", category: "AI" }, now + 100);
  const lbAfterAdd = await (await handleLeaderboard({ DB: db }, "notes")).json();
  assert.equal(prepareCalls, 1, "In-place cache update must avoid extra DB queries");
  assert.equal(lbAfterAdd.entries.find((e) => e.userId === "dr-hatul")?.notesCount, 3);

  adjustLeaderboardNotesInCache("dr-hatul", -3, null, now + 200);
  const lbAfterRemove = await (await handleLeaderboard({ DB: db }, "notes")).json();
  assert.equal(prepareCalls, 1, "In-place cache decrement to 0 must avoid extra DB queries");
  assert.equal(lbAfterRemove.entries.some((e) => e.userId === "dr-hatul"), false);

  // Re-adding dr-hatul when not present in cache pushes new entry in-place
  adjustLeaderboardNotesInCache("dr-hatul", 1, { name: 'ד"ר חתול', emoji: "🐱", category: "AI" }, now + 300);
  const lbAfterReAdd = await (await handleLeaderboard({ DB: db }, "notes")).json();
  assert.equal(prepareCalls, 1);
  assert.equal(lbAfterReAdd.entries.find((e) => e.userId === "dr-hatul")?.notesCount, 1);

  invalidateLeaderboardCache();
  sqlite.close();
}
console.log("✓ Dr. Hatul leaderboard & in-place note cache unit checks OK");
