(function () {
  "use strict";

  function createEmptyIndex(totalCount) {
    return {
      topicById: new Map(),
      subjectByTopic: new Map(),
      topicsBySubject: new Map(),
      allTopics: [],
      questionIdsByTopic: new Map(),
      coverage: {
        classifiedCount: 0,
        totalCount: totalCount || 0,
        ratio: 0,
        exams: [],
      },
    };
  }

  function buildTopicIndex(payload, rawQuestionMap) {
    const totalCount = rawQuestionMap && typeof rawQuestionMap.size === "number" ? rawQuestionMap.size : 0;
    const index = createEmptyIndex(totalCount);
    const mapping = payload && payload.topicByQuestionId;
    if (
      !payload ||
      payload.cluster !== 2 ||
      !mapping ||
      typeof mapping !== "object" ||
      Array.isArray(mapping) ||
      !rawQuestionMap ||
      typeof rawQuestionMap.has !== "function"
    ) {
      return index;
    }

    const taxonomy =
      payload.taxonomy && typeof payload.taxonomy === "object" && !Array.isArray(payload.taxonomy)
        ? payload.taxonomy
        : {};

    for (const [subject, list] of Object.entries(taxonomy)) {
      if (!Array.isArray(list)) continue;
      const cleanList = [];
      for (const item of list) {
        if (typeof item !== "string") continue;
        const topic = item.trim();
        if (!topic || cleanList.includes(topic)) continue;
        cleanList.push(topic);
        if (!index.subjectByTopic.has(topic)) index.subjectByTopic.set(topic, subject);
      }
      index.topicsBySubject.set(subject, cleanList);
    }

    const coveredExams = new Set();
    for (const [questionId, rawTopic] of Object.entries(mapping)) {
      if (!rawQuestionMap.has(questionId) || typeof rawTopic !== "string") continue;
      const topic = rawTopic.trim();
      if (!topic) continue;

      const question = rawQuestionMap.get(questionId);
      const subject = (question && (question.subject || question.baseSubject)) || "";

      index.topicById.set(questionId, topic);
      if (!index.questionIdsByTopic.has(topic)) index.questionIdsByTopic.set(topic, []);
      index.questionIdsByTopic.get(topic).push(questionId);

      if (subject) {
        if (!index.topicsBySubject.has(subject)) index.topicsBySubject.set(subject, []);
        const subjTopics = index.topicsBySubject.get(subject);
        if (!subjTopics.includes(topic)) subjTopics.push(topic);
        if (!index.subjectByTopic.has(topic)) index.subjectByTopic.set(topic, subject);
      }
      if (question && question.exam) coveredExams.add(question.exam);
    }

    const seen = new Set();
    for (const list of index.topicsBySubject.values()) {
      for (const topic of list) {
        if (!seen.has(topic)) {
          seen.add(topic);
          index.allTopics.push(topic);
        }
      }
    }

    const classifiedCount = index.topicById.size;
    index.coverage = {
      classifiedCount,
      totalCount,
      ratio: totalCount > 0 ? classifiedCount / totalCount : 0,
      exams: Array.from(coveredExams).sort(),
    };

    return index;
  }

  function getTopicsForSubjects(index, selectedSubjects) {
    if (!index || !Array.isArray(index.allTopics)) return [];
    const subjects = selectedSubjects ? Array.from(selectedSubjects) : [];
    if (!subjects.length) return index.allTopics.slice();

    const result = [];
    const seen = new Set();
    for (const subject of subjects) {
      const list = index.topicsBySubject.get(subject) || [];
      for (const topic of list) {
        if (!seen.has(topic)) {
          seen.add(topic);
          result.push(topic);
        }
      }
    }
    return result;
  }

  function hydrateQuestionTopics(questions, index) {
    if (!Array.isArray(questions) || !index || !(index.topicById instanceof Map)) return 0;
    let count = 0;
    for (const q of questions) {
      if (!q || !q.id) continue;
      const mapped = index.topicById.get(q.id) || "";
      const topic = mapped || (typeof q.topic === "string" ? q.topic.trim() : "");
      q.topic = topic;
      if (topic) count += 1;
    }
    return count;
  }

  function applyTopicOverrides(index, questions, overrides) {
    if (!index || !(index.topicById instanceof Map) || !overrides || typeof overrides !== "object") {
      return 0;
    }
    const qById = new Map();
    if (Array.isArray(questions)) {
      for (const q of questions) {
        if (q && q.id) qById.set(q.id, q);
      }
    }

    let changed = 0;
    for (const [qId, ov] of Object.entries(overrides)) {
      if (!ov || typeof ov !== "object") continue;

      if (ov.hidden) {
        const oldTopic = index.topicById.get(qId) || "";
        if (oldTopic) {
          index.topicById.delete(qId);
          const oldIds = index.questionIdsByTopic.get(oldTopic);
          if (Array.isArray(oldIds)) {
            const nextIds = oldIds.filter((id) => id !== qId);
            if (nextIds.length > 0) index.questionIdsByTopic.set(oldTopic, nextIds);
            else index.questionIdsByTopic.delete(oldTopic);
          }
          changed += 1;
        }
        continue;
      }

      if (typeof ov.topic === "string") {
        const nextTopic = ov.topic.trim();
        const oldTopic = index.topicById.get(qId) || "";
        if (oldTopic !== nextTopic) {
          if (oldTopic) {
            index.topicById.delete(qId);
            const oldIds = index.questionIdsByTopic.get(oldTopic);
            if (Array.isArray(oldIds)) {
              const nextIds = oldIds.filter((id) => id !== qId);
              if (nextIds.length > 0) index.questionIdsByTopic.set(oldTopic, nextIds);
              else index.questionIdsByTopic.delete(oldTopic);
            }
          }
          if (nextTopic) {
            index.topicById.set(qId, nextTopic);
            if (!index.questionIdsByTopic.has(nextTopic)) index.questionIdsByTopic.set(nextTopic, []);
            const ids = index.questionIdsByTopic.get(nextTopic);
            if (!ids.includes(qId)) ids.push(qId);
          }
          changed += 1;
        }

        const qForClear = qById.get(qId);
        if (qForClear) qForClear.topic = nextTopic;

        if (nextTopic) {
          const q = qById.get(qId);
          const subject = (
            (typeof ov.subject === "string" && ov.subject.trim()) ||
            (q && (q.subject || q.baseSubject)) ||
            ""
          ).trim();
          if (subject) {
            if (!index.topicsBySubject.has(subject)) index.topicsBySubject.set(subject, []);
            const subjTopics = index.topicsBySubject.get(subject);
            if (!subjTopics.includes(nextTopic)) subjTopics.push(nextTopic);
            if (!index.subjectByTopic.has(nextTopic)) index.subjectByTopic.set(nextTopic, subject);
          }
          if (!index.allTopics.includes(nextTopic)) {
            index.allTopics.push(nextTopic);
          }
        }
      }
    }

    if (index.coverage) {
      index.coverage.classifiedCount = index.topicById.size;
      if (index.coverage.totalCount > 0) {
        index.coverage.ratio = index.coverage.classifiedCount / index.coverage.totalCount;
      }
    }
    return changed;
  }

  function registerCustomQuestionTopics(index, questions) {
    if (!index || !Array.isArray(questions)) return 0;
    let added = 0;
    for (const q of questions) {
      if (!q || !q.id) continue;
      const topic = typeof q.topic === "string" ? q.topic.trim() : "";
      if (!topic) continue;
      if (index.topicById.has(q.id)) continue;
      const subject = (q.subject || q.baseSubject || "").trim();
      index.topicById.set(q.id, topic);
      added += 1;
      if (!index.questionIdsByTopic.has(topic)) index.questionIdsByTopic.set(topic, []);
      const ids = index.questionIdsByTopic.get(topic);
      if (!ids.includes(q.id)) ids.push(q.id);
      if (subject) {
        if (!index.topicsBySubject.has(subject)) index.topicsBySubject.set(subject, []);
        const subjTopics = index.topicsBySubject.get(subject);
        if (!subjTopics.includes(topic)) subjTopics.push(topic);
        if (!index.subjectByTopic.has(topic)) index.subjectByTopic.set(topic, subject);
      }
      if (!index.allTopics.includes(topic)) {
        index.allTopics.push(topic);
      }
    }
    if (index.coverage) {
      index.coverage.classifiedCount = index.topicById.size;
      if (index.coverage.totalCount > 0) {
        index.coverage.ratio = index.coverage.classifiedCount / index.coverage.totalCount;
      }
    }
    return added;
  }

  const api = {
    buildTopicIndex,
    getTopicsForSubjects,
    hydrateQuestionTopics,
    applyTopicOverrides,
    registerCustomQuestionTopics,
  };
  if (typeof module === "object" && module.exports) module.exports = api;
  if (typeof window === "object") window.ExamTopics = api;
})();
