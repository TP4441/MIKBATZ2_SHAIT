# ערכת פרסום ל-Chrome Web Store / Edge Add-ons — ד״ר חתול

כל השדות כאן מוכנים להעתקה ישירה ל-[Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole) ול-[Edge Add-ons Partner Center](https://partner.microsoft.com/dashboard/microsoftedge/).

## קובץ להעלאה
- `dist/dr-hatul-extension-v1.1.0.zip` (נבנה באמצעות `python tools/package_extension.py` — כולל רק קובצי ריצה ללא קובצי תיעוד/טסטים).

## פרטי החנות (Listing)
- **Name:** `ד״ר חתול — גשר ל-NotebookLM ו-Ollama`
- **Short name:** `ד״ר חתול`
- **Summary (עד 132 תווים):**
  `מחבר את ד״ר חתול באתר התרגול מקבץ 2 לחשבון NotebookLM האישי שלך או ל-Ollama מקומי — ללא סקריפטים וללא שרתים חיצוניים.`
- **Category:** `Education` (חינוך)
- **Language:** `Hebrew` (עברית)
- **Primary URL / Homepage:** `https://tp4441.github.io/MIKBATZ2_SHAIT/`
- **Privacy policy URL:** להעלות את `extension/PRIVACY.md` (למשל קישור GitHub raw או עמוד פרטיות ציבורי).

### Detailed Description (עברית)
```text
תוסף ד״ר חתול מחבר את העוזר הלימודי באתר התרגול "מבחני עבר – מקבץ 2" ישירות לחשבון NotebookLM האישי שלך בדפדפן (או לשרת Ollama מקומי במחשב שלך) — ללא צורך בפייתון, סקריפטים או חלון טרמינל.

מה התוסף עושה:
• משתמש בהתחברות Google / NotebookLM הקיימת שלך בדפדפן כדי לשלוף את רשימת המחברות שלך ולענות על שאלות מתוך החומר האישי שלך.
• מאפשר (אופציונלית) חיבור ל-Ollama מקומי בכתובת 127.0.0.1:11434 ללא צורך בהגדרת OLLAMA_ORIGINS.
• שומר על פרטיות מלאה: אפס אנליטיקס, אפס שרתים חיצוניים, ואפס איסוף מידע. מיפוי המחברות נשמר רק בדפדפן שלך.

הבהרה: מדובר בחיבור לא-רשמי ל-NotebookLM המשתמש בחשבון האישי שלך בדפדפן זה בלבד.
```

## Privacy Practices (נדרש באשף האישור של Google)

### Single Purpose Description
```text
Relays user-initiated study tutor requests between the Mikbatz 2 study web app (tp4441.github.io) and the user's own authenticated NotebookLM session or optional local Ollama server on 127.0.0.1:11434.
```

### Justification for `permissions` (`storage`)
- `storage`:
  `Used exclusively for in-memory chrome.storage.session caching (RAM only, never written to disk, cleared automatically on browser close or sign-out) so short-lived NotebookLM tokens and source ID lists survive MV3 service worker sleep cycles without extra round trips.`

### Justification for `host_permissions`
- `https://notebook.google.com/*` and `https://notebooklm.google.com/*`:
  `Required so the user can list their own NotebookLM notebooks and send study questions using their existing signed-in browser session, without copying cookies or running external scripts.`
- `http://127.0.0.1:11434/*` and `http://localhost:11434/*`:
  `Optional local-only transport so users who run Ollama on their own computer can connect without manually configuring CORS environment variables (OLLAMA_ORIGINS).`

### Justification for `content_scripts`
- `https://tp4441.github.io/*`, `http://127.0.0.1/*`, `http://localhost/*`:
  `Provides a strict origin-allowlisted and action-allowlisted window.postMessage bridge exclusively for the Mikbatz 2 study site (and local development) to communicate with the extension without probing localhost ports on page load.`

### Data Usage Checkboxes
- **Does this extension collect or transmit user data?** **No** (no remote developer server, no analytics, no telemetry, no credentials stored).
- **Are you using remote code?** **No** (100% bundled MV3 JS, zero remote `<script>` or `eval`).

## Reviewer Notes (לבודקים של Google)
```text
This extension only activates on https://tp4441.github.io/* (plus localhost/127.0.0.1 for dev) and opens no background tabs or popups.
To test: install the extension, open https://tp4441.github.io/MIKBATZ2_SHAIT/ on a desktop browser (width >= 1024px), click the floating cat button in the corner (or press "A"), and note Step 1 automatically displays as installed. Clicking the extension toolbar icon shows live connection status for NotebookLM and optional local Ollama.
```

## נכסים ויזואליים להכנה לפני הגשה
- **Store icon (128×128):** כבר מוכן ב-`extension/icons/icon128.png`.
- **Screenshots (1280×800):** צילומי המסך מההרצה האחרונה (`desktop_with_extension_detected.png`, `desktop_light_onboarding.png`, `desktop_dark_onboarding.png`) מוכנים לבדיקה ולהתאמה.
- **Promo tile קטן (440×280):** אופציונלי / מומלץ בעת העלאה לחנות.

## לאחר האישור בחנות
1. העתק את כתובת התוסף המאושר (`https://chromewebstore.google.com/detail/...`).
2. החלף את השורה `const DR_HATUL_EXTENSION_URL = ...` בראש `medgemma-chat.js`.
3. הרץ `node tools/bump-versions.mjs` ובצע commit/push.
