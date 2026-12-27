(() => {
  "use strict";

  const GOAL_CELEBRATED_KEY = "med_exam_cluster2_goal_celebrated_v1";
  const MAX_STORED_GOALS = 30;
  const STREAK_STEP = 5;
  const COALESCE_MS = 140;
  const MODAL_RETRY_MS = 350;
  const LOAD_WAIT_MS = 2500;
  const END_HOLD_MS = 400;
  const REDUCED_MOTION_DURATION_MS = 4500;

  // All 7 animations converted from the source archive into transparent animated WebP
  // (whisk uses only "מטרפה כל הכבוד - משודרג 2") with static posters for prefers-reduced-motion.
  const CELEBRATION_ITEMS = [
    {
      id: "olive",
      src: "assets/celebrations/olive.webp",
      poster: "assets/celebrations/olive-poster.webp",
      alt: "זית — עבודה יפה!",
      width: 440,
      height: 440,
      durationMs: 9240,
    },
    {
      id: "whisk-3",
      src: "assets/celebrations/whisk-3.webp",
      poster: "assets/celebrations/whisk-3-poster.webp",
      alt: "מטרפה — כל הכבוד!",
      width: 440,
      height: 409,
      durationMs: 10220,
    },
    {
      id: "colander",
      src: "assets/celebrations/colander.webp",
      poster: "assets/celebrations/colander-poster.webp",
      alt: "מסננת — אין עליך!",
      width: 371,
      height: 440,
      durationMs: 7000,
    },
    {
      id: "grapes",
      src: "assets/celebrations/grapes.webp",
      poster: "assets/celebrations/grapes-poster.webp",
      alt: "ענבים — קטלת אותם!",
      width: 440,
      height: 385,
      durationMs: 6600,
    },
    {
      id: "samson",
      src: "assets/celebrations/samson.webp",
      poster: "assets/celebrations/samson-poster.webp",
      alt: "שמשון — אתה תותח!",
      width: 440,
      height: 440,
      durationMs: 6440,
    },
    {
      id: "apple",
      src: "assets/celebrations/apple.webp",
      poster: "assets/celebrations/apple-poster.webp",
      alt: "תפוח — עבודה טובה!",
      width: 440,
      height: 330,
      durationMs: 5760,
    },
    {
      id: "eliyahu-grapes",
      src: "assets/celebrations/eliyahu-grapes.webp",
      poster: "assets/celebrations/eliyahu-grapes-poster.webp",
      alt: "אליהו ענבים — מקום של כבוד!",
      width: 440,
      height: 330,
      durationMs: 11600,
    },
  ];

  // ---------- Pure helpers (unit-tested in tests/celebration.test.cjs) ----------

  function pickNextItem(items, lastId = "", rng = Math.random) {
    const list = Array.isArray(items) && items.length ? items : CELEBRATION_ITEMS;
    if (list.length === 1) return list[0];
    const pool = lastId ? list.filter((item) => item.id !== lastId) : list;
    const active = pool.length ? pool : list;
    const r = Number(rng());
    const clamped = Number.isFinite(r) ? Math.min(0.999999999, Math.max(0, r)) : 0;
    return active[Math.floor(clamped * active.length)];
  }

  function goalToken(dateKey, goal) {
    const d = String(dateKey || "").trim();
    const g = Math.max(1, Math.floor(Number(goal) || 0));
    return d && g ? `${d}:${g}` : "";
  }

  function isStreakMilestone(streak) {
    const n = Number(streak);
    return Number.isInteger(n) && n >= STREAK_STEP && n % STREAK_STEP === 0;
  }

  function mergePendingEvents(events) {
    const merged = { dailyGoal: null, levelUp: null };
    for (const evt of Array.isArray(events) ? events : []) {
      if (!evt || typeof evt !== "object") continue;
      if (evt.reason === "daily-goal") {
        const goal = Math.max(1, Math.floor(Number(evt.goal) || 0));
        const todayAnswered = Math.max(goal, Math.floor(Number(evt.todayAnswered) || goal));
        merged.dailyGoal = { goal, todayAnswered };
      } else if (evt.reason === "level-up") {
        const level = Math.max(1, Math.floor(Number(evt.level) || 1));
        if (!merged.levelUp || level > merged.levelUp.level) {
          merged.levelUp = { level };
        }
      } else if (evt.reason === "streak" && isStreakMilestone(evt.streak)) {
        const count = Number(evt.streak);
        if (!merged.streak || count > merged.streak.count) {
          merged.streak = { count };
        }
      }
    }
    return merged;
  }

  function formatAnnouncement(merged) {
    const hasGoal = Boolean(merged?.dailyGoal);
    const hasLevel = Boolean(merged?.levelUp);
    const hasStreak = Boolean(merged?.streak);
    if (hasGoal && hasLevel && hasStreak) {
      return `יעד יומי הושלם, עלית לרמה ${merged.levelUp.level} ורצף של ${merged.streak.count} תשובות נכונות!`;
    }
    if (hasGoal && hasLevel) {
      return `יעד יומי הושלם ועלית לרמה ${merged.levelUp.level}!`;
    }
    if (hasGoal && hasStreak) {
      return `יעד יומי הושלם ורצף של ${merged.streak.count} תשובות נכונות!`;
    }
    if (hasLevel && hasStreak) {
      return `עלית לרמה ${merged.levelUp.level} ורצף של ${merged.streak.count} תשובות נכונות!`;
    }
    if (hasLevel) {
      return `עלית לרמה ${merged.levelUp.level}!`;
    }
    if (hasGoal) {
      return `יעד יומי הושלם! ${merged.dailyGoal.todayAnswered} מתוך ${merged.dailyGoal.goal} שאלות`;
    }
    if (hasStreak) {
      return `רצף של ${merged.streak.count} תשובות נכונות!`;
    }
    return "כל הכבוד!";
  }

  function readGoalTokens(storage) {
    const store = storage || (typeof localStorage !== "undefined" ? localStorage : null);
    if (!store) return [];
    try {
      const parsed = JSON.parse(store.getItem(GOAL_CELEBRATED_KEY) || "[]");
      return Array.isArray(parsed) ? parsed.filter((x) => typeof x === "string") : [];
    } catch {
      return [];
    }
  }

  function hasCelebratedDailyGoal(dateKey, goal, storage) {
    const token = goalToken(dateKey, goal);
    if (!token) return false;
    return readGoalTokens(storage).includes(token);
  }

  function markDailyGoalCelebrated(dateKey, goal, storage) {
    const token = goalToken(dateKey, goal);
    if (!token) return false;
    const store = storage || (typeof localStorage !== "undefined" ? localStorage : null);
    if (!store) return false;
    try {
      const list = readGoalTokens(store).filter((x) => x !== token);
      list.push(token);
      store.setItem(GOAL_CELEBRATED_KEY, JSON.stringify(list.slice(-MAX_STORED_GOALS)));
      return true;
    } catch {
      return false;
    }
  }

  // ---------- Browser overlay runtime ----------

  let overlayEl = null;
  let figureEl = null;
  let imgEl = null;
  let captionEl = null;
  let closeBtnEl = null;
  let liveEl = null;
  let lastShownId = "";
  let preloadedItem = null;
  let pendingBatch = [];
  let coalesceTimer = null;
  let modalRetryTimer = null;
  let dismissTimer = null;
  let activeMerged = null;
  let activeShowing = false;
  let queuedMerged = [];
  let pausedByInteraction = false;
  let remainingMs = 0;
  let timerStartedAt = 0;
  let supportsDisplayTransition;
  let priorFocusEl = null;

  function prefersReducedMotion() {
    try {
      return Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);
    } catch {
      return false;
    }
  }

  function hasNativePopover() {
    return typeof HTMLElement !== "undefined" && Object.hasOwn(HTMLElement.prototype, "popover");
  }

  function canTransitionDisplay() {
    if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
    if (!window.CSS?.supports?.("transition-behavior", "allow-discrete") || !document.body) {
      return false;
    }
    const probe = document.createElement("div");
    probe.style.cssText = "transition: display 1s allow-discrete !important; display: block;";
    document.body.appendChild(probe);
    getComputedStyle(probe).display;
    probe.style.display = "none";
    supportsDisplayTransition = getComputedStyle(probe).display === "block";
    probe.remove();
    return supportsDisplayTransition;
  }

  function supportsTopLayerExit() {
    return Boolean(window.CSS?.supports?.("overlay", "auto") && canTransitionDisplay());
  }

  function isAnyModalOpen() {
    if (typeof document === "undefined") return false;
    if (document.querySelector("dialog[open]")) return true;
    if (document.querySelector(".modal-overlay:not(.hidden), .palette-overlay:not(.hidden)")) return true;
    const tour = document.getElementById("tourLayer");
    if (tour && !tour.classList.contains("hidden") && tour.getAttribute("aria-hidden") !== "true") return true;
    return false;
  }

  function announce(text) {
    if (!text || typeof document === "undefined") return;
    if (typeof document.body?.ariaNotify === "function") {
      try {
        document.body.ariaNotify(text);
        return;
      } catch {
        /* fallback to live region below */
      }
    }
    if (liveEl) {
      liveEl.textContent = "";
      window.setTimeout(() => {
        if (liveEl) liveEl.textContent = text;
      }, 20);
    }
  }

  function isStreakOnlyBlocked() {
    if (typeof document === "undefined") return false;
    return Boolean(
      document.body?.classList?.contains("focus-study") ||
      document.body?.classList?.contains("exam-focus-mode")
    );
  }

  function isMergedBlocked(merged) {
    return Boolean(merged?.streak && !merged.dailyGoal && !merged.levelUp && isStreakOnlyBlocked());
  }

  function fillCaptionDom(container, merged) {
    container.textContent = "";
    const addText = (txt) => container.appendChild(document.createTextNode(txt));
    const addBdiLtr = (txt) => {
      const bdi = document.createElement("bdi");
      bdi.dir = "ltr";
      bdi.textContent = txt;
      container.appendChild(bdi);
    };

    const parts = [];
    if (merged?.dailyGoal) parts.push("יעד יומי הושלם");
    if (merged?.levelUp) parts.push(`עלית לרמה ${merged.levelUp.level}`);
    if (merged?.streak) parts.push(`רצף של ${merged.streak.count}`);

    if (parts.length >= 2) {
      addText(`${parts.join(" · ")}!`);
    } else if (merged?.levelUp) {
      addText(`עלית לרמה ${merged.levelUp.level}!`);
    } else if (merged?.dailyGoal) {
      addText("יעד יומי הושלם! (");
      addBdiLtr(`${merged.dailyGoal.todayAnswered}/${merged.dailyGoal.goal}`);
      addText(")");
    } else if (merged?.streak) {
      addText(`רצף של ${merged.streak.count} תשובות נכונות!`);
    } else {
      addText("כל הכבוד!");
    }
  }

  function clearDismissTimer() {
    if (dismissTimer) {
      clearTimeout(dismissTimer);
      dismissTimer = null;
    }
  }

  function scheduleDismiss(ms) {
    clearDismissTimer();
    remainingMs = Math.max(800, Number(ms) || 4000);
    timerStartedAt = Date.now();
    if (pausedByInteraction) return;
    dismissTimer = setTimeout(() => {
      dismissTimer = null;
      void dismiss();
    }, remainingMs);
  }

  function pauseDismiss() {
    if (!activeShowing || pausedByInteraction) return;
    pausedByInteraction = true;
    if (dismissTimer) {
      const elapsed = Date.now() - timerStartedAt;
      remainingMs = Math.max(1200, remainingMs - elapsed);
      clearDismissTimer();
    }
  }

  function resumeDismiss() {
    if (!activeShowing || !pausedByInteraction) return;
    pausedByInteraction = false;
    scheduleDismiss(remainingMs);
  }

  function ensureDom() {
    if (overlayEl || typeof document === "undefined" || !document.body) return;

    liveEl = document.createElement("div");
    liveEl.id = "celebrationLive";
    liveEl.className = "sr-only";
    liveEl.setAttribute("aria-live", "polite");
    liveEl.setAttribute("aria-atomic", "true");
    document.body.appendChild(liveEl);

    overlayEl = document.createElement("div");
    overlayEl.id = "celebrationOverlay";
    overlayEl.className = "celebration-overlay";
    overlayEl.setAttribute("popover", "manual");
    overlayEl.setAttribute("role", "region");
    overlayEl.setAttribute("aria-label", "חגיגת הישג");

    figureEl = document.createElement("figure");
    figureEl.className = "celebration-figure";

    imgEl = document.createElement("img");
    imgEl.className = "celebration-img";
    imgEl.decoding = "async";
    imgEl.draggable = false;
    imgEl.addEventListener("click", () => {
      void dismiss();
    });

    const pill = document.createElement("figcaption");
    pill.className = "celebration-pill";

    captionEl = document.createElement("span");
    captionEl.className = "celebration-pill-text";

    closeBtnEl = document.createElement("button");
    closeBtnEl.type = "button";
    closeBtnEl.className = "celebration-close";
    closeBtnEl.setAttribute("aria-label", "סגור חגיגה");
    closeBtnEl.title = "סגור (Esc)";
    closeBtnEl.textContent = "×";
    closeBtnEl.addEventListener("click", (e) => {
      e.stopPropagation();
      void dismiss();
    });

    pill.append(captionEl, closeBtnEl);
    figureEl.append(imgEl, pill);
    overlayEl.appendChild(figureEl);
    document.body.appendChild(overlayEl);

    figureEl.addEventListener("pointerenter", pauseDismiss);
    figureEl.addEventListener("pointerleave", resumeDismiss);
    figureEl.addEventListener("focusin", () => {
      if (!priorFocusEl && document.activeElement && !overlayEl.contains(document.activeElement)) {
        priorFocusEl = document.activeElement;
      }
      pauseDismiss();
    });
    figureEl.addEventListener("focusout", (e) => {
      if (!figureEl.contains(e.relatedTarget)) resumeDismiss();
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && activeShowing && !isAnyModalOpen()) {
        e.stopPropagation();
        void dismiss();
      }
    });
  }

  function openOverlayElement() {
    if (!overlayEl) return;
    overlayEl.removeAttribute("data-closing");
    if (hasNativePopover()) {
      try {
        if (!overlayEl.matches(":popover-open")) overlayEl.showPopover();
      } catch {
        overlayEl.classList.add("is-open");
      }
    } else {
      overlayEl.classList.add("is-open");
    }
  }

  async function closeOverlayElement() {
    if (!overlayEl) return;
    const useNative = hasNativePopover();
    const isCurrentlyOpen = useNative
      ? (() => {
          try {
            return overlayEl.matches(":popover-open");
          } catch {
            return overlayEl.classList.contains("is-open");
          }
        })()
      : overlayEl.classList.contains("is-open");

    if (!isCurrentlyOpen) return;

    if (!supportsTopLayerExit()) {
      overlayEl.setAttribute("data-closing", "");
      const animations = typeof overlayEl.getAnimations === "function"
        ? overlayEl.getAnimations({ subtree: true })
        : [];
      if (animations.length > 0) {
        await Promise.race([
          Promise.allSettled(animations.map((a) => a.finished)),
          new Promise((r) => setTimeout(r, 450)),
        ]);
      }
      if (!overlayEl.hasAttribute("data-closing")) return;
      overlayEl.removeAttribute("data-closing");
    }

    if (useNative) {
      try {
        overlayEl.hidePopover();
      } catch {
        overlayEl.classList.remove("is-open");
      }
    } else {
      overlayEl.classList.remove("is-open");
    }
  }

  function loadImageAsset(src) {
    return new Promise((resolve) => {
      let settled = false;
      const done = (ok) => {
        if (settled) return;
        settled = true;
        resolve(ok);
      };
      const probe = new Image();
      probe.onload = () => done(true);
      probe.onerror = () => done(false);
      probe.src = src;
      setTimeout(() => done(true), LOAD_WAIT_MS);
    });
  }

  function pickAndConsumeNext() {
    const item = preloadedItem && preloadedItem.id !== lastShownId
      ? preloadedItem
      : pickNextItem(CELEBRATION_ITEMS, lastShownId);
    preloadedItem = null;
    return item;
  }

  function preloadNext() {
    if (typeof Image === "undefined") return null;
    if (!preloadedItem || preloadedItem.id === lastShownId) {
      preloadedItem = pickNextItem(CELEBRATION_ITEMS, lastShownId);
    }
    const reduced = prefersReducedMotion();
    const img = new Image();
    img.src = reduced ? preloadedItem.poster : preloadedItem.src;
    return preloadedItem;
  }

  async function presentMerged(merged, forcedItem = null) {
    if (isMergedBlocked(merged)) return;
    ensureDom();
    if (!overlayEl || !imgEl || !captionEl) return;
    if (isAnyModalOpen()) {
      queuedMerged.unshift(merged);
      scheduleModalRetry();
      return;
    }

    const item = forcedItem || pickAndConsumeNext();
    lastShownId = item.id;
    const reduced = prefersReducedMotion();
    const targetSrc = reduced ? item.poster : item.src;

    activeShowing = true;
    activeMerged = merged;
    pausedByInteraction = false;

    // Warm the asset before revealing so the animation starts cleanly at frame 0.
    await loadImageAsset(targetSrc);
    if (!activeShowing || activeMerged !== merged) return;
    if (isMergedBlocked(merged)) {
      activeShowing = false;
      activeMerged = null;
      return;
    }
    if (isAnyModalOpen()) {
      activeShowing = false;
      activeMerged = null;
      queuedMerged.unshift(merged);
      scheduleModalRetry();
      return;
    }

    // Add cache-safe restart queryless reset by clearing src first only if identical.
    if (imgEl.getAttribute("src") === targetSrc) imgEl.removeAttribute("src");
    imgEl.src = targetSrc;
    imgEl.alt = item.alt;
    imgEl.width = item.width;
    imgEl.height = item.height;
    fillCaptionDom(captionEl, merged);

    priorFocusEl = null;
    openOverlayElement();
    announce(formatAnnouncement(merged));

    const playMs = reduced
      ? REDUCED_MOTION_DURATION_MS
      : Math.max(4000, item.durationMs + END_HOLD_MS);
    scheduleDismiss(playMs);
  }

  function scheduleModalRetry() {
    if (modalRetryTimer) return;
    modalRetryTimer = setTimeout(() => {
      modalRetryTimer = null;
      if (activeShowing || !queuedMerged.length) return;
      if (isAnyModalOpen()) {
        scheduleModalRetry();
        return;
      }
      const next = queuedMerged.shift();
      void presentMerged(next);
    }, MODAL_RETRY_MS);
  }

  function flushPendingBatch() {
    coalesceTimer = null;
    if (!pendingBatch.length) return;
    const batch = pendingBatch.splice(0);
    const merged = mergePendingEvents(batch);
    if (!merged.dailyGoal && !merged.levelUp && !merged.streak) return;
    if (isMergedBlocked(merged)) return;

    if (activeShowing) {
      queuedMerged.push(merged);
      return;
    }
    if (isAnyModalOpen()) {
      queuedMerged.push(merged);
      scheduleModalRetry();
      return;
    }
    void presentMerged(merged);
  }

  function trigger(event) {
    if (!event || typeof event !== "object") return;
    if (event.reason === "streak") {
      if (!isStreakMilestone(event.streak)) return;
    } else if (event.reason !== "daily-goal" && event.reason !== "level-up") {
      return;
    }
    pendingBatch.push(event);
    if (!coalesceTimer) {
      coalesceTimer = setTimeout(flushPendingBatch, COALESCE_MS);
    }
  }

  async function dismiss() {
    if (!activeShowing && !overlayEl) return;
    clearDismissTimer();
    const finished = activeMerged;
    const hadFocusInside = Boolean(overlayEl && overlayEl.contains(document.activeElement));
    activeShowing = false;
    activeMerged = null;
    pausedByInteraction = false;

    await closeOverlayElement();
    if (imgEl) imgEl.removeAttribute("src");

    if (hadFocusInside && priorFocusEl && typeof priorFocusEl.focus === "function") {
      try {
        priorFocusEl.focus({ preventScroll: true });
      } catch {
        /* ignore detached target */
      }
    }
    priorFocusEl = null;

    if (finished && typeof document !== "undefined") {
      document.dispatchEvent(new CustomEvent("celebration-ended", {
        detail: {
          hadDailyGoal: Boolean(finished.dailyGoal),
          hadLevelUp: Boolean(finished.levelUp),
          hadStreak: Boolean(finished.streak),
          level: finished.levelUp?.level || 0,
          streak: finished.streak?.count || 0,
        },
      }));
    }

    while (queuedMerged.length) {
      const next = queuedMerged.shift();
      if (isMergedBlocked(next)) continue;
      if (isAnyModalOpen()) {
        queuedMerged.unshift(next);
        scheduleModalRetry();
      } else {
        void presentMerged(next);
      }
      break;
    }
  }

  function demoShow(itemId, options = {}) {
    const forced = itemId ? CELEBRATION_ITEMS.find((x) => x.id === itemId) || null : null;
    const evt = options.reason === "level-up"
      ? { reason: "level-up", level: options.level || 5 }
      : options.reason === "streak"
      ? { reason: "streak", streak: options.streak || STREAK_STEP }
      : { reason: "daily-goal", goal: options.goal || 20, todayAnswered: options.todayAnswered || 20 };
    const merged = mergePendingEvents([evt]);
    clearDismissTimer();
    activeShowing = false;
    activeMerged = null;
    void presentMerged(merged, forced);
  }

  const api = {
    GOAL_CELEBRATED_KEY,
    STREAK_STEP,
    CELEBRATION_ITEMS,
    pickNextItem,
    goalToken,
    isStreakMilestone,
    mergePendingEvents,
    formatAnnouncement,
    hasCelebratedDailyGoal,
    markDailyGoalCelebrated,
    preloadNext,
    trigger,
    dismiss,
    demoShow,
    isOpen: () => activeShowing,
    isBusy: () => Boolean(activeShowing || pendingBatch.length || queuedMerged.length),
  };

  if (typeof module === "object" && module.exports) module.exports = api;
  if (typeof window === "object") /** @type {any} */ (window).MikbatzCelebration = api;
})();
