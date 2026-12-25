"use strict";
const assert = require("node:assert/strict");
const { test } = require("node:test");

const fc = require("../flashcards-engine.js");

const NOW = Date.parse("2026-12-25T12:00:00Z");

const Q_DIRECT = {
  id: "q_direct_1",
  subject: "המטולוגיה",
  topic: "אנמיה המוליטית",
  stem: "בן 42 מגיע עם עייפות, צהבת קלה, LDH 950 ו-Haptoglobin נמוך. מה האבחנה הסבירה ביותר?",
  options: [
    { text: "אנמיה מחסר ברזל" },
    { text: "אנמיה המוליטית" },
    { text: "תלסמיה מינור" },
    { text: "אנמיה אפלסטית" },
  ],
  correct: [1],
};

const Q_NEG = {
  id: "q_neg_1",
  subject: "עיכול",
  topic: "IBD",
  stem: "איזה מהבאים אינו מאפיין אופייני של מחלת Crohn?",
  options: [
    { text: "פגיעה טרנסמוראלית" },
    { text: "Skip lesions" },
    { text: "פגיעה רציפה המוגבלת לרירית הרקטום בלבד" },
    { text: "גרנולומות לא-גבינתיות" },
  ],
  correct: [2],
};

const Q_OPEN = {
  id: "q_open_1",
  subject: "כבד",
  topic: "שחמת",
  stem: "מה נכון לגבי SBP?",
  options: [
    { text: "PMN ≥ 250" },
    { text: "SAAG < 1.1" },
    { text: "נדיר בשחמת" },
    { text: "דורש ניתוח דחוף" },
  ],
  correct: [0],
};

test("SM-2 schedules new, learning, review, and again (2-grade & 4-grade)", () => {
  // Good (grade 3 — also used by fast mode 'ידעתי')
  const g1 = fc.scheduleReview(null, 3, NOW);
  assert.equal(g1.state, "review");
  assert.equal(g1.reps, 1);
  assert.equal(g1.intervalDays, 1);
  assert.equal(g1.dueAt, NOW + fc.DAY_MS);

  const g2 = fc.scheduleReview(g1, 3, NOW + fc.DAY_MS);
  assert.equal(g2.reps, 2);
  assert.equal(g2.intervalDays, 6);

  const g3 = fc.scheduleReview(g2, 3, NOW + 7 * fc.DAY_MS);
  assert.equal(g3.reps, 3);
  assert.ok(g3.intervalDays >= 15);

  // Easy (grade 4) increases ease and jumps ahead
  const easy = fc.scheduleReview(null, 4, NOW);
  assert.equal(easy.intervalDays, 4);
  assert.ok(easy.ease > fc.DEFAULT_EASE);

  // Hard (grade 2) on new card sets 12h learning interval
  const hard = fc.scheduleReview(null, 2, NOW);
  assert.equal(hard.state, "learning");
  assert.equal(hard.intervalDays, 0.5);
  assert.ok(hard.ease < fc.DEFAULT_EASE);

  // Again (grade 1 — also used by fast mode 'לא ידעתי') resets reps and increments lapses
  const fail1 = fc.scheduleReview(g2, 1, NOW);
  assert.equal(fail1.state, "relearning");
  assert.equal(fail1.reps, 0);
  assert.equal(fail1.lapses, 1);
  assert.equal(fail1.intervalDays, 0);

  const fail2 = fc.scheduleReview(fail1, 1, NOW + 60000);
  const fail3 = fc.scheduleReview(fail2, 1, NOW + 120000);
  assert.equal(fc.isLeech(fail2), false);
  assert.equal(fc.isLeech(fail3), true);

  const previews = fc.previewIntervals(null, NOW);
  assert.match(previews[1], /דק׳/);
  assert.match(previews[2], /ש׳/);
  assert.equal(previews[3], "יום");
  assert.equal(previews[4], "4 ימים");
});

test("classifyCard detects custom, negative, open_topic, and direct cards", () => {
  assert.equal(fc.classifyCard(Q_DIRECT), "direct");
  assert.equal(fc.classifyCard(Q_NEG), "negative");
  assert.equal(fc.classifyCard(Q_OPEN), "open_topic");
  assert.equal(fc.classifyCard({ isCustomFlashcard: true, front: "x", back: "y" }), "custom");
});

