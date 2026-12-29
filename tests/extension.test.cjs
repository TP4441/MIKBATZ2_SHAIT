const assert = require("node:assert/strict");
const { test } = require("node:test");

const sw = require("../extension/service_worker.js");

test("stripAntiXssi removes Google XSSI prefix cleanly", () => {
  assert.equal(sw.stripAntiXssi(")]}'\n[[1,2]]"), "[[1,2]]");
  assert.equal(sw.stripAntiXssi(")]}'\r\n[[1,2]]"), "[[1,2]]");
  assert.equal(sw.stripAntiXssi(")]}'abc"), "abc");
  assert.equal(sw.stripAntiXssi("[[1,2]]"), "[[1,2]]");
});

test("extractWizField & extractBlFromHtml parse live NotebookLM HTML tokens", () => {
  const html = `
    <script>
      window.WIZ_global_data = {
        "SNlM0e":"ALX_test_csrf:12345",
        "FdrFJe":"9876543210123456789",
        "cfb2h":"boq_labs-tailwind-frontend_20261201.05_p0"
      };
    </script>
  `;
  assert.equal(sw.extractWizField(html, "SNlM0e"), "ALX_test_csrf:12345");
  assert.equal(sw.extractWizField(html, "FdrFJe"), "9876543210123456789");
  assert.equal(sw.extractBlFromHtml(html), "boq_labs-tailwind-frontend_20261201.05_p0");
  assert.equal(sw.extractBlFromHtml("no token here"), "");
});

test("parseBatchExecutePayload decodes wrb.fr payloads and flags auth errors", () => {
  const inner = JSON.stringify([[["המטולוגיה", [[["s1"]]], "nb-1"]]]);
  const raw = `)]}'\n\n123\n${JSON.stringify([["wrb.fr", "wXbhsf", inner, null, null, null, "generic"]])}\n`;
  const parsed = sw.parseBatchExecutePayload(raw, "wXbhsf");
  assert.equal(parsed[0][0][0], "המטולוגיה");
  assert.equal(parsed[0][0][2], "nb-1");

  const authErrRaw = `)]}'\n${JSON.stringify([["er", "wXbhsf", 16]])}\n`;
  assert.throws(
    () => sw.parseBatchExecutePayload(authErrRaw, "wXbhsf"),
    (err) => err.errorCode === "NLM_AUTH"
  );
});

test("unwrapLastConversationId handles nested conversation envelopes safely", () => {
  assert.equal(sw.unwrapLastConversationId([[["conv-abc-123"]]]), "conv-abc-123");
  assert.equal(sw.unwrapLastConversationId([]), "");
  assert.equal(sw.unwrapLastConversationId(null), "");
  assert.equal(sw.unwrapLastConversationId([[[]]]), "");
});

test("parseStreamingChatResponse selects final marked answer and extracts citations", () => {
  const uuid = "12345678-1234-1234-1234-123456789abc";
  const chunk1 = JSON.stringify([
    ["טיוטה קצרה יותר", null, null, null, [null, null, null, [], 1]],
    null,
    null,
    null,
    false,
  ]);
  const chunk2 = JSON.stringify([
    [
      "תשובה סופית ממוקדת [1].",
      null,
      null,
      null,
      [
        null,
        null,
        null,
        [[["c1"], [null, null, 0.9, null, [["ממצא חשוב מתוך הסיכום"]], [uuid]]]],
        1,
      ],
    ],
    null,
    null,
    null,
    true,
  ]);
  const raw = [
    ")]}'",
    JSON.stringify([["wrb.fr", null, chunk1]]),
    JSON.stringify([["wrb.fr", null, chunk2]]),
    JSON.stringify([["e", 4, null, null, 123]]),
  ].join("\n");

  const res = sw.parseStreamingChatResponse(raw);
  assert.equal(res.answer, "תשובה סופית ממוקדת [1].");
  assert.equal(res.citations.length, 1);
  assert.equal(res.citations[0].sourceId, uuid);
  assert.match(res.citations[0].citedText, /ממצא חשוב/);
});

test("parseStreamingChatResponse classifies terminal-only stream as NLM_RATE_LIMIT and garbage as NLM_PARSE_ERROR", () => {
  const rateLimitRaw = `)]}'\n${JSON.stringify([["e", 4, null, null, 99]])}\n`;
  assert.throws(
    () => sw.parseStreamingChatResponse(rateLimitRaw),
    (err) => err.errorCode === "NLM_RATE_LIMIT"
  );

  assert.throws(
    () => sw.parseStreamingChatResponse("not json at all"),
    (err) => err.errorCode === "NLM_PARSE_ERROR"
  );
});

