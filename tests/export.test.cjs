"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const exporter = require("../export.js");

function makeSampleItem() {
  const q = {
    id: "2024_q007",
    exam: "2024",
    examIndex: 1,
    num: 7,
    subject: "המטולוגיה",
    baseSubject: "המטולוגיה",
    topic: "אנמיה מחוסר ברזל",
    stem: "מטופלת בת 34 מגיעה עם עייפות ופריטין נמוך. מה הטיפול המתאים?",
    images: ["images/2024_q007.png"],
    options: [
      { letter: "א", text: "ברזל פומי" },
      { letter: "ב", text: "ויטמין B12" },
      { letter: "ג", text: "חומצה פולית" },
    ],
    correct: [0],
    allAccepted: false,
    appealNote: "אושרה גם תוספת תזונתית לפי ההרצאה",
    explanation: "פריטין נמוך מתאים לחסר ברזל.",
    aiAnswers: true,
  };
  return {
    q,
    effSubj: "המטולוגיה",
    att: { selected: 1, isCorrect: false },
    attemptStatus: "wrong",
    fl: { star: true, unsure: true, problem: true },
    streak: 0,
    qProblems: [{ type: "wrong_answer", author: "דני", emoji: "⚠️", text: "אולי תשובה א היא הנכונה?" }],
    exportedNotes: [
      {
        userId: "u1",
        author: "אני",
        emoji: "📝",
        text: "זכור שפריטין נמוך = ברזל",
        images: [],
        updatedAt: 1700000000000,
        isMine: true,
        replies: [],
      },
      {
        userId: "u2",
        author: "נועה",
        emoji: "💡",
        text: "התשובה היא א",
        images: [],
        updatedAt: 1700000000000,
        isMine: false,
        replies: [],
      },
    ],
  };
}

const CTX = {
  cloudCommunityLoaded: true,
  problemTypes: { wrong_answer: { label: "טעות בתשובה", emoji: "⚠️" } },
};

test("markdown export with answers includes full solution and metadata", () => {
  const md = exporter.buildMarkdownDocument(
    [makeSampleItem()],
    { groupBy: "none", detailLevel: "full", notesScope: "all", includeAnswers: true },
    CTX
  );
  assert.match(md, /include_answers: true/);
  assert.match(md, /❌ טעיתי/);
  assert.match(md, /אנמיה מחוסר ברזל/);
  assert.match(md, /ברזל פומי ✅/);
  assert.match(md, /ויטמין B12 ❌ \*\(הבחירה שלי\)\*/);
  assert.match(md, /\*\*תשובה נכונה:\*\*/);
  assert.match(md, /תשובות מבחן זה נקבעו על ידי AI/);
  assert.match(md, /הערת ערעור:/);
  assert.match(md, /\*\*הסבר:\*\*/);
  assert.match(md, /טעות בתשובה/);
  assert.match(md, /זכור שפריטין נמוך = ברזל/);
});

