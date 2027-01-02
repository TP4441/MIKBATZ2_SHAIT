---
name: Mikbatz 2 Purple Study
description: Calm purple study edition for Technion Cluster 2 medical past-exam practice, simulation, peer notes and Dr. Hatul, in bilingual Hebrew RTL/LTR.
colors:
  bg: "#FAF9FC"
  surface: "#FFFFFF"
  surface-2: "#F7F5F9"
  surface-hover: "#EFEBF5"
  border: "#E4DDE9"
  border-strong: "#CEC4DC"
  text: "#302A38"
  text-secondary: "#4B4358"
  text-muted: "#5F566C"
  shell-bg: "#DFD3EE"
  shell-border: "#D5C6E8"
  primary: "#6437A5"
  primary-hover: "#532B8C"
  primary-soft: "#EEE5F8"
  primary-ink: "#532B8C"
  success: "#15803D"
  success-soft: "#DCFCE7"
  success-ink: "#14532D"
  danger: "#B91C1C"
  danger-soft: "#FEE2E2"
  danger-ink: "#991B1B"
  warning: "#B45309"
  warning-soft: "#FEF3C7"
  warning-ink: "#92400E"
  dark-bg: "#100B1B"
  dark-surface: "#191229"
  dark-surface-2: "#231A38"
  dark-surface-hover: "#2E2249"
  dark-border: "#3B2B5C"
  dark-border-strong: "#503B7A"
  dark-text: "#F5F3FF"
  dark-text-secondary: "#D4CAE8"
  dark-text-muted: "#B7A9D4"
  dark-shell-bg: "#241142"
  dark-shell-border: "#3B2B5C"
  dark-primary: "#7C3AED"
  dark-primary-hover: "#6D28D9"
  dark-primary-ink: "#C4B5FD"
typography:
  fontFamily: '"Heebo", "Segoe UI", "Arial", sans-serif'
  fontMono: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'
  weights: "400, 500, 600"
  fontFeature: "tnum"
rounded:
  xs: "6px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  pill: "999px (circles, dots, toggles, progress bars only)"
gameBridge:
  gold: "#D99B26"
  gold-dark: "#F0B63F"
  xp-cyan: "#189AB4"
  xp-cyan-dark: "#35C9E8"
  xp-cyan-ink: "#0C6275"
  xp-cyan-ink-dark: "#67E8F9"
  btn-secondary-bg: "#F3ECFA"
  btn-secondary-border: "#D6C5EC"
  btn-secondary-hover: "#E9DCF7"
  btn-secondary-border-hover: "#B89CE0"
  btn-secondary-bg-dark: "#271C3F"
  btn-secondary-border-dark: "#4A3773"
  btn-secondary-hover-dark: "#332552"
  btn-secondary-border-hover-dark: "#6D52A8"
  frame-border: "#D9C8F0"
  frame-border-dark: "#57459C"
  badge-bg: "#F3ECFC"
  badge-bg-dark: "#261B4D"
---

# Design System: Mikbatz 2 Purple Study

מקור האמת לערכים הוא משתני ה־CSS בראש `styles.css` (`:root` ו־`[data-theme="dark"]`),
הנשענים על שכבת הטוקנים המקומית של **Open Props v1.7.23** (`vendor/open-props/tokens.css`, רישיון MIT, ללא שלב build)
לערכי ריווח (`--size-px-*` → `--sp-1..--sp-16`), רדיוס (`--radius-3` / `--radius-round` לצד מדרגות `6px`/`8px`/`12px` של המערכת)
וצללים רב-שכבתיים (`--shadow-1`, `--shadow-2`, `--shadow-4` עם `--shadow-color` ו־`--shadow-strength` מותאמים למצב בהיר וכהה).
אם מסמך זה סותר את ה־CSS, ה־CSS קובע ויש לעדכן את המסמך.

## Ambient Effect (Single Screen — Home Hero)