test("handleAction handles PING, NLM_STATUS auth vs connected, NLM_ASK, and OLLAMA_STATUS with mocked fetch", async () => {
  const ping = await sw.handleAction("PING");
  assert.equal(ping.ok, true);
  assert.equal(ping.data.version, "1.1.0");
  assert.deepEqual(ping.data.capabilities, ["notebooklm", "notebooklm-stream", "ollama"]);

  const origFetch = global.fetch;
  try {
    // 0) Network / CORS redirect error -> NLM_STATUS returns clear Hebrew NLM_NETWORK message
    global.fetch = async () => {
      throw new TypeError("Failed to fetch");
    };
    const netErr = await sw.handleAction("NLM_STATUS", { force: true });
    assert.equal(netErr.ok, true);
    assert.equal(netErr.data.authenticated, false);
    assert.equal(netErr.data.errorCode, "NLM_NETWORK");
    assert.match(netErr.data.error, /notebook\.google\.com/);

    // 1) Signed-out Google redirect -> NLM_STATUS returns authenticated: false, NLM_AUTH
    global.fetch = async (url) => {
      if (String(url).startsWith("https://notebook.google.com/")) {
        return { ok: true, status: 200, url: "https://accounts.google.com/ServiceLogin", text: async () => "" };
      }
      throw new Error("unexpected fetch");
    };
    const signedOut = await sw.handleAction("NLM_STATUS", { force: true });
    assert.equal(signedOut.ok, true);
    assert.equal(signedOut.data.authenticated, false);
    assert.equal(signedOut.data.errorCode, "NLM_AUTH");

    // 2) Authenticated NotebookLM + Ollama running
    global.fetch = async (url) => {
      const u = String(url);
      if (u === "https://notebook.google.com/") {
        return {
          ok: true,
          status: 200,
          url: u,
          text: async () =>
            `"SNlM0e":"csrf-ok","FdrFJe":"111222333","cfb2h":"boq_labs-tailwind-frontend_20261220.00_p0"`,
        };
      }
      if (u.includes("rpcids=wXbhsf")) {
        const inner = JSON.stringify([[["המטולוגיה", [[["s1"]], [["s2"]]], "nb-heme"]]]);
        return {
          ok: true,
          status: 200,
          url: u,
          text: async () => `)]}'\n${JSON.stringify([["wrb.fr", "wXbhsf", inner]])}\n`,
        };
      }
      if (u.includes("rpcids=rLM1Ne")) {
        const inner = JSON.stringify([["המטולוגיה", [[["src-1"]], [["src-2"]]]]]);
        return {
          ok: true,
          status: 200,
          url: u,
          text: async () => `)]}'\n${JSON.stringify([["wrb.fr", "rLM1Ne", inner]])}\n`,
        };
      }
      if (u.includes("GenerateFreeFormStreamed")) {
        const inner = JSON.stringify([
          ["הסבר קצר ומדויק.", null, null, null, [null, null, null, [], 1]],
          null,
          null,
          null,
          true,
        ]);
        return {
          ok: true,
          status: 200,
          url: u,
          text: async () => `)]}'\n${JSON.stringify([["wrb.fr", null, inner]])}\n`,
        };
      }
      if (u.includes("rpcids=hPTbtc")) {
        const inner = JSON.stringify([[["conv-real-1"]]]);
        return {
          ok: true,
          status: 200,
          url: u,
          text: async () => `)]}'\n${JSON.stringify([["wrb.fr", "hPTbtc", inner]])}\n`,
        };
      }
      if (u.endsWith("/api/tags")) {
        return { ok: true, status: 200, json: async () => ({ models: [{ name: "medgemma2-mikbatz2:latest" }] }) };
      }
      if (u.endsWith("/api/ps")) {
        return { ok: true, status: 200, json: async () => ({ models: [] }) };
      }
      throw new Error(`unexpected URL: ${u}`);
    };

    const st = await sw.handleAction("NLM_STATUS", { force: true });
    assert.equal(st.data.authenticated, true);
    assert.equal(st.data.notebooks.length, 1);
    assert.equal(st.data.notebooks[0].id, "nb-heme");
    assert.equal(st.data.notebooks[0].sourcesCount, 2);

    const askRes = await sw.handleAction("NLM_ASK", { notebookId: "nb-heme", prompt: "מה האבחנה?" });
    assert.equal(askRes.ok, true);
    assert.equal(askRes.data.answer, "הסבר קצר ומדויק.");
    assert.equal(askRes.data.conversationId, "conv-real-1");

    const ol = await sw.handleAction("OLLAMA_STATUS");
    assert.equal(ol.data.ok, true);
    assert.deepEqual(ol.data.models, ["medgemma2-mikbatz2:latest"]);
  } finally {
    global.fetch = origFetch;
  }
});

