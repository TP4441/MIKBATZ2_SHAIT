(() => {
  "use strict";
  // The Dr. Cat shop state shared by a user's devices, and the rules that merge
  // it. Used by the shop (cat-shop.js) and by the Worker, so both sides agree.
  // Every part only grows or takes the latest choice, so merging is safe to
  // repeat and no bought item is ever dropped.
  //
  // A ledger: { v, base, prepaid, bought, paid, equipped, public, rewarded,
  // log, outfitRestored }. A device that has not synced yet sends `join`
  // (its totals) in place of base/prepaid/bought/paid.

  const DEFAULT_EQUIPPED = {
    hat: "hat-none", glasses: "glasses-none", shirt: "shirt-none",
    pants: "pants-none", coat: "coat-none", shoes: "shoes-none",
    item: "item-none", pet: "pet-none", bg: "bg-clinic", fx: "fx-none",
    color: "color-orange", character: "character-cat",
  };
  const FREE_COLORS = ["color-black", "color-white"];
  // Free clothes. Until version 2 they were the default outfit.
  const FREE_CLOTHES = {
    shirt: "shirt-tee", pants: "pants-jeans", coat: "coat-white", shoes: "shoes-sneakers",
  };
  const FREE_IDS = new Set([...Object.values(FREE_CLOTHES), ...FREE_COLORS]);
  const EMPTY_IDS = new Set(Object.values(DEFAULT_EQUIPPED));
  // Level curve on lifetime points: fast start (level 2 after one good
  // session, ~50 pts), then gradually slower. Cumulative thresholds:
  // L1 0, L2 50, L3 150, L4 300, L5 550, L6 900, L7 1400, L8 2100,
  // L9 3000, L10 4200; beyond that +1500 per level.
  const LEVEL_THRESHOLDS = [0, 50, 150, 300, 550, 900, 1400, 2100, 3000, 4200];
  const MAX_POINTS = 10000000;
  const MAX_KEYS = 20000;
  const MAX_KEY_LENGTH = 120;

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

  // Empty slot < free item < bought item.
  function itemRank(id) {
    if (EMPTY_IDS.has(id)) return 0;
    return FREE_IDS.has(id) ? 1 : 2;
  }

  // ---- Totals ----

  // What was earned after the devices joined. A question pays once a day, so
  // the same credit from two devices has one key and counts once.
  function earned(ledger) {
    const { base, paid } = ledger;
    const historyByQuestion = new Map();
    const liveDays = new Set();
    let total = 0;
    for (const [key, points] of Object.entries(paid)) {
      const [kind, id, day] = splitKey(key);
      if (kind === "a") {
        liveDays.add(`${id}|${day}`);
        total += points;
      } else if (kind === "n") {
        if (!base.notes[id]) total += points;
      } else if (kind === "u") {
        if (!base.uploads[id]) total += points;
      }
    }
    // Credits from history: once per question, and not for what a device had
    // already been paid for when it joined.
    for (const [key, points] of Object.entries(paid)) {
      const [kind, id, day] = splitKey(key);
      if (kind !== "h" || base.answers[id] || liveDays.has(`${id}|${day}`)) continue;
      historyByQuestion.set(id, Math.max(points, historyByQuestion.get(id) || 0));
    }
    for (const points of historyByQuestion.values()) total += points;
    return total;
  }

  // "a:<question>:<day>", "h:<question>:<day>", "n:<question>", "u:<upload>".
  function splitKey(key) {
    const kind = key.slice(0, 1);
    const rest = key.slice(2);
    if (kind !== "a" && kind !== "h") return [kind, rest, ""];
    const cut = rest.lastIndexOf(":");
    return [kind, rest.slice(0, cut), rest.slice(cut + 1)];
  }

  function spent(ledger) {
    let total = 0;
    for (const [id, price] of Object.entries(ledger.bought)) {
      if (!ledger.prepaid[id]) total += price;
    }
    return total;
  }

  function rawTotals(ledger) {
    const gained = earned(ledger);
    return {
      lifetime: ledger.base.lifetime + gained,
      balance: ledger.base.balance + gained - spent(ledger),
    };
  }

  // Balance and lifetime, with the admin's correction.
  function totals(ledger, adjust = 0) {
    const raw = rawTotals(ledger);
    const points = Math.max(0, raw.balance + adjust);
    return { points, lifetime: Math.max(points, raw.lifetime + adjust) };
  }

  // ---- Merge ----

  function emptyBase() {
    return { lifetime: 0, balance: 0, answers: {}, notes: {}, uploads: {}, unknownUploads: 0 };
  }

  function emptyLedger() {
    return {
      v: 1,
      base: emptyBase(),
      prepaid: {},
      bought: {},
      paid: {},
      equipped: {},
      public: { on: false, at: 0 },
      rewarded: { day: "", answers: {}, notes: 0, uploads: 0 },
      log: [],
      outfitRestored: false,
    };
  }

  function mergeEquipped(a = {}, b = {}) {
    const out = {};
    for (const slot of Object.keys(DEFAULT_EQUIPPED)) {
      const first = a[slot];
      const second = b[slot];
      if (!first || !second) {
        if (first || second) out[slot] = [...(first || second)];
        continue;
      }
      // The latest choice wins. Without one (state from before syncing), the
      // richer item wins, so a bare device never undresses the cat.
      const secondWins = second[1] > first[1] ||
        (second[1] === first[1] && itemRank(second[0]) > itemRank(first[0]));
      out[slot] = [...(secondWins ? second : first)];
    }
    return out;
  }

  function mergePublic(a, b) {
    if (a.at !== b.at) return { ...(a.at > b.at ? a : b) };
    return { on: a.on || b.on, at: a.at };
  }

  function mergeRewarded(a, b) {
    if (a.day !== b.day) {
      const later = a.day > b.day ? a : b;
      return { ...later, answers: { ...later.answers } };
    }
    const answers = { ...a.answers, ...b.answers };
    const notes = Object.keys(answers).filter((key) => key.startsWith("note:")).length;
    return {
      day: a.day,
      answers,
      notes: Math.max(a.notes, b.notes, notes),
      uploads: Math.max(a.uploads, b.uploads),
    };
  }

  function mergeLog(a, b) {
    const byKey = new Map();
    for (const entry of [...a, ...b]) {
      byKey.set(`${entry.ts}|${entry.action}|${entry.ref}|${entry.pts}`, entry);
    }
    return [...byKey.values()].sort((x, y) => x.ts - y.ts).slice(-50);
  }

  function unionParts(a, b) {
    const paid = { ...a.paid };
    for (const [key, points] of Object.entries(b.paid || {})) paid[key] = Math.max(points, paid[key] || 0);
    const bought = { ...a.bought };
    for (const [id, price] of Object.entries(b.bought || {})) {
      bought[id] = id in bought ? Math.min(price, bought[id]) : price;
    }
    return {
      v: 1,
      base: a.base,
      prepaid: { ...a.prepaid, ...b.prepaid },
      bought,
      paid,
      equipped: mergeEquipped(a.equipped, b.equipped),
      public: mergePublic(a.public, b.public),
      rewarded: mergeRewarded(a.rewarded, b.rewarded),
      log: mergeLog(a.log, b.log),
      outfitRestored: Boolean(a.outfitRestored || b.outfitRestored),
    };
  }

  function mergeBaseFlags(a, b) {
    return {
      answers: { ...a.answers, ...b.answers },
      notes: { ...a.notes, ...b.notes },
      uploads: { ...a.uploads, ...b.uploads },
      unknownUploads: Math.max(a.unknownUploads, b.unknownUploads),
    };
  }

  // A device's first sync: the higher of its totals and the shared ones wins.
  // Adding them up would pay the same answers twice.
  function join(ledger, incoming) {
    const { join: snapshot, ...common } = incoming;
    const flags = {
      answers: snapshot.answers, notes: snapshot.notes, uploads: snapshot.uploads,
      unknownUploads: snapshot.unknownUploads,
    };
    if (!ledger) {
      return {
        ...unionParts(emptyLedger(), { ...common, prepaid: snapshot.prepaid }),
        public: { ...common.public },
        rewarded: mergeRewarded(common.rewarded, common.rewarded),
        base: { lifetime: snapshot.lifetime, balance: snapshot.balance, ...mergeBaseFlags(emptyBase(), flags) },
      };
    }
    const before = rawTotals(ledger);
    const out = unionParts(ledger, { ...common, prepaid: snapshot.prepaid });
    out.base = { ...ledger.base, ...mergeBaseFlags(ledger.base, flags) };
    const gained = earned(out);
    out.base.lifetime = Math.max(ledger.base.lifetime, Math.max(before.lifetime, snapshot.lifetime) - gained);
    out.base.balance = Math.max(ledger.base.balance,
      Math.max(before.balance, snapshot.balance) - (gained - spent(out)));
    return out;
  }

  // merge(shared, incoming): `shared` is a ledger or null, `incoming` is a
  // ledger or a first-sync message.
  function merge(shared, incoming) {
    if (incoming.join) return join(shared, incoming);
    if (!shared) return unionParts(incoming, incoming);
    const out = unionParts(shared, incoming);
    out.base = {
      lifetime: Math.max(shared.base.lifetime, incoming.base.lifetime),
      balance: Math.max(shared.base.balance, incoming.base.balance),
      ...mergeBaseFlags(shared.base, incoming.base),
    };
    const short = Math.max(rawTotals(shared).lifetime, rawTotals(incoming).lifetime) - rawTotals(out).lifetime;
    if (short > 0) {
      out.base.lifetime += short;
      out.base.balance += short;
    }
    return out;
  }

  // Items that exist without a recorded choice, such as an already published
  // outfit, count as owned and fill slots that nobody chose.
  function addLegacyOutfit(ledger, equipped) {
    const slots = {};
    for (const [slot, id] of Object.entries(equipped || {})) {
      if (!(slot in DEFAULT_EQUIPPED)) continue;
      slots[slot] = [id, 0];
      if (itemRank(id) === 2 && !ledger.bought[id]) ledger.prepaid[id] = true;
    }
    ledger.equipped = mergeEquipped(ledger.equipped, slots);
    return ledger;
  }

  // Puts the original clothes on the slots nobody chose, once.
  function restoreOutfit(ledger) {
    if (ledger.outfitRestored) return ledger;
    for (const [slot, id] of Object.entries(FREE_CLOTHES)) {
      const current = ledger.equipped[slot];
      if (!current || (current[1] === 0 && itemRank(current[0]) === 0)) ledger.equipped[slot] = [id, 0];
    }
    ledger.outfitRestored = true;
    return ledger;
  }

  function equippedIds(ledger) {
    const out = { ...DEFAULT_EQUIPPED };
    for (const [slot, [id]] of Object.entries(ledger.equipped)) out[slot] = id;
    return out;
  }

  // ---- Validation of what a device sends ----

  const isObject = (value) => Boolean(value) && typeof value === "object" && !Array.isArray(value);
  const int = (value, min, max) => (Number.isInteger(value) && value >= min && value <= max ? value : null);

  // Keeps the entries that pass `read`, which returns undefined to drop one.
  function readMap(raw, read) {
    const out = {};
    if (!isObject(raw)) return out;
    let count = 0;
    for (const [key, value] of Object.entries(raw)) {
      if (!key || key.length > MAX_KEY_LENGTH || key === "__proto__") continue;
      const kept = read(value, key);
      if (kept === undefined) continue;
      out[key] = kept;
      count += 1;
      if (count >= MAX_KEYS) break;
    }
    return out;
  }

  const flags = (raw) => readMap(raw, (value) => (value === true ? true : undefined));

  // Returns a clean copy, or null when the message is not usable.
  function sanitize(input, { catalogBySlot, now = Date.now() }) {
    if (!isObject(input) || input.v !== 1) return null;
    const ids = new Set(Object.values(catalogBySlot).flat());
    const equipped = {};
    for (const [slot, allowed] of Object.entries(catalogBySlot)) {
      const value = isObject(input.equipped) ? input.equipped[slot] : null;
      if (!Array.isArray(value) || !allowed.includes(value[0])) continue;
      // A device clock that runs ahead must not win forever.
      equipped[slot] = [value[0], Math.min(now, int(value[1], 0, Number.MAX_SAFE_INTEGER) || 0)];
    }
    const publicRaw = isObject(input.public) ? input.public : {};
    const rewarded = isObject(input.rewarded) ? input.rewarded : {};
    const out = {
      v: 1,
      equipped,
      public: { on: publicRaw.on === true, at: Math.min(now, int(publicRaw.at, 0, Number.MAX_SAFE_INTEGER) || 0) },
      rewarded: {
        day: /^\d{4}-\d{2}-\d{2}$/.test(rewarded.day) ? rewarded.day : "",
        answers: flags(rewarded.answers),
        notes: int(rewarded.notes, 0, 1000) || 0,
        uploads: int(rewarded.uploads, 0, 1000) || 0,
      },
      log: (Array.isArray(input.log) ? input.log.slice(-50) : [])
        .filter((entry) => isObject(entry) && Number.isFinite(entry.ts) && Number.isInteger(entry.pts))
        .map((entry) => ({
          ts: entry.ts,
          action: String(entry.action || "").slice(0, 20),
          ref: String(entry.ref || "").slice(0, MAX_KEY_LENGTH),
          pts: entry.pts,
          ...(entry.action === "history" ? {
            answers: int(entry.answers, 0, MAX_POINTS) || 0,
            notes: int(entry.notes, 0, MAX_POINTS) || 0,
            uploads: int(entry.uploads, 0, MAX_POINTS) || 0,
          } : {}),
        })),
      outfitRestored: input.outfitRestored === true,
    };
    const owned = (raw) => readMap(raw, (value, id) => (value === true && ids.has(id) ? true : undefined));
    const readBase = (raw) => {
      const lifetime = int(raw.lifetime, -MAX_POINTS, MAX_POINTS);
      const balance = int(raw.balance, -MAX_POINTS, MAX_POINTS);
      if (lifetime === null || balance === null) return null;
      return {
        lifetime,
        balance,
        answers: flags(raw.answers),
        notes: flags(raw.notes),
        uploads: flags(raw.uploads),
        unknownUploads: int(raw.unknownUploads, 0, MAX_KEYS) || 0,
      };
    };
    if (isObject(input.join)) {
      const base = readBase(input.join);
      if (!base) return null;
      return { ...out, join: { ...base, prepaid: owned(input.join.prepaid) } };
    }
    const base = isObject(input.base) ? readBase(input.base) : null;
    if (!base) return null;
    return {
      ...out,
      base,
      prepaid: owned(input.prepaid),
      bought: readMap(input.bought, (price, id) => (ids.has(id) && int(price, 0, 100000) !== null ? price : undefined)),
      paid: readMap(input.paid, (points, key) => (/^[ahnu]:./.test(key) && int(points, 0, 10) !== null ? points : undefined)),
    };
  }

  const api = {
    DEFAULT_EQUIPPED, FREE_COLORS, FREE_CLOTHES, LEVEL_THRESHOLDS, levelForLifetime, itemRank,
    emptyLedger, earned, spent, totals, merge, addLegacyOutfit, restoreOutfit, equippedIds, sanitize,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else window.CatLedger = api;
})();
