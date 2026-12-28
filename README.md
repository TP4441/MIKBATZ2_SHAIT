# תרגול מבחני עבר – מקבץ 2 🩺

אפליקציית ווב בעברית (RTL) לתרגול מבחני עבר של מקבץ 2 ברפואה: תרגול חופשי,
סימולציית מבחן מתוזמנת, תיקון טעויות, כרטיסיות ואנליטיקת מוכנות — עם הערות
קהילה אנונימיות, סנכרון בין מכשירים וצ'אט AI בשם Dr. Hatul.

האתר החי מתפרסם ב־GitHub Pages ומדבר עם Cloudflare Worker בשם `mikbatz2-api`.

## מה יש באתר

- **תרגול** — סינון לפי מבחן/שנה, נושא ותת־נושא, חיפוש חופשי, ערבוב שאלות
  ומסיחים, מחיקת מסיחים, סימון שאלות לא בטוחות ותמונות קליניות עם zoom/pan.
- **סימולציית מבחן** — מבחן עבר מלא או סימולציה מותאמת עם טיימר ומפת שאלות.
  אפשר לבחור סימולציה רגילה (חשיפה רק בהגשה) או **תרגול סימולציה**, שבו
  התשובה וההסבר נחשפים מיד אחרי כל מענה והתשובה ננעלת.
- **תיקון טעויות** — תרגול ממוקד של שאלות שנטעו או סומנו כלא בטוחות.
- **כרטיסיות** — חזרה מהירה על שאלות.
- **אנליטיקה** — דיוק והתקדמות לפי נושא ושנה.
- **הערות קהילה** — הערות ותגובות אנונימיות על שאלות, עם דיווח על בעיות
  בשאלה/במסיחים ומתינות מנהל.
- **סנכרון** — התקדמות נשמרת בדפדפן ומסונכרנת בין מכשירים באמצעות קוד סנכרון.
- **Dr. Hatul** — צ'אט AI על השאלה הנוכחית או שיחה כללית, עם מנועים
  היברידי (MedGemma + Gemini), ‏Gemini בלבד, Ollama מקומי או NotebookLM לפי נושא.

## ארכיטקטורה

```text
דפדפן (GitHub Pages, קבצים סטטיים)
  index.html + styles.css + app.js + questions_data.js + מודולי JS נוספים
  localStorage: התקדמות, ערכה, זהות, מטמון הערות קהילה
        │
        │ HTTPS
        ▼
Cloudflare Worker: mikbatz2-api  (worker/src/index.js)
  ├── D1 (binding: DB, מסד mikbatz2-db) — זהויות, סנכרון, הערות, ניהול, טלמטריה
  └── R2 (binding: NOTE_IMAGES, דלי mikbatz2-note-images) — תמונות מצורפות להערות
```

- הלקוח הוא HTML/CSS/JS בלי שלב build. `index.html` טוען את הסקריפטים
  בסדר קבוע בסוף הקובץ; `questions_data.js` הוא בנק השאלות.
- כתובת ה־API המוגדרת בקוד היא
  `https://mikbatz2-api.mikbatz1-tal.workers.dev` (ראו `DEFAULT_CLOUD_API_BASE`
  ב־`app.js`).
- מפתח Gemini של Dr. Hatul מוזן על ידי המשתמש ונשמר מקומית בדפדפן שלו בלבד.

## מבנה הריפו

| נתיב | תפקיד |
|---|---|
| `index.html` | שלד האתר וכל הדיאלוגים |
| `styles.css` | עיצוב, כולל ערכות בהיר/כהה (סגול) |
| `app.js` | לוגיקת האפליקציה המרכזית |
| `questions_data.js` | בנק השאלות שהאתר טוען |
| `Cluster-2-Topics.json`, `topics.js` | טקסונומיית תתי־נושאים ומיפוי שאלות |
| `Cluster-2-Recall-Groups.json`, `recall-groups.js` | קבוצות recall |
| `custom-questions.js` | שאלות מותאמות/תרגוליישן |
| `medgemma-chat.js`, `medgemma-skills.js` | צ'אט Dr. Hatul |
| `drawboard.js`, `export.js`, `qr.js`, `dialog-controls.js`, `quotes-ticker.js` | לוח ציור, ייצוא, QR, דיאלוגים וציטוטים |
| `images/`, `assets/` | תמונות קליניות ואייקונים |
| `worker/src/index.js` | ה־Cloudflare Worker |
| `worker/schema.sql`, `worker/migrations/` | סכמת D1 ומיגרציות |
| `wrangler.toml` | קונפיגורציית Cloudflare הסמכותית (מקור אמת); `worker/wrangler.toml` הוא מראה להרצות מתוך `worker/` |
| `tests/`, `test-ux.cjs`, `worker/test_*.mjs` | טסטים |
| `PRODUCT.md`, `DESIGN.md` | מסמכי מוצר ועיצוב |
| `import_topics.py` | ייבוא סיווגי תתי־נושא ל־`Cluster-2-Topics.json` |

