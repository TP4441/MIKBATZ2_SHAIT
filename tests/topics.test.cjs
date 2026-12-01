const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { test } = require("node:test");
const { runInNewContext } = require("node:vm");

const { buildTopicIndex, getTopicsForSubjects, hydrateQuestionTopics } = require("../topics.js");
const topicsData = require("../Cluster-2-Topics.json");

const source = readFileSync(join(__dirname, "../questions_data.js"), "utf8");
const context = { window: {} };
runInNewContext(source, context);
const questions = context.window.EXAM_DATA.questions;
const bank = new Map(questions.map((q) => [q.id, q]));

test("every mapped questionId exists in questions_data.js and belongs to its subject taxonomy", () => {
  assert.equal(topicsData.cluster, 2);
  const entries = Object.entries(topicsData.topicByQuestionId);
  assert.ok(entries.length >= 94, `expected at least 94 classified questions, got ${entries.length}`);

  for (const [id, topic] of entries) {
    assert.ok(bank.has(id), `unknown questionId: ${id}`);
    assert.equal(typeof topic, "string");
    assert.ok(topic.trim().length > 0, `empty topic for ${id}`);
    assert.ok(!/\\[+\-=.#*]/.test(topic), `unescaped markdown artifact in topic: ${topic}`);

    const q = bank.get(id);
    const subject = q.subject || q.baseSubject;
    const subjTaxonomy = topicsData.taxonomy[subject];
    assert.ok(Array.isArray(subjTaxonomy), `missing taxonomy for subject: ${subject}`);
    assert.ok(subjTaxonomy.includes(topic), `topic "${topic}" (${id}) not in taxonomy["${subject}"]`);
  }
});

test("buildTopicIndex, getTopicsForSubjects, and hydrateQuestionTopics work correctly", () => {
  const index = buildTopicIndex(topicsData, bank);
  assert.equal(index.topicById.size, Object.keys(topicsData.topicByQuestionId).length);
  assert.equal(index.coverage.totalCount, bank.size);
  assert.ok(index.coverage.exams.includes("2026"));

  const hemeTopics = getTopicsForSubjects(index, new Set(["המטולוגיה"]));
  assert.equal(hemeTopics.length, topicsData.taxonomy["המטולוגיה"].length);
  assert.ok(hemeTopics.includes("גישה לאנמיה"));
  assert.ok(!hemeTopics.includes("צליאק"));

  const allTopics = getTopicsForSubjects(index, new Set());
  assert.equal(allTopics.length, index.allTopics.length);
  assert.ok(allTopics.includes("צליאק"));

  const clones = questions.slice(0, 5).map((q) => ({ ...q }));
  const hydrated = hydrateQuestionTopics(clones, index);
  assert.equal(hydrated, 5);
  assert.equal(clones[0].topic, topicsData.topicByQuestionId[clones[0].id]);
});

test("missing, malformed, or unrelated payloads degrade gracefully", () => {
  for (const invalid of [null, undefined, { cluster: 1 }, { cluster: 2 }, { cluster: 2, topicByQuestionId: [] }]) {
    const index = buildTopicIndex(invalid, bank);
    assert.equal(index.topicById.size, 0);
    assert.deepEqual(getTopicsForSubjects(index, new Set(["המטולוגיה"])), []);
    assert.equal(index.coverage.classifiedCount, 0);
  }
});
