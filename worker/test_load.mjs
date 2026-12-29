#!/usr/bin/env node
// Cloudflare load reduction: metering, separate community questions, combined
// progress sync, header polling and partial community updates. Everything goes
// through the Worker's own fetch handler over an in-memory SQLite database.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { DatabaseSync } from "node:sqlite";
import { gzipSync } from "node:zlib";
import worker, { wrapTrackedDb, invalidateLeaderboardCache } from "./src/index.js";

const require = createRequire(import.meta.url);
const delta = require("../community-delta.js");
const questions = require("../custom-questions-store.js");

console.log("Running load reduction tests...");

// --- D1 shim over node:sqlite ----------------------------------------------
let queries = [];
function makeDb() {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec(readFileSync(new URL("./schema.sql", import.meta.url), "utf8"));
  const execute = (sql, args) => {
    queries.push(sql);
    const stmt = sqlite.prepare(sql);
    if (/^\s*(SELECT|WITH)/i.test(sql)) {
      const results = stmt.all(...args);
      return { results, meta: { rows_read: results.length, rows_written: 0, changes: 0 } };
    }
    const info = stmt.run(...args);
    const changes = Number(info.changes) || 0;
    return { results: [], meta: { rows_read: 0, rows_written: changes, changes } };
  };
  const statement = (sql, args = []) => ({
    bind: (...next) => statement(sql, next),
    all: async () => execute(sql, args),
    run: async () => execute(sql, args),
    first: async () => execute(sql, args).results[0] ?? null,
    execute: () => execute(sql, args),
  });
  return {
    sqlite,
    prepare: (sql) => statement(sql),
    async batch(statements) {
      sqlite.exec("BEGIN");
      try {
        const out = statements.map((s) => s.execute());
        sqlite.exec("COMMIT");
        return out;
      } catch (error) {
        sqlite.exec("ROLLBACK");
        throw error;
      }
    },
  };
}

const db = makeDb();
const env = { DB: db, ADMIN_PASSWORD: "test-admin-pass-123" };
const waiting = [];
const ctx = { waitUntil: (p) => waiting.push(p) };

async function call(method, path, { body, headers = {}, contentType = "application/json" } = {}) {
  const res = await worker.fetch(
    new Request(`https://api.test${path}`, {
      method,
      headers: body !== undefined ? { "Content-Type": contentType, ...headers } : headers,
      body: body !== undefined ? (typeof body === "string" ? body : JSON.stringify(body)) : undefined,
    }),
    env,
    ctx
  );
  const text = await res.text();
  return { status: res.status, headers: res.headers, data: text ? JSON.parse(text) : null, text };
}
async function ok(method, path, options) {
  const res = await call(method, path, options);
  assert.ok(res.status < 300, `${method} ${path}: ${res.status} ${res.text}`);
  return res.data;
}

// --- stage 0: metering ------------------------------------------------------
{
  const raw = makeDb();
  raw.sqlite.exec("CREATE TABLE t (a INTEGER, b TEXT); INSERT INTO t VALUES (1,'x'),(2,'y')");
  const tracked = wrapTrackedDb(raw);
  assert.equal((await tracked.prepare("SELECT a, b FROM t ORDER BY a").first()).a, 1);
  assert.equal(await tracked.prepare("SELECT a, b FROM t ORDER BY a").first("b"), "x");
  assert.equal(await tracked.prepare("SELECT a FROM t WHERE a = ?").bind(9).first(), null);
  assert.equal(await tracked.prepare("SELECT a FROM t WHERE a = ?").bind(9).first("a"), null);
  await assert.rejects(tracked.prepare("SELECT a FROM t").first("nope"), /COLUMN_NOTFOUND/);

  // A preflight is metered on its own line, and first() reads are counted.
  await call("OPTIONS", "/api/poll");
  await Promise.all(waiting.splice(0));
  const row = db.sqlite.prepare("SELECT requests_total, endpoints_json FROM telemetry_daily").get();
  assert.equal(row.requests_total, 1);
  assert.equal(JSON.parse(row.endpoints_json).preflight, 1);
  const cors = await call("OPTIONS", "/api/poll");
  for (const header of ["X-Community-Version", "X-Progress-Version", "X-Delta"]) {
    assert.ok(cors.headers.get("Access-Control-Allow-Headers").includes(header), header);
  }
}
console.log("✓ metering");

// --- people -----------------------------------------------------------------
const alice = { userId: "u_alice", clientSecret: "alice-secret-123456", name: "אליס", emoji: "🦊", category: "חיות" };
const bob = { userId: "u_bob", clientSecret: "bob-secret-12345678", name: "בוב", emoji: "🐼", category: "חיות" };
const identityOf = (p) => ({ name: p.name, emoji: p.emoji, category: p.category });
const credentials = (p) => ({ userId: p.userId, clientSecret: p.clientSecret, author: p.name, emoji: p.emoji, category: p.category });
const authHeaders = (p) => ({ "X-User-Id": p.userId, "X-Client-Secret": p.clientSecret });
const saveProgress = (p, progress, extra = {}) =>
  ok("PUT", "/api/progress", {
    body: { userId: p.userId, clientSecret: p.clientSecret, identity: identityOf(p), progress, ...extra },
  });
