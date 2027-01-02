(() => {
  "use strict";

  const nlmBadge = document.getElementById("nlmBadge");
  const nlmDot = document.getElementById("nlmDot");
  const nlmMeta = document.getElementById("nlmMeta");
  const ollamaBadge = document.getElementById("ollamaBadge");
  const ollamaDot = document.getElementById("ollamaDot");
  const ollamaMeta = document.getElementById("ollamaMeta");

  function setStatus(badge, dot, state, text) {
    if (badge) {
      badge.className = `badge ${state}`;
      badge.textContent = text;
    }
    if (dot) dot.className = `dot ${state}`;
  }

  chrome.runtime.sendMessage({ action: "NLM_STATUS", payload: {} }, (res) => {
    const data = res?.data;
    if (res?.ok && data?.authenticated) {
      setStatus(nlmBadge, nlmDot, "ok", "מחובר");
      const count = Array.isArray(data.notebooks) ? data.notebooks.length : 0;
      if (nlmMeta) nlmMeta.textContent = `נמצאו ${count} מחברות בחשבון`;
    } else {
      setStatus(nlmBadge, nlmDot, "off", "לא מחובר");
      if (nlmMeta) {
        nlmMeta.textContent =
          data?.error || "התחברו ל-Google בלשונית NotebookLM כדי להשתמש במחברות";
      }
    }
  });

  chrome.runtime.sendMessage({ action: "OLLAMA_STATUS", payload: {} }, (res) => {
    const data = res?.data;
    if (res?.ok && data?.ok) {
      setStatus(ollamaBadge, ollamaDot, "ok", "פעיל");
      const count = Array.isArray(data.models) ? data.models.length : 0;
      if (ollamaMeta) ollamaMeta.textContent = `זוהו ${count} מודלים מקומיים ב-127.0.0.1:11434`;
    } else {
      setStatus(ollamaBadge, ollamaDot, "", "כבוי");
      if (ollamaMeta) ollamaMeta.textContent = "אופציונלי — לא פעיל כרגע במחשב";
    }
  });
})();
