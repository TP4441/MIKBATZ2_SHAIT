const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");

const {
  escapeHtml,
  wrapEnglishBdi,
  stripAssistantPreamble,
  stripNotebookCitations,
  renderSafeMarkdown,
  buildQuestionContextPrompt,
  buildThoughtHtml,
  buildMetaLine,
  pruneHistoryMap,
  MASCOT_SPRITES,
  resolveMascotMood,
  isLoopbackUrl,
  resolveChatEndpoint,
  resolvePowerOffMode,
  shouldShowOfflineCard,
  shouldAttachImageForMessage,
  resolveGeminiModelForMode,
  buildGeminiRequestPayload,
} = require("../medgemma-chat.js");

const skills = require("../medgemma-skills.js");

const SAMPLE_Q = {
  id: "2026_q001",
  exam: "2026",
  num: 1,
  subject: "המטולוגיה",
  stem: "בן 65 מתייצב עם חולשה ו-Hb 7.2 g/dL.",
  options: ["אנמיה מיקרוציטית", "אנמיה מקרוציטית", "אנמיה המוליטית", "פוליציטמיה ורה"],
  answer: 2,
};

test("buildQuestionContextPrompt enforces spoiler-guard before answer", () => {
  const prompt = buildQuestionContextPrompt({
    question: SAMPLE_Q,
    topic: "גישה לאנמיה",
    selectedIndex: null,
    isRevealed: false,
    hintMode: true,
    includeQuestion: true,
  });

  assert.match(prompt, /מקצוע: המטולוגיה/);
  assert.match(prompt, /תת-נושא: גישה לאנמיה/);
  assert.match(prompt, /אסור לחשוף למשתמש/);
  assert.match(prompt, /התשובה הנכונה היא ג/);
  assert.doesNotMatch(prompt, /בחירת הסטודנט/);
});

test("buildQuestionContextPrompt reveals answer and student choice after answer", () => {
  const prompt = buildQuestionContextPrompt({
    question: SAMPLE_Q,
    topic: "גישה לאנמיה",
    selectedIndex: 0,
    isRevealed: true,
    hintMode: false,
    includeQuestion: true,
    includeCommunity: true,
    appealNote: "יש לבדוק רטיקולוציטים",
    communityNotes: [{ text: "חשוב לזכור LDH מוגבר" }],
  });

  assert.match(prompt, /התשובה הנכונה במאגר: ג/);
  assert.match(prompt, /בחירת הסטודנט: א — שגוי/);
  assert.match(prompt, /יש לבדוק רטיקולוציטים/);
  assert.match(prompt, /LDH מוגבר/);
});

test("renderSafeMarkdown sanitizes XSS, formats markdown, and wraps English in <bdi>", () => {
  const md = [
    "### שורה תחתונה",
    "מדובר ב-**Hemolytic Anemia** עם <script>alert(1)</script>.",
    "- סעיף ראשון `LDH`",
    "- סעיף שני",
  ].join("\n");

  const html = renderSafeMarkdown(md);
  assert.doesNotMatch(html, /<script>/i);
  assert.match(html, /&lt;.*script.*&gt;/);
  assert.match(html, /<strong><bdi dir="ltr">Hemolytic Anemia<\/bdi><\/strong>/);
  assert.match(html, /<code><bdi dir="ltr">LDH<\/bdi><\/code>/);
  assert.match(html, /<ul><li>/);
});

test("pruneHistoryMap caps messages per question and total questions", () => {
  const raw = {};
  for (let i = 1; i <= 50; i += 1) {
    raw[`q${i}`] = {
      updatedAt: i * 100,
      messages: Array.from({ length: 25 }, (_, idx) => ({ role: "user", content: `m${idx}` })),
    };
  }
  const pruned = pruneHistoryMap(raw, 40, 20);
  const keys = Object.keys(pruned);
  assert.equal(keys.length, 40);
  assert.ok(pruned.q50);
  assert.equal(pruned.q1, undefined);
  assert.equal(pruned.q50.messages.length, 20);
  assert.equal(pruned.q50.messages[0].content, "m5");
});

test("skills.detectSubjectSkill routes Cluster 2 subjects accurately", () => {
  assert.equal(skills.detectSubjectSkill({ subject: "המטולוגיה" }).id, "hematology");
  assert.equal(skills.detectSubjectSkill({ subject: "מחלות זיהומיות" }).id, "infectious");
  assert.equal(skills.detectSubjectSkill({ subject: "כבד" }).id, "hepatology");
  assert.equal(skills.detectSubjectSkill({ subject: "עיכול" }).id, "gastro");
  assert.equal(skills.detectSubjectSkill({ subject: "פתולוגיה" }).id, "pathology");
  assert.equal(skills.detectSubjectSkill({ subject: "כללי" }).id, "general");
});

test("skills.detectTaskSkill enforces hint spoiler-guard and routes specialized tasks", () => {
  const hint = skills.detectTaskSkill({ hintMode: true, isRevealed: false, userText: "תן לי רמז" });
  assert.equal(hint.id, "hint");
  assert.ok(hint.numPredict <= 400);

  const diff = skills.detectTaskSkill({ hintMode: false, isRevealed: true, userText: "בנה טבלת אבחנה מבדלת" });
  assert.equal(diff.id, "diff");

  const appeal = skills.detectTaskSkill({ hintMode: false, isRevealed: true, userText: "האם יש מקום לערעור?" });
  assert.equal(appeal.id, "appeal");

  const explain = skills.detectTaskSkill({ hintMode: false, isRevealed: true, userText: "תן הסבר מלא" });
  assert.equal(explain.id, "explain");

  const general = skills.detectTaskSkill({ isGeneral: true, hintMode: true, isRevealed: false, userText: "כאב גרון בצד אחד" });
  assert.equal(general.id, "general");
});

test("skills.MODES exposes Hebrew difficulty labels (קל / בינוני / קשה / אנגלית)", () => {
  assert.equal(skills.getModeConfig("fast").label, "קל");
  assert.equal(skills.getModeConfig("fast").think, false);
  assert.equal(skills.getModeConfig("deep").label, "בינוני");
  assert.equal(skills.getModeConfig("deep").think, true);
  assert.equal(skills.getModeConfig("pivot").label, "קשה");
  assert.equal(skills.getModeConfig("pivot").twoStage, true);
  assert.equal(skills.getModeConfig("en").label, "אנגלית");
  assert.equal(skills.getModeConfig("en").outputLang, "en");
});