const attempt = (id) => ({ attempts: { [id]: { isCorrect: true, selected: 0, answeredAt: Date.now() } } });

await saveProgress(alice, attempt("q1"));
await saveProgress(bob, attempt("q1"));
const admin = await ok("POST", "/api/admin/login", { body: { password: env.ADMIN_PASSWORD } });
const adminHeaders = { Authorization: `Bearer ${admin.token}` };

const question = (stem) => ({
  kind: "practice",
  subject: "המטולוגיה",
  stem,
  options: ["א", "ב"],
  correct: [0],
});
const submit = (body, headers) =>
  ok("POST", "/api/custom-questions/submit", { body, headers }).then((data) => data.items[0]);

// --- stage 1: community questions on their own version ----------------------
const bootstrap = () => ok("GET", "/api/bootstrap");
const slimBootstrap = () => ok("GET", "/api/bootstrap?cq=1");
const approved = await submit({ question: question("שאלה מאושרת ראשונה") }, adminHeaders);
{
  const full = await bootstrap();
  const slim = await slimBootstrap();
  assert.equal(full.customQuestionsVersion, undefined, "an old client sees the old shape");
  assert.equal(full.customQuestions.length, 1);
  assert.equal(slim.customQuestions, undefined);
  assert.ok(slim.customQuestionsVersion > 1);
  assert.deepEqual(
    Object.keys(full).sort(),
    Object.keys(slim).filter((k) => k !== "customQuestionsVersion").concat("customQuestions").sort()
  );
}

const questionsVersion = async () => (await slimBootstrap()).customQuestionsVersion;
let version = await questionsVersion();
await ok("PUT", "/api/notes/q1", { body: { ...credentials(alice), text: "הערה ראשונה" } });
assert.equal(await questionsVersion(), version, "a note does not touch the questions");

const pending = await submit({ question: question("שאלה ממתינה"), ...credentials(bob) }, authHeaders(bob));
assert.equal(await questionsVersion(), version, "a pending submission changes nothing public");

async function expectBump(label, action) {
  const before = await questionsVersion();
  const result = await action();
  const after = await questionsVersion();
  assert.equal(after, before + 1, label);
  assert.equal(result.customQuestionsVersion, after, `${label}: returned version`);
}
await expectBump("approve", () =>
  ok("PUT", `/api/admin/custom-questions/${pending.id}`, { headers: adminHeaders, body: { status: "approved" } })
);
await expectBump("edit", () =>
  ok("PUT", `/api/admin/custom-questions/${approved.id}`, { headers: adminHeaders, body: { stem: "נוסח מתוקן" } })
);

// Public endpoint: cacheable only for the current version.
{
  version = await questionsVersion();
  const current = await call("GET", `/api/custom-questions/public?v=${version}`);
  assert.match(current.headers.get("Cache-Control"), /immutable/);
  assert.equal(current.data.version, version);
  assert.equal(current.data.items.length, 2);
  const stale = await call("GET", `/api/custom-questions/public?v=${version - 1}`);
  assert.equal(stale.headers.get("Cache-Control"), "no-store");
  assert.equal(stale.data.version, version);
}

// Partial download: one approval does not bring the whole bank again.
{
  let local = (await call("GET", `/api/custom-questions/public?v=${version}`)).data.items;
  let held = version;
  const third = await submit({ question: question("שאלה שלישית") }, adminHeaders);
  await ok("DELETE", `/api/admin/custom-questions/${pending.id}`, { headers: adminHeaders });
  version = await questionsVersion();
  const partial = (await call("GET", `/api/custom-questions/public?v=${version}&since=${held}`)).data;
  assert.equal(partial.since, held);
  assert.deepEqual(partial.items.map((q) => q.id), [third.id]);
  assert.deepEqual(partial.removed, [pending.id]);
  local = questions.merge(local, partial);
  held = version;
  assert.deepEqual(local, (await bootstrap()).customQuestions, "merged equals the full list");

  await ok("POST", "/api/admin/custom-questions/bulk-action", {
    headers: adminHeaders,
    body: { action: "delete", qIds: [third.id] },
  });
  version = await questionsVersion();
  local = questions.merge(local, (await call("GET", `/api/custom-questions/public?v=${version}&since=${held}`)).data);
  assert.deepEqual(local, (await bootstrap()).customQuestions);
}
console.log("✓ community questions version and partial download");

