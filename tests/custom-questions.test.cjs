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

test("parseBulkQuestions parses Markdown exam with preamble, section headers, bulleted options, separate answer key, and inline LaTeX", () => {
  const md = [
    "# מבחן תרגול בגסטרואנטרולוגיה — הגישה לשלשול",
    "",
    "**הוראות:** המבחן כולל שאלות רב-ברירה. מפתח התשובות מופיע בסוף הקובץ.",
    "",
    "## חלק א': תרחישים קליניים",
    "",
    "### שאלה 1",
    "",
    "קשיש עם עצירות ממושכת ודליפה מימית. מה המנגנון?",
    "",
    "* **א.** הפרשה פעילה",
    "",
    "* **ב.** חולשת סוגר",
    "",
    "* **ג.** עקיפה סביב גוש צואה קשה",
    "",
    "## חלק ב': הבנה ופתופיזיולוגיה",
    "",
    "### שאלה 2",
    "",
    "מדוע ORS מכילה גלוקוז ומלחים?",
    "",
    "* **א.** מעלה אוסמולריות",
    "* **ב.** נשא משותף לנתרן וגלוקוז",
    "* **ג.** מנטרלת חומציות",
    "",
    "## מפתח תשובות והסברים מפורטים",
    "",
    " 1. **תשובה נכונה: ג'**",
    "    מדובר ב-Overflow diarrhea על רקע עצירות כרונית.",
    "",
    " 2. **תשובה נכונה: ב'**",
    "    מנצל את $\\text{Na}^+$-glucose symporter ומשאבת $\\text{Na}^+/\\text{K}^+$ וכן קולטני $\\text{5-HT}_3$.",
  ].join("\n");

  const res = CustomQuestions.parseBulkQuestions(md, { kind: "practice" });
  assert.equal(res.format, "text");
  assert.equal(res.errors.length, 0);
  assert.equal(res.items.length, 2);

  assert.equal(res.items[0].subject, "עיכול");
  assert.equal(res.items[0].topic, "גישה לשלשול");
  assert.equal(res.items[0].stem, "קשיש עם עצירות ממושכת ודליפה מימית. מה המנגנון?");
  assert.deepEqual(res.items[0].options, [
    "הפרשה פעילה",
    "חולשת סוגר",
    "עקיפה סביב גוש צואה קשה",
  ]);
  assert.deepEqual(res.items[0].correct, [2]);
  assert.equal(res.items[0].explanation, "מדובר ב-Overflow diarrhea על רקע עצירות כרונית.");
  assert.equal(res.items[0].warnings.length, 0);

  assert.equal(res.items[1].stem, "מדוע ORS מכילה גלוקוז ומלחים?");
  assert.deepEqual(res.items[1].correct, [1]);
  assert.equal(
    res.items[1].explanation,
    "מנצל את Na⁺-glucose symporter ומשאבת Na⁺/K⁺ וכן קולטני 5-HT₃."
  );
  assert.equal(res.items[1].warnings.length, 0);

  // Explicit UI defaults should override inferred title metadata
  const withExplicitDefaults = CustomQuestions.parseBulkQuestions(md, {
    kind: "practice",
    subject: "כבד",
    topic: "שחמת כבד",
  });
  assert.equal(withExplicitDefaults.items[0].subject, "כבד");
  assert.equal(withExplicitDefaults.items[0].topic, "שחמת כבד");
});

test("parseBulkQuestions still supports leading asterisk on a single correct option", () => {
  const input = [
    "נושא: המטולוגיה",
    "1. איזה ממצא אופייני?",
    "א. מסיח ראשון",
    "* ב. מסיח נכון",
    "ג. מסיח שלישי",
  ].join("\n");

  const res = CustomQuestions.parseBulkQuestions(input, { kind: "practice" });
  assert.equal(res.items.length, 1);
  assert.deepEqual(res.items[0].correct, [1]);
  assert.equal(res.items[0].warnings.length, 0);
});

test("parseBulkQuestions cleans Markdown/LaTeX, unwraps code fences, supports object options, and infers title metadata in JSON", () => {
  const rawJson = [
    "```json",
    JSON.stringify(
      {
        title: "מבחן תרגול בגסטרואנטרולוגיה — הגישה לשלשול",
        questions: [
          {
            stem: "מהו **מנגנון הפעולה** של אלוסטרון?",
            options: [
              { letter: "א", text: "קשירת חומצות מרה" },
              { letter: "ב", text: "חסימת קולטני $\\text{5-HT}_3$" },
              { letter: "ג", text: "הפעלת משאבת $\\text{Na}^+/\\text{K}^+$" },
            ],
            answer: "ב",
            explanation: "אנטגוניסט לקולטני **$\\text{5-HT}_3$** במעי.",
          },
        ],
      },
      null,
      2
    ),
    "```",
  ].join("\n");

  const res = CustomQuestions.parseBulkQuestions(rawJson, { kind: "practice" });
  assert.equal(res.format, "json");
  assert.equal(res.errors.length, 0);
  assert.equal(res.items.length, 1);
  assert.equal(res.items[0].subject, "עיכול");
  assert.equal(res.items[0].topic, "גישה לשלשול");
  assert.equal(res.items[0].stem, "מהו מנגנון הפעולה של אלוסטרון?");
  assert.deepEqual(res.items[0].options, [
    "קשירת חומצות מרה",
    "חסימת קולטני 5-HT₃",
    "הפעלת משאבת Na⁺/K⁺",
  ]);
  assert.deepEqual(res.items[0].correct, [1]);
  assert.equal(res.items[0].explanation, "אנטגוניסט לקולטני 5-HT₃ במעי.");
  assert.equal(res.items[0].warnings.length, 0);
});