test("createStreamingChatParser emits thinking, incremental answer, early inner[6] complete, and fallback/errors", () => {
  const uuid = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
  const makeFrame = (text, isAnswer, isFinal, isComplete, citations = []) =>
    JSON.stringify([
      [
        "wrb.fr",
        null,
        JSON.stringify([
          [text, null, null, null, [null, null, null, citations, isAnswer ? 1 : 2]],
          null,
          null,
          null,
          isFinal,
          null,
          isComplete,
        ]),
      ],
    ]);

  // 1) Thinking -> progressive answer -> early inner[6] === true before inner[4] === true
  const parser = sw.createStreamingChatParser();
  const ev0 = parser.pushChunk(")]}'\n");
  assert.deepEqual(ev0, []);

  const evThink = parser.pushChunk(makeFrame("מחפש במקורות...", false, false, false) + "\n");
  assert.deepEqual(evThink, [{ type: "thinking" }]);

  const ev1 = parser.pushChunk(makeFrame("שלום", true, false, false) + "\n");
  assert.equal(ev1.length, 1);
  assert.equal(ev1[0].type, "answer");
  assert.equal(ev1[0].text, "שלום");

  // Repeated identical text with same citation count -> no duplicate answer event
  const evDup = parser.pushChunk(makeFrame("שלום", true, false, false) + "\n");
  assert.deepEqual(evDup, []);

  const cite = [[["c1"], [null, null, 0.9, null, [["קטע מקור חשוב מהמצגת"]], [uuid]]]];
  const ev2 = parser.pushChunk(makeFrame("שלום עולם [1]", true, false, true, cite) + "\n");
  assert.equal(ev2.length, 2);
  assert.equal(ev2[0].type, "answer");
  assert.equal(ev2[0].text, "שלום עולם [1]");
  assert.equal(ev2[1].type, "answer_complete");
  assert.equal(ev2[1].isFinalFlag, false);
  assert.equal(ev2[1].answer, "שלום עולם [1]");
  assert.equal(ev2[1].citations[0].sourceId, uuid);

  const evFinal = parser.pushChunk(makeFrame("שלום עולם [1]", true, true, false, cite) + "\n");
  assert.equal(evFinal.length, 1);
  assert.equal(evFinal[0].type, "answer_complete");
  assert.equal(evFinal[0].isFinalFlag, true);

  const done = parser.finish();
  assert.equal(done.answer, "שלום עולם [1]");
  assert.equal(done.citations.length, 1);

  // 2) Fallback when inner[6] is absent -> inner[4] === true triggers answer_complete
  const parserFinalOnly = sw.createStreamingChatParser();
  const evF = parserFinalOnly.pushChunk(")]}'\n" + makeFrame("תשובה בלי דגל 6", true, true, false) + "\n");
  assert.equal(evF.some((e) => e.type === "answer_complete" && e.isFinalFlag === true), true);
  assert.equal(parserFinalOnly.finish().answer, "תשובה בלי דגל 6");

  // 3) Fallback to EOF when neither inner[6] nor inner[4] is true
  const parserEof = sw.createStreamingChatParser();
  parserEof.pushChunk(")]}'\n" + makeFrame("תשובה עד EOF", true, false, false), true);
  assert.equal(parserEof.finish().answer, "תשובה עד EOF");

  // 4) er frame classification (16 -> NLM_AUTH, other -> NLM_RATE_LIMIT)
  const parserAuth = sw.createStreamingChatParser();
  assert.throws(
    () => parserAuth.pushChunk(`)]}'\n${JSON.stringify([["er", null, 16]])}\n`),
    (err) => err.errorCode === "NLM_AUTH"
  );
  const parserLimit = sw.createStreamingChatParser();
  assert.throws(
    () => parserLimit.pushChunk(`)]}'\n${JSON.stringify([["er", null, 8]])}\n`),
    (err) => err.errorCode === "NLM_RATE_LIMIT"
  );

  // 5) Empty stream with 'e' frame only -> NLM_RATE_LIMIT
  const parserEmpty = sw.createStreamingChatParser();
  parserEmpty.pushChunk(`)]}'\n${JSON.stringify([["e", 4, null, null, 10]])}\n`, true);
  assert.throws(
    () => parserEmpty.finish(),
    (err) => err.errorCode === "NLM_RATE_LIMIT"
  );
});