test("skills.buildUnifiedSystemPrompt & buildTranslationMessages assemble valid prompts", () => {
  const subj = skills.detectSubjectSkill(SAMPLE_Q, "גישה לאנמיה");
  const task = skills.detectTaskSkill({ hintMode: false, isRevealed: true, userText: "הסבר מלא" });
  const sys = skills.buildUnifiedSystemPrompt({
    subjectSkill: subj,
    taskSkill: task,
    outputLang: "he",
    thinkEnabled: true,
    questionContext: "מקצוע: המטולוגיה",
  });
  assert.match(sys, /Subject Skill \[Hematology\]/);
  assert.match(sys, /Task Skill \[Full Exam Explanation\]/);
  assert.match(sys, /No Preamble/);
  assert.match(sys, /private reasoning ultra-brief/);
  assert.match(sys, /מקצוע: המטולוגיה/);

  const enSys = skills.buildUnifiedSystemPrompt({
    subjectSkill: subj,
    taskSkill: task,
    outputLang: "en",
    thinkEnabled: false,
    questionContext: "מקצוע: המטולוגיה",
  });
  assert.match(enSys, /ENGLISH ONLY/);
  assert.doesNotMatch(enSys, /שורה תחתונה/);

  const trans = skills.buildTranslationMessages("**Bottom line:** Hemolytic anemia (option ג).", { hintMode: true });
  assert.equal(trans.length, 2);
  assert.match(trans[0].content, /SPOILER GUARD/);
});

test("buildThoughtHtml escapes XSS and builds collapsible English thought + meta line", () => {
  const html = buildThoughtHtml({
    thinking: "Step 1: Check <script>alert(1)</script> LDH.",
    englishDraft: "**Bottom line:** Option ג",
    streaming: false,
    content: "תשובה",
  });
  assert.doesNotMatch(html, /<script>/i);
  assert.match(html, /<details class="mg-thought">/);
  assert.match(html, /dir="ltr"/);
  assert.match(html, /טיוטת הפתרון באנגלית/);

  const meta = buildMetaLine({
    modeLabel: "⚡ קל",
    skillLabel: "🩸 המטולוגיה",
    ttftMs: 1200,
    totalMs: 4500,
    tokPerSec: 38.4,
  });
  assert.match(meta, /⚡ קל/);
  assert.match(meta, /1\.2s/);
  assert.match(meta, /38\.4 tok\/s/);
});

test("resolveMascotMood respects mood priority order", () => {
  assert.equal(
    resolveMascotMood({ connectionStatus: "offline", isStreaming: true, isThinking: true, transientMood: "happy" }),
    "sleeping"
  );
  assert.equal(
    resolveMascotMood({ connectionStatus: "connected", isStreaming: true, isThinking: true, transientMood: "happy" }),
    "thinking"
  );
  assert.equal(
    resolveMascotMood({ connectionStatus: "connected", isStreaming: true, isThinking: false, transientMood: "happy" }),
    "talking"
  );
  assert.equal(
    resolveMascotMood({ connectionStatus: "checking", isStreaming: false }),
    "thinking"
  );
  assert.equal(
    resolveMascotMood({ connectionStatus: "connected", transientMood: "happy" }),
    "happy"
  );
  assert.equal(
    resolveMascotMood({ connectionStatus: "connected", transientMood: "sad" }),
    "sad"
  );
  assert.equal(
    resolveMascotMood({ connectionStatus: "connected", transientMood: "confused" }),
    "confused"
  );
  assert.equal(
    resolveMascotMood({ connectionStatus: "connected", transientMood: "nonexistent" }),
    "idle"
  );
  assert.equal(resolveMascotMood(), "idle");
});

test("MASCOT_SPRITES defines valid existing PNG files for all 7 moods", () => {
  const moods = ["idle", "thinking", "talking", "happy", "sleeping", "sad", "confused"];
  const rootDir = path.resolve(__dirname, "..");
  for (const mood of moods) {
    assert.ok(MASCOT_SPRITES[mood], `Missing sprite path for mood: ${mood}`);
    assert.match(MASCOT_SPRITES[mood], /^assets\/dr-gemma\/[a-z]+\.png$/);
    const absPath = path.join(rootDir, MASCOT_SPRITES[mood]);
    assert.ok(fs.existsSync(absPath), `Sprite file does not exist: ${absPath}`);
    const stat = fs.statSync(absPath);
    assert.ok(stat.size > 200, `Sprite file unexpectedly tiny: ${absPath}`);
  }
});

test("isLoopbackUrl & resolveChatEndpoint support direct, local proxy, and remote bridge", () => {
  assert.equal(isLoopbackUrl("http://127.0.0.1:11434"), true);
  assert.equal(isLoopbackUrl("http://localhost:11434"), true);
  assert.equal(isLoopbackUrl("https://my-tunnel.trycloudflare.com"), false);
  assert.equal(isLoopbackUrl("not-a-url"), false);

  assert.equal(
    resolveChatEndpoint({ via: "proxy", isLocalHost: true, directUrl: "http://127.0.0.1:11434" }),
    "/api/ai/chat"
  );
  assert.equal(
    resolveChatEndpoint({
      via: "proxy",
      isLocalHost: false,
      proxyOrigin: "http://127.0.0.1:8765/",
      directUrl: "http://127.0.0.1:11434",
    }),
    "http://127.0.0.1:8765/api/ai/chat"
  );
  assert.equal(
    resolveChatEndpoint({
      via: "direct",
      isLocalHost: false,
      directUrl: "http://127.0.0.1:11434/",
    }),
    "http://127.0.0.1:11434/api/chat"
  );
});

test("resolvePowerOffMode stops server when local or bridge available, otherwise unloads only", () => {
  assert.equal(resolvePowerOffMode({ isLocalHost: true, bridgeAvailable: false }), "stop-server");
  assert.equal(resolvePowerOffMode({ isLocalHost: false, bridgeAvailable: true }), "stop-server");
  assert.equal(resolvePowerOffMode({ isLocalHost: false, bridgeAvailable: false }), "unload-only");
});

test("stripAssistantPreamble strips conversational Dr. Gemma / Dr. Hatul intros while preserving medical text", () => {
  assert.equal(
    stripAssistantPreamble('שלום, אני ד"ר גמה. להלן הרמז הקליני הממוקד לשאלה 17:\n- ממצא ראשון'),
    "- ממצא ראשון"
  );
  assert.equal(
    stripAssistantPreamble('שלום, אני ד"ר חתול. להלן ההסבר המלא:\n- ממצא שני'),
    "- ממצא שני"
  );
  assert.equal(
    stripAssistantPreamble("להלן הרמז הקליני:\n- התועלת הפיזיולוגית"),
    "- התועלת הפיזיולוגית"
  );
  assert.equal(
    stripAssistantPreamble("- התועלת הפיזיולוגית של הזנה מוקדמת"),
    "- התועלת הפיזיולוגית של הזנה מוקדמת"
  );
});

test("shouldShowOfflineCard hides offline card once connected even if start transition flag is set", () => {
  assert.equal(shouldShowOfflineCard({ status: "offline", isStartingOllama: false }), true);
  assert.equal(shouldShowOfflineCard({ status: "offline", isStartingOllama: true }), true);
  assert.equal(shouldShowOfflineCard({ status: "checking", isStartingOllama: true }), true);
  assert.equal(shouldShowOfflineCard({ status: "connected", isStartingOllama: true }), false);
  assert.equal(shouldShowOfflineCard({ status: "connected", isStartingOllama: false }), false);
  assert.equal(
    shouldShowOfflineCard({ status: "offline", isStartingOllama: false, provider: "hybrid", hasGeminiKey: true }),
    false
  );
  assert.equal(
    shouldShowOfflineCard({ status: "offline", isStartingOllama: false, provider: "gemini", hasGeminiKey: false }),
    false
  );
});