שימו לב: סקריפטי בניית הנתונים המקומיים (`build_exam_app.py`, `server.py`)
אינם חלק מהריפו (הם ב־`.gitignore`), ולכן אי אפשר לשחזר את בנק השאלות
מהריפו לבדו. `questions_data.json` הגולמי גם הוא אינו בריפו.

## הרצה מקומית

הלקוח סטטי, ולכן כל שרת קבצים מקומי עובד:

```bash
python -m http.server 8000
# ואז לפתוח http://localhost:8000
```

במצב זה האתר עדיין פונה ל־Worker בפרודקשן, אלא אם משנים את כתובת ה־API.
לפיתוח ה־Worker עצמו:

```bash
npx wrangler dev --config wrangler.toml
```

סודות מקומיים נכנסים לקובץ `.dev.vars` שאינו נכנס ל־git, למשל:

```text
ADMIN_PASSWORD=your_local_password
```

## טסטים

יש `package.json` בלי תלויות; הפקודה האחת מריצה הכול:

```bash
npm test
```

זה כולל בדיקת syntax, בדיקת תקינות בנק השאלות, טסטי יחידה, `test-ux`,
טסטי Worker ו־smoke HTTP. טסט האינטגרציה `worker/test_worker.mjs` דורש
Worker מקומי רץ ומופעל בנפרד עם `npm run test:worker:integration`.
קובץ GitHub Actions מוכן ב־`docs/github-actions-ci.yml` (להעתקה אל
`.github/workflows/ci.yml` כדי להפעיל CI אוטומטי).

## פרסום

- **אתר:** GitHub Pages מהענף הראשי של הריפו. האתר מסומן
  `noindex, nofollow` ו־`robots.txt` חוסם אינדוקס, אבל זה אינו בקרת גישה —
  מי שיש לו את הקישור יכול להיכנס.
- **Worker:** Cloudflare Workers Builds מהשורש של הריפו, לפי `wrangler.toml`
  שבשורש (`main = "worker/src/index.js"`). זהו קובץ הקונפיגורציה היחיד;
  אין לערוך עותק נוסף בתוך `worker/`.
- **סוד בפרודקשן:** `ADMIN_PASSWORD` מוגדר כסוד Cloudflare, לא בקוד:

```bash
npx wrangler secret put ADMIN_PASSWORD --config wrangler.toml
```

- **מסד נתונים:** סכמה ב־`worker/schema.sql`, שינויים נוספים כמיגרציות
  ממוספרות ב־`worker/migrations/`. לפני מיגרציה בפרודקשן יש לגבות את D1.

## פרטיות ונתונים

- התקדמות, ערכה וזהות אנונימית נשמרות ב־`localStorage` של הדפדפן.
- סנכרון, הערות קהילה, נוכחות online ונתוני ניהול נשמרים ב־D1;
  תמונות שמצורפות להערות נשמרות ב־R2 ונגישות ב־URL ציבורי.
- "אנונימי" פירושו כינוי בדוי, לא היעדר מוחלט של נתונים בשרת.
- מפתח Gemini אישי נשמר רק בדפדפן של המשתמש שהזין אותו.

מדיניות הפרטיות ושמירת הנתונים המלאה: [docs/PRIVACY.md](docs/PRIVACY.md).

## תרומה ותחזוקה

- שינויי תוכן שאלות עוברים דרך צינור הנתונים המקומי של המתחזק; אל תערכו
  את `questions_data.js` ידנית בלי לעדכן את המקור.
- לפני merge: להריץ את הטסטים הרלוונטיים ולוודא שהאתר נטען בלי שגיאות
  קונסול במובייל ובדסקטופ.
- אין קובץ רישיון בריפו; כל הזכויות שמורות לבעלי הריפו אלא אם צוין אחרת.