// --- moderation list: the approved bank is read only when asked for ---------
{
  const waitingOne = await submit({ question: question("ממתינה לבדיקה"), ...credentials(bob) }, authHeaders(bob));
  const refused = await submit({ question: question("תידחה"), ...credentials(bob) }, authHeaders(bob));
  await ok("PUT", `/api/admin/custom-questions/${refused.id}`, { headers: adminHeaders, body: { status: "rejected" } });
  const list = (query) => ok("GET", `/api/admin/custom-questions?${query}`, { headers: adminHeaders });

  queries = [];
  const light = await list("status=pending,rejected&lite=1");
  const listQueries = queries.filter((sql) => /FROM custom_questions/.test(sql));
  assert.deepEqual(light.items.map((q) => q.id), [waitingOne.id, refused.id]);
  assert.deepEqual(light.counts, { pending: 1, approved: null, rejected: 1, all: null });
  assert.equal(listQueries.length, 3);
  for (const sql of listQueries) {
    const args = sql.includes("?") ? ["pending"] : [];
    const plan = db.sqlite.prepare(`EXPLAIN QUERY PLAN ${sql}`).all(...args).map((row) => row.detail);
    assert.ok(plan.every((step) => /^SEARCH .*idx_custom_questions_status/.test(step)), plan.join("; "));
  }

  // An old client still gets every status, in the same order, with full counts.
  const all = await list("status=all");
  assert.deepEqual(all.items.map((q) => q.status), ["pending", "approved", "rejected"]);
  assert.deepEqual(all.counts, { pending: 1, approved: 1, rejected: 1, all: 3 });
  assert.deepEqual((await list("status=approved")).items.map((q) => q.id), [approved.id]);

  await ok("POST", "/api/admin/custom-questions/bulk-action", {
    headers: adminHeaders,
    body: { action: "delete", qIds: [waitingOne.id, refused.id] },
  });
}
console.log("✓ moderation list reads only what it shows");

// --- stage 4: partial community updates -------------------------------------
const rules = {
  hasNoteContent: (n) => Boolean(n?.text?.trim() || n?.images?.length),
  isValidProblem: (p) => Boolean(p?.type),
};
const nothingPending = {
  userId: "u_viewer",
  noteQIds: new Set(),
  replyOps: new Map(),
  problemQIds: new Set(),
  flagKeys: new Set(),
};
const MAPS = ["notes", "noteReplies", "problems", "problemFlags", "overrides"];
const pick = (payload) => structuredClone(Object.fromEntries(MAPS.map((k) => [k, payload[k]])));

const start = await slimBootstrap();
const state = pick(start);
let seen = start.communityVersion;
const poll = (since, extra = "") => ok("GET", `/api/poll?communityVersion=${since}&cq=1&delta=1${extra}`);
async function follow(label) {
  const res = await poll(seen);
  assert.ok(res.communityDelta, `${label}: partial`);
  assert.equal(res.notes, undefined, `${label}: no full data`);
  delta.apply(state, res.communityDelta, nothingPending, rules);
  seen = res.communityVersion;
  assert.deepEqual(state, pick(await slimBootstrap()), `${label}: equals the full payload`);
  return res;
}
const step = async (label, method, path, options) => {
  await ok(method, path, options);
  return follow(label);
};

{
  const res = await step("note add", "PUT", "/api/notes/q2", { body: { ...credentials(bob), text: "הערה של בוב" } });
  const added = gzipSync(JSON.stringify(res)).length;
  assert.ok(added < 5 * 1024, `a new note adds ${added} bytes`);
}
await step("note edit", "PUT", "/api/notes/q2", { body: { ...credentials(bob), text: "הערה ערוכה" } });
const reply = await ok("POST", `/api/note-replies/q2/${bob.userId}`, {
  body: { ...credentials(alice), text: "תגובה" },
});
await follow("reply add");
await step("reply edit", "PUT", `/api/note-replies/${reply.reply.replyId}`, {
  body: { ...credentials(alice), text: "תגובה ערוכה" },
});
await step("problem add", "PUT", "/api/problems/q3", {
  body: { ...credentials(bob), type: "question_issue", text: "טעות בנוסח" },
});
await step("flag add", "PUT", `/api/problem-flags/q3/${bob.userId}`, { body: credentials(alice) });
await step("flag remove", "DELETE", `/api/problem-flags/q3/${bob.userId}`, { body: credentials(alice) });
await step("override", "PUT", "/api/admin/overrides/q1", { headers: adminHeaders, body: { hidden: true } });
await step("override reset", "DELETE", "/api/admin/overrides/q1", { headers: adminHeaders });
await step("dr cat note", "PUT", "/api/admin/dr-hatul-note/q4", { headers: adminHeaders, body: { text: "הסבר" } });
await step("reply delete", "DELETE", `/api/note-replies/${reply.reply.replyId}`, { body: credentials(alice) });
await ok("POST", `/api/note-replies/q2/${bob.userId}`, { body: { ...credentials(alice), text: "עוד תגובה" } });
await follow("reply again");
await step("note delete with replies", "DELETE", "/api/notes/q2", { body: credentials(bob) });
await step("problem delete", "DELETE", "/api/problems/q3", { body: credentials(bob) });
await step("admin note delete", "DELETE", `/api/admin/notes/q1/${alice.userId}`, { headers: adminHeaders });