test("shouldAttachImageForMessage attaches on first message or explicit image request, skips on text follow-ups", () => {
  assert.equal(
    shouldAttachImageForMessage({ hasImageUrls: true, includeImageToggle: true, priorMsgs: [], userText: "תן הסבר" }),
    true
  );
  assert.equal(
    shouldAttachImageForMessage({
      hasImageUrls: true,
      includeImageToggle: true,
      priorMsgs: [{ role: "user", content: "hi" }],
      userText: "למה מסיח ב שגוי?",
    }),
    false
  );
  assert.equal(
    shouldAttachImageForMessage({
      hasImageUrls: true,
      includeImageToggle: true,
      priorMsgs: [{ role: "user", content: "hi" }],
      userText: "תפענח שוב את התמונה בבקשה",
    }),
    true
  );
  assert.equal(
    shouldAttachImageForMessage({ hasImageUrls: true, includeImageToggle: false, priorMsgs: [], userText: "פענח תמונה" }),
    false
  );
});

test("skills.buildImageFindingsPrompt enforces English bullet findings and spoiler guard", () => {
  const promptNoHint = skills.buildImageFindingsPrompt({ questionContext: "מקצוע: פתולוגיה", hintMode: false });
  assert.match(promptNoHint, /3-5 concise, objective visual findings/);
  assert.match(promptNoHint, /ENGLISH bullet points ONLY/);
  assert.doesNotMatch(promptNoHint, /SPOILER GUARD/);

  const promptHint = skills.buildImageFindingsPrompt({ questionContext: "מקצוע: פתולוגיה", hintMode: true });
  assert.match(promptHint, /STRICT SPOILER GUARD/);
});

test("resolveGeminiModelForMode upgrades flash-lite to 3.8-flash when image is present and maps deep/pivot", () => {
  const fastText = resolveGeminiModelForMode("fast", false);
  assert.equal(fastText.model, "gemini-3.5-flash-lite");
  assert.equal(fastText.thinkingLevel, "minimal");

  const fastImg = resolveGeminiModelForMode("fast", true);
  assert.equal(fastImg.model, "gemini-3.8-flash");
  assert.equal(fastImg.thinkingLevel, "low");

  const deep = resolveGeminiModelForMode("deep", false);
  assert.equal(deep.model, "gemini-3.8-flash");
  assert.equal(deep.includeThoughts, true);

  const pivot = resolveGeminiModelForMode("pivot", true);
  assert.equal(pivot.model, "gemini-4-hydrogen");
  assert.equal(pivot.thinkingLevel, "medium");

  const enText = resolveGeminiModelForMode("en", false);
  assert.equal(enText.model, "gemini-3.5-flash-lite");
  const enImg = resolveGeminiModelForMode("en", true);
  assert.equal(enImg.model, "gemini-3.8-flash");
});

test("buildGeminiRequestPayload formats contents, systemInstruction, inlineData, and thinkingConfig", () => {
  const payload = buildGeminiRequestPayload({
    systemPrompt: "You are a tutor.",
    priorMsgs: [
      { role: "user", content: "שאלה קודמת" },
      { role: "assistant", content: "תשובה קודמת" },
    ],
    userText: "מה רואים בצילום?",
    imagesBase64: ["AAAA1111"],
    maxOutputTokens: 800,
    thinkingLevel: "low",
    includeThoughts: true,
  });

  assert.deepEqual(payload.systemInstruction, { parts: [{ text: "You are a tutor." }] });
  assert.equal(payload.contents.length, 3);
  assert.equal(payload.contents[0].role, "user");
  assert.equal(payload.contents[1].role, "model");
  assert.equal(payload.contents[2].parts[0].text, "מה רואים בצילום?");
  assert.deepEqual(payload.contents[2].parts[1], {
    inlineData: { mimeType: "image/jpeg", data: "AAAA1111" },
  });
  assert.deepEqual(payload.generationConfig, {
    maxOutputTokens: 800,
    thinkingConfig: { thinkingLevel: "low", includeThoughts: true },
  });
});

test("buildThoughtHtml renders collapsible MedGemma 2 imageFindings block", () => {
  const html = buildThoughtHtml({
    imageFindings: "- Peripheral smear: schistocytes visible",
    streaming: false,
    content: "תשובה סופית",
  });
  assert.match(html, /mg-thought-findings/);
  assert.match(html, /ממצאי תמונה \(MedGemma 2\)/);
  assert.match(html, /schistocytes/);
});

test("stripNotebookCitations removes NotebookLM source markers cleanly without damaging medical text", () => {
  assert.equal(
    stripNotebookCitations("הטיפול המומלץ הוא פניצילין [7,8]."),
    "הטיפול המומלץ הוא פניצילין."
  );
  assert.equal(
    stripNotebookCitations("הטיפול [1, 2, 3] יעיל מאוד [4-6] במבוגרים [9]."),
    "הטיפול יעיל מאוד במבוגרים."
  );
  assert.equal(
    stripNotebookCitations("מנגנון הפעולה [1] [2] (ראה גם [3, 4]) נחקר ב-[2024] עם ערכי [Hb 8.2 g/dL]."),
    "מנגנון הפעולה (ראה גם) נחקר ב-[2024] עם ערכי [Hb 8.2 g/dL]."
  );
  assert.equal(
    stripNotebookCitations("[1] סעיף ראשון חשוב [7,8]\n[2] סעיף שני [9]"),
    "[1] סעיף ראשון חשוב\n[2] סעיף שני"
  );
  assert.equal(
    stripNotebookCitations('הוא הדגיש "ממצא קריטי [7,8]" והמשיך [1,2].'),
    'הוא הדגיש "ממצא קריטי" והמשיך.'
  );
});

test("buildNotebookLmPrompt enforces concise to-the-point instructions on initial and follow-up turns", () => {
  const { buildNotebookLmPrompt } = require("../medgemma-chat.js");
  const initialQ = buildNotebookLmPrompt({
    contextText: "מקצוע: כבד\nגוף השאלה: ...",
    includeQuestion: true,
    userText: "מה האבחנה?",
    isFollowUp: false,
  });
  assert.match(initialQ, /הנחיית סגנון חובה: ענה בקצרה, בחדות ובתכלסיות/);
  assert.match(initialQ, /שאלת הסטודנט: מה האבחנה\?/);

  const general = buildNotebookLmPrompt({
    contextText: "",
    includeQuestion: false,
    userText: "השווה בין UC ל-Crohn",
    isFollowUp: false,
  });
  assert.match(general, /הנחיית סגנון חובה: ענה בקצרה, בחדות ובתכלסיות/);
  assert.match(general, /השווה בין UC ל-Crohn/);

  const followUp = buildNotebookLmPrompt({
    contextText: "מקצוע: כבד",
    includeQuestion: true,
    userText: "ולמה לא ג?",
    isFollowUp: true,
  });
  assert.match(followUp, /\[תשובה קצרה ותכלסית בבולטים, ללא הקדמות או חזרות\]/);
  assert.match(followUp, /ולמה לא ג\?/);
});

