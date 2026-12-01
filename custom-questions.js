(function () {
  "use strict";

  const DEFAULT_PRACTICE_EXAM_NAME = "תרגוליישן";
  const LEGACY_PRACTICE_EXAM_NAME = "שאלות תרגול";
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
    const stem = cleanMarkdownText(String(raw.stem || raw.question || ""));
    const options = Array.isArray(raw.options)
      ? raw.options
          .map((o) => {
            if (o && typeof o === "object" && typeof o.text === "string") {
              return cleanMarkdownText(o.text);
            }
            return cleanMarkdownText(String(o || ""));
          })
          .filter(Boolean)
          .slice(0, 6)
      : [];
    const allAccepted = Boolean(raw.allAccepted);
    const correct = parseCorrectIndices(
      raw.correct !== undefined ? raw.correct : raw.answer !== undefined ? raw.answer : [],
      options.length
    );
    const explanation = cleanMarkdownText(String(raw.explanation || raw.note || ""));
    const appealNote = cleanMarkdownText(String(raw.appealNote || ""));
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

  function unwrapJsonCodeFence(trimmed) {
    const m = trimmed.match(/^```(?:json)?\s*\n?([\s\S]*?)\n?```$/i);
    return m ? m[1].trim() : trimmed;
  }

  function tryParseJsonBulk(trimmed, defaults) {
    const candidate = unwrapJsonCodeFence(trimmed);
    if (!candidate.startsWith("{") && !candidate.startsWith("[")) return null;
    try {
      const parsed = JSON.parse(candidate);
      let list = null;
      let fileDefaults = { ...(defaults || {}) };
      if (Array.isArray(parsed)) {
        list = parsed;
      } else if (parsed && typeof parsed === "object") {
        const titleHint =
          (parsed.exam && typeof parsed.exam === "object" && parsed.exam.name) ||
          parsed.title ||
          parsed.examName ||
          "";
        if (parsed.exam && typeof parsed.exam === "object" && parsed.exam.name && !fileDefaults.examName) {
          fileDefaults.examName = String(parsed.exam.name).trim();
        }
        if (parsed.subject && !fileDefaults.subject) {
          fileDefaults.subject = String(parsed.subject).trim();
        }
        if ((parsed.topic || parsed.subtopic) && !fileDefaults.topic) {
          fileDefaults.topic = String(parsed.topic || parsed.subtopic).trim();
        }
        if (titleHint) {
          const inferred = inferMetaFromTitle(titleHint);
          if (inferred.subject && !fileDefaults.subject) fileDefaults.subject = inferred.subject;
          if (inferred.topic && !fileDefaults.topic) fileDefaults.topic = inferred.topic;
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
    /^\s*(?:([-•])\s*)?(?:(\*|✓|✅)\s*)?(?:\*\*)?(?:([א-ו]|[A-Fa-f])\s*(?:['"׳״]?)\s*[\.)\-:])(?:\*\*)?\s+(.+?)\s*$/;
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
  const INSTRUCTIONS_LINE_RE =
    /^\s*(?:\*\*)?(?:הוראות|הנחיות|instructions)(?:\*\*)?\s*[:\-–]/i;
  const QUESTION_START_RE =
    /^\s*(?:#{1,6}\s*)?(?:\*\*)?(?:(?:שאלה\s*(\d+)\s*[\.):\-–]?)|(?:Q(\d+)\s*[\.):\-–]?)|(?:(\d+)\s*[\.):\-](?=\s|$)))(?:\*\*)?\s*(.*)$/i;
  const SECTION_HEADING_RE = /^\s*#{1,3}\s+(.+?)\s*$/;
  const ANSWER_KEY_HEADING_RE =
    /^\s*(?:#{1,6}\s*|\*\*)?(?:מפתח\s+(?:ה)?תשובות(?:\s+והסברים(?:\s+מפורטים)?)?|תשובות\s+והסברים(?:\s+מפורטים)?|תשובות\s+נכונות|answer\s*key|answers\s*(?:and|&)\s*explanations)(?:\*\*)?\s*:?\s*$/i;
  const CORRECT_SUFFIX_RE = /\s*(?:\((?:נכון|תשובה נכונה|correct)\)|\[(?:נכון|correct)\]|✓|✅|\*)\s*$/i;

  const SUPERSCRIPT_MAP = {
    "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴",
    "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹",
    "+": "⁺", "-": "⁻", "=": "⁼", "(": "⁽", ")": "⁾", "n": "ⁿ",
  };
  const SUBSCRIPT_MAP = {
    "0": "₀", "1": "₁", "2": "₂", "3": "₃", "4": "₄",
    "5": "₅", "6": "₆", "7": "₇", "8": "₈", "9": "₉",
    "+": "₊", "-": "₋", "=": "₌", "(": "₍", ")": "₎",
  };

  function toScriptChars(str, map) {
    let out = "";
    for (const ch of str) {
      if (map[ch]) out += map[ch];
      else return null;
    }
    return out;
  }

  function formatInlineLatex(expr) {
    let s = String(expr || "").trim();
    s = s.replace(/\\(?:text|mathrm|mathbf|mathit|operatorname)\{([^}]*)\}/g, "$1");
    s = s
      .replace(/\\rightarrow|\\to\b/g, "→")
      .replace(/\\leftarrow\b/g, "←")
      .replace(/\\leftrightarrow\b/g, "↔")
      .replace(/\\leq|\\le\b/g, "≤")
      .replace(/\\geq|\\ge\b/g, "≥")
      .replace(/\\neq|\\ne\b/g, "≠")
      .replace(/\\pm\b/g, "±")
      .replace(/\\times\b/g, "×")
      .replace(/\\cdot\b/g, "·")
      .replace(/\\alpha\b/g, "α")
      .replace(/\\beta\b/g, "β")
      .replace(/\\gamma\b/g, "γ")
      .replace(/\\delta\b/g, "δ")
      .replace(/\\Delta\b/g, "Δ")
      .replace(/\\mu\b/g, "μ")
      .replace(/\\approx\b/g, "≈");
    s = s.replace(/\^\{([^}]+)\}/g, (m, g1) => toScriptChars(g1, SUPERSCRIPT_MAP) || `^${g1}`);
    s = s.replace(/\^([0-9+\-n])/g, (m, g1) => toScriptChars(g1, SUPERSCRIPT_MAP) || m);
    s = s.replace(/_\{([^}]+)\}/g, (m, g1) => toScriptChars(g1, SUBSCRIPT_MAP) || `_${g1}`);
    s = s.replace(/_([0-9+\-])/g, (m, g1) => toScriptChars(g1, SUBSCRIPT_MAP) || m);
    return s.replace(/[{}]/g, "");
  }

  function cleanMarkdownText(str) {
    if (!str) return "";
    let s = String(str);
    s = s.replace(/\$([^$\n]+)\$/g, (_, inner) => formatInlineLatex(inner));
    s = s.replace(/\*\*([^*\n]+)\*\*/g, "$1");
    s = s.replace(/__([^_\n]+)__/g, "$1");
    return s.trim();
  }

  function inferMetaFromTitle(titleLine) {
    const clean = cleanMarkdownText(String(titleLine || "").replace(/^\s*#+\s*/, ""));
    if (!clean) return {};
    const inferred = {};
    if (/גסטרואנטרולוגיה|גסטרו|מערכת\s+העיכול|עיכול/.test(clean)) {
      inferred.subject = "עיכול";
    } else if (/המטולוגיה/.test(clean)) {
      inferred.subject = "המטולוגיה";
    } else if (/מחלות\s+זיהומיות|זיהומיות|מיקרוביולוגיה/.test(clean)) {
      inferred.subject = "זיהומיות";
    } else if (/הפטולוגיה|כבד/.test(clean)) {
      inferred.subject = "כבד";
    }
    const dashParts = clean.split(/\s*[—–]\s*|\s+-\s+/);
    if (dashParts.length >= 2) {
      let topicCandidate = dashParts.slice(1).join(" - ").trim();
      if (/^הגישה\s+ל/.test(topicCandidate)) {
        topicCandidate = topicCandidate.replace(/^הגישה\s+ל/, "גישה ל");
      }
      if (topicCandidate && topicCandidate.length <= 100) {
        inferred.topic = topicCandidate;
      }
    }
    return inferred;
  }

  function extractQuestionStart(line) {
    const m = String(line || "").match(QUESTION_START_RE);
    if (!m) return null;
    const numStr = m[1] || m[2] || m[3];
    return {
      qNum: numStr ? Number(numStr) : null,
      remainder: (m[4] || "").trim(),
    };
  }

  function splitAnswerKeySection(lines) {
    let seenOptionBefore = false;
    for (let i = 0; i < lines.length; i++) {
      const trimmed = lines[i].trim();
      if (OPTION_LINE_RE.test(lines[i])) {
        seenOptionBefore = true;
        continue;
      }
      if (seenOptionBefore && ANSWER_KEY_HEADING_RE.test(trimmed)) {
        return {
          bodyLines: lines.slice(0, i),
          answerKeyLines: lines.slice(i + 1),
        };
      }
    }
    return { bodyLines: lines, answerKeyLines: [] };
  }

  function parseAnswerKeyLinePayload(rawRest) {
    const cleaned = String(rawRest || "").trim().replace(/^\*\*|\*\*$/g, "").trim();
    if (!cleaned) return { correct: [], allAccepted: false, trailingText: "" };

    if (/^(?:תשובה(?:\s+נכונה)?|מפתח|תשובות(?:\s+נכונות)?|answer|correct)\s*[:\-–]/i.test(cleaned)) {
      const m = cleaned.match(
        /^(?:תשובה(?:\s+נכונה)?|מפתח|תשובות(?:\s+נכונות)?|answer|correct)\s*[:\-–]\s*(.+)$/i
      );
      const val = (m && m[1] ? m[1] : "").trim();
      if (/כל התשובות|all\s*accepted/i.test(val)) {
        return { correct: [], allAccepted: true, trailingText: "" };
      }
      const tokenMatch = val.match(
        /^([א-וA-Fa-f1-6](?:['"׳״])?(?:\s*[,+/&|]\s*[א-וA-Fa-f1-6](?:['"׳״])?)*)(?:\*\*)?(?:\s*(?:[:\-–—.]|\s)\s*(.*))?$/
      );
      if (tokenMatch) {
        return {
          correct: parseCorrectIndices(tokenMatch[1], null),
          allAccepted: false,
          trailingText: (tokenMatch[2] || "").trim(),
        };
      }
      return {
        correct: parseCorrectIndices(val, null),
        allAccepted: false,
        trailingText: "",
      };
    }

    const shortMatch = cleaned.match(
      /^([א-וA-Fa-f](?:['"׳״])?)(?:\*\*)?(?:\s*[\.):\-–—]\s*(.*))?$/
    );
    if (shortMatch) {
      return {
        correct: parseCorrectIndices(shortMatch[1], null),
        allAccepted: false,
        trailingText: (shortMatch[2] || "").trim(),
      };
    }

    return { correct: [], allAccepted: false, trailingText: cleaned };
  }

  function parseAnswerKeySection(lines) {
    const map = new Map();
    let currentNum = null;
    let currentCorrect = [];
    let currentAllAccepted = false;
    let currentExpLines = [];

    const flush = () => {
      if (currentNum == null) return;
      const exp = cleanMarkdownText(currentExpLines.join("\n").replace(/\n{3,}/g, "\n\n"));
      map.set(currentNum, {
        correct: currentCorrect,
        allAccepted: currentAllAccepted,
        explanation: exp,
      });
      currentNum = null;
      currentCorrect = [];
      currentAllAccepted = false;
      currentExpLines = [];
    };

    for (let i = 0; i < lines.length; i++) {
      const trimmed = lines[i].trim();
      if (!trimmed) {
        if (currentNum != null && currentExpLines.length > 0) {
          currentExpLines.push("");
        }
        continue;
      }

      if (/^-{3,}$|^={3,}$/.test(trimmed)) continue;

      const qs = extractQuestionStart(trimmed);
      if (qs && qs.qNum != null) {
        flush();
        currentNum = qs.qNum;
        if (qs.remainder) {
          const parsed = parseAnswerKeyLinePayload(qs.remainder);
          currentCorrect = parsed.correct;
          currentAllAccepted = parsed.allAccepted;
          if (parsed.trailingText) currentExpLines.push(parsed.trailingText);
        }
        continue;
      }

      if (currentNum == null) continue;

      if (currentCorrect.length === 0 && !currentAllAccepted) {
        const parsed = parseAnswerKeyLinePayload(trimmed);
        if (parsed.correct.length > 0 || parsed.allAccepted) {
          currentCorrect = parsed.correct;
          currentAllAccepted = parsed.allAccepted;
          if (parsed.trailingText) currentExpLines.push(parsed.trailingText);
          continue;
        }
      }

      const expMatch = trimmed.match(EXPLANATION_LINE_RE);
      if (expMatch) {
        if (expMatch[1] && expMatch[1].trim()) currentExpLines.push(expMatch[1].trim());
        continue;
      }

      currentExpLines.push(trimmed);
    }

    flush();
    return map;
  }

  function splitTextIntoQuestionBlocks(text) {
    const allLines = String(text || "").replace(/\r\n/g, "\n").split("\n");
    const { bodyLines: lines, answerKeyLines } = splitAnswerKeySection(allLines);
    const answerKey = parseAnswerKeySection(answerKeyLines);
    const globalMeta = {};
    const inferredMeta = {};
    const blocks = [];
    let current = [];
    let seenOptionsInCurrent = false;
    let inPreambleInstructions = false;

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
        inPreambleInstructions = false;
        continue;
      }

      // Top-level global metadata and document preamble before the first question
      if (blocks.length === 0 && current.length === 0) {
        if (!trimmed) {
          inPreambleInstructions = false;
          continue;
        }
        let m;
        if ((m = trimmed.match(SUBJECT_LINE_RE))) {
          globalMeta.subject = m[1].trim();
          inPreambleInstructions = false;
          continue;
        }
        if ((m = trimmed.match(TOPIC_LINE_RE))) {
          globalMeta.topic = m[1].trim();
          inPreambleInstructions = false;
          continue;
        }
        if ((m = trimmed.match(DIFFICULTY_LINE_RE))) {
          globalMeta.difficulty = normalizeDifficulty(m[1].trim());
          inPreambleInstructions = false;
          continue;
        }
        if ((m = trimmed.match(EXAM_LINE_RE))) {
          globalMeta.examName = m[1].trim();
          inPreambleInstructions = false;
          continue;
        }
        if ((m = trimmed.match(KIND_LINE_RE))) {
          const val = m[1].trim().toLowerCase();
          if (val.includes("מבחן") || val === "exam") globalMeta.kind = "exam";
          else if (val.includes("תרגול") || val === "practice") globalMeta.kind = "practice";
          inPreambleInstructions = false;
          continue;
        }
        if (INSTRUCTIONS_LINE_RE.test(trimmed)) {
          inPreambleInstructions = true;
          continue;
        }
        if (inPreambleInstructions && !QUESTION_START_RE.test(trimmed) && !SECTION_HEADING_RE.test(trimmed)) {
          continue;
        }
        if (!QUESTION_START_RE.test(trimmed) && SECTION_HEADING_RE.test(trimmed)) {
          if (/^\s*#\s+/.test(trimmed)) {
            const titleMeta = inferMetaFromTitle(trimmed);
            if (titleMeta.subject && !inferredMeta.subject) inferredMeta.subject = titleMeta.subject;
            if (titleMeta.topic && !inferredMeta.topic) inferredMeta.topic = titleMeta.topic;
          }
          inPreambleInstructions = false;
          continue;
        }
      }

      // Skip Markdown section headings (e.g. "## חלק ב': הבנה ופתופיזיולוגיה") between questions
      if (!QUESTION_START_RE.test(trimmed) && SECTION_HEADING_RE.test(trimmed)) {
        if (seenOptionsInCurrent) {
          flush();
        }
        continue;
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

    return { globalMeta, inferredMeta, blocks, answerKey };
  }

  function parseSingleTextBlock(blockLines, defaults) {
    const meta = { ...(defaults || {}) };
    const stemLines = [];
    const options = [];
    const strictInlineCorrect = [];
    const starMarkedIndices = [];
    let explicitCorrect = [];
    let allAccepted = false;
    const explanationLines = [];
    let inExplanation = false;
    let startedOptions = false;
    let qNum = null;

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
        const leadingSymbol = m[2] || "";
        let optText = m[4].trim();
        const trailingMark = CORRECT_SUFFIX_RE.test(optText);
        if (trailingMark) {
          optText = optText.replace(CORRECT_SUFFIX_RE, "").trim();
        }
        optText = cleanMarkdownText(optText);
        const optIdx = options.length;
        if (optText) {
          options.push(optText);
          if (leadingSymbol === "✓" || leadingSymbol === "✅" || trailingMark) {
            strictInlineCorrect.push(optIdx);
          } else if (leadingSymbol === "*") {
            starMarkedIndices.push(optIdx);
          }
        }
        continue;
      }

      if (inExplanation) {
        explanationLines.push(trimmed);
      } else if (!startedOptions) {
        let stemPart = trimmed;
        if (stemLines.length === 0) {
          const qs = extractQuestionStart(trimmed);
          if (qs) {
            if (qs.qNum != null) qNum = qs.qNum;
            if (qs.remainder) {
              stemPart = qs.remainder;
            } else {
              continue;
            }
          }
        }
        stemLines.push(stemPart);
      } else if (options.length > 0) {
        // Multi-line option continuation
        options[options.length - 1] = `${options[options.length - 1]}\n${cleanMarkdownText(trimmed)}`;
      }
    }

    const inlineCorrect =
      strictInlineCorrect.length > 0
        ? strictInlineCorrect
        : starMarkedIndices.length > 0 && starMarkedIndices.length < options.length
          ? starMarkedIndices
          : [];
    const correct = explicitCorrect.length > 0 ? explicitCorrect : inlineCorrect;
    const item = normalizeParsedItem(
      {
        ...meta,
        stem: cleanMarkdownText(stemLines.join("\n")),
        options,
        correct,
        allAccepted,
        explanation: cleanMarkdownText(explanationLines.join("\n")),
      },
      defaults
    );
    item._qNum = qNum;
    return item;
  }

  function parseBulkQuestions(rawText, defaults) {
    const trimmed = String(rawText || "").trim();
    if (!trimmed) {
      return { format: "empty", items: [], errors: ["לא הוזן טקסט לניתוח"] };
    }

    const jsonResult = tryParseJsonBulk(trimmed, defaults);
    if (jsonResult) return jsonResult;

    const { globalMeta, inferredMeta, blocks, answerKey } = splitTextIntoQuestionBlocks(trimmed);
    const baseDefaults = defaults || {};
    const mergedDefaults = {
      ...inferredMeta,
      ...baseDefaults,
      ...(baseDefaults.subject ? {} : inferredMeta.subject ? { subject: inferredMeta.subject } : {}),
      ...(baseDefaults.topic ? {} : inferredMeta.topic ? { topic: inferredMeta.topic } : {}),
      ...globalMeta,
    };
    const items = [];
    for (const block of blocks) {
      const item = parseSingleTextBlock(block, mergedDefaults);
      if (item.stem || item.options.length > 0) {
        items.push(item);
      }
    }

    if (answerKey && answerKey.size > 0) {
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        const keyEntry =
          (item._qNum != null && answerKey.get(item._qNum)) ||
          answerKey.get(i + 1);
        if (!keyEntry) continue;
        let updated = false;
        if (!item.allAccepted && item.correct.length === 0) {
          if (keyEntry.allAccepted) {
            item.allAccepted = true;
            updated = true;
          } else if (keyEntry.correct && keyEntry.correct.length > 0) {
            item.correct = keyEntry.correct.filter((idx) => idx >= 0 && idx < item.options.length);
            updated = true;
          }
        }
        if (!item.explanation && keyEntry.explanation) {
          item.explanation = keyEntry.explanation;
          updated = true;
        }
        if (updated) {
          const warnings = [];
          if (item.stem.length < 4) warnings.push("נוסח השאלה קצר מדי");
          if (item.options.length < 2) warnings.push("נדרשים לפחות 2 מסיחים");
          if (!item.allAccepted && item.correct.length === 0) warnings.push("לא זוהתה תשובה נכונה");
          if (!item.subject) warnings.push("חסר נושא (מקצוע)");
          if (item.kind === "exam" && !item.examName) warnings.push("חסר שם מבחן / מועד");
          item.warnings = warnings;
        }
      }
    }

    for (const item of items) {
      delete item._qNum;
    }

    const errors = items.length === 0 ? ["לא זוהו שאלות בטקסט. בדוק את הפורמט או השתמש בדוגמה."] : [];
    return { format: "text", items, errors };
  }

  function normalizeCustomQuestionForBank(cq, examIndex, numInExam) {
    const kind = cq && cq.kind === "exam" ? "exam" : "practice";
    const rawExamName = String(cq.examName || "").trim();
    const examName =
      kind === "practice"
        ? (!rawExamName || rawExamName === LEGACY_PRACTICE_EXAM_NAME ? DEFAULT_PRACTICE_EXAM_NAME : rawExamName)
        : rawExamName || "מבחן נוסף";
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
