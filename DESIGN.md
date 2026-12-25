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
  text-muted: "#5F566C"
  shell-bg: "#DFD3EE"
  shell-border: "#E5DCF2"
  primary: "#6437A5"
  primary-hover: "#532B8C"
  primary-soft: "#EEE5F8"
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
  dark-text-muted: "#B7A9D4"
  dark-shell-bg: "#241142"
  dark-shell-border: "#4C1D95"
  dark-primary: "#7C3AED"
  dark-primary-hover: "#6D28D9"
  dark-primary-ink: "#C4B5FD"
typography:
  fontFamily: '"Heebo", "Segoe UI", "Arial", sans-serif'
  weights: "400, 500, 600, 700, 800"
  fontFeature: "tnum"
rounded:
  sm: "8px"
  md: "12px"
  lg: "16px"
  pill: "999px"
gameBridge:
  gold: "#D99B26"
  gold-dark: "#F0B63F"
  xp-cyan: "#189AB4"
  xp-cyan-dark: "#35C9E8"
  frame-border: "#D9C8F0"
  frame-border-dark: "#57459C"
  badge-bg: "#F3ECFC"
  badge-bg-dark: "#261B4D"
---

# Design System: Mikbatz 2 Purple Study

מקור האמת לערכים הוא משתני ה־CSS בראש `styles.css` (`:root` ו־`[data-theme="dark"]`).
אם מסמך זה סותר את ה־CSS, ה־CSS קובע ויש לעדכן את המסמך.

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
  צבעים אלה שמורים למשוב קליני בלבד, לא לקישוט.
- **Text** (`#302A38` / muted `#5F566C` בהיר; `#F5F3FF` / `#B7A9D4` כהה).

## Typography

Heebo במשקלים 400–800, עם `tabular-nums` לכל מונה, טיימר, אחוז ותא מטריצה,
כדי שמספרים לא יזיזו layout. מונחים רפואיים באנגלית וערכי מעבדה מרונדרים
LTR בתוך הטקסט העברי בלי שיבוש דו־כיווני.

## Rules

- **Dual-Surface Craft Rule:**
  - **משטחי למידה קליניים** (`תרגול`, `סימולציה`, `תיקון טעויות`, `כרטיסיות`, `אנליטיקה`, `חכמת ההמונים`): שקטים, ממוקדי קריאה, אייקוני SVG אחידים בקו `1.75px`, ללא הסחות דעת וללא חגיגות קופצות באמצע שאלה.
  - **מעטפת התקדמות משחקית** (`בית`, `סיכום סשן`, `תוצאות סימולציה`, `עליית רמה`, `הישגים`, `לידרבורד`, `חנות ואזור החתולים`): מחברת את פלטת הסגול עם טוקני הגשר (`--game-accent-gold`, `--game-xp-cyan`, `--game-frame-border`, `--game-badge-bg`) ודמות ד״ר חתול.
- **Clinical Contrast Rule:** ירוק/אדום/ענבר רק למשוב תשובות, ערעור, סימון
  ומפת מוכנות — לא למיתוג מצבים או לקישוט.
- **White-Plate Imaging Rule:** תמונות קליניות תמיד על רקע `#FFFFFF`, גם במצב
  כהה, כדי שגרידים ותרשימים לא יתהפכו.
- **Spoiler Rule:** הערות קהילה סגורות בכניסה לשאלה ונפתחות רק בפעולה מפורשת.
- **Touch Rule:** יעדי מגע מרכזיים במובייל לפחות 44–46px, עם safe-area
  בסרגל הניווט התחתון.
- **Focus Rule:** `:focus-visible` נראה בבירור בכל פקד אינטראקטיבי.
- אייקוני UI הם SVG מוטבעים בקו `1.75px`; אימוג'י שמורים לזהויות אנונימיות
  ולטון החברי של Dr. Hatul, לא כתחליף לאייקוני פעולה מרכזיים.

## Components

- **Buttons:** רדיוס `8px`; ראשי סגול מלא עם טקסט לבן, משני על `--surface-2`
  עם גבול `--border`.
- **Cards:** רדיוס `12px` (`--radius`) לכרטיסים ומקומות פנימיים, `16px` (`--radius-lg`) למודאלים ודיאלוגים, משטח `--surface`, גבול `1px solid var(--border)`, צל רך `--shadow`; שכבות צפות ב־`--shadow-elevated`.
- **Native Dialogs (`MikbatzDialogs`):** דיאלוגי אישור והזנה בנויים על `<dialog>` נייטיבי (`showModal()`), ללא `confirm()`/`prompt()`, עם `autofocus` על "ביטול" בפעולות הרסניות, הכלה של גלילה (`overscroll-behavior: contain`) ואנימציית כניסה/יציאה המכבדת `prefers-reduced-motion`.
- **Chips & pills:** רדיוס `999px`; פעיל במילוי `--primary` וטקסט לבן.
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
  כרטיס דוקטור חתול הוא חריג מכוון: כרטיס דמות ממשחק (`.cat-hud`) עם מסגרת זהב, גופן
  פיקסלים (Handjet) ומד התקדמות תכלת, עם פלטת יום בבהיר ופלטת לילה בכהה. אותו סגנון חל על חלונות החנות ואזור החתולים (`.cat-win`), ולא מעבר להם. בחנות רק מדף הפריטים נגלל; החתול והקנייה בחדר מדידה קבוע, ותמונת כל פריט היא תקריב שלו.
- **Dr. Hatul drawer:** מגירת צ'אט נפרדת עם טאבים "השאלה הנוכחית"/"שיחה כללית",
  בחירת מנוע AI והגדרות חיבור; במובייל הופכת לגיליון תחתון.

## Do / Don't

- **Do** להשאיר את כרטיס השאלה מעל הקיפול בדסקטופ ובמובייל.
- **Do** לשמור על גבולות hairline והיררכיית משטחים במקום צללים כבדים.
- **Don't** להכניס גוון מותג שני שמתחרה בסגול או בצבעי המשוב הקליניים.
- **Don't** לפתוח הערות קהילה או את Dr. Hatul אוטומטית בטעינת שאלה.
- **Don't** לתעד כאן ערך צבע שאינו קיים ב־`styles.css`.