test("getAllowedProviders & sanitizeProvider enforce public vs admin provider policy", () => {
  const { getAllowedProviders, sanitizeProvider } = require("../medgemma-chat.js");

  assert.deepEqual(getAllowedProviders({ allowCloudProviders: false }), ["notebooklm", "ollama"]);
  assert.deepEqual(getAllowedProviders({ allowCloudProviders: true }), [
    "hybrid",
    "gemini",
    "ollama",
    "notebooklm",
  ]);

  assert.equal(sanitizeProvider("hybrid", { allowCloudProviders: false }), "notebooklm");
  assert.equal(sanitizeProvider("gemini", { allowCloudProviders: false }), "notebooklm");
  assert.equal(sanitizeProvider("ollama", { allowCloudProviders: false }), "ollama");
  assert.equal(sanitizeProvider("notebooklm", { allowCloudProviders: false }), "notebooklm");
  assert.equal(sanitizeProvider("unknown", { allowCloudProviders: false }), "notebooklm");

  assert.equal(sanitizeProvider("hybrid", { allowCloudProviders: true }), "hybrid");
  assert.equal(sanitizeProvider("gemini", { allowCloudProviders: true }), "gemini");
});

test("localStorage NLM map (mikbatz2_nlm_map_v1) saves, loads, and normalizes isolated from server", () => {
  const {
    STORAGE_NLM_MAP_KEY,
    loadLocalNlmMap,
    saveLocalNlmMap,
    hasAnyNlmMapping,
  } = require("../medgemma-chat.js");

  assert.equal(STORAGE_NLM_MAP_KEY, "mikbatz2_nlm_map_v1");
  const store = new Map();
  const mockStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
  };

  const empty = loadLocalNlmMap(mockStorage);
  assert.equal(hasAnyNlmMapping(empty), false);
  assert.equal(empty.subjects.hematology.id, "");

  saveLocalNlmMap(
    {
      defaultNotebookId: "nb-default",
      subjects: {
        hematology: { id: "nb-heme", label: "המטולוגיה" },
        gastro: "nb-gi",
      },
    },
    mockStorage
  );

  assert.ok(store.has("mikbatz2_nlm_map_v1"));
  const loaded = loadLocalNlmMap(mockStorage);
  assert.equal(loaded.defaultNotebookId, "nb-default");
  assert.equal(loaded.subjects.hematology.id, "nb-heme");
  assert.equal(loaded.subjects.gastro.id, "nb-gi");
  assert.equal(loaded.subjects.infectious.id, "");
  assert.equal(hasAnyNlmMapping(loaded), true);
});

test("isChromiumDesktopBrowser distinguishes Chromium browsers from Firefox/Safari", () => {
  const { isChromiumDesktopBrowser } = require("../medgemma-chat.js");
  assert.equal(
    isChromiumDesktopBrowser("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36"),
    true
  );
  assert.equal(
    isChromiumDesktopBrowser("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0"),
    true
  );
  assert.equal(
    isChromiumDesktopBrowser("Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 Version/17.0 Safari/605.1.15"),
    false
  );
  assert.equal(
    isChromiumDesktopBrowser("Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:132.0) Gecko/20100101 Firefox/132.0"),
    false
  );
});

test("createExtensionTransport handles PING, NLM_STATUS, NLM_ASK, and NLM_AUTH errors via postMessage", async () => {
  const { createExtensionTransport } = require("../medgemma-chat.js");
  const listeners = new Set();
  const mockWin = {
    location: { origin: "https://tp4441.github.io" },
    addEventListener(type, fn) {
      if (type === "message") listeners.add(fn);
    },
    removeEventListener(type, fn) {
      if (type === "message") listeners.delete(fn);
    },
    postMessage(msg) {
      if (msg?.source !== "dr-hatul-site") return;
      queueMicrotask(() => {
        let reply;
        if (msg.action === "PING") {
          reply = { ok: true, data: { version: "1.0.0", capabilities: ["notebooklm", "ollama"] } };
        } else if (msg.action === "NLM_STATUS") {
          reply = {
            ok: true,
            data: { authenticated: true, notebooks: [{ id: "nb1", title: "המטולוגיה", sourcesCount: 12 }] },
          };
        } else if (msg.action === "NLM_ASK" && msg.payload.notebookId === "nb-auth-fail") {
          reply = { ok: false, errorCode: "NLM_AUTH", error: "יש להתחבר מחדש" };
        } else if (msg.action === "NLM_ASK") {
          reply = { ok: true, data: { ok: true, answer: "תשובה קצרה מהמחברת", conversationId: "c123", citations: [] } };
        }
        for (const fn of [...listeners]) {
          fn({
            source: mockWin,
            origin: "https://tp4441.github.io",
            data: { source: "dr-hatul-extension", type: "RESPONSE", requestId: msg.requestId, ...reply },
          });
        }
      });
    },
  };
  const mockDoc = { documentElement: { dataset: { drHatulBridge: "1" } } };
  const transport = createExtensionTransport({ win: mockWin, doc: mockDoc });

  assert.equal(transport.isFlagPresent(), true);
  const ping = await transport.ping(500);
  assert.equal(ping.ok, true);
  assert.equal(ping.version, "1.0.0");

  const status = await transport.request("NLM_STATUS");
  assert.equal(status.authenticated, true);
  assert.equal(status.notebooks.length, 1);

  const ans = await transport.request("NLM_ASK", { notebookId: "nb1", prompt: "שאלה" });
  assert.equal(ans.answer, "תשובה קצרה מהמחברת");
  assert.equal(ans.conversationId, "c123");

  await assert.rejects(
    () => transport.request("NLM_ASK", { notebookId: "nb-auth-fail", prompt: "שאלה" }),
    (err) => err.errorCode === "NLM_AUTH"
  );
});

test("extension/content.js origin allowlist rejects unauthorized origins", () => {
  const vm = require("node:vm");
  const contentCode = fs.readFileSync(path.join(__dirname, "..", "extension", "content.js"), "utf8");
  const posted = [];
  let messageHandler = null;
  const mockChrome = {
    runtime: {
      lastError: null,
      sendMessage: (_msg, cb) => cb({ ok: true, data: { version: "1.0.0" } }),
      connect: () => ({
        onMessage: { addListener: () => {} },
        onDisconnect: { addListener: () => {} },
        postMessage: () => {},
        disconnect: () => {},
      }),
    },
  };
  const sandbox = {
    URL,
    Set,
    Map,
    chrome: mockChrome,
    document: { documentElement: { dataset: {} } },
    window: {
      addEventListener: (type, fn) => {
        if (type === "message") messageHandler = fn;
      },
      postMessage: (data, origin) => posted.push({ data, origin }),
    },
    module: { exports: {} },
  };
  vm.runInNewContext(contentCode, sandbox);
  assert.equal(sandbox.document.documentElement.dataset.drHatulBridge, "1");

  const { isAllowedOrigin } = sandbox.module.exports;
  assert.equal(isAllowedOrigin("https://tp4441.github.io"), true);
  assert.equal(isAllowedOrigin("http://127.0.0.1:8765"), true);
  assert.equal(isAllowedOrigin("http://localhost:3000"), true);
  assert.equal(isAllowedOrigin("https://evil.example.com"), false);
  assert.equal(isAllowedOrigin("https://tp4441.github.io.evil.com"), false);
  assert.equal(isAllowedOrigin("null"), false);

  // Simulate unauthorized postMessage -> ignored completely
  messageHandler({
    source: sandbox.window,
    origin: "https://evil.example.com",
    data: { source: "dr-hatul-site", requestId: "bad1", action: "PING" },
  });
  assert.equal(posted.length, 0);

  // Simulate authorized postMessage -> replied
  messageHandler({
    source: sandbox.window,
    origin: "https://tp4441.github.io",
    data: { source: "dr-hatul-site", requestId: "ok1", action: "PING" },
  });
  assert.equal(posted.length, 1);
  assert.equal(posted[0].data.requestId, "ok1");
});