test("buildHintStep delivers progressive hints without leaking full options early", () => {
  const h1 = fc.buildHintStep(Q_DIRECT, 1);
  assert.equal(h1.type, "meta");
  assert.equal(h1.topic, "אנמיה המוליטית");
  assert.ok(h1.opener.length > 0);

  const h2 = fc.buildHintStep(Q_DIRECT, 2);
  assert.equal(h2.type, "fifty_fifty");
  assert.equal(h2.indices.length, 2);
  assert.ok(h2.indices.includes(1));

  const h3 = fc.buildHintStep(Q_DIRECT, 3);
  assert.equal(h3.type, "all_options");
  assert.deepEqual(h3.indices, [0, 1, 2, 3]);
});

test("buildTrueFalsePrompt inverts expectations for negative questions", () => {
  // Check across multiple seeds so both marked and unmarked options are hit
  let sawMarked = false;
  let sawUnmarked = false;
  for (let i = 0; i < 20; i += 1) {
    const prompt = fc.buildTrueFalsePrompt(Q_NEG, String(i));
    assert.ok(prompt);
    assert.equal(prompt.isNegative, true);
    if (prompt.optionIdx === 2) {
      assert.equal(prompt.expectedIsTrue, false, "Exception option in a negative MCQ must evaluate to FALSE");
      sawMarked = true;
    } else {
      assert.equal(prompt.expectedIsTrue, true, "True characteristic in a negative MCQ must evaluate to TRUE");
      sawUnmarked = true;
    }
  }
  assert.ok(sawMarked && sawUnmarked);

  const directPrompt = fc.buildTrueFalsePrompt(Q_DIRECT, "0");
  assert.equal(directPrompt.isNegative, false);
  assert.equal(directPrompt.expectedIsTrue, directPrompt.optionIdx === 1);
});

test("buildStudyQueue supports answered, personal, weak, daily, and interleaving", () => {
  const questions = [
    Q_DIRECT,
    { ...Q_DIRECT, id: "q_direct_2" },
    { ...Q_DIRECT, id: "q_direct_3" },
    Q_NEG,
    Q_OPEN,
  ];
  const customFlashcards = {
    cfc_1: {
      id: "cfc_1",
      front: "איך מאבחנים המוליזה?",
      back: "LDH גבוה, הפטוגלובין נמוך",
      pearl: "שילוש המוליזה",
      subject: "המטולוגיה",
      topic: "המוליזה",
      createdBy: "dr-cat",
      createdAt: 100,
      updatedAt: 200,
    },
  };
  const attempts = {
    q_direct_1: { selected: 1, isCorrect: true, ts: NOW }, // correct & unstarred!
    q_neg_1: { selected: 0, isCorrect: false, ts: NOW },
  };
  const flags = { q_open_1: { star: true } };
  const srsMap = {
    q_direct_2: { state: "review", reps: 2, intervalDays: 6, ease: 2.5, dueAt: NOW - 1000, lapses: 0, lastGrade: 3, updatedAt: NOW - 2000 },
  };

  // Answered deck MUST include q_direct_1 even though it was answered correctly and unstarred
  const answeredQ = fc.buildStudyQueue({ deck: "answered", questions, customFlashcards, srsMap, attempts, flags, now: NOW });
  assert.equal(answeredQ.length, 2);
  assert.ok(answeredQ.some((q) => q.id === "q_direct_1"));
  assert.ok(answeredQ.some((q) => q.id === "q_neg_1"));

  // Personal deck returns custom cards
  const personalQ = fc.buildStudyQueue({ deck: "personal", questions, customFlashcards, srsMap, attempts, flags, now: NOW });
  assert.equal(personalQ.length, 1);
  assert.equal(personalQ[0].isCustomFlashcard, true);
  assert.equal(personalQ[0].id, "cfc_1");

  // Weak deck includes wrong & starred, NOT correctly answered unstarred
  const weakQ = fc.buildStudyQueue({ deck: "weak", questions, customFlashcards, srsMap, attempts, flags, now: NOW });
  assert.deepEqual(new Set(weakQ.map((q) => q.id)), new Set(["q_neg_1", "q_open_1"]));

  // Daily deck puts due card + new custom card + interleaved new cards
  const dailyQ = fc.buildStudyQueue({ deck: "daily", questions, customFlashcards, srsMap, attempts, flags, now: NOW, newLimit: 3 });
  assert.equal(dailyQ[0].id, "q_direct_2");
  assert.ok(dailyQ.some((q) => q.id === "cfc_1"));

  // Interleaving prevents consecutive identical topics when alternatives exist
  const interleaved = fc.interleaveByTopic([
    { id: 1, subject: "א", topic: "t1" },
    { id: 2, subject: "א", topic: "t1" },
    { id: 3, subject: "ב", topic: "t2" },
    { id: 4, subject: "ג", topic: "t3" },
  ]);
  assert.notEqual(interleaved[0].topic, interleaved[1].topic);

  // Requeue places failed card ahead without altering current card
  const req = fc.requeueCard(["a", "b", "c", "d"], 0, "a", 2);
  assert.deepEqual(req, ["a", "b", "a", "c", "d"]);
});