// Several changes at once, including an approved question (counted, not inlined).
await ok("PUT", "/api/notes/q5", { body: { ...credentials(alice), text: "אחת" } });
await ok("PUT", "/api/notes/q6", { body: { ...credentials(bob), text: "שתיים" } });
await submit({ question: question("שאלה תוך כדי") }, adminHeaders);
await follow("several changes");

// A pending local edit is not overwritten.
{
  const local = structuredClone(state);
  local.notes.q5[alice.userId] = { ...local.notes.q5[alice.userId], text: "טיוטה שלא נשלחה" };
  await ok("PUT", "/api/notes/q5", { body: { ...credentials(alice), text: "מהשרת" } });
  const res = await poll(seen);
  delta.apply(local, res.communityDelta, { ...nothingPending, userId: alice.userId, noteQIds: new Set(["q5"]) }, rules);
  assert.equal(local.notes.q5[alice.userId].text, "טיוטה שלא נשלחה");
  await follow("after pending edit");
}

// Wide changes and unusable history fall back to the full payload.
async function expectFull(label, since) {
  const res = await poll(since);
  assert.equal(res.communityDelta, undefined, label);
  assert.ok(res.notes, `${label}: full data`);
}
{
  await ok("PUT", `/api/admin/users/${bob.userId}`, { headers: adminHeaders, body: { name: "בובי" } });
  await expectFull("rename", seen);
  seen = (await slimBootstrap()).communityVersion;
  await ok("PUT", "/api/notes/q5", { body: { ...credentials(alice), text: "שוב" } });
  await expectFull("a client far behind", 1);
  db.sqlite.prepare("DELETE FROM community_changes WHERE version > ?").run(seen);
  await expectFull("a gap in the log", seen);
  seen = (await slimBootstrap()).communityVersion;
}
console.log("✓ partial community updates");

// --- stage 2: one request per save ------------------------------------------
{
  const plain = await saveProgress(alice, attempt("q7"));
  assert.equal(plain.sync, undefined, "old clients get the old answer");

  const current = await slimBootstrap();
  const sync = {
    communityVersion: current.communityVersion,
    announcementId: "",
    cq: 1,
    delta: 1,
    points: { points: 10, lifetime: 10, applied: 0 },
  };
  const quiet = await saveProgress(alice, attempt("q8"), { sync });
  assert.equal(quiet.sync.communityChanged, false);
  assert.equal(quiet.sync.announcementChanged, false);
  assert.ok(Array.isArray(quiet.sync.onlineUsers));
  assert.equal(quiet.sync.identity.userId, alice.userId);
  assert.deepEqual(quiet.sync.points, { ok: true, adjustTotal: 0 });

  await ok("PUT", "/api/notes/q9", { body: { ...credentials(bob), text: "חדשה" } });
  const changed = await saveProgress(alice, attempt("q9"), { sync });
  assert.ok(changed.sync.communityDelta.notes.q9[bob.userId]);

  // Points are recorded although the progress itself did not change.
  const again = await saveProgress(alice, attempt("q9"), {
    sync: { light: true, points: { points: 25, lifetime: 25, applied: 0 } },
  });
  assert.equal(again.sync.communityVersion, undefined, "light sync carries no community data");
  assert.equal(db.sqlite.prepare("SELECT points FROM cat_points WHERE user_id = ?").get(alice.userId).points, 25);

  // A bad points report does not fail the save.
  const bad = await saveProgress(alice, attempt("q10"), { sync: { light: true, points: { points: -1 } } });
  assert.equal(bad.ok, true);
  assert.deepEqual(bad.sync.points, { ok: false });

  // An admin correction is handed out until applied, and only once counts.
  await ok("POST", `/api/admin/users/${alice.userId}/cat-points`, { headers: adminHeaders, body: { points: 100 } });
  const offered = await saveProgress(alice, attempt("q11"), {
    sync: { light: true, points: { points: 25, lifetime: 25, applied: 0 } },
  });
  assert.equal(offered.sync.points.adjustTotal, 75);
  const applied = await saveProgress(alice, attempt("q12"), {
    sync: { light: true, points: { points: 100, lifetime: 100, applied: 75 } },
  });
  assert.equal(applied.sync.points.adjustTotal, 75, "same total: the device applies nothing more");

  // Poll: headers and query are equivalent.
  const byQuery = await ok("GET", "/api/poll?communityVersion=1&progressVersion=1&announcementId=&cq=1", {
    headers: authHeaders(alice),
  });
  const byHeader = await ok("GET", "/api/poll", {
    headers: {
      ...authHeaders(alice),
      "X-Community-Version": "1",
      "X-Progress-Version": "1",
      "X-Announcement-Id": "",
      "X-Custom-Questions": "1",
    },
  });
  delete byQuery.serverTime;
  delete byHeader.serverTime;
  assert.deepEqual(byHeader, byQuery);
  assert.ok(byHeader.progress && byHeader.notes);

  // The number of queries stays well under the free plan's limit per request.
  queries = [];
  await saveProgress(alice, attempt("q13"), { sync });
  assert.ok(queries.length < 30, `queries in one synced save: ${queries.length}`);

  // A blocked user gets the same refusal with sync.
  await ok("POST", `/api/admin/users/${bob.userId}/block`, { headers: adminHeaders, body: { reason: "בדיקה" } });
  const refused = await call("PUT", "/api/progress", {
    body: { userId: bob.userId, clientSecret: bob.clientSecret, progress: attempt("q1"), sync },
  });
  assert.equal(refused.status, 403);
  assert.equal(refused.data.blocked, true);
  // Unblock Bob so subsequent cat/simple-post tests can use both Alice and Bob.
  await ok("POST", `/api/admin/users/${bob.userId}/unblock`, { headers: adminHeaders });
}
console.log("✓ combined progress sync");

