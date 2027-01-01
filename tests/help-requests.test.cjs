const assert = require("node:assert/strict");
const { test } = require("node:test");

const Help = require("../help-requests.js");
const CommunityDelta = require("../community-delta.js");

test("isValidHelpRequest validates shape and rejects malformed entries", () => {
  assert.equal(
    Help.isValidHelpRequest({
      requestId: "hr_1",
      text: "לא ברור למה ג׳ נכון",
      status: "open",
      followerCount: 2,
      createdAt: 1000,
      updatedAt: 1000,
      resolvedAt: 0,
    }),
    true
  );
  assert.equal(Help.isValidHelpRequest(null), false);
  assert.equal(Help.isValidHelpRequest({ requestId: "", status: "open", createdAt: 1, updatedAt: 1 }), false);
  assert.equal(Help.isValidHelpRequest({ requestId: "hr_1", status: "bad", createdAt: 1, updatedAt: 1 }), false);
  assert.equal(Help.isValidHelpRequest({ requestId: "hr_1", status: "open", createdAt: -1, updatedAt: 1 }), false);
});

test("getRequestDisplayState classifies pending, explained, and resolved from timestamps", () => {
  const req = {
    requestId: "hr_1",
    text: "",
    status: "open",
    followerCount: 0,
    createdAt: 1000,
    updatedAt: 1000,
    resolvedAt: 0,
  };
  assert.equal(Help.getRequestDisplayState(req, { u1: { text: "old", updatedAt: 900 } }, {}), "pending");
  assert.equal(Help.getRequestDisplayState(req, { u1: { text: "new", updatedAt: 1000 } }, {}), "explained");
  assert.equal(
    Help.getRequestDisplayState(req, { u1: { text: "old", updatedAt: 500 } }, { u1: [{ text: "reply", createdAt: 1200 }] }),
    "explained"
  );
  assert.equal(
    Help.getRequestDisplayState({ ...req, status: "resolved", resolvedAt: 1500 }, {}, {}),
    "resolved"
  );
});

test("getHelpPoolQuestions sorts pending first, then explained, then resolved, with live counts", () => {
  const questions = [{ id: "q1" }, { id: "q2" }, { id: "q3" }, { id: "q4" }];
  const helpRequests = {
    q1: {
      hr_1: { requestId: "hr_1", text: "אולד פנדינג", status: "open", followerCount: 1, createdAt: 100, updatedAt: 100, resolvedAt: 0 },
    },
    q2: {
      hr_2: { requestId: "hr_2", text: "מוסבר", status: "open", followerCount: 0, createdAt: 200, updatedAt: 200, resolvedAt: 0 },
    },
    q3: {
      hr_3: { requestId: "hr_3", text: "חדש פנדינג", status: "open", followerCount: 2, createdAt: 300, updatedAt: 300, resolvedAt: 0 },
    },
    q4: {
      hr_4: { requestId: "hr_4", text: "נפתר", status: "resolved", followerCount: 0, createdAt: 400, updatedAt: 400, resolvedAt: 450 },
    },
  };
  const notes = { q2: { u1: { text: "הסבר", updatedAt: 250 } } };
  const mine = { owned: { q1: "hr_1" }, followed: ["hr_2"] };

  const all = Help.getHelpPoolQuestions(questions, helpRequests, notes, {}, mine, "all");
  assert.deepEqual(all.questions.map((q) => q.id), ["q3", "q1", "q2", "q4"]);
  assert.deepEqual(all.counts, { all: 4, pending: 2, explained: 2, mine: 2 });
  assert.equal(all.badgeCount, 2);

  const pending = Help.getHelpPoolQuestions(questions, helpRequests, notes, {}, mine, "pending");
  assert.deepEqual(pending.questions.map((q) => q.id), ["q3", "q1"]);

  const explained = Help.getHelpPoolQuestions(questions, helpRequests, notes, {}, mine, "explained");
  assert.deepEqual(explained.questions.map((q) => q.id), ["q2", "q4"]);

  const mineOnly = Help.getHelpPoolQuestions(questions, helpRequests, notes, {}, mine, "mine");
  assert.deepEqual(mineOnly.questions.map((q) => q.id), ["q1", "q2"]);
});

test("ExamCommunityDelta applies helpRequests create/update/delete while respecting pending edits", () => {
  const state = {
    notes: {},
    noteReplies: {},
    problems: {},
    problemFlags: {},
    overrides: {},
    helpRequests: {
      q1: {
        hr_mine: { requestId: "hr_mine", text: "local edit", status: "open", followerCount: 1, createdAt: 10, updatedAt: 20, resolvedAt: 0 },
        hr_other: { requestId: "hr_other", text: "other", status: "open", followerCount: 0, createdAt: 10, updatedAt: 10, resolvedAt: 0 },
      },
    },
  };
  const delta = {
    helpRequests: {
      q1: {
        hr_mine: { requestId: "hr_mine", text: "stale server", status: "open", followerCount: 5, createdAt: 10, updatedAt: 15, resolvedAt: 0 },
        hr_other: { requestId: "hr_other", text: "other", status: "open", followerCount: 3, createdAt: 10, updatedAt: 10, resolvedAt: 0 },
      },
      q2: {
        hr_new: { requestId: "hr_new", text: "new req", status: "open", followerCount: 0, createdAt: 30, updatedAt: 30, resolvedAt: 0 },
      },
    },
  };
  CommunityDelta.apply(
    state,
    delta,
    {
      userId: "u1",
      noteQIds: new Set(),
      replyOps: new Map(),
      problemQIds: new Set(),
      flagKeys: new Set(),
      helpQIds: new Set(["q1"]),
      helpOwnedByQId: { q1: "hr_mine" },
      helpFollowIds: new Set(["hr_other"]),
    },
    {
      hasNoteContent: () => false,
      isValidProblem: () => false,
      isValidHelpRequest: Help.isValidHelpRequest,
    }
  );
  assert.equal(state.helpRequests.q1.hr_mine.text, "local edit", "pending own edit must not be overwritten");
  assert.equal(state.helpRequests.q1.hr_other.followerCount, 0, "pending follow keeps local followerCount");
  assert.equal(state.helpRequests.q2.hr_new.text, "new req", "new help request is added");

  CommunityDelta.apply(
    state,
    { helpRequests: { q2: { hr_new: null } } },
    { userId: "u1", noteQIds: new Set(), replyOps: new Map(), problemQIds: new Set(), flagKeys: new Set(), helpQIds: new Set(), helpOwnedByQId: {}, helpFollowIds: new Set() },
    { hasNoteContent: () => false, isValidProblem: () => false, isValidHelpRequest: Help.isValidHelpRequest }
  );
  assert.equal(state.helpRequests.q2, undefined, "empty qId bucket is cleaned up on delete");
});

test("mergeNotifications tracks only newly arrived unread notifications", () => {
  const existing = [{ notifId: "n1", qId: "q1", eventType: "note", actorName: "שועל", actorEmoji: "🦊", createdAt: 100, readAt: 0 }];
  const incoming = [
    { notifId: "n1", qId: "q1", eventType: "note", actorName: "שועל", actorEmoji: "🦊", createdAt: 100, readAt: 200 },
    { notifId: "n2", qId: "q2", eventType: "reply", actorName: "דוב", actorEmoji: "🐻", createdAt: 300, readAt: 0 },
  ];
  const merged = Help.mergeNotifications(existing, incoming);
  assert.equal(merged.newItems.length, 1);
  assert.equal(merged.newItems[0].notifId, "n2");
  assert.equal(Help.countUnreadNotifications(merged.list), 1);
});
