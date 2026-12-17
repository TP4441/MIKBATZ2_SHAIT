# Production checklist — ערמת התיקונים + פיילוטי UX

נכתב 2026-12-17 על בסיס מעבר על כל הענף (`pilot/ux-ideas-all`, PRs #1–#9 בעותק הפרטי).
המקורי (`TP4441/MIKBATZ2_SHAIT`) זהה ל־`main` של העותק — אין drift.

## מצב מאומת
- [x] כל 9 ה־PRs ירוקים ב־CI (syntax, גרסאות assets, ולידציית 1,096 שאלות, טסטי יחידה/UX/API/Worker, smoke).
- [x] אין סודות ב־diff (נסרק: מפתחות Google/GitHub/OpenAI, מפתחות פרטיים).
- [x] `?api=` זר חסום + טסט; CSP ב־`index.html`; טוקן admin ל־24 שעות.
- [x] asset hashes ו־precache של ה־service worker מסונכרנים (נבדק ב־CI).
- [x] אין placeholders/TODO במסמכי הפרטיות וה־README.

## סדר מיזוג (בדיוק כך)
1. PR #1 CI → 2. #2 אבטחה → 3. #3 תיעוד → 4. #4 ביצועים → 5. #5 ארכיטקטורה →
6. #6 UX/PWA → 7. #7 פרטיות → 8. #8 HUD/ריכוז → 9. #9 כיול/Ctrl+K/סיכום.
אחרי כל מיזוג: לעדכן את הבא בתור על `main` החדש ולחכות ל־CI ירוק.

## פריסה
- [ ] GitHub Pages: מתפרסם מ־`main` אוטומטית אחרי מיזוג (לוודא בהגדרות המקורי).
- [ ] Worker: לפרוס ידנית (`wrangler deploy` מהשורש — `wrangler.toml` בשורש הוא הקובע).
      שינויי Worker בערמה: קיצור TTL טוקן, `WORKER_VERSION` 2026.12.17.1, הערות תיעוד.
      אין מיגרציית D1 חדשה בערמה.
- [ ] לוודא ש־Workers Builds (אם פעיל) מצביע על קובץ ה־wrangler בשורש, ורק אז למחוק את `worker/wrangler.toml`.

## החלטות בעלים לפני פרודקשן
- [ ] `DEFAULT_D1_DATABASE_ID` בקוד (`60baa58e…`) שונה מה־binding ב־wrangler (`cdb84971…`).
      ה־binding קובע בפריסה רגילה; ליישר את ה־fallback או לאשר שהוא מכוון.
- [ ] CORS של ה־Worker הוא `*` — מתאים ל־API אנונימי ציבורי; לצמצם ל־origin של Pages אם רוצים.
- [ ] מדיניות שמירת נתונים/מחיקה ב־`docs/PRIVACY.md` — לאשר נוסח סופי.
- [ ] PR #3 הישן במקורי (מ־2026-12-06) — לסגור או לעדכן.

## בדיקה ידנית בדפדפן (חובה לפני מיזוג למקורי)
- [ ] קונסול נקי משגיאות CSP; Dr. Hatul (Gemini/NotebookLM/מקומי), תמונות הערות, admin, PayBox.
- [ ] Network: מודולים כבדים (Dr. Hatul, export, drawboard, QR) נטענים רק בשימוש.
- [ ] מקלדת: טאבי מצבים (חצים RTL), Ctrl+K, זהות ככפתור; קורא מסך בסיסי.
- [ ] מובייל: יעדי מגע, מצב ריכוז, ניווט תחתון דביק, כיול ביטחון.
- [ ] PWA: התקנה, עבודה offline אחרי ביקור, עדכון גרסה (toast) בלי לאבד סשן.
- [ ] סנכרון בין מכשירים + הערות קהילה אחרי פריסת ה־Worker.

## ידוע ולא חוסם
- `favicon-192x192.png` כ־148KB ואין אייקון 512/maskable — לדחוס/להוסיף בהמשך.
- lint/format/typecheck הם report-only (לא ב־`npm test`).
- `app.js`/`styles.css` עדיין מונוליתים — מפת דרכים ב־`docs/ARCHITECTURE.md`.

## Rollback
- Pages: revert של commit המיזוג ב־`main` מחזיר את האתר הקודם.
- Worker: `wrangler rollback` או פריסת הגרסה הקודמת; אין שינוי סכמה, אז אין מיגרציה הפוכה.
- Service worker: גרסת cache חדשה בכל שינוי assets; משתמשים מקבלים toast עדכון.
