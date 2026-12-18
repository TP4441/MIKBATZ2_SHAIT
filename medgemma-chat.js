(() => {
  "use strict";

  // ============================================================
  // Mikbatz 2 — Dr. Gemma (MedGemma 2) Local AI Tutor
  // Admin-gated, static-hosting compatible, zero-dependency IIFE.
  // ============================================================

  const STORAGE_HISTORY_KEY = "mikbatz2_medgemma_history_v1";
  const STORAGE_SETTINGS_KEY = "mikbatz2_medgemma_settings_v1";
  const DEFAULT_DIRECT_URL = "http://127.0.0.1:11434";
  const DEFAULT_BRIDGE_URL = "http://127.0.0.1:8765";
  const OLLAMA_CORS_COMMAND = '$env:OLLAMA_ORIGINS="*"; ollama serve';
  const DEFAULT_MODEL = "medgemma2-mikbatz2";
  const FALLBACK_MODEL = "medgemma2";
  const DEFAULT_MODE = "fast"; // "fast" (קל) | "deep" (בינוני) | "pivot" (קשה) | "en" (אנגלית)
  const DEFAULT_PROVIDER = "ollama"; // "hybrid" | "gemini" | "ollama" | "notebooklm"
  const GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta/models";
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

  // ---------------- Runtime State (Browser Only) ----------------

  let initialized = false;
  let available = false; // Gated by isFullAdmin() && !inTimedSimulation
  let drawerOpen = false;
  let activeTab = "question"; // "question" | "general"
  let currentCtx = {
    question: null,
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
  };

  let historyMap = {};
  let connectionState = {
    status: "unknown", // "unknown" | "checking" | "connected" | "offline"
    via: "direct", // "proxy" | "direct"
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
  let lastActivityAt = Date.now();
  let inactivityTimer = null;
  let lastRenderedMood = "idle";
  let reactTimer = null;
  let skipNextMoodPop = false;
  let idleMicroTimer = null;
  let correctStreak = 0;
  let nlmLoginPollTimer = null;
  let spritesPreloaded = false;
  let activeAbortController = null;
  let callbacks = {
    onSaveToNote: null,
    onStateChange: null,
  };

  let nlmState = {
    loading: false,
    loaded: false,
    installed: false,
    authenticated: false,
    notebooks: [],
    map: {
      defaultNotebookId: "",
      subjects: {
        hematology: { id: "", label: "המטולוגיה" },
        infectious: { id: "", label: "זיהומיות" },
        hepatology: { id: "", label: "כבד" },
        gastro: { id: "", label: "עיכול" },
        pathology: { id: "", label: "פתולוגיה" },
      },
    },
    error: "",
    manualNotebookByThread: {},
    conversationIdsByThread: {},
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
        } else if (settings.geminiApiKey) {
          settings.provider = "hybrid";
        }
      }
    } catch {}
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

  function warmupActiveModel() {
    if (connectionState.status !== "connected") return;
    const modelName = settings.model || DEFAULT_MODEL;
    if (isActiveModelLoaded(modelName)) return;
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

  async function checkConnection() {
    connectionState.status = "checking";
    renderStatusUI();

    // Priority 1: Same-origin server.py proxy (when served from localhost/127.0.0.1)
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

    // Priority 2: Local bridge helper when browsing from remote site (e.g. GitHub Pages) with loopback Ollama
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

    // Priority 3: Direct Ollama CORS connection (custom URL or Ollama running directly without bridge)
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
      const res = await fetch(`${GEMINI_API_BASE}/gemini-3.5-flash-lite?key=${encodeURIComponent(cleanKey)}`, {
        method: "GET",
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

    const url = `${GEMINI_API_BASE}/${encodeURIComponent(model)}:streamGenerateContent?alt=sse&key=${encodeURIComponent(cleanKey)}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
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
      }, durationMs);
    }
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

  function resolveNotebookForSubject(subjectSkill) {
    const subjId = subjectSkill?.id || "";
    const mapped = nlmState.map?.subjects?.[subjId]?.id || "";
    if (mapped) return mapped;
    return nlmState.map?.defaultNotebookId || "";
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
        statusEl.textContent = "ממתין לבדיקת חיבור לגשר המקומי";
      } else if (!nlmState.installed) {
        statusEl.textContent = "⚠️ notebooklm-py לא מותקן בשרת";
      } else if (!nlmState.authenticated) {
        statusEl.textContent = "⚠️ נדרשת התחברות (notebooklm login)";
      } else {
        statusEl.textContent = `✓ מחובר (${nlmState.notebooks.length} מחברות)`;
      }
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

  async function loadNlmStatus(force = false) {
    if (nlmState.loading) return nlmState;
    if (nlmState.loaded && !force) return nlmState;

    nlmState.loading = true;
    renderNlmSettingsUI();
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      const res = await fetch(`${getBridgeBaseUrl()}/api/ai/notebook/status`, {
        method: "GET",
        signal: controller.signal,
      });
      clearTimeout(timer);
      const data = await res.json();
      nlmState.installed = Boolean(data?.installed);
      nlmState.authenticated = Boolean(data?.authenticated);
      nlmState.notebooks = Array.isArray(data?.notebooks) ? data.notebooks : [];
      if (data?.map && typeof data.map === "object") {
        nlmState.map = data.map;
      }
      nlmState.error = data?.error || "";
      nlmState.loaded = true;
    } catch (err) {
      nlmState.loaded = true;
      nlmState.authenticated = false;
      nlmState.error = err?.message || "הגשר המקומי (server.py) לא זמין";
    } finally {
      nlmState.loading = false;
      renderNlmSettingsUI();
      renderContextBar();
      renderStatusUI();
      if (drawerOpen) renderMessages();
    }
    return nlmState;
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
    const payload = {
      defaultNotebookId: el("mgNlmMap_default")?.value || "",
      subjects: {
        hematology: { id: el("mgNlmMap_hematology")?.value || "", label: "המטולוגיה" },
        infectious: { id: el("mgNlmMap_infectious")?.value || "", label: "זיהומיות" },
        hepatology: { id: el("mgNlmMap_hepatology")?.value || "", label: "כבד" },
        gastro: { id: el("mgNlmMap_gastro")?.value || "", label: "עיכול" },
        pathology: { id: el("mgNlmMap_pathology")?.value || "", label: "פתולוגיה" },
      },
    };
    if (btn) {
      btn.disabled = true;
      btn.textContent = "⏳ שומר...";
    }
    try {
      const res = await fetch(`${getBridgeBaseUrl()}/api/ai/notebook/map`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data?.ok && data?.map) {
        nlmState.map = data.map;
      } else {
        nlmState.map = payload;
      }
      if (btn) btn.textContent = "✓ המיפוי נשמר";
      renderContextBar();
      renderStatusUI();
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

  function buildNotebookLmPrompt({ contextText = "", includeQuestion = false, userText = "", isFollowUp = false } = {}) {
    const cleanText = String(userText || "").trim();
    if (isFollowUp) {
      return `[תשובה קצרה ותכלסית בבולטים, ללא הקדמות או חזרות]\n${cleanText}`;
    }
    if (includeQuestion && contextText) {
      return `${contextText}\n\n${NLM_CONCISE_STYLE_INSTRUCTION}\n\nשאלת הסטודנט: ${cleanText}`;
    }
    return `${NLM_CONCISE_STYLE_INSTRUCTION}\n\n${cleanText}`;
  }

  async function askNotebookLm({ notebookId, subjectId, prompt, conversationId }, signal) {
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
    const canStopServer = isLocalHostOrigin() || connectionState.bridgeAvailable;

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
        connected: `מחובר (${connectionState.via === "proxy" ? "גשר מקומי" : "ישיר"})`,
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
        const skills = getSkillsApi();
        const detectedSubj = skills
          ? skills.detectSubjectSkill(
              hasQ ? currentCtx.question : null,
              hasQ ? currentCtx.topic : "",
              ""
            )
          : { id: "general", label: "מקבץ 2" };
        const threadKey = getActiveThreadKey();
        const resolvedId =
          nlmState.manualNotebookByThread[threadKey] || resolveNotebookForSubject(detectedSubj);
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
      prompts = [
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

  function renderMessages() {
    const list = el("medgemmaMessages");
    if (!list) return;

    if (settings.provider === "notebooklm" && !nlmState.loaded && !nlmState.loading) {
      loadNlmStatus();
    }
    if (settings.provider === "notebooklm" && nlmState.loaded && !nlmState.authenticated) {
      list.innerHTML = `
        <div class="mg-offline-card">
          <div class="mg-offline-title">חיבור NotebookLM לא פעיל כרגע 📓</div>
          <p class="mg-offline-desc">
            יש להפעיל את הגשר המקומי (<bdi dir="ltr">server.py</bdi>) ולוודא התחברות חד-פעמית עם <code dir="ltr">notebooklm login</code>.
          </p>
          ${nlmState.error ? `<p class="mg-offline-error">${escapeHtml(nlmState.error)}</p>` : ""}
          <div class="mg-offline-actions">
            <button type="button" class="mg-btn-primary" id="mgLoginNlmBtn">🔑 פתח חלון התחברות</button>
            <button type="button" class="mg-btn-secondary" id="mgRetryNlmBtn">🔄 בדוק חיבור שוב</button>
            <button type="button" class="mg-btn-secondary" id="mgOpenNlmSettingsBtn">⚙️ הגדרות מיפוי</button>
          </div>
        </div>
      `;
      const loginNlmBtn = el("mgLoginNlmBtn");
      if (loginNlmBtn) loginNlmBtn.onclick = () => startNotebookLmLogin(loginNlmBtn);
      const retryNlm = el("mgRetryNlmBtn");
      if (retryNlm) retryNlm.onclick = () => loadNlmStatus(true);
      const openNlmSettings = el("mgOpenNlmSettingsBtn");
      if (openNlmSettings) {
        openNlmSettings.onclick = () => {
          el("medgemmaSettingsPanel")?.classList.remove("hidden");
        };
      }
      return;
    }

    const hasGeminiKey = Boolean(settings.geminiApiKey && settings.geminiApiKey.trim());
    if (settings.provider === "gemini" && !hasGeminiKey) {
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
      shouldShowOfflineCard({
        status: connectionState.status,
        isStartingOllama,
        provider: settings.provider,
        hasGeminiKey,
      })
    ) {
      const startLabel = isStartingOllama ? "⏳ מדליק ומחבר..." : "⚡ הדלק וחבר";
      const errHtml = connectionState.error
        ? `<p class="mg-offline-error">${escapeHtml(connectionState.error)}</p>`
        : "";
      const showRemoteHelper =
        !isLocalHostOrigin() && !connectionState.bridgeAvailable && !isStartingOllama;
      const remoteHelperHtml = showRemoteHelper
        ? `<div class="mg-offline-helper">
             <span>הפעלה מהירה ב-PowerShell:</span>
             <code dir="ltr">${escapeHtml(OLLAMA_CORS_COMMAND)}</code>
             <button type="button" class="mg-btn-secondary mg-btn-compact" id="mgCopyOllamaCmdBtn">📋 העתק פקודה</button>
           </div>`
        : "";
      const offlineDesc = isLocalHostOrigin()
        ? "אפשר להדליק ולחבר את Ollama ישירות בלחיצה אחת:"
        : connectionState.bridgeAvailable
          ? "גשר ההפעלה המקומי מוכן ברקע — לחץ על \"הדלק וחבר\" כדי להדליק את Ollama והמודל."
          : "לחץ על \"הדלק וחבר\" אם שרת התרגול או Ollama רצים ברקע, עם המודל <code>medgemma2-mikbatz2</code>.";
      list.innerHTML = `
        <div class="mg-offline-card">
          <div class="mg-offline-title">ד"ר חתול המקומי לא מחובר כרגע 🐱</div>
          <p class="mg-offline-desc">
            האתר ממשיך לעבוד כרגיל. ${offlineDesc}
          </p>
          ${errHtml}
          <div class="mg-offline-actions">
            <button type="button" class="mg-btn-primary" id="mgStartOllamaBtn" ${isStartingOllama ? "disabled" : ""}>${startLabel}</button>
            <button type="button" class="mg-btn-secondary" id="mgRetryConnBtn" ${isStartingOllama ? "disabled" : ""}>🔄 בדוק חיבור שוב</button>
          </div>
          ${remoteHelperHtml}
        </div>
      `;
      const startBtn = el("mgStartOllamaBtn");
      if (startBtn) startBtn.onclick = () => startOllama();
      const retryBtn = el("mgRetryConnBtn");
      if (retryBtn) retryBtn.onclick = () => checkConnection();
      const copyCmdBtn = el("mgCopyOllamaCmdBtn");
      if (copyCmdBtn) {
        copyCmdBtn.onclick = async () => {
          try {
            await navigator.clipboard?.writeText(OLLAMA_CORS_COMMAND);
            copyCmdBtn.textContent = "✓ הועתק";
            setTimeout(() => {
              copyCmdBtn.textContent = "📋 העתק פקודה";
            }, 1800);
          } catch {}
        };
      }
      return;
    }

    const threadKey = getActiveThreadKey();
    const msgs = getThreadMessages(threadKey);
    list.innerHTML = "";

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

        const contentEl = document.createElement("div");
        contentEl.className = "mg-msg-body";
        if (m.outputLang === "en") contentEl.setAttribute("dir", "ltr");
        const cleanContent = stripAssistantPreamble(m.content);
        contentEl.innerHTML = cleanContent
          ? renderSafeMarkdown(cleanContent)
          : `<span class="mg-thinking"><span></span><span></span><span></span></span>`;
        bubble.appendChild(contentEl);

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
          const reAuthBtn = document.createElement("button");
          reAuthBtn.type = "button";
          reAuthBtn.className = "mg-save-note-btn";
          reAuthBtn.textContent = "🔑 פתח חלון התחברות ל-NotebookLM";
          reAuthBtn.onclick = () => startNotebookLmLogin(reAuthBtn);
          authActions.appendChild(reAuthBtn);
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

          if (settings.geminiApiKey && settings.geminiApiKey.trim()) {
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

        if (m.content && !m.isNlmLimitError && !m.isNlmAuthError && currentCtx.question?.id && !m.streaming) {
          const actions = document.createElement("div");
          actions.className = "mg-msg-actions";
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
    const text = String(rawText ?? el("medgemmaInput")?.value ?? "").trim();
    if (!text || isStreaming || !available) return;
    touchActivity({ render: false });

    if (el("medgemmaInput") && !options.reuseLastUserMsg) {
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

    const provider = options.providerOverride || settings.provider || DEFAULT_PROVIDER;
    if (provider === "notebooklm" && !nlmState.loaded && !nlmState.loading) {
      loadNlmStatus();
    }
    if (provider === "notebooklm" && nlmState.loaded && !nlmState.authenticated) {
      const list = el("medgemmaMessages");
      if (!list) return;
      list.innerHTML = `
        <div class="mg-offline-card">
          <div class="mg-offline-title">חיבור NotebookLM לא פעיל כרגע 📓</div>
          <p class="mg-offline-desc">
            יש להפעיל את הגשר המקומי (<bdi dir="ltr">server.py</bdi>) ולוודא התחברות חד-פעמית עם <code dir="ltr">notebooklm login</code>.
          </p>
          ${nlmState.error ? `<p class="mg-offline-error">${escapeHtml(nlmState.error)}</p>` : ""}
          <div class="mg-offline-actions">
            <button type="button" class="mg-btn-primary" id="mgLoginNlmBtn">🔑 פתח חלון התחברות</button>
            <button type="button" class="mg-btn-secondary" id="mgRetryNlmBtn">🔄 בדוק חיבור שוב</button>
            <button type="button" class="mg-btn-secondary" id="mgOpenNlmSettingsBtn">⚙️ הגדרות מיפוי</button>
          </div>
        </div>
      `;
      const loginNlmBtn = el("mgLoginNlmBtn");
      if (loginNlmBtn) loginNlmBtn.onclick = () => startNotebookLmLogin(loginNlmBtn);
      const retryNlm = el("mgRetryNlmBtn");
      if (retryNlm) retryNlm.onclick = () => loadNlmStatus(true);
      const openNlmSettings = el("mgOpenNlmSettingsBtn");
      if (openNlmSettings) {
        openNlmSettings.onclick = () => {
          el("medgemmaSettingsPanel")?.classList.remove("hidden");
        };
      }
      return;
    }

    const hasGeminiKey = Boolean(settings.geminiApiKey && settings.geminiApiKey.trim());

    if (provider === "gemini" && !hasGeminiKey) {
      el("medgemmaSettingsPanel")?.classList.remove("hidden");
      el("medgemmaGeminiKeyInput")?.focus();
      renderMessages();
      return;
    }

    if (provider === "ollama" && connectionState.status !== "connected") {
      const ok = await checkConnection();
      if (!ok) return;
    } else if (provider === "hybrid" && connectionState.status === "unknown") {
      const ok = await checkConnection();
      if (!ok && !hasGeminiKey) return;
    } else if (provider === "hybrid" && !hasGeminiKey && connectionState.status !== "connected") {
      const ok = await checkConnection();
      if (!ok) return;
    }

    if (!hasTrailingSameUser) {
      pushThreadMessage(threadKey, "user", text);
    }

    // Prepare context prompt + optional clinical image (skip re-sending image on text-only follow-ups)
    const includeQ = activeTab === "question" && toggles.includeQuestion;
    const isHint = activeTab === "question" && toggles.hintMode;
    const contextText = buildQuestionContextPrompt({
      ...currentCtx,
      includeQuestion: includeQ,
      includeCommunity: activeTab === "question" && toggles.includeCommunity,
      hintMode: isHint,
    });

    const attachImage =
      includeQ &&
      shouldAttachImageForMessage({
        hasImageUrls: Array.isArray(currentCtx.imageUrls) && currentCtx.imageUrls.length > 0,
        includeImageToggle: toggles.includeImage,
        priorMsgs,
        userText: text,
      });

    let imagesPayload = [];
    if (attachImage) {
      const b64 = await imageSrcToBase64(currentCtx.imageUrls[0]);
      if (b64) imagesPayload = [b64];
    }

    const skills = getSkillsApi();
    const modeCfg = skills
      ? skills.getModeConfig(settings.mode)
      : { id: "fast", label: "קל", icon: "⚡", think: false, twoStage: false, outputLang: "he" };
    const isGeneral = activeTab === "general" || !includeQ;
    const subjectSkill = skills
      ? skills.detectSubjectSkill(
          includeQ ? currentCtx.question : null,
          includeQ ? currentCtx.topic : "",
          text
        )
      : { id: "general", label: "מקבץ 2", icon: "📚", prompt: "" };
    const taskSkill = skills
      ? skills.detectTaskSkill({
          isGeneral,
          hintMode: isHint,
          isRevealed: Boolean(currentCtx.isRevealed),
          hasImage: imagesPayload.length > 0,
          userText: text,
          isFollowUp: priorMsgs.length > 0,
        })
      : { id: "explain", label: "הסבר", numPredict: 900, prompt: "" };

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
    const useGemini = !isNlmProvider && hasGeminiKey && (provider === "gemini" || provider === "hybrid");
    const useHybridImage =
      !isNlmProvider &&
      provider === "hybrid" &&
      hasGeminiKey &&
      connectionState.status === "connected" &&
      imagesPayload.length > 0 &&
      Boolean(skills?.buildImageFindingsPrompt);

    if (isNlmProvider && !nlmState.loaded) {
      await loadNlmStatus();
    }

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
    let activeNlmNotebookId = "";

    const updateLiveBubble = () => {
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
        const selectedNbId =
          nlmState.manualNotebookByThread[threadKey] ||
          el("mgNlmActiveSelect")?.value ||
          resolveNotebookForSubject(subjectSkill);
        activeNlmNotebookId = selectedNbId;
        const existingConvId = nlmState.conversationIdsByThread[threadKey] || "";
        const nlmPrompt = buildNotebookLmPrompt({
          contextText,
          includeQuestion: includeQ,
          userText: text,
          isFollowUp: Boolean(existingConvId),
        });
        const nlmRes = await askNotebookLm(
          {
            notebookId: selectedNbId,
            subjectId: subjectSkill.id,
            prompt: nlmPrompt,
            conversationId: existingConvId,
          },
          activeAbortController.signal
        );
        if (!String(nlmRes.answer || "").trim()) {
          const emptyErr = new Error("NotebookLM החזיר תשובה ריקה גם לאחר ניסיונות חוזרים.");
          emptyErr.errorCode = "NLM_EMPTY_RESPONSE";
          throw emptyErr;
        }
        if (nlmRes.conversationId) {
          nlmState.conversationIdsByThread[threadKey] = nlmRes.conversationId;
        }
        firstVisibleAt = Date.now();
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
        if (!assistantMsg.content) assistantMsg.content = "_התשובה נעצרה._";
      } else {
        const errMsg = err?.message || "לא ידוע";
        const errCode = err?.errorCode || "";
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
      } else {
        renderMascotUI();
      }
    }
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

  function open() {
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
    renderModeBar();
    renderContextBar();
    renderQuickPrompts();
    renderMessages();
    if (connectionState.status === "unknown") {
      checkConnection().then((ok) => {
        if (ok) warmupActiveModel();
      });
    } else if (!isStreaming && connectionState.status === "connected") {
      warmupActiveModel();
      setTransientMood("talking", 1800);
    } else {
      renderMascotUI();
    }
    setTimeout(() => el("medgemmaInput")?.focus(), 80);
    callbacks.onStateChange?.();
  }

  function close() {
    drawerOpen = false;
    const drawer = el("medgemmaDrawer");
    if (drawer) {
      drawer.classList.add("hidden");
      drawer.setAttribute("aria-hidden", "true");
    }
    if (typeof document !== "undefined") {
      document.body.classList.remove("medgemma-open");
    }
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
    currentCtx = {
      question: ctx.question || null,
      topic: ctx.topic || "",
      selectedIndex: Number.isInteger(ctx.selectedIndex) ? ctx.selectedIndex : null,
      isRevealed: Boolean(ctx.isRevealed),
      communityNotes: Array.isArray(ctx.communityNotes) ? ctx.communityNotes : [],
      appealNote: ctx.appealNote || "",
      imageUrls: Array.isArray(ctx.imageUrls) ? ctx.imageUrls : [],
    };

    // Auto-update hintMode when moving to a new question or when answer is revealed
    if (prevId !== nextId) {
      toggles.hintMode = !currentCtx.isRevealed;
      toggles.includeImage = currentCtx.imageUrls.length > 0;
    } else if (currentCtx.isRevealed && toggles.hintMode) {
      toggles.hintMode = false;
    }

    // React as mascot when student just revealed an answer or skipped an unanswered question
    if (prevId && prevId === nextId && !prevRevealed && currentCtx.isRevealed) {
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
      const key = getActiveThreadKey();
      delete historyMap[key];
      delete nlmState.conversationIdsByThread[key];
      saveHistory();
      renderMessages();
    });

    el("medgemmaSettingsToggle")?.addEventListener("click", () => {
      const panel = el("medgemmaSettingsPanel");
      panel?.classList.toggle("hidden");
      if (
        panel &&
        !panel.classList.contains("hidden") &&
        settings.provider === "notebooklm" &&
        !nlmState.loaded
      ) {
        loadNlmStatus();
      }
    });

    el("medgemmaDirectUrlInput")?.addEventListener("change", (e) => {
      settings.directUrl = String(e.target.value || DEFAULT_DIRECT_URL).replace(/\/+$/, "");
      saveSettings();
      checkConnection();
    });

    el("medgemmaModelSelect")?.addEventListener("change", (e) => {
      settings.model = String(e.target.value || DEFAULT_MODEL);
      saveSettings();
    });

    el("medgemmaProviderSelect")?.addEventListener("change", (e) => {
      const val = String(e.target.value || DEFAULT_PROVIDER);
      if (["hybrid", "gemini", "ollama", "notebooklm"].includes(val)) {
        settings.provider = val;
        saveSettings();
        if (val === "notebooklm" && !nlmState.loaded) {
          loadNlmStatus();
        }
        renderStatusUI();
        renderContextBar();
        renderMessages();
      }
    });

    el("medgemmaNlmLoginBtn")?.addEventListener("click", (e) => {
      startNotebookLmLogin(e.currentTarget);
    });

    el("medgemmaNlmRefreshBtn")?.addEventListener("click", () => {
      touchActivity({ render: false });
      loadNlmStatus(true);
    });

    el("medgemmaNlmSaveBtn")?.addEventListener("click", () => {
      saveNlmMapFromUI();
    });

    el("mgNlmActiveSelect")?.addEventListener("change", (e) => {
      const threadKey = getActiveThreadKey();
      nlmState.manualNotebookByThread[threadKey] = String(e.target.value || "");
      delete nlmState.conversationIdsByThread[threadKey];
    });

    el("medgemmaGeminiKeyInput")?.addEventListener("change", (e) => {
      const nextKey = String(e.target.value || "").trim();
      const hadKey = Boolean(settings.geminiApiKey);
      settings.geminiApiKey = nextKey;
      if (!hadKey && nextKey && settings.provider === "ollama") {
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
    el("medgemmaCheckConnBtn")?.addEventListener("click", () => checkConnection());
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
    setAvailable,
    setMode,
    getMode: () => settings.mode,
    setQuestionContext,
    checkConnection,
    sendMessage,
    stopStreaming,
    setTransientMood,
    MASCOT_SPRITES,
    resolveMascotMood,
    // Pure helpers
    escapeHtml,
    wrapEnglishBdi,
    stripAssistantPreamble,
    stripNotebookCitations,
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
  };

  if (typeof window !== "undefined") {
    window.MikbatzMedGemmaChat = api;
  }
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})();
