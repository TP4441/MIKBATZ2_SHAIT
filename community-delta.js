// Applies a partial community update (the `communityDelta` of /api/poll) to the
// data already on the device. A full payload replaces everything, so whatever is
// missing from it counts as deleted; a delta must never go through that path.
(function () {
  "use strict";

  const entries = (obj) => Object.entries(obj || {});

  function put(map, outer, inner, value) {
    if (value === null) {
      if (!map[outer]) return;
      delete map[outer][inner];
      if (Object.keys(map[outer]).length === 0) delete map[outer];
      return;
    }
    (map[outer] || (map[outer] = {}))[inner] = value;
  }

  // state: { notes, noteReplies, problems, problemFlags, overrides, helpRequests }, changed in place.
  // pending: edits that have not reached the server yet; they are kept.
  // rules: the same validity checks the app applies to a full payload.
  function apply(state, delta, pending, rules) {
    const {
      userId,
      noteQIds,
      replyOps,
      problemQIds,
      flagKeys,
      helpQIds,
      helpOwnedByQId,
      helpFollowIds,
    } = pending;
    const { hasNoteContent, isValidProblem, isValidHelpRequest } = rules;

    for (const [qId, byUser] of entries(delta.notes)) {
      for (const [uid, note] of entries(byUser)) {
        if (uid === userId && noteQIds.has(qId)) continue;
        put(state.notes, qId, uid, note && hasNoteContent(note) ? { ...note } : null);
      }
    }

    for (const [qId, byNoteUser] of entries(delta.noteReplies)) {
      for (const [noteUserId, list] of entries(byNoteUser)) {
        let next = [];
        if (state.notes[qId]?.[noteUserId]?.text?.trim()) {
          next = (list || [])
            .filter((r) => r && r.replyId && typeof r.text === "string" && r.text.trim())
            .map((r) => ({ ...r }));
          replyOps.forEach((op, replyId) => {
            if (op.qId !== qId || op.noteUserId !== noteUserId) return;
            const index = next.findIndex((r) => r.replyId === replyId);
            if (op.action === "delete") {
              if (index >= 0) next.splice(index, 1);
            } else if (op.reply) {
              if (index >= 0) next[index] = { ...op.reply };
              else next.push({ ...op.reply });
            }
          });
        }
        put(state.noteReplies, qId, noteUserId, next.length ? next : null);
      }
    }

    for (const [qId, byUser] of entries(delta.problems)) {
      for (const [uid, problem] of entries(byUser)) {
        if (uid === userId && problemQIds.has(qId)) continue;
        put(state.problems, qId, uid, problem && isValidProblem(problem) ? { ...problem } : null);
      }
    }

    for (const [qId, byProblemUser] of entries(delta.problemFlags)) {
      for (const [problemUserId, byFlagger] of entries(byProblemUser)) {
        const next = {};
        if (isValidProblem(state.problems[qId]?.[problemUserId])) {
          for (const [flagger, flag] of entries(byFlagger)) next[flagger] = { ...flag };
          if (flagKeys.has(`${qId}\0${problemUserId}`)) {
            const mine = state.problemFlags[qId]?.[problemUserId]?.[userId];
            if (mine) next[userId] = { ...mine };
            else delete next[userId];
          }
        }
        put(state.problemFlags, qId, problemUserId, Object.keys(next).length ? next : null);
      }
    }

    for (const [qId, override] of entries(delta.overrides)) {
      if (override === null) delete state.overrides[qId];
      else state.overrides[qId] = override;
    }

    if (state.helpRequests && delta.helpRequests) {
      for (const [qId, byReq] of entries(delta.helpRequests)) {
        for (const [reqId, req] of entries(byReq)) {
          if (helpQIds?.has(qId) && helpOwnedByQId?.[qId] === reqId) continue;
          const valid = req && (typeof isValidHelpRequest === "function" ? isValidHelpRequest(req) : true);
          if (!valid) {
            put(state.helpRequests, qId, reqId, null);
            continue;
          }
          const copy = { ...req };
          if (helpFollowIds?.has(reqId)) {
            const existing = state.helpRequests[qId]?.[reqId];
            if (existing && Number.isFinite(Number(existing.followerCount))) {
              copy.followerCount = Number(existing.followerCount);
            }
          }
          put(state.helpRequests, qId, reqId, copy);
        }
      }
    }
  }

  const api = { apply };
  if (typeof module === "object" && module.exports) module.exports = api;
  if (typeof window === "object") window.ExamCommunityDelta = api;
})();