test("parseAiFlashcardFromText parses complete blocks, streaming blocks, and JSON fallback", () => {
  const full = [
    "הנה כרטיסייה ממוקדת על האבחון:",
    ":::flashcard",
    "focus: אבחון אנמיה המוליטית",
    "front: מהם 3 המדדים המעבדתיים המרכזיים לזיהוי המוליזה?",
    "back: עליית LDH ובילירובין בלתי ישיר, וירידת Haptoglobin.",
    "pearl: LDH↑ + Indirect Bilirubin↑ + Haptoglobin↓",
    ":::",
  ].join("\n");
  const r1 = fc.parseAiFlashcardFromText(full);
  assert.equal(r1.isIncomplete, false);
  assert.equal(r1.cleanText, "הנה כרטיסייה ממוקדת על האבחון:");
  assert.equal(r1.card.focus, "אבחון אנמיה המוליטית");
  assert.equal(r1.card.pearl, "LDH↑ + Indirect Bilirubin↑ + Haptoglobin↓");
  assert.equal(r1.card.createdBy, "dr-cat");

  // Streaming / unclosed block
  const partial = "יוצר:\n:::flashcard\nfront: שאלה חלקית\nback: תשובה";
  const r2 = fc.parseAiFlashcardFromText(partial);
  assert.equal(r2.isIncomplete, true);
  assert.equal(r2.card.front, "שאלה חלקית");

  // JSON fallback
  const jsonText = 'בבקשה:\n```json\n{"front":"מתי נותנים אנטיביוטיקה ב-SBP?","back":"מיד כש-PMN >= 250","pearl":"Cefotaxime"}\n```';
  const r3 = fc.parseAiFlashcardFromText(jsonText);
  assert.equal(r3.isIncomplete, false);
  assert.equal(r3.card.back, "מיד כש-PMN >= 250");
  assert.equal(r3.card.pearl, "Cefotaxime");

  // Regular reply returns null card
  const plain = "זו תשובה רגילה ללא כרטיסייה.";
  const r4 = fc.parseAiFlashcardFromText(plain);
  assert.equal(r4.card, null);
  assert.equal(r4.cleanText, plain);

  // Markdown-labeled Hebrew fallback without :::flashcard fences
  const labeled = [
    "- **מיקוד:** הבדל בין UC ל-Crohn",
    "- **חזית:** איזה ממצא פתולוגי מבדיל בין Crohn ל-UC?",
    "- **גב:** גרנולומות לא-גבינתיות ומעורבות טרנסמוראלית מתאימות ל-Crohn.",
    "- **פנינה:** Crohn = transmural + skip + granulomas",
  ].join("\n");
  const r5 = fc.parseAiFlashcardFromText(labeled);
  assert.equal(r5.isIncomplete, false);
  assert.ok(r5.card);
  assert.equal(r5.card.focus, "הבדל בין UC ל-Crohn");
  assert.equal(r5.card.front, "איזה ממצא פתולוגי מבדיל בין Crohn ל-UC?");
  assert.equal(r5.card.back, "גרנולומות לא-גבינתיות ומעורבות טרנסמוראלית מתאימות ל-Crohn.");
  assert.equal(r5.card.pearl, "Crohn = transmural + skip + granulomas");

  // Code-fenced :::flashcard block leaves no empty fences in cleanText
  const fencedBlock = "הסבר\n```\n:::flashcard\nfront: שאלה\nback: תשובה\n:::\n```";
  const r6 = fc.parseAiFlashcardFromText(fencedBlock);
  assert.ok(r6.card);
  assert.equal(r6.cleanText, "הסבר");

  // Regular Q&A prose with שאלה:/תשובה: must NOT falsely parse as a flashcard without :::flashcard
  const regularQa = "שאלה: מה ההבדל?\nתשובה: הסבר רגיל בשיחה.";
  const r7 = fc.parseAiFlashcardFromText(regularQa);
  assert.equal(r7.card, null);
});

