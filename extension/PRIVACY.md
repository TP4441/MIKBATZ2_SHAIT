# מדיניות פרטיות — תוסף ד״ר חתול (Chrome / Edge MV3)

**תוסף ד״ר חתול** מתווך מקומית בתוך הדפדפן שלך בין אתר התרגול (`tp4441.github.io`) לבין:
1. חשבון **NotebookLM** האישי שלך (`https://notebook.google.com/*` ו־`https://notebooklm.google.com/*`).
2. שרת **Ollama** מקומי במחשב שלך בלבד (`http://127.0.0.1:11434/*` / `http://localhost:11434/*`), אם בחרת להפעיל אותו.

## מה התוסף לא עושה
- **לא אוסף** אנליטיקס, טלמטריה, היסטוריית גלישה או נתוני שימוש.
- **לא שומר** עוגיות, סיסמאות או תוכן שיחות מחוץ לזיכרון הזמני של התהליך.
- **לא שולח** שום מידע לשרת צד שלישי או לבעל האתר.
- **לא מבקש** גישה ל-`<all_urls>`, `tabs`, `history`, `cookies` או `bookmarks`.

## הרשאות וגישה לאתרים (מינימלית)
- `permissions: ["storage"]`: משמש **אך ורק** ל־`chrome.storage.session` בזיכרון זמני (`RAM`) לשמירת אסימוני גישה רגעיים ורשימת מזהי מקורות של מחברות NotebookLM למשך עד 10 דקות (כך שלא תידרש שליפה מחדש לאחר שה־Service Worker נרדם). המידע **אינו נכתב לדיסק** ונמחק אוטומטית בסגירת הדפדפן או בהתנתקות.
- `content_scripts`: פועל רק ב-`https://tp4441.github.io/*` (ובסביבות פיתוח מקומיות `127.0.0.1` / `localhost`).
- `host_permissions`: מוגבלים רק ל-`https://notebook.google.com/*`, `https://notebooklm.google.com/*`, `http://127.0.0.1:11434/*` ו-`http://localhost:11434/*`.

---
**English Summary:** Dr. Hatul Bridge collects zero analytics, writes no cookies/tokens/conversations to disk (`storage` is used exclusively for in-RAM `chrome.storage.session` caching of short-lived tokens and source IDs cleared on browser close or sign-out), transmits no data to any third-party server, and only relays requests locally between the authorized study site and the user's own NotebookLM session or local Ollama instance.
