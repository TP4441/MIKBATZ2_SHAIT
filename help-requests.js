// Pure helpers for anonymous help requests, display states, sorting, and notification merging.
// Classic UMD script (window.ExamHelpRequests + module.exports for Node tests).
(function () {
  "use strict";

  const VALID_SUBFILTERS = new Set(["all", "pending", "explained", "mine"]);
  const STATE_RANK = { pending: 0, explained: 1, resolved: 2, none: 3 };

  function isValidHelpRequest(entry) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) return false;
    if (typeof entry.requestId !== "string" || !entry.requestId.trim()) return false;
    if (entry.status !== "open" && entry.status !== "resolved") return false;
    const createdAt = Number(entry.createdAt);
    const updatedAt = Number(entry.updatedAt);
    const resolvedAt = Number(entry.resolvedAt || 0);
    const followerCount = Number(entry.followerCount || 0);
    if (!Number.isFinite(createdAt) || createdAt < 0) return false;
    if (!Number.isFinite(updatedAt) || updatedAt < 0) return false;
    if (!Number.isFinite(resolvedAt) || resolvedAt < 0) return false;
    if (!Number.isFinite(followerCount) || followerCount < 0) return false;
    if (entry.text !== undefined && typeof entry.text !== "string") return false;
    return true;
  }

  function noteHasContent(note) {
    if (!note || typeof note !== "object") return false;
    if (typeof note.text === "string" && note.text.trim().length > 0) return true;
    if (Array.isArray(note.images) && note.images.length > 0) return true;
    return false;
  }

  function hasExplanationSince(request, notesByUser, repliesByNoteUser) {
    if (!isValidHelpRequest(request)) return false;
    const sinceTs = Number(request.createdAt) || 0;
    if (sinceTs <= 0) return false;

    if (notesByUser && typeof notesByUser === "object") {
      for (const note of Object.values(notesByUser)) {
        if (!noteHasContent(note)) continue;
        if ((Number(note.updatedAt) || 0) >= sinceTs) return true;
      }
    }

    if (repliesByNoteUser && typeof repliesByNoteUser === "object") {
      for (const list of Object.values(repliesByNoteUser)) {
        if (!Array.isArray(list)) continue;
        for (const reply of list) {
          if (!reply || typeof reply.text !== "string" || !reply.text.trim()) continue;
          if ((Number(reply.createdAt) || 0) >= sinceTs) return true;
        }
      }
    }

    return false;
  }

  function getRequestDisplayState(request, notesByUser, repliesByNoteUser) {
    if (!isValidHelpRequest(request)) return "none";
    if (request.status === "resolved") return "resolved";
    return hasExplanationSince(request, notesByUser, repliesByNoteUser) ? "explained" : "pending";
  }

  function normalizeFollowedSet(followed) {
    if (followed instanceof Set) return followed;
    if (Array.isArray(followed)) return new Set(followed.filter((id) => typeof id === "string" && id));
    return new Set();
  }

  function getQuestionHelpSummary(qId, helpRequests, notes, replies, helpMine) {
    const byReq = helpRequests && qId ? helpRequests[qId] : null;
    const notesByUser = notes && qId ? notes[qId] : null;
    const repliesByNoteUser = replies && qId ? replies[qId] : null;
    const ownedReqId = helpMine && helpMine.owned && qId ? helpMine.owned[qId] || "" : "";
    const followedSet = normalizeFollowedSet(helpMine && helpMine.followed);

    const items = [];
    if (byReq && typeof byReq === "object") {
      for (const [keyReqId, raw] of Object.entries(byReq)) {
        if (!isValidHelpRequest(raw)) continue;
        const reqId = raw.requestId || keyReqId;
        const displayState = getRequestDisplayState(raw, notesByUser, repliesByNoteUser);
        const isMine = Boolean(ownedReqId && reqId === ownedReqId);
        const isFollowed = !isMine && followedSet.has(reqId);
        items.push({
          requestId: reqId,
          qId,
          text: typeof raw.text === "string" ? raw.text : "",
          status: raw.status,
          followerCount: Math.max(0, Math.floor(Number(raw.followerCount) || 0)),
          createdAt: Number(raw.createdAt) || 0,
          updatedAt: Number(raw.updatedAt) || 0,
          resolvedAt: Number(raw.resolvedAt) || 0,
          displayState,
          isMine,
          isFollowed,
        });
      }
    }

    items.sort((a, b) => {
      if (a.isMine !== b.isMine) return a.isMine ? -1 : 1;
      const rankDiff = (STATE_RANK[a.displayState] ?? 3) - (STATE_RANK[b.displayState] ?? 3);
      if (rankDiff !== 0) return rankDiff;
      return (b.updatedAt || b.createdAt) - (a.updatedAt || a.createdAt);
    });

    let openCount = 0;
    let pendingCount = 0;
    let explainedCount = 0;
    let resolvedCount = 0;
    let latestCreatedAt = 0;
    let latestUpdatedAt = 0;
    let isOwned = false;
    let isFollowed = false;
    let myRequest = null;
    const textParts = [];

    for (const item of items) {
      if (item.status === "open") openCount += 1;
      if (item.displayState === "pending") pendingCount += 1;
      else if (item.displayState === "explained") explainedCount += 1;
      else if (item.displayState === "resolved") resolvedCount += 1;
      if (item.createdAt > latestCreatedAt) latestCreatedAt = item.createdAt;
      const effectiveUpdated = item.updatedAt || item.createdAt;
      if (effectiveUpdated > latestUpdatedAt) latestUpdatedAt = effectiveUpdated;
      if (item.isMine) {
        isOwned = true;
        myRequest = item;
      }
      if (item.isFollowed) isFollowed = true;
      if (item.text) textParts.push(item.text);
    }

    const status = pendingCount > 0
      ? "pending"
      : explainedCount > 0
        ? "explained"
        : resolvedCount > 0
          ? "resolved"
          : "none";

    return {
      qId,
      items,
      totalCount: items.length,
      openCount,
      pendingCount,
      explainedCount,
      resolvedCount,
      hasOpen: openCount > 0,
      hasPending: pendingCount > 0,
      isOwned,
      isFollowed,
      myRequest,
      status,
      latestCreatedAt,
      latestUpdatedAt,
      searchText: textParts.join(" "),
    };
  }

  function getHelpPoolQuestions(questions, helpRequests, notes, replies, helpMine, subFilter = "all") {
    const safeSub = VALID_SUBFILTERS.has(subFilter) ? subFilter : "all";
    const list = Array.isArray(questions) ? questions : [];
    const summariesByQId = new Map();
    const allEntries = [];
    const counts = { all: 0, pending: 0, explained: 0, mine: 0 };

    for (const q of list) {
      if (!q || !q.id) continue;
      const summary = getQuestionHelpSummary(q.id, helpRequests, notes, replies, helpMine);
      if (summary.totalCount === 0) continue;
      summariesByQId.set(q.id, summary);
      counts.all += 1;
      if (summary.status === "pending") counts.pending += 1;
      else counts.explained += 1;
      if (summary.isOwned || summary.isFollowed) counts.mine += 1;
      allEntries.push({ q, summary });
    }

    allEntries.sort((a, b) => {
      const rankDiff = (STATE_RANK[a.summary.status] ?? 3) - (STATE_RANK[b.summary.status] ?? 3);
      if (rankDiff !== 0) return rankDiff;
      const tsDiff = (b.summary.latestUpdatedAt || b.summary.latestCreatedAt) - (a.summary.latestUpdatedAt || a.summary.latestCreatedAt);
      if (tsDiff !== 0) return tsDiff;
      return String(a.q.id).localeCompare(String(b.q.id));
    });

    const filtered = allEntries
      .filter(({ summary }) => {
        if (safeSub === "pending") return summary.status === "pending";
        if (safeSub === "explained") return summary.status === "explained" || summary.status === "resolved";
        if (safeSub === "mine") return summary.isOwned || summary.isFollowed;
        return true;
      })
      .map(({ q }) => q);

    return {
      questions: filtered,
      counts,
      badgeCount: counts.pending,
      summariesByQId,
    };
  }

  function countUnreadNotifications(notifications) {
    if (!Array.isArray(notifications)) return 0;
    let count = 0;
    for (const n of notifications) {
      if (n && n.notifId && !Number(n.readAt)) count += 1;
    }
    return count;
  }

  function mergeNotifications(existing, incoming, limit = 40) {
    const prevList = Array.isArray(existing) ? existing : [];
    const nextList = Array.isArray(incoming) ? incoming : [];
    const seenIds = new Set(prevList.filter((n) => n && n.notifId).map((n) => n.notifId));
    const byId = new Map();
    for (const n of prevList) {
      if (n && n.notifId) byId.set(n.notifId, { ...n });
    }
    const newItems = [];
    for (const n of nextList) {
      if (!n || typeof n.notifId !== "string" || !n.notifId) continue;
      const copy = {
        notifId: n.notifId,
        qId: String(n.qId || ""),
        requestId: String(n.requestId || ""),
        eventType: n.eventType === "reply" ? "reply" : "note",
        actorName: String(n.actorName || "אנונימי"),
        actorEmoji: String(n.actorEmoji || "💬"),
        createdAt: Number(n.createdAt) || 0,
        readAt: Number(n.readAt) || 0,
      };
      if (!seenIds.has(copy.notifId) && !copy.readAt) {
        newItems.push(copy);
      }
      byId.set(copy.notifId, copy);
    }
    const list = Array.from(byId.values())
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
      .slice(0, Math.max(1, limit));
    newItems.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    return { list, newItems };
  }

  const api = {
    isValidHelpRequest,
    hasExplanationSince,
    getRequestDisplayState,
    getQuestionHelpSummary,
    getHelpPoolQuestions,
    countUnreadNotifications,
    mergeNotifications,
  };
  if (typeof module === "object" && module.exports) module.exports = api;
  if (typeof window === "object") window.ExamHelpRequests = api;
})();