- בכרטיס הפתיחה במסך הבית בלבד (`#homeView .home-block[data-block="hero"]`, במצב Classic) משולב רקע שיידר עדין של **Paper Shaders** (`@paper-design/shaders@0.0.84`, רישיון Apache-2.0, גרסת vanilla JS מקומית ב־`vendor/paper-shaders/`).
- הרקע משתמש בגווני נייר נייטרליים חמים במצב בהיר וגווני לוח-לילה שקטים במצב כהה (ללא גרדיאנטים סגולים וללא זוהרים), בתקציב פיקסלים מוגבל (`minPixelRatio: 1`, `maxPixelCount: 512×288`).
- **הגנות מובייל ונגישות:** במובייל / מסך צר (`<= 768px`), מצביע מגע (`pointer: coarse`), `prefers-reduced-motion: reduce`, מצב חיסכון בנתונים (`Save-Data`), מכשירים חלשים או מצב RPG — מודולי WebGL כלל אינם נטענים ומוצג fallback CSS סטטי. בדסקטופ קיים כפתור `השהה רקע` / `הפעל רקע` (WCAG 2.2.2) הנשמר ב־`localStorage`, והקונטקסט משוחרר מיידית ביציאה ממסך הבית.

## Overview

ממשק לימוד עברי RTL רגוע בגווני סגול: רקע לבנדר בהיר (`#FAF9FC`), משטחי קריאה
לבנים, סרגל עליון סגול בהיר (`#DFD3EE`) וצבע פעולה ראשי `#6437A5`. במצב כהה
הרקע סגול־שחור (`#100B1B`), המשטחים `#191229` וצבע הפעולה `#7C3AED`.
השאלה הקלינית היא מרכז המסך; כלי עזר, הערות קהילה ו־Dr. Hatul נפתחים לפי דרישה
ולא דוחקים את השאלה.

## Colors

- **Primary purple** (`#6437A5`, hover `#532B8C`, soft `#EEE5F8`; כהה `#7C3AED`):
  פעולות ראשיות, צ'יפים פעילים, התקדמות ומיקוד.
- **Shell** (`#DFD3EE` בהיר, `#241142` כהה): סרגל עליון וניווט מצבי לימוד.
- **Semantic states** — ירוק `#15803D` לתשובה נכונה, אדום `#B91C1C` לשגויה,
  ענבר `#B45309` לערעור/סימון, כל אחד עם רקע soft ודיו ink תואמים בשני המצבים.
  צבעים אלה שמורים למשוב קליני, מצבי סינון/כלים וכפתורי דירוג SM-2.
- **Companion palette (Classic + RPG bridge)** — זהב חם (`#D99B26`, כהה `#F0B63F`) לכפתור חנות, מסגרת ד״ר חתול, רצפים ושבועי; טורקיז מרפאה (`#189AB4`, דיו `#0C6275`; כהה `#35C9E8`, דיו `#67E8F9`) למד XP, כרטיסיות וכלי ריכוז; לבנדר רך לכפתורים משניים (`--btn-secondary-bg: #F3ECFA`, גבול `#D6C5EC`, ריחוף `#E9DCF7` / `#B89CE0`; כהה `#271C3F` / `#4A3773` / `#332552` / `#6D52A8`).
- **Text** (`#302A38` / muted `#5F566C` בהיר; `#F5F3FF` / `#B7A9D4` כהה).

## Typography

`Heebo` במשקלים `400–600` (במצב Classic), עם `tabular-nums` לכל מונה, טיימר, אחוז ותא מטריצה, כדי שמספרים לא יזיזו layout. גופן מונוספייס (`--font-mono`) שמור למקשי `<kbd>`, קודי סנכרון, כתובות URL ומדדים טכניים. מונחים רפואיים באנגלית וערכי מעבדה מרונדרים LTR בתוך הטקסט העברי (`<bdi dir="ltr">`) בלי שיבוש דו-כיווני.

## Rules

