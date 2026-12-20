(() => {
  "use strict";

  const nlmBadge = document.getElementById("nlmBadge");
  const nlmMeta = document.getElementById("nlmMeta");
  const ollamaBadge = document.getElementById("ollamaBadge");
  const ollamaMeta = document.getElementById("ollamaMeta");

  function setBadge(el, state, text) {
    if (!el) return;
    el.className = `badge ${state}`;
    el.textContent = text;
  }

  chrome.runtime.sendMessage({ action: "NLM_STATUS", payload: {} }, (res) => {
    const data = res?.data;
    if (res?.ok && data?.authenticated) {
      setBadge(nlmBadge, "ok", "מחובר");
      const count = Array.isArray(data.notebooks) ? data.notebooks.length : 0;
      if (nlmMeta) nlmMeta.textContent = `נמצאו ${count} מחברות בחשבון שלך.`;
    } else {
      setBadge(nlmBadge, "off", "לא מחובר");
      if (nlmMeta) {
        nlmMeta.textContent =
          data?.error || "התחבר ל-Google בלשונית NotebookLM כדי להשתמש במחברות שלך.";
      }
    }
  });

  chrome.runtime.sendMessage({ action: "OLLAMA_STATUS", payload: {} }, (res) => {
    const data = res?.data;
    if (res?.ok && data?.ok) {
      setBadge(ollamaBadge, "ok", "פעיל");
      const count = Array.isArray(data.models) ? data.models.length : 0;
      if (ollamaMeta) ollamaMeta.textContent = `זוהו ${count} מודלים מקומיים ב-127.0.0.1:11434.`;
    } else {
      setBadge(ollamaBadge, "", "כבוי");
      if (ollamaMeta) ollamaMeta.textContent = "אופציונלי — לא פעיל כרגע במחשב.";
    }
  });
})();
