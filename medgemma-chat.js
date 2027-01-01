(() => {
  "use strict";

  // ============================================================
  // Mikbatz 2 — Dr. Hatul AI Tutor (Desktop Only)
  // Public NotebookLM/Ollama via MV3 Extension; Admin keeps Gemini/Hybrid/Bridge.
  // Static-hosting compatible, zero-dependency IIFE.
  // ============================================================

  const STORAGE_HISTORY_KEY = "mikbatz2_medgemma_history_v1";
  const STORAGE_SETTINGS_KEY = "mikbatz2_medgemma_settings_v1";
  const STORAGE_NLM_MAP_KEY = "mikbatz2_nlm_map_v1";
  const DR_HATUL_EXPECTED_EXT_VERSION = "1.1.0";
  const DR_HATUL_EXTENSION_URL = `downloads/dr-hatul-extension-v${DR_HATUL_EXPECTED_EXT_VERSION}.zip`;
  const DR_HATUL_INSTALL_GUIDE_URL = "install-extension.html";
  const NOTEBOOKLM_HOME_URL = "https://notebook.google.com/";
  const DEFAULT_DIRECT_URL = "http://127.0.0.1:11434";
  const DEFAULT_BRIDGE_URL = "http://127.0.0.1:8765";
  const OLLAMA_CORS_COMMAND = '$env:OLLAMA_ORIGINS="*"; ollama serve';
  const DEFAULT_MODEL = "medgemma2-mikbatz2";
  const FALLBACK_MODEL = "medgemma2";
  const DEFAULT_MODE = "fast"; // "fast" (קל) | "deep" (בינוני) | "pivot" (קשה) | "en" (אנגלית)
  const DEFAULT_PROVIDER = "notebooklm"; // Public default: "notebooklm" | "ollama"; Admin adds "hybrid" | "gemini"
  const GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta/models";
  const TTS_GEMINI_MODEL = "gemini-3.8-flash-lite-tts";
  const TTS_DEFAULT_GEMINI_VOICE = "Kore";
  const TTS_DEFAULT_LOCAL_VOICE = "noa";
  const TTS_DEFAULT_STYLE =
    "Clear, warm, natural Israeli Hebrew medical tutor speaking at a steady pace. Pronounce embedded English medical terms and acronyms clearly and naturally.";
  const TTS_GEMINI_COOLDOWN_MS = 60 * 1000;
  const TTS_MAX_LOCAL_CHUNK_CHARS = 240;
  const TTS_MAX_GEMINI_CHARS = 2800;
  const TTS_MAX_CACHE_ENTRIES = 20;
  const TTS_MIN_RATE = 1.0;
  const TTS_MAX_RATE = 2.5;
  const TTS_RATE_STEP = 0.05;
  const TTS_RATE_PRESETS = [1, 1.25, 1.5, 1.75, 2, 2.25, 2.5];
  const TTS_GEMINI_VOICES = [
    "Kore",
    "Aoede",
    "Sulafat",
    "Erinome",
    "Iapetus",
    "Charon",
    "Puck",
    "Leda",
    "Zephyr",
    "Orus",
  ];
  const TTS_LOCAL_VOICES_FALLBACK = [
    "noa",
    "maya",
    "shira",
    "tamar",
    "yael",
    "sara",
    "emma",
    "lily",
    "adam",
    "ariel",
    "daniel",
    "david",
    "ethan",
    "jonathan",
    "michael",
  ];
  const EXT_SITE_SOURCE = "dr-hatul-site";
  const EXT_REPLY_SOURCE = "dr-hatul-extension";
  const NLM_SUBJECT_LABELS = {
    hematology: "המטולוגיה",
    infectious: "זיהומיות",
    hepatology: "כבד",
    gastro: "עיכול",
    pathology: "פתולוגיה",
  };
  const OLLAMA_NUM_CTX = 4096;
  const KEEP_ALIVE = "15m";
  const MAX_HISTORY_QUESTIONS = 40;
  const MAX_MESSAGES_PER_Q = 20;
  const MAX_IMAGE_DIM = 768;
  const HEBREW_LETTERS = ["א", "ב", "ג", "ד", "ה", "ו"];

  function getSkillsApi() {
    if (typeof window !== "undefined" && window.MikbatzMedGemmaSkills) {
      return window.MikbatzMedGemmaSkills;
    }
    if (typeof require === "function") {
      try {
        return require("./medgemma-skills.js");
      } catch {}
    }
    return null;
  }

  function getFlashcardsApi() {
    if (typeof window !== "undefined" && window.MikbatzFlashcards) {
      return window.MikbatzFlashcards;
    }
    if (typeof require === "function") {
      try {
        return require("./flashcards-engine.js");
      } catch {}
    }
    return null;
  }

  function parseFlashcardBlock(text) {
    const fc = getFlashcardsApi();
    if (fc?.parseAiFlashcardFromText) {
      return fc.parseAiFlashcardFromText(text);
    }
    return { card: null, cleanText: String(text ?? ""), isIncomplete: false };
  }

  // ---------------- Pure Helpers (Exported for Unit Tests) ----------------

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function wrapEnglishBdi(html) {
    // Wrap ASCII medical terms / numbers-with-units outside HTML tags and entities.
    const parts = String(html || "").split(/(<[^>]+>|&[a-zA-Z0-9#]+;)/g);
    return parts
      .map((part) => {
        if (!part || part.startsWith("<") || (part.startsWith("&") && part.endsWith(";"))) {
          return part;
        }
        return part.replace(
          /\b([A-Za-z][A-Za-z0-9_./+\-]{1,}(?:\s+[A-Za-z0-9_./+\-%]+)*)\b/g,
          '<bdi dir="ltr">$1</bdi>'
        );
      })
      .join("");
  }

  function formatInlineMarkdown(escapedLine) {
    let out = escapedLine;
    out = out.replace(/`([^`]+)`/g, "<code>$1</code>");
    out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    out = out.replace(/(^|[^*])\*([^*]+)\*(?!\*)/g, "$1<em>$2</em>");
    return out;
  }

  function stripAssistantPreamble(text) {
    let out = String(text ?? "");
    out = out.replace(
      /^\s*(?:שלום[,!.\s—\-]*\s*)?(?:אני\s+)?ד["״']?ר\s+(?:גמה|חתול)[^.\n:]*[.:]?\s*(?:להלן[^:\n]*:\s*)?/i,
      ""
    );
    out = out.replace(/^\s*להלן\s+(?:ה?רמז|ה?הסבר|תשובה|פירוק)[^\n:]{0,60}:\s*/i, "");
    return out.replace(/^\s*\n+/, "");
  }

  function stripTextForTts(text) {
    let out = String(text ?? "");
    if (!out.trim()) return "";
    // Drop fenced flashcard blocks so TTS skips structured draft markup.
    out = out.replace(/:::flashcard[\s\S]*?(?::::|$)/gi, " ");
    // Drop fenced code blocks (keep inline code tokens).
    out = out.replace(/```[\s\S]*?```/g, " ");
    out = stripNotebookCitations(out);
    // Remove HTML tags and decode a few common entities.
    out = out
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/gi, " ")
      .replace(/&amp;/gi, "&")
      .replace(/&lt;/gi, "<")
      .replace(/&gt;/gi, ">")
      .replace(/&quot;/gi, '"')
      .replace(/&#39;/gi, "'");
    // Unwrap markdown links & images, remove raw URLs.
    out = out.replace(/!\[([^\]]*)\]\([^)]*\)/g, " $1 ");
    out = out.replace(/\[([^\]]+)\]\([^)]*\)/g, " $1 ");
    out = out.replace(/https?:\/\/\S+/gi, " ");
    // Remove markdown headings, blockquotes, horizontal rules, list markers, table separators.
    out = out
      .replace(/\r\n/g, "\n")
      .replace(/^\s*\|?[\s:\-|]+\|[\s:\-|]*$/gm, " ")
      .replace(/^\s{0,3}#{1,6}\s*/gm, "")
      .replace(/^\s*>\s?/gm, "")
      .replace(/^\s*[-*•+]\s+/gm, "")
      .replace(/\|/g, ", ")
      .replace(/`([^`]+)`/g, "$1")
      .replace(/\*\*([^*]+)\*\*/g, "$1")
      .replace(/\*([^*]+)\*/g, "$1")
      .replace(/__([^_]+)__/g, "$1")
      .replace(/~~([^~]+)~~/g, "$1");
    // Strip decorative emojis/pictographs while keeping Hebrew, Latin, digits, and punctuation.
    out = out.replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0E}\u{FE0F}\u{200D}]/gu, " ");
    // Turn line breaks into natural pauses.
    out = out
      .replace(/[ \t]*\n+[ \t]*/g, ". ")
      .replace(/\s+/g, " ")
      .replace(/\s*([.,;:!?])/g, "$1")
      .replace(/([.,;:!?])\.+/g, "$1")
      .replace(/\.\s*,/g, ",")
      .replace(/,\s*\./g, ".")
      .replace(/^[\s.,;:!?-]+/, "")
      .trim();
    return out;
  }

  function splitTextForTtsChunks(text, maxChunkLen = TTS_MAX_LOCAL_CHUNK_CHARS) {
    const clean = String(text ?? "").trim();
    if (!clean) return [];
    const limit = Math.max(80, Number(maxChunkLen) || TTS_MAX_LOCAL_CHUNK_CHARS);
    if (clean.length <= limit) return [clean];

    const sentences = clean.match(/[^.!?]+(?:[.!?]+|$)/g) || [clean];
    const chunks = [];
    let current = "";

    const pushLongPiece = (piece) => {
      const words = piece.trim().split(/\s+/).filter(Boolean);
      let buf = "";
      for (const word of words) {
        const candidate = buf ? `${buf} ${word}` : word;
        if (candidate.length <= limit) {
          buf = candidate;
        } else {
          if (buf) chunks.push(buf);
          buf = word.length > limit ? word.slice(0, limit) : word;
        }
      }
      if (buf) chunks.push(buf);
    };

    for (const rawSent of sentences) {
      const sent = rawSent.trim();
      if (!sent) continue;
      if (sent.length > limit) {
        if (current) {
          chunks.push(current);
          current = "";
        }
        pushLongPiece(sent);
        continue;
      }
      const candidate = current ? `${current} ${sent}` : sent;
      if (candidate.length <= limit) {
        current = candidate;
      } else {
        if (current) chunks.push(current);
        current = sent;
      }
    }
    if (current) chunks.push(current);
    return chunks;
  }

  function buildGeminiTtsRequestPayload({
    text = "",
    voiceName = TTS_DEFAULT_GEMINI_VOICE,
    style = TTS_DEFAULT_STYLE,
  } = {}) {
    const cleanVoice = TTS_GEMINI_VOICES.includes(voiceName) ? voiceName : TTS_DEFAULT_GEMINI_VOICE;
    const part = { text: String(text || "").trim() };
    if (style && String(style).trim()) {
      part.speechMetadata = { style: String(style).trim() };
    }
    return {
      contents: [{ parts: [part] }],
      generationConfig: {
        responseModalities: ["AUDIO"],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: {
              voiceName: cleanVoice,
            },
          },
        },
      },
    };
  }

  function base64ToUint8Array(base64Str) {
    const clean = String(base64Str || "").replace(/\s+/g, "");
    if (!clean) return new Uint8Array(0);
    if (typeof Buffer !== "undefined") {
      return new Uint8Array(Buffer.from(clean, "base64"));
    }
    const binary = atob(clean);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }

  function pcm16ToWavBytes(pcmBytes, sampleRate = 24000, channels = 1) {
    const sr = Math.max(8000, Number(sampleRate) || 24000);
    const ch = Math.max(1, Number(channels) || 1);
    const dataLen = pcmBytes.byteLength;
    const out = new ArrayBuffer(44 + dataLen);
    const view = new DataView(out);
    const writeAscii = (offset, str) => {
      for (let i = 0; i < str.length; i += 1) view.setUint8(offset + i, str.charCodeAt(i));
    };
    writeAscii(0, "RIFF");
    view.setUint32(4, 36 + dataLen, true);
    writeAscii(8, "WAVE");
    writeAscii(12, "fmt ");
    view.setUint32(16, 16, true); // PCM chunk size
    view.setUint16(20, 1, true); // PCM format
    view.setUint16(22, ch, true);
    view.setUint32(24, sr, true);
    view.setUint32(28, sr * ch * 2, true);
    view.setUint16(32, ch * 2, true);
    view.setUint16(34, 16, true);
    writeAscii(36, "data");
    view.setUint32(40, dataLen, true);
    new Uint8Array(out, 44).set(pcmBytes);
    return new Uint8Array(out);
  }

  function extractGeminiTtsAudio(json) {
    const parts = json?.candidates?.[0]?.content?.parts;
    if (!Array.isArray(parts)) return null;
    for (const part of parts) {
      const inline = part?.inlineData || part?.inline_data;
      if (!inline?.data) continue;
      const mimeType = String(inline.mimeType || inline.mime_type || "audio/wav");
      if (!mimeType.toLowerCase().startsWith("audio/")) continue;
      const rawBytes = base64ToUint8Array(inline.data);
      if (rawBytes.byteLength === 0) continue;
      if (/audio\/(?:l16|pcm)/i.test(mimeType)) {
        const rateMatch = mimeType.match(/rate=(\d+)/i);
        const sr = rateMatch ? Number(rateMatch[1]) : 24000;
        return { bytes: pcm16ToWavBytes(rawBytes, sr, 1), mimeType: "audio/wav" };
      }
      return { bytes: rawBytes, mimeType };
    }
    return null;
  }

  function resolveTtsPlan({
    allowCloudProviders = false,
    preferredEngine = "hybrid",
    hasGeminiKey = false,
    geminiCooldownUntil = 0,
    now = Date.now(),
  } = {}) {
    if (!allowCloudProviders) return [];
    const engine = ["hybrid", "local", "gemini"].includes(preferredEngine) ? preferredEngine : "hybrid";
    const geminiReady = Boolean(hasGeminiKey) && now >= Number(geminiCooldownUntil || 0);
    if (engine === "local") return ["local"];
    if (engine === "gemini") return hasGeminiKey ? ["gemini"] : [];
    return geminiReady ? ["gemini", "local"] : ["local"];
  }

  function normalizeTtsRate(rate) {
    const parsed = Number(rate);
    if (!Number.isFinite(parsed) || parsed <= 0) return TTS_MIN_RATE;
    const clamped = Math.max(TTS_MIN_RATE, Math.min(TTS_MAX_RATE, parsed));
    const steps = Math.round((clamped - TTS_MIN_RATE) / TTS_RATE_STEP);
    const snapped = TTS_MIN_RATE + steps * TTS_RATE_STEP;
    return Math.round(snapped * 100) / 100;
  }

  function formatTtsRate(rate, { compact = false } = {}) {
    const normalized = normalizeTtsRate(rate);
    if (compact) return `${normalized}x`;
    return `${Number.isInteger(normalized) ? normalized.toFixed(1) : normalized}x`;
  }

  function getNextTtsRatePreset(currentRate) {
    const normalized = normalizeTtsRate(currentRate);
    const next = TTS_RATE_PRESETS.find((preset) => preset > normalized + 0.001);
    return next !== undefined ? next : TTS_RATE_PRESETS[0];
  }

  function stripNotebookCitations(text) {
    const src = String(text ?? "");
    if (!src) return "";
    const bracket = "\\[[ \\t]*\\d{1,3}(?:[ \\t]*[-–—,][ \\t]*\\d{1,3})*[ \\t]*\\]";
    const citationPattern = new RegExp(`([ \\t]*)${bracket}(?:[ \\t]*,?[ \\t]*${bracket})*([ \\t]*)`, "g");
    return src
      .replace(citationPattern, (match, leadSpaces, trailSpaces, offset, full) => {
        const lineStart = full.lastIndexOf("\n", offset - 1) + 1;
        const prefixOnLine = full.slice(lineStart, offset);
        const trimmedCore = match.trim();
        const isSingleNumberBracket = /^\[\s*\d{1,3}\s*\]$/.test(trimmedCore);
        const nextChar = full[offset + match.length] || "";
        // Preserve manual numbered list markers like "[1] סעיף ראשון" at line start.
        if (prefixOnLine === "" && isSingleNumberBracket && nextChar && !/[\r\n]/.test(nextChar) && trailSpaces) {
          return match;
        }
        const prevChar = offset > 0 ? full[offset - 1] : "";
        if (!nextChar || /[\r\n,.;:!?\)\]]/.test(nextChar)) {
          return "";
        }
        if (/["'״׳]/.test(nextChar) && !trailSpaces) {
          return "";
        }
        if (!prevChar || /[\r\n(\[]/.test(prevChar)) {
          return "";
        }
        return leadSpaces || trailSpaces ? " " : "";
      })
      .replace(/[ \t]+\n/g, "\n")
      .trim();
  }

  function renderSafeMarkdown(md) {
    const raw = String(md ?? "").replace(/\r\n/g, "\n").trim();
    if (!raw) return "";

    const lines = raw.split("\n");
    const blocks = [];
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];
      const trimmed = line.trim();

      if (!trimmed) {
        i += 1;
        continue;
      }

      // Headings
      const hMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
      if (hMatch) {
        const level = Math.min(4, hMatch[1].length + 2); // h3-h4 inside chat bubble
        blocks.push(`<h${level}>${formatInlineMarkdown(escapeHtml(hMatch[2]))}</h${level}>`);
        i += 1;
        continue;
      }

      // Simple Markdown Table
      if (trimmed.startsWith("|") && i + 1 < lines.length && /^\s*\|[\s:\-|]+\|\s*$/.test(lines[i + 1])) {
        const parseRow = (r) =>
          r
            .trim()
            .replace(/^\|/, "")
            .replace(/\|$/, "")
            .split("|")
            .map((c) => formatInlineMarkdown(escapeHtml(c.trim())));
        const headers = parseRow(trimmed);
        i += 2;
        const rows = [];
        while (i < lines.length && lines[i].trim().startsWith("|")) {
          rows.push(parseRow(lines[i]));
          i += 1;
        }
        const thead = `<thead><tr>${headers.map((h) => `<th>${h}</th>`).join("")}</tr></thead>`;
        const tbody = `<tbody>${rows
          .map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`)
          .join("")}</tbody>`;
        blocks.push(`<div class="mg-table-wrap"><table>${thead}${tbody}</table></div>`);
        continue;
      }

      // Unordered list
      if (/^[-*•]\s+/.test(trimmed)) {
        const items = [];
        while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
          items.push(
            `<li>${formatInlineMarkdown(escapeHtml(lines[i].trim().replace(/^[-*•]\s+/, "")))}</li>`
          );
          i += 1;
        }
        blocks.push(`<ul>${items.join("")}</ul>`);
        continue;
      }

      // Ordered list
      if (/^\d+[.)]\s+/.test(trimmed)) {
        const items = [];
        while (i < lines.length && /^\d+[.)]\s+/.test(lines[i].trim())) {
          items.push(
            `<li>${formatInlineMarkdown(escapeHtml(lines[i].trim().replace(/^\d+[.)]\s+/, "")))}</li>`
          );
          i += 1;
        }
        blocks.push(`<ol>${items.join("")}</ol>`);
        continue;
      }

      // Paragraph
      const paraLines = [];
      while (
        i < lines.length &&
        lines[i].trim() &&
        !/^(#{1,3})\s+/.test(lines[i].trim()) &&
        !/^[-*•]\s+/.test(lines[i].trim()) &&
        !/^\d+[.)]\s+/.test(lines[i].trim()) &&
        !(lines[i].trim().startsWith("|") && i + 1 < lines.length && /^\s*\|[\s:\-|]+\|\s*$/.test(lines[i + 1]))
      ) {
        paraLines.push(formatInlineMarkdown(escapeHtml(lines[i].trim())));
        i += 1;
      }
      blocks.push(`<p>${paraLines.join("<br>")}</p>`);
    }

    return wrapEnglishBdi(blocks.join(""));
  }

  function buildQuestionContextPrompt(ctx = {}) {
    const {
      question = null,
      topic = "",
      selectedIndex = null,
      isRevealed = false,
      communityNotes = [],
      appealNote = "",
      includeQuestion = true,
      includeCommunity = false,
      hintMode = true,
    } = ctx || {};

    if (!includeQuestion || !question) {
      return [
        "מצב שיחה כללית — מקבץ 2 (המטולוגיה, זיהומיות, כבד, עיכול, פתולוגיה).",
        "ענה בעברית רפואית ברורה ומדויקת עם מונחים באנגלית.",
      ].join("\n");
    }

    const lines = [];
    const subj = question.subject || question.baseSubject || "מקבץ 2";
    lines.push(`מקצוע: ${subj}${topic ? ` | תת-נושא: ${topic}` : ""}`);
    if (question.exam || question.num) {
      lines.push(`מבחן: ${question.exam || ""} | שאלה ${question.num || question.id || ""}`);
    }
    lines.push("");
    lines.push("גוף השאלה:");
    lines.push(String(question.stem || "").trim());

    const options = Array.isArray(question.options) ? question.options : [];
    if (options.length > 0) {
      lines.push("");
      lines.push("אפשרויות:");
      options.forEach((opt, idx) => {
        const letter = HEBREW_LETTERS[idx] || String(idx + 1);
        lines.push(`${letter}. ${String(opt || "").trim()}`);
      });
    }

    const ansIdx = Number.isInteger(question.answer) ? question.answer : null;
    const ansLetter = ansIdx !== null && ansIdx >= 0 ? (HEBREW_LETTERS[ansIdx] || String(ansIdx + 1)) : null;
    const selIdx = Number.isInteger(selectedIndex) ? selectedIndex : null;
    const selLetter = selIdx !== null && selIdx >= 0 ? (HEBREW_LETTERS[selIdx] || String(selIdx + 1)) : null;

    lines.push("");
    if (hintMode || !isRevealed) {
      if (ansLetter) {
        lines.push(
          `[הנחיית מערכת — אסור לחשוף למשתמש: התשובה הנכונה היא ${ansLetter}. המשתמש טרם ענה או נמצא במצב רמז ללא ספוילר. תן רמז קליני מכוון בלבד, ואל תחשוף את אות התשובה או את הנוסח המפורש שלה!]`
        );
      } else {
        lines.push("[המשתמש במצב רמז ללא ספוילר — כוון את החשיבה הקלינית בלי לנחש תשובה.]");
      }
    } else {
      if (ansLetter) {
        lines.push(`התשובה הנכונה במאגר: ${ansLetter} (${String(options[ansIdx] || "").trim()})`);
      }
      if (selLetter) {
        const isCorrect = ansIdx !== null && selIdx === ansIdx;
        lines.push(
          `בחירת הסטודנט: ${selLetter} — ${
            isCorrect
              ? "נכון! חזק את ההבנה והסבר בקצרה למה שאר המסיחים שגויים."
              : "שגוי! הסבר במיוחד למה אפשרות זו מפתה אך שגויה, ומהי התשובה הנכונה."
          }`
        );
      }
    }

    if (includeCommunity) {
      const notesArr = Array.isArray(communityNotes) ? communityNotes.slice(0, 3) : [];
      if (appealNote && String(appealNote).trim()) {
        lines.push("");
        lines.push(`הערת ערעור קיימת: ${String(appealNote).trim().slice(0, 500)}`);
      }
      if (notesArr.length > 0) {
        lines.push("");
        lines.push("הערות קהילה:");
        notesArr.forEach((n, idx) => {
          const text = typeof n === "string" ? n : n?.text || n?.note || "";
          if (text.trim()) {
            lines.push(`- הערה ${idx + 1}: ${text.trim().slice(0, 350)}`);
          }
        });
      }
    }

    return lines.join("\n");
  }

  function pruneHistoryMap(historyObj, maxQuestions = MAX_HISTORY_QUESTIONS, maxMessagesPerQ = MAX_MESSAGES_PER_Q) {
    if (!historyObj || typeof historyObj !== "object") return {};
    const entries = Object.entries(historyObj).map(([qId, thread]) => {
      const msgs = Array.isArray(thread?.messages) ? thread.messages.slice(-maxMessagesPerQ) : [];
      return [
        qId,
        {
          updatedAt: Number(thread?.updatedAt) || 0,
          messages: msgs,
        },
      ];
    });

    entries.sort((a, b) => b[1].updatedAt - a[1].updatedAt);
    const kept = entries.slice(0, maxQuestions);
    const out = {};
    for (const [qId, thread] of kept) {
      if (thread.messages.length > 0) {
        out[qId] = thread;
      }
    }
    return out;
  }

  const MASCOT_SPRITES = {
    idle: "assets/dr-gemma/idle.png",
    thinking: "assets/dr-gemma/thinking.png",
    talking: "assets/dr-gemma/talking.png",
    happy: "assets/dr-gemma/happy.png",
    sleeping: "assets/dr-gemma/sleeping.png",
    sad: "assets/dr-gemma/sad.png",
    confused: "assets/dr-gemma/confused.png",
  };

  const INACTIVITY_SLEEP_MS = 30 * 1000;

  function resolveMascotMood({
    connectionStatus = "unknown",
    isStreaming = false,
    isThinking = false,
    transientMood = null,
    isIdleSleep = false,
  } = {}) {
    if (connectionStatus === "offline") return "sleeping";
    if (isStreaming) return isThinking ? "thinking" : "talking";
    if (connectionStatus === "checking") return "thinking";
    if (transientMood && Object.prototype.hasOwnProperty.call(MASCOT_SPRITES, transientMood)) {
      return transientMood;
    }
    if (isIdleSleep) return "sleeping";
    return "idle";
  }

  function getAllowedProviders({ allowCloudProviders = false } = {}) {
    return allowCloudProviders
      ? ["hybrid", "gemini", "ollama", "notebooklm"]
      : ["notebooklm", "ollama"];
  }

  function sanitizeProvider(provider, { allowCloudProviders = false } = {}) {
    const allowed = getAllowedProviders({ allowCloudProviders });
    const clean = String(provider || "").trim();
    return allowed.includes(clean) ? clean : "notebooklm";
  }

  function createEmptyNlmMap() {
    return {
      defaultNotebookId: "",
      subjects: {
        hematology: { id: "", label: NLM_SUBJECT_LABELS.hematology },
        infectious: { id: "", label: NLM_SUBJECT_LABELS.infectious },
        hepatology: { id: "", label: NLM_SUBJECT_LABELS.hepatology },
        gastro: { id: "", label: NLM_SUBJECT_LABELS.gastro },
        pathology: { id: "", label: NLM_SUBJECT_LABELS.pathology },
      },
    };
  }

  function normalizeNlmMap(raw) {
    const base = createEmptyNlmMap();
    if (!raw || typeof raw !== "object") return base;
    if (typeof raw.defaultNotebookId === "string") {
      base.defaultNotebookId = raw.defaultNotebookId.trim();
    }
    if (raw.subjects && typeof raw.subjects === "object") {
      Object.keys(NLM_SUBJECT_LABELS).forEach((key) => {
        const entry = raw.subjects[key];
        const id =
          typeof entry === "string"
            ? entry.trim()
            : entry && typeof entry.id === "string"
              ? entry.id.trim()
              : "";
        base.subjects[key] = { id, label: NLM_SUBJECT_LABELS[key] };
      });
    }
    return base;
  }

  function hasAnyNlmMapping(map) {
    const norm = normalizeNlmMap(map);
    if (norm.defaultNotebookId) return true;
    return Object.values(norm.subjects).some((s) => Boolean(s?.id));
  }

  function loadLocalNlmMap(storage = typeof localStorage !== "undefined" ? localStorage : null) {
    try {
      const raw = storage?.getItem?.(STORAGE_NLM_MAP_KEY);
      if (!raw) return createEmptyNlmMap();
      return normalizeNlmMap(JSON.parse(raw));
    } catch {
      return createEmptyNlmMap();
    }
  }

  function saveLocalNlmMap(map, storage = typeof localStorage !== "undefined" ? localStorage : null) {
    const normalized = normalizeNlmMap(map);
    try {
      storage?.setItem?.(STORAGE_NLM_MAP_KEY, JSON.stringify(normalized));
    } catch {}
    return normalized;
  }

  function isChromiumDesktopBrowser(
    ua = typeof navigator !== "undefined" ? navigator.userAgent || "" : ""
  ) {
    const s = String(ua || "");
    if (!s) return true;
    const isFirefox = /Firefox\/|FxiOS/i.test(s);
    const isSafariOnly = /Safari\//i.test(s) && !/(Chrome|Chromium|Edg|OPR|Brave|Arc)\//i.test(s);
    if (isFirefox || isSafariOnly) return false;
    return /(Chrome|Chromium|Edg|OPR|Brave|Arc)\//i.test(s);
  }

  function getExtensionsPageUrl(
    ua = typeof navigator !== "undefined" ? navigator.userAgent || "" : ""
  ) {
    const s = String(ua || "");
    if (/Edg\//i.test(s)) return "edge://extensions";
    if (/OPR\//i.test(s)) return "opera://extensions";
    if (/Brave\//i.test(s)) return "brave://extensions";
    return "chrome://extensions";
  }

  function parseSemverTuple(raw) {
    const match = String(raw || "").trim().match(/^v?(\d+)(?:\.(\d+))?(?:\.(\d+))?/i);
    if (!match) return null;
    return [Number(match[1] || 0), Number(match[2] || 0), Number(match[3] || 0)];
  }

  function compareSemver(a, b) {
    const pa = parseSemverTuple(a);
    const pb = parseSemverTuple(b);
    if (!pa || !pb) return 0;
    for (let i = 0; i < 3; i += 1) {
      if (pa[i] !== pb[i]) return pa[i] < pb[i] ? -1 : 1;
    }
    return 0;
  }

  function isExtensionOutdated(installedVersion, expectedVersion = DR_HATUL_EXPECTED_EXT_VERSION) {
    if (!installedVersion || !expectedVersion) return false;
    if (!parseSemverTuple(installedVersion) || !parseSemverTuple(expectedVersion)) return false;
    return compareSemver(installedVersion, expectedVersion) < 0;
  }

  async function copyTextWithFeedback(text, btn, defaultLabel) {
    let ok = false;
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        ok = true;
      }
    } catch {}
    if (!ok && typeof document !== "undefined") {
      try {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        ta.style.pointerEvents = "none";
        document.body.appendChild(ta);
        ta.select();
        ok = document.execCommand("copy");
        document.body.removeChild(ta);
      } catch {}
    }
    if (btn) {
      btn.textContent = ok ? "✓ הועתק!" : "סמן והעתק";
      setTimeout(() => {
        btn.textContent = defaultLabel;
      }, 2000);
    }
    return ok;
  }

  function createExtensionTransport({ win = typeof window !== "undefined" ? window : null, doc = typeof document !== "undefined" ? document : null } = {}) {
    let reqSeq = 0;

    function isFlagPresent() {
      return Boolean(doc?.documentElement?.dataset?.drHatulBridge === "1");
    }

    function request(action, payload = {}, { timeoutMs = 15000, signal = null } = {}) {
      if (!win || typeof win.postMessage !== "function" || typeof win.addEventListener !== "function") {
        return Promise.reject(new Error("Extension bridge unavailable"));
      }
      if (signal?.aborted) {
        const abortErr = new Error("Aborted");
        abortErr.name = "AbortError";
        return Promise.reject(abortErr);
      }

      const requestId = `dh_${Date.now()}_${++reqSeq}`;
      const targetOrigin =
        win.location?.origin && win.location.origin !== "null" ? win.location.origin : "*";

      return new Promise((resolve, reject) => {
        let settled = false;
        const cleanup = () => {
          clearTimeout(timer);
          win.removeEventListener("message", onMessage);
          if (signal) signal.removeEventListener("abort", onAbort);
        };
        const fail = (err) => {
          if (settled) return;
          settled = true;
          cleanup();
          reject(err);
        };
        const succeed = (val) => {
          if (settled) return;
          settled = true;
          cleanup();
          resolve(val);
        };
        const onAbort = () => {
          const abortErr = new Error("Aborted");
          abortErr.name = "AbortError";
          fail(abortErr);
        };
        const onMessage = (event) => {
          if (event?.source !== win) return;
          if (targetOrigin !== "*" && event?.origin && event.origin !== targetOrigin) return;
          const msg = event?.data;
          if (!msg || msg.source !== EXT_REPLY_SOURCE || msg.requestId !== requestId) return;
          if (msg.type && msg.type !== "RESPONSE") return;
          if (msg.ok === false) {
            const err = new Error(msg.error || "Extension error");
            err.errorCode = msg.errorCode || "";
            err.rawError = msg.rawError || "";
            fail(err);
            return;
          }
          succeed(msg.data ?? msg);
        };
        const timer = setTimeout(() => {
          const err = new Error("התוסף לא הגיב בזמן");
          err.errorCode = "EXT_TIMEOUT";
          fail(err);
        }, timeoutMs);

        win.addEventListener("message", onMessage);
        if (signal) signal.addEventListener("abort", onAbort, { once: true });
        win.postMessage({ source: EXT_SITE_SOURCE, requestId, action, payload }, targetOrigin);
      });
    }

    async function ping(timeoutMs = 700) {
      if (!win) return { ok: false };
      try {
        const res = await request("PING", {}, { timeoutMs });
        return { ok: true, version: res?.version || "", capabilities: res?.capabilities || [] };
      } catch {
        return { ok: false };
      }
    }

    function streamOllama(payload, handlers = {}, signal = null) {
      if (!win || typeof win.postMessage !== "function" || typeof win.addEventListener !== "function") {
        return Promise.reject(new Error("Extension bridge unavailable"));
      }
      if (signal?.aborted) {
        const abortErr = new Error("Aborted");
        abortErr.name = "AbortError";
        return Promise.reject(abortErr);
      }

      const onToken = typeof handlers === "function" ? handlers : handlers?.onToken || (() => {});
      const onThinking = typeof handlers === "object" && handlers?.onThinking ? handlers.onThinking : () => {};
      const onMeta = typeof handlers === "object" && handlers?.onMeta ? handlers.onMeta : () => {};

      const requestId = `dh_stream_${Date.now()}_${++reqSeq}`;
      const targetOrigin =
        win.location?.origin && win.location.origin !== "null" ? win.location.origin : "*";

      return new Promise((resolve, reject) => {
        let settled = false;
        const cleanup = () => {
          win.removeEventListener("message", onMessage);
          if (signal) signal.removeEventListener("abort", onAbort);
        };
        const onAbort = () => {
          if (settled) return;
          settled = true;
          cleanup();
          win.postMessage(
            { source: EXT_SITE_SOURCE, requestId, action: "OLLAMA_ABORT", payload: {} },
            targetOrigin
          );
          const abortErr = new Error("Aborted");
          abortErr.name = "AbortError";
          reject(abortErr);
        };
        const onMessage = (event) => {
          if (event?.source !== win) return;
          if (targetOrigin !== "*" && event?.origin && event.origin !== targetOrigin) return;
          const msg = event?.data;
          if (!msg || msg.source !== EXT_REPLY_SOURCE || msg.requestId !== requestId) return;
          if (msg.type === "OLLAMA_CHAT_CHUNK") {
            const parsed = msg.chunk || {};
            const thinkChunk = parsed?.message?.thinking || "";
            if (thinkChunk) onThinking(thinkChunk);
            const token = parsed?.message?.content || "";
            if (token) onToken(token);
            if (parsed?.done) {
              onMeta({
                evalCount: Number(parsed.eval_count) || 0,
                evalDurationNs: Number(parsed.eval_duration) || 0,
                promptEvalDurationNs: Number(parsed.prompt_eval_duration) || 0,
                totalDurationNs: Number(parsed.total_duration) || 0,
              });
            }
            return;
          }
          if (msg.type === "OLLAMA_CHAT_DONE") {
            if (settled) return;
            settled = true;
            cleanup();
            resolve();
            return;
          }
          if (msg.type === "OLLAMA_CHAT_ERROR") {
            if (settled) return;
            settled = true;
            cleanup();
            const err = new Error(msg.error || "שגיאת Ollama בתוסף");
            err.errorCode = msg.errorCode || "";
            reject(err);
          }
        };
        win.addEventListener("message", onMessage);
        if (signal) signal.addEventListener("abort", onAbort, { once: true });
        win.postMessage({ source: EXT_SITE_SOURCE, requestId, action: "OLLAMA_CHAT", payload }, targetOrigin);
      });
    }

    function streamNotebookLm(payload, handlers = {}, signal = null) {
      if (!win || typeof win.postMessage !== "function" || typeof win.addEventListener !== "function") {
        return Promise.reject(new Error("Extension bridge unavailable"));
      }
      if (signal?.aborted) {
        const abortErr = new Error("Aborted");
        abortErr.name = "AbortError";
        return Promise.reject(abortErr);
      }

      const onStatus = typeof handlers === "object" && handlers?.onStatus ? handlers.onStatus : () => {};
      const onThinking = typeof handlers === "object" && handlers?.onThinking ? handlers.onThinking : () => {};
      const onAnswer = typeof handlers === "object" && handlers?.onAnswer ? handlers.onAnswer : () => {};
      const onConversationId =
        typeof handlers === "object" && handlers?.onConversationId ? handlers.onConversationId : () => {};

      const requestId = `dh_nlm_${Date.now()}_${++reqSeq}`;
      const targetOrigin =
        win.location?.origin && win.location.origin !== "null" ? win.location.origin : "*";

      return new Promise((resolve, reject) => {
        let done = false;
        let convTimer = null;
        let idleTimer = null;
        const resetIdleTimer = () => {
          if (idleTimer) clearTimeout(idleTimer);
          idleTimer = setTimeout(() => {
            if (done) return;
            done = true;
            cleanupAll();
            win.postMessage(
              { source: EXT_SITE_SOURCE, requestId, action: "NLM_ABORT", payload: {} },
              targetOrigin
            );
            const err = new Error("NotebookLM לא הגיב בזמן");
            err.errorCode = "EXT_TIMEOUT";
            reject(err);
          }, 95000);
        };
        const cleanupPassive = () => {
          if (convTimer) {
            clearTimeout(convTimer);
            convTimer = null;
          }
          win.removeEventListener("message", onMessage);
        };
        const cleanupAll = () => {
          if (idleTimer) {
            clearTimeout(idleTimer);
            idleTimer = null;
          }
          cleanupPassive();
          if (signal) signal.removeEventListener("abort", onAbort);
        };
        const onAbort = () => {
          if (done) return;
          done = true;
          cleanupAll();
          win.postMessage(
            { source: EXT_SITE_SOURCE, requestId, action: "NLM_ABORT", payload: {} },
            targetOrigin
          );
          const abortErr = new Error("Aborted");
          abortErr.name = "AbortError";
          reject(abortErr);
        };
        const onMessage = (event) => {
          if (event?.source !== win) return;
          if (targetOrigin !== "*" && event?.origin && event.origin !== targetOrigin) return;
          const msg = event?.data;
          if (!msg || msg.source !== EXT_REPLY_SOURCE || msg.requestId !== requestId) return;

          if (msg.type === "NLM_STREAM_STATUS") {
            if (done) return;
            resetIdleTimer();
            onStatus(msg.statusText || "");
            return;
          }
          if (msg.type === "NLM_STREAM_THINKING") {
            if (done) return;
            resetIdleTimer();
            onThinking();
            return;
          }
          if (msg.type === "NLM_STREAM_CHUNK") {
            if (done) return;
            resetIdleTimer();
            onAnswer(msg.text || "", Array.isArray(msg.citations) ? msg.citations : []);
            return;
          }
          if (msg.type === "NLM_STREAM_DONE") {
            if (done) return;
            done = true;
            if (idleTimer) {
              clearTimeout(idleTimer);
              idleTimer = null;
            }
            if (signal) signal.removeEventListener("abort", onAbort);
            const result = {
              ok: true,
              answer: msg.answer || "",
              citations: Array.isArray(msg.citations) ? msg.citations : [],
              conversationId: msg.conversationId || "",
              notebookId: msg.notebookId || "",
            };
            if (!result.conversationId) {
              convTimer = setTimeout(cleanupPassive, 20000);
            } else {
              cleanupPassive();
            }
            resolve(result);
            return;
          }
          if (msg.type === "NLM_STREAM_CONV") {
            if (msg.conversationId) {
              onConversationId(msg.conversationId, msg.notebookId || "");
            }
            return;
          }
          if (msg.type === "NLM_STREAM_END") {
            cleanupPassive();
            return;
          }
          if (msg.type === "NLM_STREAM_ERROR") {
            if (done) return;
            done = true;
            cleanupAll();
            const err = new Error(msg.error || "שגיאת NotebookLM בתוסף");
            err.errorCode = msg.errorCode || "";
            reject(err);
          }
        };

        win.addEventListener("message", onMessage);
        if (signal) signal.addEventListener("abort", onAbort, { once: true });
        resetIdleTimer();
        win.postMessage({ source: EXT_SITE_SOURCE, requestId, action: "NLM_ASK_STREAM", payload }, targetOrigin);
      });
    }

    return { isFlagPresent, ping, request, streamOllama, streamNotebookLm };
  }

  // ---------------- Runtime State (Browser Only) ----------------

  const extTransport = createExtensionTransport();

  let initialized = false;
  let available = false; // Desktop-only (excl. tablets) && !inTimedSimulation
  let permissions = {
    allowCloudProviders: false,
    canPublishCommunityNote: false,
    allowLocalBridgeAutoProbe: false,
  };
  let extensionState = {
    checked: false,
    installed: false,
    version: "",
    capabilities: [],
  };
  let drawerOpen = false;
  let activeTab = "question"; // "question" | "general"
  let currentCtx = {
    question: null,
    subject: "", // declared subject of a personal flashcard that has no source question
    silent: false,
    topic: "",
    selectedIndex: null,
    isRevealed: false,
    communityNotes: [],
    appealNote: "",
    imageUrls: [],
  };

  let toggles = {
    includeQuestion: true,
    includeImage: true,
    hintMode: true,
    includeCommunity: false,
  };

  let settings = {
    directUrl: DEFAULT_DIRECT_URL,
    model: DEFAULT_MODEL,
    mode: DEFAULT_MODE,
    provider: DEFAULT_PROVIDER,
    geminiApiKey: "",
    ttsAutoRead: true,
    ttsEngine: "hybrid",
    ttsGeminiVoice: TTS_DEFAULT_GEMINI_VOICE,
    ttsLocalVoice: TTS_DEFAULT_LOCAL_VOICE,
    ttsRate: 1.0,
  };

  let historyMap = {};
  let connectionState = {
    status: "unknown", // "unknown" | "checking" | "connected" | "offline"
    via: "direct", // "extension" | "proxy" | "direct"
    proxyOrigin: "",
    bridgeAvailable: false,
    models: [],
    loadedModels: [],
    error: "",
  };

  let isStreaming = false;
  let isStartingOllama = false;
  let isStoppingOllama = false;
  let streamIsThinking = false;
  let transientMood = null;
  let transientMoodTimer = null;
  let miniBubbleTimer = null;
  let backgroundBubbleText = ""; // sticky bubble while a request runs with the drawer closed
  let lastActivityAt = Date.now();
  let inactivityTimer = null;
  let lastRenderedMood = "idle";
  let reactTimer = null;
  let skipNextMoodPop = false;
  let idleMicroTimer = null;
  let correctStreak = 0;
  let nlmLoginPollTimer = null;
  let nlmStatusPromise = null;
  let nlmStatusIsForced = false;
  let spritesPreloaded = false;
  let activeAbortController = null;
  let ttsState = {
    status: "idle", // "idle" | "loading" | "playing"
    activeMsgId: "",
    activeEngine: "", // "gemini" | "local"
    lastError: "",
    geminiCooldownUntil: 0,
    localChecked: false,
    localReady: false,
    localVoices: [...TTS_LOCAL_VOICES_FALLBACK],
    localDefaultVoice: TTS_DEFAULT_LOCAL_VOICE,
    localError: "",
    seq: 0,
    abortController: null,
    audioEl: null,
    cache: new Map(), // cacheKey -> { urls: string[], engine: string }
    fallbackNotified: false,
  };
  let callbacks = {
    onSaveToNote: null,
    onStateChange: null,
  };

  let nlmState = {
    loading: false,
    loaded: false,
    transport: "none", // "none" | "extension" | "bridge"
    installed: false,
    authenticated: false,
    notebooks: [],
    map: createEmptyNlmMap(),
    error: "",
    manualNotebookByThread: {},
    conversationIdsByThread: {},
    conversationNotebookByThread: {},
  };

  // ---------------- Storage Helpers ----------------

  function loadSettings() {
    try {
      const raw = localStorage.getItem(STORAGE_SETTINGS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.directUrl) settings.directUrl = String(parsed.directUrl).replace(/\/+$/, "");
        if (parsed?.model) settings.model = String(parsed.model);
        if (parsed?.mode && ["fast", "deep", "pivot", "en"].includes(parsed.mode)) {
          settings.mode = parsed.mode;
        }
        if (typeof parsed?.geminiApiKey === "string") {
          settings.geminiApiKey = parsed.geminiApiKey.trim();
        }
        if (parsed?.provider && ["hybrid", "gemini", "ollama", "notebooklm"].includes(parsed.provider)) {
          settings.provider = parsed.provider;
        } else if (permissions.allowCloudProviders && settings.geminiApiKey) {
          settings.provider = "hybrid";
        }
        if (typeof parsed?.ttsAutoRead === "boolean") {
          settings.ttsAutoRead = parsed.ttsAutoRead;
        }
        if (parsed?.ttsEngine && ["hybrid", "local", "gemini"].includes(parsed.ttsEngine)) {
          settings.ttsEngine = parsed.ttsEngine;
        }
        if (parsed?.ttsGeminiVoice && TTS_GEMINI_VOICES.includes(parsed.ttsGeminiVoice)) {
          settings.ttsGeminiVoice = parsed.ttsGeminiVoice;
        }
        if (typeof parsed?.ttsLocalVoice === "string" && parsed.ttsLocalVoice.trim()) {
          settings.ttsLocalVoice = parsed.ttsLocalVoice.trim();
        }
        if (parsed?.ttsRate !== undefined && parsed?.ttsRate !== null && parsed?.ttsRate !== "") {
          const parsedRate = Number(parsed.ttsRate);
          if (Number.isFinite(parsedRate) && parsedRate > 0) {
            settings.ttsRate = normalizeTtsRate(parsedRate);
          }
        }
      }
    } catch {}
    settings.provider = sanitizeProvider(settings.provider, permissions);
    nlmState.map = loadLocalNlmMap();
  }

  function saveSettings() {
    try {
      localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(settings));
    } catch {}
  }

  function loadHistory() {
    try {
      const raw = localStorage.getItem(STORAGE_HISTORY_KEY);
      if (raw) {
        historyMap = pruneHistoryMap(JSON.parse(raw));
      }
    } catch {
      historyMap = {};
    }
  }

  function saveHistory() {
    try {
      historyMap = pruneHistoryMap(historyMap);
      localStorage.setItem(STORAGE_HISTORY_KEY, JSON.stringify(historyMap));
    } catch {}
  }

  function getActiveThreadKey() {
    if (activeTab === "general" || !currentCtx.question?.id) return "__general__";
    return String(currentCtx.question.id);
  }

  function getThreadMessages(key = getActiveThreadKey()) {
    return historyMap[key]?.messages || [];
  }

  function pushThreadMessage(key, role, content) {
    if (!historyMap[key]) {
      historyMap[key] = { updatedAt: Date.now(), messages: [] };
    }
    historyMap[key].messages.push({
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      role,
      content: String(content || ""),
      ts: Date.now(),
    });
    historyMap[key].updatedAt = Date.now();
    saveHistory();
  }

  // ---------------- Image -> Base64 Helper ----------------

  function imageSrcToBase64(src) {
    return new Promise((resolve) => {
      if (!src || typeof document === "undefined") {
        resolve(null);
        return;
      }
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        try {
          const w = img.naturalWidth || img.width;
          const h = img.naturalHeight || img.height;
          if (!w || !h) {
            resolve(null);
            return;
          }
          const scale = Math.min(1, MAX_IMAGE_DIM / Math.max(w, h));
          const canvas = document.createElement("canvas");
          canvas.width = Math.max(1, Math.round(w * scale));
          canvas.height = Math.max(1, Math.round(h * scale));
          const ctx = canvas.getContext("2d");
          ctx.fillStyle = "#FFFFFF";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
          const base64 = dataUrl.split(",")[1] || null;
          resolve(base64);
        } catch {
          resolve(null);
        }
      };
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  // ---------------- Ollama Transport ----------------

  function isLoopbackUrl(url) {
    try {
      const parsed = new URL(String(url || "").trim());
      return parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost";
    } catch {
      return false;
    }
  }

  function resolveChatEndpoint({ via, directUrl = DEFAULT_DIRECT_URL, proxyOrigin = "", isLocalHost = false } = {}) {
    const cleanDirect = String(directUrl || DEFAULT_DIRECT_URL).replace(/\/+$/, "");
    if (via === "proxy" && (isLocalHost || proxyOrigin)) {
      const cleanProxy = isLocalHost ? "" : String(proxyOrigin || "").replace(/\/+$/, "");
      return `${cleanProxy}/api/ai/chat`;
    }
    return `${cleanDirect}/api/chat`;
  }

  function isLocalHostOrigin() {
    if (typeof location === "undefined") return false;
    return location.hostname === "127.0.0.1" || location.hostname === "localhost";
  }

  function getProxyOrigin() {
    if (isLocalHostOrigin()) return "";
    return connectionState.via === "proxy" ? connectionState.proxyOrigin || "" : "";
  }

  function canUseLocalBridge() {
    return isLocalHostOrigin() || isLoopbackUrl(settings.directUrl);
  }

  function getBridgeBaseUrl() {
    return isLocalHostOrigin() ? "" : DEFAULT_BRIDGE_URL;
  }

  function resolvePowerOffMode({ isLocalHost = false, bridgeAvailable = false } = {}) {
    return isLocalHost || bridgeAvailable ? "stop-server" : "unload-only";
  }

  function shouldShowOfflineCard({
    status = "unknown",
    isStartingOllama = false,
    provider = "ollama",
    hasGeminiKey = false,
  } = {}) {
    if ((provider === "gemini" || provider === "hybrid") && hasGeminiKey) {
      return false;
    }
    if (provider === "gemini" || provider === "notebooklm") {
      return false;
    }
    return status === "offline" || (Boolean(isStartingOllama) && status !== "connected");
  }

  function shouldAttachImageForMessage({
    hasImageUrls = false,
    includeImageToggle = true,
    priorMsgs = [],
    userText = "",
  } = {}) {
    if (!hasImageUrls || !includeImageToggle) return false;
    if (!Array.isArray(priorMsgs) || priorMsgs.length === 0) return true;
    const txt = String(userText || "").toLowerCase();
    return /תמונה|פענח|משטח|צילום|היסטולוג|ביופסי|אק"ג|אולטרסאונד|\bct\b|\bmri\b|\bx-?ray\b|\becg\b|\bekg\b|image|smear|scan|photo/.test(
      txt
    );
  }

  function resolveGeminiModelForMode(modeId = "fast", hasImage = false) {
    switch (modeId) {
      case "deep":
        return { model: "gemini-3.8-flash", thinkingLevel: "low", includeThoughts: true };
      case "pivot":
        return { model: "gemini-4-hydrogen", thinkingLevel: "medium", includeThoughts: false };
      case "en":
        return hasImage
          ? { model: "gemini-3.8-flash", thinkingLevel: "low", includeThoughts: false }
          : { model: "gemini-3.5-flash-lite", thinkingLevel: "minimal", includeThoughts: false };
      case "fast":
      default:
        return hasImage
          ? { model: "gemini-3.8-flash", thinkingLevel: "low", includeThoughts: false }
          : { model: "gemini-3.5-flash-lite", thinkingLevel: "minimal", includeThoughts: false };
    }
  }

  function buildGeminiRequestPayload({
    systemPrompt = "",
    priorMsgs = [],
    userText = "",
    imagesBase64 = [],
    maxOutputTokens = 900,
    thinkingLevel = "minimal",
    includeThoughts = false,
  } = {}) {
    const contents = [];
    if (Array.isArray(priorMsgs)) {
      priorMsgs.forEach((m) => {
        const text = String(m?.content || "").trim();
        if (!text) return;
        contents.push({
          role: m.role === "assistant" ? "model" : "user",
          parts: [{ text }],
        });
      });
    }
    const userParts = [{ text: String(userText || "") }];
    if (Array.isArray(imagesBase64)) {
      imagesBase64.forEach((b64) => {
        if (!b64) return;
        userParts.push({
          inlineData: {
            mimeType: "image/jpeg",
            data: String(b64),
          },
        });
      });
    }
    contents.push({ role: "user", parts: userParts });

    const thinkingConfig = { thinkingLevel: thinkingLevel || "minimal" };
    if (includeThoughts) {
      thinkingConfig.includeThoughts = true;
    }

    const body = {
      contents,
      generationConfig: {
        maxOutputTokens: Number(maxOutputTokens) || 900,
        thinkingConfig,
      },
    };
    if (systemPrompt && String(systemPrompt).trim()) {
      body.systemInstruction = {
        parts: [{ text: String(systemPrompt).trim() }],
      };
    }
    return body;
  }

  function getChatEndpoint() {
    return resolveChatEndpoint({
      via: connectionState.via,
      directUrl: settings.directUrl,
      proxyOrigin: getProxyOrigin(),
      isLocalHost: isLocalHostOrigin(),
    });
  }

  async function probeBridgeStatus(timeoutMs = 3500) {
    if (!canUseLocalBridge()) return { reachable: false, ok: false, models: [], loadedModels: [], error: "" };
    const bridgeBase = getBridgeBaseUrl();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(`${bridgeBase}/api/ai/status`, {
        cache: "no-store",
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (!res.ok) {
        return { reachable: false, ok: false, models: [], loadedModels: [], error: `HTTP ${res.status}` };
      }
      const data = await res.json().catch(() => ({}));
      return {
        reachable: true,
        ok: Boolean(data?.ok),
        models: Array.isArray(data?.models) ? data.models : [],
        loadedModels: Array.isArray(data?.loadedModels) ? data.loadedModels : [],
        error: String(data?.error || ""),
      };
    } catch (err) {
      clearTimeout(timer);
      return { reachable: false, ok: false, models: [], loadedModels: [], error: err?.message || "" };
    }
  }

  async function probeDirectStatus(timeoutMs = 2500) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const [tagsResult, psResult] = await Promise.allSettled([
        fetch(`${settings.directUrl}/api/tags`, {
          cache: "no-store",
          signal: controller.signal,
        }),
        fetch(`${settings.directUrl}/api/ps`, {
          cache: "no-store",
          signal: controller.signal,
        }),
      ]);
      clearTimeout(timer);
      if (tagsResult.status !== "fulfilled" || !tagsResult.value.ok) {
        const status = tagsResult.status === "fulfilled" ? `HTTP ${tagsResult.value.status}` : "Connection failed";
        return { ok: false, models: [], loadedModels: [], error: status };
      }
      const data = await tagsResult.value.json().catch(() => ({}));
      const models = Array.isArray(data?.models) ? data.models.map((m) => m.name).filter(Boolean) : [];
      let loadedModels = [];
      if (psResult.status === "fulfilled" && psResult.value.ok) {
        const psData = await psResult.value.json().catch(() => ({}));
        loadedModels = Array.isArray(psData?.models) ? psData.models.map((m) => m.name).filter(Boolean) : [];
      }
      return { ok: true, models, loadedModels, error: "" };
    } catch (err) {
      clearTimeout(timer);
      return { ok: false, models: [], loadedModels: [], error: err?.message || "Connection failed" };
    }
  }

  function applyConnectedState(models, via, proxyOrigin = "", bridgeAvailable = false, loadedModels = []) {
    connectionState.status = "connected";
    connectionState.via = via;
    connectionState.proxyOrigin = via === "proxy" ? proxyOrigin : "";
    connectionState.bridgeAvailable = Boolean(bridgeAvailable);
    connectionState.models = models;
    connectionState.loadedModels = Array.isArray(loadedModels) ? loadedModels : [];
    connectionState.error = "";
    if (models.length > 0 && !models.some((m) => m === settings.model || m.startsWith(`${settings.model}:`))) {
      const preferred =
        models.find((m) => m.startsWith(DEFAULT_MODEL)) ||
        models.find((m) => m.startsWith(FALLBACK_MODEL)) ||
        models[0];
      if (preferred) {
        settings.model = preferred;
        saveSettings();
      }
    }
    renderStatusUI();
    renderMessages();
  }

  function isActiveModelLoaded(modelName = settings.model || DEFAULT_MODEL) {
    const clean = String(modelName || DEFAULT_MODEL);
    const base = clean.split(":")[0];
    return connectionState.loadedModels.some((m) => m === clean || m === base || m.startsWith(`${base}:`));
  }

  function markModelLoaded(modelName = settings.model || DEFAULT_MODEL) {
    const clean = String(modelName || DEFAULT_MODEL);
    if (!clean || isActiveModelLoaded(clean)) return;
    connectionState.loadedModels = [...connectionState.loadedModels, clean];
  }

  async function detectExtensionBridge(force = false) {
    if (extensionState.checked && !force && !extTransport.isFlagPresent()) {
      return extensionState.installed;
    }
    if (extensionState.installed && !force) return true;
    const timeoutMs = extTransport.isFlagPresent() ? (force ? 1500 : 1000) : 350;
    const pingRes = await extTransport.ping(timeoutMs);
    extensionState.checked = true;
    extensionState.installed = Boolean(pingRes?.ok);
    extensionState.version = pingRes?.version || "";
    extensionState.capabilities = Array.isArray(pingRes?.capabilities) ? pingRes.capabilities : [];
    return extensionState.installed;
  }

  function warmupActiveModel() {
    if (connectionState.status !== "connected") return;
    const modelName = settings.model || DEFAULT_MODEL;
    if (isActiveModelLoaded(modelName)) return;
    if (connectionState.via === "extension") {
      extTransport
        .request("OLLAMA_WARMUP", { model: modelName, keep_alive: KEEP_ALIVE }, { timeoutMs: 25000 })
        .then(() => markModelLoaded(modelName))
        .catch(() => {});
      return;
    }
    const endpoint = getChatEndpoint();
    fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: modelName,
        messages: [],
        keep_alive: KEEP_ALIVE,
        stream: false,
      }),
    })
      .then((res) => {
        if (res.ok) markModelLoaded(modelName);
      })
      .catch(() => {});
  }

  async function checkConnection({ userInitiated = false } = {}) {
    connectionState.status = "checking";
    renderStatusUI();

    // Priority 1: Chrome/Edge MV3 extension (zero PNA popup, zero OLLAMA_ORIGINS needed)
    const hasExt = await detectExtensionBridge(userInitiated);
    if (hasExt) {
      try {
        const extRes = await extTransport.request("OLLAMA_STATUS", {}, { timeoutMs: 4000 });
        if (extRes?.ok) {
          applyConnectedState(
            Array.isArray(extRes.models) ? extRes.models : [],
            "extension",
            "",
            false,
            Array.isArray(extRes.loadedModels) ? extRes.loadedModels : []
          );
          return true;
        }
      } catch {}
    }

    // Prevent Local Network Access (PNA) prompts on passive load for non-admin users.
    const allowLocalProbes = Boolean(userInitiated || permissions.allowLocalBridgeAutoProbe);
    if (!allowLocalProbes) {
      connectionState.status = "offline";
      connectionState.via = hasExt ? "extension" : "direct";
      connectionState.proxyOrigin = "";
      connectionState.bridgeAvailable = false;
      connectionState.models = [];
      connectionState.loadedModels = [];
      connectionState.error = "";
      renderStatusUI();
      renderMessages();
      return false;
    }

    // Priority 2: Same-origin server.py proxy (when served from localhost/127.0.0.1)
    if (isLocalHostOrigin()) {
      const bridge = await probeBridgeStatus(3000);
      if (bridge.ok) {
        applyConnectedState(bridge.models, "proxy", "", true, bridge.loadedModels);
        return true;
      }
      if (bridge.reachable && settings.directUrl === DEFAULT_DIRECT_URL) {
        connectionState.status = "offline";
        connectionState.proxyOrigin = "";
        connectionState.bridgeAvailable = true;
        connectionState.models = [];
        connectionState.loadedModels = [];
        connectionState.error = "";
        renderStatusUI();
        renderMessages();
        return false;
      }
    }

    // Priority 3: Local bridge helper when admin/user initiates probe on remote site
    if (!isLocalHostOrigin() && isLoopbackUrl(settings.directUrl)) {
      const bridge = await probeBridgeStatus(3500);
      if (bridge.ok) {
        applyConnectedState(bridge.models, "proxy", DEFAULT_BRIDGE_URL, true, bridge.loadedModels);
        return true;
      }
      if (bridge.reachable && settings.directUrl === DEFAULT_DIRECT_URL) {
        connectionState.status = "offline";
        connectionState.proxyOrigin = "";
        connectionState.bridgeAvailable = true;
        connectionState.models = [];
        connectionState.loadedModels = [];
        connectionState.error = "";
        renderStatusUI();
        renderMessages();
        return false;
      }
    }

    // Priority 4: Direct Ollama CORS connection (user-initiated or admin localhost)
    const direct = await probeDirectStatus(2500);
    if (direct.ok) {
      const bridge = canUseLocalBridge() ? await probeBridgeStatus(2500) : { reachable: false };
      applyConnectedState(
        direct.models,
        "direct",
        "",
        Boolean(isLocalHostOrigin() || bridge.reachable),
        direct.loadedModels || []
      );
      return true;
    }

    connectionState.status = "offline";
    connectionState.proxyOrigin = "";
    connectionState.bridgeAvailable = isLocalHostOrigin();
    connectionState.models = [];
    connectionState.loadedModels = [];
    connectionState.error = direct.error || "Connection failed";
    renderStatusUI();
    renderMessages();
    return false;
  }

  async function startOllama() {
    if (isStartingOllama || isStoppingOllama) return false;
    isStartingOllama = true;
    connectionState.error = "";
    connectionState.status = "checking";
    renderStatusUI();
    renderMessages();

    try {
      // Quick check without flashing offline if already up
      if (canUseLocalBridge()) {
        const bridge = await probeBridgeStatus(3500);
        if (bridge.reachable) {
          connectionState.bridgeAvailable = true;
          if (bridge.ok) {
            isStartingOllama = false;
            applyConnectedState(
              bridge.models,
              "proxy",
              isLocalHostOrigin() ? "" : DEFAULT_BRIDGE_URL,
              true,
              bridge.loadedModels
            );
            warmupActiveModel();
            setTransientMood("happy", 2200, "מיאו! מחובר ומוכן 🩺");
            return true;
          }
          // Bridge is running and Ollama is off — start Ollama via bridge
          const bridgeBase = getBridgeBaseUrl();
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 25000);
          try {
            const res = await fetch(`${bridgeBase}/api/ai/start`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: "{}",
              signal: controller.signal,
            });
            clearTimeout(timer);
            const data = await res.json().catch(() => ({}));
            if (res.ok && data?.ok) {
              const after = await probeBridgeStatus(3500);
              if (after.ok) {
                isStartingOllama = false;
                applyConnectedState(
                  after.models,
                  "proxy",
                  isLocalHostOrigin() ? "" : DEFAULT_BRIDGE_URL,
                  true,
                  after.loadedModels
                );
                warmupActiveModel();
                setTransientMood("happy", 2200, "מיאו! מחובר ומוכן 🩺");
                return true;
              }
            }
            connectionState.status = "offline";
            connectionState.error = data?.error
              ? `שגיאה בהפעלת Ollama: ${data.error}`
              : "לא הצלחתי להפעיל את Ollama אוטומטית — ודא ש-ollama מותקן.";
            return false;
          } catch (err) {
            clearTimeout(timer);
            connectionState.status = "offline";
            connectionState.error =
              err?.name === "AbortError"
                ? "הפעלת Ollama ארכה יותר מדי זמן — נסה ללחוץ שוב."
                : "שגיאת תקשורת מול גשר ההפעלה המקומי.";
            return false;
          }
        }
      }

      // Bridge not reachable — check if Ollama is already running directly with CORS
      const direct = await probeDirectStatus(2000);
      if (direct.ok) {
        isStartingOllama = false;
        applyConnectedState(direct.models, "direct", "", isLocalHostOrigin(), []);
        warmupActiveModel();
        setTransientMood("happy", 2200, "מיאו! מחובר ומוכן 🩺");
        return true;
      }

      connectionState.status = "offline";
      connectionState.bridgeAvailable = isLocalHostOrigin();
      connectionState.error = isLocalHostOrigin()
        ? "לא הצלחתי להפעיל את Ollama אוטומטית — ודא ש-ollama מותקן."
        : "גשר ההפעלה המקומי (127.0.0.1:8765) לא פתוח ברקע. הרץ פעם אחת setup_ai_bridge.ps1 (או הפעל אתר תרגול.bat), או הפעל ידנית ב-PowerShell:";
      return false;
    } finally {
      isStartingOllama = false;
      renderStatusUI();
      if (!isStreaming) {
        renderMessages();
      }
    }
  }

  async function unloadModel() {
    const activeModel = settings.model || DEFAULT_MODEL;
    if (connectionState.via === "extension") {
      try {
        await extTransport.request("OLLAMA_UNLOAD", { model: activeModel }, { timeoutMs: 10000 });
        connectionState.loadedModels = [];
        return true;
      } catch {
        return false;
      }
    }
    if (isLocalHostOrigin() || connectionState.bridgeAvailable) {
      try {
        const res = await fetch(`${getBridgeBaseUrl()}/api/ai/unload`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ model: activeModel }),
        });
        if (!res.ok) return false;
        const data = await res.json().catch(() => ({}));
        connectionState.loadedModels = [];
        return Boolean(data?.ok);
      } catch {
        return false;
      }
    }

    const cleanDirect = String(settings.directUrl || DEFAULT_DIRECT_URL).replace(/\/+$/, "");
    const targets = new Set([activeModel]);
    try {
      const psRes = await fetch(`${cleanDirect}/api/ps`, { cache: "no-store" });
      if (psRes.ok) {
        const psData = await psRes.json().catch(() => ({}));
        for (const m of psData?.models || []) {
          const name = m?.name || m?.model;
          if (name) targets.add(name);
        }
      }
    } catch {}

    let anyOk = false;
    for (const modelName of targets) {
      try {
        const res = await fetch(`${cleanDirect}/api/generate`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            model: modelName,
            keep_alive: 0,
            stream: false,
          }),
        });
        if (res.ok) anyOk = true;
      } catch {}
    }
    if (anyOk) connectionState.loadedModels = [];
    return anyOk;
  }

  async function stopOllama() {
    if (isStoppingOllama || isStartingOllama) return false;
    isStoppingOllama = true;
    renderStatusUI();

    try {
      stopStreaming();
      const mode = resolvePowerOffMode({
        isLocalHost: isLocalHostOrigin(),
        bridgeAvailable: connectionState.bridgeAvailable,
      });

      if (mode === "stop-server") {
        const bridgeBase = getBridgeBaseUrl();
        const res = await fetch(`${bridgeBase}/api/ai/stop`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ model: settings.model || DEFAULT_MODEL }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.ok) {
          connectionState.error = data?.error || "לא הצלחתי לכבות את שרת Ollama.";
          return false;
        }
        connectionState.status = "offline";
        connectionState.proxyOrigin = "";
        connectionState.models = [];
        connectionState.loadedModels = [];
        connectionState.error = "";
        renderStatusUI();
        renderMessages();
        showMiniBubble("Zzz... המודל כובה", 3000);
        return true;
      }

      // Direct-only fallback (no bridge): unload model(s) from GPU/RAM
      const unloaded = await unloadModel();
      if (unloaded) {
        setTransientMood("sleeping", 3500, "Zzz... המודל פורק מהזיכרון");
      }
      return unloaded;
    } catch {
      return false;
    } finally {
      isStoppingOllama = false;
      renderStatusUI();
    }
  }

  async function streamChatRequest(payload, handlers, signal) {
    if (connectionState.via === "extension") {
      return extTransport.streamOllama(payload, handlers, signal);
    }
    const endpoint = getChatEndpoint();

    const onToken = typeof handlers === "function" ? handlers : handlers?.onToken || (() => {});
    const onThinking = typeof handlers === "object" && handlers?.onThinking ? handlers.onThinking : () => {};
    const onMeta = typeof handlers === "object" && handlers?.onMeta ? handlers.onMeta : () => {};

    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal,
    });

    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      throw new Error(txt || `HTTP ${res.status}`);
    }
    if (!res.body) {
      throw new Error("Streaming response body unavailable");
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder("utf-8");
    let buffer = "";

    const handleParsedLine = (trimmed) => {
      if (!trimmed) return;
      try {
        const parsed = JSON.parse(trimmed);
        const thinkChunk = parsed?.message?.thinking || "";
        if (thinkChunk) onThinking(thinkChunk);
        const token = parsed?.message?.content || "";
        if (token) onToken(token);
        if (parsed?.done) {
          onMeta({
            evalCount: Number(parsed.eval_count) || 0,
            evalDurationNs: Number(parsed.eval_duration) || 0,
            promptEvalDurationNs: Number(parsed.prompt_eval_duration) || 0,
            totalDurationNs: Number(parsed.total_duration) || 0,
          });
        }
      } catch {}
    };

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() || "";
      for (const line of lines) {
        handleParsedLine(line.trim());
      }
    }

    if (buffer.trim()) {
      handleParsedLine(buffer.trim());
    }
  }

  async function testGeminiConnection(apiKey = settings.geminiApiKey) {
    const cleanKey = String(apiKey || "").trim();
    if (!cleanKey) {
      return { ok: false, error: "לא הוזן מפתח Gemini API" };
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const res = await fetch(`${GEMINI_API_BASE}/gemini-3.5-flash-lite`, {
        method: "GET",
        headers: { "x-goog-api-key": cleanKey },
        cache: "no-store",
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        const msg = errData?.error?.message || `HTTP ${res.status}`;
        return { ok: false, error: msg };
      }
      return { ok: true, error: "" };
    } catch (err) {
      clearTimeout(timer);
      return { ok: false, error: err?.message || "Connection failed" };
    }
  }

  async function streamGeminiChatRequest(
    {
      model = "gemini-3.5-flash-lite",
      apiKey = settings.geminiApiKey,
      payload,
    },
    handlers,
    signal
  ) {
    const cleanKey = String(apiKey || "").trim();
    if (!cleanKey) {
      throw new Error("חסר מפתח Gemini API בהגדרות");
    }
    const onToken = typeof handlers === "function" ? handlers : handlers?.onToken || (() => {});
    const onThinking = typeof handlers === "object" && handlers?.onThinking ? handlers.onThinking : () => {};
    const onMeta = typeof handlers === "object" && handlers?.onMeta ? handlers.onMeta : () => {};

    const url = `${GEMINI_API_BASE}/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`;
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": cleanKey,
      },
      body: JSON.stringify(payload),
      signal,
    });

    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      let parsedErr = "";
      try {
        parsedErr = JSON.parse(txt)?.error?.message || "";
      } catch {}
      throw new Error(parsedErr || txt || `HTTP ${res.status}`);
    }
    if (!res.body) {
      throw new Error("Gemini streaming response body unavailable");
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder("utf-8");
    let buffer = "";
    let lastUsageCount = 0;

    const handleSseLine = (line) => {
      const trimmed = line.trim();
      if (!trimmed.startsWith("data:")) return;
      const jsonStr = trimmed.slice(5).trim();
      if (!jsonStr || jsonStr === "[DONE]") return;
      try {
        const parsed = JSON.parse(jsonStr);
        const parts = parsed?.candidates?.[0]?.content?.parts;
        if (Array.isArray(parts)) {
          for (const part of parts) {
            if (!part?.text) continue;
            if (part.thought) {
              onThinking(part.text);
            } else {
              onToken(part.text);
            }
          }
        }
        const usage = parsed?.usageMetadata;
        if (usage) {
          const outTokens = (Number(usage.candidatesTokenCount) || 0) + (Number(usage.thoughtsTokenCount) || 0);
          if (outTokens > 0) lastUsageCount = outTokens;
        }
      } catch {}
    };

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() || "";
      for (const line of lines) {
        handleSseLine(line);
      }
    }

    if (buffer.trim()) {
      handleSseLine(buffer);
    }

    if (lastUsageCount > 0) {
      onMeta({ evalCount: lastUsageCount });
    }
  }

  // ---------------- DOM & UI Rendering ----------------

  function el(id) {
    return typeof document !== "undefined" ? document.getElementById(id) : null;
  }

  function preloadMascotSprites() {
    if (spritesPreloaded || typeof Image === "undefined") return;
    spritesPreloaded = true;
    Object.values(MASCOT_SPRITES).forEach((src) => {
      const img = new Image();
      img.decoding = "async";
      img.src = src;
    });
  }

  function hideMiniBubble() {
    if (miniBubbleTimer) {
      clearTimeout(miniBubbleTimer);
      miniBubbleTimer = null;
    }
    const bubble = el("medgemmaMiniBubble");
    if (bubble) {
      bubble.classList.add("hidden");
      bubble.textContent = "";
    }
  }

  function showMiniBubble(text, durationMs = 3000) {
    if (!available || drawerOpen || !text) return;
    const bubble = el("medgemmaMiniBubble");
    if (!bubble) return;
    if (miniBubbleTimer) {
      clearTimeout(miniBubbleTimer);
      miniBubbleTimer = null;
    }
    bubble.textContent = String(text);
    bubble.classList.remove("hidden");
    if (durationMs > 0) {
      miniBubbleTimer = setTimeout(() => {
        hideMiniBubble();
        if (backgroundBubbleText) showMiniBubble(backgroundBubbleText, 0);
      }, durationMs);
    }
  }

  function beginBackgroundThinking(text) {
    backgroundBubbleText = text;
    setTransientMood("thinking", 0);
    showMiniBubble(text, 0);
  }

  function endBackgroundThinking() {
    backgroundBubbleText = "";
    hideMiniBubble();
    if (transientMood === "thinking") setTransientMood(null);
  }

  function getActiveProviderConnectionStatus() {
    const provider = settings.provider || DEFAULT_PROVIDER;
    const hasGeminiKey = Boolean(settings.geminiApiKey && settings.geminiApiKey.trim());
    if (provider === "notebooklm") {
      if (nlmState.loading) return "checking";
      if (!nlmState.loaded) return "unknown";
      return nlmState.authenticated ? "connected" : "offline";
    }
    if (provider === "gemini") {
      return hasGeminiKey ? "connected" : "offline";
    }
    if (provider === "hybrid") {
      if (hasGeminiKey || connectionState.status === "connected") return "connected";
      return connectionState.status;
    }
    return connectionState.status;
  }

  function scheduleInactivitySleep() {
    if (inactivityTimer) {
      clearTimeout(inactivityTimer);
      inactivityTimer = null;
    }
    inactivityTimer = setTimeout(() => {
      inactivityTimer = null;
      renderMascotUI();
    }, INACTIVITY_SLEEP_MS + 50);
  }

  function touchActivity({ render = true } = {}) {
    lastActivityAt = Date.now();
    scheduleInactivitySleep();
    if (render) renderMascotUI();
  }

  function isReducedMotion() {
    try {
      return typeof window !== "undefined" && Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
    } catch {
      return false;
    }
  }

  function triggerMascotReact(name, durationMs = 600) {
    const fab = el("medgemmaFab");
    if (!fab || isReducedMotion()) return;
    if (reactTimer) {
      clearTimeout(reactTimer);
      reactTimer = null;
    }
    fab.removeAttribute("data-react");
    void fab.offsetWidth; // clean CSS animation restart
    fab.dataset.react = name;
    reactTimer = setTimeout(() => {
      fab.removeAttribute("data-react");
      reactTimer = null;
    }, durationMs);
  }

  function scheduleIdleMicroReact() {
    if (idleMicroTimer) {
      clearTimeout(idleMicroTimer);
      idleMicroTimer = null;
    }
    if (typeof document === "undefined" || isReducedMotion()) return;
    const delayMs = 10000 + Math.floor(Math.random() * 8000); // 10–18s
    idleMicroTimer = setTimeout(() => {
      const fab = el("medgemmaFab");
      const currentMood = fab?.dataset?.mood || "idle";
      if (!document.hidden && !drawerOpen && currentMood === "idle" && !isReducedMotion()) {
        const pick = Math.random() < 0.5 ? "tilt" : "peek";
        triggerMascotReact(pick, pick === "tilt" ? 1150 : 950);
      }
      scheduleIdleMicroReact();
    }, delayMs);
  }

  function renderMascotUI() {
    const isIdleSleep = !isStreaming && Date.now() - lastActivityAt >= INACTIVITY_SLEEP_MS;
    const mood = resolveMascotMood({
      connectionStatus: getActiveProviderConnectionStatus(),
      isStreaming,
      isThinking: streamIsThinking,
      transientMood,
      isIdleSleep,
    });
    const spriteSrc = MASCOT_SPRITES[mood] || MASCOT_SPRITES.idle;

    const fab = el("medgemmaFab");
    if (fab && fab.dataset.mood !== mood) {
      const prevMood = lastRenderedMood;
      lastRenderedMood = mood;
      fab.dataset.mood = mood;
      if (skipNextMoodPop) {
        skipNextMoodPop = false;
      } else if (prevMood === "sleeping" && mood === "idle") {
        triggerMascotReact("stretch", 820);
        if (!drawerOpen) showMiniBubble("בוקר טוב! חזרנו לעבוד 🐾", 2400);
      } else {
        triggerMascotReact("mood-pop", 280);
      }
    }

    const catImg = el("medgemmaCatSprite");
    if (catImg && catImg.getAttribute("src") !== spriteSrc) {
      catImg.setAttribute("src", spriteSrc);
    }

    // Pixel-art SVGs drive mood FX via CSS; clear any legacy emoji text
    const fxEl = el("medgemmaMoodFx");
    if (fxEl && fxEl.textContent !== "") {
      fxEl.textContent = "";
    }
  }

  function setTransientMood(mood, durationMs = 2500, miniBubbleText = "") {
    if (transientMoodTimer) {
      clearTimeout(transientMoodTimer);
      transientMoodTimer = null;
    }
    transientMood = mood && MASCOT_SPRITES[mood] ? mood : null;
    if (miniBubbleText && !drawerOpen) {
      showMiniBubble(miniBubbleText, durationMs > 0 ? durationMs : 3000);
    }
    renderMascotUI();
    if (transientMood && durationMs > 0) {
      transientMoodTimer = setTimeout(() => {
        transientMood = null;
        transientMoodTimer = null;
        renderMascotUI();
      }, durationMs);
    }
  }

  // ---------------- NotebookLM Bridge Helpers ----------------

  function getManualNotebookKey(threadKey, subjectSkill, ignoreManualNotebook = false) {
    return ignoreManualNotebook ? `${threadKey}:${subjectSkill?.id || "general"}` : threadKey;
  }

  // Pure: a manual choice for this thread, then the subject's mapped notebook, then the default.
  // ignoreManualNotebook skips the choice made for the shared thread (e.g. "__general__") and only
  // honours one made for this subject, so an old free-chat choice can't hijack a personal flashcard.
  function resolveEffectiveNotebookId({
    threadKey = "",
    subjectSkill = null,
    manualNotebookByThread = {},
    map = null,
    ignoreManualNotebook = false,
  } = {}) {
    const manualKey = getManualNotebookKey(threadKey, subjectSkill, ignoreManualNotebook);
    return (
      manualNotebookByThread?.[manualKey] ||
      map?.subjects?.[subjectSkill?.id || ""]?.id ||
      map?.defaultNotebookId ||
      ""
    );
  }

  function resolveSubjectSkill({ question = null, subject = "", topic = "", text = "" } = {}) {
    const skills = getSkillsApi();
    if (!skills) return { id: "general", label: "מקבץ 2", icon: "📚", prompt: "" };
    if (question) return skills.detectSubjectSkill(question, topic);
    if (subject) {
      const declared = skills.detectSubjectSkill({ subject }, topic);
      if (declared.id !== "general") return declared;
    }
    return skills.detectSubjectSkill(null, topic, text);
  }

  // The notebook shown in (and picked from) the drawer's select for the current view.
  function getActiveNotebookTarget() {
    const isQuestionTab = activeTab === "question";
    const question = isQuestionTab ? currentCtx.question : null;
    const subject = isQuestionTab && !question ? currentCtx.subject : "";
    return {
      threadKey: getActiveThreadKey(),
      subjectSkill: resolveSubjectSkill({
        question,
        subject,
        topic: question || subject ? currentCtx.topic : "",
      }),
      ignoreManualNotebook: Boolean(subject),
    };
  }

  function populateNotebookSelect(selectEl, selectedId = "", emptyLabel = "-- בחר מחברת --") {
    if (!selectEl) return;
    const prev = selectedId || "";
    selectEl.innerHTML = "";
    const emptyOpt = document.createElement("option");
    emptyOpt.value = "";
    emptyOpt.textContent = emptyLabel;
    selectEl.appendChild(emptyOpt);

    (nlmState.notebooks || []).forEach((nb) => {
      const opt = document.createElement("option");
      opt.value = nb.id;
      opt.textContent = nb.sourcesCount ? `${nb.title} (${nb.sourcesCount})` : nb.title;
      selectEl.appendChild(opt);
    });
    selectEl.value = prev;
  }

  function renderNlmSettingsUI() {
    const block = el("medgemmaNlmSettingsBlock");
    if (!block) return;
    const isNlm = (settings.provider || DEFAULT_PROVIDER) === "notebooklm";
    block.classList.toggle("hidden", !isNlm);
    if (!isNlm) return;

    const statusEl = el("medgemmaNlmStatusText");
    if (statusEl) {
      if (nlmState.loading) {
        statusEl.textContent = "⏳ טוען מחברות NotebookLM...";
      } else if (!nlmState.loaded) {
        statusEl.textContent = "ממתין לבדיקת חיבור לתוסף ד״ר חתול";
      } else if (nlmState.transport === "none" && !nlmState.installed) {
        statusEl.textContent = extensionState.installed
          ? "⚠️ לא נמצא חיבור פעיל ל-NotebookLM"
          : "ℹ️ נדרש תוסף Chrome/Edge (ד״ר חתול)";
      } else if (!nlmState.authenticated) {
        statusEl.textContent =
          nlmState.transport === "bridge"
            ? "⚠️ נדרשת התחברות (notebooklm login)"
            : "⚠️ יש להתחבר ל-NotebookLM בלשונית Google";
      } else {
        statusEl.textContent = `✓ מחובר (${nlmState.notebooks.length} מחברות)`;
      }
    }

    const transportEl = el("medgemmaNlmTransportLabel");
    if (transportEl) {
      if (nlmState.transport === "extension") {
        const outdated = isExtensionOutdated(extensionState.version, DR_HATUL_EXPECTED_EXT_VERSION);
        transportEl.textContent = outdated
          ? `ערוץ חיבור: תוסף דפדפן (v${extensionState.version}) · זמין עדכון v${DR_HATUL_EXPECTED_EXT_VERSION}`
          : `ערוץ חיבור: תוסף דפדפן${extensionState.version ? ` (v${extensionState.version})` : ""} · מיפוי אישי נשמר בדפדפן`;
      } else if (nlmState.transport === "bridge") {
        transportEl.textContent = "ערוץ חיבור: גשר מנהל מקומי (server.py)";
      } else if (extensionState.installed) {
        transportEl.textContent = "ערוץ חיבור: תוסף דפדפן מותקן";
      } else if (!isChromiumDesktopBrowser()) {
        transportEl.textContent = "ערוץ חיבור: החיבור ל-NotebookLM זמין כרגע ב-Chrome/Edge בדסקטופ";
      } else {
        transportEl.textContent = "ערוץ חיבור: התוסף טרם הותקן בדפדפן זה";
      }
    }

    const loginBtn = el("medgemmaNlmLoginBtn");
    if (loginBtn) {
      loginBtn.classList.toggle("hidden", nlmState.transport !== "bridge");
    }

    const subjects = nlmState.map?.subjects || {};
    ["hematology", "infectious", "hepatology", "gastro", "pathology"].forEach((key) => {
      const sel = el(`mgNlmMap_${key}`);
      populateNotebookSelect(sel, subjects[key]?.id || "", "-- ללא מיפוי --");
    });
    populateNotebookSelect(
      el("mgNlmMap_default"),
      nlmState.map?.defaultNotebookId || "",
      "-- ללא ברירת מחדל --"
    );
  }

  async function loadNlmStatus(force = false, { allowBridgeFallback = false } = {}) {
    if (nlmStatusPromise) {
      if (!force || nlmStatusIsForced) return nlmStatusPromise;
      await nlmStatusPromise;
    }
    if (nlmState.loaded && !force) return nlmState;

    nlmState.loading = true;
    nlmStatusIsForced = Boolean(force);
    nlmState.map = loadLocalNlmMap();
    renderNlmSettingsUI();
    nlmStatusPromise = (async () => {
      try {
        // Priority 1: Chrome/Edge MV3 Extension (zero PNA popup, personal session)
        const hasExt = await detectExtensionBridge(force);
        if (hasExt) {
          const data = await extTransport.request("NLM_STATUS", { force }, { timeoutMs: 12000 });
          nlmState.transport = "extension";
          nlmState.installed = true;
          nlmState.authenticated = Boolean(data?.authenticated);
          nlmState.notebooks = Array.isArray(data?.notebooks) ? data.notebooks : [];
          nlmState.map = loadLocalNlmMap();
          nlmState.error = data?.error || "";
          nlmState.loaded = true;
          return nlmState;
        }

        // Priority 2: Admin / localhost server.py bridge (never auto-probed for public users!)
        if (permissions.allowLocalBridgeAutoProbe || allowBridgeFallback) {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 8000);
          const res = await fetch(`${getBridgeBaseUrl()}/api/ai/notebook/status`, {
            method: "GET",
            signal: controller.signal,
          });
          clearTimeout(timer);
          const data = await res.json();
          nlmState.transport = "bridge";
          nlmState.installed = Boolean(data?.installed);
          nlmState.authenticated = Boolean(data?.authenticated);
          nlmState.notebooks = Array.isArray(data?.notebooks) ? data.notebooks : [];
          if (permissions.allowCloudProviders && data?.map && typeof data.map === "object") {
            nlmState.map = normalizeNlmMap(data.map);
          } else {
            nlmState.map = loadLocalNlmMap();
          }
          nlmState.error = data?.error || "";
          nlmState.loaded = true;
          return nlmState;
        }

        // Public user without extension: stay silent (no localhost fetch, no PNA popup)
        nlmState.transport = "none";
        nlmState.installed = false;
        nlmState.authenticated = false;
        nlmState.notebooks = [];
        nlmState.error = "";
        nlmState.loaded = true;
      } catch (err) {
        nlmState.loaded = true;
        nlmState.authenticated = false;
        nlmState.error = err?.message || "לא הצלחתי לבדוק את החיבור ל-NotebookLM";
      } finally {
        nlmState.loading = false;
        nlmStatusIsForced = false;
        nlmStatusPromise = null;
        renderNlmSettingsUI();
        renderContextBar();
        renderStatusUI();
        if (drawerOpen) renderMessages();
      }
      return nlmState;
    })();
    return nlmStatusPromise;
  }

  function isNlmAuthErrorMessage(msg, errorCode = "") {
    if (errorCode === "NLM_AUTH") return true;
    const text = String(msg || "").toLowerCase();
    return (
      text.includes("authentication expired") ||
      text.includes("notebooklm login") ||
      text.includes("signed-out page") ||
      text.includes("accounts.google.com") ||
      text.includes("re-authenticate")
    );
  }

  function isNlmRetryableErrorMessage(msg, errorCode = "") {
    if (errorCode === "NLM_RATE_LIMIT" || errorCode === "NLM_EMPTY_RESPONSE") return true;
    const text = String(msg || "").toLowerCase();
    return (
      text.includes("rate limit") ||
      text.includes("rpc payload") ||
      text.includes("stream_terminated_without_rpc_payload") ||
      text.includes("quota") ||
      text.includes("resource_exhausted") ||
      text.includes("error frame") ||
      text.includes("תשובה ריקה")
    );
  }

  function stopNlmLoginPolling() {
    if (nlmLoginPollTimer) {
      clearInterval(nlmLoginPollTimer);
      nlmLoginPollTimer = null;
    }
  }

  async function startNotebookLmLogin(triggerBtn = null) {
    touchActivity();
    const prevText = triggerBtn ? triggerBtn.textContent : "";
    if (triggerBtn) {
      triggerBtn.disabled = true;
      triggerBtn.textContent = "⏳ פותח חלון התחברות...";
    }
    try {
      const res = await fetch(`${getBridgeBaseUrl()}/api/ai/notebook/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || `שגיאת שרת (${res.status})`);
      }
      nlmState.error = "נפתח חלון דפדפן להתחברות ל-Google. לאחר ההתחברות החיבור יתחדש אוטומטית.";
      renderNlmSettingsUI();
      if (triggerBtn) {
        triggerBtn.textContent = "🌐 התחבר בחלון שנפתח...";
      }

      stopNlmLoginPolling();
      let attempts = 0;
      nlmLoginPollTimer = setInterval(async () => {
        attempts += 1;
        const st = await loadNlmStatus(true);
        if (st.authenticated || attempts >= 60) {
          stopNlmLoginPolling();
          if (st.authenticated) {
            setTransientMood("happy", 2500, "NotebookLM מחובר ומוכן!");
          }
          if (triggerBtn) {
            triggerBtn.disabled = false;
            triggerBtn.textContent = prevText || "🔑 פתח חלון התחברות";
          }
        }
      }, 3000);
    } catch (err) {
      nlmState.error = err?.message || "לא ניתן לפתוח את חלון ההתחברות מהגשר המקומי";
      renderNlmSettingsUI();
      if (triggerBtn) {
        triggerBtn.disabled = false;
        triggerBtn.textContent = prevText || "🔑 פתח חלון התחברות";
      }
      if (drawerOpen) renderMessages();
    }
  }

  async function saveNlmMapFromUI() {
    const btn = el("medgemmaNlmSaveBtn");
    const payload = normalizeNlmMap({
      defaultNotebookId: el("mgNlmMap_default")?.value || "",
      subjects: {
        hematology: { id: el("mgNlmMap_hematology")?.value || "", label: "המטולוגיה" },
        infectious: { id: el("mgNlmMap_infectious")?.value || "", label: "זיהומיות" },
        hepatology: { id: el("mgNlmMap_hepatology")?.value || "", label: "כבד" },
        gastro: { id: el("mgNlmMap_gastro")?.value || "", label: "עיכול" },
        pathology: { id: el("mgNlmMap_pathology")?.value || "", label: "פתולוגיה" },
      },
    });
    if (btn) {
      btn.disabled = true;
      btn.textContent = "⏳ שומר...";
    }
    try {
      // Always persist personal mapping in localStorage (mikbatz2_nlm_map_v1)
      nlmState.map = saveLocalNlmMap(payload);

      // Only full admin connected to server.py bridge also syncs notebook_map.json
      if (permissions.allowCloudProviders && nlmState.transport === "bridge") {
        const res = await fetch(`${getBridgeBaseUrl()}/api/ai/notebook/map`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json().catch(() => ({}));
        if (data?.ok && data?.map) {
          nlmState.map = saveLocalNlmMap(data.map);
        }
      }
      if (btn) btn.textContent = "✓ המיפוי נשמר";
      renderContextBar();
      renderStatusUI();
      if (drawerOpen) renderMessages();
    } catch {
      if (btn) btn.textContent = "⚠️ שגיאה בשמירה";
    } finally {
      setTimeout(() => {
        if (btn) {
          btn.textContent = "💾 שמור מיפוי מחברות";
          btn.disabled = false;
        }
      }, 2000);
    }
  }

  const NLM_CONCISE_STYLE_INSTRUCTION = [
    "הנחיית סגנון חובה: ענה בקצרה, בחדות ובתכלסיות בעברית רפואית.",
    "ללא הקדמות, ללא חזרה על גוף השאלה וללא סיכומים מיותרים.",
    "השתמש בבולטים קצרים (3–5 נקודות ממוקדות או שלילה במשפט אחד לכל מסיח) והדגש רק את השורה התחתונה למבחן.",
  ].join(" ");

  const NLM_FLASHCARD_FORMAT_INSTRUCTION = [
    "הנחיית פורמט חובה (כרטיסיית לימוד): ללא הקדמות, ללא חזרה על כל השאלה האמריקאית וללא רשימת מסיחים.",
    "זקק את העיקרון הקליני המרכזי והחזר בדיוק את הבלוק הבא:",
    ":::flashcard",
    "focus: <2-5 מילים המגדירות את המיקוד>",
    "front: <שאלת שליפה חדה וממוקדת בעברית רפואית עם מונחים באנגלית>",
    "back: <תשובה מדויקת וממוקדת, עד 3-4 שורות קצרות>",
    "pearl: <פנינת זיכרון קצרה או מנימוניק למבחן>",
    ":::",
  ].join("\n");

  function buildNotebookLmPrompt({
    contextText = "",
    includeQuestion = false,
    userText = "",
    isFollowUp = false,
    isFlashcardRequest = false,
  } = {}) {
    const cleanText = String(userText || "").trim();
    if (isFlashcardRequest) {
      if (includeQuestion && contextText) {
        return `${contextText}\n\n${NLM_FLASHCARD_FORMAT_INSTRUCTION}\n\nבקשת הסטודנט: ${cleanText}`;
      }
      return `${NLM_FLASHCARD_FORMAT_INSTRUCTION}\n\nבקשת הסטודנט: ${cleanText}`;
    }
    if (isFollowUp) {
      return `[תשובה קצרה ותכלסית בבולטים, ללא הקדמות או חזרות]\n${cleanText}`;
    }
    if (includeQuestion && contextText) {
      return `${contextText}\n\n${NLM_CONCISE_STYLE_INSTRUCTION}\n\nשאלת הסטודנט: ${cleanText}`;
    }
    return `${NLM_CONCISE_STYLE_INSTRUCTION}\n\n${cleanText}`;
  }

  function evaluateReadiness({
    available: isAvail = true,
    provider = DEFAULT_PROVIDER,
    permissions: perms = {},
    extInstalled = false,
    extVersion = "",
    nlmTransport = "none",
    nlmAuthenticated = false,
    nlmNotebookId = "",
    nlmError = "",
    ollamaStatus = "offline",
    ollamaVia = "direct",
    ollamaModels = [],
    ollamaError = "",
    hasGeminiKey = false,
  } = {}) {
    const safeProvider = sanitizeProvider(provider, perms);
    if (!isAvail) {
      return {
        ok: false,
        reason: "unavailable",
        provider: safeProvider,
        message: "ד״ר חתול זמין במחשב בלבד ומחוץ לסימולציית מבחן פעילה.",
      };
    }
    if (safeProvider === "notebooklm") {
      const hasBridgeOrExt = Boolean(
        extInstalled || nlmTransport === "extension" || nlmTransport === "bridge"
      );
      if (!hasBridgeOrExt) {
        return {
          ok: false,
          reason: "no-extension",
          provider: safeProvider,
          message: "תוסף ד״ר חתול אינו מותקן או אינו מגיב בדפדפן זה.",
        };
      }
      if (!nlmAuthenticated) {
        return {
          ok: false,
          reason: "not-authenticated",
          provider: safeProvider,
          message: nlmError
            ? `התוסף מותקן, אך החיבור ל-NotebookLM נכשל: ${nlmError}`
            : "התוסף מותקן, אך יש להתחבר ל-NotebookLM בדפדפן זה.",
        };
      }
      if (!nlmNotebookId) {
        return {
          ok: false,
          reason: "no-notebook",
          provider: safeProvider,
          message: "לא נבחרה מחברת NotebookLM לנושא זה — פתח מיפוי מחברות בהגדרות ד״ר חתול.",
        };
      }
      return {
        ok: true,
        reason: "ready",
        provider: safeProvider,
        transport: nlmTransport || (extInstalled ? "extension" : "none"),
        notebookId: nlmNotebookId,
        version: extVersion || "",
        outdated: isExtensionOutdated(extVersion, DR_HATUL_EXPECTED_EXT_VERSION),
      };
    }
    if (safeProvider === "ollama") {
      if (ollamaStatus !== "connected") {
        return {
          ok: false,
          reason: "ollama-offline",
          provider: safeProvider,
          message: ollamaError
            ? `Ollama לא זמין כרגע: ${ollamaError}`
            : "Ollama המקומי לא פעיל או לא מחובר כרגע.",
        };
      }
      return {
        ok: true,
        reason: "ready",
        provider: safeProvider,
        via: ollamaVia,
        models: Array.isArray(ollamaModels) ? ollamaModels : [],
      };
    }
    if (safeProvider === "gemini") {
      if (!hasGeminiKey) {
        return {
          ok: false,
          reason: "no-gemini-key",
          provider: safeProvider,
          message: "נדרש להזין מפתח Gemini API בהגדרות ד״ר חתול.",
        };
      }
      return { ok: true, reason: "ready", provider: safeProvider };
    }
    // hybrid
    if (!hasGeminiKey && ollamaStatus !== "connected") {
      return {
        ok: false,
        reason: "hybrid-offline",
        provider: safeProvider,
        message: "מצב היברידי לא זמין: נדרש מפתח Gemini API או Ollama מחובר.",
      };
    }
    return {
      ok: true,
      reason: "ready",
      provider: safeProvider,
      hasGeminiKey: Boolean(hasGeminiKey),
      ollamaConnected: ollamaStatus === "connected",
    };
  }

  async function checkReadiness({
    force = true,
    question = null,
    topic = "",
    subject = "",
    subjectText = "",
    isGeneral = false,
    ignoreManualNotebook = false,
  } = {}) {
    const provider = sanitizeProvider(settings.provider || DEFAULT_PROVIDER, permissions);
    const hasGeminiKey = Boolean(settings.geminiApiKey && settings.geminiApiKey.trim());
    if (!available) {
      return evaluateReadiness({ available: false, provider, permissions });
    }
    if (provider === "notebooklm") {
      await loadNlmStatus(force, { allowBridgeFallback: permissions.allowLocalBridgeAutoProbe });
      const targetQ = isGeneral ? null : (question || currentCtx.question);
      const subjSkill = resolveSubjectSkill({
        question: targetQ,
        subject: subject || (isGeneral ? "" : currentCtx.subject),
        topic: topic || (isGeneral ? "" : currentCtx.topic),
        text: subjectText,
      });
      const targetThreadKey = isGeneral
        ? "__general__"
        : (targetQ?.id || getActiveThreadKey());
      const notebookId = resolveEffectiveNotebookId({
        threadKey: targetThreadKey,
        subjectSkill: subjSkill,
        manualNotebookByThread: nlmState.manualNotebookByThread,
        map: nlmState.map,
        ignoreManualNotebook,
      });
      return evaluateReadiness({
        available,
        provider,
        permissions,
        extInstalled: extensionState.installed,
        extVersion: extensionState.version,
        nlmTransport: nlmState.transport,
        nlmAuthenticated: nlmState.authenticated,
        nlmNotebookId: notebookId,
        nlmError: nlmState.error,
      });
    }
    if (provider === "ollama") {
      if (force || connectionState.status !== "connected") {
        await checkConnection({ userInitiated: true });
      }
      return evaluateReadiness({
        available,
        provider,
        permissions,
        extInstalled: extensionState.installed,
        extVersion: extensionState.version,
        ollamaStatus: connectionState.status,
        ollamaVia: connectionState.via,
        ollamaModels: connectionState.models,
        ollamaError: connectionState.error,
      });
    }
    if (provider === "hybrid" && !hasGeminiKey && (force || connectionState.status !== "connected")) {
      await checkConnection({ userInitiated: true });
    }
    return evaluateReadiness({
      available,
      provider,
      permissions,
      hasGeminiKey,
      ollamaStatus: connectionState.status,
      ollamaVia: connectionState.via,
      ollamaModels: connectionState.models,
      ollamaError: connectionState.error,
    });
  }

  async function askNotebookLm({ notebookId, subjectId, prompt, conversationId }, signal, handlers = null) {
    if (!notebookId) {
      const err = new Error("לא נבחרה מחברת לנושא זה — פתח מיפוי מחברות בהגדרות.");
      err.errorCode = "NLM_NO_NOTEBOOK";
      throw err;
    }
    if (nlmState.transport === "extension" || extensionState.installed) {
      const canStream =
        Array.isArray(extensionState.capabilities) &&
        extensionState.capabilities.includes("notebooklm-stream") &&
        handlers &&
        typeof handlers === "object";
      if (canStream && typeof extTransport.streamNotebookLm === "function") {
        return extTransport.streamNotebookLm(
          { notebookId, subjectId, prompt, conversationId },
          handlers,
          signal
        );
      }
      const data = await extTransport.request(
        "NLM_ASK",
        { notebookId, subjectId, prompt, conversationId },
        { timeoutMs: 90000, signal }
      );
      return data;
    }
    if (!permissions.allowLocalBridgeAutoProbe && nlmState.transport !== "bridge") {
      const err = new Error("יש להתקין את תוסף ד״ר חתול כדי להתחבר ל-NotebookLM.");
      err.errorCode = "NLM_NO_EXTENSION";
      throw err;
    }
    const res = await fetch(`${getBridgeBaseUrl()}/api/ai/notebook/ask`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ notebookId, subjectId, prompt, conversationId }),
      signal,
    });
    const data = await res.json();
    if (!res.ok || !data?.ok) {
      const err = new Error(data?.error || `שגיאת שרת (${res.status})`);
      err.errorCode = data?.errorCode || "";
      err.rawError = data?.rawError || "";
      throw err;
    }
    return data;
  }

  async function resetNotebookLmConversation({ notebookId, subjectId, conversationId = "" }) {
    if (nlmState.transport === "extension" || extensionState.installed) {
      return extTransport.request(
        "NLM_RESET",
        { notebookId, subjectId, conversationId },
        { timeoutMs: 15000 }
      );
    }
    const res = await fetch(`${getBridgeBaseUrl()}/api/ai/notebook/reset`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ notebookId, subjectId, conversationId }),
    });
    const data = await res.json();
    if (!res.ok || !data?.ok) {
      throw new Error(data?.error || `שגיאת שרת (${res.status})`);
    }
    return data;
  }

  // ---------------- Hybrid TTS Engine (Admin-Only: Gemini 3.8 Free + Local BlueTTS) ----------------

  function revokeTtsCacheEntry(entry) {
    if (!entry || !Array.isArray(entry.urls)) return;
    entry.urls.forEach((u) => {
      try {
        if (typeof URL !== "undefined" && URL.revokeObjectURL) URL.revokeObjectURL(u);
      } catch {}
    });
  }

  function storeTtsCache(key, entry) {
    if (ttsState.cache.has(key)) {
      const old = ttsState.cache.get(key);
      if (old !== entry) revokeTtsCacheEntry(old);
      ttsState.cache.delete(key);
    }
    ttsState.cache.set(key, entry);
    while (ttsState.cache.size > TTS_MAX_CACHE_ENTRIES) {
      const oldestKey = ttsState.cache.keys().next().value;
      if (oldestKey === undefined) break;
      revokeTtsCacheEntry(ttsState.cache.get(oldestKey));
      ttsState.cache.delete(oldestKey);
    }
  }

  function clearTtsCache() {
    ttsState.cache.forEach((entry) => revokeTtsCacheEntry(entry));
    ttsState.cache.clear();
  }

  function renderTtsUI() {
    const toggleBtn = el("medgemmaTtsToggleBtn");
    const rateBtn = el("medgemmaTtsRateBtn");
    const autoCheck = el("medgemmaTtsAutoRead");
    const engineSel = el("medgemmaTtsEngineSelect");
    const gemVoiceSel = el("medgemmaTtsGeminiVoiceSelect");
    const localVoiceSel = el("medgemmaTtsLocalVoiceSelect");
    const rateInput = el("medgemmaTtsRateInput");
    const rateValueEl = el("medgemmaTtsRateValue");
    const stopBtn = el("medgemmaTtsStopBtn");
    const statusEl = el("medgemmaTtsStatusText");

    const normalizedRate = normalizeTtsRate(settings.ttsRate);
    settings.ttsRate = normalizedRate;
    const rateLabel = formatTtsRate(normalizedRate);
    const compactRateLabel = formatTtsRate(normalizedRate, { compact: true });
    const nextPresetLabel = formatTtsRate(getNextTtsRatePreset(normalizedRate), { compact: true });

    const isSpeaking = ttsState.status === "playing" || ttsState.status === "loading";
    if (rateBtn) {
      rateBtn.textContent = compactRateLabel;
      rateBtn.setAttribute("aria-label", `מהירות הקראה ${compactRateLabel}`);
      rateBtn.title = `מהירות הקראה ${compactRateLabel} — לחץ ל-${nextPresetLabel}`;
    }
    if (toggleBtn) {
      toggleBtn.setAttribute("aria-pressed", settings.ttsAutoRead ? "true" : "false");
      toggleBtn.classList.toggle("is-speaking", isSpeaking);
      toggleBtn.title = settings.ttsAutoRead
        ? "הקראה אוטומטית פעילה — לחץ לכיבוי"
        : "הקראה אוטומטית כבויה — לחץ להפעלה";
    }
    if (autoCheck) autoCheck.checked = Boolean(settings.ttsAutoRead);
    if (engineSel) engineSel.value = settings.ttsEngine || "hybrid";
    if (gemVoiceSel) gemVoiceSel.value = settings.ttsGeminiVoice || TTS_DEFAULT_GEMINI_VOICE;
    if (localVoiceSel) {
      const voices =
        Array.isArray(ttsState.localVoices) && ttsState.localVoices.length > 0
          ? ttsState.localVoices
          : TTS_LOCAL_VOICES_FALLBACK;
      const currentVal = voices.includes(settings.ttsLocalVoice)
        ? settings.ttsLocalVoice
        : voices.includes(ttsState.localDefaultVoice)
          ? ttsState.localDefaultVoice
          : voices[0];
      const existingVals = Array.from(localVoiceSel.options || []).map((o) => o.value).join(",");
      if (existingVals !== voices.join(",")) {
        localVoiceSel.innerHTML = "";
        voices.forEach((v) => {
          const opt = document.createElement("option");
          opt.value = v;
          opt.textContent = v;
          localVoiceSel.appendChild(opt);
        });
      }
      localVoiceSel.value = currentVal;
    }
    if (rateInput) {
      rateInput.value = String(normalizedRate);
      rateInput.setAttribute("aria-valuetext", rateLabel);
      rateInput.style.setProperty("--attr-min", rateInput.min || String(TTS_MIN_RATE));
      rateInput.style.setProperty("--attr-max", rateInput.max || String(TTS_MAX_RATE));
      rateInput.style.setProperty("--control-value", String(normalizedRate));
    }
    if (rateValueEl) rateValueEl.textContent = rateLabel;
    if (typeof document !== "undefined") {
      document.querySelectorAll(".mg-tts-rate-preset[data-tts-rate]").forEach((btn) => {
        const presetVal = Number(btn.dataset.ttsRate);
        const isActive = Number.isFinite(presetVal) && Math.abs(presetVal - normalizedRate) < 0.001;
        btn.setAttribute("aria-pressed", isActive ? "true" : "false");
        btn.classList.toggle("is-active", isActive);
      });
    }
    if (stopBtn) stopBtn.classList.toggle("hidden", !isSpeaking);

    if (statusEl) {
      const hasGemini = Boolean(settings.geminiApiKey && settings.geminiApiKey.trim());
      if (ttsState.status === "loading") {
        statusEl.textContent =
          ttsState.activeEngine === "local" ? "⏳ מסנתז מקומית (BlueTTS)..." : "⏳ מפיק קול (Gemini)...";
      } else if (ttsState.status === "playing") {
        statusEl.textContent =
          ttsState.activeEngine === "local" ? "🔊 מנגן (BlueTTS מקומי)" : "🔊 מנגן (Gemini 3.8)";
      } else if (ttsState.lastError) {
        statusEl.textContent = `⚠️ ${ttsState.lastError}`;
      } else if (!ttsState.localChecked) {
        statusEl.textContent = hasGemini ? "Gemini מוכן · בודק BlueTTS..." : "בודק BlueTTS מקומי...";
      } else {
        const parts = [];
        if (hasGemini) {
          parts.push(
            Date.now() < ttsState.geminiCooldownUntil ? "Gemini במגבלת קצב" : "Gemini מוכן"
          );
        } else {
          parts.push("ללא מפתח Gemini");
        }
        parts.push(
          ttsState.localReady
            ? `BlueTTS מוכן (${ttsState.localVoices.length} קולות)`
            : "BlueTTS לא מחובר"
        );
        statusEl.textContent = parts.join(" · ");
      }
    }

    if (typeof document !== "undefined") {
      document.querySelectorAll(".mg-tts-btn[data-msg-id]").forEach((btn) => {
        const id = btn.dataset.msgId || "";
        const isActive = id && id === ttsState.activeMsgId && isSpeaking;
        btn.classList.toggle("is-speaking", isActive && ttsState.status === "playing");
        btn.classList.toggle("is-loading", isActive && ttsState.status === "loading");
        if (isActive && ttsState.status === "loading") {
          btn.textContent = "⏳ מכין...";
          btn.title = "לחץ לביטול";
        } else if (isActive && ttsState.status === "playing") {
          btn.textContent = "⏹ עצור";
          btn.title =
            ttsState.activeEngine === "local"
              ? "מנגן ב-BlueTTS מקומי — לחץ לעצירה"
              : "מנגן ב-Gemini 3.8 TTS — לחץ לעצירה";
        } else {
          btn.textContent = "🔊 השמע";
          btn.title = "הקרא תשובה זו (Gemini 3.8 Free / BlueTTS מקומי)";
        }
      });
    }
  }

  async function probeLocalTtsStatus({ force = false } = {}) {
    if (!permissions.allowCloudProviders) return null;
    if (ttsState.localChecked && !force) return ttsState;
    const bridgeBase = getBridgeBaseUrl();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    try {
      const res = await fetch(`${bridgeBase}/api/ai/tts/status`, {
        method: "GET",
        cache: "no-store",
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      ttsState.localChecked = true;
      ttsState.localReady = Boolean(data?.ok);
      if (Array.isArray(data?.voices) && data.voices.length > 0) {
        ttsState.localVoices = data.voices.map(String);
      }
      if (data?.defaultVoice) ttsState.localDefaultVoice = String(data.defaultVoice);
      ttsState.localError = data?.error ? String(data.error) : "";
    } catch {
      clearTimeout(timer);
      ttsState.localChecked = true;
      ttsState.localReady = false;
      ttsState.localError = "server.py לא פועל ברקע";
    }
    renderTtsUI();
    return ttsState;
  }

  function stopTts() {
    ttsState.seq += 1;
    if (ttsState.abortController) {
      try {
        ttsState.abortController.abort();
      } catch {}
      ttsState.abortController = null;
    }
    if (ttsState.audioEl) {
      try {
        ttsState.audioEl.pause();
        ttsState.audioEl.src = "";
      } catch {}
      ttsState.audioEl = null;
    }
    ttsState.status = "idle";
    ttsState.activeMsgId = "";
    ttsState.activeEngine = "";
    renderTtsUI();
  }

  function syncAudioPlaybackRate(audio, rate) {
    if (!audio) return;
    const normalized = normalizeTtsRate(rate);
    try {
      if ("preservesPitch" in audio) audio.preservesPitch = true;
      else if ("webkitPreservesPitch" in audio) audio.webkitPreservesPitch = true;
      else if ("mozPreservesPitch" in audio) audio.mozPreservesPitch = true;
    } catch {}
    try {
      audio.playbackRate = normalized;
    } catch {}
  }

  function applyTtsRate(nextRate) {
    const normalized = normalizeTtsRate(nextRate);
    settings.ttsRate = normalized;
    saveSettings();
    if (ttsState.audioEl) syncAudioPlaybackRate(ttsState.audioEl, normalized);
    renderTtsUI();
    return normalized;
  }

  function playAudioUrl(url, { rate = 1.0, seq } = {}) {
    return new Promise((resolve, reject) => {
      if (seq !== ttsState.seq) {
        reject(Object.assign(new Error("aborted"), { name: "AbortError" }));
        return;
      }
      const audio = new Audio(url);
      syncAudioPlaybackRate(audio, rate);
      ttsState.audioEl = audio;
      ttsState.status = "playing";
      renderTtsUI();
      audio.onended = () => {
        if (ttsState.audioEl === audio) ttsState.audioEl = null;
        resolve();
      };
      audio.onerror = () => {
        if (ttsState.audioEl === audio) ttsState.audioEl = null;
        reject(new Error("שגיאה בניגון האודיו"));
      };
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === "function") {
        playPromise.catch((err) => {
          if (ttsState.audioEl === audio) ttsState.audioEl = null;
          reject(err);
        });
      }
    });
  }

  async function requestGeminiTtsUrl(text, signal) {
    const cleanKey = String(settings.geminiApiKey || "").trim();
    if (!cleanKey) {
      const err = new Error("חסר מפתח Gemini API");
      err.code = "NO_KEY";
      throw err;
    }
    const clipped = text.length > TTS_MAX_GEMINI_CHARS ? text.slice(0, TTS_MAX_GEMINI_CHARS) : text;
    const payload = buildGeminiTtsRequestPayload({
      text: clipped,
      voiceName: settings.ttsGeminiVoice || TTS_DEFAULT_GEMINI_VOICE,
    });
    const url = `${GEMINI_API_BASE}/${encodeURIComponent(TTS_GEMINI_MODEL)}:generateContent`;
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": cleanKey,
      },
      body: JSON.stringify(payload),
      signal,
    });
    if (!res.ok) {
      const bodyTxt = await res.text().catch(() => "");
      let msg = `HTTP ${res.status}`;
      try {
        msg = JSON.parse(bodyTxt)?.error?.message || msg;
      } catch {}
      const err = new Error(msg);
      err.status = res.status;
      if (res.status === 429 || /RESOURCE_EXHAUSTED|quota/i.test(bodyTxt)) {
        const retryAfterSec = Number(res.headers?.get?.("Retry-After") || 0);
        const cooldownMs =
          retryAfterSec > 0
            ? Math.min(5 * 60 * 1000, retryAfterSec * 1000)
            : TTS_GEMINI_COOLDOWN_MS;
        ttsState.geminiCooldownUntil = Date.now() + cooldownMs;
        err.code = "QUOTA";
      }
      throw err;
    }
    const json = await res.json();
    const audio = extractGeminiTtsAudio(json);
    if (!audio) throw new Error("Gemini לא החזיר אודיו");
    const blob = new Blob([audio.bytes], { type: audio.mimeType || "audio/wav" });
    return URL.createObjectURL(blob);
  }

  async function requestLocalTtsUrl(chunkText, signal) {
    const bridgeBase = getBridgeBaseUrl();
    const res = await fetch(`${bridgeBase}/api/ai/tts`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: chunkText,
        voice: settings.ttsLocalVoice || TTS_DEFAULT_LOCAL_VOICE,
        lang: "he",
        speed: 1.0,
      }),
      signal,
    });
    if (!res.ok) {
      let msg = `HTTP ${res.status}`;
      try {
        msg = (await res.json())?.error || msg;
      } catch {}
      ttsState.localChecked = true;
      ttsState.localReady = false;
      ttsState.localError = msg;
      throw new Error(msg);
    }
    ttsState.localChecked = true;
    ttsState.localReady = true;
    ttsState.localError = "";
    const blob = await res.blob();
    return URL.createObjectURL(blob);
  }

  async function speakText(rawText, { msgId = "__test__", auto = false } = {}) {
    if (!permissions.allowCloudProviders) return false;
    const cleanText = stripTextForTts(rawText);
    if (!cleanText) return false;

    if (!auto && ttsState.activeMsgId === msgId && (ttsState.status === "playing" || ttsState.status === "loading")) {
      stopTts();
      return true;
    }

    stopTts();
    const seq = ++ttsState.seq;
    const controller = new AbortController();
    ttsState.abortController = controller;
    ttsState.activeMsgId = msgId;
    ttsState.lastError = "";
    ttsState.status = "loading";

    const hasGeminiKey = Boolean(settings.geminiApiKey && settings.geminiApiKey.trim());
    const plan = resolveTtsPlan({
      allowCloudProviders: permissions.allowCloudProviders,
      preferredEngine: settings.ttsEngine || "hybrid",
      hasGeminiKey,
      geminiCooldownUntil: ttsState.geminiCooldownUntil,
    });
    if (plan.length === 0) {
      ttsState.status = "idle";
      ttsState.activeMsgId = "";
      ttsState.lastError = "חסר מפתח Gemini API בהגדרות";
      renderTtsUI();
      return false;
    }

    for (let idx = 0; idx < plan.length; idx += 1) {
      const engine = plan[idx];
      if (seq !== ttsState.seq) return false;
      ttsState.activeEngine = engine;
      renderTtsUI();

      const voiceKey = engine === "gemini" ? settings.ttsGeminiVoice : settings.ttsLocalVoice;
      const cacheKey = `${msgId}|${engine}|${voiceKey}|${cleanText.length}`;
      const cached = ttsState.cache.get(cacheKey);

      try {
        if (cached && cached.urls.length > 0) {
          for (const url of cached.urls) {
            if (seq !== ttsState.seq) return false;
            await playAudioUrl(url, { rate: settings.ttsRate, seq });
          }
          if (seq === ttsState.seq) {
            ttsState.status = "idle";
            ttsState.activeMsgId = "";
            ttsState.activeEngine = "";
            ttsState.abortController = null;
            renderTtsUI();
          }
          return true;
        }

        if (engine === "gemini") {
          const url = await requestGeminiTtsUrl(cleanText, controller.signal);
          if (seq !== ttsState.seq) {
            try {
              URL.revokeObjectURL(url);
            } catch {}
            return false;
          }
          storeTtsCache(cacheKey, { urls: [url], engine: "gemini" });
          await playAudioUrl(url, { rate: settings.ttsRate, seq });
          if (seq === ttsState.seq) {
            ttsState.status = "idle";
            ttsState.activeMsgId = "";
            ttsState.activeEngine = "";
            ttsState.abortController = null;
            ttsState.fallbackNotified = false;
            renderTtsUI();
          }
          return true;
        }

        // Local BlueTTS: chunk at sentence boundaries and pipeline next chunk while current plays.
        const chunks = splitTextForTtsChunks(cleanText, TTS_MAX_LOCAL_CHUNK_CHARS);
        if (chunks.length === 0) return false;
        const producedUrls = [];
        let nextPromise = requestLocalTtsUrl(chunks[0], controller.signal);
        for (let c = 0; c < chunks.length; c += 1) {
          const url = await nextPromise;
          if (seq !== ttsState.seq) {
            try {
              URL.revokeObjectURL(url);
            } catch {}
            producedUrls.forEach((u) => {
              try {
                URL.revokeObjectURL(u);
              } catch {}
            });
            return false;
          }
          producedUrls.push(url);
          if (c + 1 < chunks.length) {
            nextPromise = requestLocalTtsUrl(chunks[c + 1], controller.signal);
            nextPromise.catch(() => {});
          }
          if (idx > 0 && c === 0 && !ttsState.fallbackNotified) {
            ttsState.fallbackNotified = true;
            showMiniBubble("עברתי להקראה מקומית (BlueTTS) 🔊", 2600);
          }
          await playAudioUrl(url, { rate: settings.ttsRate, seq });
        }
        storeTtsCache(cacheKey, { urls: producedUrls, engine: "local" });
        if (seq === ttsState.seq) {
          ttsState.status = "idle";
          ttsState.activeMsgId = "";
          ttsState.activeEngine = "";
          ttsState.abortController = null;
          renderTtsUI();
        }
        return true;
      } catch (err) {
        if (seq !== ttsState.seq || err?.name === "AbortError") {
          if (seq === ttsState.seq) {
            ttsState.status = "idle";
            ttsState.activeMsgId = "";
            ttsState.activeEngine = "";
            ttsState.abortController = null;
            renderTtsUI();
          }
          return false;
        }
        if (err?.name === "NotAllowedError") {
          ttsState.lastError = "הדפדפן חסם הפעלה אוטומטית — לחץ 🔊 השמע";
          ttsState.status = "idle";
          ttsState.activeMsgId = "";
          ttsState.abortController = null;
          renderTtsUI();
          return false;
        }
        ttsState.lastError =
          engine === "gemini" && idx + 1 < plan.length
            ? "Gemini לא זמין — עובר ל-BlueTTS מקומי"
            : err?.message || "שגיאה בהקראה";
        if (idx + 1 >= plan.length) {
          ttsState.status = "idle";
          ttsState.activeMsgId = "";
          ttsState.activeEngine = "";
          ttsState.abortController = null;
          renderTtsUI();
          return false;
        }
      }
    }
    return false;
  }

  function renderPermissionsUI() {
    const allowed = getAllowedProviders(permissions);
    const provSel = el("medgemmaProviderSelect");
    if (provSel) {
      Array.from(provSel.options || []).forEach((opt) => {
        const isAdminOnly = opt.dataset.mgAdminOnly === "true";
        const permitted = allowed.includes(opt.value);
        opt.hidden = !permitted || (isAdminOnly && !permissions.allowCloudProviders);
        opt.disabled = opt.hidden;
      });
      settings.provider = sanitizeProvider(settings.provider, permissions);
      provSel.value = settings.provider;
    }
    if (typeof document !== "undefined") {
      document.querySelectorAll("[data-mg-admin-only='true']").forEach((node) => {
        if (node.tagName === "OPTION") return;
        node.classList.toggle("hidden", !permissions.allowCloudProviders);
      });
    }
    renderProviderSpecificUI();
    renderTtsUI();
    if (permissions.allowCloudProviders && !ttsState.localChecked) {
      void probeLocalTtsStatus();
    }
  }

  function renderProviderSpecificUI() {
    const prov = settings.provider || DEFAULT_PROVIDER;
    const isNlm = prov === "notebooklm";
    const showOllamaSettings = prov === "ollama" || (prov === "hybrid" && permissions.allowCloudProviders);
    el("medgemmaOllamaSettingsBlock")?.classList.toggle("hidden", !showOllamaSettings);
    el("medgemmaNlmSettingsBlock")?.classList.toggle("hidden", !isNlm);
    el("mgModeSelect")?.classList.toggle("hidden", isNlm);
  }

  function setPermissions(next = {}) {
    permissions = {
      allowCloudProviders: Boolean(next.allowCloudProviders),
      canPublishCommunityNote: Boolean(next.canPublishCommunityNote),
      allowLocalBridgeAutoProbe: Boolean(next.allowLocalBridgeAutoProbe),
    };
    if (!permissions.allowCloudProviders) {
      stopTts();
    }
    const nextProvider = sanitizeProvider(settings.provider, permissions);
    const providerChanged = nextProvider !== settings.provider;
    settings.provider = nextProvider;
    if (providerChanged) saveSettings();
    if (initialized) {
      renderPermissionsUI();
      renderStatusUI();
      renderContextBar();
      if (drawerOpen) renderMessages();
    }
  }

  function renderStatusUI() {
    const fabDot = el("medgemmaFabDot");
    const statusBadge = el("medgemmaStatusBadge");
    const modelSelect = el("medgemmaModelSelect");
    const startSrvBtn = el("medgemmaStartServerBtn");
    const stopSrvBtn = el("medgemmaStopServerBtn");
    const headerStopBtn = el("medgemmaHeaderStopBtn");
    const unloadBtn = el("medgemmaUnloadBtn");

    const st = connectionState.status;
    if (settings.provider === "notebooklm" && !nlmState.loaded && !nlmState.loading) {
      loadNlmStatus();
    }

    const hasGeminiKey = Boolean(settings.geminiApiKey && settings.geminiApiKey.trim());
    const provider = settings.provider || DEFAULT_PROVIDER;
    const canStopServer =
      connectionState.via !== "extension" && (isLocalHostOrigin() || connectionState.bridgeAvailable);

    let badgeState = st;
    let badgeText = st;
    let badgeTitle = "";
    if (provider === "notebooklm") {
      if (nlmState.loading) {
        badgeState = "checking";
        badgeText = "בודק...";
        badgeTitle = "בודק חיבור ל-NotebookLM...";
      } else if (!nlmState.loaded) {
        badgeState = "unknown";
        badgeText = "NotebookLM";
        badgeTitle = "לחץ להגדרות או שלח שאלה לחיבור NotebookLM";
      } else if (nlmState.authenticated) {
        badgeState = "connected";
        badgeText = "NotebookLM";
        badgeTitle = `מחובר ל-NotebookLM (${nlmState.notebooks.length} מחברות)`;
      } else {
        badgeState = "offline";
        badgeText = "NLM מנותק";
        badgeTitle = nlmState.error || "נדרש גשר מקומי והתחברות ל-NotebookLM";
      }
    } else if (provider === "gemini") {
      badgeState = hasGeminiKey ? "connected" : "offline";
      badgeText = hasGeminiKey ? "Gemini Free" : "חסר מפתח";
      badgeTitle = hasGeminiKey
        ? "מחובר ל-Google Gemini Free Tier"
        : "יש להזין מפתח Gemini API בהגדרות";
    } else if (provider === "hybrid") {
      if (hasGeminiKey && st === "connected") {
        badgeState = "connected";
        badgeText = "היברידי";
        badgeTitle = "היברידי חכם: MedGemma 2 מקומי לתמונות + Gemini Free";
      } else if (hasGeminiKey) {
        badgeState = "connected";
        badgeText = "Gemini Free";
        badgeTitle = "Gemini Free פעיל (Ollama כבוי ברקע — גם תמונות ינותחו ב-Gemini)";
      } else if (st === "connected") {
        badgeState = "connected";
        badgeText = "Ollama מקומי";
        badgeTitle = "הזן מפתח Gemini בהגדרות להפעלת מצב היברידי";
      } else {
        badgeState = st;
        badgeText = st === "checking" ? (isStartingOllama ? "מדליק..." : "בודק...") : st === "offline" ? "מנותק" : "לא נבדק";
        badgeTitle = "Ollama מנותק ואין מפתח Gemini API";
      }
    } else {
      const labels = {
        unknown: "לא נבדק",
        checking: isStartingOllama ? "מדליק..." : "בודק...",
        connected: "מחובר",
        offline: "מנותק",
      };
      const titles = {
        unknown: "חיבור Ollama טרם נבדק",
        checking: isStartingOllama ? "מדליק ומחבר את Ollama..." : "בודק חיבור ל-Ollama...",
        connected: `מחובר (${
          connectionState.via === "extension"
            ? "תוסף דפדפן"
            : connectionState.via === "proxy"
              ? "גשר מקומי"
              : "ישיר"
        })`,
        offline: "Ollama לא מחובר",
      };
      badgeText = labels[st] || st;
      badgeTitle = titles[st] || "";
    }

    if (fabDot) {
      fabDot.className = `mg-status-dot is-${badgeState}`;
    }
    if (statusBadge) {
      statusBadge.textContent = badgeText;
      statusBadge.title = badgeTitle;
      statusBadge.className = `mg-conn-badge is-${badgeState}`;
    }
    if (startSrvBtn) {
      startSrvBtn.disabled = isStartingOllama || isStoppingOllama;
      startSrvBtn.textContent = isStartingOllama
        ? "⏳ מדליק ומחבר..."
        : st === "connected"
          ? "✓ דולק ומחובר"
          : "⚡ הדלק וחבר";
    }
    if (stopSrvBtn) {
      stopSrvBtn.classList.toggle("hidden", !canStopServer || st !== "connected");
      stopSrvBtn.disabled = isStoppingOllama;
      stopSrvBtn.textContent = isStoppingOllama ? "⏳ מכבה..." : "⏻ כבה Ollama";
    }
    if (headerStopBtn) {
      headerStopBtn.classList.toggle("hidden", st !== "connected");
      headerStopBtn.classList.toggle("is-busy", isStoppingOllama);
      headerStopBtn.disabled = isStoppingOllama;
      headerStopBtn.title = canStopServer ? "כבה את המודל ושרת Ollama" : "פרוק מודל מהזיכרון";
    }
    if (unloadBtn) {
      unloadBtn.disabled = st !== "connected" || isStoppingOllama;
    }
    if (modelSelect && connectionState.models.length > 0) {
      modelSelect.innerHTML = "";
      connectionState.models.forEach((m) => {
        const opt = document.createElement("option");
        opt.value = m;
        opt.textContent = m;
        opt.selected = m === settings.model;
        modelSelect.appendChild(opt);
      });
    }
    renderMascotUI();
    renderProviderSpecificUI();
    renderNlmSettingsUI();
  }

  function renderModeBar() {
    const modeSelect = el("mgModeSelect");
    if (modeSelect && modeSelect.value !== settings.mode) {
      modeSelect.value = settings.mode;
    }
    const modeButtons = [
      ["mgModeFast", "fast"],
      ["mgModeDeep", "deep"],
      ["mgModePivot", "pivot"],
      ["mgModeEn", "en"],
    ];
    modeButtons.forEach(([id, modeId]) => {
      const btn = el(id);
      if (!btn) return;
      const isActive = settings.mode === modeId;
      btn.classList.toggle("active", isActive);
      btn.setAttribute("aria-pressed", isActive ? "true" : "false");
    });

    const skillBadge = el("mgActiveSkillBadge");
    if (skillBadge) {
      const skills = getSkillsApi();
      if (skills && activeTab === "question" && currentCtx.question) {
        const subj = skills.detectSubjectSkill(currentCtx.question, currentCtx.topic);
        skillBadge.textContent = `${subj.icon} ${subj.label}`;
        skillBadge.title = `סקיל קליני פעיל: ${subj.label}`;
        skillBadge.classList.remove("hidden");
      } else {
        skillBadge.classList.add("hidden");
      }
    }
  }

  function setMode(modeId) {
    if (!["fast", "deep", "pivot", "en"].includes(modeId)) return;
    settings.mode = modeId;
    saveSettings();
    renderModeBar();
  }

  function renderContextBar() {
    const bar = el("medgemmaContextBar");
    const qChip = el("mgToggleQuestion");
    const imgChip = el("mgToggleImage");
    const hintChip = el("mgToggleHint");
    const commChip = el("mgToggleCommunity");
    const nlmWrap = el("mgNlmActiveWrap");
    const nlmSelect = el("mgNlmActiveSelect");
    const isNlm = (settings.provider || DEFAULT_PROVIDER) === "notebooklm";

    const hasQ = Boolean(currentCtx.question) && activeTab === "question";
    const hasImg = hasQ && Array.isArray(currentCtx.imageUrls) && currentCtx.imageUrls.length > 0;
    const hasComm =
      hasQ &&
      ((Array.isArray(currentCtx.communityNotes) && currentCtx.communityNotes.length > 0) ||
        Boolean(currentCtx.appealNote));

    if (bar) bar.classList.toggle("hidden", activeTab === "general" && !isNlm);
    if (qChip) {
      qChip.classList.toggle("hidden", activeTab === "general");
      qChip.disabled = !hasQ;
      qChip.classList.toggle("active", hasQ && toggles.includeQuestion);
    }
    if (imgChip) {
      imgChip.classList.toggle("hidden", !hasImg);
      imgChip.classList.toggle("active", hasImg && toggles.includeImage);
    }
    if (hintChip) {
      hintChip.classList.toggle("hidden", activeTab === "general");
      hintChip.disabled = !hasQ;
      hintChip.classList.toggle("active", hasQ && toggles.hintMode);
    }
    if (commChip) {
      commChip.classList.toggle("hidden", !hasComm);
      commChip.classList.toggle("active", hasComm && toggles.includeCommunity);
    }
    if (nlmWrap) {
      nlmWrap.classList.toggle("hidden", !isNlm);
      if (isNlm && nlmSelect) {
        const target = getActiveNotebookTarget();
        const detectedSubj = target.subjectSkill;
        const resolvedId = resolveEffectiveNotebookId({
          ...target,
          manualNotebookByThread: nlmState.manualNotebookByThread,
          map: nlmState.map,
        });
        const emptyLbl = detectedSubj?.label
          ? `בחר מחברת (${detectedSubj.label})`
          : "בחר מחברת...";
        populateNotebookSelect(nlmSelect, resolvedId, emptyLbl);
      }
    }
  }

  function renderQuickPrompts() {
    const container = el("medgemmaQuickPrompts");
    if (!container) return;
    container.innerHTML = "";

    let prompts = [];
    if (activeTab === "general" || !currentCtx.question) {
      prompts = [
        { label: "🃏 צור כרטיסייה מנושא", text: "צור כרטיסיית לימוד ממוקדת למבחן (בפורמט :::flashcard) על:" },
        { label: "🧠 סכם לי נושא מרכזי", text: "תן לי סיכום קליני ממוקד למבחן על:" },
        { label: "⚖️ השוואה בין אבחנות", text: "עזור לי להבדיל במבחן בין..." },
      ];
    } else if (!currentCtx.isRevealed || toggles.hintMode) {
      prompts = [
        { label: "💡 תן לי רמז עדין", text: "תן לי רמז קליני עדין בלי לחשוף את התשובה." },
        { label: "🔎 פרק את המקרה", text: "פרק לי את הממצאים החשובים בשאלה (בלי לגלות את התשובה)." },
      ];
      if (currentCtx.imageUrls?.length > 0) {
        prompts.push({ label: "🖼️ פענח את התמונה", text: "עזור לי לפענח מה רואים בתמונה הקלינית (בלי ספוילר)." });
      }
    } else {
      const fcPrompt = {
        label: "🃏 צור כרטיסייה מהשאלה",
        text: "צור כרטיסיית לימוד ממוקדת מהעיקרון הקליני של השאלה הזו (בפורמט :::flashcard). אל תעתיק את כל השאלה האמריקאית — זקק את הנקודה החשובה למבחן.",
      };
      prompts = [
        fcPrompt,
        { label: "✨ הסבר מלא + שלילת מסיחים", text: "תן לי הסבר מלא על השאלה ושלול כל אחד מהמסיחים." },
        { label: "🧠 פנינה לזיכרון", text: "תן לי פנינה קלינית או טריק זיכרון לשאלה הזו." },
        { label: "📋 טבלת אבחנה מבדלת", text: "בנה טבלת אבחנה מבדלת קצרה בין האפשרויות בשאלה." },
      ];
      if (currentCtx.selectedIndex !== null && currentCtx.selectedIndex !== currentCtx.question.answer) {
        prompts.unshift({
          label: "⚖️ למה לא מה שבחרתי?",
          text: "הסבר לי במיוחד למה האפשרות שבחרתי שגויה ואיך לא ליפול בזה שוב.",
        });
      }
    }

    prompts.forEach((p) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "mg-quick-chip";
      btn.textContent = p.label;
      btn.onclick = () => {
        if (activeTab === "general") {
          const input = el("medgemmaInput");
          if (input) {
            input.value = `${p.text} `;
            input.focus();
          }
          return;
        }
        sendMessage(p.text);
      };
      container.appendChild(btn);
    });
  }

  function buildThoughtHtml(m) {
    const hasFindings = Boolean(m.imageFindings && String(m.imageFindings).trim());
    const hasThink = Boolean(m.thinking && String(m.thinking).trim());
    const hasDraft = Boolean(m.englishDraft && String(m.englishDraft).trim());
    if (!hasFindings && !hasThink && !hasDraft) return "";

    const blocks = [];
    if (hasFindings) {
      blocks.push(
        `<details class="mg-thought mg-thought-findings"${m.streaming && !m.content ? " open" : ""}>` +
          `<summary>🔬 ממצאי תמונה (MedGemma 2)</summary>` +
          `<div class="mg-thought-body" dir="ltr">${renderSafeMarkdown(m.imageFindings)}</div>` +
        `</details>`
      );
    }
    if (hasThink) {
      const label = m.streaming && !m.content ? "🧠 חושב קלינית (אנגלית)..." : "🧠 תהליך חשיבה קלינית (אנגלית)";
      blocks.push(
        `<details class="mg-thought"${m.streaming && !m.content ? " open" : ""}>` +
          `<summary>${escapeHtml(label)}</summary>` +
          `<div class="mg-thought-body" dir="ltr">${escapeHtml(m.thinking).replace(/\n/g, "<br>")}</div>` +
        `</details>`
      );
    }
    if (hasDraft) {
      blocks.push(
        `<details class="mg-thought mg-thought-draft">` +
          `<summary>🇬🇧 טיוטת הפתרון באנגלית (שלב 1)</summary>` +
          `<div class="mg-thought-body" dir="ltr">${renderSafeMarkdown(m.englishDraft)}</div>` +
        `</details>`
      );
    }
    return blocks.join("");
  }

  function buildMetaLine(meta) {
    if (!meta) return "";
    const parts = [];
    if (meta.providerLabel) parts.push(meta.providerLabel);
    if (meta.modeLabel) parts.push(meta.modeLabel);
    if (meta.skillLabel) parts.push(meta.skillLabel);
    if (meta.ttftMs > 0) parts.push(`תגובה ראשונה ${(meta.ttftMs / 1000).toFixed(1)}s`);
    if (meta.totalMs > 0) parts.push(`סה"כ ${(meta.totalMs / 1000).toFixed(1)}s`);
    if (meta.tokPerSec > 0) parts.push(`${meta.tokPerSec} tok/s`);
    return parts.join(" · ");
  }

  function buildExtUpdateBannerHtml() {
    if (!extensionState.installed) return "";
    if (!isExtensionOutdated(extensionState.version, DR_HATUL_EXPECTED_EXT_VERSION)) return "";
    return `<div class="mg-update-banner" role="status">
      <span>יצאה גרסה חדשה לתוסף (<bdi dir="ltr">v${escapeHtml(DR_HATUL_EXPECTED_EXT_VERSION)}</bdi>, מותקן <bdi dir="ltr">v${escapeHtml(extensionState.version)}</bdi>).</span>
      <div class="mg-step-actions">
        <a class="mg-btn-primary mg-btn-compact mg-btn-link" href="${DR_HATUL_EXTENSION_URL}" download="dr-hatul-extension-v${DR_HATUL_EXPECTED_EXT_VERSION}.zip">⬇️ הורד עדכון (חינם)</a>
        <a class="mg-btn-secondary mg-btn-compact mg-btn-link" href="${DR_HATUL_INSTALL_GUIDE_URL}#update" target="_blank" rel="noopener noreferrer">איך מעדכנים?</a>
      </div>
    </div>`;
  }

  function renderOnboardingCard(list, mode = settings.provider || DEFAULT_PROVIDER) {
    if (!list) return;
    const activeTabMode = mode === "ollama" ? "ollama" : "notebooklm";
    const isChromium = isChromiumDesktopBrowser();
    const extUrl = getExtensionsPageUrl();
    const extInstalled = Boolean(extensionState.installed || nlmState.transport === "extension");
    const isBridgeAdmin = nlmState.transport === "bridge" || permissions.allowLocalBridgeAutoProbe;
    const nlmConnected = Boolean(nlmState.authenticated);
    const hasMap = hasAnyNlmMapping(nlmState.map);
    const ollamaConnected = connectionState.status === "connected";
    const updateBannerHtml = buildExtUpdateBannerHtml();

    const switcherHtml = `
      <div class="mg-onboarding-switcher" role="tablist" aria-label="בחירת חיבור">
        <button type="button" class="mg-onboarding-tab${activeTabMode === "notebooklm" ? " active" : ""}" id="mgOnboardTabNlm" role="tab" aria-selected="${activeTabMode === "notebooklm"}">📓 NotebookLM (מומלץ)</button>
        <button type="button" class="mg-onboarding-tab${activeTabMode === "ollama" ? " active" : ""}" id="mgOnboardTabOllama" role="tab" aria-selected="${activeTabMode === "ollama"}">💻 מודל מקומי (Ollama)</button>
      </div>
    `;

    let bodyHtml = "";
    if (activeTabMode === "notebooklm") {
      const browserNotice =
        !isChromium && !extInstalled && !isBridgeAdmin
          ? `<div class="mg-browser-notice">
               החיבור ל-<bdi dir="ltr">NotebookLM</bdi> זמין כרגע בדפדפני <bdi dir="ltr">Chrome / Edge / Brave / Arc</bdi> בדסקטופ.
               בדפדפן זה אפשר עדיין לעבוד מול <bdi dir="ltr">Ollama</bdi> מקומי בלשונית השנייה.
             </div>`
          : "";
      const step1Done = extInstalled || isBridgeAdmin;
      const step1Badge = step1Done ? "✓" : "1";
      const step1Status = step1Done
        ? `<span class="mg-step-status">${nlmState.transport === "bridge" ? "✓ גשר מנהל" : "✓ מותקן"}</span>`
        : "";
      const step1Actions = step1Done
        ? ""
        : `<div class="mg-step-actions">
             <a class="mg-btn-primary mg-btn-compact mg-btn-link" href="${DR_HATUL_EXTENSION_URL}" download="dr-hatul-extension-v${DR_HATUL_EXPECTED_EXT_VERSION}.zip">⬇️ הורד תוסף (חינם)</a>
             <a class="mg-btn-secondary mg-btn-compact mg-btn-link" href="${DR_HATUL_INSTALL_GUIDE_URL}" target="_blank" rel="noopener noreferrer">📖 מדריך מפורט</a>
             <button type="button" class="mg-btn-secondary mg-btn-compact" id="mgRetryNlmBtn">🔄 בדוק שוב</button>
           </div>
           <ol class="mg-mini-install-steps">
             <li><strong>חילוץ:</strong> קליק ימני על קובץ ה־ZIP ← <strong>חלץ הכל</strong> (לא למחוק את התיקייה!).</li>
             <li>
               <strong>פתיחת עמוד התוספים:</strong> הדביקו בשורת הכתובת למעלה:
               <span class="mg-inline-copy">
                 <code dir="ltr">${escapeHtml(extUrl)}</code>
                 <button type="button" class="mg-copy-chip" id="mgCopyExtUrlBtn">📋 העתק</button>
               </span>
             </li>
             <li><strong>מצב מפתח:</strong> הפעילו את המתג <strong>מצב מפתח</strong> (<bdi dir="ltr">Developer mode</bdi>) בפינה העליונה.</li>
             <li><strong>טעינה:</strong> לחצו <strong>טעינת פריט לא ארוז</strong> (<bdi dir="ltr">Load unpacked</bdi>) ← בחרו את התיקייה שחולצה ← רעננו את הדף.</li>
           </ol>`;

      const step2Done = nlmConnected;
      const step2Actions =
        nlmState.transport === "bridge"
          ? `<div class="mg-step-actions">
               <button type="button" class="mg-btn-primary mg-btn-compact" id="mgLoginNlmBtn">🔑 פתח חלון התחברות</button>
               <button type="button" class="mg-btn-secondary mg-btn-compact" id="mgRetryNlmBtn2">🔄 בדוק חיבור</button>
             </div>`
          : `<div class="mg-step-actions">
               <a class="mg-btn-${step1Done && !step2Done ? "primary" : "secondary"} mg-btn-compact mg-btn-link" href="${NOTEBOOKLM_HOME_URL}" target="_blank" rel="noopener noreferrer">פתח NotebookLM להתחברות ↗</a>
               <button type="button" class="mg-btn-secondary mg-btn-compact" id="mgRetryNlmBtn2">🔄 בדוק חיבור</button>
             </div>`;

      bodyHtml = `
        ${browserNotice}
        ${updateBannerHtml}
        <ol class="mg-onboarding-steps">
          <li class="mg-onboarding-step${step1Done ? " is-done" : ""}">
            <span class="mg-step-badge">${step1Badge}</span>
            <div class="mg-step-body">
              <div class="mg-step-title"><span>התקנת תוסף ד״ר חתול (חינם, כ־30 שניות)</span>${step1Status}</div>
              <p class="mg-step-desc">ללא הרשמה וללא עלות — התקנה חד־פעמית ישירות בדפדפן.</p>
              ${step1Actions}
            </div>
          </li>
          <li class="mg-onboarding-step${step2Done ? " is-done" : ""}">
            <span class="mg-step-badge">${step2Done ? "✓" : "2"}</span>
            <div class="mg-step-body">
              <div class="mg-step-title"><span>התחברות ל־<bdi dir="ltr">NotebookLM</bdi></span>${step2Done ? `<span class="mg-step-status">✓ מחובר (${nlmState.notebooks.length})</span>` : ""}</div>
              <p class="mg-step-desc">משתמש בהתחברות ה־<bdi dir="ltr">Google</bdi> הקיימת שלך בדפדפן זה.</p>
              ${step2Actions}
            </div>
          </li>
          <li class="mg-onboarding-step${hasMap ? " is-done" : ""}">
            <span class="mg-step-badge">${hasMap ? "✓" : "3"}</span>
            <div class="mg-step-body">
              <div class="mg-step-title"><span>מיפוי מחברות לפי נושא</span>${hasMap ? `<span class="mg-step-status">✓ נשמר</span>` : ""}</div>
              <p class="mg-step-desc">בחירת מחברת לכל מקצוע. נשמר מקומית בדפדפן שלך בלבד.</p>
              <div class="mg-step-actions">
                <button type="button" class="mg-btn-secondary mg-btn-compact" id="mgOpenNlmSettingsBtn">⚙️ פתח מיפוי מחברות</button>
              </div>
            </div>
          </li>
        </ol>
        ${nlmState.error ? `<p class="mg-offline-error">${escapeHtml(nlmState.error)}</p>` : ""}
        <p class="mg-onboarding-privacy">
          החיבור משתמש בחשבון <bdi dir="ltr">NotebookLM</bdi> האישי שלך בדפדפן זה בלבד — האתר אינו מקבל גישה לחשבון או להיסטוריה שלך. מדובר בחיבור לא-רשמי שעלול לדרוש עדכון אם <bdi dir="ltr">Google</bdi> משנה את <bdi dir="ltr">NotebookLM</bdi>.
        </p>
      `;
    } else {
      const hasBridge = Boolean(
        connectionState.bridgeAvailable ||
          (permissions.allowLocalBridgeAutoProbe && isLocalHostOrigin())
      );
      const startLabel = isStartingOllama ? "⏳ מדליק ומחבר..." : "⚡ הדלק וחבר";
      const showManualCmd = !extInstalled && !hasBridge;
      bodyHtml = `
        <ol class="mg-onboarding-steps">
          <li class="mg-onboarding-step${extInstalled || ollamaConnected ? " is-done" : ""}">
            <span class="mg-step-badge">${extInstalled || ollamaConnected ? "✓" : "1"}</span>
            <div class="mg-step-body">
              <div class="mg-step-title">
                <span>${extInstalled ? "זיהוי אוטומטי דרך התוסף" : "הרצת Ollama במחשב"}</span>
                ${extInstalled ? `<span class="mg-step-status">✓ תוסף מותקן</span>` : ""}
              </div>
              <p class="mg-step-desc">
                ${
                  extInstalled
                    ? 'התוסף מתחבר ישירות ל־<bdi dir="ltr">127.0.0.1:11434</bdi> ללא צורך בהגדרת <bdi dir="ltr">OLLAMA_ORIGINS</bdi>.'
                    : "ודא ש־Ollama פעיל ברקע עם המודל שלך (למשל <bdi dir=\"ltr\">medgemma2-mikbatz2</bdi>)."
                }
              </p>
              ${
                showManualCmd
                  ? `<div class="mg-offline-helper">
                       <code dir="ltr">${escapeHtml(OLLAMA_CORS_COMMAND)}</code>
                       <button type="button" class="mg-btn-secondary mg-btn-compact" id="mgCopyOllamaCmdBtn">📋 העתק פקודה</button>
                     </div>`
                  : ""
              }
            </div>
          </li>
          <li class="mg-onboarding-step${ollamaConnected ? " is-done" : ""}">
            <span class="mg-step-badge">${ollamaConnected ? "✓" : "2"}</span>
            <div class="mg-step-body">
              <div class="mg-step-title"><span>בדיקת חיבור</span>${ollamaConnected ? `<span class="mg-step-status">✓ מחובר</span>` : ""}</div>
              <div class="mg-step-actions">
                ${
                  hasBridge
                    ? `<button type="button" class="mg-btn-primary mg-btn-compact" id="mgStartOllamaBtn" ${isStartingOllama ? "disabled" : ""}>${startLabel}</button>`
                    : ""
                }
                <button type="button" class="mg-btn-${hasBridge ? "secondary" : "primary"} mg-btn-compact" id="mgRetryConnBtn" ${isStartingOllama ? "disabled" : ""}>🔄 בדוק חיבור</button>
              </div>
            </div>
          </li>
        </ol>
        ${connectionState.error ? `<p class="mg-offline-error">${escapeHtml(connectionState.error)}</p>` : ""}
      `;
    }

    list.innerHTML = `
      <div class="mg-onboarding-card">
        <div class="mg-onboarding-head">
          <div class="mg-onboarding-title">חיבור ד״ר חתול 🐾</div>
          <p class="mg-onboarding-sub">בחר איך לחבר את העוזר — הכל רץ ישירות מהדפדפן או מהמחשב שלך.</p>
        </div>
        ${switcherHtml}
        ${bodyHtml}
      </div>
    `;

    el("mgOnboardTabNlm")?.addEventListener("click", () => {
      if (settings.provider !== "notebooklm") {
        settings.provider = "notebooklm";
        saveSettings();
        renderPermissionsUI();
        renderStatusUI();
        renderContextBar();
        if (!nlmState.loaded) loadNlmStatus();
        else renderMessages();
      }
    });
    el("mgOnboardTabOllama")?.addEventListener("click", () => {
      if (settings.provider !== "ollama") {
        settings.provider = "ollama";
        saveSettings();
        renderPermissionsUI();
        renderStatusUI();
        renderContextBar();
        renderMessages();
      }
    });

    const loginNlmBtn = el("mgLoginNlmBtn");
    if (loginNlmBtn) loginNlmBtn.onclick = () => startNotebookLmLogin(loginNlmBtn);
    const retryNlm = el("mgRetryNlmBtn");
    if (retryNlm) retryNlm.onclick = () => loadNlmStatus(true, { allowBridgeFallback: permissions.allowLocalBridgeAutoProbe });
    const retryNlm2 = el("mgRetryNlmBtn2");
    if (retryNlm2) retryNlm2.onclick = () => loadNlmStatus(true, { allowBridgeFallback: permissions.allowLocalBridgeAutoProbe });
    const openNlmSettings = el("mgOpenNlmSettingsBtn");
    if (openNlmSettings) {
      openNlmSettings.onclick = () => {
        el("medgemmaSettingsPanel")?.classList.remove("hidden");
        renderNlmSettingsUI();
      };
    }
    const startBtn = el("mgStartOllamaBtn");
    if (startBtn) startBtn.onclick = () => startOllama();
    const retryBtn = el("mgRetryConnBtn");
    if (retryBtn) retryBtn.onclick = () => checkConnection({ userInitiated: true });
    const copyExtUrlBtn = el("mgCopyExtUrlBtn");
    if (copyExtUrlBtn) {
      copyExtUrlBtn.onclick = () => copyTextWithFeedback(getExtensionsPageUrl(), copyExtUrlBtn, "📋 העתק");
    }
    const copyCmdBtn = el("mgCopyOllamaCmdBtn");
    if (copyCmdBtn) {
      copyCmdBtn.onclick = () => copyTextWithFeedback(OLLAMA_CORS_COMMAND, copyCmdBtn, "📋 העתק פקודה");
    }
  }

  function renderMessages() {
    const list = el("medgemmaMessages");
    if (!list) return;

    if (settings.provider === "notebooklm" && !nlmState.loaded && !nlmState.loading) {
      loadNlmStatus();
    }
    if (settings.provider === "notebooklm" && nlmState.loaded && !nlmState.authenticated) {
      renderOnboardingCard(list, "notebooklm");
      return;
    }

    const hasGeminiKey = Boolean(settings.geminiApiKey && settings.geminiApiKey.trim());
    if (permissions.allowCloudProviders && settings.provider === "gemini" && !hasGeminiKey) {
      list.innerHTML = `
        <div class="mg-offline-card">
          <div class="mg-offline-title">נדרש מפתח Gemini API חינמי ✨</div>
          <p class="mg-offline-desc">
            כדי להפעיל את מצב Gemini Free, הזן מפתח מ-<a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">Google AI Studio</a> בהגדרות (נשמר בדפדפן בלבד).
          </p>
          <div class="mg-offline-actions">
            <button type="button" class="mg-btn-primary" id="mgOpenSettingsFromCardBtn">⚙️ פתח הגדרות והזן מפתח</button>
          </div>
        </div>
      `;
      const openSettingsBtn = el("mgOpenSettingsFromCardBtn");
      if (openSettingsBtn) {
        openSettingsBtn.onclick = () => {
          el("medgemmaSettingsPanel")?.classList.remove("hidden");
          el("medgemmaGeminiKeyInput")?.focus();
        };
      }
      return;
    }

    if (
      settings.provider === "ollama" &&
      (connectionState.status === "unknown" ||
        shouldShowOfflineCard({
          status: connectionState.status,
          isStartingOllama,
          provider: settings.provider,
          hasGeminiKey,
        }))
    ) {
      renderOnboardingCard(list, "ollama");
      return;
    }

    if (
      shouldShowOfflineCard({
        status: connectionState.status,
        isStartingOllama,
        provider: settings.provider,
        hasGeminiKey,
      })
    ) {
      renderOnboardingCard(list, "ollama");
      return;
    }

    const threadKey = getActiveThreadKey();
    const msgs = getThreadMessages(threadKey);
    list.innerHTML = buildExtUpdateBannerHtml();

    if (msgs.length === 0) {
      const empty = document.createElement("div");
      empty.className = "mg-empty-state";
      const qTitle =
        activeTab === "question" && currentCtx.question
          ? `שאלה ${currentCtx.question.num || currentCtx.question.id}${currentCtx.question.subject ? ` · ${currentCtx.question.subject}` : ""}`
          : "שיחה כללית — מקבץ 2";
      empty.innerHTML = `
        <div class="mg-empty-title">${escapeHtml(qTitle)}</div>
        <div class="mg-empty-hint">בחר פעולה למטה או כתוב שאלה.</div>
      `;
      list.appendChild(empty);
      return;
    }

    msgs.forEach((m) => {
      const bubble = document.createElement("div");
      bubble.className = `mg-msg is-${m.role}`;
      if (m.role === "assistant") {
        const thoughtWrap = document.createElement("div");
        thoughtWrap.className = "mg-thought-wrap";
        thoughtWrap.innerHTML = buildThoughtHtml(m);
        bubble.appendChild(thoughtWrap);

        if (m.statusText && m.streaming && !m.content) {
          const stEl = document.createElement("div");
          stEl.className = "mg-stream-status";
          stEl.textContent = m.statusText;
          bubble.appendChild(stEl);
        }

        const cleanContent = stripAssistantPreamble(m.content);
        const parsedFc = parseFlashcardBlock(cleanContent);
        const displayMarkdown = parsedFc.card ? parsedFc.cleanText : cleanContent;

        if (displayMarkdown || !parsedFc.card) {
          const contentEl = document.createElement("div");
          contentEl.className = "mg-msg-body";
          if (m.outputLang === "en") contentEl.setAttribute("dir", "ltr");
          contentEl.innerHTML = displayMarkdown
            ? renderSafeMarkdown(displayMarkdown)
            : `<span class="mg-thinking"><span></span><span></span><span></span></span>`;
          bubble.appendChild(contentEl);
        }

        if (parsedFc.card) {
          const fcCard = parsedFc.card;
          const enrichedCard = {
            ...fcCard,
            subject: fcCard.subject || (activeTab === "question" && currentCtx.question?.subject) || "",
            topic: fcCard.topic || (activeTab === "question" && currentCtx.topic) || fcCard.focus || "",
            sourceQuestionId:
              fcCard.sourceQuestionId || (activeTab === "question" && currentCtx.question?.id) || "",
            createdBy: "dr-cat",
          };
          const preview = document.createElement("div");
          preview.className = `mg-fc-preview${parsedFc.isIncomplete ? " is-streaming" : ""}`;
          const metaLabel = [enrichedCard.subject, enrichedCard.topic].filter(Boolean).join(" · ");
          preview.innerHTML =
            `<div class="mg-fc-head">` +
              `<span class="mg-fc-badge">🃏 כרטיסייה מוצעת</span>` +
              (metaLabel ? `<span class="mg-fc-meta">${escapeHtml(metaLabel)}</span>` : "") +
            `</div>` +
            `<div class="mg-fc-section"><div class="mg-fc-label">חזית</div><div class="mg-fc-text">${wrapEnglishBdi(escapeHtml(enrichedCard.front || "...")).replace(/\n/g, "<br>")}</div></div>` +
            `<div class="mg-fc-section"><div class="mg-fc-label">גב</div><div class="mg-fc-text">${wrapEnglishBdi(escapeHtml(enrichedCard.back || (parsedFc.isIncomplete ? "כותב תשובה..." : ""))).replace(/\n/g, "<br>")}</div></div>` +
            (enrichedCard.pearl
              ? `<div class="mg-fc-pearl"><strong>💡 פנינה:</strong> ${wrapEnglishBdi(escapeHtml(enrichedCard.pearl))}</div>`
              : "");

          if (!m.streaming && !parsedFc.isIncomplete && enrichedCard.front && enrichedCard.back) {
            const fcActions = document.createElement("div");
            fcActions.className = "mg-fc-actions";

            const saveFcBtn = document.createElement("button");
            saveFcBtn.type = "button";
            saveFcBtn.className = `mg-fc-btn is-primary${m.savedCardId ? " is-saved" : ""}`;
            saveFcBtn.textContent = m.savedCardId ? "✓ נשמר ב״הכרטיסיות שלי״" : "💾 שמור לכרטיסיות שלי";
            saveFcBtn.disabled = Boolean(m.savedCardId);

            const openDeckBtn = document.createElement("button");
            openDeckBtn.type = "button";
            openDeckBtn.className = `mg-fc-btn${m.savedCardId ? "" : " hidden"}`;
            openDeckBtn.textContent = "פתח בכרטיסיות ←";
            openDeckBtn.onclick = () => {
              if (typeof window !== "undefined" && typeof window.MikbatzOpenFlashcardsDeck === "function") {
                window.MikbatzOpenFlashcardsDeck("personal");
              }
            };

            saveFcBtn.onclick = () => {
              if (typeof window !== "undefined" && typeof window.MikbatzSaveCustomFlashcard === "function") {
                const saved = window.MikbatzSaveCustomFlashcard(enrichedCard);
                if (saved?.id) {
                  m.savedCardId = saved.id;
                  saveHistory();
                  saveFcBtn.disabled = true;
                  saveFcBtn.classList.add("is-saved");
                  saveFcBtn.textContent = "✓ נשמר ב״הכרטיסיות שלי״";
                  openDeckBtn.classList.remove("hidden");
                  setTransientMood("happy", 1800);
                }
              }
            };

            const editFcBtn = document.createElement("button");
            editFcBtn.type = "button";
            editFcBtn.className = "mg-fc-btn";
            editFcBtn.textContent = "✏️ ערוך ושמור";
            editFcBtn.onclick = () => {
              if (typeof window !== "undefined" && typeof window.MikbatzOpenCustomFlashcardDialog === "function") {
                window.MikbatzOpenCustomFlashcardDialog(enrichedCard, (saved) => {
                  if (saved?.id) {
                    m.savedCardId = saved.id;
                    saveHistory();
                    saveFcBtn.disabled = true;
                    saveFcBtn.classList.add("is-saved");
                    saveFcBtn.textContent = "✓ נשמר ב״הכרטיסיות שלי״";
                    openDeckBtn.classList.remove("hidden");
                    setTransientMood("happy", 1800);
                  }
                });
              }
            };

            const refineFcBtn = document.createElement("button");
            refineFcBtn.type = "button";
            refineFcBtn.className = "mg-fc-btn";
            refineFcBtn.textContent = "🎯 שנה מיקוד";
            refineFcBtn.onclick = () => {
              const input = el("medgemmaInput");
              if (input) {
                input.value = "שנה את הכרטיסייה כך שתתמקד ב";
                input.focus();
                try {
                  const len = input.value.length;
                  input.setSelectionRange(len, len);
                } catch {}
              }
            };

            fcActions.append(saveFcBtn, editFcBtn, refineFcBtn, openDeckBtn);
            preview.appendChild(fcActions);
          }

          bubble.appendChild(preview);
        }

        if (Array.isArray(m.citations) && m.citations.length > 0 && !m.streaming) {
          const citDetails = document.createElement("details");
          citDetails.className = "mg-citations";
          const citSummary = document.createElement("summary");
          citSummary.textContent = `📚 מקורות מ-NotebookLM (${m.citations.length})`;
          citDetails.appendChild(citSummary);
          const citList = document.createElement("ol");
          citList.className = "mg-citations-list";
          m.citations.slice(0, 8).forEach((cit) => {
            const li = document.createElement("li");
            const excerpt = String(cit.citedText || "").trim();
            li.textContent = excerpt
              ? excerpt.length > 220
                ? `${excerpt.slice(0, 220)}…`
                : excerpt
              : `מקור ${cit.citationNumber || ""}`;
            citList.appendChild(li);
          });
          citDetails.appendChild(citList);
          bubble.appendChild(citDetails);
        }

        if (m.meta && !m.streaming) {
          const metaStr = buildMetaLine(m.meta);
          if (metaStr) {
            const metaEl = document.createElement("div");
            metaEl.className = "mg-msg-meta";
            metaEl.textContent = metaStr;
            bubble.appendChild(metaEl);
          }
        }

        if (m.isNlmAuthError && !m.streaming) {
          const authActions = document.createElement("div");
          authActions.className = "mg-msg-actions";
          if (nlmState.transport === "bridge") {
            const reAuthBtn = document.createElement("button");
            reAuthBtn.type = "button";
            reAuthBtn.className = "mg-save-note-btn";
            reAuthBtn.textContent = "🔑 פתח חלון התחברות ל-NotebookLM";
            reAuthBtn.onclick = () => startNotebookLmLogin(reAuthBtn);
            authActions.appendChild(reAuthBtn);
          } else {
            const openNlmLink = document.createElement("a");
            openNlmLink.className = "mg-save-note-btn mg-btn-link";
            openNlmLink.href = NOTEBOOKLM_HOME_URL;
            openNlmLink.target = "_blank";
            openNlmLink.rel = "noopener noreferrer";
            openNlmLink.textContent = "🔑 פתח NotebookLM להתחברות ↗";
            authActions.appendChild(openNlmLink);
          }
          bubble.appendChild(authActions);
        }

        if (m.isNlmLimitError && m.nlmRetryText && !m.streaming) {
          const limitActions = document.createElement("div");
          limitActions.className = "mg-msg-actions";

          const retryNlmBtn = document.createElement("button");
          retryNlmBtn.type = "button";
          retryNlmBtn.className = "mg-save-note-btn";
          retryNlmBtn.textContent = "🔄 נסה שוב ב-NotebookLM";
          retryNlmBtn.onclick = () =>
            sendMessage(m.nlmRetryText, {
              providerOverride: "notebooklm",
              reuseLastUserMsg: true,
            });
          limitActions.appendChild(retryNlmBtn);

          const resetNlmBtn = document.createElement("button");
          resetNlmBtn.type = "button";
          resetNlmBtn.className = "mg-save-note-btn";
          resetNlmBtn.textContent = "🧹 פתח שיחה חדשה במחברת ונסה שוב";
          resetNlmBtn.onclick = async () => {
            resetNlmBtn.disabled = true;
            resetNlmBtn.textContent = "⏳ מאפס שיחה...";
            const tKey = getActiveThreadKey();
            try {
              await resetNotebookLmConversation({
                notebookId: m.nlmNotebookId || "",
                subjectId: m.nlmSubjectId || "",
                conversationId: nlmState.conversationIdsByThread[tKey] || "",
              });
              delete nlmState.conversationIdsByThread[tKey];
              sendMessage(m.nlmRetryText, {
                providerOverride: "notebooklm",
                reuseLastUserMsg: true,
              });
            } catch {
              resetNlmBtn.disabled = false;
              resetNlmBtn.textContent = "🧹 פתח שיחה חדשה במחברת ונסה שוב";
            }
          };
          limitActions.appendChild(resetNlmBtn);

          if (permissions.allowCloudProviders && settings.geminiApiKey && settings.geminiApiKey.trim()) {
            const gemFallbackBtn = document.createElement("button");
            gemFallbackBtn.type = "button";
            gemFallbackBtn.className = "mg-save-note-btn";
            gemFallbackBtn.textContent = "✨ שאל את Gemini במקום";
            gemFallbackBtn.onclick = () =>
              sendMessage(m.nlmRetryText, {
                providerOverride: "gemini",
                reuseLastUserMsg: true,
              });
            limitActions.appendChild(gemFallbackBtn);
          }

          const ollamaFallbackBtn = document.createElement("button");
          ollamaFallbackBtn.type = "button";
          ollamaFallbackBtn.className = "mg-save-note-btn";
          ollamaFallbackBtn.textContent = "🐱 שאל את MedGemma מקומי";
          ollamaFallbackBtn.onclick = () =>
            sendMessage(m.nlmRetryText, {
              providerOverride: "ollama",
              reuseLastUserMsg: true,
            });
          limitActions.appendChild(ollamaFallbackBtn);

          bubble.appendChild(limitActions);
        }

        if (m.content && !m.isNlmLimitError && !m.isNlmAuthError && !m.streaming) {
          const actions = document.createElement("div");
          actions.className = "mg-msg-actions";

          if (permissions.allowCloudProviders) {
            const ttsBtn = document.createElement("button");
            ttsBtn.type = "button";
            ttsBtn.className = "mg-save-note-btn mg-tts-btn";
            ttsBtn.dataset.msgId = String(m.id || "");
            const isThisActive =
              Boolean(m.id) &&
              m.id === ttsState.activeMsgId &&
              (ttsState.status === "playing" || ttsState.status === "loading");
            if (isThisActive && ttsState.status === "loading") {
              ttsBtn.classList.add("is-loading");
              ttsBtn.textContent = "⏳ מכין...";
              ttsBtn.title = "לחץ לביטול";
            } else if (isThisActive && ttsState.status === "playing") {
              ttsBtn.classList.add("is-speaking");
              ttsBtn.textContent = "⏹ עצור";
              ttsBtn.title = "לחץ לעצירת ההקראה";
            } else {
              ttsBtn.textContent = "🔊 השמע";
              ttsBtn.title = "הקרא תשובה זו (Gemini 3.8 Free / BlueTTS מקומי)";
            }
            ttsBtn.onclick = () => {
              void speakText(m.content, { msgId: String(m.id || "msg"), auto: false });
            };
            actions.appendChild(ttsBtn);
          }

          const copyBtn = document.createElement("button");
          copyBtn.type = "button";
          copyBtn.className = "mg-save-note-btn mg-copy-btn";
          copyBtn.textContent = "📋 העתק תשובה";
          copyBtn.title = "העתק תשובה נקייה ללא מספרי ציטוט";
          copyBtn.onclick = async () => {
            const cleanedText = stripNotebookCitations(m.content);
            if (!cleanedText) return;
            try {
              await navigator.clipboard?.writeText(cleanedText);
              copyBtn.textContent = "✓ הועתק";
              setTimeout(() => {
                copyBtn.textContent = "📋 העתק תשובה";
              }, 1800);
            } catch {}
          };
          actions.appendChild(copyBtn);

          if (permissions.canPublishCommunityNote && currentCtx.question?.id) {
            const saveBtn = document.createElement("button");
            saveBtn.type = "button";
            saveBtn.className = "mg-save-note-btn";
            const qNumLabel = currentCtx.question.num ? `שאלה ${currentCtx.question.num}` : "השאלה הנוכחית";
            const defaultLabel =
              activeTab === "general" && currentCtx.question.num
                ? `🐱 פרסם כהערת קהילה (${qNumLabel})`
                : "🐱 פרסם כהערת קהילה";
            saveBtn.textContent = defaultLabel;
            saveBtn.title =
              activeTab === "general"
                ? `פרסם כהערת קהילה של ד"ר חתול ל${currentCtx.question.exam ? `${currentCtx.question.exam} · ` : ""}${qNumLabel}`
                : 'פרסם כהערת קהילה של ד"ר חתול לשאלה זו';
            saveBtn.onclick = async () => {
              if (typeof callbacks.onSaveToNote !== "function") return;
              const cleanedText = stripNotebookCitations(m.content);
              if (!cleanedText) return;
              saveBtn.disabled = true;
              saveBtn.textContent = "⏳ מפרסם...";
              try {
                const saved = await callbacks.onSaveToNote(cleanedText, currentCtx.question.id);
                if (saved !== false) {
                  saveBtn.textContent = "✓ פורסם לקהילה";
                  setTransientMood("happy", 2000);
                  return;
                }
              } catch {
                // Handled by callback toast
              }
              saveBtn.disabled = false;
              saveBtn.textContent = defaultLabel;
            };
            actions.appendChild(saveBtn);
          }

          bubble.appendChild(actions);
        }
      } else {
        bubble.textContent = m.content;
      }
      list.appendChild(bubble);
    });

    list.scrollTop = list.scrollHeight;
  }

  function updateComposerUI() {
    const sendBtn = el("medgemmaSendBtn");
    const stopBtn = el("medgemmaStopBtn");
    const input = el("medgemmaInput");
    if (sendBtn) sendBtn.classList.toggle("hidden", isStreaming);
    if (stopBtn) stopBtn.classList.toggle("hidden", !isStreaming);
    if (input) input.disabled = isStreaming;
  }

  async function sendMessage(rawText, options = {}) {
    if (!options.backgroundThinking) return runSendMessage(rawText, options);
    beginBackgroundThinking("חושב על כרטיסייה... 💭");
    try {
      return await runSendMessage(rawText, options);
    } finally {
      endBackgroundThinking();
    }
  }

  async function runSendMessage(rawText, options = {}) {
    const text = String(rawText ?? el("medgemmaInput")?.value ?? "").trim();
    if (!text) return { ok: false, reason: "empty" };
    if (isStreaming) return { ok: false, reason: "busy" };
    if (!available) return { ok: false, reason: "unavailable" };
    touchActivity({ render: false });
    // Snapshot: the student may move to another question/card while this request awaits.
    const ctx = currentCtx;
    const tab = activeTab;

    // A background request must not wipe a draft the student left in the composer.
    if (el("medgemmaInput") && !options.reuseLastUserMsg && !options.backgroundThinking) {
      el("medgemmaInput").value = "";
    }

    const threadKey = getActiveThreadKey();
    if (options.reuseLastUserMsg && historyMap[threadKey]?.messages?.length) {
      const msgs = historyMap[threadKey].messages;
      while (msgs.length > 0 && msgs[msgs.length - 1]?.role === "assistant" && msgs[msgs.length - 1]?.isNlmLimitError) {
        msgs.pop();
      }
    }
    const existingMsgs = getThreadMessages(threadKey);
    const hasTrailingSameUser =
      Boolean(options.reuseLastUserMsg) &&
      existingMsgs.length > 0 &&
      existingMsgs[existingMsgs.length - 1]?.role === "user" &&
      existingMsgs[existingMsgs.length - 1]?.content === text;
    const priorMsgs = (hasTrailingSameUser ? existingMsgs.slice(0, -1) : existingMsgs).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    const requestedProvider = options.providerOverride || settings.provider || DEFAULT_PROVIDER;
    const provider = sanitizeProvider(requestedProvider, permissions);
    if (provider === "notebooklm" && (!nlmState.loaded || nlmState.loading)) {
      await loadNlmStatus(false, { allowBridgeFallback: permissions.allowLocalBridgeAutoProbe });
    }
    if (provider === "notebooklm" && nlmState.loaded && !nlmState.authenticated) {
      renderOnboardingCard(el("medgemmaMessages"), "notebooklm");
      return { ok: false, reason: "not-authenticated", error: nlmState.error || "נדרשת התחברות ל-NotebookLM" };
    }

    const hasGeminiKey = Boolean(settings.geminiApiKey && settings.geminiApiKey.trim());

    if (provider === "gemini" && !hasGeminiKey) {
      el("medgemmaSettingsPanel")?.classList.remove("hidden");
      el("medgemmaGeminiKeyInput")?.focus();
      renderMessages();
      return { ok: false, reason: "no-gemini-key", error: "נדרש מפתח Gemini API" };
    }

    if (provider === "ollama" && connectionState.status !== "connected") {
      const ok = await checkConnection({ userInitiated: true });
      if (!ok) return { ok: false, reason: "ollama-offline", error: connectionState.error || "Ollama לא מחובר" };
    } else if (provider === "hybrid" && connectionState.status === "unknown") {
      const ok = await checkConnection({ userInitiated: true });
      if (!ok && !hasGeminiKey) return { ok: false, reason: "hybrid-offline", error: connectionState.error || "אין ספק AI זמין" };
    } else if (provider === "hybrid" && !hasGeminiKey && connectionState.status !== "connected") {
      const ok = await checkConnection({ userInitiated: true });
      if (!ok) return { ok: false, reason: "hybrid-offline", error: connectionState.error || "אין ספק AI זמין" };
    }

    if (!hasTrailingSameUser) {
      pushThreadMessage(threadKey, "user", text);
    }

    // Prepare context prompt + optional clinical image (skip re-sending image on text-only follow-ups)
    const includeQ = tab === "question" && (options.forceIncludeQuestion || toggles.includeQuestion);
    const isHint = options.disableHintMode ? false : (tab === "question" && toggles.hintMode);
    const contextText = buildQuestionContextPrompt({
      ...ctx,
      isRevealed: options.disableHintMode ? true : ctx.isRevealed,
      includeQuestion: includeQ,
      includeCommunity: tab === "question" && toggles.includeCommunity,
      hintMode: isHint,
    });

    const attachImage =
      includeQ &&
      shouldAttachImageForMessage({
        hasImageUrls: Array.isArray(ctx.imageUrls) && ctx.imageUrls.length > 0,
        includeImageToggle: toggles.includeImage,
        priorMsgs,
        userText: text,
      });

    let imagesPayload = [];
    if (attachImage) {
      const b64 = await imageSrcToBase64(ctx.imageUrls[0]);
      if (b64) imagesPayload = [b64];
    }

    const skills = getSkillsApi();
    const modeCfg = skills
      ? skills.getModeConfig(settings.mode)
      : { id: "fast", label: "קל", icon: "⚡", think: false, twoStage: false, outputLang: "he" };
    const isGeneral = tab === "general" || !includeQ;
    const cardSubject = tab === "question" && !ctx.question ? ctx.subject : "";
    const ignoreManualNotebook = Boolean(options.ignoreManualNotebook || cardSubject);
    const subjectSkill = resolveSubjectSkill({
      question: includeQ ? ctx.question : null,
      subject: options.subject || cardSubject,
      topic: options.topic || (includeQ || cardSubject ? ctx.topic : ""),
      text: options.subjectText || text,
    });
    const taskSkill = skills
      ? options.forceFlashcard
        ? skills.TASK_SKILLS.flashcard
        : skills.detectTaskSkill({
            isGeneral,
            hintMode: isHint,
            isRevealed: Boolean(options.disableHintMode || ctx.isRevealed),
            hasImage: imagesPayload.length > 0,
            userText: text,
            isFollowUp: priorMsgs.length > 0,
          })
      : { id: options.forceFlashcard ? "flashcard" : "explain", label: "הסבר", numPredict: 900, prompt: "" };

    const recentPriorMsgs = priorMsgs.slice(-4);
    const pass1OutputLang = modeCfg.twoStage ? "en" : modeCfg.outputLang;
    const unifiedSystemPrompt = skills
      ? skills.buildUnifiedSystemPrompt({
          subjectSkill,
          taskSkill,
          outputLang: pass1OutputLang,
          thinkEnabled: modeCfg.think,
          questionContext: contextText,
          isGeneral,
        })
      : `הקשר נוכחי:\n${contextText}`;

    const apiMessages = [
      { role: "system", content: unifiedSystemPrompt },
      ...recentPriorMsgs,
      imagesPayload.length > 0 ? { role: "user", content: text, images: imagesPayload } : { role: "user", content: text },
    ];

    const isNlmProvider = provider === "notebooklm";
    const useGemini =
      !isNlmProvider &&
      permissions.allowCloudProviders &&
      hasGeminiKey &&
      (provider === "gemini" || provider === "hybrid");
    const useHybridImage =
      !isNlmProvider &&
      permissions.allowCloudProviders &&
      provider === "hybrid" &&
      hasGeminiKey &&
      connectionState.status === "connected" &&
      imagesPayload.length > 0 &&
      Boolean(skills?.buildImageFindingsPrompt);

    if (isNlmProvider && !nlmState.loaded) {
      await loadNlmStatus();
    }

    stopTts();

    // Add placeholder assistant message in DOM/memory
    const activeModelName = settings.model || DEFAULT_MODEL;
    const coldLoadNotice =
      !isNlmProvider && !useGemini && !isActiveModelLoaded(activeModelName)
        ? "⏳ טוען את המודל לזיכרון (כ-10 שניות בפעם הראשונה)..."
        : "";
    const phaseStatusText = isNlmProvider
      ? `📓 שואל את NotebookLM (${subjectSkill.label})...`
      : useHybridImage
      ? "🔬 שלב 1/2: מפענח תמונה מקומית (MedGemma 2)..."
      : useGemini
        ? "✨ חושב ומנסח תשובה (Gemini Free)..."
        : modeCfg.twoStage
          ? "🎯 שלב 1/2: מנתח ופותר קלינית באנגלית..."
          : modeCfg.think
            ? "🧠 חושב קלינית באנגלית..."
            : "";
    const assistantMsg = {
      id: `stream_${Date.now()}`,
      role: "assistant",
      content: "",
      thinking: "",
      englishDraft: "",
      imageFindings: "",
      outputLang: modeCfg.outputLang,
      statusText: coldLoadNotice || phaseStatusText,
      streaming: true,
      ts: Date.now(),
    };
    if (!historyMap[threadKey]) {
      historyMap[threadKey] = { updatedAt: Date.now(), messages: [] };
    }
    historyMap[threadKey].messages.push(assistantMsg);
    isStreaming = true;
    streamIsThinking = true;
    activeAbortController = new AbortController();
    updateComposerUI();
    renderMascotUI();
    renderMessages();

    const startedAt = Date.now();
    let firstVisibleAt = 0;
    let totalEvalCount = 0;
    let totalEvalNs = 0;
    let completedCleanly = false;
    let wasAborted = false;
    let lastErrorMessage = "";
    let lastErrorCode = "";
    let activeNlmNotebookId = "";

    const updateLiveBubble = () => {
      if (getActiveThreadKey() !== threadKey) return; // the drawer now shows another thread
      const list = el("medgemmaMessages");
      const lastBubble = list?.querySelector(".mg-msg.is-assistant:last-child");
      if (!lastBubble) return;
      const thoughtWrap = lastBubble.querySelector(".mg-thought-wrap");
      if (thoughtWrap) {
        const nextHtml = buildThoughtHtml(assistantMsg);
        if (nextHtml) thoughtWrap.innerHTML = nextHtml;
      }
      const stEl = lastBubble.querySelector(".mg-stream-status");
      if (stEl) {
        if (assistantMsg.content || !assistantMsg.statusText) {
          stEl.remove();
        } else {
          stEl.textContent = assistantMsg.statusText;
        }
      }
      const bodyEl = lastBubble.querySelector(".mg-msg-body");
      if (bodyEl && assistantMsg.content) {
        const cleanLive = stripAssistantPreamble(assistantMsg.content);
        if (cleanLive) bodyEl.innerHTML = renderSafeMarkdown(cleanLive);
      }
      list.scrollTop = list.scrollHeight;
    };

    let liveRafId = 0;
    const scheduleLiveBubbleUpdate = () => {
      if (typeof requestAnimationFrame !== "function") {
        updateLiveBubble();
        return;
      }
      if (liveRafId) return;
      liveRafId = requestAnimationFrame(() => {
        liveRafId = 0;
        updateLiveBubble();
      });
    };

    const runOllamaPipeline = async () => {
      if (modeCfg.twoStage && skills) {
        // Stage 1: Highest-accuracy English clinical solution
        let englishDraft = "";
        await streamChatRequest(
          {
            model: activeModelName,
            messages: apiMessages,
            stream: true,
            think: modeCfg.think,
            keep_alive: KEEP_ALIVE,
            options: { num_predict: taskSkill.numPredict || 900, num_ctx: OLLAMA_NUM_CTX },
          },
          {
            onThinking: (chunk) => {
              markModelLoaded(activeModelName);
              if (phaseStatusText && assistantMsg.statusText !== phaseStatusText) {
                assistantMsg.statusText = phaseStatusText;
              }
              if (!streamIsThinking) {
                streamIsThinking = true;
                renderMascotUI();
              }
              assistantMsg.thinking += chunk;
              updateLiveBubble();
            },
            onToken: (token) => {
              markModelLoaded(activeModelName);
              if (streamIsThinking) {
                streamIsThinking = false;
                renderMascotUI();
              }
              englishDraft += token;
              assistantMsg.englishDraft = englishDraft;
              assistantMsg.statusText = "🎯 שלב 1/2: משלים פתרון קליני באנגלית...";
              updateLiveBubble();
            },
            onMeta: (m) => {
              totalEvalCount += m.evalCount || 0;
              totalEvalNs += m.evalDurationNs || 0;
            },
          },
          activeAbortController.signal
        );

        // Stage 2: Fast medical Hebrew translation/adaptation (streaming directly to user)
        assistantMsg.statusText = "🔄 שלב 2/2: מתרגם לעברית רפואית טבעית...";
        updateLiveBubble();

        const transMessages = skills.buildTranslationMessages(englishDraft, { hintMode: isHint });
        await streamChatRequest(
          {
            model: activeModelName,
            messages: transMessages,
            stream: true,
            think: false,
            keep_alive: KEEP_ALIVE,
            options: {
              num_predict: Math.round((taskSkill.numPredict || 900) * 1.45),
              num_ctx: OLLAMA_NUM_CTX,
            },
          },
          {
            onToken: (token) => {
              if (!firstVisibleAt) firstVisibleAt = Date.now();
              if (streamIsThinking) {
                streamIsThinking = false;
                renderMascotUI();
              }
              assistantMsg.content += token;
              updateLiveBubble();
            },
            onMeta: (m) => {
              totalEvalCount += m.evalCount || 0;
              totalEvalNs += m.evalDurationNs || 0;
            },
          },
          activeAbortController.signal
        );
      } else {
        // Single-pass: Fast (קל), Deep (בינוני), or Direct English (אנגלית)
        const tokenBudget = modeCfg.think
          ? (taskSkill.numPredict || 900) + 550
          : taskSkill.numPredict || 900;
        await streamChatRequest(
          {
            model: activeModelName,
            messages: apiMessages,
            stream: true,
            think: modeCfg.think,
            keep_alive: KEEP_ALIVE,
            options: { num_predict: tokenBudget, num_ctx: OLLAMA_NUM_CTX },
          },
          {
            onThinking: (chunk) => {
              markModelLoaded(activeModelName);
              if (phaseStatusText && assistantMsg.statusText !== phaseStatusText) {
                assistantMsg.statusText = phaseStatusText;
              }
              if (!streamIsThinking) {
                streamIsThinking = true;
                renderMascotUI();
              }
              assistantMsg.thinking += chunk;
              updateLiveBubble();
            },
            onToken: (token) => {
              markModelLoaded(activeModelName);
              if (!firstVisibleAt) firstVisibleAt = Date.now();
              if (streamIsThinking) {
                streamIsThinking = false;
                renderMascotUI();
              }
              assistantMsg.content += token;
              updateLiveBubble();
            },
            onMeta: (m) => {
              totalEvalCount += m.evalCount || 0;
              totalEvalNs += m.evalDurationNs || 0;
            },
          },
          activeAbortController.signal
        );
      }
      return "🐱 Ollama";
    };

    try {
      let providerLabel = "🐱 Ollama";
      if (isNlmProvider) {
        const selectedNbId = resolveEffectiveNotebookId({
          threadKey,
          subjectSkill,
          manualNotebookByThread: nlmState.manualNotebookByThread,
          map: nlmState.map,
          ignoreManualNotebook,
        });
        activeNlmNotebookId = selectedNbId;
        // A conversation id belongs to one notebook; never continue it in another.
        const convNotebookId = nlmState.conversationNotebookByThread[threadKey];
        if (convNotebookId && convNotebookId !== selectedNbId) {
          delete nlmState.conversationIdsByThread[threadKey];
        }
        const existingConvId = nlmState.conversationIdsByThread[threadKey] || "";
        const nlmPrompt = buildNotebookLmPrompt({
          contextText,
          includeQuestion: includeQ,
          userText: text,
          isFollowUp: Boolean(existingConvId),
          isFlashcardRequest: Boolean(options.forceFlashcard || taskSkill.id === "flashcard"),
        });
        const nlmRes = await askNotebookLm(
          {
            notebookId: selectedNbId,
            subjectId: subjectSkill.id,
            prompt: nlmPrompt,
            conversationId: existingConvId,
          },
          activeAbortController.signal,
          {
            onStatus: (statusText) => {
              if (!statusText || firstVisibleAt) return;
              assistantMsg.statusText = statusText;
              scheduleLiveBubbleUpdate();
            },
            onThinking: () => {
              if (firstVisibleAt) return;
              assistantMsg.statusText = `🧠 NotebookLM מאתר מקורות ומנסח (${subjectSkill.label})...`;
              if (!streamIsThinking) {
                streamIsThinking = true;
                renderMascotUI();
              }
              scheduleLiveBubbleUpdate();
            },
            onAnswer: (fullText, citations) => {
              if (!fullText) return;
              if (!firstVisibleAt) {
                firstVisibleAt = Date.now();
                streamIsThinking = false;
                renderMascotUI();
              }
              assistantMsg.content = fullText;
              if (Array.isArray(citations)) {
                assistantMsg.citations = citations;
              }
              scheduleLiveBubbleUpdate();
            },
            onConversationId: (convId) => {
              if (!convId) return;
              if (existingConvId || nlmState.conversationIdsByThread[threadKey]) return;
              if (!historyMap[threadKey]?.messages?.includes(assistantMsg)) return;
              nlmState.conversationIdsByThread[threadKey] = convId;
              nlmState.conversationNotebookByThread[threadKey] = selectedNbId;
            },
          }
        );
        if (!String(nlmRes.answer || "").trim()) {
          const emptyErr = new Error("NotebookLM החזיר תשובה ריקה גם לאחר ניסיונות חוזרים.");
          emptyErr.errorCode = "NLM_EMPTY_RESPONSE";
          throw emptyErr;
        }
        if (nlmRes.conversationId) {
          nlmState.conversationIdsByThread[threadKey] = nlmRes.conversationId;
          nlmState.conversationNotebookByThread[threadKey] = selectedNbId;
        }
        if (!firstVisibleAt) firstVisibleAt = Date.now();
        assistantMsg.content = nlmRes.answer || "";
        assistantMsg.citations = Array.isArray(nlmRes.citations) ? nlmRes.citations : [];
        providerLabel = "📓 NotebookLM";
      } else if (useGemini) {
        let imageFindingsText = "";
        if (useHybridImage) {
          // Stage 1/2 (Hybrid): Local MedGemma 2 extracts concise visual findings
          try {
            const findingsPrompt = skills.buildImageFindingsPrompt({
              questionContext: contextText,
              hintMode: isHint,
            });
            await streamChatRequest(
              {
                model: activeModelName,
                messages: [{ role: "user", content: findingsPrompt, images: imagesPayload }],
                stream: true,
                think: false,
                keep_alive: KEEP_ALIVE,
                options: { num_predict: 220, num_ctx: OLLAMA_NUM_CTX },
              },
              {
                onToken: (token) => {
                  markModelLoaded(activeModelName);
                  imageFindingsText += token;
                  assistantMsg.imageFindings = imageFindingsText;
                  updateLiveBubble();
                },
                onMeta: (m) => {
                  totalEvalCount += m.evalCount || 0;
                  totalEvalNs += m.evalDurationNs || 0;
                },
              },
              activeAbortController.signal
            );
          } catch (stage1Err) {
            if (stage1Err?.name === "AbortError") throw stage1Err;
            // If local MedGemma fails mid-flight, continue cleanly to Gemini with the image
          }
          assistantMsg.statusText = "✨ שלב 2/2: משלב ממצאים ומנסח תשובה (Gemini Free)...";
          updateLiveBubble();
        }

        const geminiCfg = resolveGeminiModelForMode(modeCfg.id, imagesPayload.length > 0);
        let geminiSystemPrompt = skills
          ? skills.buildUnifiedSystemPrompt({
              subjectSkill,
              taskSkill,
              outputLang: modeCfg.outputLang,
              thinkEnabled: geminiCfg.includeThoughts,
              questionContext: contextText,
              isGeneral,
            })
          : unifiedSystemPrompt;
        if (imageFindingsText.trim()) {
          geminiSystemPrompt += `\n\nVisual Findings from Local MedGemma 2 (verify against attached image):\n${imageFindingsText.trim()}`;
        }

        const geminiPayload = buildGeminiRequestPayload({
          systemPrompt: geminiSystemPrompt,
          priorMsgs: recentPriorMsgs,
          userText: text,
          imagesBase64: imagesPayload,
          maxOutputTokens: geminiCfg.includeThoughts
            ? (taskSkill.numPredict || 900) + 600
            : (taskSkill.numPredict || 900) + 200,
          thinkingLevel: geminiCfg.thinkingLevel,
          includeThoughts: geminiCfg.includeThoughts,
        });

        try {
          await streamGeminiChatRequest(
            {
              model: geminiCfg.model,
              apiKey: settings.geminiApiKey,
              payload: geminiPayload,
            },
            {
              onThinking: (chunk) => {
                if (!streamIsThinking) {
                  streamIsThinking = true;
                  renderMascotUI();
                }
                assistantMsg.thinking += chunk;
                updateLiveBubble();
              },
              onToken: (token) => {
                if (!firstVisibleAt) firstVisibleAt = Date.now();
                if (streamIsThinking) {
                  streamIsThinking = false;
                  renderMascotUI();
                }
                assistantMsg.content += token;
                updateLiveBubble();
              },
              onMeta: (m) => {
                if (m.evalCount) totalEvalCount += m.evalCount;
              },
            },
            activeAbortController.signal
          );
          providerLabel = imageFindingsText.trim() ? "🔬+✨ היברידי" : `✨ ${geminiCfg.model}`;
        } catch (geminiErr) {
          if (geminiErr?.name === "AbortError") throw geminiErr;
          if (provider === "hybrid" && connectionState.status === "connected") {
            assistantMsg.content = "";
            assistantMsg.thinking = "";
            assistantMsg.statusText = "⚠️ Gemini לא זמין — עובר ל-Ollama המקומי...";
            updateLiveBubble();
            providerLabel = await runOllamaPipeline();
          } else {
            throw geminiErr;
          }
        }
      } else {
        providerLabel = await runOllamaPipeline();
      }

      const totalMs = Date.now() - startedAt;
      const tokPerSec = totalEvalNs > 0 ? Math.round((totalEvalCount / (totalEvalNs / 1e9)) * 10) / 10 : 0;
      assistantMsg.meta = {
        providerLabel,
        modeLabel: `${modeCfg.icon} ${modeCfg.label}`,
        skillLabel: `${subjectSkill.icon} ${subjectSkill.label}`,
        ttftMs: firstVisibleAt ? firstVisibleAt - startedAt : totalMs,
        totalMs,
        tokPerSec,
      };
      completedCleanly = true;
    } catch (err) {
      if (err?.name === "AbortError") {
        wasAborted = true;
        if (!assistantMsg.content) assistantMsg.content = "_התשובה נעצרה._";
      } else {
        const errMsg = err?.message || "לא ידוע";
        const errCode = err?.errorCode || "";
        lastErrorMessage = errMsg;
        lastErrorCode = errCode;
        if (isNlmAuthErrorMessage(errMsg, errCode)) {
          assistantMsg.content = `⚠️ נדרשת התחברות מחדש ל-NotebookLM: ${errMsg}`;
          assistantMsg.isNlmAuthError = true;
          nlmState.authenticated = false;
          nlmState.error = errMsg;
        } else if (isNlmProvider && isNlmRetryableErrorMessage(errMsg, errCode)) {
          assistantMsg.content =
            "⚠️ NotebookLM לא הצליח להחזיר תשובה כרגע גם לאחר ניסיונות חוזרים (עומס רגעי בשרת או מגבלת קצב). אפשר לנסות שוב, לפתוח שיחה חדשה במחברת, או להמשיך עם מודל אחר:";
          assistantMsg.isNlmLimitError = true;
          assistantMsg.nlmRetryText = text;
          assistantMsg.nlmNotebookId = activeNlmNotebookId;
          assistantMsg.nlmSubjectId = subjectSkill.id;
        } else {
          assistantMsg.content = `⚠️ שגיאה בתקשורת: ${errMsg}`;
        }
      }
    } finally {
      if (liveRafId && typeof cancelAnimationFrame === "function") {
        cancelAnimationFrame(liveRafId);
        liveRafId = 0;
      }
      if (assistantMsg.content) {
        assistantMsg.content = stripAssistantPreamble(assistantMsg.content) || assistantMsg.content;
      }
      delete assistantMsg.streaming;
      delete assistantMsg.statusText;
      isStreaming = false;
      streamIsThinking = false;
      activeAbortController = null;
      touchActivity({ render: false });
      saveHistory();
      updateComposerUI();
      renderStatusUI();
      renderMessages();
      if (completedCleanly && assistantMsg.content) {
        setTransientMood("happy", 2500);
        const skipAutoTts = Boolean(
          wasAborted ||
            options.silentTts ||
            options.forceFlashcard ||
            options.backgroundThinking ||
            assistantMsg.isNlmAuthError ||
            assistantMsg.isNlmLimitError
        );
        if (permissions.allowCloudProviders && settings.ttsAutoRead && !skipAutoTts) {
          void speakText(assistantMsg.content, { msgId: assistantMsg.id, auto: true });
        }
      } else {
        renderMascotUI();
      }
    }

    const cleanedFinal = stripAssistantPreamble(assistantMsg.content || "");
    const parsedFc = completedCleanly ? parseFlashcardBlock(cleanedFinal) : { card: null, cleanText: cleanedFinal, isIncomplete: false };
    return {
      ok: completedCleanly,
      reason: assistantMsg.isNlmAuthError
        ? "not-authenticated"
        : lastErrorCode === "NLM_NO_NOTEBOOK"
          ? "no-notebook"
          : "",
      aborted: wasAborted,
      content: completedCleanly ? cleanedFinal : "",
      parsedCard: parsedFc.card || null,
      isIncomplete: Boolean(parsedFc.isIncomplete),
      messageId: assistantMsg.id,
      threadKey,
      error: lastErrorMessage,
      errorCode: lastErrorCode,
      markSaved(savedCardId) {
        if (!savedCardId) return;
        assistantMsg.savedCardId = savedCardId;
        saveHistory();
        if (drawerOpen) renderMessages();
      },
    };
  }

  function stopStreaming() {
    if (activeAbortController) {
      activeAbortController.abort();
    }
  }

  // ---------------- Public Control API ----------------

  function syncAvailabilityUI() {
    const fab = el("medgemmaFab");
    if (fab) fab.classList.toggle("hidden", !available);
    if (available) {
      preloadMascotSprites();
    } else {
      hideMiniBubble();
      if (drawerOpen) {
        close();
      }
    }
  }

  function setAvailable(flag) {
    available = Boolean(flag);
    syncAvailabilityUI();
  }

  function setActiveTab(tab) {
    const nextTab = tab === "general" ? "general" : "question";
    activeTab = nextTab;
    const isQ = nextTab === "question";
    el("mgTabQuestion")?.classList.toggle("active", isQ);
    el("mgTabQuestion")?.setAttribute("aria-selected", isQ ? "true" : "false");
    el("mgTabGeneral")?.classList.toggle("active", !isQ);
    el("mgTabGeneral")?.setAttribute("aria-selected", !isQ ? "true" : "false");
    if (drawerOpen) {
      renderModeBar();
      renderContextBar();
      renderQuickPrompts();
      renderMessages();
    }
  }

  function open(opts = {}) {
    if (!available) return;
    drawerOpen = true;
    touchActivity({ render: false });
    hideMiniBubble();
    const drawer = el("medgemmaDrawer");
    if (drawer) {
      drawer.classList.remove("hidden");
      drawer.setAttribute("aria-hidden", "false");
    }
    if (typeof document !== "undefined") {
      document.body.classList.add("medgemma-open");
    }
    if (opts?.openSettings) {
      el("medgemmaSettingsPanel")?.classList.remove("hidden");
    }
    renderModeBar();
    renderProviderSpecificUI();
    renderContextBar();
    renderQuickPrompts();
    renderMessages();
    if (!opts?.skipAutoLoad) {
      if (settings.provider === "notebooklm") {
        if (!nlmState.loaded && !nlmState.loading) {
          loadNlmStatus();
        } else {
          renderMascotUI();
        }
      } else if (connectionState.status === "unknown") {
        // Passive check only: checks extension (zero PNA); only probes 127.0.0.1 for admin localhost.
        checkConnection({ userInitiated: false }).then((ok) => {
          if (ok) warmupActiveModel();
        });
      } else if (!isStreaming && connectionState.status === "connected") {
        warmupActiveModel();
        setTransientMood("talking", 1800);
      } else {
        renderMascotUI();
      }
    } else {
      renderMascotUI();
    }
    setTimeout(() => el("medgemmaInput")?.focus(), 80);
    callbacks.onStateChange?.();
  }

  function close() {
    stopTts();
    drawerOpen = false;
    const drawer = el("medgemmaDrawer");
    if (drawer) {
      drawer.classList.add("hidden");
      drawer.setAttribute("aria-hidden", "true");
    }
    if (typeof document !== "undefined") {
      document.body.classList.remove("medgemma-open");
    }
    if (backgroundBubbleText) showMiniBubble(backgroundBubbleText, 0);
    renderMascotUI();
    callbacks.onStateChange?.();
  }

  function toggle() {
    if (drawerOpen) close();
    else open();
  }

  function setQuestionContext(ctx = {}) {
    const prevId = currentCtx.question?.id || null;
    const prevRevealed = Boolean(currentCtx.isRevealed);
    const nextId = ctx?.question?.id || null;
    // Flashcard browsing is silent, and so is the first step out of it: a card isn't a skipped question.
    const silent = Boolean(ctx.silentMood || currentCtx.silent);
    currentCtx = {
      question: ctx.question || null,
      subject: ctx.subject || "",
      silent: Boolean(ctx.silentMood),
      topic: ctx.topic || "",
      selectedIndex: Number.isInteger(ctx.selectedIndex) ? ctx.selectedIndex : null,
      isRevealed: Boolean(ctx.isRevealed),
      communityNotes: Array.isArray(ctx.communityNotes) ? ctx.communityNotes : [],
      appealNote: ctx.appealNote || "",
      imageUrls: Array.isArray(ctx.imageUrls) ? ctx.imageUrls : [],
    };

    // Auto-update hintMode when moving to a new question or when answer is revealed
    if (prevId !== nextId) {
      stopTts();
      toggles.hintMode = !currentCtx.isRevealed;
      toggles.includeImage = currentCtx.imageUrls.length > 0;
    } else if (currentCtx.isRevealed && toggles.hintMode) {
      toggles.hintMode = false;
    } else if (prevRevealed && !currentCtx.isRevealed) {
      toggles.hintMode = true; // the answer is hidden again, so restore the spoiler guard
    }

    // React as mascot when student just revealed an answer or skipped an unanswered question
    if (silent) {
      // no mascot reaction
    } else if (prevId && prevId === nextId && !prevRevealed && currentCtx.isRevealed) {
      const hasIndices =
        Number.isInteger(currentCtx.selectedIndex) &&
        Number.isInteger(currentCtx.question?.answer);
      if (hasIndices) {
        if (currentCtx.selectedIndex === currentCtx.question.answer) {
          correctStreak += 1;
          const streakMsg =
            correctStreak === 10
              ? 'רצף של 10! ד"ר חתול גאה בך! 🏆'
              : correctStreak === 5
                ? "רצף של 5! מכונה רפואית! 🩺✨"
                : correctStreak === 3
                  ? "רצף של 3! יפה מאוד! 🐾"
                  : "כל הכבוד! 🩺✨";
          const isMilestone = correctStreak === 3 || correctStreak === 5 || correctStreak === 10;
          if (isMilestone) skipNextMoodPop = true;
          setTransientMood("happy", isMilestone ? 3200 : 2500, !drawerOpen ? streakMsg : "");
          if (isMilestone) triggerMascotReact("poke", 620);
        } else {
          correctStreak = 0;
          setTransientMood("sad", 2800, !drawerOpen ? "אוי, לא נורא! רוצה הסבר?" : "");
        }
      }
    } else if (prevId && nextId && prevId !== nextId && !prevRevealed) {
      setTransientMood("confused", 2500, !drawerOpen ? "דילגנו? בוא נמשיך!" : "");
    }

    if (drawerOpen) {
      renderContextBar();
      renderQuickPrompts();
      renderMessages();
    }
  }

  function init(opts = {}) {
    if (initialized) return;
    initialized = true;
    callbacks = {
      onSaveToNote: opts.onSaveToNote || null,
      onStateChange: opts.onStateChange || null,
    };
    permissions = {
      allowCloudProviders: Boolean(opts.allowCloudProviders),
      canPublishCommunityNote: Boolean(opts.canPublishCommunityNote),
      allowLocalBridgeAutoProbe: Boolean(opts.allowLocalBridgeAutoProbe),
    };

    loadSettings();
    loadHistory();

    el("medgemmaFab")?.addEventListener("click", () => toggle());
    el("medgemmaFab")?.addEventListener("dblclick", (e) => {
      e.preventDefault();
      if (connectionState.status === "offline") {
        showMiniBubble("Zzz... Ollama כבוי", 2500);
        return;
      }
      skipNextMoodPop = true;
      setTransientMood("happy", 1800, "מיאו! בהצלחה במבחן 🐾");
      triggerMascotReact("poke", 620);
    });
    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", () => {
        if (!document.hidden) scheduleIdleMicroReact();
      });
    }
    scheduleIdleMicroReact();
    el("medgemmaCloseBtn")?.addEventListener("click", () => close());
    el("medgemmaStopBtn")?.addEventListener("click", () => stopStreaming());
    el("medgemmaSendBtn")?.addEventListener("click", () => sendMessage());

    el("medgemmaClearBtn")?.addEventListener("click", () => {
      stopTts();
      const key = getActiveThreadKey();
      delete historyMap[key];
      delete nlmState.conversationIdsByThread[key];
      saveHistory();
      renderMessages();
    });

    el("medgemmaSettingsToggle")?.addEventListener("click", () => {
      const panel = el("medgemmaSettingsPanel");
      panel?.classList.toggle("hidden");
      if (panel && !panel.classList.contains("hidden")) {
        if (settings.provider === "notebooklm" && !nlmState.loaded) {
          loadNlmStatus();
        }
        if (permissions.allowCloudProviders) {
          void probeLocalTtsStatus({ force: true });
        }
      }
    });

    el("medgemmaTtsToggleBtn")?.addEventListener("click", () => {
      settings.ttsAutoRead = !settings.ttsAutoRead;
      saveSettings();
      if (!settings.ttsAutoRead) stopTts();
      renderTtsUI();
    });

    el("medgemmaTtsAutoRead")?.addEventListener("change", (e) => {
      settings.ttsAutoRead = Boolean(e.target.checked);
      saveSettings();
      if (!settings.ttsAutoRead) stopTts();
      renderTtsUI();
    });

    el("medgemmaTtsEngineSelect")?.addEventListener("change", (e) => {
      const val = String(e.target.value || "hybrid");
      settings.ttsEngine = ["hybrid", "local", "gemini"].includes(val) ? val : "hybrid";
      saveSettings();
      renderTtsUI();
    });

    el("medgemmaTtsGeminiVoiceSelect")?.addEventListener("change", (e) => {
      const val = String(e.target.value || TTS_DEFAULT_GEMINI_VOICE);
      settings.ttsGeminiVoice = TTS_GEMINI_VOICES.includes(val) ? val : TTS_DEFAULT_GEMINI_VOICE;
      saveSettings();
      renderTtsUI();
    });

    el("medgemmaTtsLocalVoiceSelect")?.addEventListener("change", (e) => {
      settings.ttsLocalVoice = String(e.target.value || TTS_DEFAULT_LOCAL_VOICE);
      saveSettings();
      renderTtsUI();
    });

    el("medgemmaTtsRateBtn")?.addEventListener("click", () => {
      applyTtsRate(getNextTtsRatePreset(settings.ttsRate));
    });

    el("medgemmaTtsRateInput")?.addEventListener("input", (e) => {
      applyTtsRate(e.target.value);
    });

    if (typeof document !== "undefined") {
      document.querySelectorAll(".mg-tts-rate-preset[data-tts-rate]").forEach((btn) => {
        btn.addEventListener("click", () => {
          applyTtsRate(btn.dataset.ttsRate);
        });
      });
    }

    el("medgemmaTtsTestBtn")?.addEventListener("click", () => {
      const sample = "שלום! אני דוקטור חתול. בדוגמה זו נראה אנמיה המוליטית עם Hb 7.2 g/dL ועלייה ב-LDH.";
      void speakText(sample, { msgId: "__tts_test__", auto: false });
    });

    el("medgemmaTtsStopBtn")?.addEventListener("click", () => stopTts());

    el("medgemmaDirectUrlInput")?.addEventListener("change", (e) => {
      settings.directUrl = String(e.target.value || DEFAULT_DIRECT_URL).replace(/\/+$/, "");
      saveSettings();
      checkConnection({ userInitiated: true });
    });

    el("medgemmaModelSelect")?.addEventListener("change", (e) => {
      settings.model = String(e.target.value || DEFAULT_MODEL);
      saveSettings();
    });

    el("medgemmaProviderSelect")?.addEventListener("change", (e) => {
      const val = sanitizeProvider(String(e.target.value || DEFAULT_PROVIDER), permissions);
      settings.provider = val;
      e.target.value = val;
      saveSettings();
      if (val === "notebooklm" && !nlmState.loaded) {
        loadNlmStatus();
      }
      renderPermissionsUI();
      renderStatusUI();
      renderContextBar();
      renderMessages();
    });

    el("medgemmaNlmLoginBtn")?.addEventListener("click", (e) => {
      startNotebookLmLogin(e.currentTarget);
    });

    el("medgemmaNlmRefreshBtn")?.addEventListener("click", () => {
      touchActivity({ render: false });
      loadNlmStatus(true, { allowBridgeFallback: permissions.allowLocalBridgeAutoProbe });
    });

    el("medgemmaNlmSaveBtn")?.addEventListener("click", () => {
      saveNlmMapFromUI();
    });

    el("mgNlmActiveSelect")?.addEventListener("change", (e) => {
      const { threadKey, subjectSkill, ignoreManualNotebook } = getActiveNotebookTarget();
      const manualKey = getManualNotebookKey(threadKey, subjectSkill, ignoreManualNotebook);
      nlmState.manualNotebookByThread[manualKey] = String(e.target.value || "");
      delete nlmState.conversationIdsByThread[threadKey];
    });

    el("medgemmaGeminiKeyInput")?.addEventListener("change", (e) => {
      const nextKey = String(e.target.value || "").trim();
      const hadKey = Boolean(settings.geminiApiKey);
      settings.geminiApiKey = nextKey;
      if (!hadKey && nextKey && permissions.allowCloudProviders && settings.provider === "ollama") {
        settings.provider = "hybrid";
        const provSel = el("medgemmaProviderSelect");
        if (provSel) provSel.value = "hybrid";
      }
      saveSettings();
      renderStatusUI();
      renderMessages();
    });

    el("medgemmaTestGeminiBtn")?.addEventListener("click", async () => {
      const btn = el("medgemmaTestGeminiBtn");
      const keyInput = el("medgemmaGeminiKeyInput");
      if (keyInput) {
        settings.geminiApiKey = String(keyInput.value || "").trim();
        saveSettings();
      }
      if (btn) {
        btn.disabled = true;
        btn.textContent = "⏳ בודק...";
      }
      const res = await testGeminiConnection(settings.geminiApiKey);
      if (btn) {
        btn.textContent = res.ok ? "✓ מפתח תקין" : `⚠️ ${res.error || "שגיאה"}`;
        setTimeout(() => {
          btn.textContent = "🧪 בדוק מפתח";
          btn.disabled = false;
        }, 2500);
      }
      renderStatusUI();
      renderMessages();
    });

    el("medgemmaStartServerBtn")?.addEventListener("click", () => startOllama());
    el("medgemmaCheckConnBtn")?.addEventListener("click", () => checkConnection({ userInitiated: true }));
    el("medgemmaUnloadBtn")?.addEventListener("click", async () => {
      const btn = el("medgemmaUnloadBtn");
      if (btn) {
        btn.disabled = true;
        btn.textContent = "⏳ פורק...";
      }
      const ok = await unloadModel();
      if (ok) {
        setTransientMood("sleeping", 3500, "Zzz... המודל פורק מהזיכרון");
      }
      if (btn) {
        btn.textContent = ok ? "✓ פורק מהזיכרון" : "⚠️ לא פורק (לא מחובר)";
        setTimeout(() => {
          btn.textContent = "💤 פרוק מודל מהזיכרון";
          btn.disabled = connectionState.status !== "connected";
        }, 2000);
      }
    });
    el("medgemmaHeaderStopBtn")?.addEventListener("click", () => stopOllama());
    const stopSrvBtn = el("medgemmaStopServerBtn");
    if (stopSrvBtn) {
      stopSrvBtn.addEventListener("click", () => stopOllama());
    }

    el("mgTabQuestion")?.addEventListener("click", () => {
      activeTab = "question";
      el("mgTabQuestion")?.classList.add("active");
      el("mgTabQuestion")?.setAttribute("aria-selected", "true");
      el("mgTabGeneral")?.classList.remove("active");
      el("mgTabGeneral")?.setAttribute("aria-selected", "false");
      renderModeBar();
      renderContextBar();
      renderQuickPrompts();
      renderMessages();
    });

    el("mgTabGeneral")?.addEventListener("click", () => {
      activeTab = "general";
      el("mgTabGeneral")?.classList.add("active");
      el("mgTabGeneral")?.setAttribute("aria-selected", "true");
      el("mgTabQuestion")?.classList.remove("active");
      el("mgTabQuestion")?.setAttribute("aria-selected", "false");
      renderModeBar();
      renderContextBar();
      renderQuickPrompts();
      renderMessages();
    });

    el("mgModeSelect")?.addEventListener("change", (e) => setMode(e.target.value));
    el("mgModeFast")?.addEventListener("click", () => setMode("fast"));
    el("mgModeDeep")?.addEventListener("click", () => setMode("deep"));
    el("mgModePivot")?.addEventListener("click", () => setMode("pivot"));
    el("mgModeEn")?.addEventListener("click", () => setMode("en"));

    el("mgToggleQuestion")?.addEventListener("click", () => {
      toggles.includeQuestion = !toggles.includeQuestion;
      renderContextBar();
    });
    el("mgToggleImage")?.addEventListener("click", () => {
      toggles.includeImage = !toggles.includeImage;
      renderContextBar();
    });
    el("mgToggleHint")?.addEventListener("click", () => {
      toggles.hintMode = !toggles.hintMode;
      renderContextBar();
      renderQuickPrompts();
    });
    el("mgToggleCommunity")?.addEventListener("click", () => {
      toggles.includeCommunity = !toggles.includeCommunity;
      renderContextBar();
    });

    const input = el("medgemmaInput");
    if (input) {
      input.addEventListener("input", () => touchActivity());
      input.addEventListener("keydown", (e) => {
        touchActivity({ render: false });
        if (e.key === "Enter" && !e.shiftKey) {
          e.preventDefault();
          sendMessage();
        }
      });
    }

    el("medgemmaDrawer")?.addEventListener("pointerdown", () => touchActivity());
    scheduleInactivitySleep();

    const urlInput = el("medgemmaDirectUrlInput");
    if (urlInput) urlInput.value = settings.directUrl;
    const provSelect = el("medgemmaProviderSelect");
    if (provSelect) provSelect.value = settings.provider || DEFAULT_PROVIDER;
    const geminiKeyInput = el("medgemmaGeminiKeyInput");
    if (geminiKeyInput) geminiKeyInput.value = settings.geminiApiKey || "";

    renderPermissionsUI();
    syncAvailabilityUI();
    renderStatusUI();
    renderModeBar();
  }

  const api = {
    init,
    open,
    close,
    toggle,
    isOpen: () => drawerOpen,
    isAvailable: () => available,
    isBusy: () => isStreaming,
    setAvailable,
    setPermissions,
    setActiveTab,
    getActiveTab: () => activeTab,
    setMode,
    getMode: () => settings.mode,
    setQuestionContext,
    checkConnection,
    checkReadiness,
    evaluateReadiness,
    sendMessage,
    stopStreaming,
    stopTts,
    clearTtsCache,
    setTransientMood,
    showMiniBubble,
    hideMiniBubble,
    resolveEffectiveNotebookId,
    MASCOT_SPRITES,
    resolveMascotMood,
    // Constants
    STORAGE_NLM_MAP_KEY,
    DR_HATUL_EXPECTED_EXT_VERSION,
    DR_HATUL_EXTENSION_URL,
    DR_HATUL_INSTALL_GUIDE_URL,
    // Pure helpers
    getAllowedProviders,
    sanitizeProvider,
    createEmptyNlmMap,
    normalizeNlmMap,
    hasAnyNlmMapping,
    loadLocalNlmMap,
    saveLocalNlmMap,
    isChromiumDesktopBrowser,
    getExtensionsPageUrl,
    compareSemver,
    isExtensionOutdated,
    createExtensionTransport,
    escapeHtml,
    wrapEnglishBdi,
    stripAssistantPreamble,
    stripNotebookCitations,
    parseFlashcardBlock,
    renderSafeMarkdown,
    buildQuestionContextPrompt,
    buildNotebookLmPrompt,
    buildThoughtHtml,
    buildMetaLine,
    pruneHistoryMap,
    isLoopbackUrl,
    resolveChatEndpoint,
    resolvePowerOffMode,
    shouldShowOfflineCard,
    shouldAttachImageForMessage,
    resolveGeminiModelForMode,
    buildGeminiRequestPayload,
    TTS_GEMINI_MODEL,
    TTS_MIN_RATE,
    TTS_MAX_RATE,
    TTS_RATE_STEP,
    TTS_RATE_PRESETS,
    stripTextForTts,
    splitTextForTtsChunks,
    buildGeminiTtsRequestPayload,
    pcm16ToWavBytes,
    extractGeminiTtsAudio,
    resolveTtsPlan,
    normalizeTtsRate,
    formatTtsRate,
    getNextTtsRatePreset,
  };

  if (typeof window !== "undefined") {
    window.MikbatzMedGemmaChat = api;
  }
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})();