// --- stage 5: custom-questions cache, two-phase delta & cache isolation -----
{
  const boot0 = await slimBootstrap();
  assert.equal(boot0.simplePost, true, "bootstrap advertises simplePost");

  // 1) Two consecutive calls to /api/custom-questions/public?v=N: second hits isolate cache (0 custom_questions reads).
  const cqVer = boot0.customQuestionsVersion;
  const firstFull = await ok("GET", `/api/custom-questions/public?v=${cqVer}`);
  assert.equal(firstFull.version, cqVer);
  queries = [];
  const secondFull = await ok("GET", `/api/custom-questions/public?v=${cqVer}`);
  assert.deepEqual(secondFull, firstFull);
  assert.equal(
    queries.filter((sql) => /FROM custom_questions/i.test(sql)).length,
    0,
    "second /api/custom-questions/public serves from memory cache"
  );

  // 2) Up-to-date delta (?since=cqVer) reads 0 rows from custom_questions.
  queries = [];
  const emptyDelta = await ok("GET", `/api/custom-questions/public?v=${cqVer}&since=${cqVer}`);
  assert.deepEqual(emptyDelta.items, []);
  assert.deepEqual(emptyDelta.removed, []);
  assert.equal(queries.filter((sql) => /FROM custom_questions/i.test(sql)).length, 0);

  // 3) A new note does NOT invalidate customQuestionsCache.
  await ok("PUT", "/api/notes/q_iso_1", { body: { ...credentials(alice), text: "הערת בידוד קאש" } });
  queries = [];
  const afterNote = await ok("GET", `/api/custom-questions/public?v=${cqVer}`);
  assert.equal(afterNote.items.length, firstFull.items.length);
  assert.equal(
    queries.filter((sql) => /FROM custom_questions/i.test(sql)).length,
    0,
    "note write does not invalidate customQuestionsCache"
  );

  // 4) Warm communityCache, then approve a custom question: communityCache stays warm!
  const beforeBulk = await slimBootstrap();
  const singleApproved = await submit({ question: question("שאלה בודדת לבידוד קאש") }, adminHeaders);
  const afterSingleVer = singleApproved ? (await slimBootstrap()).customQuestionsVersion : 0;
  assert.ok(afterSingleVer > cqVer);
  // Warm communityCache at current communityVersion, add another custom question, verify poll/bootstrap doesn't re-read notes?
  // Note: bootstrap reads communityCache keyed by communityVersion (which increments on custom question),
  // whereas customQuestionsCache is keyed by customQuestionsVersion and is NOT invalidated by notes.
  // Verify the reverse: adding >200 custom questions in batches + a note in parallel:
  // (a) /api/custom-questions/public?since=old skips `q_id IN (...)` and serves full cached snapshot;
  // (b) /api/poll?delta=1 STILL returns communityDelta for the note (not full fetch!).
  const snapBeforeBulk = await slimBootstrap();
  const oldCommVer = snapBeforeBulk.communityVersion;
  const oldCqVer = snapBeforeBulk.customQuestionsVersion;
  const createdIds = [];
  // 5 batches of 45 = 225 questions (triggers > DELTA_MAX_CHANGES rows in community_changes)
  for (let b = 0; b < 5; b++) {
    const batch = Array.from({ length: 45 }, (_, i) => question(`באץ׳ ${b} שאלה ${i}`));
    const res = await ok("POST", "/api/custom-questions/submit", { headers: adminHeaders, body: { questions: batch } });
    createdIds.push(...res.items.map((x) => x.id));
  }
  // Plus a single large batch of 60 (>50 -> writes single custom_full row)
  const bigBatch = Array.from({ length: 60 }, (_, i) => question(`באץ׳ גדול ${i}`));
  const bigRes = await ok("POST", "/api/custom-questions/submit", { headers: adminHeaders, body: { questions: bigBatch } });
  createdIds.push(...bigRes.items.map((x) => x.id));
  const bigBatchLogRows = db.sqlite
    .prepare("SELECT kind FROM community_changes WHERE custom_version = ?")
    .all(bigRes.customQuestionsVersion);
  assert.deepEqual(
    bigBatchLogRows.map((r) => r.kind),
    ["custom_full"],
    "batches > 50 custom questions write a single custom_full row"
  );

  // Add a note in parallel with the bulk upload
  await ok("PUT", "/api/notes/q_parallel_note", { body: { ...credentials(alice), text: "הערה במקביל להעלאת שאלות" } });

  const afterBulk = await slimBootstrap();
  const newCqVer = afterBulk.customQuestionsVersion;
  // Warm customQuestionsCache once, then ask with ?since=oldCqVer
  await ok("GET", `/api/custom-questions/public?v=${newCqVer}`);
  queries = [];
  const bulkFallback = await ok("GET", `/api/custom-questions/public?v=${newCqVer}&since=${oldCqVer}`);
  assert.equal(bulkFallback.since, undefined, "falls back to full list after >200 custom changes");
  assert.ok(bulkFallback.items.length >= 285);
  assert.equal(
    queries.filter((sql) => /FROM custom_questions/i.test(sql)).length,
    0,
    "skipped wasted q_id IN (...) query and served full list from customQuestionsCache"
  );

  // Poll with delta=1 STILL builds a communityDelta containing the parallel note (no full fetch!)
  const parallelPoll = await ok("GET", `/api/poll?communityVersion=${oldCommVer}&cq=1&delta=1`);
  assert.ok(parallelPoll.communityDelta, "bulk custom upload does not break communityDelta");
  assert.equal(parallelPoll.notes, undefined, "does not fall back to full notes payload");
  assert.equal(parallelPoll.communityDelta.notes.q_parallel_note[alice.userId].text, "הערה במקביל להעלאת שאלות");

  // Clean up bulk questions so the rest of the test suite stays small
  await ok("POST", "/api/admin/custom-questions/bulk-action", {
    headers: adminHeaders,
    body: { action: "delete", qIds: [singleApproved.id, ...createdIds] },
  });
}
console.log("✓ custom-questions cache, two-phase delta, and community delta isolation");