test("free ZIP distribution, extension URL detection, and semver update check", () => {
  const mod = require("../medgemma-chat.js");
  assert.equal(mod.DR_HATUL_EXPECTED_EXT_VERSION, "1.1.0");
  assert.equal(mod.DR_HATUL_EXTENSION_URL, "downloads/dr-hatul-extension-v1.1.0.zip");
  assert.equal(mod.DR_HATUL_INSTALL_GUIDE_URL, "install-extension.html");

  const rootDir = path.resolve(__dirname, "..");
  const distZip = path.join(rootDir, "dist", "dr-hatul-extension-v1.1.0.zip");
  const siteZip = path.join(rootDir, mod.DR_HATUL_EXTENSION_URL);
  const guideHtml = path.join(rootDir, mod.DR_HATUL_INSTALL_GUIDE_URL);
  assert.ok(fs.existsSync(siteZip), "Missing public download ZIP in downloads/");
  assert.ok(fs.existsSync(guideHtml), "Missing install-extension.html");
  // dist/ is a local, untracked build folder: compare only where it exists.
  if (fs.existsSync(distZip)) assert.equal(fs.statSync(siteZip).size, fs.statSync(distZip).size);

  assert.equal(mod.getExtensionsPageUrl("Mozilla/5.0 Chrome/130.0.0.0"), "chrome://extensions");
  assert.equal(mod.getExtensionsPageUrl("Mozilla/5.0 Chrome/130.0.0.0 Edg/130.0.0.0"), "edge://extensions");
  assert.equal(mod.getExtensionsPageUrl("Mozilla/5.0 Chrome/130.0.0.0 OPR/114.0.0.0"), "opera://extensions");
  assert.equal(mod.getExtensionsPageUrl("Mozilla/5.0 Brave/1.70 Chrome/130.0.0.0"), "brave://extensions");

  assert.equal(mod.compareSemver("1.0.0", "1.0.0"), 0);
  assert.equal(mod.compareSemver("0.9.9", "1.0.0"), -1);
  assert.equal(mod.compareSemver("1.0.0", "1.0.1"), -1);
  assert.equal(mod.compareSemver("1.2.0", "1.1.9"), 1);

  assert.equal(mod.isExtensionOutdated("0.9.5", "1.0.0"), true);
  assert.equal(mod.isExtensionOutdated("1.0.0", "1.0.0"), false);
  assert.equal(mod.isExtensionOutdated("1.1.0", "1.0.0"), false);
  assert.equal(mod.isExtensionOutdated("", "1.0.0"), false);
  assert.equal(mod.isExtensionOutdated("dev", "1.0.0"), false);
});

test("detectTaskSkill routes flashcard creation and refinement requests to TASK_SKILLS.flashcard", () => {
  const s1 = skills.detectTaskSkill({
    isGeneral: false,
    isRevealed: true,
    hintMode: false,
    userText: "צור כרטיסייה מהשאלה הזו",
  });
  assert.equal(s1.id, "flashcard");

  const s2 = skills.detectTaskSkill({
    isGeneral: false,
    isRevealed: true,
    hintMode: false,
    isFollowUp: true,
    userText: "הטעות שלי הייתה בזיהוי ולא בטיפול — שנה לכרטיסייה על אבחון",
  });
  assert.equal(s2.id, "flashcard");

  const s3 = skills.detectTaskSkill({
    isGeneral: true,
    userText: "צור כרטיסיית לימוד על SBP",
  });
  assert.equal(s3.id, "flashcard");

  const s4 = skills.detectTaskSkill({
    isGeneral: false,
    isRevealed: false,
    hintMode: true,
    userText: "צור כרטיסייה על העיקרון כאן",
  });
  assert.equal(s4.id, "flashcard");
  assert.match(s4.prompt, /SPOILER GUARD/);
});

test("parseFlashcardBlock helper extracts Dr. Cat flashcard blocks cleanly", () => {
  const chat = require("../medgemma-chat.js");
  const sample = "הסבר קצר\n:::flashcard\nfocus: אנמיה המוליטית\nfront: מהו שילוש ההמוליזה?\nback: LDH גבוה, בילירובין בלתי ישיר גבוה, הפטוגלובין נמוך.\npearl: LDH↑ + IB↑ + Hapto↓\n:::";
  const parsed = chat.parseFlashcardBlock(sample);
  assert.equal(parsed.isIncomplete, false);
  assert.equal(parsed.card.front, "מהו שילוש ההמוליזה?");
  assert.equal(parsed.card.pearl, "LDH↑ + IB↑ + Hapto↓");
  assert.equal(parsed.cleanText, "הסבר קצר");
});

test("buildNotebookLmPrompt uses :::flashcard format instructions when isFlashcardRequest is true", () => {
  const { buildNotebookLmPrompt } = require("../medgemma-chat.js");
  const initialFc = buildNotebookLmPrompt({
    contextText: "מקצוע: המטולוגיה\nגוף השאלה: ...",
    includeQuestion: true,
    userText: "צור כרטיסייה ממוקדת",
    isFollowUp: false,
    isFlashcardRequest: true,
  });
  assert.match(initialFc, /:::flashcard/);
  assert.match(initialFc, /front:/);
  assert.match(initialFc, /back:/);
  assert.doesNotMatch(initialFc, /3–5 נקודות ממוקדות/);

  const followUpFc = buildNotebookLmPrompt({
    contextText: "מקצוע: המטולוגיה",
    includeQuestion: true,
    userText: "חדד את הכרטיסייה",
    isFollowUp: true,
    isFlashcardRequest: true,
  });
  assert.match(followUpFc, /:::flashcard/);
  assert.match(followUpFc, /חדד את הכרטיסייה/);
});

