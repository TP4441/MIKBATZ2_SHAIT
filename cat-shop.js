(() => {
  "use strict";
  // Dr. Cat points + cosmetics shop. Points/ownership are local; stage B
  // syncs only the equipped outfit + level to the Worker for users who
  // opted in to the public cat area (see cat-area.js).
  // Points: correct answer 2, wrong answer 1, community note 5,
  // uploaded question 10. Anti-farming: first answer per question per day,
  // notes capped at 3 rewarded/day (min length, not editing), uploads
  // capped at 5 rewarded/day. State lives in localStorage only.
  // History: answers, notes and uploads that already exist for the user (made
  // before the shop, in a simulation, or on another device) are credited once
  // each. state.credited remembers what was counted, so nothing counts twice.
  // Loaded lazily together with cat-cosmetics.js (lazy-loader "cat").

  const STORAGE_KEY = "med_exam_cluster2_cat_v1";
  const QUEUE_KEY = "med_exam_cluster2_cat_queue_v1";
  const POINTS = { "answer-correct": 2, "answer-wrong": 1, note: 5, upload: 10 };
  const DAILY_CAPS = { note: 3, upload: 5 };
  const NOTE_MIN_LENGTH = 20;
  const DEFAULT_EQUIPPED = {
    hat: "hat-none", glasses: "glasses-none", shirt: "shirt-none",
    pants: "pants-none", coat: "coat-none", shoes: "shoes-none",
    item: "item-none", bg: "bg-clinic", fx: "fx-none", color: "color-orange",
  };
  const FREE_COLORS = ["color-black", "color-white"];
  // When the update that undressed those cats went live. Older cats get the
  // clothes back; cats born later stay undressed.
  const UNDRESSED_AT = Date.parse("2026-12-22T12:10:00Z");
  // Free clothes. Until version 2 they were the default outfit.
  const FREE_CLOTHES = {
    shirt: "shirt-tee", pants: "pants-jeans", coat: "coat-white", shoes: "shoes-sneakers",
  };
  const STATE_VERSION = 2;
  // Level curve on lifetime points: fast start (level 2 after one good
  // session, ~50 pts), then gradually slower. Cumulative thresholds:
  // L1 0, L2 50, L3 150, L4 300, L5 550, L6 900, L7 1400, L8 2100,
  // L9 3000, L10 4200; beyond that +1500 per level.
  const LEVEL_THRESHOLDS = [0, 50, 150, 300, 550, 900, 1400, 2100, 3000, 4200];
  function levelForLifetime(lifetime) {
    const pts = Math.max(0, Math.floor(lifetime || 0));
    let level = 1;
    for (let i = 1; i < LEVEL_THRESHOLDS.length; i += 1) {
      if (pts >= LEVEL_THRESHOLDS[i]) level = i + 1;
    }
    if (pts >= LEVEL_THRESHOLDS[LEVEL_THRESHOLDS.length - 1]) {
      level = LEVEL_THRESHOLDS.length +
        Math.floor((pts - LEVEL_THRESHOLDS[LEVEL_THRESHOLDS.length - 1]) / 1500);
    }
    const currentAt = level <= LEVEL_THRESHOLDS.length
      ? LEVEL_THRESHOLDS[level - 1]
      : LEVEL_THRESHOLDS[LEVEL_THRESHOLDS.length - 1] + (level - LEVEL_THRESHOLDS.length) * 1500;
    const nextAt = level < LEVEL_THRESHOLDS.length
      ? LEVEL_THRESHOLDS[level]
      : LEVEL_THRESHOLDS[LEVEL_THRESHOLDS.length - 1] + (level - LEVEL_THRESHOLDS.length + 1) * 1500;
    return { level, currentAt, nextAt, intoLevel: pts - currentAt, levelSpan: nextAt - currentAt };
  }
  const DEFAULT_OWNED = [...Object.values(DEFAULT_EQUIPPED), ...Object.values(FREE_CLOTHES), ...FREE_COLORS];
  const RARITY_LABELS = { default: "ברירת מחדל", common: "רגיל", rare: "נדיר", epic: "אפי", legendary: "אגדי" };
  const ACTION_LABELS = {
    "answer-correct": "מענה נכון", "answer-wrong": "מענה", note: "הערה לקהילה", upload: "העלאת שאלה",
    history: "פעילות שכבר עשית", admin: "עדכון של מנהל האתר",
  };

  function todayKey(now = new Date()) {
    const pad = (n) => String(n).padStart(2, "0");
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  }

  function defaultState() {
    return {
      version: STATE_VERSION,
      points: 0,
      lifetime: 0,
      owned: [...DEFAULT_OWNED],
      equipped: { ...DEFAULT_EQUIPPED },
      outfitRestored: false,
      rewarded: { day: todayKey(), answers: {}, notes: 0, uploads: 0 },
      log: [],
      credited: { answers: {}, notes: {}, uploads: {}, unknownUploads: 0 },
      uploadsChecked: {}, // userId -> true once their uploads were fetched
      // Opt-in is stored per identity, so another identity linked on this
      // device is never published by someone else's consent.
      publicUsers: {},
      pendingRemovals: {}, // userId -> true until the server confirms removal
      adminApplied: {}, // userId -> total of admin corrections already applied here
    };
  }

  function normalizeState(raw) {
    const state = defaultState();
    if (!raw || typeof raw !== "object") return state;
    if (Number.isFinite(raw.points)) state.points = Math.max(0, Math.floor(raw.points));
    if (Number.isFinite(raw.lifetime)) state.lifetime = Math.max(state.points, Math.floor(raw.lifetime));
    if (Array.isArray(raw.owned)) {
      state.owned = [...new Set([...DEFAULT_OWNED, ...raw.owned.filter((id) => typeof id === "string")])];
    }
    if (raw.equipped && typeof raw.equipped === "object") {
      for (const slot of Object.keys(DEFAULT_EQUIPPED)) {
        const id = raw.equipped[slot];
        if (typeof id !== "string" || !state.owned.includes(id)) continue;
        state.equipped[slot] = id;
      }
    }
    if (raw.rewarded && typeof raw.rewarded === "object") {
      state.rewarded = {
        day: typeof raw.rewarded.day === "string" ? raw.rewarded.day : todayKey(),
        answers: raw.rewarded.answers && typeof raw.rewarded.answers === "object" ? raw.rewarded.answers : {},
        notes: Number.isFinite(raw.rewarded.notes) ? raw.rewarded.notes : 0,
        uploads: Number.isFinite(raw.rewarded.uploads) ? raw.rewarded.uploads : 0,
      };
    }
    if (Array.isArray(raw.log)) state.log = raw.log.slice(-50);
    if (raw.credited && typeof raw.credited === "object") {
      state.credited = {
        answers: flagMap(raw.credited.answers),
        notes: flagMap(raw.credited.notes),
        uploads: flagMap(raw.credited.uploads),
        unknownUploads: Math.max(0, Math.floor(Number(raw.credited.unknownUploads) || 0)),
      };
    } else {
      seedCreditedFromLiveAwards(state);
    }
    state.uploadsChecked = flagMap(raw.uploadsChecked);
    state.publicUsers = flagMap(raw.publicUsers);
    state.pendingRemovals = flagMap(raw.pendingRemovals);
    if (raw.adminApplied && typeof raw.adminApplied === "object" && !Array.isArray(raw.adminApplied)) {
      for (const [userId, total] of Object.entries(raw.adminApplied)) {
        if (Number.isInteger(total)) state.adminApplied[userId] = total;
      }
    }
    // Saved by the first release, or with points earned in its time.
    if (raw.outfitRestored === true) state.outfitRestored = true;
    else if (!(raw.version >= 2) || state.log.some((entry) => entry?.ts < UNDRESSED_AT)) {
      restoreOriginalOutfit(state);
    }
    return state;
  }

  // Dresses the empty slots in the original clothes, once: afterwards the
  // owner can take them off and they stay off.
  function restoreOriginalOutfit(state) {
    if (state.outfitRestored) return false;
    for (const [slot, id] of Object.entries(FREE_CLOTHES)) {
      if (state.equipped[slot] === DEFAULT_EQUIPPED[slot]) state.equipped[slot] = id;
    }
    state.outfitRestored = true;
    return true;
  }

  function flagMap(raw) {
    const out = {};
    if (raw && typeof raw === "object" && !Array.isArray(raw)) {
      for (const [key, value] of Object.entries(raw)) if (value === true) out[key] = true;
    }
    return out;
  }

  // A state saved before history crediting: what it already paid for is in the
  // daily record and the log. Uploads were logged without their server id, so
  // only their number is known.
  function seedCreditedFromLiveAwards(state) {
    const { credited } = state;
    for (const key of Object.keys(state.rewarded.answers)) {
      if (key.startsWith("note:")) credited.notes[key.slice(5)] = true;
      else credited.answers[key] = true;
    }
    let loggedUploads = 0;
    for (const entry of state.log) {
      if (!entry?.ref) continue;
      if (entry.action === "answer-correct" || entry.action === "answer-wrong") credited.answers[entry.ref] = true;
      if (entry.action === "note") credited.notes[entry.ref] = true;
      if (entry.action === "upload") loggedUploads += 1;
    }
    credited.unknownUploads = Math.max(loggedUploads, state.rewarded.uploads);
  }

  // Credits activity that exists but was never counted (unit-tested, pure).
  // activity: { attempts: {qId: {isCorrect, ts}}, notes: {qId: textLength}, uploads: [id] }
  function creditHistoryInState(state, activity, now = new Date()) {
    const { credited } = state;
    const result = { points: 0, answers: 0, notes: 0, uploads: 0 };
    const today = todayKey(now);
    rollDay(state, today);
    for (const [qId, attempt] of Object.entries(activity?.attempts || {})) {
      if (!attempt || typeof attempt !== "object" || credited.answers[qId]) continue;
      credited.answers[qId] = true;
      // Answered today: the same question must not pay again today.
      if (attempt.ts && todayKey(new Date(attempt.ts)) === today) state.rewarded.answers[qId] = true;
      result.answers += 1;
      result.points += POINTS[attempt.isCorrect ? "answer-correct" : "answer-wrong"];
    }
    for (const [qId, textLength] of Object.entries(activity?.notes || {})) {
      if (credited.notes[qId] || !(textLength >= NOTE_MIN_LENGTH)) continue;
      credited.notes[qId] = true;
      result.notes += 1;
      result.points += POINTS.note;
    }
    for (const id of activity?.uploads || []) {
      if (!id || credited.uploads[id]) continue;
      credited.uploads[id] = true;
      if (credited.unknownUploads > 0) {
        credited.unknownUploads -= 1; // already paid when it was uploaded
        continue;
      }
      result.uploads += 1;
      result.points += POINTS.upload;
    }
    if (result.points > 0) {
      state.points += result.points;
      state.lifetime += result.points;
      pushLog(state, {
        ts: now.getTime(), action: "history", ref: "", pts: result.points,
        answers: result.answers, notes: result.notes, uploads: result.uploads,
      });
    }
    return result;
  }

  function rollDay(state, day) {
    if (state.rewarded.day !== day) state.rewarded = { day, answers: {}, notes: 0, uploads: 0 };
  }

  function pushLog(state, entry) {
    state.log.push(entry);
    if (state.log.length > 50) state.log = state.log.slice(-50);
  }

  function isPublicFor(state, userId) {
    return Boolean(userId) && state.publicUsers[userId] === true;
  }

  function setPublicInState(state, userId, enabled) {
    if (!userId) return false;
    if (enabled) {
      state.publicUsers[userId] = true;
      delete state.pendingRemovals[userId];
    } else {
      delete state.publicUsers[userId];
      state.pendingRemovals[userId] = true;
    }
    return true;
  }

  // The server sends the running total of admin corrections for this user;
  // only the part this device has not applied yet changes the balance.
  function applyAdminAdjustment(state, userId, adjustTotal, now = new Date()) {
    if (!userId || !Number.isInteger(adjustTotal)) return 0;
    const delta = adjustTotal - (state.adminApplied[userId] || 0);
    if (!delta) return 0;
    state.adminApplied[userId] = adjustTotal;
    state.points = Math.max(0, state.points + delta);
    state.lifetime = Math.max(state.points, state.lifetime + delta);
    pushLog(state, { ts: now.getTime(), action: "admin", ref: "", pts: delta });
    return delta;
  }

  // Pure award logic (unit-tested): mutates state, returns points granted.
  function awardInState(state, action, refId, meta = {}, now = new Date()) {
    const value = POINTS[action];
    if (!value) return 0;
    rollDay(state, todayKey(now));
    if (action === "answer-correct" || action === "answer-wrong") {
      const key = String(refId || "");
      if (!key || state.rewarded.answers[key]) return 0;
      state.rewarded.answers[key] = true;
      state.credited.answers[key] = true;
    } else if (action === "note") {
      if (meta.isEditing) return 0;
      if ((meta.textLength || 0) < NOTE_MIN_LENGTH) return 0;
      const key = `note:${String(refId || "")}`;
      if (state.rewarded.answers[key]) return 0;
      // Marked even when the daily cap refuses it, or history would pay it later.
      state.credited.notes[String(refId || "")] = true;
      if (state.rewarded.notes >= DAILY_CAPS.note) return 0;
      state.rewarded.answers[key] = true;
      state.rewarded.notes += 1;
    } else if (action === "upload") {
      const key = String(refId || "");
      if (key && state.credited.uploads[key]) return 0;
      if (key) state.credited.uploads[key] = true;
      if (state.rewarded.uploads >= DAILY_CAPS.upload) return 0;
      state.rewarded.uploads += 1;
    }
    state.points += value;
    state.lifetime += value;
    pushLog(state, { ts: now.getTime(), action, ref: String(refId || ""), pts: value });
    return value;
  }

  function buyInState(state, entry) {
    if (!entry || state.owned.includes(entry.id)) return { ok: false, reason: "owned" };
    if ((entry.level || 1) > levelForLifetime(state.lifetime).level) {
      return { ok: false, reason: "level", requiredLevel: entry.level };
    }
    if (state.points < entry.price) return { ok: false, reason: "insufficient" };
    state.points -= entry.price;
    state.owned.push(entry.id);
    state.equipped[entry.slot] = entry.id;
    return { ok: true };
  }

  const pure = { POINTS, DAILY_CAPS, NOTE_MIN_LENGTH, DEFAULT_EQUIPPED, FREE_CLOTHES, LEVEL_THRESHOLDS, levelForLifetime, todayKey, defaultState, normalizeState, awardInState, creditHistoryInState, buyInState, isPublicFor, setPublicInState, applyAdminAdjustment };
  if (typeof module !== "undefined" && module.exports) {
    module.exports = pure;
    return;
  }

  // ---- Browser part ----
  const cosmetics = window.CatCosmetics;
  if (!cosmetics) return;

  let state = loadState();
  let tryOn = null; // {slot, id} preview not yet bought/equipped
  let activeSlot = "color";
  let modalEl = null;
  let lastFocused = null;

  let storageBroken = false; // blocked/full storage: keep the in-memory copy

  function loadState() {
    try {
      return normalizeState(JSON.parse(localStorage.getItem(STORAGE_KEY) || "null"));
    } catch {
      return defaultState();
    }
  }

  function refreshState() {
    if (storageBroken) return;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) state = normalizeState(JSON.parse(raw));
    } catch {
      /* unreadable: keep the in-memory copy */
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      storageBroken = false;
    } catch {
      storageBroken = true;
    }
  }

  function effectiveEquipped() {
    const eq = { ...state.equipped };
    if (tryOn) eq[tryOn.slot] = tryOn.id;
    return eq;
  }

  function award(action, refId, meta = {}) {
    refreshState();
    const levelBefore = levelForLifetime(state.lifetime).level;
    const granted = awardInState(state, action, refId, meta);
    saveState(); // also when nothing was granted: the action is marked as counted
    if (granted <= 0) return granted;
    updateBalanceUI(granted);
    schedulePointsSync();
    if (modalEl && !modalEl.classList.contains("hidden")) renderShop();
    const levelAfter = levelForLifetime(state.lifetime).level;
    if (levelAfter > levelBefore) {
      showShopMessage(`🎉 עלית לרמה ${levelAfter}! פריטים חדשים נפתחו בחנות`);
      document.dispatchEvent(new CustomEvent("cat-level-up", { detail: { level: levelAfter } }));
      scheduleCatSync();
    }
    return granted;
  }

  // Brings points and level up to date with what the user has already done.
  function syncHistory() {
    let activity = null;
    try {
      activity = window.MikbatzCatActivity?.() || null;
    } catch {
      return 0;
    }
    if (!activity) return 0;
    refreshState();
    const levelBefore = levelForLifetime(state.lifetime).level;
    const unknownBefore = state.credited.unknownUploads;
    const result = creditHistoryInState(state, activity);
    if (result.points <= 0) {
      if (state.credited.unknownUploads !== unknownBefore) saveState();
      return 0;
    }
    saveState();
    updateBalanceUI(result.points);
    schedulePointsSync();
    const level = levelForLifetime(state.lifetime).level;
    if (modalEl && !modalEl.classList.contains("hidden")) {
      renderShop();
      showShopMessage(`⭐ נוספו ${result.points} נקודות על ${describeHistory(result)}`);
    }
    document.dispatchEvent(new CustomEvent("cat-history-credited", {
      detail: { points: result.points, level, leveledUp: level > levelBefore },
    }));
    if (level > levelBefore) scheduleCatSync();
    return result.points;
  }

  function describeHistory({ answers = 0, notes = 0, uploads = 0 }) {
    const parts = [];
    if (answers) parts.push(answers === 1 ? "תשובה אחת" : `${answers} תשובות`);
    if (notes) parts.push(notes === 1 ? "הערה אחת" : `${notes} הערות`);
    if (uploads) parts.push(uploads === 1 ? "שאלה אחת שהעלית" : `${uploads} שאלות שהעלית`);
    return parts.join(", ");
  }

  // Pending uploads are known only to the server, so they are fetched once per
  // identity, and again whenever the shop opens.
  async function refreshUploads() {
    const ctx = catApiContext();
    if (!ctx?.userId || !ctx.refreshUploads) return;
    const ok = await ctx.refreshUploads().catch(() => false);
    if (!ok) return;
    refreshState();
    if (state.uploadsChecked[ctx.userId]) return;
    state.uploadsChecked[ctx.userId] = true;
    saveState();
  }

  function flushQueue() {
    let queue = [];
    try {
      queue = JSON.parse(localStorage.getItem(QUEUE_KEY) || "[]");
    } catch {
      queue = [];
    }
    if (!Array.isArray(queue) || !queue.length) return;
    try { localStorage.removeItem(QUEUE_KEY); } catch { /* ignore */ }
    refreshState();
    let total = 0;
    for (const event of queue.slice(-200)) {
      if (event && typeof event.action === "string") {
        total += awardInState(state, event.action, event.refId, event.meta || {},
          event.ts ? new Date(event.ts) : new Date());
      }
    }
    saveState();
    return total;
  }

  function updateBalanceUI(delta = 0) {
    const balanceEl = document.getElementById("catPointsBalance");
    if (balanceEl) balanceEl.textContent = String(state.points);
    const btn = document.getElementById("btnCatShop");
    const level = levelForLifetime(state.lifetime).level;
    const levelEl = document.getElementById("catLevelBadge");
    if (levelEl) levelEl.textContent = String(level);
    if (btn) {
      btn.setAttribute("aria-label", `חנות דוקטור חתול — רמה ${level}, ${state.points} נקודות`);
      btn.title = `חנות דוקטור חתול · רמה ${level} · ${state.points} נקודות`;
    }
    if (delta > 0 && btn) {
      const bubble = document.createElement("span");
      bubble.className = "cat-points-pop";
      bubble.textContent = `+${delta}`;
      bubble.setAttribute("aria-hidden", "true");
      btn.appendChild(bubble);
      setTimeout(() => bubble.remove(), 1400);
    }
  }

  // The cat on the chat button is the shop cat: same clothes and background,
  // with the face of the current mood (mood FX remain).
  function renderChatCat() {
    const fab = document.getElementById("medgemmaFab");
    const stage = fab?.querySelector(".mg-cat-stage");
    if (!stage) return;
    let dressed = stage.querySelector(".mg-cat-dressed");
    if (!dressed) {
      const backdrop = document.createElement("span");
      backdrop.className = "mg-cat-backdrop";
      backdrop.setAttribute("aria-hidden", "true");
      dressed = document.createElement("span");
      dressed.className = "mg-cat-sprite mg-cat-dressed";
      dressed.setAttribute("aria-hidden", "true");
      stage.prepend(backdrop);
      stage.appendChild(dressed);
      new MutationObserver(renderChatCat).observe(fab, { attributes: true, attributeFilter: ["data-mood"] });
    }
    stage.querySelector(".mg-cat-backdrop").innerHTML = cosmetics.renderBackdropSvg(state.equipped);
    dressed.innerHTML = cosmetics.renderCatSvg(state.equipped, { noBackground: true, mood: fab.dataset.mood });
    stage.classList.add("is-dressed");
  }

  function renderSiteCat() {
    renderChatCat();
    document.querySelectorAll("[data-cat-avatar]").forEach((host) => {
      host.innerHTML = cosmetics.renderCatSvg(state.equipped);
    });
  }

  function announceEquipped() {
    renderSiteCat();
    document.dispatchEvent(new CustomEvent("cat-equipped-changed", {
      detail: { equipped: { ...state.equipped } },
    }));
  }


  // ---- Stage B: sync equipped outfit to the cat area (opt-in only) ----
  let catSyncTimer = null;
  function catApiContext() {
    try {
      return window.MikbatzCatContext?.() || null;
    } catch {
      return null;
    }
  }
  async function sendCatProfile(ctx, body) {
    try {
      return await fetch(`${ctx.apiBase}/api/cats/me`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "X-User-Id": ctx.userId,
          "X-Client-Secret": ctx.clientSecret,
        },
        body: JSON.stringify(body),
        cache: "no-store",
      });
    } catch {
      return null; // API unavailable: local features keep working, retry later
    }
  }

  // Empty slots and the original fur color are left out: the server fills them
  // in, and a server that does not know them yet would reject the whole outfit.
  function wornItems(equipped) {
    return Object.fromEntries(Object.entries(equipped)
      .filter(([, id]) => !id.endsWith("-none") && id !== DEFAULT_EQUIPPED.color));
  }

  // Reports the balance so the site admin can see it, and applies corrections.
  let pointsSyncTimer = null;
  let reportedPoints = ""; // the last report handed out, to know what is still unsent

  function currentPointsReport(userId) {
    return {
      points: state.points,
      lifetime: state.lifetime,
      applied: state.adminApplied[userId] || 0,
    };
  }

  // For a progress save, which carries the report along.
  function pointsReport() {
    const ctx = catApiContext();
    if (!ctx?.apiBase || !ctx.userId || !ctx.clientSecret) return null;
    refreshState();
    const report = currentPointsReport(ctx.userId);
    reportedPoints = JSON.stringify(report);
    return report;
  }

  // The server took the report; apply any admin correction it answered with.
  function applyPointsAck(adjustTotal) {
    const ctx = catApiContext();
    if (!ctx?.userId) return;
    refreshState();
    if (JSON.stringify(currentPointsReport(ctx.userId)) === reportedPoints) {
      clearTimeout(pointsSyncTimer);
      pointsSyncTimer = null;
    }
    applyAdjustment(ctx.userId, adjustTotal);
  }

  function applyAdjustment(userId, adjustTotal) {
    refreshState();
    const delta = applyAdminAdjustment(state, userId, adjustTotal);
    if (!delta) return;
    saveState();
    updateBalanceUI(Math.max(0, delta));
    if (modalEl && !modalEl.classList.contains("hidden")) renderShop();
    document.dispatchEvent(new CustomEvent("cat-equipped-changed"));
    scheduleCatSync();
    schedulePointsSync(); // confirm the correction was applied
  }

  async function pushCatPoints() {
    clearTimeout(pointsSyncTimer);
    pointsSyncTimer = null;
    const ctx = catApiContext();
    if (!ctx?.apiBase || !ctx.userId || !ctx.clientSecret) return false;
    refreshState();
    let data = null;
    try {
      const res = await fetch(`${ctx.apiBase}/api/cats/points`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "X-User-Id": ctx.userId,
          "X-Client-Secret": ctx.clientSecret,
        },
        body: JSON.stringify(currentPointsReport(ctx.userId)),
        cache: "no-store",
        keepalive: true,
      });
      if (res.ok) data = await res.json();
    } catch {
      /* offline: the next point change reports again */
    }
    if (!data) return false;
    applyAdjustment(ctx.userId, data.adjustTotal);
    return true;
  }

  function schedulePointsSync(delayMs = 60000) {
    clearTimeout(pointsSyncTimer);
    pointsSyncTimer = setTimeout(() => {
      // Never a request of its own while a progress save can carry the report.
      if (catApiContext()?.progressPending?.()) schedulePointsSync();
      else void pushCatPoints();
    }, delayMs);
  }

  async function pushCatProfile() {
    let ctx = catApiContext();
    if (!ctx?.apiBase || !ctx.userId || !ctx.clientSecret) return false;
    refreshState();
    if (isPublicFor(state, ctx.userId)) {
      // The server only accepts identities it already knows.
      try { await ctx.ensureRegistered?.(); } catch { /* the request below reports it */ }
      ctx = catApiContext() || ctx;
      refreshState();
      if (!isPublicFor(state, ctx.userId)) return false;
      const res = await sendCatProfile(ctx, {
        visible: true,
        equipped: wornItems(state.equipped),
        level: levelForLifetime(state.lifetime).level,
      });
      if (!res?.ok) return false;
      // The server knows the cat is older than the update even when this
      // device's records no longer show it.
      let data = null;
      try { data = await res.json(); } catch { /* published all the same */ }
      if (data?.wasDressed) {
        refreshState();
        if (restoreOriginalOutfit(state)) {
          saveState();
          announceEquipped();
          if (modalEl && !modalEl.classList.contains("hidden")) renderShop();
          scheduleCatSync();
        }
      }
      return true;
    }
    if (!state.pendingRemovals[ctx.userId]) return true;
    const res = await sendCatProfile(ctx, { visible: false });
    // 404: the server has no such identity (or no cat area), so nothing is published.
    if (!res || !(res.ok || res.status === 404)) return false;
    refreshState();
    if (!isPublicFor(state, ctx.userId)) {
      delete state.pendingRemovals[ctx.userId];
      saveState();
    }
    return true;
  }

  function scheduleCatSync() {
    const userId = catApiContext()?.userId;
    if (!userId || !(isPublicFor(state, userId) || state.pendingRemovals[userId])) return;
    clearTimeout(catSyncTimer);
    catSyncTimer = setTimeout(() => { void pushCatProfile(); }, 800);
  }

  async function setPublicCat(enabled) {
    const userId = catApiContext()?.userId;
    refreshState();
    if (!setPublicInState(state, userId, Boolean(enabled))) {
      showShopMessage("אין עדיין זהות במכשיר — נסו שוב בעוד רגע");
      renderShop();
      return false;
    }
    saveState();
    renderShop();
    const ok = await pushCatProfile();
    showShopMessage(
      enabled
        ? ok
          ? "🐱 החתול שלך מוצג עכשיו באזור החתולים"
          : "הבחירה נשמרה במכשיר, אבל הפרסום לא הצליח כרגע — ננסה שוב בטעינה הבאה"
        : ok
          ? "החתול שלך הוסר מאזור החתולים"
          : "ההצגה כובתה במכשיר, אבל ההסרה מהשרת לא הצליחה כרגע — ננסה שוב בטעינה הבאה"
    );
    return ok;
  }

  function equip(entry) {
    refreshState();
    state.equipped[entry.slot] = entry.id;
    tryOn = null;
    saveState();
    announceEquipped();
    scheduleCatSync();
    renderShop();
  }

  function buy(entry) {
    if (entry.price >= 400 && !window.confirm(`לפתוח את "${entry.name}" ב־${entry.price} נקודות?`)) return;
    refreshState();
    const result = buyInState(state, entry);
    if (!result.ok) {
      updateBalanceUI();
      renderShop();
      if (result.reason === "insufficient") showShopMessage(`חסרות ${entry.price - state.points} נקודות ל"${entry.name}"`);
      if (result.reason === "level") showShopMessage(`"${entry.name}" נפתח ברמה ${result.requiredLevel}`);
      return;
    }
    tryOn = null;
    saveState();
    updateBalanceUI();
    schedulePointsSync();
    announceEquipped();
    scheduleCatSync();
    renderShop();
    showShopMessage(`🎉 "${entry.name}" נפתח ונלבש!`);
    modalEl?.querySelector(".cat-shop-stage")?.classList.add("cat-shop-celebrate");
    setTimeout(() => modalEl?.querySelector(".cat-shop-stage")?.classList.remove("cat-shop-celebrate"), 700);
  }

  function showShopMessage(text) {
    const el = modalEl?.querySelector(".cat-shop-message");
    if (el) el.textContent = text;
  }

  function nickname() {
    const ctxName = catApiContext()?.name?.trim();
    if (ctxName) return ctxName;
    const badge = document.getElementById("userIdentityBadge")?.textContent?.trim();
    return badge || "דוקטור חתול";
  }

  function buildModal() {
    modalEl = document.createElement("div");
    modalEl.className = "palette-overlay hidden cat-shop-overlay";
    modalEl.id = "catShopModal";
    modalEl.setAttribute("role", "dialog");
    modalEl.setAttribute("aria-modal", "true");
    modalEl.setAttribute("aria-label", "חנות דוקטור חתול");
    modalEl.innerHTML = `
      <div class="palette-box cat-shop-box">
        <div class="cat-shop-head">
          <h2>🐱 חנות דוקטור חתול</h2>
          <span class="cat-shop-balance" aria-label="יתרת נקודות">⭐ <strong class="cat-shop-balance-num"></strong></span>
          <button type="button" class="icon-btn icon-only cat-shop-close" aria-label="סגור חנות">✕</button>
        </div>
        <div class="cat-shop-level">
          <span class="cat-shop-level-label"></span>
          <div class="cat-shop-level-bar" role="progressbar" aria-label="התקדמות לרמה הבאה" aria-valuemin="0" aria-valuemax="100">
            <div class="cat-shop-level-fill"></div>
          </div>
          <span class="cat-shop-level-next muted"></span>
        </div>
        <p class="cat-shop-how muted">מענה נכון 2 · מענה שגוי 1 · הערה לקהילה 5 · העלאת שאלה 10<br>גם מה שכבר ענית, כתבת והעלית נספר, פעם אחת לכל שאלה או הערה (הערה: מ־20 תווים).<br>יתרת הנקודות נראית גם למנהל האתר, והוא יכול לעדכן אותה.</p>
        <div class="cat-shop-stage"></div>
        <p class="cat-shop-message" role="status" aria-live="polite"></p>
        <div class="cat-shop-actions">
          <button type="button" class="btn-primary cat-shop-share">📣 שתף את החתול שלי</button>
          <button type="button" class="btn-secondary cat-shop-area">🐱 אזור החתולים</button>
        </div>
        <label class="cat-shop-public">
          <input type="checkbox" class="cat-shop-public-toggle" />
          <span>הצג את החתול שלי לכולם באזור החתולים <span class="muted">(מוצגים האימוג׳י של הכינוי, הלבוש והרמה; אפשר לכבות בכל רגע)</span></span>
        </label>
        <div class="cat-shop-tabs" role="tablist" aria-label="קטגוריות קוסמטיקס"></div>
        <div class="cat-shop-grid" role="list"></div>
        <details class="cat-shop-history">
          <summary>היסטוריית נקודות אחרונה</summary>
          <ul class="cat-shop-log"></ul>
        </details>
      </div>`;
    document.body.appendChild(modalEl);
    modalEl.querySelector(".cat-shop-close").addEventListener("click", closeShop);
    modalEl.addEventListener("click", (event) => {
      if (event.target === modalEl) closeShop();
    });
    modalEl.querySelector(".cat-shop-share").addEventListener("click", shareCat);
    modalEl.querySelector(".cat-shop-area").addEventListener("click", openCatArea);
    modalEl.querySelector(".cat-shop-public-toggle").addEventListener("change", (event) => {
      void setPublicCat(event.target.checked);
    });
  }

  function renderShop() {
    if (!modalEl) return;
    modalEl.querySelector(".cat-shop-balance-num").textContent = String(state.points);
    const publicToggle = modalEl.querySelector(".cat-shop-public-toggle");
    if (publicToggle) publicToggle.checked = isPublicFor(state, catApiContext()?.userId);
    const lvl = levelForLifetime(state.lifetime);
    modalEl.querySelector(".cat-shop-level-label").textContent = `רמה ${lvl.level}`;
    const pct = Math.min(100, Math.round((lvl.intoLevel / lvl.levelSpan) * 100));
    modalEl.querySelector(".cat-shop-level-fill").style.width = `${pct}%`;
    modalEl.querySelector(".cat-shop-level-bar").setAttribute("aria-valuenow", String(pct));
    modalEl.querySelector(".cat-shop-level-next").textContent =
      `עוד ${lvl.nextAt - state.lifetime} נקודות לרמה ${lvl.level + 1}`;
    modalEl.querySelector(".cat-shop-stage").innerHTML =
      cosmetics.renderCatSvg(effectiveEquipped(), { label: "דוקטור חתול" });

    const tabs = modalEl.querySelector(".cat-shop-tabs");
    tabs.innerHTML = "";
    for (const slot of cosmetics.SLOTS) {
      const tab = document.createElement("button");
      tab.type = "button";
      tab.className = "chip cat-shop-tab" + (slot.id === activeSlot ? " active" : "");
      tab.setAttribute("role", "tab");
      tab.setAttribute("aria-selected", slot.id === activeSlot ? "true" : "false");
      tab.textContent = slot.label;
      tab.addEventListener("click", () => {
        activeSlot = slot.id;
        renderShop();
        modalEl.querySelector(".cat-shop-tab.active")?.focus();
      });
      tabs.appendChild(tab);
    }

    const grid = modalEl.querySelector(".cat-shop-grid");
    grid.innerHTML = "";
    const entries = cosmetics.CATALOG.filter((entry) => entry.slot === activeSlot);
    for (const entry of entries) {
      const owned = state.owned.includes(entry.id);
      const equipped = state.equipped[entry.slot] === entry.id && !tryOn;
      const previewing = tryOn?.id === entry.id;
      const card = document.createElement("div");
      card.className = `cat-item-card rarity-${entry.rarity}` + (equipped ? " is-equipped" : "") + (previewing ? " is-preview" : "");
      card.setAttribute("role", "listitem");
      const previewEq = { ...state.equipped, [entry.slot]: entry.id };
      card.innerHTML = `
        <button type="button" class="cat-item-preview" aria-label="נסה את ${entry.name} על החתול">
          ${cosmetics.renderCatSvg(previewEq, { label: entry.name })}
        </button>
        <div class="cat-item-name">${entry.name}</div>
        <div class="cat-item-rarity">${RARITY_LABELS[entry.rarity] || entry.rarity}${entry.level > 1 ? ` · רמה ${entry.level}+` : ""}</div>
        <button type="button" class="btn-secondary btn-sm cat-item-action"></button>`;
      card.querySelector(".cat-item-preview").addEventListener("click", () => {
        tryOn = owned && state.equipped[entry.slot] === entry.id ? null : { slot: entry.slot, id: entry.id };
        renderShop();
      });
      const actionBtn = card.querySelector(".cat-item-action");
      if (equipped) {
        actionBtn.textContent = "לבוש ✓";
        actionBtn.disabled = true;
      } else if (owned) {
        actionBtn.textContent = "לבש";
        actionBtn.addEventListener("click", () => equip(entry));
      } else if ((entry.level || 1) > lvl.level) {
        actionBtn.textContent = `🔒 נפתח ברמה ${entry.level}`;
        actionBtn.disabled = true;
      } else {
        actionBtn.textContent = `פתח ב־${entry.price} ⭐`;
        actionBtn.disabled = state.points < entry.price;
        actionBtn.addEventListener("click", () => buy(entry));
      }
      grid.appendChild(card);
    }

    const log = modalEl.querySelector(".cat-shop-log");
    log.innerHTML = "";
    const recent = [...state.log].slice(-10).reverse();
    if (!recent.length) {
      log.innerHTML = `<li class="muted">עוד לא נצברו נקודות — ענו על שאלה ראשונה!</li>`;
    } else {
      for (const entry of recent) {
        const li = document.createElement("li");
        const detail = entry.action === "history" ? describeHistory(entry) : "";
        li.textContent = `${entry.pts > 0 ? "+" : ""}${entry.pts} · ${ACTION_LABELS[entry.action] || entry.action}${detail ? ` (${detail})` : ""}`;
        log.appendChild(li);
      }
    }
  }

  function openShop() {
    if (!modalEl) buildModal();
    if (!modalEl.classList.contains("hidden")) return;
    lastFocused = document.activeElement;
    tryOn = null;
    refreshState();
    renderShop();
    modalEl.classList.remove("hidden");
    window.MikbatzCatDialogs?.opened(modalEl, closeShop);
    modalEl.querySelector(".cat-shop-close")?.focus();
    syncHistory();
    void refreshUploads();
    schedulePointsSync(500);
  }

  function closeShop() {
    if (!modalEl) return;
    tryOn = null;
    modalEl.classList.add("hidden");
    window.MikbatzCatDialogs?.closed(modalEl);
    renderSiteCat();
    if (lastFocused && typeof lastFocused.focus === "function") lastFocused.focus();
  }

  async function shareSvg(svg, title, subtitle) {
    try {
      // Some browsers cannot rasterize an SVG image without explicit dimensions.
      const sized = svg.replace("<svg ", '<svg width="900" height="900" ');
      const blob = new Blob([sized], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const img = new Image();
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
        img.src = url;
      });
      const canvas = document.createElement("canvas");
      canvas.width = 1080;
      canvas.height = 1080;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#241142";
      ctx.fillRect(0, 0, 1080, 1080);
      ctx.drawImage(img, 90, 40, 900, 900);
      URL.revokeObjectURL(url);
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "center";
      ctx.direction = "rtl";
      ctx.font = "700 54px Heebo, sans-serif";
      ctx.fillText(title, 540, 1000);
      ctx.font = "400 36px Heebo, sans-serif";
      ctx.fillStyle = "#d8c9f5";
      ctx.fillText(subtitle, 540, 1052);
      const png = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
      if (!png) throw new Error("canvas");
      const file = new File([png], "dr-cat.png", { type: "image/png" });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title, text: `${title} ממקבץ 2 🐱` });
      } else {
        const link = document.createElement("a");
        link.href = URL.createObjectURL(png);
        link.download = "dr-cat.png";
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 4000);
        showShopMessage("התמונה הורדה — אפשר לשתף אותה בקבוצה 📣");
      }
    } catch (err) {
      if (err && err.name === "AbortError") return;
      showShopMessage("השיתוף נכשל — נסו שוב");
    }
  }

  function shareCat() {
    return shareSvg(
      cosmetics.renderCatSvg(state.equipped, { label: "דוקטור חתול" }),
      `הדוקטור חתול של ${nickname()}`,
      `רמה ${levelForLifetime(state.lifetime).level} · ⭐ ${state.lifetime} נקודות נצברו · מקבץ 2`
    );
  }

  function openCatArea() {
    if (!window.MikbatzCatArea) {
      showShopMessage("אזור החתולים לא נטען — נסו שוב");
      return;
    }
    window.MikbatzCatArea.open({
      cosmetics,
      apiContext: catApiContext,
      shareSvg,
    });
  }

  flushQueue(); // first, so live awards are not counted again as history
  syncHistory();
  if (!state.uploadsChecked[catApiContext()?.userId]) void refreshUploads();
  updateBalanceUI();
  scheduleCatSync(); // re-sync outfit/level, or retry a pending removal
  schedulePointsSync();
  // Leaving the page: send a report that is still waiting.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden" && pointsSyncTimer && !catApiContext()?.progressPending?.()) {
      void pushCatPoints();
    }
  });
  renderSiteCat();
  document.addEventListener("cat-equipped-changed", renderSiteCat);
  window.addEventListener("storage", (event) => {
    if (event.key !== STORAGE_KEY) return;
    refreshState();
    updateBalanceUI();
    renderSiteCat();
    if (modalEl && !modalEl.classList.contains("hidden")) renderShop();
  });

  window.MikbatzCat = {
    award,
    pointsReport,
    applyPointsAck,
    syncProfile: scheduleCatSync,
    syncHistory,
    openShop,
    closeShop,
    openCatArea,
    levelInfo: () => {
      refreshState();
      return levelForLifetime(state.lifetime);
    },
    getState: () => JSON.parse(JSON.stringify(state)),
    renderCatSvg: (equipped) => cosmetics.renderCatSvg(equipped || state.equipped),
  };
})();
