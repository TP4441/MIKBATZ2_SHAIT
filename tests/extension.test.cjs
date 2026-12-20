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
  assert.equal(ping.data.version, "1.0.1");
  assert.deepEqual(ping.data.capabilities, ["notebooklm", "ollama"]);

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
