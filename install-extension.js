(() => {
  "use strict";

  const THEME_KEY = "med_exam_theme_v1";

  const BROWSERS = {
    chrome: {
      name: "Chrome",
      url: "chrome://extensions",
      loadLabel: "טעינת פריט לא ארוז (Load unpacked)",
      devHint: "ב-Chrome המתג נמצא למעלה בצד שמאל (ממשק עברי) או ימין (ממשק אנגלי)",
    },
    edge: {
      name: "Edge",
      url: "edge://extensions",
      loadLabel: "טען את הפריט ללא אריזה (Load unpacked)",
      devHint: "ב-Edge המתג נמצא בתפריט הצד (למטה או למעלה לפי שפת הממשק)",
    },
    brave: {
      name: "Brave",
      url: "brave://extensions",
      loadLabel: "טעינת פריט לא ארוז (Load unpacked)",
      devHint: "ב-Brave המתג נמצא למעלה בצד שמאל (עברית) או ימין (אנגלית)",
    },
  };

  let activeBrowser = "chrome";
  let activeOs = "windows";

  function applyTheme(theme) {
    const next = theme === "dark" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", next);
    const btn = document.getElementById("themeToggleBtn");
    if (btn) btn.textContent = next === "dark" ? "מצב בהיר" : "מצב כהה";
  }

  function initTheme() {
    let saved = "light";
    try {
      saved = localStorage.getItem(THEME_KEY) || (window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    } catch {}
    applyTheme(saved);
    const btn = document.getElementById("themeToggleBtn");
    if (btn) {
      btn.addEventListener("click", () => {
        const cur = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
        const next = cur === "dark" ? "light" : "dark";
        applyTheme(next);
        try {
          localStorage.setItem(THEME_KEY, next);
        } catch {}
      });
    }
  }

  function detectInitialSelections() {
    const ua = navigator.userAgent || "";
    if (/Edg\//i.test(ua)) activeBrowser = "edge";
    else if (/Brave/i.test(ua)) activeBrowser = "brave";
    else activeBrowser = "chrome";

    if (/Mac OS X|Macintosh/i.test(ua)) activeOs = "mac";
    else activeOs = "windows";
  }

  function renderSelections() {
    const info = BROWSERS[activeBrowser] || BROWSERS.chrome;

    document.querySelectorAll("[data-browser]").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-browser") === activeBrowser);
    });
    document.querySelectorAll("[data-os]").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-os") === activeOs);
    });

    const urlCode = document.getElementById("extPageUrlCode");
    const mockAddr = document.getElementById("extMockAddress");
    const updateHint = document.getElementById("updateUrlHint");
    const nameLabel = document.getElementById("browserNameLabel");
    const devHint = document.getElementById("devModeLocationHint");
    const loadLabel = document.getElementById("loadBtnLabel");

    if (urlCode) urlCode.textContent = info.url;
    if (mockAddr) mockAddr.textContent = info.url;
    if (updateHint) updateHint.textContent = info.url;
    if (nameLabel) nameLabel.textContent = info.name;
    if (devHint) devHint.textContent = info.devHint;
    if (loadLabel) loadLabel.textContent = info.loadLabel;

    const unzipText = document.getElementById("unzipInstructionText");
    const unzipMockBtn = document.getElementById("unzipMockBtn");
    const unzipMockHint = document.getElementById("unzipMockHint");
    if (activeOs === "mac") {
      if (unzipText) {
        unzipText.innerHTML =
          'לאחר ההורדה, פתחו את תיקיית <bdi dir="ltr">Downloads</bdi> ב-<bdi dir="ltr">Finder</bdi> ולחצו <strong>לחיצה כפולה</strong> על הקובץ <span class="nowrap-ltr">dr-hatul-extension-v1.1.0.zip</span>. העבירו את התיקייה שנוצרה לתיקיית <bdi dir="ltr">Documents</bdi>.';
      }
      if (unzipMockBtn) unzipMockBtn.textContent = "לחיצה כפולה לפתיחה ב-Finder";
      if (unzipMockHint) {
        unzipMockHint.innerHTML =
          'בסיום תתקבל תיקייה רגילה (לא <bdi dir="ltr">ZIP</bdi>) המכילה את הקובץ <bdi dir="ltr">manifest.json</bdi>';
      }
    } else {
      if (unzipText) {
        unzipText.innerHTML =
          'לאחר ההורדה, פתחו את תיקיית <strong>הורדות</strong> (<bdi dir="ltr">Downloads</bdi>), לחצו קליק ימני על הקובץ <span class="nowrap-ltr">dr-hatul-extension-v1.1.0.zip</span> ובחרו <strong>חלץ הכל</strong> (<bdi dir="ltr">Extract All</bdi>).';
      }
      if (unzipMockBtn) unzipMockBtn.textContent = "קליק ימני — חלץ הכל (Extract All)";
      if (unzipMockHint) {
        unzipMockHint.innerHTML =
          'בסיום תתקבל תיקייה רגילה (לא <bdi dir="ltr">ZIP</bdi>) המכילה את הקובץ <bdi dir="ltr">manifest.json</bdi>';
      }
    }
  }

  async function copyExtUrl() {
    const info = BROWSERS[activeBrowser] || BROWSERS.chrome;
    const btn = document.getElementById("copyExtUrlBtn");
    const label = btn?.querySelector("span") || btn;
    let ok = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(info.url);
        ok = true;
      }
    } catch {}
    if (!ok) {
      try {
        const ta = document.createElement("textarea");
        ta.value = info.url;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        ok = document.execCommand("copy");
        document.body.removeChild(ta);
      } catch {}
    }
    if (label) {
      label.textContent = ok ? "הכתובת הועתקה — הדביקו בשורת הכתובת" : "סמנו והעתיקו ידנית";
      setTimeout(() => {
        label.textContent = "העתקת כתובת";
      }, 2400);
    }
  }

  function checkBridgeStatus() {
    const banner = document.getElementById("liveStatusBanner");
    const text = document.getElementById("liveStatusText");
    const mascot = document.getElementById("heroMascotImg");
    const installed = document.documentElement?.dataset?.drHatulBridge === "1";

    if (banner && text) {
      if (installed) {
        banner.classList.remove("is-missing");
        banner.classList.add("is-installed");
        text.textContent = "תוסף ד״ר חתול מותקן ופעיל בדפדפן זה — אפשר לחזור לאתר התרגול";
        if (mascot) mascot.src = "assets/dr-gemma/happy.png";
      } else {
        banner.classList.remove("is-installed");
        banner.classList.add("is-missing");
        text.textContent = "התוסף טרם זוהה בדפדפן זה — לאחר 5 הצעדים למטה לחצו על בדוק שוב";
        if (mascot) mascot.src = "assets/dr-gemma/idle.png";
      }
    }
  }

  function init() {
    initTheme();
    detectInitialSelections();
    renderSelections();
    checkBridgeStatus();

    document.querySelectorAll("[data-browser]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeBrowser = btn.getAttribute("data-browser") || "chrome";
        renderSelections();
      });
    });

    document.querySelectorAll("[data-os]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeOs = btn.getAttribute("data-os") || "windows";
        renderSelections();
      });
    });

    document.getElementById("copyExtUrlBtn")?.addEventListener("click", copyExtUrl);
    document.getElementById("recheckBtn")?.addEventListener("click", checkBridgeStatus);

    setTimeout(checkBridgeStatus, 400);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
