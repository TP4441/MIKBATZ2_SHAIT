(() => {
  "use strict";
  // Dr. Cat points + cosmetics shop. The state lives in localStorage and is
  // shared between the user's linked devices through the Worker, which merges
  // it by the rules in cat-ledger.js. Only users who opted in appear in the
  // public cat area (see cat-area.js).
  // Points: correct answer 2, wrong answer 1, community note 5,
  // uploaded question 10. Anti-farming: first answer per question per day,
  // notes capped at 3 rewarded/day (min length, not editing), uploads
  // capped at 5 rewarded/day.
  // History: answers, notes and uploads that already exist for the user (made
  // before the shop, in a simulation, or on another device) are credited once
  // each. state.credited remembers what was counted, so nothing counts twice.
  // Loaded lazily after cat-ledger.js and cat-cosmetics.js (lazy-loader "cat").

  const Ledger = typeof module !== "undefined" && module.exports
    ? require("./cat-ledger.js")
    : window.CatLedger;
  if (!Ledger) return;
  const { DEFAULT_EQUIPPED, FREE_COLORS, FREE_CLOTHES, LEVEL_THRESHOLDS, levelForLifetime } = Ledger;

  const STORAGE_KEY = "med_exam_cluster2_cat_v1";
  const QUEUE_KEY = "med_exam_cluster2_cat_queue_v1";
  // Written by app.js when this device is linked to another profile.
  const LINK_KEY = "med_exam_cluster2_cat_link_v1";
  const IDENTITY_KEY = "med_exam_cluster2_identity_v1"; // saved by app.js
  const POINTS = { "answer-correct": 2, "answer-wrong": 1, note: 5, upload: 10 };
  const DAILY_CAPS = { note: 3, upload: 5 };
  const NOTE_MIN_LENGTH = 20;
  const CONFIRM_PRICE = 400; // from this price the buy button asks once more
  const HEADROOM_PX = 30; // the empty rows cat-cosmetics.js adds above the cat
  // When the update that undressed those cats went live. Older cats get the
  // clothes back; cats born later stay undressed.
  const UNDRESSED_AT = Date.parse("2026-12-22T12:10:00Z");
  const STATE_VERSION = 2;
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
      owner: "", // the profile this cat belongs to
      equippedAt: {}, // slot -> when the user chose it
      publicAt: {}, // userId -> when the user last chose to show or hide
      // Set by the first sync (see cat-ledger.js); null until then.
      base: null,
      prepaid: {},
      bought: {},
      paid: {},
      rewarded: { day: todayKey(), answers: {}, notes: 0, uploads: 0 },
      log: [],
      credited: { answers: {}, notes: {}, uploads: {}, unknownUploads: 0 },
      uploadsChecked: {}, // userId -> true once their uploads were fetched
      // The choice is stored per identity: hiding one identity's cat does
      // not hide or show another one linked on this device.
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
    if (typeof raw.owner === "string") state.owner = raw.owner;
    state.equippedAt = numberMap(raw.equippedAt);
    state.publicAt = numberMap(raw.publicAt);
    if (raw.base && typeof raw.base === "object") {
      state.base = raw.base;
      for (const part of ["prepaid", "bought", "paid"]) {
        if (raw[part] && typeof raw[part] === "object") state[part] = raw[part];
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
      if (state.equipped[slot] === DEFAULT_EQUIPPED[slot] && !state.equippedAt[slot]) state.equipped[slot] = id;
    }
    state.outfitRestored = true;
    return true;
  }

  function numberMap(raw) {
    const out = {};
    if (raw && typeof raw === "object" && !Array.isArray(raw)) {
      for (const [key, value] of Object.entries(raw)) if (Number.isFinite(value)) out[key] = value;
    }
    return out;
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
      const value = POINTS[attempt.isCorrect ? "answer-correct" : "answer-wrong"];
      result.points += value;
      if (state.base) state.paid[`h:${qId}:${attempt.ts ? todayKey(new Date(attempt.ts)) : "0"}`] = value;
    }
    for (const [qId, textLength] of Object.entries(activity?.notes || {})) {
      if (credited.notes[qId] || !(textLength >= NOTE_MIN_LENGTH)) continue;
      credited.notes[qId] = true;
      result.notes += 1;
      result.points += POINTS.note;
      if (state.base) state.paid[`n:${qId}`] = POINTS.note;
    }
    for (const id of activity?.uploads || []) {
      if (!id || credited.uploads[id]) continue;
      credited.uploads[id] = true;
      if (credited.unknownUploads > 0) {
        credited.unknownUploads -= 1; // already paid when it was uploaded
        if (state.base) state.paid[`u:${id}`] = 0;
        continue;
      }
      result.uploads += 1;
      result.points += POINTS.upload;
      if (state.base) state.paid[`u:${id}`] = POINTS.upload;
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
    if (!userId) return false;
    if (state.publicUsers[userId] === true) return true;
    // Shown by default: only the user's own choice hides the cat.
    return !state.publicAt[userId] && !state.pendingRemovals[userId];
  }

  function setPublicInState(state, userId, enabled, now = Date.now()) {
    if (!userId) return false;
    state.publicAt[userId] = now;
    if (enabled) {
      state.publicUsers[userId] = true;
      delete state.pendingRemovals[userId];
    } else {
      delete state.publicUsers[userId];
      state.pendingRemovals[userId] = true;
    }
    return true;
  }

  // What this device sends to the server. Before its first sync that is its
  // totals, which the server merges by taking the higher side.
  function toShared(state, userId) {
    const equipped = {};
    for (const slot of Object.keys(DEFAULT_EQUIPPED)) {
      equipped[slot] = [state.equipped[slot], state.equippedAt[slot] || 0];
    }
    const common = {
      v: 1,
      equipped,
      public: {
        on: isPublicFor(state, userId),
        at: state.publicAt[userId] || (state.pendingRemovals[userId] ? 1 : 0),
      },
      rewarded: state.rewarded,
      log: state.log,
      outfitRestored: state.outfitRestored,
    };
    if (state.base) {
      return { ...common, base: state.base, prepaid: state.prepaid, bought: state.bought, paid: state.paid };
    }
    const applied = state.adminApplied[userId] || 0;
    const { answers, notes, uploads, unknownUploads } = state.credited;
    const prepaid = Object.fromEntries(
      state.owned.filter((id) => Ledger.itemRank(id) === 2).map((id) => [id, true]));
    return {
      ...common,
      join: {
        lifetime: state.lifetime - applied, balance: state.points - applied,
        answers, notes, uploads, unknownUploads, prepaid,
      },
    };
  }

  // Merges the server's shared state into this device's. adjustTotal is the
  // running total of the admin's corrections; returns how much of it is new.
  function applyShared(state, shared, userId, adjustTotal = 0, now = new Date()) {
    if (!userId || !shared?.base) return 0;
    const merged = Ledger.merge(shared, toShared(state, userId));
    const { base, paid, bought, prepaid } = merged;
    Object.assign(state, { base, paid, bought, prepaid });
    state.owned = [...new Set([...state.owned, ...Object.keys(prepaid), ...Object.keys(bought)])];
    for (const [slot, [id, at]] of Object.entries(merged.equipped)) {
      state.equipped[slot] = id;
      if (at) state.equippedAt[slot] = at;
    }
    const { credited } = state;
    Object.assign(credited.answers, base.answers);
    Object.assign(credited.notes, base.notes);
    Object.assign(credited.uploads, base.uploads);
    let consumed = 0;
    for (const [key, points] of Object.entries(paid)) {
      const id = key.slice(2);
      if (key[0] === "a" || key[0] === "h") credited.answers[id.slice(0, id.lastIndexOf(":"))] = true;
      else if (key[0] === "n") credited.notes[id] = true;
      else {
        credited.uploads[id] = true;
        if (points === 0) consumed += 1;
      }
    }
    credited.unknownUploads = Math.max(0, base.unknownUploads - consumed);
    if (merged.rewarded.day) state.rewarded = merged.rewarded;
    state.log = merged.log;
    state.outfitRestored = merged.outfitRestored;
    setPublicInState(state, userId, merged.public.on, merged.public.at);
    delete state.pendingRemovals[userId]; // the server has applied it

    const delta = adjustTotal - (state.adminApplied[userId] || 0);
    const ref = `adj:${adjustTotal}`;
    if (delta && !state.log.some((entry) => entry.action === "admin" && entry.ref === ref)) {
      pushLog(state, { ts: now.getTime(), action: "admin", ref, pts: delta });
    }
    state.adminApplied[userId] = adjustTotal;
    Object.assign(state, Ledger.totals(merged, adjustTotal));
    return delta;
  }

  // This device's cat moves to another profile. "replace" takes that profile's
  // cat instead; otherwise the cat goes along and is merged on the next sync.
  function moveToProfile(state, userId, mode, saved = null) {
    if (mode === "replace") {
      const next = saved ? normalizeState(saved) : defaultState();
      next.owner = userId;
      return next;
    }
    return { ...state, owner: userId, base: null, prepaid: {}, bought: {}, paid: {} };
  }

  // Pure award logic (unit-tested): mutates state, returns points granted.
  function awardInState(state, action, refId, meta = {}, now = new Date()) {
    const value = POINTS[action];
    if (!value) return 0;
    const day = todayKey(now);
    rollDay(state, day);
    let paidKey = "";
    if (action === "answer-correct" || action === "answer-wrong") {
      const key = String(refId || "");
      paidKey = `a:${key}:${day}`;
      if (!key || state.rewarded.answers[key] || (state.base && paidKey in state.paid)) return 0;
      state.rewarded.answers[key] = true;
      state.credited.answers[key] = true;
    } else if (action === "note") {
      if (meta.isEditing) return 0;
      if ((meta.textLength || 0) < NOTE_MIN_LENGTH) return 0;
      const id = String(refId || "");
      const key = `note:${id}`;
      paidKey = `n:${id}`;
      if (state.rewarded.answers[key]) return 0;
      // Marked even when the daily cap refuses it, or history would pay it later.
      state.credited.notes[id] = true;
      // Between shared devices a question's note pays once.
      if (state.base && (paidKey in state.paid || state.base.notes[id])) return 0;
      if (state.rewarded.notes >= DAILY_CAPS.note) return 0;
      state.rewarded.answers[key] = true;
      state.rewarded.notes += 1;
    } else if (action === "upload") {
      const key = String(refId || "");
      paidKey = `u:${key || now.getTime()}`;
      if (key && (state.credited.uploads[key] || (state.base && (paidKey in state.paid || state.base.uploads[key])))) return 0;
      if (key) state.credited.uploads[key] = true;
      if (state.rewarded.uploads >= DAILY_CAPS.upload) return 0;
      state.rewarded.uploads += 1;
    }
    if (state.base) state.paid[paidKey] = value;
    state.points += value;
    state.lifetime += value;
    pushLog(state, { ts: now.getTime(), action, ref: String(refId || ""), pts: value });
    return value;
  }

  function buyInState(state, entry, now = Date.now()) {
    if (!entry || state.owned.includes(entry.id)) return { ok: false, reason: "owned" };
    if ((entry.level || 1) > levelForLifetime(state.lifetime).level) {
      return { ok: false, reason: "level", requiredLevel: entry.level };
    }
    if (state.points < entry.price) return { ok: false, reason: "insufficient" };
    state.points -= entry.price;
    state.owned.push(entry.id);
    if (state.base) state.bought[entry.id] = entry.price;
    state.equipped[entry.slot] = entry.id;
    state.equippedAt[entry.slot] = now;
    return { ok: true };
  }

  const pure = { POINTS, DAILY_CAPS, NOTE_MIN_LENGTH, DEFAULT_EQUIPPED, FREE_CLOTHES, LEVEL_THRESHOLDS, levelForLifetime, todayKey, defaultState, normalizeState, awardInState, creditHistoryInState, buyInState, isPublicFor, setPublicInState, toShared, applyShared, moveToProfile };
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
  let confirming = false; // an expensive item was pressed once, waiting for a yes
  let pickNote = null; // {title, text} shown beside the cat until the next choice
  let shelfKey = ""; // what the item grid was last built for
  let modalEl = null;
  let lastFocused = null;

  let storageBroken = false; // blocked/full storage: keep the in-memory copy
  claimState();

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
    claimState();
  }

  // A tab left open while the device moved to another profile.
  function isStaleTab(userId) {
    try {
      const saved = JSON.parse(localStorage.getItem(IDENTITY_KEY) || "null")?.userId;
      return Boolean(saved) && saved !== userId;
    } catch {
      return false;
    }
  }

  // Keeps the stored cat matched to the profile that is signed in.
  function claimState() {
    const userId = catApiContext()?.userId;
    if (!userId || isStaleTab(userId)) return;
    let link = null;
    try {
      link = JSON.parse(localStorage.getItem(LINK_KEY) || "null");
    } catch { /* ignore */ }
    if (link?.to !== userId) link = null;
    const owner = state.owner || link?.from || userId;
    if (state.owner === userId && !link) return;
    if (owner !== userId) {
      let saved = null;
      try {
        // Nothing is thrown away: the previous profile's cat is kept aside.
        localStorage.setItem(`${STORAGE_KEY}:${owner}`, JSON.stringify({ ...state, owner }));
        saved = JSON.parse(localStorage.getItem(`${STORAGE_KEY}:${userId}`) || "null");
      } catch { /* ignore */ }
      state = moveToProfile(state, userId, link?.mode, saved);
    } else {
      state.owner = userId;
    }
    saveState();
    try { localStorage.removeItem(LINK_KEY); } catch { /* ignore */ }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      storageBroken = false;
    } catch {
      storageBroken = true;
    }
  }

  // A coat hides most of a shirt, so it comes off while a shirt is tried on.
  function coatOff() {
    return tryOn?.slot === "shirt" && state.equipped.coat !== DEFAULT_EQUIPPED.coat;
  }

  function effectiveEquipped() {
    const eq = { ...state.equipped };
    if (tryOn) eq[tryOn.slot] = tryOn.id;
    if (coatOff()) eq.coat = DEFAULT_EQUIPPED.coat;
    return eq;
  }

  function award(action, refId, meta = {}) {
    refreshState();
    const levelBefore = levelForLifetime(state.lifetime).level;
    const granted = awardInState(state, action, refId, meta);
    saveState(); // also when nothing was granted: the action is marked as counted
    if (granted <= 0) return granted;
    updateBalanceUI(granted);
    scheduleSync();
    if (modalEl && !modalEl.classList.contains("hidden")) renderShop();
    const levelAfter = levelForLifetime(state.lifetime).level;
    if (levelAfter > levelBefore) {
      showShopMessage(`🎉 עלית לרמה ${levelAfter}! פריטים חדשים נפתחו בחנות`);
      document.dispatchEvent(new CustomEvent("cat-level-up", { detail: { level: levelAfter } }));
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
    scheduleSync();
    const level = levelForLifetime(state.lifetime).level;
    if (modalEl && !modalEl.classList.contains("hidden")) {
      renderShop();
      showShopMessage(`⭐ נוספו ${result.points} נקודות על ${describeHistory(result)}`);
    }
    document.dispatchEvent(new CustomEvent("cat-history-credited", {
      detail: { points: result.points, level, leveledUp: level > levelBefore },
    }));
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
    if (balanceEl) balanceEl.textContent = state.points.toLocaleString("he");
    const topBalanceEl = document.getElementById("topbarCatPoints");
    if (topBalanceEl) topBalanceEl.textContent = String(state.points);
    const btn = document.getElementById("btnCatShop");
    const topBtn = document.getElementById("btnTopbarCatCoins");
    const level = levelForLifetime(state.lifetime).level;
    const labelText = `חנות דוקטור חתול — רמה ${level}, ${state.points} נקודות`;
    const titleText = `חנות דוקטור חתול · רמה ${level} · ${state.points} נקודות`;
    if (btn) {
      btn.setAttribute("aria-label", labelText);
      btn.title = titleText;
    }
    if (topBtn) {
      topBtn.setAttribute("aria-label", labelText);
      topBtn.title = titleText;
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


  // ---- Sharing the shop state between devices ----
  const URGENT_SYNC_MS = 800;
  let syncTimer = null;
  let sentState = ""; // the last state handed out
  let syncedState = ""; // the state the server is known to hold

  function catApiContext() {
    try {
      return window.MikbatzCatContext?.() || null;
    } catch {
      return null;
    }
  }

  function signedIn() {
    const ctx = catApiContext();
    return ctx?.apiBase && ctx.userId && ctx.clientSecret ? ctx : null;
  }

  // For a progress save, which carries the state along.
  function syncReport() {
    const ctx = signedIn();
    if (!ctx) return null;
    refreshState();
    if (state.owner !== ctx.userId) return null;
    const body = JSON.stringify(toShared(state, ctx.userId));
    if (body === syncedState) return null;
    sentState = body;
    return JSON.parse(body);
  }

  // The server's answer: the merged state of all the user's devices.
  function applySyncAck(data) {
    const ctx = signedIn();
    if (!ctx || !data?.state) return;
    refreshState();
    if (state.owner !== ctx.userId) return;
    const changedInFlight = JSON.stringify(toShared(state, ctx.userId)) !== sentState;
    const view = () => JSON.stringify([state.points, state.lifetime, state.equipped, state.owned]);
    const before = view();
    const pointsBefore = state.points;
    applyShared(state, data.state, ctx.userId, data.adjustTotal || 0);
    saveState();
    syncedState = changedInFlight ? "" : JSON.stringify(toShared(state, ctx.userId));
    if (changedInFlight) {
      scheduleSync();
    } else {
      clearTimeout(syncTimer);
      syncTimer = null;
    }
    if (view() === before) return;
    updateBalanceUI(Math.max(0, state.points - pointsBefore));
    if (modalEl && !modalEl.classList.contains("hidden")) renderShop();
    document.dispatchEvent(new CustomEvent("cat-equipped-changed"));
  }

  async function syncCatState({ keepalive = false } = {}) {
    clearTimeout(syncTimer);
    syncTimer = null;
    let ctx = signedIn();
    if (!ctx) return false;
    refreshState();
    // Only an explicit choice registers right away; a default cat waits for
    // the site's own (deferred) registration.
    if (state.publicUsers[ctx.userId]) {
      // The server only accepts identities it already knows.
      try { await ctx.ensureRegistered?.(); } catch { /* the request below reports it */ }
      ctx = signedIn() || ctx;
      refreshState();
    }
    if (state.owner !== ctx.userId) return false;
    const body = JSON.stringify(toShared(state, ctx.userId));
    sentState = body;
    let data = null;
    try {
      const res = await fetch(`${ctx.apiBase}/api/cats/state`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "X-User-Id": ctx.userId,
          "X-Client-Secret": ctx.clientSecret,
        },
        body: `{"state":${body}}`,
        cache: "no-store",
        // Browsers refuse large keepalive bodies.
        keepalive: keepalive && body.length < 30000,
      });
      if (res.ok) data = await res.json();
    } catch {
      /* offline: local features keep working, the next change tries again */
    }
    if (!data?.state || catApiContext()?.userId !== ctx.userId) return false;
    applySyncAck(data);
    return true;
  }

  // Ordinary changes wait, so a progress save can carry them.
  function scheduleSync(delayMs = 60000) {
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => {
      syncTimer = null;
      if (delayMs > URGENT_SYNC_MS && catApiContext()?.progressPending?.()) scheduleSync(delayMs);
      else void syncCatState();
    }, delayMs);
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
    const ok = await syncCatState();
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
    state.equippedAt[entry.slot] = Date.now();
    tryOn = null;
    confirming = false;
    saveState();
    announceEquipped();
    scheduleSync(URGENT_SYNC_MS);
    showShopMessage("לבוש עליך עכשיו", entry.name);
    renderShop();
  }

  function buy(entry) {
    refreshState();
    const result = buyInState(state, entry);
    confirming = false;
    if (!result.ok) {
      pickNote = null; // the panel itself says which level or how many points are missing
      updateBalanceUI();
      renderShop();
      return;
    }
    tryOn = null;
    saveState();
    updateBalanceUI();
    announceEquipped();
    scheduleSync(URGENT_SYNC_MS);
    showShopMessage("נפתח ונלבש!", entry.name);
    renderShop();
    // The buy button is gone now: keep the keyboard on the item.
    modalEl?.querySelector(`[data-item="${entry.id}"]`)?.focus({ preventScroll: true });
    modalEl?.querySelector(".cat-shop-stage")?.classList.add("cat-shop-celebrate");
    setTimeout(() => modalEl?.querySelector(".cat-shop-stage")?.classList.remove("cat-shop-celebrate"), 700);
  }

  function showShopMessage(text, title = "") {
    pickNote = { title, text };
    renderPick();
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
      <div class="palette-box cat-win cat-shop-box">
        <div class="cat-shop-head">
          <h2>${cosmetics.icon("bag")}<span>חנות<span class="cat-shop-title-more"> דוקטור חתול</span></span></h2>
          <span class="cat-shop-balance" aria-label="יתרת נקודות">${cosmetics.icon("coin")}<strong class="cat-shop-balance-num"></strong></span>
          <div class="cat-shop-head-actions">
            <button type="button" class="cat-hud-btn is-quiet is-small cat-shop-ach-btn" aria-expanded="false" aria-controls="catShopAchievements">הישגים</button>
            <button type="button" class="cat-hud-btn is-quiet is-small cat-shop-more" aria-expanded="false" aria-controls="catShopInfo">עוד</button>
          </div>
          <button type="button" class="cat-hud-btn is-quiet cat-win-close cat-shop-close" aria-label="סגור חנות">${cosmetics.icon("close")}</button>
        </div>
        <div class="cat-shop-main">
          <section class="cat-shop-fit" aria-label="חדר מדידה">
            <div class="cat-shop-stage">
              <div class="cat-hud-art"><div class="cat-shop-cat"></div></div>
              <span class="cat-shop-level"></span>
            </div>
            <div class="cat-shop-progress">
              <div class="cat-hud-bar cat-shop-level-bar" role="progressbar" aria-label="התקדמות לרמה הבאה" aria-valuemin="0" aria-valuemax="100">
                <i class="cat-shop-level-fill"></i><b class="tabular-text cat-shop-level-num" dir="ltr"></b>
              </div>
              <p class="cat-shop-level-next"></p>
            </div>
            <div class="cat-shop-pick">
              <div role="status" aria-live="polite">
                <h3 class="cat-shop-pick-name"></h3>
                <p class="cat-shop-pick-meta"></p>
              </div>
              <div class="cat-shop-pick-actions">
                <button type="button" class="cat-hud-btn is-gold cat-shop-buy"></button>
                <button type="button" class="cat-hud-btn is-quiet is-small cat-shop-undo">בטל</button>
              </div>
            </div>
          </section>
          <section class="cat-shop-side cat-shop-shelf" aria-label="פריטים">
            <div class="cat-shop-tabs" role="group" aria-label="קטגוריות קוסמטיקס">${cosmetics.SLOTS.map((slot) =>
              `<button type="button" class="cat-hud-btn is-small" data-slot="${slot.id}">${slot.label}</button>`).join("")}</div>
            <p class="cat-shop-count"></p>
            <div class="cat-shop-scroll"><ul class="cat-shop-grid"></ul></div>
          </section>
          <section class="cat-shop-side cat-shop-info hidden" id="catShopInfo" aria-label="שיתוף ופרטים">
            <div class="cat-shop-scroll">
              <div class="cat-shop-actions">
                <button type="button" class="cat-hud-btn is-gold cat-shop-share">${cosmetics.icon("share")}שתף את החתול שלי</button>
                <button type="button" class="cat-hud-btn cat-shop-area">${cosmetics.icon("paw")}אזור החתולים</button>
              </div>
              <label class="cat-shop-public">
                <input type="checkbox" class="cat-shop-public-toggle" />
                <span>הצג את החתול שלי לכולם באזור החתולים <span class="muted">(מוצגים האימוג׳י של הכינוי, הלבוש והרמה; אפשר לכבות בכל רגע)</span></span>
              </label>
              <h3>איך צוברים נקודות</h3>
              <ul>
                <li>מענה נכון: ${POINTS["answer-correct"]}</li>
                <li>מענה שגוי: ${POINTS["answer-wrong"]}</li>
                <li>הערה לקהילה (מ־${NOTE_MIN_LENGTH} תווים): ${POINTS.note}</li>
                <li>העלאת שאלה: ${POINTS.upload}</li>
              </ul>
              <p>גם מה שכבר ענית, כתבת והעלית נספר, פעם אחת לכל שאלה או הערה.</p>
              <h3>שמירה וסנכרון</h3>
              <p>הנקודות, הפריטים והלבוש נשמרים בשרת ומסתנכרנים בין המכשירים המחוברים, יחד עם רשימת השאלות שכבר זיכו בנקודות. יתרת הנקודות נראית גם למנהל האתר, והוא יכול לעדכן אותה.</p>
              <h3>היסטוריית נקודות אחרונה</h3>
              <ul class="cat-shop-log"></ul>
            </div>
          </section>
          <section class="cat-shop-side cat-shop-achievements hidden" id="catShopAchievements" aria-label="הישגים">
            <div class="cat-shop-scroll">
              <div class="cat-ach-summary">
                <span>תגי הישג קליניים</span>
                <strong class="tabular-text cat-ach-summary-count">0/12</strong>
              </div>
              <ul class="cat-ach-grid"></ul>
            </div>
          </section>
        </div>
        <svg class="cat-shop-probe" viewBox="0 0 400 400" aria-hidden="true"><g></g></svg>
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
    modalEl.querySelector(".cat-shop-more").addEventListener("click", () =>
      showPanel(modalEl.querySelector(".cat-shop-info").classList.contains("hidden") ? "info" : "shelf"));
    modalEl.querySelector(".cat-shop-ach-btn").addEventListener("click", () =>
      showPanel(modalEl.querySelector(".cat-shop-achievements").classList.contains("hidden") ? "achievements" : "shelf"));
    const tabs = modalEl.querySelector(".cat-shop-tabs");
    tabs.addEventListener("click", (event) => {
      const tab = event.target.closest("[data-slot]");
      if (!tab) return;
      activeSlot = tab.dataset.slot;
      renderShop();
      tab.scrollIntoView({ block: "nearest", inline: "center" });
    });
    // On a phone the row fades out where more categories are waiting.
    tabs.addEventListener("scroll", () => {
      tabs.classList.toggle("at-end", Math.abs(tabs.scrollLeft) + tabs.clientWidth >= tabs.scrollWidth - 4);
    }, { passive: true });
    modalEl.querySelector(".cat-shop-grid").addEventListener("click", (event) => {
      const entry = cosmetics.byId(event.target.closest("[data-item]")?.dataset.item);
      if (!entry) return;
      if (state.owned.includes(entry.id)) {
        equip(entry);
        return;
      }
      tryOn = { slot: entry.slot, id: entry.id };
      confirming = false;
      pickNote = null;
      renderShop();
    });
    modalEl.querySelector(".cat-shop-buy").addEventListener("click", () => {
      const entry = tryOn && cosmetics.byId(tryOn.id);
      if (!entry) return;
      if (entry.price >= CONFIRM_PRICE && !confirming) {
        confirming = true;
        pickNote = null;
        renderPick();
        return;
      }
      buy(entry);
    });
    modalEl.querySelector(".cat-shop-undo").addEventListener("click", () => {
      const id = tryOn?.id;
      pickNote = null;
      if (confirming) {
        confirming = false;
        renderPick();
        return;
      }
      tryOn = null;
      renderShop();
      modalEl.querySelector(`[data-item="${id}"]`)?.focus({ preventScroll: true });
    });
  }

  // Side panel switcher: "shelf" | "info" | "achievements".
  function showPanel(panel) {
    modalEl.querySelector(".cat-shop-shelf").classList.toggle("hidden", panel !== "shelf");
    modalEl.querySelector(".cat-shop-info").classList.toggle("hidden", panel !== "info");
    modalEl.querySelector(".cat-shop-achievements").classList.toggle("hidden", panel !== "achievements");
    const moreBtn = modalEl.querySelector(".cat-shop-more");
    moreBtn.textContent = panel === "info" ? "לחנות" : "עוד";
    moreBtn.setAttribute("aria-expanded", String(panel === "info"));
    const achBtn = modalEl.querySelector(".cat-shop-ach-btn");
    achBtn.textContent = panel === "achievements" ? "לחנות" : "הישגים";
    achBtn.setAttribute("aria-expanded", String(panel === "achievements"));
    achBtn.classList.toggle("is-gold", panel === "achievements");
    achBtn.classList.toggle("is-quiet", panel !== "achievements");
    if (panel === "achievements") renderAchievements();
  }

  function renderAchievements() {
    if (!modalEl) return;
    const grid = modalEl.querySelector(".cat-ach-grid");
    const countEl = modalEl.querySelector(".cat-ach-summary-count");
    if (!grid || !countEl) return;
    const prog = window.CatProgression;
    const data = (() => {
      try { return window.MikbatzAchievements?.() || null; } catch { return null; }
    })();
    if (!data || !Array.isArray(data.items)) {
      countEl.textContent = "—";
      grid.innerHTML = '<li class="muted">ההישגים ייטענו בעוד רגע…</li>';
      return;
    }
    countEl.textContent = `${data.unlockedCount} מתוך ${data.totalCount} הישגים`;
    grid.innerHTML = data.items.map((item) => {
      const pct = Math.min(100, Math.round((item.current / Math.max(1, item.target)) * 100));
      const ico = prog?.iconSvg ? prog.iconSvg(item.icon) : "";
      return `<li class="cat-ach-card${item.unlocked ? " is-unlocked" : ""}">
        <span class="cat-ach-icon" aria-hidden="true">${ico}</span>
        <div class="cat-ach-body">
          <div class="cat-ach-title">${item.title}</div>
          <div class="cat-ach-desc">${item.desc}</div>
          <div class="cat-ach-prog" role="progressbar" aria-valuemin="0" aria-valuemax="${item.target}" aria-valuenow="${item.current}"><i style="width:${pct}%"></i></div>
          <div class="cat-ach-count">${item.unlocked ? "הושג" : `${item.current}/${item.target}`}</div>
        </div>
      </li>`;
    }).join("");
    try { prog?.markAchievementsSeen?.(data.unlockedIds); } catch { /* ignore */ }
  }

  function unlockedAtLevel(level) {
    const lvl = Number(level);
    if (!Number.isFinite(lvl) || lvl < 1) return [];
    return cosmetics.CATALOG.filter((entry) => Number(entry.level) === lvl);
  }

  // The part of the 400x400 picture that shows the item: x, y, size. Measured
  // from the drawing itself, so new items need no settings.
  const SLOT_CROPS = {
    character: [40, 50, 350], color: [40, 50, 350], hat: [80, 30, 240], glasses: [80, 60, 240],
    shirt: [90, 165, 220], coat: [80, 160, 240], pants: [100, 200, 200], shoes: [90, 180, 220],
    item: [0, 0, 400], pet: [0, 0, 400], fx: [0, 0, 400],
  };
  const crops = new Map();
  function cropOf(entry) {
    const base = SLOT_CROPS[entry.slot] || SLOT_CROPS.fx;
    if (!entry.svg || entry.slot === "fx" || entry.slot === "color" || entry.slot === "character" || entry.slot === "pet" || entry.slot === "item") {
      return base;
    }
    if (!crops.has(entry.id)) {
      const probe = modalEl.querySelector(".cat-shop-probe g");
      probe.innerHTML = entry.svg;
      const box = probe.getBBox();
      probe.innerHTML = "";
      if (!box.width) return base; // the window is not on screen
      const size = Math.min(400, Math.max(box.width + 20, box.height + 20, entry.slot === "item" ? 200 : base[2]));
      const start = (at, length) => Math.max(0, Math.min(400 - size, at + length / 2 - size / 2));
      crops.set(entry.id, [start(box.x, box.width), start(box.y + HEADROOM_PX, box.height), size]);
    }
    return crops.get(entry.id);
  }

  const hasFixedFur = (equipped) => Boolean(cosmetics.CHARACTERS[equipped.character]?.fixedPaint);

  // The item alone on the user's character, without the other clothes.
  function renderThumb(entry) {
    if (entry.slot === "bg") return cosmetics.renderBackdropSvg({ bg: entry.id });
    const outfit = {
      ...DEFAULT_EQUIPPED,
      // A character with a fixed coat would make every color look the same.
      character: entry.slot === "color" && hasFixedFur(state.equipped) ? DEFAULT_EQUIPPED.character : state.equipped.character,
      color: state.equipped.color,
      bg: "",
      [entry.slot]: entry.id,
    };
    const [x, y, size] = cropOf(entry);
    return cosmetics.renderCatSvg(outfit).replace('viewBox="0 0 400 400"', `viewBox="${x} ${y} ${size} ${size}"`);
  }

  // Rebuilt only when its pictures change, so choosing an item keeps the
  // scroll position and the focus.
  function renderShelf(entries) {
    const key = activeSlot === "bg" ? activeSlot
      : activeSlot === "color" ? `${activeSlot} ${state.equipped.character}`
      : activeSlot === "character" ? `${activeSlot} ${state.equipped.color}`
      : `${activeSlot} ${state.equipped.color} ${state.equipped.character}`;
    if (key === shelfKey) return;
    const sameSlot = shelfKey.split(" ")[0] === activeSlot;
    shelfKey = key;
    modalEl.querySelector(".cat-shop-grid").innerHTML = entries.map((entry) => `
      <li><button type="button" class="cat-shop-item rarity-${entry.rarity}" data-item="${entry.id}">
        <span class="cat-shop-thumb" aria-hidden="true">${renderThumb(entry)}</span>
        <span class="cat-shop-item-name">${entry.name}</span>
        <span class="cat-shop-item-state"></span>
      </button></li>`).join("");
    if (!sameSlot) modalEl.querySelector(".cat-shop-shelf .cat-shop-scroll").scrollTop = 0;
  }

  function renderShop() {
    if (!modalEl) return;
    modalEl.querySelector(".cat-shop-balance-num").textContent = String(state.points);
    const publicToggle = modalEl.querySelector(".cat-shop-public-toggle");
    if (publicToggle) publicToggle.checked = isPublicFor(state, catApiContext()?.userId);
    const lvl = levelForLifetime(state.lifetime);
    modalEl.querySelector(".cat-shop-level").textContent = `רמה ${lvl.level}`;
    const pct = Math.min(100, Math.round((lvl.intoLevel / lvl.levelSpan) * 100));
    modalEl.querySelector(".cat-shop-level-fill").style.width = `${pct}%`;
    modalEl.querySelector(".cat-shop-level-num").textContent = `${lvl.intoLevel} / ${lvl.levelSpan}`;
    modalEl.querySelector(".cat-shop-level-bar").setAttribute("aria-valuenow", String(pct));
    modalEl.querySelector(".cat-shop-level-next").textContent =
      `עוד ${lvl.nextAt - state.lifetime} נקודות לרמה ${lvl.level + 1}`;
    if (tryOn && state.owned.includes(tryOn.id)) tryOn = null; // bought on another device
    const shown = effectiveEquipped();
    modalEl.querySelector(".cat-shop-cat").innerHTML = cosmetics.renderCatSvg(shown, {
      label: cosmetics.byId(shown.character)?.name || "דוקטור חתול",
    });

    for (const tab of modalEl.querySelectorAll("[data-slot]")) {
      const active = tab.dataset.slot === activeSlot;
      tab.classList.toggle("is-gold", active);
      tab.classList.toggle("is-quiet", !active);
      tab.setAttribute("aria-pressed", String(active));
    }
    const entries = cosmetics.CATALOG.filter((entry) => entry.slot === activeSlot);
    renderShelf(entries);
    const slotLabel = cosmetics.SLOTS.find((slot) => slot.id === activeSlot).label;
    modalEl.querySelector(".cat-shop-count").textContent =
      `${slotLabel}: ${entries.filter((entry) => state.owned.includes(entry.id)).length} מתוך ${entries.length} אצלך`;
    for (const card of modalEl.querySelectorAll("[data-item]")) {
      const entry = cosmetics.byId(card.dataset.item);
      const owned = state.owned.includes(entry.id);
      const worn = state.equipped[entry.slot] === entry.id;
      const locked = !owned && (entry.level || 1) > lvl.level;
      const chosen = tryOn?.slot === entry.slot ? tryOn.id === entry.id : worn;
      card.classList.toggle("is-worn", worn);
      card.classList.toggle("is-locked", locked);
      card.classList.toggle("can-buy", !owned && !locked && state.points >= entry.price);
      card.setAttribute("aria-pressed", String(chosen));
      card.querySelector(".cat-shop-item-state").innerHTML = worn ? "לבוש ✓"
        : owned ? "שלך"
        : locked ? `${cosmetics.icon("lock")}רמה ${entry.level}`
        : `${entry.price}${cosmetics.icon("coin")}`;
    }
    renderPick();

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

  // The chosen item beside the cat, with the one button that buys it.
  function renderPick() {
    if (!modalEl) return;
    const entry = tryOn && cosmetics.byId(tryOn.id);
    const buyBtn = modalEl.querySelector(".cat-shop-buy");
    buyBtn.classList.toggle("hidden", !entry);
    modalEl.querySelector(".cat-shop-undo").classList.toggle("hidden", !entry);
    let title = "חדר המדידה";
    let text = "לחיצה על פריט מלבישה אותו כאן. מדידה לא עולה נקודות.";
    if (entry) {
      const missing = entry.price - state.points;
      const locked = (entry.level || 1) > levelForLifetime(state.lifetime).level;
      if (locked || missing > 0) confirming = false;
      title = entry.name;
      text = confirming ? `יישארו לך ${-missing} נקודות`
        : `${RARITY_LABELS[entry.rarity] || entry.rarity} · ${
          locked ? `נפתח ברמה ${entry.level}`
            : missing > 0 ? `חסרות ${missing} נקודות`
            : coatOff() ? "במדידה, בלי החלוק"
            : "במדידה, עוד לא שלך"}`;
      buyBtn.disabled = locked || missing > 0;
      buyBtn.innerHTML = locked ? `${cosmetics.icon("lock")}<span>רמה ${entry.level}</span>`
        : confirming ? "כן, לפתוח"
        : `<span>פתח ב־${entry.price}</span>${cosmetics.icon("coin")}`;
    }
    if (activeSlot === "color" && !confirming && hasFixedFur(state.equipped)) {
      text = `ל${cosmetics.byId(state.equipped.character).name} יש פרווה קבועה, וצבע לא משנה אותה. הצבע יופיע בדמויות האחרות.`;
    }
    modalEl.querySelector(".cat-shop-pick-name").textContent = pickNote?.title || title;
    modalEl.querySelector(".cat-shop-pick-meta").textContent = pickNote?.text || text;
  }

  function openShop() {
    if (!modalEl) buildModal();
    if (!modalEl.classList.contains("hidden")) return;
    lastFocused = document.activeElement;
    tryOn = null;
    confirming = false;
    pickNote = null;
    refreshState();
    modalEl.classList.remove("hidden"); // first, so the item pictures can be measured
    showPanel("shelf");
    renderShop();
    window.MikbatzCatDialogs?.opened(modalEl, closeShop);
    modalEl.querySelector(".cat-shop-close")?.focus();
    syncHistory();
    void refreshUploads();
    scheduleSync(URGENT_SYNC_MS);
  }

  function openAchievements() {
    openShop();
    if (modalEl) showPanel("achievements");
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
    const charName = cosmetics.byId(state.equipped.character)?.name || "דוקטור חתול";
    const lvl = levelForLifetime(state.lifetime).level;
    const ach = (() => {
      try { return window.MikbatzAchievements?.() || null; } catch { return null; }
    })();
    const achPart = ach ? ` · ${ach.unlockedCount}/${ach.totalCount} הישגים` : "";
    return shareSvg(
      cosmetics.renderCatSvg(state.equipped, { label: charName }),
      `ה${charName} של ${nickname()}`,
      `רמה ${lvl}${achPart} · ${state.lifetime} נקודות · מקבץ 2`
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
  scheduleSync(URGENT_SYNC_MS); // fetch what other devices changed
  // Leaving the page: send a change that is still waiting.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden" && syncTimer && !catApiContext()?.progressPending?.()) {
      void syncCatState({ keepalive: true });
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
    syncReport,
    applySyncAck,
    syncProfile: () => scheduleSync(URGENT_SYNC_MS),
    syncHistory,
    openShop,
    openAchievements,
    closeShop,
    openCatArea,
    unlockedAtLevel,
    renderItemThumb: (entry) => renderThumb(entry),
    levelInfo: () => {
      refreshState();
      return levelForLifetime(state.lifetime);
    },
    getState: () => JSON.parse(JSON.stringify(state)),
    renderCatSvg: (equipped, opts) => cosmetics.renderCatSvg(equipped || state.equipped, opts),
  };
})();