- **Dual-Surface Craft Rule:**
  - **משטחי למידה קליניים** (`תרגול`, `סימולציה`, `תיקון טעויות`, `כרטיסיות`, `אנליטיקה`, `חכמת ההמונים`): שקטים, ממוקדי קריאה, משטחים אחידים ללא גרדיאנטים, ללא הילות/צללים סגולים, ללא `backdrop-filter: blur` וללא טקסט גרדיאנט. אייקוני SVG אחידים בקו `1.5px` (`stroke="currentColor"`).
  - **מעטפת מצב RPG (`data-ui-style="rpg"`):** נשמרת ללא שינוי לבחירת המשתמש (`T`).
- **Motion Rule:** עקומת easing אחידה (`--ease-out: cubic-bezier(0.22, 1, 0.36, 1)`) ומשכי `--dur-fast` (`140ms`), `--dur-med` (`200ms`), `--dur-enter` (`300ms`). ללא לופים אינסופיים דקורטיביים, ללא `transition: all` וללא עקומות קופצניות; אנימציות נשמרות רק למחווני טעינה/סנכרון חיים ולמשוב פעיל.
- **Clinical Contrast Rule:** ירוק/אדום/ענבר רק למשוב תשובות, ערעור, סימון
  ומפת מוכנות — לא למיתוג מצבים או לקישוט.
- **White-Plate Imaging Rule:** תמונות קליניות תמיד על רקע `#FFFFFF`, גם במצב
  כהה, כדי שגרידים ותרשימים לא יתהפכו.
- **Spoiler Rule:** הערות קהילה סגורות בכניסה לשאלה ונפתחות רק בפעולה מפורשת.
- **Touch Rule:** יעדי מגע מרכזיים במובייל לפחות 44–48px, עם safe-area
  בסרגל הניווט התחתון.
- **Focus & Forced Colors Rule:** `:focus-visible` נראה בבירור בכל פקד אינטראקטיבי, ותמיכה מלאה ב-`@media (forced-colors: active)`.
- אייקוני UI הם SVG מוטבעים בקו `1.5px`; אימוג׳י שמורים לארבעת אייקוני המקצועות (`SUBJECT_EMOJIS`) ולזהויות סטודנטים אנונימיות בלבד.

## Components

- **Buttons & Controls:** רדיוס `8px` (`--radius-sm`); ראשי סגול מלא (`--primary`) עם טקסט לבן והיילייט עליון עדין במצב כהה (`inset 0 1px 0 rgba(255,255,255,0.14)`), משני על לבנדר רך (`--btn-secondary-bg`) עם גבול `--btn-secondary-border` ואייקונים ב-`--primary-ink` (ובריחוף `--btn-secondary-hover` / `--btn-secondary-border-hover`). כפתור דירוג SM-2 "קשה" (`.fc-rate-btn.is-hard`) מוצג בענבר מלא (`--warning` בהיר, `#F59E0B` בכהה) להשלמת ספקטרום הדירוג.
- **Cards:** רדיוס `12px` (`--radius`) לכרטיסים, `16px` (`--radius-lg`) למודאלים ודיאלוגים, משטח `--surface`, גבול `1px solid var(--border)`, צל נייטרלי קטן בבהיר (`--shadow`) וגבול/שכבה בכהה; שכבות צפות ב-`--shadow-elevated`.
- **Native Dialogs (`MikbatzDialogs`):** דיאלוגי אישור והזנה בנויים על `<dialog>` נייטיבי (`showModal()`), ללא `confirm()`/`prompt()`, עם `autofocus` על "ביטול" בפעולות הרסניות, הכלה של גלילה (`overscroll-behavior: contain`) ואנימציית כניסה/יציאה המכבדת `prefers-reduced-motion`.
- **Chips, Tabs & Micro-badges:** צ'יפים וטאבים ברדיוס `8px` (`--radius-sm`); מיקרו-תגיות ו-`<kbd>` ברדיוס `6px` (`--radius-xs`). רדיוס `999px` שמור לעיגולים, נקודות סטטוס, מתגים ופסי התקדמות בלבד.
- **Topbar:** שורה אחת דביקה, רקע `--shell-bg`, גבול תחתון `--shell-border`:
  מותג, ניווט (בית · תרגול · סימולציה · טעויות · עוד), סנכרון, בהיר/כהה, כינוי
  ומספר המחוברים (לחיצה מציגה מי מחובר). במובייל אותם חמישה פריטים בסרגל תחתון קבוע.
