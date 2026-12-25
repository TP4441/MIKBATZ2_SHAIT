// @ts-check
(() => {
  "use strict";

  // Pure Flashcards & Spaced-Repetition (SM-2) Engine for Mikbatz 2.
  // Exposes window.MikbatzFlashcards in the browser and module.exports in Node.
  // Zero DOM / storage dependencies so all scheduling, classification, parsing,
  // and multi-device merge rules are deterministic and unit-tested.

  const DAY_MS = 86400000;
  const HOUR_MS = 3600000;
  const MIN_MS = 60000;
  const DEFAULT_EASE = 2.5;
  const MIN_EASE = 1.3;
  const MAX_EASE = 3.5;
  const LEECH_LAPSES = 3;
  const DEFAULT_NEW_LIMIT = 15;
  const MAX_CUSTOM_CARDS = 500;
  const MAX_SRS_ENTRIES = 5000;
  const MAX_TEXT_LEN = 2000;
  const MAX_SHORT_LEN = 160;
  const VALID_STATES = new Set(["new", "learning", "review", "relearning"]);
  const DECK_IDS = ["daily", "answered", "weak", "personal", "new", "cram"];

  function clamp(num, min, max) {
    return Math.max(min, Math.min(max, num));
  }

  function round2(num) {
    return Math.round(num * 100) / 100;
  }

  function hashString(str) {
    const s = String(str || "");
    let h = 2166136261;
    for (let i = 0; i < s.length; i += 1) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function sanitizeText(val, maxLen = MAX_TEXT_LEN) {
    if (typeof val !== "string") return "";
    return val.replace(/\r\n/g, "\n").trim().slice(0, maxLen);
  }

  function getOptionText(opt) {
    if (typeof opt === "string") return opt.trim();
    if (opt && typeof opt === "object" && typeof opt.text === "string") return opt.text.trim();
    return "";
  }

  function getCorrectIndices(q) {
    if (Array.isArray(q?.correct) && q.correct.length > 0) {
      return q.correct.filter((idx) => Number.isInteger(idx) && idx >= 0);
    }
    if (Number.isInteger(q?.answer) && q.answer >= 0) {
      return [q.answer];
    }
    return [];
  }

  // ---- SM-2 SRS State & Scheduling ----

  function normalizeSrsEntry(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      return {
        state: "new",
        reps: 0,
        intervalDays: 0,
        ease: DEFAULT_EASE,
        dueAt: 0,
        lapses: 0,
        lastGrade: 0,
        updatedAt: 0,
      };
    }
    const state = VALID_STATES.has(raw.state) ? raw.state : "new";
    const reps = Math.max(0, Math.min(1000, Math.floor(Number(raw.reps) || 0)));
    const intervalDays = clamp(Number(raw.intervalDays) || 0, 0, 3650);
    const ease = round2(clamp(Number(raw.ease) || DEFAULT_EASE, MIN_EASE, MAX_EASE));
    const dueAt = Math.max(0, Math.floor(Number(raw.dueAt) || 0));
    const lapses = Math.max(0, Math.min(1000, Math.floor(Number(raw.lapses) || 0)));
    const lastGrade = clamp(Math.floor(Number(raw.lastGrade) || 0), 0, 4);
    const updatedAt = Math.max(0, Math.floor(Number(raw.updatedAt) || 0));
    return { state, reps, intervalDays: round2(intervalDays), ease, dueAt, lapses, lastGrade, updatedAt };
  }

  function normalizeGrade(grade) {
    const n = Math.floor(Number(grade));
    if (n <= 1) return 1;
    if (n === 2) return 2;
    if (n === 3) return 3;
    return 4;
  }

  /**
   * SM-2 improved scheduling.
   * Supports 4-grade mode (1 Again, 2 Hard, 3 Good, 4 Easy) and
   * 2-grade fast mode (map "לא ידעתי" -> 1, "ידעתי" -> 3).
   */
  function scheduleReview(rawCard, gradeInput, nowInput = Date.now()) {
    const now = Math.max(0, Math.floor(Number(nowInput) || Date.now()));
    const grade = normalizeGrade(gradeInput);
    const card = normalizeSrsEntry(rawCard);

    let { state, reps, intervalDays, ease, lapses } = card;
    let dueAt = now;

    if (grade === 1) {
      // Again / לא ידעתי — requeued in current session + 10m dueAt
      lapses += 1;
      state = reps > 0 || state === "review" ? "relearning" : "learning";
      reps = 0;
      intervalDays = 0;
      ease = round2(clamp(ease - 0.2, MIN_EASE, MAX_EASE));
      dueAt = now + 10 * MIN_MS;
    } else if (grade === 2) {
      // Hard / קשה
      if (state === "review" && intervalDays >= 1) {
        intervalDays = Math.max(1, Math.round(intervalDays * 1.2));
        dueAt = now + intervalDays * DAY_MS;
      } else {
        intervalDays = 0.5;
        state = "learning";
        dueAt = now + 12 * HOUR_MS;
      }
      ease = round2(clamp(ease - 0.15, MIN_EASE, MAX_EASE));
    } else if (grade === 3) {
      // Good / טוב (also used by 2-grade "ידעתי")
      if (reps === 0) {
        intervalDays = 1;
        reps = 1;
      } else if (reps === 1) {
        intervalDays = 6;
        reps = 2;
      } else {
        const baseDays = Math.max(1, intervalDays);
        intervalDays = Math.max(reps + 1, Math.round(baseDays * ease));
        reps += 1;
      }
      state = "review";
      dueAt = now + intervalDays * DAY_MS;
    } else {
      // Easy / קל
      if (reps === 0) {
        intervalDays = 4;
        reps = 1;
      } else if (reps === 1) {
        intervalDays = 10;
        reps = 2;
      } else {
        const baseDays = Math.max(2, intervalDays);
        intervalDays = Math.max(reps + 2, Math.round(baseDays * ease * 1.3));
        reps += 1;
      }
      ease = round2(clamp(ease + 0.15, MIN_EASE, MAX_EASE));
      state = "review";
      dueAt = now + intervalDays * DAY_MS;
    }

    return {
      state,
      reps,
      intervalDays: round2(clamp(intervalDays, 0, 3650)),
      ease,
      dueAt,
      lapses,
      lastGrade: grade,
      updatedAt: now,
    };
  }

  function formatIntervalLabel(intervalDays, dueAt = 0, now = 0) {
    if (intervalDays === 0) {
      const mins = dueAt > now ? Math.max(1, Math.round((dueAt - now) / MIN_MS)) : 10;
      return `${mins} דק׳`;
    }
    if (intervalDays < 1) {
      const hours = Math.max(1, Math.round(intervalDays * 24));
      return `${hours} ש׳`;
    }
    const days = Math.round(intervalDays);
    if (days === 1) return "יום";
    if (days === 2) return "יומיים";
    if (days < 14) return `${days} ימים`;
    if (days < 30) {
      const weeks = Math.round(days / 7);
      return weeks <= 1 ? "שבוע" : `${weeks} שבועות`;
    }
    if (days < 365) {
      const months = Math.round(days / 30);
      return months <= 1 ? "חודש" : `${months} חודשים`;
    }
    const years = round2(days / 365);
    return years <= 1.2 ? "שנה" : `${Math.round(years)} שנים`;
  }

  function previewIntervals(rawCard, now = Date.now()) {
    const out = {};
    for (const grade of [1, 2, 3, 4]) {
      const next = scheduleReview(rawCard, grade, now);
      out[grade] = formatIntervalLabel(next.intervalDays, next.dueAt, now);
    }
    return out;
  }

  function isLeech(rawCard) {
    return (Number(rawCard?.lapses) || 0) >= LEECH_LAPSES;
  }

  // ---- Card Classification ----

  const NEGATIVE_FRAME_RE =
    /(?:אינו|אינה|אינם|אינן|יוצא[\s-]?דופן|פרט\s+ל|מלבד|לא\s+נכון|לא\s+נכונה|איזה\s+מהבאים\s+לא|איזו\s+מהבאות\s+לא|מה\s+מהבאים\s+לא|היגד\s+שגוי|טענה\s+שגויה|אמירה\s+שגויה|הצהרה\s+שגויה|\bEXCEPT\b|\bNOT\s+(?:true|correct|associated|a\s+cause)\b)/i;

  const OPEN_TOPIC_RE =
    /^(?:מה|איך|אילו|תאר|פרט|הסבר|השווה|סמן את המשפט הנכון|בנוגע ל|לגבי|בהתייחס ל)/;

  /**
   * Classifies a flashcard item into:
   * - "custom": user-created / Dr. Cat card
   * - "negative": negative/exception stem (better handled via T/F or option compare)
   * - "open_topic": very short/broad prompt where free recall may benefit from hints/T/F
   * - "direct": clinical vignette / direct recall question
   */
  function classifyCard(q) {
    if (!q || typeof q !== "object") return "direct";
    if (q.isCustomFlashcard || q.kind === "custom-flashcard" || q.cardType === "custom") {
      return "custom";
    }
    const stem = String(q.stem || "").trim();
    if (!stem) return "direct";
    if (NEGATIVE_FRAME_RE.test(stem)) {
      return "negative";
    }
    const isShort = stem.length < 62;
    const isVague = /(?:איזה מהבאים|איזו מהבאות|מה מהבאים|מה נכון לגבי|סמן את (?:התשובה|ההיגד)|בחר את)/.test(stem);
    if (isShort && (isVague || OPEN_TOPIC_RE.test(stem))) {
      return "open_topic";
    }
    if (isVague && stem.length < 85 && !/\d/.test(stem)) {
      return "open_topic";
    }
    return "direct";
  }

  // ---- Custom Flashcard Schema ----

  function normalizeCustomFlashcard(raw, fallbackId = "") {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    const id = sanitizeText(raw.id || fallbackId, 100);
    const front = sanitizeText(raw.front, MAX_TEXT_LEN);
    const back = sanitizeText(raw.back, MAX_TEXT_LEN);
    if (!id || !front || !back) return null;
    const createdAt = Math.max(0, Math.floor(Number(raw.createdAt) || Date.now()));
    const updatedAt = Math.max(createdAt, Math.floor(Number(raw.updatedAt) || createdAt));
    return {
      id,
      front,
      back,
      pearl: sanitizeText(raw.pearl || "", 500),
      subject: sanitizeText(raw.subject || "", 80),
      topic: sanitizeText(raw.topic || "", MAX_SHORT_LEN),
      sourceQuestionId: sanitizeText(raw.sourceQuestionId || "", 100),
      createdBy: raw.createdBy === "dr-cat" ? "dr-cat" : "manual",
      createdAt,
      updatedAt,
    };
  }

  // The merge drops the oldest cards above the limit, so new ones must be refused before that.
  function isCustomDeckFull(customFlashcards) {
    return Object.keys(customFlashcards || {}).length >= MAX_CUSTOM_CARDS;
  }

  function makeCustomFlashcardId(now = Date.now()) {
    const rand = Math.random().toString(36).slice(2, 8);
    return `cfc_${Math.floor(now)}_${rand}`;
  }

  function customCardToQueueItem(card) {
    return {
      id: card.id,
      isCustomFlashcard: true,
      cardType: "custom",
      subject: card.subject || "אישיות",
      topic: card.topic || "",
      front: card.front,
      back: card.back,
      pearl: card.pearl || "",
      sourceQuestionId: card.sourceQuestionId || "",
      createdBy: card.createdBy || "manual",
      createdAt: card.createdAt || 0,
      updatedAt: card.updatedAt || 0,
      stem: card.front,
      options: [],
      correct: [],
      images: [],
    };
  }

  // ---- Hint Ladder & True/False Generator ----

  function buildHintStep(q, step) {
    const level = Math.max(1, Math.min(3, Math.floor(Number(step) || 1)));
    const options = Array.isArray(q?.options) ? q.options : [];
    const correctIndices = getCorrectIndices(q);
    const correctIdx = correctIndices.length > 0 ? correctIndices[0] : -1;

    if (level === 1) {
      const answerText = correctIdx >= 0 ? getOptionText(options[correctIdx]) : "";
      const words = answerText ? answerText.split(/\s+/).filter(Boolean) : [];
      let opener = "";
      if (words.length >= 4) {
        opener = `התשובה פותחת ב״${words[0]}״ (${words.length} מילים)`;
      } else if (answerText.length > 0) {
        opener = `אות ראשונה: ״${answerText[0]}״ (${words.length || 1} מילים)`;
      }
      return {
        type: "meta",
        step: 1,
        subject: q?.subject || "",
        topic: q?.topic || "",
        opener,
      };
    }

    if (level === 2) {
      if (options.length < 2 || correctIdx < 0) {
        return { type: "meta", step: 2, subject: q?.subject || "", topic: q?.topic || "", opener: "" };
      }
      const wrongIndices = [];
      for (let i = 0; i < options.length; i += 1) {
        if (!correctIndices.includes(i)) wrongIndices.push(i);
      }
      if (wrongIndices.length === 0) {
        return { type: "all_options", step: 2, indices: options.map((_, i) => i) };
      }
      const pick = wrongIndices[hashString(q.id || q.stem) % wrongIndices.length];
      const pair = [correctIdx, pick].sort((a, b) => a - b);
      return { type: "fifty_fifty", step: 2, indices: pair };
    }

    return {
      type: "all_options",
      step: 3,
      indices: options.map((_, i) => i),
    };
  }

  /**
   * Builds a True/False prompt from an MCQ.
   * Properly inverts negative/exception questions so the marked "correct"
   * option (which is the false/exception claim in the MCQ) expects FALSE.
   */
  function buildTrueFalsePrompt(q, seed = "") {
    if (!q || q.isCustomFlashcard) return null;
    const options = Array.isArray(q.options) ? q.options : [];
    const correctIndices = getCorrectIndices(q);
    if (options.length < 2 || correctIndices.length === 0) return null;

    const cardType = classifyCard(q);
    const isNegative = cardType === "negative";
    const h = hashString(`${q.id || ""}|${seed}|tf`);
    const pickCorrect = (h & 1) === 0;

    let optionIdx;
    if (pickCorrect) {
      optionIdx = correctIndices[(h >>> 1) % correctIndices.length];
    } else {
      const wrongIndices = [];
      for (let i = 0; i < options.length; i += 1) {
        if (!correctIndices.includes(i)) wrongIndices.push(i);
      }
      if (wrongIndices.length === 0) {
        optionIdx = correctIndices[0];
      } else {
        optionIdx = wrongIndices[(h >>> 1) % wrongIndices.length];
      }
    }

    const statement = getOptionText(options[optionIdx]);
    if (!statement) return null;
    const isMarkedOption = correctIndices.includes(optionIdx);
    const expectedIsTrue = isNegative ? !isMarkedOption : isMarkedOption;

    return {
      optionIdx,
      statement,
      expectedIsTrue,
      isNegative,
      correctExplanation: correctIndices.map((idx) => getOptionText(options[idx])).filter(Boolean).join(" / "),
    };
  }

  // ---- Interleaving & Deck Queue Builder ----

  function interleaveByTopic(items) {
    if (!Array.isArray(items) || items.length <= 2) return Array.isArray(items) ? items.slice() : [];
    const buckets = new Map();
    for (const item of items) {
      const key = `${item?.subject || "_"}|${item?.topic || "_"}`;
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(item);
    }
    // Sort buckets largest-first so large topics spread evenly across the queue.
    const queues = Array.from(buckets.values()).sort((a, b) => b.length - a.length);
    const result = [];
    let added = true;
    while (added) {
      added = false;
      for (const q of queues) {
        if (q.length > 0) {
          result.push(q.shift());
          added = true;
        }
      }
    }
    return result;
  }

  function isCardDue(entry, now) {
    if (!entry || entry.state === "new") return false;
    return (Number(entry.dueAt) || 0) <= now;
  }

  function isCardMastered(entry) {
    return Boolean(entry && entry.state === "review" && entry.reps >= 2 && entry.intervalDays >= 6);
  }

  function isCardLearning(entry) {
    if (!entry || entry.state === "new") return false;
    if (entry.state === "learning" || entry.state === "relearning") return true;
    return !isCardMastered(entry);
  }

  function isCardWeak(q, attempts, flags, srsEntry) {
    if (q?.isCustomFlashcard) {
      return isLeech(srsEntry) || (srsEntry?.lastGrade === 1);
    }
    const att = attempts?.[q.id];
    const fl = flags?.[q.id] || {};
    return Boolean(
      (att && !att.isCorrect) ||
      fl.star ||
      fl.unsure ||
      isLeech(srsEntry)
    );
  }

  function sortCustomCards(customList) {
    return customList
      .slice()
      .sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0));
  }

  function computeDeckStats({
    questions = [],
    customFlashcards = {},
    srsMap = {},
    attempts = {},
    flags = {},
    now = Date.now(),
  } = {}) {
    const customList = Object.values(customFlashcards || {})
      .map((c) => normalizeCustomFlashcard(c))
      .filter(Boolean);

    let dueCount = 0;
    let learningCount = 0;
    let masteredCount = 0;
    let leechCount = 0;
    let answeredCount = 0;
    let weakCount = 0;
    let newCount = 0;

    for (const q of questions) {
      const entry = srsMap?.[q.id];
      if (!entry || entry.state === "new" || !entry.updatedAt) {
        newCount += 1;
      } else {
        if (isCardDue(entry, now)) dueCount += 1;
        if (isCardMastered(entry)) masteredCount += 1;
        else learningCount += 1;
        if (isLeech(entry)) leechCount += 1;
      }
      if (attempts?.[q.id]) answeredCount += 1;
      if (isCardWeak(q, attempts, flags, entry)) weakCount += 1;
    }

    let personalDueCount = 0;
    for (const c of customList) {
      const entry = srsMap?.[c.id];
      if (!entry || entry.state === "new" || !entry.updatedAt) {
        personalDueCount += 1;
      } else {
        if (isCardDue(entry, now)) {
          dueCount += 1;
          personalDueCount += 1;
        }
        if (isCardMastered(entry)) masteredCount += 1;
        else learningCount += 1;
        if (isLeech(entry)) {
          leechCount += 1;
          weakCount += 1;
        } else if (entry.lastGrade === 1) {
          weakCount += 1;
        }
      }
    }

    return {
      dueCount,
      learningCount,
      masteredCount,
      leechCount,
      answeredCount,
      weakCount,
      personalCount: customList.length,
      personalDueCount,
      newCount,
      totalCards: questions.length + customList.length,
    };
  }

  function buildStudyQueue({
    deck = "daily",
    questions = [],
    customFlashcards = {},
    srsMap = {},
    attempts = {},
    flags = {},
    now = Date.now(),
    newLimit = DEFAULT_NEW_LIMIT,
    includePersonalInDaily = true,
  } = {}) {
    const safeDeck = DECK_IDS.includes(deck) ? deck : "daily";
    const customItems = sortCustomCards(
      Object.values(customFlashcards || {})
        .map((c) => normalizeCustomFlashcard(c))
        .filter(Boolean)
    ).map(customCardToQueueItem);

    const hasSrs = (id) => Boolean(srsMap?.[id] && srsMap[id].updatedAt > 0 && srsMap[id].state !== "new");

    if (safeDeck === "personal") {
      const due = [];
      const rest = [];
      for (const item of customItems) {
        if (isCardDue(srsMap?.[item.id], now) || !hasSrs(item.id)) due.push(item);
        else rest.push(item);
      }
      return [...due, ...rest];
    }

    if (safeDeck === "answered") {
      const pool = questions.filter((q) => Boolean(attempts?.[q.id]));
      const due = pool.filter((q) => hasSrs(q.id) && isCardDue(srsMap[q.id], now));
      const fresh = pool.filter((q) => !hasSrs(q.id));
      const scheduled = pool
        .filter((q) => hasSrs(q.id) && !isCardDue(srsMap[q.id], now))
        .sort((a, b) => (srsMap[a.id].dueAt || 0) - (srsMap[b.id].dueAt || 0));
      return [...interleaveByTopic(due), ...interleaveByTopic(fresh), ...scheduled];
    }

    if (safeDeck === "weak") {
      const weakQ = questions.filter((q) => isCardWeak(q, attempts, flags, srsMap?.[q.id]));
      const weakCustom = customItems.filter((c) => isCardWeak(c, attempts, flags, srsMap?.[c.id]));
      return interleaveByTopic([...weakCustom, ...weakQ]);
    }

    if (safeDeck === "new") {
      const freshQ = questions.filter((q) => !hasSrs(q.id));
      const freshC = includePersonalInDaily ? customItems.filter((c) => !hasSrs(c.id)) : [];
      return interleaveByTopic([...freshC, ...freshQ]);
    }

    if (safeDeck === "cram") {
      return interleaveByTopic([...questions]);
    }

    // "daily": relearning/due first (including due custom cards), then up to newLimit new cards
    const relearning = [];
    const due = [];
    const fresh = [];
    const pool = includePersonalInDaily ? [...customItems, ...questions] : questions.slice();
    for (const item of pool) {
      const entry = srsMap?.[item.id];
      if (!hasSrs(item.id)) {
        fresh.push(item);
      } else if (entry.state === "relearning" || entry.state === "learning") {
        if ((entry.dueAt || 0) <= now) relearning.push(item);
      } else if (isCardDue(entry, now)) {
        due.push(item);
      }
    }
    const freshPersonal = fresh.filter((item) => item.isCustomFlashcard);
    const freshQuestions = fresh.filter((item) => !item.isCustomFlashcard);
    const cap = Math.max(0, Math.floor(Number(newLimit) || DEFAULT_NEW_LIMIT));
    const chosenFresh = [...freshPersonal, ...interleaveByTopic(freshQuestions)].slice(0, cap);
    return [...relearning, ...interleaveByTopic(due), ...chosenFresh];
  }

  function requeueCard(queue, currentIndex, card, offset = 3) {
    if (!Array.isArray(queue) || !card) return [];
    const next = queue.slice();
    const safeOffset = Math.max(1, Math.floor(Number(offset) || 3));
    const insertAt = Math.min(next.length, Math.max(currentIndex + 1, currentIndex + safeOffset));
    next.splice(insertAt, 0, card);
    return next;
  }

  // ---- AI Flashcard Parser (from Dr. Cat chat responses) ----

  function parseKeyValueBlock(blockBody) {
    const fields = {};
    let currentKey = "";
    const keyMap = {
      focus: "focus",
      "מיקוד": "focus",
      subject: "subject",
      "מקצוע": "subject",
      topic: "topic",
      "תת-נושא": "topic",
      "נושא": "topic",
      front: "front",
      "חזית": "front",
      "שאלה": "front",
      back: "back",
      "גב": "back",
      "תשובה": "back",
      pearl: "pearl",
      "פנינה": "pearl",
      mnemonic: "pearl",
      "זיכרון": "pearl",
    };

    for (const rawLine of String(blockBody || "").split(/\r?\n/)) {
      const m = rawLine.match(/^\s*(?:[-*•]\s*)?\*{0,2}([A-Za-z\u0590-\u05FF\-]+)\*{0,2}\s*:\s*\*{0,2}\s*(.*)$/);
      if (m) {
        const mapped = keyMap[m[1].toLowerCase()] || keyMap[m[1]];
        if (mapped) {
          currentKey = mapped;
          const val = m[2].replace(/^\*+\s*/, "").trim();
          fields[currentKey] = val;
          continue;
        }
      }
      if (currentKey && rawLine.trim()) {
        fields[currentKey] = fields[currentKey]
          ? `${fields[currentKey]}\n${rawLine.trim()}`
          : rawLine.trim();
      }
    }
    return fields;
  }

  /**
   * Extracts a structured flashcard proposal from Dr. Cat's reply.
   * Supports `:::flashcard ... :::` (even while streaming/unclosed),
   * fenced ```json { "front": ..., "back": ... } ```, and labeled
   * front/back (חזית/גב) fallback blocks.
   */
  function parseAiFlashcardFromText(rawText) {
    const text = String(rawText || "");
    if (!text.trim()) return { card: null, cleanText: "", isIncomplete: false };

    const stripEmptyFences = (str) =>
      String(str || "")
        .replace(/```(?:[a-z]+)?(?:[ \t]*\r?\n)+[ \t]*```/gi, "")
        .replace(/\n{3,}/g, "\n\n")
        .trim();

    // 1. Primary format: :::flashcard ... :::
    const closedRe = /:::flashcard[ \t]*\r?\n([\s\S]*?)\r?\n[ \t]*:::/i;
    const closedMatch = text.match(closedRe);
    if (closedMatch) {
      const parsed = parseKeyValueBlock(closedMatch[1]);
      const cleanText = stripEmptyFences(text.replace(closedMatch[0], ""));
      if (parsed.front && parsed.back) {
        return {
          card: {
            focus: sanitizeText(parsed.focus || "", MAX_SHORT_LEN),
            front: sanitizeText(parsed.front, MAX_TEXT_LEN),
            back: sanitizeText(parsed.back, MAX_TEXT_LEN),
            pearl: sanitizeText(parsed.pearl || "", 500),
            subject: sanitizeText(parsed.subject || "", 80),
            topic: sanitizeText(parsed.topic || parsed.focus || "", MAX_SHORT_LEN),
            createdBy: "dr-cat",
          },
          cleanText,
          isIncomplete: false,
        };
      }
    }

    // 2. Partial streaming block: :::flashcard ... (no closing ::: yet)
    const openRe = /:::flashcard[ \t]*\r?\n([\s\S]*)$/i;
    const openMatch = text.match(openRe);
    if (openMatch) {
      const parsed = parseKeyValueBlock(openMatch[1]);
      const cleanText = stripEmptyFences(text.replace(openMatch[0], ""));
      if (parsed.front || parsed.back) {
        return {
          card: {
            focus: sanitizeText(parsed.focus || "", MAX_SHORT_LEN),
            front: sanitizeText(parsed.front || "", MAX_TEXT_LEN),
            back: sanitizeText(parsed.back || "", MAX_TEXT_LEN),
            pearl: sanitizeText(parsed.pearl || "", 500),
            subject: sanitizeText(parsed.subject || "", 80),
            topic: sanitizeText(parsed.topic || parsed.focus || "", MAX_SHORT_LEN),
            createdBy: "dr-cat",
          },
          cleanText,
          isIncomplete: true,
        };
      }
    }

    // 3. Fallback: fenced JSON object containing "front" and "back"
    const jsonRe = /```(?:json)?[ \t]*\r?\n(\{[\s\S]*?\})\r?\n?```/i;
    const jsonMatch = text.match(jsonRe);
    if (jsonMatch) {
      try {
        const obj = JSON.parse(jsonMatch[1]);
        if (obj && typeof obj === "object" && typeof obj.front === "string" && typeof obj.back === "string") {
          const cleanText = stripEmptyFences(text.replace(jsonMatch[0], ""));
          return {
            card: {
              focus: sanitizeText(obj.focus || "", MAX_SHORT_LEN),
              front: sanitizeText(obj.front, MAX_TEXT_LEN),
              back: sanitizeText(obj.back, MAX_TEXT_LEN),
              pearl: sanitizeText(obj.pearl || "", 500),
              subject: sanitizeText(obj.subject || "", 80),
              topic: sanitizeText(obj.topic || obj.focus || "", MAX_SHORT_LEN),
              createdBy: "dr-cat",
            },
            cleanText,
            isIncomplete: false,
          };
        }
      } catch {
        // Ignore malformed JSON inside ordinary replies
      }
    }

    // 4. Fallback: explicit labeled front/back (חזית/גב) fields without :::flashcard fence
    const hasFrontLabel = /^\s*(?:[-*•]\s*)?\*{0,2}(?:front|חזית)\*{0,2}\s*:/im.test(text);
    const hasBackLabel = /^\s*(?:[-*•]\s*)?\*{0,2}(?:back|גב)\*{0,2}\s*:/im.test(text);
    if (hasFrontLabel && hasBackLabel) {
      const parsed = parseKeyValueBlock(text);
      if (parsed.front && parsed.back) {
        const cleanLines = text
          .split(/\r?\n/)
          .filter((line) => !/^\s*(?:[-*•]\s*)?\*{0,2}(?:focus|מיקוד|subject|מקצוע|topic|תת-נושא|נושא|front|חזית|back|גב|pearl|פנינה|mnemonic|זיכרון)\*{0,2}\s*:/i.test(line));
        return {
          card: {
            focus: sanitizeText(parsed.focus || "", MAX_SHORT_LEN),
            front: sanitizeText(parsed.front, MAX_TEXT_LEN),
            back: sanitizeText(parsed.back, MAX_TEXT_LEN),
            pearl: sanitizeText(parsed.pearl || "", 500),
            subject: sanitizeText(parsed.subject || "", 80),
            topic: sanitizeText(parsed.topic || parsed.focus || "", MAX_SHORT_LEN),
            createdBy: "dr-cat",
          },
          cleanText: stripEmptyFences(cleanLines.join("\n")),
          isIncomplete: false,
        };
      }
    }

    return { card: null, cleanText: text, isIncomplete: false };
  }

  // ---- Multi-Device LWW Merge Helpers ----

  function mergeSrsMaps(baseMap, incomingMap, resetAt = 0) {
    const b = baseMap && typeof baseMap === "object" && !Array.isArray(baseMap) ? baseMap : {};
    const i = incomingMap && typeof incomingMap === "object" && !Array.isArray(incomingMap) ? incomingMap : {};
    const safeReset = Math.max(0, Number(resetAt) || 0);
    const out = {};
    const ids = new Set([...Object.keys(b), ...Object.keys(i)]);

    for (const cardId of ids) {
      if (typeof cardId !== "string" || !cardId || cardId.length > 100) continue;
      const bEntry = b[cardId] ? normalizeSrsEntry(b[cardId]) : null;
      const iEntry = i[cardId] ? normalizeSrsEntry(i[cardId]) : null;
      const bTs = bEntry?.updatedAt || 0;
      const iTs = iEntry?.updatedAt || 0;
      const winTs = Math.max(bTs, iTs);
      if (winTs <= safeReset) continue;
      const winner = iTs >= bTs ? iEntry : bEntry;
      if (winner) out[cardId] = winner;
    }

    const keys = Object.keys(out);
    if (keys.length <= MAX_SRS_ENTRIES) return out;
    keys.sort((a, c) => (out[c].updatedAt || 0) - (out[a].updatedAt || 0));
    const capped = {};
    for (const k of keys.slice(0, MAX_SRS_ENTRIES)) capped[k] = out[k];
    return capped;
  }

  function mergeCustomFlashcards(baseCards, incomingCards, baseDeleted, incomingDeleted, resetAt = 0) {
    const bCards = baseCards && typeof baseCards === "object" && !Array.isArray(baseCards) ? baseCards : {};
    const iCards = incomingCards && typeof incomingCards === "object" && !Array.isArray(incomingCards) ? incomingCards : {};
    const bDel = baseDeleted && typeof baseDeleted === "object" && !Array.isArray(baseDeleted) ? baseDeleted : {};
    const iDel = incomingDeleted && typeof incomingDeleted === "object" && !Array.isArray(incomingDeleted) ? incomingDeleted : {};
    const safeReset = Math.max(0, Number(resetAt) || 0);

    const customFlashcards = {};
    const customFlashcardsDeleted = {};
    const ids = new Set([
      ...Object.keys(bCards),
      ...Object.keys(iCards),
      ...Object.keys(bDel),
      ...Object.keys(iDel),
    ]);

    for (const id of ids) {
      if (typeof id !== "string" || !id || id.length > 100) continue;
      const delTs = Math.max(Number(bDel[id]) || 0, Number(iDel[id]) || 0);
      const bCard = normalizeCustomFlashcard(bCards[id], id);
      const iCard = normalizeCustomFlashcard(iCards[id], id);
      const bTs = bCard?.updatedAt || 0;
      const iTs = iCard?.updatedAt || 0;
      const bestCard = iTs >= bTs ? iCard : bCard;
      const bestTs = bestCard ? bestCard.updatedAt : 0;

      const effectiveDel = Math.max(safeReset, delTs);
      if (bestCard && bestTs > effectiveDel) {
        customFlashcards[id] = bestCard;
      } else if (delTs > safeReset) {
        customFlashcardsDeleted[id] = Math.floor(delTs);
      }
    }

    const keptIds = Object.keys(customFlashcards);
    if (keptIds.length > MAX_CUSTOM_CARDS) {
      keptIds.sort((a, c) => (customFlashcards[c].updatedAt || 0) - (customFlashcards[a].updatedAt || 0));
      const trimmed = {};
      for (const id of keptIds.slice(0, MAX_CUSTOM_CARDS)) trimmed[id] = customFlashcards[id];
      return { customFlashcards: trimmed, customFlashcardsDeleted };
    }

    return { customFlashcards, customFlashcardsDeleted };
  }

  const api = {
    DAY_MS,
    DEFAULT_EASE,
    MIN_EASE,
    LEECH_LAPSES,
    DEFAULT_NEW_LIMIT,
    DECK_IDS,
    MAX_CUSTOM_CARDS,
    normalizeSrsEntry,
    scheduleReview,
    formatIntervalLabel,
    previewIntervals,
    isLeech,
    classifyCard,
    normalizeCustomFlashcard,
    isCustomDeckFull,
    makeCustomFlashcardId,
    customCardToQueueItem,
    buildHintStep,
    buildTrueFalsePrompt,
    interleaveByTopic,
    isCardDue,
    isCardMastered,
    isCardLearning,
    computeDeckStats,
    buildStudyQueue,
    requeueCard,
    parseAiFlashcardFromText,
    mergeSrsMaps,
    mergeCustomFlashcards,
  };

  if (typeof window !== "undefined") {
    /** @type {any} */ (window).MikbatzFlashcards = api;
  }
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
})();