test("evaluateReadiness checks installation, auth, notebook mapping, and provider states", () => {
  const { evaluateReadiness } = require("../medgemma-chat.js");

  assert.equal(evaluateReadiness({ available: false, provider: "notebooklm" }).reason, "unavailable");

  const noExt = evaluateReadiness({
    available: true,
    provider: "notebooklm",
    extInstalled: false,
    nlmTransport: "none",
  });
  assert.equal(noExt.ok, false);
  assert.equal(noExt.reason, "no-extension");

  const noAuth = evaluateReadiness({
    available: true,
    provider: "notebooklm",
    extInstalled: true,
    nlmTransport: "extension",
    nlmAuthenticated: false,
  });
  assert.equal(noAuth.ok, false);
  assert.equal(noAuth.reason, "not-authenticated");

  const noNb = evaluateReadiness({
    available: true,
    provider: "notebooklm",
    extInstalled: true,
    nlmTransport: "extension",
    nlmAuthenticated: true,
    nlmNotebookId: "",
  });
  assert.equal(noNb.ok, false);
  assert.equal(noNb.reason, "no-notebook");

  const readyNlm = evaluateReadiness({
    available: true,
    provider: "notebooklm",
    extInstalled: true,
    extVersion: "1.0.0",
    nlmTransport: "extension",
    nlmAuthenticated: true,
    nlmNotebookId: "nb-hema",
  });
  assert.equal(readyNlm.ok, true);
  assert.equal(readyNlm.reason, "ready");
  assert.equal(readyNlm.notebookId, "nb-hema");
  assert.equal(readyNlm.outdated, true);

  assert.equal(
    evaluateReadiness({ available: true, provider: "ollama", ollamaStatus: "offline" }).reason,
    "ollama-offline"
  );
  assert.equal(
    evaluateReadiness({ available: true, provider: "ollama", ollamaStatus: "connected", ollamaVia: "extension" }).ok,
    true
  );

  assert.equal(
    evaluateReadiness({
      available: true,
      provider: "gemini",
      permissions: { allowCloudProviders: true },
      hasGeminiKey: false,
    }).reason,
    "no-gemini-key"
  );
  assert.equal(
    evaluateReadiness({
      available: true,
      provider: "gemini",
      permissions: { allowCloudProviders: true },
      hasGeminiKey: true,
    }).ok,
    true
  );

  assert.equal(
    evaluateReadiness({
      available: true,
      provider: "hybrid",
      permissions: { allowCloudProviders: true },
      hasGeminiKey: false,
      ollamaStatus: "offline",
    }).reason,
    "hybrid-offline"
  );
  assert.equal(
    evaluateReadiness({
      available: true,
      provider: "hybrid",
      permissions: { allowCloudProviders: true },
      hasGeminiKey: true,
      ollamaStatus: "offline",
    }).ok,
    true
  );
});

test("skills.detectSubjectSkill lets the declared subject win over topic keywords", () => {
  const cases = [
    [{ subject: "כבד" }, "דלקת כבד חריפה", "hepatology"],
    [{ subject: "כבד" }, "דלקת כבד אוטואימונית", "hepatology"],
    [{ subject: "כבד" }, "דלקת כבד נגיפית", "hepatology"],
    [{ subject: "עיכול" }, "מחלת מעי דלקתית IBD", "gastro"],
    [{ subject: "עיכול" }, "אנטיביוטיקה", "gastro"],
    [{ subject: "פתולוגיה", baseSubject: "כבד" }, "דלקת כבד", "pathology"],
    [{ subject: "אישיות", baseSubject: "עיכול" }, "דלקת", "gastro"],
    [{ subject: "אישיות" }, "שחמת", "hepatology"],
  ];
  cases.forEach(([q, topic, expected]) => {
    assert.equal(skills.detectSubjectSkill(q, topic).id, expected, `${q.subject} + ${topic}`);
  });
  assert.equal(skills.detectSubjectSkill(null, "", "מה הטיפול באנמיה?").id, "hematology");
});

test("every subtopic in Cluster-2-Topics.json routes to its own subject", () => {
  const { taxonomy } = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "Cluster-2-Topics.json"), "utf8"));
  const expected = {
    המטולוגיה: "hematology",
    זיהומיות: "infectious",
    כבד: "hepatology",
    עיכול: "gastro",
    פתולוגיה: "pathology",
  };
  Object.entries(expected).forEach(([subject, id]) => {
    assert.ok(taxonomy[subject]?.length, `taxonomy has ${subject}`);
    taxonomy[subject].forEach((topic) => {
      assert.equal(skills.detectSubjectSkill({ subject }, topic).id, id, `${subject} + ${topic}`);
    });
  });
});

test("createExtensionTransport().streamNotebookLm handles streaming, background conv, abort, and errors", async () => {
  const { createExtensionTransport } = require("../medgemma-chat.js");
  const listeners = new Set();
  const sent = [];
  let mode = "ok";
  const emitFromExt = (data) => {
    for (const fn of [...listeners]) {
      fn({
        source: mockWin,
        origin: "https://tp4441.github.io",
        data: { source: "dr-hatul-extension", ...data },
      });
    }
  };
  const mockWin = {
    location: { origin: "https://tp4441.github.io" },
    addEventListener(type, fn) {
      if (type === "message") listeners.add(fn);
    },
    removeEventListener(type, fn) {
      if (type === "message") listeners.delete(fn);
    },
    postMessage(msg) {
      sent.push(msg);
      if (msg?.action !== "NLM_ASK_STREAM") return;
      const reqId = msg.requestId;
      if (mode === "ok") {
        queueMicrotask(() => {
          emitFromExt({ type: "NLM_STREAM_STATUS", requestId: reqId, statusText: "מנסה שוב..." });
          emitFromExt({ type: "NLM_STREAM_THINKING", requestId: reqId });
          emitFromExt({ type: "NLM_STREAM_CHUNK", requestId: reqId, text: "חלק 1", citations: [] });
          emitFromExt({
            type: "NLM_STREAM_CHUNK",
            requestId: reqId,
            text: "תשובה מלאה [1]",
            citations: [{ citationNumber: 1, sourceId: "src-1", citedText: "ציטוט" }],
          });
          emitFromExt({
            type: "NLM_STREAM_DONE",
            requestId: reqId,
            answer: "תשובה מלאה [1]",
            citations: [{ citationNumber: 1, sourceId: "src-1", citedText: "ציטוט" }],
            conversationId: "",
            notebookId: "nb-1",
          });
        });
      } else if (mode === "error") {
        queueMicrotask(() => {
          emitFromExt({
            type: "NLM_STREAM_ERROR",
            requestId: reqId,
            error: "נדרשת התחברות",
            errorCode: "NLM_AUTH",
          });
        });
      }
    },
  };
  const transport = createExtensionTransport({
    win: mockWin,
    doc: { documentElement: { dataset: { drHatulBridge: "1" } } },
  });

  // 1) Streaming + background conv after resolve
  const trace = [];
  let bgConv = "";
  const res = await transport.streamNotebookLm(
    { notebookId: "nb-1", prompt: "שאלה" },
    {
      onStatus: (s) => trace.push(`status:${s}`),
      onThinking: () => trace.push("thinking"),
      onAnswer: (t) => trace.push(`answer:${t}`),
      onConversationId: (cid) => {
        bgConv = cid;
        trace.push(`conv:${cid}`);
      },
    }
  );
  assert.equal(res.answer, "תשובה מלאה [1]");
  assert.equal(res.conversationId, "");
  const streamReqId = sent.find((m) => m.action === "NLM_ASK_STREAM").requestId;
  // Simulate late background conv & end after Promise already resolved
  emitFromExt({ type: "NLM_STREAM_CONV", requestId: streamReqId, conversationId: "conv-late-7", notebookId: "nb-1" });
  emitFromExt({ type: "NLM_STREAM_ERROR", requestId: streamReqId, error: "drain glitch" });
  emitFromExt({ type: "NLM_STREAM_END", requestId: streamReqId });
  assert.equal(bgConv, "conv-late-7");
  assert.deepEqual(trace, [
    "status:מנסה שוב...",
    "thinking",
    "answer:חלק 1",
    "answer:תשובה מלאה [1]",
    "conv:conv-late-7",
  ]);
  assert.equal(listeners.size, 0, "passive listener should clean up after NLM_STREAM_END");

  // 2) Abort mid-stream -> sends NLM_ABORT and rejects AbortError
  mode = "hang";
  const ac = new AbortController();
  const abortPromise = transport.streamNotebookLm({ notebookId: "nb-1", prompt: "שאלה" }, {}, ac.signal);
  ac.abort();
  await assert.rejects(() => abortPromise, (err) => err.name === "AbortError");
  assert.equal(sent.some((m) => m.action === "NLM_ABORT"), true);

  // 3) Mid-stream NLM_AUTH error
  mode = "error";
  await assert.rejects(
    () => transport.streamNotebookLm({ notebookId: "nb-1", prompt: "שאלה" }, {}),
    (err) => err.errorCode === "NLM_AUTH"
  );
});

