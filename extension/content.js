(() => {
  "use strict";

  const SITE_SOURCE = "dr-hatul-site";
  const EXT_SOURCE = "dr-hatul-extension";
  const ALLOWED_ACTIONS = new Set([
    "PING",
    "NLM_STATUS",
    "NLM_ASK",
    "NLM_ASK_STREAM",
    "NLM_ABORT",
    "NLM_RESET",
    "OLLAMA_STATUS",
    "OLLAMA_CHAT",
    "OLLAMA_ABORT",
    "OLLAMA_WARMUP",
    "OLLAMA_UNLOAD",
  ]);

  function isAllowedOrigin(origin) {
    if (!origin || typeof origin !== "string") return false;
    if (origin === "https://tp4441.github.io") return true;
    try {
      const parsed = new URL(origin);
      return (
        parsed.protocol === "http:" &&
        (parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost")
      );
    } catch {
      return false;
    }
  }

  // Mark bridge presence immediately (zero Local Network Access popup).
  function markBridgeReady() {
    try {
      if (document.documentElement) {
        document.documentElement.dataset.drHatulBridge = "1";
      }
    } catch {}
  }
  markBridgeReady();
  if (typeof document !== "undefined" && !document.documentElement && document.addEventListener) {
    document.addEventListener("DOMContentLoaded", markBridgeReady, { once: true });
  }

  const activePorts = new Map();

  function postReply(targetOrigin, payload) {
    window.postMessage({ source: EXT_SOURCE, ...payload }, targetOrigin);
  }

  function handleStreamChat(requestId, payload, targetOrigin) {
    let port;
    try {
      port = chrome.runtime.connect({ name: "dr-hatul-ollama-stream" });
    } catch (err) {
      postReply(targetOrigin, {
        type: "OLLAMA_CHAT_ERROR",
        requestId,
        error: err?.message || "לא ניתן להתחבר לתוסף ד״ר חתול",
      });
      return;
    }

    activePorts.set(requestId, port);
    let finished = false;

    const cleanup = () => {
      activePorts.delete(requestId);
      try {
        port.disconnect();
      } catch {}
    };

    port.onMessage.addListener((msg) => {
      if (!msg) return;
      if (msg.type === "chunk") {
        postReply(targetOrigin, { type: "OLLAMA_CHAT_CHUNK", requestId, chunk: msg.chunk });
      } else if (msg.type === "done") {
        finished = true;
        cleanup();
        postReply(targetOrigin, { type: "OLLAMA_CHAT_DONE", requestId });
      } else if (msg.type === "error") {
        finished = true;
        cleanup();
        postReply(targetOrigin, {
          type: "OLLAMA_CHAT_ERROR",
          requestId,
          error: msg.error || "שגיאה בתקשורת עם Ollama",
          errorCode: msg.errorCode || "",
        });
      }
    });

    port.onDisconnect.addListener(() => {
      activePorts.delete(requestId);
      if (!finished) {
        postReply(targetOrigin, {
          type: "OLLAMA_CHAT_ERROR",
          requestId,
          error: "החיבור לתוסף נסגר באמצע התשובה",
        });
      }
    });

    port.postMessage({ action: "OLLAMA_CHAT", requestId, payload: payload || {} });
  }

  function handleStreamNlm(requestId, payload, targetOrigin) {
    let port;
    try {
      port = chrome.runtime.connect({ name: "dr-hatul-nlm-stream" });
    } catch (err) {
      postReply(targetOrigin, {
        type: "NLM_STREAM_ERROR",
        requestId,
        error: err?.message || "לא ניתן להתחבר לתוסף ד״ר חתול",
      });
      return;
    }

    activePorts.set(requestId, port);
    let doneSent = false;
    let ended = false;

    const cleanup = () => {
      activePorts.delete(requestId);
      try {
        port.disconnect();
      } catch {}
    };

    port.onMessage.addListener((msg) => {
      if (!msg) return;
      if (msg.type === "status") {
        if (!doneSent) {
          postReply(targetOrigin, {
            type: "NLM_STREAM_STATUS",
            requestId,
            statusText: msg.statusText || "",
          });
        }
      } else if (msg.type === "thinking") {
        if (!doneSent) {
          postReply(targetOrigin, { type: "NLM_STREAM_THINKING", requestId });
        }
      } else if (msg.type === "chunk") {
        if (!doneSent) {
          postReply(targetOrigin, {
            type: "NLM_STREAM_CHUNK",
            requestId,
            text: msg.text || "",
            citations: Array.isArray(msg.citations) ? msg.citations : [],
          });
        }
      } else if (msg.type === "done") {
        doneSent = true;
        postReply(targetOrigin, {
          type: "NLM_STREAM_DONE",
          requestId,
          answer: msg.answer || "",
          citations: Array.isArray(msg.citations) ? msg.citations : [],
          conversationId: msg.conversationId || "",
          notebookId: msg.notebookId || "",
        });
      } else if (msg.type === "conv") {
        postReply(targetOrigin, {
          type: "NLM_STREAM_CONV",
          requestId,
          conversationId: msg.conversationId || "",
          notebookId: msg.notebookId || "",
        });
      } else if (msg.type === "stream_end") {
        ended = true;
        cleanup();
        postReply(targetOrigin, { type: "NLM_STREAM_END", requestId });
      } else if (msg.type === "error") {
        if (doneSent) return;
        ended = true;
        cleanup();
        postReply(targetOrigin, {
          type: "NLM_STREAM_ERROR",
          requestId,
          error: msg.error || "שגיאה בתקשורת עם NotebookLM",
          errorCode: msg.errorCode || "",
        });
      }
    });

    port.onDisconnect.addListener(() => {
      activePorts.delete(requestId);
      if (!doneSent && !ended) {
        ended = true;
        postReply(targetOrigin, {
          type: "NLM_STREAM_ERROR",
          requestId,
          error: "החיבור לתוסף נסגר באמצע התשובה",
        });
      } else if (!ended) {
        ended = true;
        postReply(targetOrigin, { type: "NLM_STREAM_END", requestId });
      }
    });

    port.postMessage({ action: "NLM_ASK_STREAM", requestId, payload: payload || {} });
  }

  window.addEventListener("message", (event) => {
    if (event.source !== window) return;
    if (!isAllowedOrigin(event.origin)) return;
    const msg = event.data;
    if (!msg || msg.source !== SITE_SOURCE) return;

    const { requestId, action, payload } = msg;
    if (!requestId || !ALLOWED_ACTIONS.has(action)) return;

    const replyOrigin = event.origin;

    if (action === "NLM_ASK_STREAM") {
      handleStreamNlm(requestId, payload, replyOrigin);
      return;
    }

    if (action === "NLM_ABORT") {
      const port = activePorts.get(requestId);
      if (port) {
        try {
          port.postMessage({ action: "NLM_ABORT", requestId });
        } catch {}
        try {
          port.disconnect();
        } catch {}
        activePorts.delete(requestId);
      }
      return;
    }

    if (action === "OLLAMA_CHAT") {
      handleStreamChat(requestId, payload, replyOrigin);
      return;
    }

    if (action === "OLLAMA_ABORT") {
      const port = activePorts.get(requestId);
      if (port) {
        try {
          port.postMessage({ action: "OLLAMA_ABORT", requestId });
        } catch {}
        try {
          port.disconnect();
        } catch {}
        activePorts.delete(requestId);
      }
      return;
    }

    chrome.runtime.sendMessage({ action, payload: payload || {} }, (response) => {
      if (chrome.runtime.lastError) {
        postReply(replyOrigin, {
          type: "RESPONSE",
          requestId,
          ok: false,
          error: chrome.runtime.lastError.message || "Extension unavailable",
          errorCode: "EXT_RUNTIME_ERROR",
        });
        return;
      }
      postReply(replyOrigin, {
        type: "RESPONSE",
        requestId,
        ...(response || { ok: false, error: "Empty response" }),
      });
    });
  });

  // Also export validator for automated security tests in Node.
  if (typeof module !== "undefined" && module.exports) {
    module.exports = { isAllowedOrigin, ALLOWED_ACTIONS };
  }
})();