- **Lecturer quote:** חלון ציטוט מעל הניווט בכל המסכים, פתוח כברירת מחדל, עם שני
  כפתורים בלבד (ציטוט הבא / קפל חלון). נגלל החוצה עם העמוד; מוסתר במצב ריכוז.
- **Home dashboard:** עמוד הכניסה: "המשך מאיפה שעצרת", שלוש כניסות, מוכנות
  לפי מקצוע, השבוע שלי, קהילה ודוקטור חתול. מצב ריק מפורש כשאין נתון; מהערות
  הקהילה מוצגים רק הכותב והשאלה. המשתמש יכול לשנות את סדר הבלוקים (גרירה או
  חצים) בתוך רשת של שתי עמודות; בלוק ללא בן זוג בשורה נמתח לרוחב מלא. הסדר נשמר
  במכשיר בלבד. באזור החתולים מוצג אימוג׳י הכינוי בלבד, בלי שם.
  כרטיס דוקטור חתול והדאשבורד במצב ברירת המחדל `data-ui-style="rpg"` מאוחדים תחת שפת עולם ד״ר חתול (מרפאת יום בבהיר ומשמרת לילה בכהה): מסגרות זהב ואינדיגו, גופן פיקסלים (`Handjet`) לכותרות וכפתורי ניווט, `Heebo` נקי לקריאת שאלות והסברים קליניים, פסי התקדמות 10-סגמנטים, 4 דלתות קווסט (`תרגול חופשי` · `כרטיסיות` · `סימולציית מבחן` · `תיקון טעויות`), תגית מטבעות חיה בסרגל העליון ויוצר כרטיסיות אישיות בתוך צ'אט ד״ר חתול. אותה שפה עיצובית מוחלת בעקביות על כל המגירות, המודאלים, ה-`<dialog>`ים, לוח הציור, האנליטיקה, הלידרבורד וחכמת ההמונים. מצב `data-ui-style="classic"` ("סגול נקי") נשמר ללא שינוי לבחירת המשתמש.
- **Flashcards (SRS):** טאב ייעודי (`#flashcardView`) עם מנוע SM-2 משופר (`flashcards-engine.js`), שליפה אקטיבית (מסיחים מוסתרים כברירת מחדל), סולם רמזים מדורג, מצב אמת/שקר, חפיסת `שאלות שעניתי כבר`, חפיסת `הכרטיסיות שלי` (ידניות ומד״ר חתול), ושני מצבי דירוג (`4 דרגות: 1–4` או `מהיר: 1 ידעתי · 2 לא ידעתי`).
- **Dr. Hatul drawer:** מגירת צ'אט נפרדת עם טאבים "השאלה הנוכחית"/"שיחה כללית", בחירת מנוע AI והגדרות חיבור, ויצירת כרטיסייה אינטראקטיבית עם תצוגה מקדימה בתוך בועת הצ'אט (`:::flashcard`); במובייל הופכת לגיליון תחתון.

## Do / Don't

- **Do** להשאיר את כרטיס השאלה מעל הקיפול בדסקטופ ובמובייל.
- **Do** לשמור על גבולות hairline והיררכיית משטחים במקום צללים כבדים.
- **Don't** להכניס גוון מותג שני שמתחרה בסגול או בצבעי המשוב הקליניים.
- **Don't** לפתוח הערות קהילה או את Dr. Hatul אוטומטית בטעינת שאלה.
- **Don't** לתעד כאן ערך צבע שאינו קיים ב־`styles.css`.