// --- stage 6: Simple POST (text/plain) eliminates CORS preflights -----------
{
  const textPlain = "text/plain;charset=UTF-8";

  // 1) POST /api/progress (text/plain) is equivalent to PUT /api/progress
  const cur = await slimBootstrap();
  const postProg = await ok("POST", "/api/progress", {
    contentType: textPlain,
    body: {
      userId: alice.userId,
      clientSecret: alice.clientSecret,
      identity: identityOf(alice),
      progress: attempt("q_simple_post_1"),
      sync: { communityVersion: cur.communityVersion, announcementId: "", cq: 1, delta: 1 },
    },
  });
  assert.equal(postProg.ok, true);
  assert.ok(postProg.progress.attempts.q_simple_post_1);
  assert.equal(postProg.sync.communityChanged, false);

  // 2) POST /api/poll (text/plain) is equivalent to GET /api/poll
  await ok("PUT", "/api/notes/q_poll_cmp", { body: { ...credentials(bob), text: "השוואת poll" } });
  const pollGet = await ok("GET", `/api/poll?communityVersion=${cur.communityVersion}&progressVersion=1&announcementId=&cq=1&delta=1`, {
    headers: authHeaders(alice),
  });
  const pollPost = await ok("POST", "/api/poll", {
    contentType: textPlain,
    body: {
      userId: alice.userId,
      clientSecret: alice.clientSecret,
      communityVersion: cur.communityVersion,
      progressVersion: 1,
      announcementId: "",
      touchPresence: 1,
      cq: 1,
      delta: 1,
    },
  });
  delete pollGet.serverTime;
  delete pollPost.serverTime;
  assert.deepEqual(pollPost, pollGet, "POST /api/poll matches GET /api/poll");
  assert.equal(pollPost.communityDelta.notes.q_poll_cmp[bob.userId].text, "השוואת poll");

  // Bad secret via POST /api/poll returns progressStatus 403
  const badPoll = await ok("POST", "/api/poll", {
    contentType: textPlain,
    body: { userId: alice.userId, clientSecret: "wrong-secret-xyz", communityVersion: cur.communityVersion, cq: 1, delta: 1 },
  });
  assert.equal(badPoll.progressStatus, 403);

  // Blocked user via POST /api/poll returns blocked: true
  await ok("POST", `/api/admin/users/${bob.userId}/block`, { headers: adminHeaders, body: { reason: "חסימת simple post" } });
  const blockedPoll = await ok("POST", "/api/poll", {
    contentType: textPlain,
    body: { userId: bob.userId, clientSecret: bob.clientSecret, communityVersion: cur.communityVersion, cq: 1, delta: 1 },
  });
  assert.equal(blockedPoll.progressStatus, 403);
  assert.equal(blockedPoll.blocked, true);
  await ok("POST", `/api/admin/users/${bob.userId}/unblock`, { headers: adminHeaders });

  // 3) Cat endpoints via Simple POST (text/plain, zero X-* headers)
  const makeCatState = (equipped, at) => ({
    v: 1,
    base: { lifetime: 500, balance: 500 },
    prepaid: {},
    bought: {},
    paid: {},
    equipped,
    public: { on: true, at },
    rewarded: { day: "", answers: {}, notes: 0, uploads: 0 },
    log: [],
  });

  const savedCat = await ok("POST", "/api/cats/state", {
    contentType: textPlain,
    body: {
      userId: alice.userId,
      clientSecret: alice.clientSecret,
      state: makeCatState({ shirt: ["shirt-tee", 1000] }, 1000),
    },
  });
  assert.equal(savedCat.ok, true);
  assert.equal(savedCat.state.public.on, true);

  // List via POST /api/cats/list vs GET /api/cats
  const listGet = await ok("GET", "/api/cats?sort=recent&limit=20", { headers: authHeaders(bob) });
  const listPost = await ok("POST", "/api/cats/list", {
    contentType: textPlain,
    body: { userId: bob.userId, clientSecret: bob.clientSecret, sort: "recent", limit: 20 },
  });
  assert.deepEqual(listPost, listGet, "POST /api/cats/list matches GET /api/cats");
  const aliceCat = listPost.cats.find((c) => c.emoji === alice.emoji);
  assert.ok(aliceCat, "Alice cat is listed");

  // Like via POST /api/cats/:id/like with credentials in text/plain body
  const liked = await ok("POST", `/api/cats/${encodeURIComponent(aliceCat.catId)}/like`, {
    contentType: textPlain,
    body: { userId: bob.userId, clientSecret: bob.clientSecret },
  });
  assert.equal(liked.ok, true);
  assert.equal(liked.likedToday, true);
  assert.equal(liked.likes, 1);
}
console.log("✓ Simple POST endpoints (poll, progress, cats)");