test("extension/content.js allows NLM_ASK_STREAM/NLM_ABORT only from authorized origins and suppresses post-done errors", () => {
  const vm = require("node:vm");
  const contentCode = fs.readFileSync(path.join(__dirname, "..", "extension", "content.js"), "utf8");
  const posted = [];
  const portSent = [];
  let messageHandler = null;
  let portOnMsg = null;
  let portOnDisconnect = null;
  let disconnected = false;
  const mockChrome = {
    runtime: {
      lastError: null,
      sendMessage: (_msg, cb) => cb({ ok: true }),
      connect: ({ name }) => {
        assert.equal(name, "dr-hatul-nlm-stream");
        return {
          onMessage: { addListener: (fn) => { portOnMsg = fn; } },
          onDisconnect: { addListener: (fn) => { portOnDisconnect = fn; } },
          postMessage: (m) => portSent.push(m),
          disconnect: () => {
            disconnected = true;
            if (portOnDisconnect) portOnDisconnect();
          },
        };
      },
    },
  };
  const sandbox = {
    URL,
    Set,
    Map,
    chrome: mockChrome,
    document: { documentElement: { dataset: {} } },
    window: {
      addEventListener: (type, fn) => {
        if (type === "message") messageHandler = fn;
      },
      postMessage: (data, origin) => posted.push({ data, origin }),
    },
    module: { exports: {} },
  };
  vm.runInNewContext(contentCode, sandbox);
  assert.equal(sandbox.module.exports.ALLOWED_ACTIONS.has("NLM_ASK_STREAM"), true);
  assert.equal(sandbox.module.exports.ALLOWED_ACTIONS.has("NLM_ABORT"), true);

  // Unauthorized origin blocked
  messageHandler({
    source: sandbox.window,
    origin: "https://evil.example.com",
    data: { source: "dr-hatul-site", requestId: "s-bad", action: "NLM_ASK_STREAM", payload: {} },
  });
  assert.equal(portSent.length, 0);

  // Authorized stream relays events and ignores post-done error
  messageHandler({
    source: sandbox.window,
    origin: "https://tp4441.github.io",
    data: { source: "dr-hatul-site", requestId: "s-ok", action: "NLM_ASK_STREAM", payload: { notebookId: "nb1" } },
  });
  assert.equal(portSent[0].action, "NLM_ASK_STREAM");
  portOnMsg({ type: "status", statusText: "retrying" });
  portOnMsg({ type: "thinking" });
  portOnMsg({ type: "chunk", text: "שלום", citations: [] });
  portOnMsg({ type: "done", answer: "שלום עולם", citations: [], conversationId: "", notebookId: "nb1" });
  portOnMsg({ type: "error", error: "late drain failure", errorCode: "NLM_RATE_LIMIT" });
  portOnMsg({ type: "conv", conversationId: "conv-42", notebookId: "nb1" });
  portOnMsg({ type: "stream_end" });
  assert.equal(disconnected, true);
  assert.deepEqual(
    posted.map((p) => p.data.type),
    ["NLM_STREAM_STATUS", "NLM_STREAM_THINKING", "NLM_STREAM_CHUNK", "NLM_STREAM_DONE", "NLM_STREAM_CONV", "NLM_STREAM_END"]
  );

  // Authorized abort closes active port
  disconnected = false;
  messageHandler({
    source: sandbox.window,
    origin: "https://tp4441.github.io",
    data: { source: "dr-hatul-site", requestId: "s-abort", action: "NLM_ASK_STREAM", payload: { notebookId: "nb1" } },
  });
  messageHandler({
    source: sandbox.window,
    origin: "https://tp4441.github.io",
    data: { source: "dr-hatul-site", requestId: "s-abort", action: "NLM_ABORT" },
  });
  assert.equal(portSent.some((m) => m.action === "NLM_ABORT" && m.requestId === "s-abort"), true);
  assert.equal(disconnected, true);
});

test("resolveEffectiveNotebookId prefers a manual choice and can ignore the free-chat one", () => {
  const { resolveEffectiveNotebookId } = require("../medgemma-chat.js");
  const map = { defaultNotebookId: "nb-default", subjects: { hepatology: { id: "nb-liver" } } };
  const liver = { id: "hepatology" };

  assert.equal(
    resolveEffectiveNotebookId({ threadKey: "q1", subjectSkill: liver, manualNotebookByThread: { q1: "nb-manual" }, map }),
    "nb-manual"
  );
  assert.equal(
    resolveEffectiveNotebookId({ threadKey: "q2", subjectSkill: liver, manualNotebookByThread: { q1: "nb-manual" }, map }),
    "nb-liver"
  );

  const general = { threadKey: "__general__", subjectSkill: liver, map, ignoreManualNotebook: true };
  assert.equal(
    resolveEffectiveNotebookId({ ...general, manualNotebookByThread: { __general__: "nb-old" } }),
    "nb-liver"
  );
  assert.equal(
    resolveEffectiveNotebookId({
      ...general,
      manualNotebookByThread: { __general__: "nb-old", "__general__:hepatology": "nb-picked" },
    }),
    "nb-picked"
  );
  assert.equal(resolveEffectiveNotebookId({ threadKey: "q3", subjectSkill: { id: "pathology" }, map }), "nb-default");
  assert.equal(resolveEffectiveNotebookId({ threadKey: "q3", subjectSkill: { id: "pathology" }, map: { subjects: {} } }), "");
});

