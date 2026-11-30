(function () {
  "use strict";

  function buildRecallIndex(payload, rawQuestionMap) {
    const index = new Map();
    const mapping = payload?.recallGroupIdByQuestionId;
    if (payload?.cluster !== 2 || !mapping || typeof mapping !== "object" || Array.isArray(mapping)) return index;

    const questionIdsByGroup = new Map();
    for (const [questionId, groupId] of Object.entries(mapping)) {
      if (!rawQuestionMap.has(questionId) || typeof groupId !== "string" || !groupId) continue;
      if (!questionIdsByGroup.has(groupId)) questionIdsByGroup.set(groupId, []);
      const questionIds = questionIdsByGroup.get(groupId);
      questionIds.push(questionId);
      index.set(questionId, questionIds);
    }
    return index;
  }

  function getRecallVariants(questionId, index, questionMap) {
    const source = questionMap.get(questionId);
    if (!source) return [];

    return (index.get(questionId) || [])
      .map((id) => questionMap.get(id))
      .filter((question) => question && question.exam !== source.exam)
      .sort((a, b) => a.examIndex - b.examIndex || a.num - b.num || a.id.localeCompare(b.id));
  }

  const api = { buildRecallIndex, getRecallVariants };
  if (typeof module === "object" && module.exports) module.exports = api;
  if (typeof window === "object") window.ExamRecallGroups = api;
})();
