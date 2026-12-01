const test = require("node:test");
const assert = require("node:assert/strict");
const CustomQuestions = require("../custom-questions.js");
const ExamTopics = require("../topics.js");

test("parseBulkQuestions parses Hebrew text with metadata, inline checkmarks, answers, and explanations", () => {
  const input = [
    "נושא: המטולוגיה",
    "תת-נושא: גישה לאנמיה",
    "",
    "1. מטופל בן 62 עם אנמיה מיקרוציטית ופריטין 8. מה הבדיקה הבאה?",
    "א. ניקור מח עצם",
    "ב. גסטרוסקופיה וקולונוסקופיה ✓",
    "ג. אלקטרופורזה של המוגלובין",
    "ד. רמת B12",
    "הסבר: יש לשלול דימום סמוי ממערכת העיכול.",
    "",
    "2. איזה ממצא אופייני ל-CML?",
    "תת-נושא: מחלות מיילופרוליפרטיביות CML, MPN",
    "א. t(15;17)",
    "ב. t(9;22)",
    "ג. JAK2 בלבד",
    "ד. חסר CD55",
    "תשובה: ב",
  ].join("\n");

  const res = CustomQuestions.parseBulkQuestions(input, { kind: "practice" });
  assert.equal(res.format, "text");
  assert.equal(res.errors.length, 0);
  assert.equal(res.items.length, 2);

  assert.equal(res.items[0].subject, "המטולוגיה");
  assert.equal(res.items[0].topic, "גישה לאנמיה");
  assert.deepEqual(res.items[0].correct, [1]);
  assert.equal(res.items[0].options.length, 4);
  assert.equal(res.items[0].options[1], "גסטרוסקופיה וקולונוסקופיה");
  assert.equal(res.items[0].explanation, "יש לשלול דימום סמוי ממערכת העיכול.");
  assert.equal(res.items[0].warnings.length, 0);

  assert.equal(res.items[1].subject, "המטולוגיה");
  assert.equal(res.items[1].topic, "מחלות מיילופרוליפרטיביות CML, MPN");
  assert.deepEqual(res.items[1].correct, [1]);
  assert.equal(res.items[1].warnings.length, 0);
});

test("parseBulkQuestions parses JSON payloads including practice_questions.json format", () => {
  const payload = JSON.stringify({
    exam: { name: "תרגול כבד 2026" },
    questions: [
      {
        subject: "כבד",
        topic: "HBV",
        stem: "מה מעיד על חיסון מוצלח ל-HBV?",
        options: ["HBsAg חיובי", "Anti-HBs חיובי בלבד", "Anti-HBc IgM", "HBeAg חיובי"],
        correct: [1],
        explanation: "חיסון מייצר נוגדני Anti-HBs בלבד.",
      },
    ],
  });

  const res = CustomQuestions.parseBulkQuestions(payload, { kind: "practice" });
  assert.equal(res.format, "json");
  assert.equal(res.items.length, 1);
  assert.equal(res.items[0].examName, "תרגול כבד 2026");
  assert.equal(res.items[0].subject, "כבד");
  assert.equal(res.items[0].topic, "HBV");
  assert.deepEqual(res.items[0].correct, [1]);
  assert.equal(res.items[0].warnings.length, 0);
});

test("parseBulkQuestions flags missing correct answer and missing exam name for exam kind", () => {
  const input = [
    "1. שאלה ללא תשובה מסומנת",
    "א. אפשרות 1",
    "ב. אפשרות 2",
  ].join("\n");

  const res = CustomQuestions.parseBulkQuestions(input, { kind: "exam", subject: "עיכול" });
  assert.equal(res.items.length, 1);
  assert.ok(res.items[0].warnings.some((w) => w.includes("תשובה נכונה")));
  assert.ok(res.items[0].warnings.some((w) => w.includes("שם מבחן")));
});