// --- stage 7: solved_count column & in-place leaderboard cat cache ----------
{
  // 1) persistProgress writes solved_count accurately in D1
  const aliceRow = db.sqlite.prepare("SELECT progress_json, solved_count FROM user_progress WHERE user_id = ?").get(alice.userId);
  const expectedAliceSolved = Object.keys(JSON.parse(aliceRow.progress_json).attempts).length;
  assert.equal(aliceRow.solved_count, expectedAliceSolved, "solved_count matches attempts length");

  // 2) /api/leaderboard uses solved_count without reading progress_json when >= 0
  invalidateLeaderboardCache();
  queries = [];
  const lb1 = await ok("GET", "/api/leaderboard?sort=answers");
  const aliceEntry1 = lb1.entries.find((e) => e.userId === alice.userId);
  assert.equal(aliceEntry1.solvedCount, expectedAliceSolved);
  assert.ok(aliceEntry1.cat, "Alice cat appears on leaderboard");
  const lbSql = queries.find((sql) => /FROM identities i/i.test(sql));
  assert.ok(lbSql && /CASE WHEN up\.solved_count >= 0 THEN NULL ELSE up\.progress_json END/i.test(lbSql));

  // 3) Updating Alice's cat via POST /api/cats/state updates leaderboardCache in-place (0 DB scans on next /api/leaderboard)
  await ok("POST", "/api/cats/state", {
    contentType: "text/plain;charset=UTF-8",
    body: {
      userId: alice.userId,
      clientSecret: alice.clientSecret,
      state: {
        v: 1,
        base: { lifetime: 1000, balance: 1000 },
        prepaid: {},
        bought: {},
        paid: {},
        equipped: { shirt: ["shirt-tee", 1000], coat: ["coat-white", 2000] },
        public: { on: true, at: 2000 },
        rewarded: { day: "", answers: {}, notes: 0, uploads: 0 },
        log: [],
      },
    },
  });
  queries = [];
  const lb2 = await ok("GET", "/api/leaderboard?sort=answers");
  assert.equal(
    queries.filter((sql) => /FROM identities/i.test(sql)).length,
    0,
    "publishCat updated leaderboardCache in-place without invalidating it"
  );
  const aliceEntry2 = lb2.entries.find((e) => e.userId === alice.userId);
  assert.equal(aliceEntry2.cat.equipped.coat, "coat-white");

  // 4) Legacy row fallback: solved_count = -1 still returns accurate solvedCount from progress_json
  db.sqlite.prepare("UPDATE user_progress SET solved_count = -1 WHERE user_id = ?").run(alice.userId);
  invalidateLeaderboardCache();
  const lbLegacyRow = await ok("GET", "/api/leaderboard?sort=answers");
  assert.equal(
    lbLegacyRow.entries.find((e) => e.userId === alice.userId).solvedCount,
    expectedAliceSolved,
    "solved_count = -1 falls back transparently to progress_json"
  );

  // 5) Pre-migration DB (no solved_count column at all) falls back safely on both persistProgress & leaderboard
  const preMigDb = makeDb();
  preMigDb.sqlite.exec(`
    DROP TABLE user_progress;
    CREATE TABLE user_progress (
      user_id TEXT PRIMARY KEY,
      progress_json TEXT NOT NULL,
      updated_at INTEGER NOT NULL,
      version INTEGER NOT NULL DEFAULT 1
    );
  `);
  const preEnv = { DB: preMigDb, ADMIN_PASSWORD: env.ADMIN_PASSWORD };
  const preSaveRes = await worker.fetch(
    new Request("https://api.test/api/progress", {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=UTF-8" },
      body: JSON.stringify({
        userId: "u_premig",
        clientSecret: "premig-secret-123456",
        identity: { name: "קדם", emoji: "🦉", category: "חיות" },
        progress: { attempts: { q1: { isCorrect: true, selected: 0, answeredAt: 1 }, q2: { isCorrect: false, selected: 1, answeredAt: 2 } } },
      }),
    }),
    preEnv,
    ctx
  );
  assert.equal(preSaveRes.status, 200);
  invalidateLeaderboardCache();
  const preLbRes = await worker.fetch(new Request("https://api.test/api/leaderboard"), preEnv, ctx);
  assert.equal(preLbRes.status, 200);
  const preLb = await preLbRes.json();
  assert.equal(preLb.entries.find((e) => e.userId === "u_premig")?.solvedCount, 2);
  invalidateLeaderboardCache();
}
console.log("✓ solved_count column and in-place leaderboard cache");

