(function () {
  "use strict";

  const DEFAULT_PRACTICE_EXAM_NAME = "שאלות תרגול";
  const HEBREW_LETTERS = ["א", "ב", "ג", "ד", "ה", "ו"];
  const ENGLISH_LETTERS = ["A", "B", "C", "D", "E", "F"];
  const DIFFICULTY_LEVELS = ["קל", "בינוני", "קשה", "מאתגר"];

  function normalizeDifficulty(raw) {
    if (raw === null || raw === undefined) return "";
    const s = String(raw).trim().toLowerCase().replace(/[\s_-]+/g, " ");
    if (!s) return "";
    if (s === "קל" || s === "קלה" || s === "easy" || s === "1" || s === "בסיסי" || s === "בסיסית") {
      return "קל";
    }
    if (s === "בינוני" || s === "בינונית" || s === "medium" || s === "med" || s === "moderate" || s === "2") {
      return "בינוני";
    }
    if (s === "קשה" || s === "hard" || s === "difficult" || s === "3") {
      return "קשה";
    }
    if (
      s === "מאתגר" ||
      s === "מאתגרת" ||
      s === "challenging" ||
      s === "challenge" ||
      s === "very hard" ||
      s === "expert" ||
      s === "4"
    ) {
      return "מאתגר";
    }
    return "";
  }

  function letterTokenToIndex(token) {
    if (!token) return -1;
    const clean = String(token)
      .trim()
      .replace(/['"׳״.)\-:\]]+/g, "")
      .trim();
    if (!clean) return -1;
    const heIdx = HEBREW_LETTERS.indexOf(clean);
    if (heIdx !== -1) return heIdx;
    const enIdx = ENGLISH_LETTERS.indexOf(clean.toUpperCase());
    if (enIdx !== -1) return enIdx;
    if (/^[1-6]$/.test(clean)) return Number(clean) - 1;
    return -1;
  }

  function parseCorrectIndices(raw, optionCount) {
    if (Array.isArray(raw)) {
      return Array.from(
        new Set(
          raw
            .map((v) => (typeof v === "number" ? v : letterTokenToIndex(v)))
            .filter((n) => Number.isInteger(n) && n >= 0 && (optionCount == null || n < optionCount))
        )
      ).sort((a, b) => a - b);
    }
    if (typeof raw === "number" && Number.isInteger(raw)) {
      return raw >= 0 && (optionCount == null || raw < optionCount) ? [raw] : [];
    }
    if (typeof raw === "string") {
      const tokens = raw.split(/[\s,+/&|;]+/).filter(Boolean);
      const out = [];
      for (const tok of tokens) {
        const idx = letterTokenToIndex(tok);
        if (idx >= 0 && (optionCount == null || idx < optionCount) && !out.includes(idx)) {
          out.push(idx);
        }
      }
      return out.sort((a, b) => a - b);
    }
    return [];
  }

  function normalizeParsedItem(raw, defaults) {
    const def = defaults || {};
    const kind =
      raw.kind === "exam" || raw.kind === "practice"
        ? raw.kind
        : def.kind === "exam"
          ? "exam"
          : "practice";
    const defaultExam = kind === "practice" ? DEFAULT_PRACTICE_EXAM_NAME : "";
    const examName = String(raw.examName || raw.exam || def.examName || defaultExam).trim();
    const subject = String(raw.subject || def.subject || "").trim();
    const topic = String(raw.topic || raw.subtopic || def.topic || "").trim();
    const difficulty = normalizeDifficulty(
      raw.difficulty !== undefined
        ? raw.difficulty
        : raw.level !== undefined
          ? raw.level
          : raw["קושי"] !== undefined
            ? raw["קושי"]
            : raw["רמת קושי"] !== undefined
              ? raw["רמת קושי"]
              : raw["רמת_קושי"] !== undefined
                ? raw["רמת_קושי"]
                : def.difficulty
    );
    const stem = String(raw.stem || raw.question || "").trim();
    const options = Array.isArray(raw.options)
      ? raw.options.map((o) => String(o || "").trim()).filter(Boolean).slice(0, 6)
      : [];
    const allAccepted = Boolean(raw.allAccepted);
    const correct = parseCorrectIndices(
      raw.correct !== undefined ? raw.correct : raw.answer !== undefined ? raw.answer : [],
      options.length
    );
    const explanation = String(raw.explanation || raw.note || "").trim();
    const appealNote = String(raw.appealNote || "").trim();
    const images = Array.isArray(raw.images) ? raw.images.filter(Boolean).slice(0, 3) : [];

    const warnings = [];
    if (stem.length < 4) warnings.push("נוסח השאלה קצר מדי");
    if (options.length < 2) warnings.push("נדרשים לפחות 2 מסיחים");
    if (!allAccepted && correct.length === 0) warnings.push("לא זוהתה תשובה נכונה");
    if (!subject) warnings.push("חסר נושא (מקצוע)");
    if (kind === "exam" && !examName) warnings.push("חסר שם מבחן / מועד");

    return {
      kind,
      examName: examName || defaultExam,
      subject,
      topic,
      difficulty,
      stem,
      options,
      correct,
      allAccepted,
      appealNote,
      explanation,
      images,
      warnings,
    };
  }

  function tryParseJsonBulk(trimmed, defaults) {
    if (!trimmed.startsWith("{") && !trimmed.startsWith("[")) return null;
    try {
      const parsed = JSON.parse(trimmed);
      let list = null;
      let fileDefaults = { ...(defaults || {}) };
      if (Array.isArray(parsed)) {
        list = parsed;
      } else if (parsed && typeof parsed === "object") {
        if (parsed.exam && typeof parsed.exam === "object" && parsed.exam.name && !fileDefaults.examName) {
          fileDefaults.examName = String(parsed.exam.name).trim();
        }
        if (Array.isArray(parsed.questions)) {
          list = parsed.questions;
        } else if (parsed.stem || parsed.question) {
          list = [parsed];
        }
      }
      if (!Array.isArray(list)) return null;
      const items = list.map((item) => normalizeParsedItem(item || {}, fileDefaults));
      return { format: "json", items, errors: [] };
    } catch {
      return null;
    }
  }

  const OPTION_LINE_RE =
    /^\s*(?:[-•]\s*)?(?:(\*|✓|✅)\s*)?(?:\*\*)?(?:([א-ו]|[A-Fa-f])\s*(?:['"׳״]?)\s*[\.)\-:])(?:\*\*)?\s+(.+?)\s*$/;
  const ANSWER_LINE_RE =
    /^\s*(?:\*\*)?(?:תשובה(?:\s+נכונה)?|מפתח|תשובות(?:\s+נכונות)?|answer|correct)(?:\*\*)?\s*[:\-–]\s*(.+?)\s*$/i;
  const EXPLANATION_LINE_RE =
    /^\s*(?:\*\*)?(?:הסבר|נימוק|פירוט|הערה|explanation)(?:\*\*)?\s*[:\-–]\s*(.*)$/i;
  const SUBJECT_LINE_RE =
    /^\s*(?:\*\*)?(?:נושא|מקצוע|subject)(?:\*\*)?\s*[:\-–]\s*(.+?)\s*$/i;
  const TOPIC_LINE_RE =
    /^\s*(?:\*\*)?(?:תת[\s\-]?נושא|תת\s+נושא|subtopic|topic)(?:\*\*)?\s*[:\-–]\s*(.+?)\s*$/i;
  const DIFFICULTY_LINE_RE =
    /^\s*(?:\*\*)?(?:רמת\s*קושי|קושי|difficulty|level)(?:\*\*)?\s*[:\-–]\s*(.+?)\s*$/i;
  const EXAM_LINE_RE =
    /^\s*(?:\*\*)?(?:מבחן|מועד|מקבץ|סט|exam|set)(?:\*\*)?\s*[:\-–]\s*(.+?)\s*$/i;
  const KIND_LINE_RE =
    /^\s*(?:\*\*)?(?:סוג|kind|type)(?:\*\*)?\s*[:\-–]\s*(.+?)\s*$/i;
  const QUESTION_START_RE =
    /^\s*(?:#{1,4}\s*)?(?:\*\*)?(?:(?:שאלה\s*)?\d+\s*[\.):\-]|Q\d+[\.):\-])(?:\*\*)?\s*(.*)$/i;
  const CORRECT_SUFFIX_RE = /\s*(?:\((?:נכון|תשובה נכונה|correct)\)|\[(?:נכון|correct)\]|✓|✅|\*)\s*$/i;

  function splitTextIntoQuestionBlocks(text) {
    const lines = String(text || "").replace(/\r\n/g, "\n").split("\n");
    const globalMeta = {};
    const blocks = [];
    let current = [];
    let seenOptionsInCurrent = false;

    const flush = () => {
      if (current.some((l) => l.trim())) {
        blocks.push(current);
      }
      current = [];
      seenOptionsInCurrent = false;
    };

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const trimmed = line.trim();

      if (/^-{3,}$|^={3,}$/.test(trimmed)) {
        flush();
        continue;
      }

      // Top-level global metadata before the first question
      if (blocks.length === 0 && current.length === 0) {
        let m;
        if ((m = trimmed.match(SUBJECT_LINE_RE))) {
          globalMeta.subject = m[1].trim();
          continue;
        }
        if ((m = trimmed.match(TOPIC_LINE_RE))) {
          globalMeta.topic = m[1].trim();
          continue;
        }
        if ((m = trimmed.match(DIFFICULTY_LINE_RE))) {
          globalMeta.difficulty = normalizeDifficulty(m[1].trim());
          continue;
        }
        if ((m = trimmed.match(EXAM_LINE_RE))) {
          globalMeta.examName = m[1].trim();
          continue;
        }
        if ((m = trimmed.match(KIND_LINE_RE))) {
          const val = m[1].trim().toLowerCase();
          if (val.includes("מבחן") || val === "exam") globalMeta.kind = "exam";
          else if (val.includes("תרגול") || val === "practice") globalMeta.kind = "practice";
          continue;
        }
      }

      if (OPTION_LINE_RE.test(line)) {
        seenOptionsInCurrent = true;
        current.push(line);
        continue;
      }

      // If we already saw options in current block and hit a new numbered question header, start new block
      if (seenOptionsInCurrent && QUESTION_START_RE.test(line)) {
        flush();
        current.push(line);
        continue;
      }

      // Blank line after options + answer/explanation -> check if next non-empty line starts a new question (not an option/answer/explanation)
      if (!trimmed && seenOptionsInCurrent) {
        let nextIdx = i + 1;
        while (nextIdx < lines.length && !lines[nextIdx].trim()) nextIdx++;
        if (nextIdx < lines.length) {
          const nextLine = lines[nextIdx];
          const isContinuation =
            OPTION_LINE_RE.test(nextLine) ||
            ANSWER_LINE_RE.test(nextLine) ||
            EXPLANATION_LINE_RE.test(nextLine) ||
            DIFFICULTY_LINE_RE.test(nextLine);
          if (!isContinuation) {
            flush();
            continue;
          }
        }
      }

      current.push(line);
    }
    flush();

    return { globalMeta, blocks };
  }

  function parseSingleTextBlock(blockLines, defaults) {
    const meta = { ...(defaults || {}) };
    const stemLines = [];
    const options = [];
    const inlineCorrect = [];
    let explicitCorrect = [];
    let allAccepted = false;
    const explanationLines = [];
    let inExplanation = false;
    let startedOptions = false;

    for (let i = 0; i < blockLines.length; i++) {
      const rawLine = blockLines[i];
      const trimmed = rawLine.trim();
      if (!trimmed) {
        if (inExplanation) explanationLines.push("");
        else if (!startedOptions && stemLines.length > 0) stemLines.push("");
        continue;
      }

      let m;
      if ((m = trimmed.match(SUBJECT_LINE_RE))) {
        meta.subject = m[1].trim();
        inExplanation = false;
        continue;
      }
      if ((m = trimmed.match(TOPIC_LINE_RE))) {
        meta.topic = m[1].trim();
        inExplanation = false;
        continue;
      }
      if ((m = trimmed.match(DIFFICULTY_LINE_RE))) {
        meta.difficulty = normalizeDifficulty(m[1].trim());
        inExplanation = false;
        continue;
      }
      if ((m = trimmed.match(EXAM_LINE_RE))) {
        meta.examName = m[1].trim();
        inExplanation = false;
        continue;
      }
      if ((m = trimmed.match(KIND_LINE_RE))) {
        const val = m[1].trim().toLowerCase();
        if (val.includes("מבחן") || val === "exam") meta.kind = "exam";
        else if (val.includes("תרגול") || val === "practice") meta.kind = "practice";
        inExplanation = false;
        continue;
      }
      if ((m = trimmed.match(ANSWER_LINE_RE))) {
        inExplanation = false;
        const ansVal = m[1].trim();
        if (/כל התשובות|all\s*accepted/i.test(ansVal)) {
          allAccepted = true;
        } else {
          explicitCorrect = parseCorrectIndices(ansVal, null);
        }
        continue;
      }
      if ((m = trimmed.match(EXPLANATION_LINE_RE))) {
        inExplanation = true;
        if (m[1] && m[1].trim()) explanationLines.push(m[1].trim());
        continue;
      }
      if ((m = rawLine.match(OPTION_LINE_RE))) {
        inExplanation = false;
        startedOptions = true;
        const leadingMark = Boolean(m[1]);
        let optText = m[3].trim();
        const trailingMark = CORRECT_SUFFIX_RE.test(optText);
        if (trailingMark) {
          optText = optText.replace(CORRECT_SUFFIX_RE, "").trim();
        }
        const optIdx = options.length;
        if (optText) {
          options.push(optText);
          if (leadingMark || trailingMark) {
            inlineCorrect.push(optIdx);
          }
        }
        continue;
      }

      if (inExplanation) {
        explanationLines.push(trimmed);
      } else if (!startedOptions) {
        let stemPart = trimmed;
        if (stemLines.length === 0) {
          const qm = trimmed.match(QUESTION_START_RE);
          if (qm && qm[1] && qm[1].trim()) {
            stemPart = qm[1].trim();
          } else if (qm && !qm[1].trim()) {
            continue;
          }
        }
        stemLines.push(stemPart);
      } else if (options.length > 0) {
        // Multi-line option continuation
        options[options.length - 1] = `${options[options.length - 1]}\n${trimmed}`;
      }
    }

    const correct = explicitCorrect.length > 0 ? explicitCorrect : inlineCorrect;
    return normalizeParsedItem(
      {
        ...meta,
        stem: stemLines.join("\n").trim(),
        options,
        correct,
        allAccepted,
        explanation: explanationLines.join("\n").trim(),
      },
      defaults
    );
  }

  function parseBulkQuestions(rawText, defaults) {
    const trimmed = String(rawText || "").trim();
    if (!trimmed) {
      return { format: "empty", items: [], errors: ["לא הוזן טקסט לניתוח"] };
    }

    const jsonResult = tryParseJsonBulk(trimmed, defaults);
    if (jsonResult) return jsonResult;

    const { globalMeta, blocks } = splitTextIntoQuestionBlocks(trimmed);
    const mergedDefaults = { ...(defaults || {}), ...globalMeta };
    const items = [];
    for (const block of blocks) {
      const item = parseSingleTextBlock(block, mergedDefaults);
      if (item.stem || item.options.length > 0) {
        items.push(item);
      }
    }

    const errors = items.length === 0 ? ["לא זוהו שאלות בטקסט. בדוק את הפורמט או השתמש בדוגמה."] : [];
    return { format: "text", items, errors };
  }

  function normalizeCustomQuestionForBank(cq, examIndex, numInExam) {
    const kind = cq && cq.kind === "exam" ? "exam" : "practice";
    const examName = String(cq.examName || (kind === "practice" ? DEFAULT_PRACTICE_EXAM_NAME : "מבחן נוסף")).trim();
    const subject = String(cq.subject || "").trim();
    const rawOpts = Array.isArray(cq.options) ? cq.options : [];
    const options = rawOpts
      .map((opt, idx) => {
        if (opt && typeof opt === "object" && typeof opt.text === "string") {
          return {
            letter: opt.letter || HEBREW_LETTERS[idx] || String(idx + 1),
            text: opt.text.trim(),
          };
        }
        return {
          letter: HEBREW_LETTERS[idx] || String(idx + 1),
          text: String(opt || "").trim(),
        };
      })
      .filter((o) => o.text);
    return {
      id: cq.id,
      exam: examName,
      examIndex: Number.isInteger(examIndex) ? examIndex : 0,
      num: Number.isInteger(numInExam) ? numInExam : 1,
      subject,
      baseSubject: subject,
      topic: String(cq.topic || "").trim(),
      difficulty: normalizeDifficulty(cq && (cq.difficulty !== undefined ? cq.difficulty : cq.level)),
      stem: String(cq.stem || ""),
      options,
      correct: Array.isArray(cq.correct) ? cq.correct.slice() : [],
      allAccepted: Boolean(cq.allAccepted),
      appealNote: String(cq.appealNote || ""),
      explanation: String(cq.explanation || ""),
      images: Array.isArray(cq.images) ? cq.images.slice() : [],
      pdf: null,
      pdfPage: null,
      isCustom: true,
      kind,
      isPractice: kind !== "exam",
      submittedBy: cq.submittedBy || null,
      createdAt: Number(cq.createdAt) || 0,
    };
  }

  function buildShareContributeUrl(baseHref, opts) {
    try {
      const u = new URL(baseHref);
      u.search = "";
      u.hash = "";
      u.searchParams.set("contribute", "1");
      if (opts && opts.kind) u.searchParams.set("kind", opts.kind === "exam" ? "exam" : "practice");
      if (opts && opts.subject) u.searchParams.set("subject", String(opts.subject).trim());
      if (opts && opts.topic) u.searchParams.set("topic", String(opts.topic).trim());
      if (opts && opts.examName) u.searchParams.set("exam", String(opts.examName).trim());
      return u.toString();
    } catch {
      return "?contribute=1";
    }
  }

  function parseContributeUrlParams(search) {
    try {
      const params = new URLSearchParams(search || "");
      const active = params.get("contribute") === "1" || params.get("contribute") === "true";
      if (!active) return null;
      return {
        kind: params.get("kind") === "exam" ? "exam" : "practice",
        subject: (params.get("subject") || "").trim(),
        topic: (params.get("topic") || "").trim(),
        examName: (params.get("exam") || "").trim(),
      };
    } catch {
      return null;
    }
  }

  const api = {
    DEFAULT_PRACTICE_EXAM_NAME,
    DIFFICULTY_LEVELS,
    normalizeDifficulty,
    letterTokenToIndex,
    parseCorrectIndices,
    parseBulkQuestions,
    normalizeCustomQuestionForBank,
    buildShareContributeUrl,
    parseContributeUrlParams,
  };

  if (typeof module === "object" && module.exports) module.exports = api;
  if (typeof window === "object") window.CustomQuestions = api;
})();
