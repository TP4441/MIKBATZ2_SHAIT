const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { test } = require("node:test");
const { runInNewContext } = require("node:vm");

const { buildRecallIndex, getRecallVariants } = require("../recall-groups.js");
const mapping = require("../Cluster-2-Recall-Groups.json");
const source = Buffer.from(readFileSync(join(__dirname, "../questions_data.js"), "utf8").replace(/\r\n/g, "\n"));
const context = { window: {} };
runInNewContext(source.toString("utf8"), context);
const bank = new Map(context.window.EXAM_DATA.questions.map((question) => [question.id, question]));
const firstQuestionId = "2026_q067";
const others = ["2025_q008", "2023_q009", "2016_מועד_ב_q035"];

test("the mapping matches the bank and every group spans at least two exams", () => {
  const blobSha = createHash("sha1").update(`blob ${source.length}\0`).update(source).digest("hex");
  assert.equal(mapping.questionBankBlobSha, blobSha);
  const examsByGroup = new Map();
  for (const [id, groupId] of Object.entries(mapping.recallGroupIdByQuestionId)) {
    assert.ok(bank.has(id), id);
    if (!examsByGroup.has(groupId)) examsByGroup.set(groupId, new Set());
    examsByGroup.get(groupId).add(bank.get(id).exam);
  }
  for (const [groupId, exams] of examsByGroup) assert.ok(exams.size >= 2, groupId);
});

test("recall variants use the actual question objects and exam order", () => {
  const index = buildRecallIndex(mapping, bank);
  const variants = getRecallVariants(firstQuestionId, index, bank);
  assert.deepEqual(variants.map((question) => question.id), others);
  assert.strictEqual(variants[0], bank.get(others[0]));
  assert.deepEqual(getRecallVariants("2026_q001", index, bank), []);
});

test("hidden variants and same-exam siblings do not count", () => {
  const sameExam = { ...bank.get(firstQuestionId), id: "same-exam", num: 999 };
  const questions = new Map(bank).set(sameExam.id, sameExam);
  const index = buildRecallIndex({
    cluster: 2,
    recallGroupIdByQuestionId: {
      ...mapping.recallGroupIdByQuestionId,
      [sameExam.id]: mapping.recallGroupIdByQuestionId[firstQuestionId],
      missing: mapping.recallGroupIdByQuestionId[firstQuestionId],
    },
  }, questions);
  questions.delete(others[0]);
  assert.deepEqual(getRecallVariants(firstQuestionId, index, questions).map((question) => question.id), others.slice(1));
  questions.delete(others[1]);
  questions.delete(others[2]);
  assert.deepEqual(getRecallVariants(firstQuestionId, index, questions), []);
  questions.set(others[0], bank.get(others[0]));
  questions.delete(firstQuestionId);
  assert.deepEqual(getRecallVariants(firstQuestionId, index, questions), []);
});

test("missing, malformed, or unrelated maps yield no badges", () => {
  for (const invalid of [null, { cluster: 1 }, { cluster: 2 }, { cluster: 2, recallGroupIdByQuestionId: [] }]) {
    const index = buildRecallIndex(invalid, bank);
    assert.equal(index.size, 0);
    assert.deepEqual(getRecallVariants(firstQuestionId, index, bank), []);
  }
});
