(() => {
  "use strict";

  const EXT_VERSION = "1.1.0";
  const NLM_BASE_URL = "https://notebook.google.com";
  const NLM_BATCH_URL = `${NLM_BASE_URL}/_/LabsTailwindUi/data/batchexecute`;
  const NLM_QUERY_URL = `${NLM_BASE_URL}/_/LabsTailwindUi/data/google.internal.labs.tailwind.orchestration.v1.LabsTailwindOrchestrationService/GenerateFreeFormStreamed`;
  const DEFAULT_BL = "boq_labs-tailwind-frontend_20260801.00_p0";
  const OLLAMA_BASE_URL = "http://127.0.0.1:11434";

  const RPC = {
    LIST_NOTEBOOKS: "wXbhsf",
    GET_NOTEBOOK: "rLM1Ne",
    GET_LAST_CONVERSATION_ID: "hPTbtc",
    DELETE_CONVERSATION: "J7Gthc",
  };

  const TEMPLATE_BLOCK = [2, null, null, [1, null, null, null, null, null, null, null, null, null, [1]]];
  const TOKEN_TTL_MS = 10 * 60 * 1000;
  const SOURCE_CACHE_TTL_MS = 10 * 60 * 1000;
  const MAX_SOURCE_CACHE_ENTRIES = 30;
  const DRAIN_TIMEOUT_MS = 12 * 1000;
  const SESSION_TOKENS_KEY = "nlm_tokens_v1";
  const SESSION_SOURCES_KEY = "nlm_sources_v1";

  let reqIdCounter = 100000;
  let cachedTokens = null; // { csrf, sessionId, bl, fetchedAt }
  const sourceCache = new Map(); // notebookId -> { ids, expiresAt }
  let sourceCacheLoaded = false;

  function getSessionStorage() {
    if (typeof chrome !== "undefined" && chrome?.storage?.session) {
      return chrome.storage.session;
    }
    return null;
  }

  async function sessionGet(key) {
    const store = getSessionStorage();
    if (!store) return undefined;
    try {
      const res = await store.get(key);
      return res ? res[key] : undefined;
    } catch {
      return undefined;
    }
  }

  async function sessionSet(key, value) {
    const store = getSessionStorage();
    if (!store) return;
    try {
      await store.set({ [key]: value });
    } catch {}
  }

  async function sessionRemove(key) {
    const store = getSessionStorage();
    if (!store) return;
    try {
      await store.remove(key);
    } catch {}
  }

  async function clearTokensCache() {
    cachedTokens = null;
    await sessionRemove(SESSION_TOKENS_KEY);
  }

  async function ensureSourceCacheLoaded() {
    if (sourceCacheLoaded) return;
    sourceCacheLoaded = true;
    const raw = await sessionGet(SESSION_SOURCES_KEY);
    if (!raw || typeof raw !== "object") return;
    const now = Date.now();
    const entries = Object.entries(raw)
      .filter(([, val]) => val && Array.isArray(val.ids) && Number(val.expiresAt) > now)
      .sort((a, b) => Number(b[1].expiresAt) - Number(a[1].expiresAt))
      .slice(0, MAX_SOURCE_CACHE_ENTRIES);
    for (const [nbId, val] of entries) {
      sourceCache.set(nbId, { ids: val.ids.map(String), expiresAt: Number(val.expiresAt) });
    }
  }

  async function persistSourceCache() {
    const now = Date.now();
    for (const [nbId, entry] of sourceCache.entries()) {
      if (!entry || entry.expiresAt <= now) sourceCache.delete(nbId);
    }
    while (sourceCache.size > MAX_SOURCE_CACHE_ENTRIES) {
      let oldestKey = "";
      let oldestExp = Infinity;
      for (const [nbId, entry] of sourceCache.entries()) {
        if (entry.expiresAt < oldestExp) {
          oldestExp = entry.expiresAt;
          oldestKey = nbId;
        }
      }
      if (!oldestKey) break;
      sourceCache.delete(oldestKey);
    }
    const serialized = {};
    for (const [nbId, entry] of sourceCache.entries()) {
      serialized[nbId] = { ids: entry.ids, expiresAt: entry.expiresAt };
    }
    await sessionSet(SESSION_SOURCES_KEY, serialized);
  }

  function resetMemoryCachesForTest() {
    cachedTokens = null;
    sourceCache.clear();
    sourceCacheLoaded = false;
  }

  function nextReqId() {
    reqIdCounter += 100000;
    if (reqIdCounter > 9999999) reqIdCounter = 100000;
    return String(reqIdCounter);
  }

  function stripAntiXssi(text) {
    const src = String(text || "");
    if (src.startsWith(")]}'\n")) return src.slice(5);
    if (src.startsWith(")]}'\r\n")) return src.slice(6);
    if (src.startsWith(")]}'")) return src.slice(4);
    return src;
  }

  function extractWizField(html, fieldName) {
    const escaped = fieldName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const patterns = [
      new RegExp(`"${escaped}"\\s*:\\s*"([^"]*)"`),
      new RegExp(`'${escaped}'\\s*:\\s*'([^']*)'`),
    ];
    for (const re of patterns) {
      const m = String(html || "").match(re);
      if (m) return m[1];
    }
    return "";
  }

  function extractBlFromHtml(html) {
    const cfb = extractWizField(html, "cfb2h");
    if (cfb && cfb.startsWith("boq_labs-tailwind-frontend_")) return cfb;
    const m = String(html || "").match(/boq_labs-tailwind-frontend_[0-9A-Za-z._-]+/);
    return m ? m[0] : "";
  }

  function makeAuthError(msg = "יש להתחבר לחשבון Google ב-notebook.google.com בלשונית זו.") {
    const err = new Error(msg);
    err.errorCode = "NLM_AUTH";
    return err;
  }

  async function fetchNlmTokens(forceRefresh = false) {
    const now = Date.now();
    if (!forceRefresh) {
      if (cachedTokens && now - cachedTokens.fetchedAt < TOKEN_TTL_MS) {
        return cachedTokens;
      }
      const stored = await sessionGet(SESSION_TOKENS_KEY);
      if (stored && stored.csrf && now - Number(stored.fetchedAt || 0) < TOKEN_TTL_MS) {
        cachedTokens = {
          csrf: String(stored.csrf),
          sessionId: String(stored.sessionId || ""),
          bl: String(stored.bl || DEFAULT_BL),
          fetchedAt: Number(stored.fetchedAt),
        };
        return cachedTokens;
      }
    }

    const res = await fetch(`${NLM_BASE_URL}/`, {
      method: "GET",
      credentials: "include",
      redirect: "follow",
      cache: "no-store",
    }).catch(async (err) => {
      await clearTokensCache();
      const wrapped = new Error(
        "נכשל החיבור ל-notebook.google.com (חסימת CORS/הפניה או הרשאת אתר בתוסף). ודא שהתוסף מעודכן, ש-Site access מאופשר ל-notebook.google.com ושאתה מחובר באותו פרופיל דפדפן."
      );
      wrapped.errorCode = "NLM_NETWORK";
      wrapped.cause = err;
      throw wrapped;
    });

    if (res.url && res.url.includes("accounts.google.com")) {
      await clearTokensCache();
      throw makeAuthError();
    }

    if (!res.ok) {
      throw new Error(`NotebookLM HTTP ${res.status}`);
    }

    const html = await res.text();
    const csrf = extractWizField(html, "SNlM0e");
    const sessionId = extractWizField(html, "FdrFJe");
    const bl = extractBlFromHtml(html) || cachedTokens?.bl || DEFAULT_BL;

    if (!csrf) {
      await clearTokensCache();
      throw makeAuthError();
    }

    cachedTokens = { csrf, sessionId, bl, fetchedAt: Date.now() };
    await sessionSet(SESSION_TOKENS_KEY, cachedTokens);
    return cachedTokens;
  }

  function parseBatchExecutePayload(responseText, rpcId) {
    const cleaned = stripAntiXssi(responseText);
    const lines = cleaned.split("\n");
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line.startsWith("[")) continue;
      let outer;
      try {
        outer = JSON.parse(line);
      } catch {
        continue;
      }
      if (!Array.isArray(outer)) continue;
      for (const item of outer) {
        if (!Array.isArray(item) || item.length < 3) continue;
        if (item[0] === "er" && (!rpcId || item[1] === rpcId)) {
          const code = item[2];
          if (code === 16 || code === 7) throw makeAuthError();
          const err = new Error(`NotebookLM RPC error (${rpcId || ""}: ${code})`);
          err.errorCode = "NLM_ERROR";
          throw err;
        }
        if (item[0] === "wrb.fr" && item[1] === rpcId) {
          const innerStr = item[2];
          if (innerStr === null || innerStr === undefined) return null;
          if (typeof innerStr === "string") {
            return JSON.parse(innerStr);
          }
          return innerStr;
        }
      }
    }
    return null;
  }

  async function callBatchRpc(rpcId, params, sourcePath = "/", retryAuth = true) {
    const tokens = await fetchNlmTokens(false);
    const qs = new URLSearchParams({
      rpcids: rpcId,
      "source-path": sourcePath,
      bl: tokens.bl,
      hl: "en",
      _reqid: nextReqId(),
      rt: "c",
    });
    if (tokens.sessionId) qs.set("f.sid", tokens.sessionId);

    const fReq = JSON.stringify([[[rpcId, JSON.stringify(params), null, "generic"]]]);
    const body = `f.req=${encodeURIComponent(fReq)}&at=${encodeURIComponent(tokens.csrf)}&`;

    const res = await fetch(`${NLM_BATCH_URL}?${qs.toString()}`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
      body,
    });

    if (res.url && res.url.includes("accounts.google.com")) {
      await clearTokensCache();
      throw makeAuthError();
    }
    if (res.status === 401 || res.status === 403) {
      await clearTokensCache();
      if (retryAuth) {
        await fetchNlmTokens(true);
        return callBatchRpc(rpcId, params, sourcePath, false);
      }
      throw makeAuthError();
    }
    if (!res.ok) {
      throw new Error(`NotebookLM RPC HTTP ${res.status}`);
    }

    const text = await res.text();
    try {
      return parseBatchExecutePayload(text, rpcId);
    } catch (err) {
      if (err?.errorCode === "NLM_AUTH") {
        await clearTokensCache();
        if (retryAuth) {
          await fetchNlmTokens(true);
          return callBatchRpc(rpcId, params, sourcePath, false);
        }
      }
      throw err;
    }
  }

  async function nlmListNotebooks() {
    const result = await callBatchRpc(RPC.LIST_NOTEBOOKS, [null, 1, null, [2]], "/");
    if (!Array.isArray(result) || !Array.isArray(result[0])) return [];
    const rows = result[0];
    const notebooks = [];
    for (const row of rows) {
      if (!Array.isArray(row) || row.length < 3) continue;
      const rawTitle = typeof row[0] === "string" ? row[0] : "";
      const title = rawTitle.replace("thought\n", "").trim();
      const sources = Array.isArray(row[1]) ? row[1] : [];
      const id = typeof row[2] === "string" ? row[2] : "";
      if (!id) continue;
      notebooks.push({
        id,
        title: title || id,
        sourcesCount: sources.length,
      });
    }
    return notebooks;
  }

  async function nlmGetSourceIds(notebookId, forceRefresh = false) {
    await ensureSourceCacheLoaded();
    const now = Date.now();
    const cached = sourceCache.get(notebookId);
    if (!forceRefresh && cached && cached.expiresAt > now) {
      return cached.ids;
    }
    const data = await callBatchRpc(
      RPC.GET_NOTEBOOK,
      [notebookId, null, TEMPLATE_BLOCK, null, 0],
      `/notebook/${notebookId}`
    );
    const ids = [];
    const nbInfo = Array.isArray(data) && Array.isArray(data[0]) ? data[0] : null;
    const sources = nbInfo && Array.isArray(nbInfo[1]) ? nbInfo[1] : [];
    for (const src of sources) {
      if (!Array.isArray(src) || !src.length) continue;
      const first = src[0];
      const sid = Array.isArray(first) && first.length && first[0] != null ? String(first[0]) : "";
      if (sid) ids.push(sid);
    }
    sourceCache.set(notebookId, { ids, expiresAt: now + SOURCE_CACHE_TTL_MS });
    await persistSourceCache();
    return ids;
  }

  function unwrapLastConversationId(raw) {
    if (!Array.isArray(raw)) return "";
    for (const group of raw) {
      if (!Array.isArray(group)) continue;
      for (const conv of group) {
        if (Array.isArray(conv) && conv.length && typeof conv[0] === "string" && conv[0]) {
          return conv[0];
        }
      }
    }
    return "";
  }

  async function nlmGetLastConversationId(notebookId) {
    try {
      const raw = await callBatchRpc(
        RPC.GET_LAST_CONVERSATION_ID,
        [[], null, notebookId, 1],
        `/notebook/${notebookId}`
      );
      return unwrapLastConversationId(raw);
    } catch {
      return "";
    }
  }

  function extractCitationsFromTypeInfo(typeInfo) {
    const out = [];
    const rawList = Array.isArray(typeInfo) && Array.isArray(typeInfo[3]) ? typeInfo[3] : [];
    for (let i = 0; i < rawList.length && out.length < 10; i += 1) {
      const cite = rawList[i];
      if (!Array.isArray(cite) || cite.length < 2) continue;
      const detail = cite[1];
      if (!Array.isArray(detail)) continue;
      const sourceId = extractFirstUuid(detail[5]);
      const citedText = extractFirstTextSnippet(detail[4]);
      out.push({
        citationNumber: i + 1,
        sourceId,
        citedText,
      });
    }
    return out;
  }

  function extractFirstUuid(node) {
    if (typeof node === "string" && /^[0-9a-f-]{20,}$/i.test(node)) return node;
    if (!Array.isArray(node)) return "";
    for (const item of node) {
      const found = extractFirstUuid(item);
      if (found) return found;
    }
    return "";
  }

  function extractFirstTextSnippet(node) {
    if (typeof node === "string" && node.trim().length > 12) return node.trim().slice(0, 260);
    if (!Array.isArray(node)) return "";
    const parts = [];
    const walk = (x) => {
      if (parts.join(" ").length > 260) return;
      if (typeof x === "string") {
        const s = x.trim();
        if (s.length > 3 && !/^[0-9a-f-]{24,}$/i.test(s)) parts.push(s);
      } else if (Array.isArray(x)) {
        for (const child of x) walk(child);
      }
    };
    walk(node);
    return parts.join(" ").trim().slice(0, 260);
  }

  function createStreamingChatParser() {
    let strippedPrefix = false;
    let prefixBuffer = "";
    let lineBuffer = "";
    let parseableCount = 0;
    let sawTerminalFrame = false;
    let finalMarkedAnswer = "";
    let finalMarkedRefs = [];
    let completeMarkedAnswer = "";
    let completeMarkedRefs = [];
    let bestMarkedAnswer = "";
    let bestMarkedRefs = [];
    let bestUnmarkedAnswer = "";
    let bestUnmarkedRefs = [];
    let lastEmittedAnswer = "";
    let lastEmittedRefsCount = -1;
    let emittedCompleteForSix = false;
    let emittedCompleteForFinal = false;

    const processLine = (rawLine, events) => {
      const line = String(rawLine || "").trim();
      if (!line.startsWith("[")) return;
      let outer;
      try {
        outer = JSON.parse(line);
      } catch {
        return;
      }
      if (!Array.isArray(outer)) return;

      for (const item of outer) {
        if (!Array.isArray(item) || item.length < 2) continue;
        if (item[0] === "e") {
          sawTerminalFrame = true;
          continue;
        }
        if (item[0] === "er") {
          const code = item[2];
          if (code === 16 || code === 7) throw makeAuthError();
          const err = new Error(`NotebookLM stream error (${code})`);
          err.errorCode = "NLM_RATE_LIMIT";
          throw err;
        }
        if (item[0] !== "wrb.fr" || typeof item[2] !== "string") continue;

        let inner;
        try {
          inner = JSON.parse(item[2]);
        } catch {
          continue;
        }
        if (!Array.isArray(inner)) continue;
        parseableCount += 1;

        const isFinalFlag = inner[4] === true;
        const isCompleteFlag = inner[6] === true;
        const answerRec = inner[0];
        if (!Array.isArray(answerRec)) continue;
        const text = typeof answerRec[0] === "string" ? answerRec[0] : "";
        if (!text) continue;

        const typeInfo = answerRec[4];
        const isAnswer = Array.isArray(typeInfo) && typeInfo[4] === 1;
        const refs = extractCitationsFromTypeInfo(typeInfo);

        if (isAnswer) {
          if (isFinalFlag) {
            finalMarkedAnswer = text;
            finalMarkedRefs = refs;
          }
          if (isCompleteFlag) {
            completeMarkedAnswer = text;
            completeMarkedRefs = refs;
          }
          if (text.length >= bestMarkedAnswer.length) {
            bestMarkedAnswer = text;
            bestMarkedRefs = refs;
          }
          if (text !== lastEmittedAnswer || refs.length !== lastEmittedRefsCount) {
            lastEmittedAnswer = text;
            lastEmittedRefsCount = refs.length;
            events.push({ type: "answer", text, citations: refs });
          }
          if (isFinalFlag && text.trim() && !emittedCompleteForFinal) {
            emittedCompleteForFinal = true;
            events.push({
              type: "answer_complete",
              answer: text,
              citations: refs,
              isFinalFlag: true,
            });
          } else if (isCompleteFlag && text.trim() && !emittedCompleteForSix) {
            emittedCompleteForSix = true;
            events.push({
              type: "answer_complete",
              answer: text,
              citations: refs,
              isFinalFlag: false,
            });
          }
        } else {
          if (text.length >= bestUnmarkedAnswer.length) {
            bestUnmarkedAnswer = text;
            bestUnmarkedRefs = refs;
          }
          events.push({ type: "thinking" });
        }
      }
    };

    const pushLine = (rawLine) => {
      const events = [];
      let line = String(rawLine || "");
      if (!strippedPrefix) {
        strippedPrefix = true;
        line = stripAntiXssi(line);
      }
      processLine(line, events);
      return events;
    };

    const pushChunk = (chunk, isFinalChunk = false) => {
      const events = [];
      let data = String(chunk || "");
      if (!strippedPrefix) {
        prefixBuffer += data;
        if (prefixBuffer.length < 6 && !isFinalChunk && !prefixBuffer.includes("\n")) {
          return events;
        }
        strippedPrefix = true;
        data = stripAntiXssi(prefixBuffer);
        prefixBuffer = "";
      }
      lineBuffer += data;
      const lines = lineBuffer.split("\n");
      lineBuffer = lines.pop() || "";
      for (const line of lines) processLine(line, events);
      if (isFinalChunk && lineBuffer.trim()) {
        processLine(lineBuffer, events);
        lineBuffer = "";
      }
      return events;
    };

    const finish = () => {
      if (!strippedPrefix && prefixBuffer) {
        strippedPrefix = true;
        lineBuffer += stripAntiXssi(prefixBuffer);
        prefixBuffer = "";
      }
      if (lineBuffer.trim()) {
        processLine(lineBuffer, []);
        lineBuffer = "";
      }

      if (parseableCount === 0 && sawTerminalFrame) {
        const err = new Error("NotebookLM לא החזיר תשובה כרגע (עומס רגעי או מגבלת קצב).");
        err.errorCode = "NLM_RATE_LIMIT";
        throw err;
      }
      if (parseableCount === 0) {
        const err = new Error("לא ניתן לפענח את תגובת NotebookLM — ייתכן שנדרש עדכון לתוסף.");
        err.errorCode = "NLM_PARSE_ERROR";
        throw err;
      }

      if (finalMarkedAnswer) return { answer: finalMarkedAnswer, citations: finalMarkedRefs };
      if (completeMarkedAnswer) return { answer: completeMarkedAnswer, citations: completeMarkedRefs };
      if (bestMarkedAnswer) return { answer: bestMarkedAnswer, citations: bestMarkedRefs };
      return { answer: bestUnmarkedAnswer, citations: bestUnmarkedRefs };
    };

    return { pushLine, pushChunk, finish };
  }

  function parseStreamingChatResponse(responseText) {
    const parser = createStreamingChatParser();
    parser.pushChunk(responseText, true);
    return parser.finish();
  }

  function sleep(ms, signal = null) {
    return new Promise((resolve, reject) => {
      if (signal?.aborted) {
        const err = new Error("Aborted");
        err.name = "AbortError";
        reject(err);
        return;
      }
      const timer = setTimeout(() => {
        if (signal) signal.removeEventListener("abort", onAbort);
        resolve();
      }, ms);
      const onAbort = () => {
        clearTimeout(timer);
        const err = new Error("Aborted");
        err.name = "AbortError";
        reject(err);
      };
      if (signal) signal.addEventListener("abort", onAbort, { once: true });
    });
  }

  async function nlmAskStream(
    { notebookId, prompt, conversationId = "" },
    { onEvent = () => {}, signal = null, markDone = () => {} } = {}
  ) {
    if (!notebookId) {
      const err = new Error("לא נבחרה מחברת NotebookLM.");
      err.errorCode = "NLM_NO_NOTEBOOK";
      throw err;
    }

    const tokens = { ...(await fetchNlmTokens(false)) };
    let sourceIds = await nlmGetSourceIds(notebookId, false);
    const retryDelays = [1500, 2500];
    let lastErr = null;

    for (let attempt = 0; attempt <= retryDelays.length; attempt += 1) {
      let hasEmittedAnswer = false;
      let emittedThinking = false;
      let didSendDone = false;
      let completedResult = null;
      let drainTimer = null;

      try {
        const nestedSources = sourceIds.map((id) => [[id]]);
        const params = [
          nestedSources,
          String(prompt || ""),
          null,
          [2, null, [1], [1]],
          conversationId || null,
          null,
          null,
          notebookId,
          1,
        ];
        const fReq = JSON.stringify([null, JSON.stringify(params)]);
        const bodyParts = [`f.req=${encodeURIComponent(fReq)}`];
        if (tokens.csrf) bodyParts.push(`at=${encodeURIComponent(tokens.csrf)}`);
        const body = `${bodyParts.join("&")}&`;

        const qs = new URLSearchParams({
          bl: tokens.bl,
          hl: "en",
          _reqid: nextReqId(),
          rt: "c",
        });
        if (tokens.sessionId) qs.set("f.sid", tokens.sessionId);

        const res = await fetch(`${NLM_QUERY_URL}?${qs.toString()}`, {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
          body,
          signal: signal || undefined,
        });

        if (res.url && res.url.includes("accounts.google.com")) {
          await clearTokensCache();
          throw makeAuthError();
        }
        if (res.status === 401 || res.status === 403) {
          await clearTokensCache();
          if (attempt === 0) {
            const refreshed = await fetchNlmTokens(true);
            tokens.csrf = refreshed.csrf;
            tokens.sessionId = refreshed.sessionId;
            tokens.bl = refreshed.bl;
            continue;
          }
          throw makeAuthError();
        }
        if (!res.ok) {
          const err = new Error(`NotebookLM HTTP ${res.status}`);
          err.errorCode = res.status === 429 || res.status >= 500 ? "NLM_RATE_LIMIT" : "NLM_ERROR";
          throw err;
        }

        const parser = createStreamingChatParser();
        const handleEvents = (events, reader = null) => {
          for (const ev of events) {
            if (ev.type === "thinking") {
              if (!hasEmittedAnswer && !didSendDone && !emittedThinking) {
                emittedThinking = true;
                onEvent({ type: "thinking" });
              }
            } else if (ev.type === "answer") {
              if (!didSendDone) {
                hasEmittedAnswer = true;
                onEvent({ type: "chunk", text: ev.text, citations: ev.citations || [] });
              }
            } else if (ev.type === "answer_complete") {
              if (!didSendDone && ev.answer && ev.answer.trim()) {
                didSendDone = true;
                hasEmittedAnswer = true;
                completedResult = {
                  answer: ev.answer,
                  citations: ev.citations || [],
                };
                markDone();
                onEvent({
                  type: "done",
                  answer: completedResult.answer,
                  citations: completedResult.citations,
                  conversationId: conversationId || "",
                  notebookId,
                });
                if (reader && !ev.isFinalFlag && !drainTimer) {
                  drainTimer = setTimeout(() => {
                    reader.cancel().catch(() => {});
                  }, DRAIN_TIMEOUT_MS);
                }
              }
            }
          }
        };

        if (res.body && typeof res.body.getReader === "function") {
          const reader = res.body.getReader();
          const decoder = new TextDecoder("utf-8");
          try {
            while (true) {
              const { value, done } = await reader.read();
              if (done) break;
              const chunkText = decoder.decode(value, { stream: true });
              handleEvents(parser.pushChunk(chunkText, false), reader);
            }
            const tailText = decoder.decode();
            handleEvents(parser.pushChunk(tailText, true), reader);
          } catch (readErr) {
            if (!didSendDone) throw readErr;
          }
        } else {
          const rawText = await res.text();
          handleEvents(parser.pushChunk(rawText, true), null);
        }

        if (drainTimer) {
          clearTimeout(drainTimer);
          drainTimer = null;
        }

        if (didSendDone && completedResult) {
          const realConvId = conversationId || (await nlmGetLastConversationId(notebookId));
          if (!conversationId && realConvId) {
            onEvent({ type: "conv", conversationId: realConvId, notebookId });
          }
          onEvent({ type: "stream_end" });
          return {
            ok: true,
            answer: completedResult.answer,
            citations: completedResult.citations,
            conversationId: realConvId || "",
            notebookId,
          };
        }

        const parsed = parser.finish();
        if (parsed.answer && parsed.answer.trim()) {
          didSendDone = true;
          completedResult = { answer: parsed.answer, citations: parsed.citations || [] };
          markDone();
          onEvent({
            type: "done",
            answer: completedResult.answer,
            citations: completedResult.citations,
            conversationId: conversationId || "",
            notebookId,
          });
          const realConvId = conversationId || (await nlmGetLastConversationId(notebookId));
          if (!conversationId && realConvId) {
            onEvent({ type: "conv", conversationId: realConvId, notebookId });
          }
          onEvent({ type: "stream_end" });
          return {
            ok: true,
            answer: completedResult.answer,
            citations: completedResult.citations,
            conversationId: realConvId || "",
            notebookId,
          };
        }

        const emptyErr = new Error("NotebookLM החזיר תשובה ריקה גם לאחר ניסיונות חוזרים.");
        emptyErr.errorCode = "NLM_EMPTY_RESPONSE";
        throw emptyErr;
      } catch (err) {
        if (drainTimer) {
          clearTimeout(drainTimer);
          drainTimer = null;
        }
        if (didSendDone && completedResult) {
          const realConvId = conversationId || (await nlmGetLastConversationId(notebookId));
          if (!conversationId && realConvId) {
            onEvent({ type: "conv", conversationId: realConvId, notebookId });
          }
          onEvent({ type: "stream_end" });
          return {
            ok: true,
            answer: completedResult.answer,
            citations: completedResult.citations,
            conversationId: realConvId || "",
            notebookId,
          };
        }
        if (err?.name === "AbortError" || signal?.aborted) {
          throw err;
        }
        lastErr = err;
        const code = err?.errorCode || "";
        if (code === "NLM_AUTH") {
          await clearTokensCache();
          throw err;
        }
        const retryable = code === "NLM_RATE_LIMIT" || code === "NLM_EMPTY_RESPONSE";
        if (String(err?.message || "").toLowerCase().includes("source")) {
          await ensureSourceCacheLoaded();
          sourceCache.delete(notebookId);
          await persistSourceCache();
          try {
            sourceIds = await nlmGetSourceIds(notebookId, true);
          } catch {}
        }
        if (!hasEmittedAnswer && retryable && attempt < retryDelays.length) {
          onEvent({ type: "status", statusText: "⏳ עומס רגעי ב-NotebookLM, מנסה שוב..." });
          await sleep(retryDelays[attempt], signal);
          continue;
        }
        throw err;
      }
    }
    throw lastErr || new Error("NotebookLM failed");
  }

  async function nlmAsk(payload) {
    return nlmAskStream(payload);
  }

  async function nlmReset({ notebookId, conversationId = "" }) {
    if (!notebookId) return { ok: true };
    const targetId = conversationId || (await nlmGetLastConversationId(notebookId));
    if (targetId) {
      await callBatchRpc(RPC.DELETE_CONVERSATION, [[], targetId, null, 1], `/notebook/${notebookId}`);
    }
    await ensureSourceCacheLoaded();
    sourceCache.delete(notebookId);
    await persistSourceCache();
    return { ok: true, deletedConversationId: targetId || "" };
  }

  // ---------------- Optional Local Ollama Transport (No OLLAMA_ORIGINS Needed) ----------------

  async function ollamaStatus() {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    try {
      const [tagsRes, psRes] = await Promise.allSettled([
        fetch(`${OLLAMA_BASE_URL}/api/tags`, { cache: "no-store", signal: controller.signal }),
        fetch(`${OLLAMA_BASE_URL}/api/ps`, { cache: "no-store", signal: controller.signal }),
      ]);
      clearTimeout(timer);
      if (tagsRes.status !== "fulfilled" || !tagsRes.value.ok) {
        return { ok: false, models: [], loadedModels: [], error: "Ollama לא פעיל מקומית" };
      }
      const tags = await tagsRes.value.json().catch(() => ({}));
      const models = Array.isArray(tags?.models) ? tags.models.map((m) => m.name).filter(Boolean) : [];
      let loadedModels = [];
      if (psRes.status === "fulfilled" && psRes.value.ok) {
        const ps = await psRes.value.json().catch(() => ({}));
        loadedModels = Array.isArray(ps?.models) ? ps.models.map((m) => m.name).filter(Boolean) : [];
      }
      return { ok: true, models, loadedModels, error: "" };
    } catch (err) {
      clearTimeout(timer);
      return { ok: false, models: [], loadedModels: [], error: err?.message || "Connection failed" };
    }
  }

  async function handleAction(action, payload = {}) {
    switch (action) {
      case "PING":
        return {
          ok: true,
          data: {
            version: EXT_VERSION,
            capabilities: ["notebooklm", "notebooklm-stream", "ollama"],
          },
        };

      case "NLM_STATUS":
        try {
          await fetchNlmTokens(Boolean(payload.force));
          const notebooks = await nlmListNotebooks();
          return {
            ok: true,
            data: {
              authenticated: true,
              notebooks,
              error: "",
            },
          };
        } catch (err) {
          const isAuth = err?.errorCode === "NLM_AUTH";
          return {
            ok: true,
            data: {
              authenticated: false,
              notebooks: [],
              errorCode: isAuth ? "NLM_AUTH" : err?.errorCode || "NLM_ERROR",
              error: isAuth ? err.message : err?.message || "שגיאה בחיבור ל-NotebookLM",
            },
          };
        }

      case "NLM_ASK": {
        const res = await nlmAsk(payload);
        return { ok: true, data: res };
      }

      case "NLM_RESET": {
        const res = await nlmReset(payload);
        return { ok: true, data: res };
      }

      case "OLLAMA_STATUS": {
        const st = await ollamaStatus();
        return { ok: true, data: st };
      }

      case "OLLAMA_WARMUP": {
        const res = await fetch(`${OLLAMA_BASE_URL}/api/chat`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            model: payload.model || "medgemma2-mikbatz2",
            messages: [],
            keep_alive: payload.keep_alive || "15m",
            stream: false,
          }),
        });
        return { ok: res.ok, data: { ok: res.ok } };
      }

      case "OLLAMA_UNLOAD": {
        const res = await fetch(`${OLLAMA_BASE_URL}/api/generate`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            model: payload.model || "medgemma2-mikbatz2",
            keep_alive: 0,
            stream: false,
          }),
        });
        return { ok: res.ok, data: { ok: res.ok } };
      }

      default:
        return { ok: false, error: `Unknown action: ${action}` };
    }
  }

  if (typeof chrome !== "undefined" && chrome?.runtime?.onMessage) {
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (chrome.runtime.id && sender?.id && sender.id !== chrome.runtime.id) {
      sendResponse({ ok: false, error: "Unauthorized sender", errorCode: "EXT_FORBIDDEN" });
      return false;
    }
    const { action, payload } = message || {};
    if (!action) {
      sendResponse({ ok: false, error: "Missing action" });
      return false;
    }
    handleAction(action, payload)
      .then((res) => sendResponse(res))
      .catch((err) =>
        sendResponse({
          ok: false,
          error: err?.message || "שגיאה בתוסף",
          errorCode: err?.errorCode || "",
        })
      );
    return true;
  });
  }

  if (typeof chrome !== "undefined" && chrome?.runtime?.onConnect) {
    chrome.runtime.onConnect.addListener((port) => {
    if (chrome.runtime.id && port?.sender?.id && port.sender.id !== chrome.runtime.id) {
      try {
        port.disconnect();
      } catch {}
      return;
    }
    if (port.name === "dr-hatul-nlm-stream") {
      let activeController = null;
      let disconnected = false;
      let sentDone = false;
      const safePost = (msg) => {
        if (disconnected) return;
        try {
          port.postMessage(msg);
        } catch {
          disconnected = true;
        }
      };

      port.onDisconnect.addListener(() => {
        disconnected = true;
        if (activeController && !sentDone) {
          activeController.abort();
          activeController = null;
        }
      });

      port.onMessage.addListener(async (msg) => {
        if (msg?.action === "NLM_ABORT") {
          if (activeController) activeController.abort();
          return;
        }
        if (msg?.action !== "NLM_ASK_STREAM") return;

        activeController = new AbortController();
        sentDone = false;
        try {
          await nlmAskStream(msg.payload || {}, {
            onEvent: safePost,
            signal: activeController.signal,
            markDone: () => {
              sentDone = true;
            },
          });
        } catch (err) {
          if (!sentDone && err?.name !== "AbortError") {
            safePost({
              type: "error",
              error: err?.message || "שגיאה בתקשורת עם NotebookLM",
              errorCode: err?.errorCode || "",
            });
          }
        } finally {
          activeController = null;
        }
      });
      return;
    }

    if (port.name !== "dr-hatul-ollama-stream") return;
    let activeController = null;

    port.onDisconnect.addListener(() => {
      if (activeController) {
        activeController.abort();
        activeController = null;
      }
    });

    port.onMessage.addListener(async (msg) => {
      if (msg?.action === "OLLAMA_ABORT") {
        if (activeController) activeController.abort();
        return;
      }
      if (msg?.action !== "OLLAMA_CHAT") return;

      activeController = new AbortController();
      try {
        const res = await fetch(`${OLLAMA_BASE_URL}/api/chat`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(msg.payload || {}),
          signal: activeController.signal,
        });
        if (!res.ok || !res.body) {
          const txt = await res.text().catch(() => "");
          port.postMessage({ type: "error", error: txt || `Ollama HTTP ${res.status}` });
          return;
        }
        const reader = res.body.getReader();
        const decoder = new TextDecoder("utf-8");
        let buffer = "";

        const emitLine = (line) => {
          const trimmed = line.trim();
          if (!trimmed) return;
          try {
            port.postMessage({ type: "chunk", chunk: JSON.parse(trimmed) });
          } catch {}
        };

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() || "";
          for (const line of lines) emitLine(line);
        }
        if (buffer.trim()) emitLine(buffer);
        port.postMessage({ type: "done" });
      } catch (err) {
        if (err?.name !== "AbortError") {
          try {
            port.postMessage({ type: "error", error: err?.message || "Ollama stream failed" });
          } catch {}
        }
      } finally {
        activeController = null;
      }
    });
  });
  }

  // Export pure helpers for Node unit tests (ignored in browser service worker).
  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      stripAntiXssi,
      extractWizField,
      extractBlFromHtml,
      parseBatchExecutePayload,
      unwrapLastConversationId,
      extractCitationsFromTypeInfo,
      createStreamingChatParser,
      parseStreamingChatResponse,
      nlmAskStream,
      handleAction,
      resetMemoryCachesForTest,
    };
  }
})();