test("markdown export without answers hides all answer spoilers", () => {
  const md = exporter.buildMarkdownDocument(
    [makeSampleItem()],
    { groupBy: "none", detailLevel: "full", notesScope: "none", includeAnswers: false },
    CTX
  );
  assert.match(md, /include_answers: false/);
  assert.match(md, /ללא תשובות/);
  assert.match(md, /## 2024 · שאלה 7 · המטולוגיה\n/);
  assert.match(md, /מטופלת בת 34/);
  assert.match(md, /- \*\*א\.\*\* ברזל פומי\n/);
  assert.match(md, /- \*\*ב\.\*\* ויטמין B12\n/);
  assert.match(md, /- \*\*ג\.\*\* חומצה פולית\n/);
  assert.doesNotMatch(md, /\(\)/);
  assert.doesNotMatch(md, /✅/);
  assert.doesNotMatch(md, /❌/);
  assert.doesNotMatch(md, /טעיתי/);
  assert.doesNotMatch(md, /הבחירה שלי/);
  assert.doesNotMatch(md, /תשובה נכונה/);
  assert.doesNotMatch(md, /נקבעו על ידי AI/);
  assert.doesNotMatch(md, /הערת ערעור/);
  assert.doesNotMatch(md, /אושרה גם תוספת/);
  assert.doesNotMatch(md, /\*\*הסבר:\*\*/);
  assert.doesNotMatch(md, /פריטין נמוך מתאים לחסר ברזל/);
  assert.doesNotMatch(md, /אנמיה מחוסר ברזל/);
  assert.doesNotMatch(md, /טעות בתשובה/);
  assert.doesNotMatch(md, /אולי תשובה א היא הנכונה/);
  assert.doesNotMatch(md, /מועדף|התלבטתי|בעייתית|ערעור/);
});

test("markdown export without answers respects notesScope independently and hides problem callouts", () => {
  const item = makeSampleItem();
  item.exportedNotes = [item.exportedNotes[0]];
  const md = exporter.buildMarkdownDocument(
    [item],
    { groupBy: "none", detailLevel: "full", notesScope: "mine", includeAnswers: false },
    CTX
  );
  assert.match(md, /זכור שפריטין נמוך = ברזל/);
  assert.doesNotMatch(md, /טעות בתשובה/);
  assert.doesNotMatch(md, /תשובה נכונה/);
  assert.doesNotMatch(md, /✅/);
});

test("separated markdown files propagate includeAnswers: false", () => {
  const files = exporter.buildSeparatedMarkdownFiles(
    [makeSampleItem()],
    { groupBy: "subject", detailLevel: "full", notesScope: "none", includeAnswers: false },
    CTX
  );
  const subjFile = files.find((f) => f.path === "המטולוגיה.md");
  assert.ok(subjFile, "expected subject markdown file");
  assert.match(subjFile.content, /include_answers: false/);
  assert.doesNotMatch(subjFile.content, /✅|תשובה נכונה|הבחירה שלי|טעות בתשובה|אנמיה מחוסר ברזל/);
});

test("csv export without answers omits spoiler columns", () => {
  const csvWith = exporter.buildCsvOutput(
    [makeSampleItem()],
    { detailLevel: "full", notesScope: "none", includeAnswers: true },
    CTX
  );
  assert.match(csvWith, /תשובה נכונה/);
  assert.match(csvWith, /סטטוס מענה/);

  const csvWithout = exporter.buildCsvOutput(
    [makeSampleItem()],
    { detailLevel: "full", notesScope: "none", includeAnswers: false },
    CTX
  );
  const headerLine = csvWithout.replace(/^\uFEFF/, "").split(/\r?\n/)[0];
  assert.equal(headerLine, '"מזהה","שנה / מבחן","מספר שאלה","נושא","נוסח השאלה","מסיחים"');
  assert.doesNotMatch(csvWithout, /טעיתי|פריטין נמוך מתאים|אושרה גם תוספת|אנמיה מחוסר ברזל/);
});

test("json export without answers strips answer and attempt fields", () => {
  const raw = exporter.buildJsonOutput(
    [makeSampleItem()],
    { groupBy: "none", detailLevel: "full", notesScope: "none", includeAnswers: false },
    CTX
  );
  const parsed = JSON.parse(raw);
  assert.equal(parsed.config.includeAnswers, false);
  const q = parsed.groups[0].questions[0];
  assert.equal(q.id, "2024_q007");
  assert.equal(q.options.length, 3);
  assert.deepEqual(q.images, ["images/2024_q007.png"]);
  for (const forbidden of [
    "topic",
    "attemptStatus",
    "mySelectedIndex",
    "mySelectedText",
    "correctIndices",
    "correctText",
    "flags",
    "allAccepted",
    "appealNote",
    "explanation",
    "aiAnswers",
    "notes",
  ]) {
    assert.equal(forbidden in q, false, `unexpected spoiler field in JSON: ${forbidden}`);
  }
});

test("export modal markup exposes with/without answers toggle", () => {
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  assert.match(html, /id="exportAnswersChips"/);
  assert.match(html, /data-export-answers="with"/);
  assert.match(html, /data-export-answers="without"/);
});