test("stripTextForTts cleans markdown, citations, emojis, URLs, and flashcard blocks while preserving Hebrew and English medical terms", () => {
  const { stripTextForTts } = require("../medgemma-chat.js");
  const raw = [
    "### 🩺 שורה תחתונה",
    "מדובר ב-**Hemolytic Anemia** עם `Hb 7.2 g/dL` [1, 2].",
    "- עלייה ב-LDH וירידה בהפטוגלובין.",
    "פרטים נוספים: https://example.com/ref",
    ":::flashcard\n{\"front\":\"q\",\"back\":\"a\"}\n:::",
  ].join("\n");
  const cleaned = stripTextForTts(raw);
  assert.match(cleaned, /שורה תחתונה/);
  assert.match(cleaned, /Hemolytic Anemia/);
  assert.match(cleaned, /Hb 7\.2 g\/dL/);
  assert.match(cleaned, /LDH/);
  assert.doesNotMatch(cleaned, /###|[*`]|\[1, 2\]|https:\/\/|flashcard|🩺/i);
});

test("splitTextForTtsChunks keeps short text intact and splits long text cleanly", () => {
  const { splitTextForTtsChunks } = require("../medgemma-chat.js");
  assert.deepEqual(splitTextForTtsChunks("שלום עולם.", 120), ["שלום עולם."]);

  const multi = "משפט ראשון קצר יחסית. משפט שני גם קצר יחסית. משפט שלישי שממשיך את ההסבר הרפואי. משפט רביעי לסיום ההסבר הקליני.";
  const chunks = splitTextForTtsChunks(multi, 80);
  assert.ok(chunks.length >= 2);
  chunks.forEach((c) => assert.ok(c.length <= 80));
  assert.equal(chunks.join(" "), multi);

  const runOn = "מילה ".repeat(50).trim();
  const runOnChunks = splitTextForTtsChunks(runOn, 80);
  assert.ok(runOnChunks.length >= 3);
  runOnChunks.forEach((c) => assert.ok(c.length <= 80));
});

test("buildGeminiTtsRequestPayload builds valid Gemini 3.8 TTS request and guards invalid voices", () => {
  const { buildGeminiTtsRequestPayload, TTS_GEMINI_MODEL } = require("../medgemma-chat.js");
  assert.equal(TTS_GEMINI_MODEL, "gemini-3.8-flash-lite-tts");
  const payload = buildGeminiTtsRequestPayload({
    text: "שלום דוקטור חתול",
    voiceName: "Aoede",
  });
  assert.deepEqual(payload.generationConfig.responseModalities, ["AUDIO"]);
  assert.equal(payload.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName, "Aoede");
  assert.equal(payload.contents[0].parts[0].text, "שלום דוקטור חתול");
  assert.ok(payload.contents[0].parts[0].speechMetadata.style.length > 0);

  const fallback = buildGeminiTtsRequestPayload({ text: "בדיקה", voiceName: "UnknownVoice" });
  assert.equal(fallback.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName, "Kore");
});

test("extractGeminiTtsAudio returns audio/wav directly and wraps raw L16 PCM in a valid WAV header", () => {
  const { extractGeminiTtsAudio } = require("../medgemma-chat.js");
  const wavSample = Buffer.from("RIFFfakewavdata").toString("base64");
  const direct = extractGeminiTtsAudio({
    candidates: [{ content: { parts: [{ inlineData: { mimeType: "audio/wav", data: wavSample } }] } }],
  });
  assert.equal(direct.mimeType, "audio/wav");
  assert.equal(Buffer.from(direct.bytes).toString("utf8"), "RIFFfakewavdata");

  const pcmSample = Buffer.alloc(8).toString("base64");
  const wrapped = extractGeminiTtsAudio({
    candidates: [{ content: { parts: [{ inlineData: { mimeType: "audio/L16;rate=24000", data: pcmSample } }] } }],
  });
  assert.equal(wrapped.mimeType, "audio/wav");
  assert.equal(wrapped.bytes.byteLength, 52);
  assert.equal(Buffer.from(wrapped.bytes.slice(0, 4)).toString("ascii"), "RIFF");
  assert.equal(Buffer.from(wrapped.bytes.slice(8, 12)).toString("ascii"), "WAVE");
});

test("resolveTtsPlan restricts TTS to admins and falls back from Gemini to local BlueTTS", () => {
  const { resolveTtsPlan } = require("../medgemma-chat.js");
  assert.deepEqual(
    resolveTtsPlan({ allowCloudProviders: false, preferredEngine: "hybrid", hasGeminiKey: true, now: 1000 }),
    []
  );
  assert.deepEqual(
    resolveTtsPlan({ allowCloudProviders: true, preferredEngine: "hybrid", hasGeminiKey: true, geminiCooldownUntil: 0, now: 1000 }),
    ["gemini", "local"]
  );
  assert.deepEqual(
    resolveTtsPlan({ allowCloudProviders: true, preferredEngine: "hybrid", hasGeminiKey: true, geminiCooldownUntil: 5000, now: 1000 }),
    ["local"]
  );
  assert.deepEqual(
    resolveTtsPlan({ allowCloudProviders: true, preferredEngine: "hybrid", hasGeminiKey: false, now: 1000 }),
    ["local"]
  );
  assert.deepEqual(
    resolveTtsPlan({ allowCloudProviders: true, preferredEngine: "local", hasGeminiKey: true, now: 1000 }),
    ["local"]
  );
  assert.deepEqual(
    resolveTtsPlan({ allowCloudProviders: true, preferredEngine: "gemini", hasGeminiKey: false, now: 1000 }),
    []
  );
});

test("TTS rate helpers clamp to 1-2.5x, snap to 0.05 steps, format cleanly, and cycle presets", () => {
  const {
    TTS_MIN_RATE,
    TTS_MAX_RATE,
    TTS_RATE_STEP,
    TTS_RATE_PRESETS,
    normalizeTtsRate,
    formatTtsRate,
    getNextTtsRatePreset,
  } = require("../medgemma-chat.js");

  assert.equal(TTS_MIN_RATE, 1);
  assert.equal(TTS_MAX_RATE, 2.5);
  assert.equal(TTS_RATE_STEP, 0.05);
  assert.deepEqual(TTS_RATE_PRESETS, [1, 1.25, 1.5, 1.75, 2, 2.25, 2.5]);

  assert.equal(normalizeTtsRate(undefined), 1);
  assert.equal(normalizeTtsRate(NaN), 1);
  assert.equal(normalizeTtsRate(-2), 1);
  assert.equal(normalizeTtsRate(0.9), 1);
  assert.equal(normalizeTtsRate(1.15), 1.15);
  assert.equal(normalizeTtsRate(1.23), 1.25);
  assert.equal(normalizeTtsRate(1.3000000000000003), 1.3);
  assert.equal(normalizeTtsRate(2.5), 2.5);
  assert.equal(normalizeTtsRate(3.4), 2.5);

  assert.equal(formatTtsRate(1), "1.0x");
  assert.equal(formatTtsRate(1, { compact: true }), "1x");
  assert.equal(formatTtsRate(1.25), "1.25x");
  assert.equal(formatTtsRate(2), "2.0x");
  assert.equal(formatTtsRate(2, { compact: true }), "2x");
  assert.equal(formatTtsRate(2.5), "2.5x");

  assert.equal(getNextTtsRatePreset(1), 1.25);
  assert.equal(getNextTtsRatePreset(1.4), 1.5);
  assert.equal(getNextTtsRatePreset(2.25), 2.5);
  assert.equal(getNextTtsRatePreset(2.5), 1);
  assert.equal(getNextTtsRatePreset(0.9), 1.25);
  assert.equal(getNextTtsRatePreset(3), 1);
});