// --- before migration 0018 the versions still move ---------------------------
{
  db.sqlite.exec("DROP TABLE community_changes");
  const before = await slimBootstrap();
  await submit({ question: question("שאלה בלי יומן") }, adminHeaders);
  const after = await slimBootstrap();
  assert.equal(after.communityVersion, before.communityVersion + 1);
  assert.equal(after.customQuestionsVersion, before.customQuestionsVersion + 1);
  const res = await poll(before.communityVersion);
  assert.ok(res.notes && !res.communityDelta, "no log means the full payload");
  const list = await call("GET", `/api/custom-questions/public?v=${after.customQuestionsVersion}&since=1`);
  assert.equal(list.data.since, undefined);
  assert.equal(list.data.items.length, after.customQuestionsVersion > 1 ? (await bootstrap()).customQuestions.length : 0);
}
console.log("✓ missing change log falls back safely");

// --- on the device: moving the questions out of localStorage -----------------
{
  const item = { id: "cp_1", stem: "שאלה", createdAt: 1 };
  const makeStorage = () => {
    const values = new Map([["legacy", JSON.stringify([item])]]);
    return { values, getItem: (k) => values.get(k) ?? null, removeItem: (k) => values.delete(k) };
  };
  const memoryStore = ({ failRead = false, failWrite = false } = {}) => {
    let record;
    return {
      read: async () => {
        if (failRead) throw new Error("blocked");
        return record;
      },
      write: async (next) => {
        if (failWrite) throw new Error("quota");
        record = next;
      },
      peek: () => record,
    };
  };

  let storage = makeStorage();
  let store = memoryStore();
  assert.deepEqual((await questions.load({ storage, legacyKey: "legacy", store })).items, [item]);
  assert.deepEqual(store.peek().items, [item]);
  assert.equal(storage.values.has("legacy"), false, "removed after a successful move");

  storage = makeStorage();
  store = memoryStore({ failWrite: true });
  assert.deepEqual((await questions.load({ storage, legacyKey: "legacy", store })).items, [item]);
  assert.equal(storage.values.has("legacy"), true, "kept when the move failed");

  storage = makeStorage();
  store = memoryStore({ failRead: true });
  assert.deepEqual((await questions.load({ storage, legacyKey: "legacy", store })).items, [item]);
  assert.equal(storage.values.has("legacy"), true, "kept when IndexedDB is blocked");

  assert.equal(await questions.load({ storage: { getItem: () => null }, legacyKey: "legacy", store: memoryStore() }), null);
}
console.log("✓ device storage migration");
console.log("All load reduction tests passed.");