test("nlmAskStream finishes on inner[6] before delayed final frame and emits conv after drain", async () => {
  const origFetch = global.fetch;
  const origChrome = global.chrome;
  const sessionStore = new Map();
  global.chrome = {
    storage: {
      session: {
        get: async (k) => (sessionStore.has(k) ? { [k]: sessionStore.get(k) } : {}),
        set: async (obj) => {
          for (const [k, v] of Object.entries(obj)) sessionStore.set(k, v);
        },
        remove: async (k) => {
          sessionStore.delete(k);
        },
      },
    },
  };
  sw.resetMemoryCachesForTest();

  const encoder = new TextEncoder();
  const makeLine = (text, isAnswer, isFinal, isComplete) =>
    encoder.encode(
      JSON.stringify([
        [
          "wrb.fr",
          null,
          JSON.stringify([
            [text, null, null, null, [null, null, null, [], isAnswer ? 1 : 2]],
            null,
            null,
            null,
            isFinal,
            null,
            isComplete,
          ]),
        ],
      ]) + "\n"
    );

  let releaseFinal;
  const finalGate = new Promise((resolve) => {
    releaseFinal = resolve;
  });

  try {
    global.fetch = async (url) => {
      const u = String(url);
      if (u === "https://notebook.google.com/") {
        return {
          ok: true,
          status: 200,
          url: u,
          text: async () =>
            `"SNlM0e":"csrf-s","FdrFJe":"555","cfb2h":"boq_labs-tailwind-frontend_20261229.00_p0"`,
        };
      }
      if (u.includes("rpcids=rLM1Ne")) {
        const inner = JSON.stringify([["המטולוגיה", [[["src-a"]]]]]);
        return {
          ok: true,
          status: 200,
          url: u,
          text: async () => `)]}'\n${JSON.stringify([["wrb.fr", "rLM1Ne", inner]])}\n`,
        };
      }
      if (u.includes("GenerateFreeFormStreamed")) {
        const stream = new ReadableStream({
          async start(controller) {
            controller.enqueue(encoder.encode(")]}'\n"));
            controller.enqueue(makeLine("מאתר מקורות...", false, false, false));
            controller.enqueue(makeLine("תשובה", true, false, false));
            controller.enqueue(makeLine("תשובה מלאה!", true, false, true));
            await finalGate;
            controller.enqueue(makeLine("תשובה מלאה!", true, true, false));
            controller.close();
          },
        });
        return { ok: true, status: 200, url: u, body: stream };
      }
      if (u.includes("rpcids=hPTbtc")) {
        const inner = JSON.stringify([[["conv-bg-99"]]]);
        return {
          ok: true,
          status: 200,
          url: u,
          text: async () => `)]}'\n${JSON.stringify([["wrb.fr", "hPTbtc", inner]])}\n`,
        };
      }
      throw new Error(`unexpected URL: ${u}`);
    };

    const events = [];
    let markDoneAt = 0;
    const streamPromise = sw.nlmAskStream(
      { notebookId: "nb-stream", prompt: "שאלה?" },
      {
        onEvent: (ev) => {
          events.push(ev);
          if (ev.type === "done") {
            markDoneAt = Date.now();
            // Verify 'done' arrived BEFORE the delayed F29 frame was released!
            releaseFinal();
          }
        },
      }
    );

    const res = await streamPromise;
    assert.ok(markDoneAt > 0, "done event should fire before finalGate release");
    assert.equal(res.answer, "תשובה מלאה!");
    assert.equal(res.conversationId, "conv-bg-99");
    assert.deepEqual(
      events.map((e) => e.type),
      ["thinking", "chunk", "chunk", "done", "conv", "stream_end"]
    );
    assert.equal(events.find((e) => e.type === "conv").conversationId, "conv-bg-99");
  } finally {
    global.fetch = origFetch;
    global.chrome = origChrome;
    sw.resetMemoryCachesForTest();
  }
});

