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