test("mergeSrsMaps and mergeCustomFlashcards obey LWW, tombstones, and resetAt", () => {
  const srsA = {
    q1: { state: "review", reps: 1, intervalDays: 1, ease: 2.5, dueAt: 5000, lapses: 0, lastGrade: 3, updatedAt: 100 },
    q2: { state: "learning", reps: 0, intervalDays: 0, ease: 2.3, dueAt: 2000, lapses: 1, lastGrade: 1, updatedAt: 50 },
  };
  const srsB = {
    q1: { state: "review", reps: 2, intervalDays: 6, ease: 2.5, dueAt: 9000, lapses: 0, lastGrade: 3, updatedAt: 200 },
    q3: { state: "review", reps: 1, intervalDays: 4, ease: 2.65, dueAt: 7000, lapses: 0, lastGrade: 4, updatedAt: 300 },
  };
  const mergedSrs = fc.mergeSrsMaps(srsA, srsB, 100);
  assert.equal(mergedSrs.q1.reps, 2);
  assert.equal(mergedSrs.q2, undefined, "older than resetAt=100 must be dropped");
  assert.equal(mergedSrs.q3.intervalDays, 4);

  const card1 = { id: "cfc_1", front: "v1", back: "b1", createdAt: 100, updatedAt: 100 };
  const card1v2 = { id: "cfc_1", front: "v2", back: "b2", createdAt: 100, updatedAt: 200 };
  const card2 = { id: "cfc_2", front: "c2", back: "b2", createdAt: 150, updatedAt: 150 };

  const m1 = fc.mergeCustomFlashcards({ cfc_1: card1, cfc_2: card2 }, { cfc_1: card1v2 }, {}, { cfc_2: 250 }, 0);
  assert.equal(m1.customFlashcards.cfc_1.front, "v2");
  assert.equal(m1.customFlashcards.cfc_2, undefined, "deleted tombstone at 250 beats card at 150");
  assert.equal(m1.customFlashcardsDeleted.cfc_2, 250);

  // Stale peer cannot resurrect cfc_2
  const m2 = fc.mergeCustomFlashcards(m1.customFlashcards, { cfc_2: card2 }, m1.customFlashcardsDeleted, {}, 0);
  assert.equal(m2.customFlashcards.cfc_2, undefined);

  // resetAt wipes older cards & tombstones
  const m3 = fc.mergeCustomFlashcards(m2.customFlashcards, {}, m2.customFlashcardsDeleted, {}, 500);
  assert.deepEqual(m3.customFlashcards, {});
  assert.deepEqual(m3.customFlashcardsDeleted, {});
});

test("isCustomDeckFull refuses new cards exactly where the merge would start dropping old ones", () => {
  const deck = (n) => Object.fromEntries(Array.from({ length: n }, (_, i) => {
    const id = `cfc_${i}`;
    return [id, { id, front: "f", back: "b", createdAt: i + 1, updatedAt: i + 1 }];
  }));
  const kept = (n) => Object.keys(fc.mergeCustomFlashcards(deck(n), {}, {}, {}, 0).customFlashcards).length;
  const max = fc.MAX_CUSTOM_CARDS;

  assert.equal(fc.isCustomDeckFull(undefined), false);
  assert.equal(fc.isCustomDeckFull(deck(max - 1)), false);
  assert.equal(fc.isCustomDeckFull(deck(max)), true);
  assert.equal(kept(max), max, "a full deck loses nothing");
  assert.equal(kept(max + 1), max, "one more would drop a card");
});
