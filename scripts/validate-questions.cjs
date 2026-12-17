#!/usr/bin/env node
"use strict";
/**
 * Validate the question bank (questions_data.js) and topic coverage.
 * Errors fail CI (exit 1). Warnings are reported but do not fail.
 * Run: node scripts/validate-questions.cjs
 */
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ROOT = path.join(__dirname, "..");
const errors = [];
const warnings = [];
const err = (msg) => errors.push(msg);
const warn = (msg) => warnings.push(msg);

function loadExamData() {
  const file = path.join(ROOT, "questions_data.js");
  const source = fs.readFileSync(file, "utf8");

  // Preferred: parse the assignment RHS as pure JSON (no code execution).
  const eq = source.indexOf("=");
  if (eq !== -1) {
    const rhs = source.slice(eq + 1).trim().replace(/;\s*$/, "");
    try {
      return JSON.parse(rhs);
    } catch {
      /* fall through to vm */
    }
  }
  // Fallback: evaluate in an empty context, same as tests/topics.test.cjs.
  const context = { window: {} };
  vm.runInNewContext(source, context, { timeout: 5000 });
  return context.window.EXAM_DATA;
}

function optionText(opt) {
  if (typeof opt === "string") return opt;
  if (opt && typeof opt.text === "string") return opt.text;
  return "";
}

function correctIndices(q) {
  if (Array.isArray(q.correct)) return q.correct;
  if (Number.isInteger(q.answer)) return [q.answer];
  if (Number.isInteger(q.correctIndex)) return [q.correctIndex];
  return null;
}

function imageRefs(q) {
  const refs = [];
  if (typeof q.image === "string" && q.image) refs.push(q.image);
  if (Array.isArray(q.images)) {
    for (const img of q.images) {
      if (typeof img === "string") refs.push(img);
      else if (img && typeof (img.src || img.url || img.path) === "string") {
        refs.push(img.src || img.url || img.path);
      }
    }
  }
  return refs;
}

function main() {
  const data = loadExamData();
  if (!data || !Array.isArray(data.questions) || data.questions.length === 0) {
    err("EXAM_DATA.questions is missing or empty");
    return report();
  }
  const questions = data.questions;
  console.log(`Question bank: ${questions.length} questions`);

  const seenIds = new Map();
  const seenExamNum = new Map();
  const bySubject = new Map();
  const byExam = new Map();

  for (const q of questions) {
    const label = q && q.id ? String(q.id) : "(missing id)";

    // Required fields
    if (!q || typeof q !== "object") { err(`${label}: not an object`); continue; }
    if (!q.id || typeof q.id !== "string") err(`${label}: missing string id`);
    if (!q.exam) err(`${label}: missing exam`);
    if (!q.subject && !q.baseSubject) err(`${label}: missing subject`);
    const stem = q.stem || q.question || q.text || "";
    if (typeof stem !== "string" || !stem.trim()) err(`${label}: missing stem`);

    // Duplicate IDs / exam+num
    if (q.id) {
      if (seenIds.has(q.id)) err(`${label}: duplicate id (also at index ${seenIds.get(q.id)})`);
      else seenIds.set(q.id, questions.indexOf(q));
    }
    if (q.exam && q.num != null) {
      const key = `${q.exam}#${q.num}`;
      if (seenExamNum.has(key)) warn(`${label}: duplicate exam/num ${key} (also ${seenExamNum.get(key)})`);
      else seenExamNum.set(key, q.id);
    }

    // Options
    const options = Array.isArray(q.options) ? q.options : null;
    if (!options || options.length < 2) {
      err(`${label}: options must be an array of at least 2`);
    } else {
      if (options.length < 4 || options.length > 6) {
        warn(`${label}: unusual option count ${options.length}`);
      }
      options.forEach((opt, i) => {
        if (!optionText(opt).trim()) err(`${label}: option ${i} is empty`);
      });
      const texts = options.map((o) => optionText(o).trim());
      if (new Set(texts).size !== texts.length) warn(`${label}: duplicate option texts`);
    }

    // Correct answer. Appeal questions with allAccepted=true intentionally
    // have an empty correct[]: every option is accepted (e.g. 2018_infectious_q050).
    const correct = correctIndices(q);
    if (q.allAccepted === true) {
      if (correct && correct.length > 0) warn(`${label}: allAccepted question also lists correct indices`);
    } else if (!correct || correct.length === 0) {
      err(`${label}: no correct answer (expected correct[], answer, or correctIndex)`);
    } else if (options) {
      for (const idx of correct) {
        if (!Number.isInteger(idx) || idx < 0 || idx >= options.length) {
          err(`${label}: correct index ${idx} out of range 0..${options.length - 1}`);
        }
      }
      if (new Set(correct).size !== correct.length) warn(`${label}: duplicate correct indices`);
    }

    // Images exist on disk (skip remote/data URLs)
    for (const ref of imageRefs(q)) {
      if (/^(https?:|data:)/i.test(ref)) continue;
      const clean = decodeURIComponent(ref.split(/[?#]/)[0]).replace(/^\.?\//, "");
      if (!fs.existsSync(path.join(ROOT, clean))) {
        err(`${label}: missing image file ${ref}`);
      }
    }

    const subject = q.subject || q.baseSubject || "(none)";
    bySubject.set(subject, (bySubject.get(subject) || 0) + 1);
    byExam.set(String(q.exam), (byExam.get(String(q.exam)) || 0) + 1);
  }

  // Topic coverage (report + sanity; unknown IDs are errors)
  const topicsFile = path.join(ROOT, "Cluster-2-Topics.json");
  if (fs.existsSync(topicsFile)) {
    const topics = JSON.parse(fs.readFileSync(topicsFile, "utf8"));
    const mapping = topics.topicByQuestionId || {};
    const taxonomy = topics.taxonomy || {};
    let classified = 0;
    const byId = new Map(questions.map((item) => [item.id, item]));
    const classifiedBySubject = new Map();
    for (const [id, topic] of Object.entries(mapping)) {
      const q = byId.get(id);
      if (!q) { err(`topics: unknown questionId ${id}`); continue; }
      classified += 1;
      const subject = q.subject || q.baseSubject || "(none)";
      classifiedBySubject.set(subject, (classifiedBySubject.get(subject) || 0) + 1);
      const allowed = taxonomy[subject];
      if (Array.isArray(allowed) && !allowed.includes(topic)) {
        err(`topics: "${topic}" (${id}) not in taxonomy["${subject}"]`);
      }
    }
    const pct = ((classified / questions.length) * 100).toFixed(1);
    console.log(`Topic coverage: ${classified}/${questions.length} (${pct}%)`);
    for (const [subject, total] of [...bySubject.entries()].sort()) {
      const done = classifiedBySubject.get(subject) || 0;
      console.log(`  ${subject}: ${done}/${total}`);
      if (done / total < 0.5) warn(`topics: coverage below 50% for ${subject} (${done}/${total})`);
    }
  } else {
    warn("Cluster-2-Topics.json not found; skipping topic coverage");
  }

  console.log(`Exams: ${[...byExam.entries()].sort().map(([e, n]) => `${e}=${n}`).join(", ")}`);
  report();
}

function report() {
  for (const w of warnings) console.log(`WARN  ${w}`);
  for (const e of errors) console.error(`ERROR ${e}`);
  console.log(`Validation: ${errors.length} error(s), ${warnings.length} warning(s)`);
  if (errors.length > 0) process.exit(1);
}

main();