test("normalizeCustomQuestionForBank produces bank-compatible options and metadata", () => {
  const q = CustomQuestions.normalizeCustomQuestionForBank(
    {
      id: "cp_test_1",
      kind: "practice",
      examName: "תרגול המטולוגיה",
      subject: "המטולוגיה",
      topic: "תת-נושא חדש",
      stem: "שאלת תרגול לדוגמה",
      options: ["מסיח ראשון", "מסיח שני", "מסיח שלישי"],
      correct: [2],
      explanation: "הסבר לדוגמה",
      submittedBy: { userId: "u1", name: "מנגו", emoji: "🥭" },
    },
    17,
    1
  );

  assert.equal(q.id, "cp_test_1");
  assert.equal(q.isCustom, true);
  assert.equal(q.isPractice, true);
  assert.equal(q.options.length, 3);
  assert.deepEqual(q.options[0], { letter: "א", text: "מסיח ראשון" });
  assert.deepEqual(q.options[2], { letter: "ג", text: "מסיח שלישי" });

  const idx = ExamTopics.buildTopicIndex(null, new Map());
  ExamTopics.registerCustomQuestionTopics(idx, [q]);
  assert.equal(idx.topicById.get("cp_test_1"), "תת-נושא חדש");
  assert.ok(ExamTopics.getTopicsForSubjects(idx, ["המטולוגיה"]).includes("תת-נושא חדש"));
});

test("buildShareContributeUrl and parseContributeUrlParams round-trip cleanly", () => {
  const url = CustomQuestions.buildShareContributeUrl("https://example.com/mikbatz2/index.html?foo=bar", {
    kind: "practice",
    subject: "זיהומיות",
    topic: "דלקת ריאות",
    examName: "תרגול זיהומיות",
  });
  const parsed = CustomQuestions.parseContributeUrlParams(new URL(url).search);
  assert.deepEqual(parsed, {
    kind: "practice",
    subject: "זיהומיות",
    topic: "דלקת ריאות",
    examName: "תרגול זיהומיות",
  });
});

test("normalizeDifficulty and bulk parsers support all 4 Tirgulation difficulty levels", () => {
  assert.equal(CustomQuestions.normalizeDifficulty("קל"), "קל");
  assert.equal(CustomQuestions.normalizeDifficulty("easy"), "קל");
  assert.equal(CustomQuestions.normalizeDifficulty("בינוני"), "בינוני");
  assert.equal(CustomQuestions.normalizeDifficulty("medium"), "בינוני");
  assert.equal(CustomQuestions.normalizeDifficulty("קשה"), "קשה");
  assert.equal(CustomQuestions.normalizeDifficulty("hard"), "קשה");
  assert.equal(CustomQuestions.normalizeDifficulty("מאתגר"), "מאתגר");
  assert.equal(CustomQuestions.normalizeDifficulty("challenging"), "מאתגר");
  assert.equal(CustomQuestions.normalizeDifficulty("לא ידוע"), "");

  const textInput = [
    "נושא: המטולוגיה",
    "רמת קושי: בינוני",
    "",
    "1. שאלה ראשונה שיורשת רמת קושי",
    "א. תשובה א ✓",
    "ב. תשובה ב",
    "",
    "2. שאלה שנייה עם קושי מפורש",
    "קושי: מאתגר",
    "א. תשובה א",
    "ב. תשובה ב ✓",
  ].join("\n");

  const textRes = CustomQuestions.parseBulkQuestions(textInput, { kind: "practice" });
  assert.equal(textRes.items.length, 2);
  assert.equal(textRes.items[0].difficulty, "בינוני");
  assert.equal(textRes.items[1].difficulty, "מאתגר");

  const jsonInput = JSON.stringify({
    exam: { name: "תרגוליישן" },
    questions: [
      {
        subject: "כבד",
        stem: "שאלת תרגוליישן לדוגמה",
        options: ["א1", "ב1", "ג1", "ד1"],
        correct: [0],
        difficulty: "hard",
      },
    ],
  });
  const jsonRes = CustomQuestions.parseBulkQuestions(jsonInput, { kind: "practice" });
  assert.equal(jsonRes.items[0].difficulty, "קשה");

  const bankQ = CustomQuestions.normalizeCustomQuestionForBank(
    {
      id: "cp_diff_1",
      kind: "practice",
      examName: "תרגוליישן",
      subject: "כבד",
      difficulty: "challenging",
      stem: "שאלה מאתגרת",
      options: ["א", "ב"],
      correct: [0],
    },
    18,
    1
  );
  assert.equal(bankQ.difficulty, "מאתגר");
});
