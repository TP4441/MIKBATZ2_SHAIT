// @ts-check
(() => {
  "use strict";

  // Pure progression engine for daily goals and 12 clinical/study achievements.
  // Deterministically derived from existing synced progress & cat level so it
  // works offline, avoids farming, and requires zero D1 migrations.

  const DAY_MS = 86400000;
  const DAILY_GOAL_OPTIONS = [10, 20, 40, 60];
  const DEFAULT_DAILY_GOAL = 20;
  const GOAL_STORAGE_KEY = "med_exam_cluster2_daily_goal_v1";
  const SEEN_STORAGE_KEY = "med_exam_cluster2_seen_achievements_v1";

  const ACHIEVEMENTS = [
    { id: "first-step", title: "צעד ראשון", desc: "מענה על שאלה ראשונה", icon: "seed", target: 1 },
    { id: "streak-3", title: "נכנסים לקצב", desc: "רצף תרגול של 3 ימים", icon: "flame", target: 3 },
    { id: "streak-7", title: "שבוע ברזל", desc: "רצף תרגול של 7 ימים", icon: "shield", target: 7 },
    { id: "streak-14", title: "שגרה קלינית", desc: "רצף תרגול של 14 ימים", icon: "pulse", target: 14 },
    { id: "drill-10", title: "מתקן טעויות", desc: "סגירת 10 שאלות בתיקון טעויות (2/2)", icon: "target", target: 10 },
    { id: "drill-50", title: "אפס חורים", desc: "סגירת 50 שאלות בתיקון טעויות (2/2)", icon: "compass", target: 50 },
    { id: "sim-first", title: "טבילת אש", desc: "השלמת סימולציית מבחן ראשונה", icon: "timer", target: 1 },
    { id: "sim-ace", title: "מוכנות שיא", desc: "ציון 80%+ בסימולציה בת 30 שאלות ומעלה", icon: "trophy", target: 1 },
    { id: "subject-master", title: "מומחה מקצוע", desc: "מענה על 75%+ מהשאלות במקצוע בדיוק 75%+", icon: "medal", target: 1 },
    { id: "peer-pearl", title: "פנינה לקהילה", desc: "פרסום הערת קהילה מועילה ראשונה", icon: "message", target: 1 },
    { id: "cat-lvl-5", title: "מתמחה בכיר", desc: "הגעה לרמה 5 עם ד״ר חתול", icon: "star", target: 5 },
    { id: "cat-lvl-10", title: "פרופסור חתול", desc: "הגעה לרמה 10 עם ד״ר חתול", icon: "crown", target: 10 },
  ];

  // Crisp 1.75px stroke SVG icons matching the site's Dual-Surface icon set.
  const ACHIEVEMENT_ICON_PATHS = {
    seed: '<path d="M12 21V9"/><path d="M12 13c0-4 3-7 7-7 0 4-3 7-7 7Z"/><path d="M12 11c0-3.5-2.5-6-6-6 0 3.5 2.5 6 6 6Z"/>',
    flame: '<path d="M12 3c2.5 3.5 5 5.5 5 9a5 5 0 0 1-10 0c0-2 1-4 2.5-5.5.3 1.4 1.2 2.2 2 2.5-.2-2.2.1-4.3.5-6Z"/>',
    shield: '<path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3Z"/><path d="m9 12 2 2 4-4"/>',
    pulse: '<path d="M3 12h4l2.5-6 4 12 2.5-6H21"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
    compass: '<circle cx="12" cy="12" r="9"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>',
    timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5"/><path d="M9 2h6"/>',
    trophy: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
    medal: '<circle cx="12" cy="14" r="6"/><path d="M8.5 9 6 3h4l2 4 2-4h4l-2.5 6"/><path d="m10.5 14 1 1 2.2-2.2"/>',
    message: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M8 10h8"/>',
    star: '<polygon points="12 2.5 15.09 8.76 22 9.77 17 14.64 18.18 21.5 12 18.26 5.82 21.5 7 14.64 2 9.77 8.91 8.76 12 2.5"/>',
    crown: '<path d="M3 18h18l-2-10-4.5 4L12 6l-2.5 6L5 8l-2 10Z"/><path d="M4 21h16"/>',
  };

  function iconSvg(name, className = "ui-ico") {
    const path = ACHIEVEMENT_ICON_PATHS[name] || ACHIEVEMENT_ICON_PATHS.star;
    return `<svg class="${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
  }

  function normalizeGoal(value) {
    const n = Number(value);
    return DAILY_GOAL_OPTIONS.includes(n) ? n : DEFAULT_DAILY_GOAL;
  }

  function shiftDay(key, delta) {
    const ms = Date.parse(`${key}T00:00:00Z`);
    if (!Number.isFinite(ms)) return key;
    return new Date(ms + delta * DAY_MS).toISOString().slice(0, 10);
  }

  function answeredOn(dailyStats, key) {
    if (!dailyStats || typeof dailyStats !== "object") return 0;
    return Math.max(0, Math.floor(Number(dailyStats[key]?.answered) || 0));
  }

  function computeStreak(dailyStats, todayKey) {
    if (!todayKey || typeof todayKey !== "string") return 0;
    let key = answeredOn(dailyStats, todayKey) > 0 ? todayKey : shiftDay(todayKey, -1);
    let streak = 0;
    for (let i = 0; i < 3660; i += 1) {
      if (answeredOn(dailyStats, key) <= 0) break;
      streak += 1;
      key = shiftDay(key, -1);
    }
    return streak;
  }

  function computeDailyGoal(dailyStats, todayKey, goalInput = DEFAULT_DAILY_GOAL) {
    const goal = normalizeGoal(goalInput);
    const todayAnswered = answeredOn(dailyStats, todayKey);
    const remaining = Math.max(0, goal - todayAnswered);
    const pct = Math.min(100, Math.round((todayAnswered / goal) * 100));
    const completed = todayAnswered >= goal;
    const weekDays = [];
    let weekCompletedDays = 0;
    for (let back = 6; back >= 0; back -= 1) {
      const key = shiftDay(todayKey, -back);
      const answered = answeredOn(dailyStats, key);
      const done = answered >= goal;
      if (done) weekCompletedDays += 1;
      weekDays.push({ key, answered, completed: done });
    }
    return { goal, todayAnswered, remaining, pct, completed, weekCompletedDays, weekDays };
  }

  function countMasteredDrill(drillStreak) {
    if (!drillStreak || typeof drillStreak !== "object") return 0;
    let count = 0;
    for (const val of Object.values(drillStreak)) {
      if (Number(val) >= 2) count += 1;
    }
    return count;
  }

  function simEntryMetrics(entry) {
    if (!entry || typeof entry !== "object") return { total: 0, pct: 0 };
    const total = Number.isFinite(Number(entry.totalCount))
      ? Number(entry.totalCount)
      : Array.isArray(entry.questionIds)
        ? entry.questionIds.length
        : Array.isArray(entry.items)
          ? entry.items.length
          : 0;
    if (Number.isFinite(Number(entry.scorePct))) {
      return { total, pct: Number(entry.scorePct) };
    }
    const correct = Number.isFinite(Number(entry.correctCount)) ? Number(entry.correctCount) : 0;
    return { total, pct: total > 0 ? Math.round((correct / total) * 100) : 0 };
  }

  function hasMasteredSubject(subjectRows) {
    if (!Array.isArray(subjectRows)) return false;
    return subjectRows.some((row) => {
      if (!row || !row.total || row.total <= 0) return false;
      const coverage = row.answered / row.total;
      const accuracy = row.answered > 0 ? row.correct / row.answered : 0;
      return coverage >= 0.75 && accuracy >= 0.75;
    });
  }

  function countHelpfulNotes(localNotes, communityNotesCount) {
    if (Number.isFinite(Number(communityNotesCount)) && Number(communityNotesCount) > 0) {
      return Math.floor(Number(communityNotesCount));
    }
    if (!localNotes || typeof localNotes !== "object") return 0;
    let count = 0;
    for (const val of Object.values(localNotes)) {
      if (typeof val === "string" && val.trim().length > 0) count += 1;
    }
    return count;
  }

  /**
   * @param {object} input
   * @param {Record<string, any>} [input.attempts]
   * @param {Record<string, any>} [input.drillStreak]
   * @param {Record<string, any>} [input.dailyStats]
   * @param {string} [input.todayKey]
   * @param {Array<any>} [input.simHistory]
   * @param {Array<{total: number, answered: number, correct: number}>} [input.subjectRows]
   * @param {Record<string, string>} [input.localNotes]
   * @param {number} [input.notesCount]
   * @param {number} [input.catLevel]
   */
  function evaluateAchievements(input = {}) {
    const answeredCount = input.attempts && typeof input.attempts === "object"
      ? Object.keys(input.attempts).length
      : 0;
    const streak = computeStreak(input.dailyStats, input.todayKey || "");
    const drillMastered = countMasteredDrill(input.drillStreak);
    const simList = Array.isArray(input.simHistory) ? input.simHistory : [];
    const simCount = simList.length;
    const simAce = simList.some((entry) => {
      const m = simEntryMetrics(entry);
      return m.total >= 30 && m.pct >= 80;
    });
    const subjectMaster = hasMasteredSubject(input.subjectRows);
    const notesCount = countHelpfulNotes(input.localNotes, input.notesCount);
    const catLevel = Math.max(1, Math.floor(Number(input.catLevel) || 1));

    const currentById = {
      "first-step": answeredCount,
      "streak-3": streak,
      "streak-7": streak,
      "streak-14": streak,
      "drill-10": drillMastered,
      "drill-50": drillMastered,
      "sim-first": simCount,
      "sim-ace": simAce ? 1 : 0,
      "subject-master": subjectMaster ? 1 : 0,
      "peer-pearl": notesCount,
      "cat-lvl-5": catLevel,
      "cat-lvl-10": catLevel,
    };

    const items = ACHIEVEMENTS.map((def) => {
      const rawCurrent = Math.max(0, Number(currentById[def.id]) || 0);
      const unlocked = rawCurrent >= def.target;
      return {
        ...def,
        current: Math.min(rawCurrent, def.target),
        unlocked,
      };
    });
    const unlockedIds = items.filter((item) => item.unlocked).map((item) => item.id);
    return {
      items,
      unlockedIds,
      unlockedCount: unlockedIds.length,
      totalCount: items.length,
      byId: Object.fromEntries(items.map((item) => [item.id, item])),
    };
  }

  function diffNewAchievements(unlockedIds, seenIds) {
    const seen = new Set(Array.isArray(seenIds) ? seenIds : []);
    return (Array.isArray(unlockedIds) ? unlockedIds : []).filter((id) => !seen.has(id));
  }

  // ---- Browser localStorage helpers (never throw in offline/private mode) ----
  function readDailyGoal() {
    try {
      return normalizeGoal(localStorage.getItem(GOAL_STORAGE_KEY));
    } catch {
      return DEFAULT_DAILY_GOAL;
    }
  }

  function writeDailyGoal(goal) {
    const normalized = normalizeGoal(goal);
    try {
      localStorage.setItem(GOAL_STORAGE_KEY, String(normalized));
    } catch { /* storage blocked or full */ }
    return normalized;
  }

  function readSeenAchievements() {
    try {
      const parsed = JSON.parse(localStorage.getItem(SEEN_STORAGE_KEY) || "[]");
      return Array.isArray(parsed) ? parsed.filter((id) => typeof id === "string") : [];
    } catch {
      return [];
    }
  }

  function writeSeenAchievements(ids) {
    const valid = new Set(ACHIEVEMENTS.map((a) => a.id));
    const unique = [...new Set((Array.isArray(ids) ? ids : []).filter((id) => valid.has(id)))];
    try {
      localStorage.setItem(SEEN_STORAGE_KEY, JSON.stringify(unique));
    } catch { /* storage blocked or full */ }
    return unique;
  }

  function markAchievementsSeen(ids) {
    const current = readSeenAchievements();
    return writeSeenAchievements(current.concat(Array.isArray(ids) ? ids : []));
  }

  function peekNewAchievements(unlockedIds) {
    return diffNewAchievements(unlockedIds, readSeenAchievements());
  }

  const api = {
    DAILY_GOAL_OPTIONS,
    DEFAULT_DAILY_GOAL,
    GOAL_STORAGE_KEY,
    SEEN_STORAGE_KEY,
    ACHIEVEMENTS,
    iconSvg,
    normalizeGoal,
    computeStreak,
    computeDailyGoal,
    evaluateAchievements,
    diffNewAchievements,
    readDailyGoal,
    writeDailyGoal,
    readSeenAchievements,
    writeSeenAchievements,
    markAchievementsSeen,
    peekNewAchievements,
  };

  if (typeof module === "object" && module.exports) module.exports = api;
  if (typeof window === "object") /** @type {any} */ (window).CatProgression = api;
})();