test("chrome.storage.session persists tokens & sourceIds across SW wake and clears on NLM_AUTH / NLM_RESET", async () => {
  const origFetch = global.fetch;
  const origChrome = global.chrome;
  const sessionStore = new Map();
  global.chrome = {
    storage: {
      session: {
        get: async (k) => (sessionStore.has(k) ? { [k]: sessionStore.get(k) } : {}),
        set: async (obj) => {
          for (const [k, v] of Object.entries(obj)) sessionStore.set(k, v);
        },
        remove: async (k) => {
          sessionStore.delete(k);
        },
      },
    },
  };
  sw.resetMemoryCachesForTest();

  let htmlFetches = 0;
  let sourceFetches = 0;
  let failAuthOnAsk = false;

  try {
    global.fetch = async (url) => {
      const u = String(url);
      if (u === "https://notebook.google.com/") {
        htmlFetches += 1;
        return {
          ok: true,
          status: 200,
          url: u,
          text: async () =>
            `"SNlM0e":"csrf-persisted","FdrFJe":"999","cfb2h":"boq_labs-tailwind-frontend_20261229.00_p0"`,
        };
      }
      if (u.includes("rpcids=rLM1Ne")) {
        sourceFetches += 1;
        const inner = JSON.stringify([["כבד", [[["src-1"]], [["src-2"]]]]]);
        return {
          ok: true,
          status: 200,
          url: u,
          text: async () => `)]}'\n${JSON.stringify([["wrb.fr", "rLM1Ne", inner]])}\n`,
        };
      }
      if (u.includes("GenerateFreeFormStreamed")) {
        if (failAuthOnAsk) {
          return {
            ok: true,
            status: 200,
            url: "https://accounts.google.com/ServiceLogin",
            text: async () => "",
          };
        }
        const inner = JSON.stringify([
          ["תשובה מהמטמון", null, null, null, [null, null, null, [], 1]],
          null,
          null,
          null,
          true,
        ]);
        return {
          ok: true,
          status: 200,
          url: u,
          text: async () => `)]}'\n${JSON.stringify([["wrb.fr", null, inner]])}\n`,
        };
      }
      if (u.includes("rpcids=hPTbtc")) {
        return {
          ok: true,
          status: 200,
          url: u,
          text: async () => `)]}'\n${JSON.stringify([["wrb.fr", "hPTbtc", JSON.stringify([[["c-1"]]])]])}\n`,
        };
      }
      if (u.includes("rpcids=J7Gthc")) {
        return {
          ok: true,
          status: 200,
          url: u,
          text: async () => `)]}'\n${JSON.stringify([["wrb.fr", "J7Gthc", JSON.stringify([])]])}\n`,
        };
      }
      throw new Error(`unexpected URL: ${u}`);
    };

    // First ask populates session storage
    const r1 = await sw.handleAction("NLM_ASK", { notebookId: "nb-liver", prompt: "שאלה 1" });
    assert.equal(r1.data.answer, "תשובה מהמטמון");
    assert.equal(htmlFetches, 1);
    assert.equal(sourceFetches, 1);
    assert.ok(sessionStore.has("nlm_tokens_v1"));
    assert.ok(sessionStore.has("nlm_sources_v1"));

    // Simulate MV3 Service Worker sleep/wake (wipe RAM only, keep session storage)
    sw.resetMemoryCachesForTest();
    const r2 = await sw.handleAction("NLM_ASK", { notebookId: "nb-liver", prompt: "שאלה 2" });
    assert.equal(r2.data.answer, "תשובה מהמטמון");
    assert.equal(htmlFetches, 1, "tokens should be restored from chrome.storage.session");
    assert.equal(sourceFetches, 1, "sourceIds should be restored from chrome.storage.session");

    // NLM_RESET removes notebook source cache from session storage
    await sw.handleAction("NLM_RESET", { notebookId: "nb-liver", conversationId: "c-1" });
    assert.equal(sessionStore.get("nlm_sources_v1")["nb-liver"], undefined);

    // NLM_AUTH clears persisted token cache
    failAuthOnAsk = true;
    await assert.rejects(
      () => sw.handleAction("NLM_ASK", { notebookId: "nb-liver", prompt: "שאלה 3" }),
      (err) => err.errorCode === "NLM_AUTH"
    );
    assert.equal(sessionStore.has("nlm_tokens_v1"), false);
  } finally {
    global.fetch = origFetch;
    global.chrome = origChrome;
    sw.resetMemoryCachesForTest();
  }
});
