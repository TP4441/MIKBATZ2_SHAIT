// @ts-check
(function () {
  "use strict";

  // Home dashboard: pure calculations, HTML rendering and the block order editor.
  // app.js builds the model from the same data and definitions the analytics
  // view uses, and handles the [data-home-action] clicks.

  const DAY_MS = 86400000;
  const WEEKDAYS = ["א׳", "ב׳", "ג׳", "ד׳", "ה׳", "ו׳", "ש׳"];
  const MIN_ANSWERED_FOR_WEAK = 3; // same threshold as smartNext() in app.js

  const ICONS = {
    practice: '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
    flashcard: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M7 3h10"/><path d="M7 11h6"/><path d="M7 15h4"/>',
    shop: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>',
    cat: '<path d="M4 4l3 3h10l3-3v8a8 8 0 0 1-16 0V4Z"/><circle cx="9" cy="13" r="1"/><circle cx="15" cy="13" r="1"/><path d="M11 16h2"/>',
    paw: '<circle cx="11" cy="4" r="2"/><circle cx="18" cy="8" r="2"/><circle cx="20" cy="16" r="2"/><path d="M9 10a5 5 0 0 1 5 5v3.5a3.5 3.5 0 0 1-6.84 1.05Q6.52 17.48 4.46 16.84A3.5 3.5 0 0 1 5.5 10Z"/>',
    exam: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5"/><path d="M9 2h6"/>',
    drill: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z"/>',
    trophy: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
  };
  const GOAL_OPTIONS = [10, 20, 40, 60];
  // Same pixel coin as the top bar.
  const COIN = '<svg class="hero-coin" viewBox="0 0 10 10" shape-rendering="crispEdges" aria-hidden="true"><path fill="#7a4a10" d="M3 0h4v1h2v2h1v4h-1v2h-2v1h-4v-1h-2v-2h-1v-4h1v-2h2z" /><path fill="#ffcf4a" d="M3 1h4v1h1v1h1v4h-1v1h-1v1h-4v-1h-1v-1h-1v-4h1v-1h1z" /><path fill="#fff3b8" d="M3 2h2v1h-2v2h-1v-2h1z" /><path fill="#c47f1c" d="M5 3h1v4h-1z" /></svg>';

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function ico(name) {
    return `<svg class="ui-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;
  }

  function pct(part, whole) {
    return whole > 0 ? Math.round((part / whole) * 100) : 0;
  }

  // dailyStats keys are UTC dates (todayKey() in app.js).
  function shiftDay(key, delta) {
    return new Date(Date.parse(`${key}T00:00:00Z`) + delta * DAY_MS).toISOString().slice(0, 10);
  }

  function answeredOn(dailyStats, key) {
    return Math.max(0, Number(dailyStats?.[key]?.answered) || 0);
  }

  function lastSevenDays(dailyStats, todayKey) {
    const days = [];
    for (let back = 6; back >= 0; back -= 1) {
      const key = shiftDay(todayKey, -back);
      days.push({
        key,
        count: answeredOn(dailyStats, key),
        label: back === 0 ? "היום" : WEEKDAYS[new Date(`${key}T00:00:00Z`).getUTCDay()],
      });
    }
    return days;
  }

  // A day with no answers yet does not break the streak until it is over.
  function computeStreak(dailyStats, todayKey) {
    let key = answeredOn(dailyStats, todayKey) > 0 ? todayKey : shiftDay(todayKey, -1);
    let streak = 0;
    while (answeredOn(dailyStats, key) > 0) {
      streak += 1;
      key = shiftDay(key, -1);
    }
    return streak;
  }

  function subjectReadiness(questions, attempts, getSubject, subjects) {
    const rows = new Map(subjects.map((s) => [s, { key: s, total: 0, answered: 0, correct: 0 }]));
    for (const q of questions) {
      const row = rows.get(getSubject(q));
      if (!row) continue;
      row.total += 1;
      const attempt = attempts?.[q.id];
      if (!attempt) continue;
      row.answered += 1;
      if (attempt.isCorrect) row.correct += 1;
    }
    return Array.from(rows.values());
  }

  function weakestSubject(rows) {
    let weakest = null;
    for (const row of rows) {
      if (row.answered < MIN_ANSWERED_FOR_WEAK || row.correct >= row.answered) continue;
      if (!weakest || row.correct / row.answered < weakest.correct / weakest.answered) weakest = row;
    }
    return weakest ? weakest.key : null;
  }

  // Author and question only: note text could give away the answer.
  function recentNotes(communityNotes, limit) {
    const notes = [];
    for (const [qId, byUser] of Object.entries(communityNotes || {})) {
      for (const entry of Object.values(byUser || {})) {
        const hasText = typeof entry?.text === "string" && entry.text.trim();
        const hasImages = Array.isArray(entry?.images) && entry.images.length > 0;
        if (!hasText && !hasImages) continue;
        notes.push({ qId, author: entry.author || "אנונימי", emoji: entry.emoji || "👤", updatedAt: Number(entry.updatedAt) || 0 });
      }
    }
    return notes.sort((a, b) => b.updatedAt - a.updatedAt).slice(0, limit);
  }

  // An open simulation wins over "continue", which wins over the welcome card.
  function heroKind({ activeSim, hasHistory }) {
    if (activeSim) return "sim";
    return hasHistory ? "continue" : "new";
  }

  function button(action, label, primary) {
    return `<button type="button" class="${primary ? "btn-primary" : "btn-secondary"} home-btn" data-home-action="${action}">${label}</button>`;
  }

  function buildCatSpeech(model) {
    const kind = heroKind(model);
    if (kind === "sim") {
      return `יש לך סימולציה פתוחה (${model.activeSim.answered}/${model.activeSim.total}). ממשיכים לפני שהטיימר מתקרר?`;
    }
    const g = model.dailyGoal;
    if (g && g.completed) {
      return "מיאו! היעד היומי הושלם! זמן מצוין לסיבוב קצר בכרטיסיות או ביקור בחנות.";
    }
    const due = Number(model.flashcards?.dueCount) || 0;
    if (due > 0 && g && g.remaining > 0) {
      return `עוד ${g.remaining === 1 ? "שאלה אחת" : `${g.remaining} שאלות`} ליעד היומי, ו־${due === 1 ? "כרטיסייה אחת ממתינה" : `${due} כרטיסיות ממתינות`} לחזרה היום.`;
    }
    if (due > 0) {
      return `${due === 1 ? "כרטיסייה אחת מחכה" : `${due} כרטיסיות מחכות`} לחזרה היום — שליפה קצרה עכשיו חוסכת שכחה לפני המבחן!`;
    }
    if (g && g.todayAnswered > 0 && g.remaining > 0) {
      return `קצב מעולה! עוד ${g.remaining === 1 ? "שאלה אחת" : `${g.remaining} שאלות`} להשלמת היעד היומי.`;
    }
    if ((Number(model.streak) || 0) >= 3) {
      return `רצף של ${model.streak === 1 ? "יום אחד" : `${model.streak} ימים`} ברציפות! שאלה אחת עכשיו ושומרים על הלהבה.`;
    }
    if (kind === "new") {
      return "ברוכים הבאים למרפאה! בואו נתחיל בשאלה ראשונה או בכרטיסיית שליפה אקטיבית.";
    }
    return "מוכנים למשמרת? עצרנו במקום מעולה — אפשר להמשיך ישר לתרגול או לכרטיסיות.";
  }

  function renderHero(model) {
    const kind = heroKind(model);
    const cat = model.cat || { level: 1, into: 0, span: 0, svg: "" };
    const art = cat.svg || '<img src="assets/dr-gemma/idle.png" alt="" />';
    let kicker;
    let title;
    let sub;
    let primaryAction;
    if (kind === "sim") {
      const sim = model.activeSim;
      kicker = "סימולציה פתוחה";
      title = sim.label;
      sub = `${sim.answered} מתוך ${sim.total} נענו · ${sim.timeText}`;
      primaryAction = button("resume-sim", "המשך סימולציה", true) + (sim.running ? "" : button("discard-sim", "מחק", false));
    } else if (kind === "continue") {
      const next = model.next;
      kicker = "קווסט יומי";
      title = "המרפאה של ד״ר חתול";
      sub = next
        ? `${model.totalQuestions.toLocaleString("he")} שאלות · עצרת ב${next.modeLabel} · ${next.exam} · שאלה ${next.num}`
        : `${model.totalQuestions.toLocaleString("he")} שאלות · אפשר לשנות את הסינון בעמוד התרגול`;
      primaryAction = button("continue", "צא לתרגול!", true);
    } else {
      kicker = "קווסט יומי";
      title = "המרפאה של ד״ר חתול";
      sub = `${model.totalQuestions.toLocaleString("he")} שאלות ממבחני עבר מחכות לך — מתחילים מכל מקצוע`;
      primaryAction = button("continue", "התחל לתרגל", true) + button("tour", "מדריך קצר", false);
    }
    const streakLabel = model.streak === 1 ? "רצף יום אחד" : model.streak > 1 ? `רצף ${model.streak} ימים` : "התחל רצף היום";
    const speech = buildCatSpeech(model);
    const g = model.dailyGoal;
    const meter = (cls, now, max, width, label) =>
      `<div class="home-goal-bar ${cls}" role="progressbar" aria-label="${label}" aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${Math.min(now, max)}"><i style="width:${width}%"></i><b class="tabular-text" dir="ltr"><span>${now} / ${max}</span></b></div>`;
    const xpMeter = `<div class="hero-meter">
        <div class="hero-meter-head tabular-text">
          <span class="hero-meter-name">הדרך לרמה ${cat.level + 1}</span>
          <span class="hero-meter-note">${cat.span ? `עוד ${cat.span - cat.into} נקודות` : "טוען את ההתקדמות…"}</span>
        </div>
        ${cat.span ? meter("is-xp", cat.into, cat.span, pct(cat.into, cat.span), "התקדמות לרמה הבאה") : '<div class="home-goal-bar is-xp"></div>'}
      </div>`;
    const goalMeter = g
      ? `<div class="hero-meter">
        <div class="hero-meter-head tabular-text">
          <span class="hero-meter-name${g.completed ? " is-done" : ""}">${ico(g.completed ? "check" : "target")}${g.completed ? "יעד יומי הושלם" : "יעד יומי"}</span>
          <span class="hero-meter-note">${g.completed ? "בונוס רצף שמור!" : `עוד ${g.remaining} להשלמה`}</span>
          <span class="home-goal-presets" role="group" aria-label="בחירת יעד יומי">${GOAL_OPTIONS.map((n) => `<button type="button" class="home-goal-chip${g.goal === n ? " active" : ""}" data-home-action="daily-goal" data-goal="${n}" aria-pressed="${g.goal === n}" title="יעד של ${n} שאלות ביום">${n}</button>`).join("")}</span>
        </div>
        ${meter(g.completed ? "is-goal is-done" : "is-goal", g.todayAnswered, g.goal, g.pct, "התקדמות ליעד היומי")}
      </div>`
      : "";
    const fc = model.flashcards || { dueCount: 0, personalCount: 0 };
    const ach = model.achievements;
    const points = Number(cat.points) || 0;
    const stat = (action, icon, value, label) =>
      `<button type="button" class="hero-stat" data-home-action="${action}">${icon}<b class="tabular-text">${value}</b><span>${label}</span></button>`;
    // #catPointsBalance and #btnCatShop are updated live by cat-shop.js.
    return `<section class="card home-hero">
      <div class="hero-avatar-wrap">
        <div class="cat-portrait-frame cat-bob" aria-hidden="true"><div class="cat-portrait-inner">${art}</div></div>
        <span class="hero-level-ribbon tabular-text">רמה ${cat.level}</span>
      </div>
      <div class="home-hero-copy">
        <div class="home-kicker">
          <span class="hero-kicker-badge">${kicker}</span>
          <span class="hero-streak-text tabular-text">${escapeHtml(streakLabel)}</span>
        </div>
        <h2 class="home-title">${escapeHtml(title)}</h2>
        <div class="home-sub tabular-text">${escapeHtml(sub)}</div>
      </div>
      <div class="hero-bubble">${escapeHtml(speech)}</div>
      <div class="hero-ctas">
        ${primaryAction}
        <button type="button" class="btn-secondary home-btn hero-cta-half is-gold cat-shop-btn" id="btnCatShop" data-home-action="shop" aria-haspopup="dialog">${ico("shop")}<span>חנות</span></button>
        <button type="button" class="btn-secondary home-btn hero-cta-half" data-home-action="cat-area" aria-haspopup="dialog">${ico("paw")}<span>אזור החתולים</span></button>
      </div>
      <div class="hero-meters">${xpMeter}${goalMeter}</div>
      <div class="hero-stats">
        ${stat("shop", COIN, `<span id="catPointsBalance">${points.toLocaleString("he")}</span>`, "נקודות")}
        ${stat("flashcard", ico("flashcard"), fc.dueCount, "כרטיסיות לחזרה")}
        ${stat("flashcard-personal", ico("edit"), fc.personalCount, "הכרטיסיות שלי")}
        ${ach ? stat("achievements", ico("trophy"), `<bdi dir="ltr">${ach.unlockedCount}/${ach.totalCount}</bdi>`, "הישגים") : ""}
      </div>
    </section>`;
  }

  function renderEntries(model) {
    const fc = model.flashcards || { dueCount: 0, personalCount: 0 };
    const entry = (action, icon, label, big, caption, doorClass) =>
      `<button type="button" class="card home-entry ${doorClass}" data-home-action="${action}">
        <span class="quest-door-ico">${ico(icon)}</span>
        <span class="quest-door-body">
          <b>${label}</b>
          <span class="home-big tabular-text">${big}</span>
          <span class="home-cap">${caption}</span>
        </span>
      </button>`;
    const hasScore = Number.isFinite(model.lastSimScore);
    const fcBig = fc.dueCount > 0 ? fc.dueCount.toLocaleString("he") : (fc.personalCount > 0 ? fc.personalCount.toLocaleString("he") : "—");
    const fcCap = fc.dueCount > 0 ? "לחזרה היום" : (fc.personalCount > 0 ? "כרטיסיות אישיות" : "שליפה אקטיבית + SRS");
    return `<div class="home-entries">
      ${entry("practice", "practice", "תרגול חופשי", model.unsolved.toLocaleString("he"), "שאלות טרם נפתרו", "is-door-practice")}
      ${entry("flashcard", "flashcard", "כרטיסיות", fcBig, fcCap, "is-door-flashcard")}
      ${entry("exam", "exam", "סימולציית מבחן", hasScore ? `${model.lastSimScore}%` : "—", hasScore ? "ציון אחרון" : "עדיין לא נעשתה", "is-door-exam")}
      ${entry("drill", "drill", "תיקון טעויות", model.drillCount || "—", model.drillCount ? "ממתינות לתיקון" : "אין טעויות להשלים", "is-door-drill")}
    </div>`;
  }

  function renderSubjects(model) {
    const weak = weakestSubject(model.subjects);
    const totals = model.subjects.reduce((acc, s) => ({
      total: acc.total + (s.total || 0),
      answered: acc.answered + (s.answered || 0),
    }), { total: 0, answered: 0 });
    const overallPct = pct(totals.answered, totals.total);
    const rows = model.subjects
      .map((s) => {
        const done = pct(s.answered, s.total);
        const accuracy = s.answered ? `דיוק ${pct(s.correct, s.answered)}%` : "אין נתון";
        const barTone = done >= 75 ? "is-gold" : done >= 40 ? "is-plum" : "";
        return `<button type="button" class="home-subject" data-home-action="subject" data-subject="${escapeHtml(s.key)}">
          <span class="home-subject-row"><span class="home-subject-name">${escapeHtml(s.label || s.key)}${s.key === weak ? '<span class="home-weak">כדאי לחזק</span>' : ""}</span>
          <span class="home-cap tabular-text"><bdi dir="ltr">${s.answered}/${s.total}</bdi> · ${accuracy}</span></span>
          <span class="home-bar ${barTone}" role="img" aria-label="השלמה ${done}%"><i style="width:${done}%"></i></span></button>`;
      })
      .join("");
    return `<section class="card home-card">
      <div class="home-card-head">
        <h2>מפת מוכנות<small>לחיצה פותחת תרגול מסונן</small></h2>
        <span class="home-head-badge is-indigo tabular-text">${overallPct}% כללי</span>
      </div>
      ${rows}
    </section>`;
  }

  function renderWeek(model) {
    const total = model.week.reduce((sum, d) => sum + d.count, 0);
    const g = model.dailyGoal;
    const headBadge = g
      ? `<span class="home-head-badge tabular-text">${g.weekCompletedDays}/7 ימי יעד</span>`
      : `<small class="tabular-text">${total === 1 ? "שאלה אחת" : `${total} שאלות`}</small>`;
    if (!total && !model.streak) {
      return `<section class="card home-card">
        <div class="home-card-head"><h2>השבוע שלי</h2>${headBadge}</div>
        <p class="home-empty">לא נענו שאלות בשבעת הימים האחרונים.</p>
      </section>`;
    }
    const max = Math.max(1, ...model.week.map((d) => d.count));
    const bars = model.week
      .map((d) => {
        const met = g ? d.count >= g.goal : false;
        return `<div class="home-day${d.label === "היום" ? " is-today" : ""}"><span class="home-day-mark" aria-hidden="true">${met ? "✓" : ""}</span><span class="tabular-text">${d.count}</span><i class="${d.count ? (met ? "met-goal" : "") : "zero"}" style="height:${Math.round((d.count / max) * 68)}px"></i><span class="home-cap">${d.label}</span></div>`;
      })
      .join("");
    return `<section class="card home-card">
      <div class="home-card-head"><h2>השבוע שלי<small class="tabular-text">${total === 1 ? "שאלה אחת" : `${total} שאלות`} ב־7 ימים</small></h2>${headBadge}</div>
      <div class="home-week">${bars}</div>
      <div class="home-week-meta">
        <div class="home-streak">רצף נוכחי: <b class="tabular-text">${model.streak === 1 ? "יום אחד" : `${model.streak} ימים`}</b></div>
        ${g ? `<span class="home-cap tabular-text">יעד יומי: ${g.goal} שאלות</span>` : ""}
      </div>
    </section>`;
  }

  function renderRanking(model) {
    const c = model.community;
    if (c.status !== "ready") {
      return `<p class="home-empty">${c.status === "loading" ? "טוען את הדירוג…" : "הדירוג לא זמין כרגע (אין חיבור לענן)."}</p>`;
    }
    const row = (entry, me) =>
      `<li class="${me ? "me" : ""}"><span>${entry.rank}. ${escapeHtml(entry.emoji)} ${escapeHtml(entry.name)}</span><span class="tabular-text">${entry.score}</span></li>`;
    const top = c.top.map((entry) => row(entry, entry.isMe)).join("");
    const mine = c.me && c.me.rank > c.top.length ? row(c.me, true) : "";
    const none = c.me ? "" : '<li class="me"><span>עדיין אין לך דירוג</span></li>';
    return `<ul class="home-list">${top}${mine}${none}</ul><p class="home-cap">לפי מספר שאלות שנפתרו</p>`;
  }

  function renderNotes(model) {
    const notes = model.community.notes;
    const list = notes.length
      ? `<ul class="home-list">${notes
          .map((n) => `<li><button type="button" class="home-note" data-home-action="note" data-qid="${escapeHtml(n.qId)}"><span>${escapeHtml(n.emoji)} ${escapeHtml(n.author)}</span><span class="home-cap tabular-text">${escapeHtml(n.where)}</span></button></li>`)
          .join("")}</ul>`
      : '<p class="home-empty">אין עדיין הערות להצגה.</p>';
    return `<div class="home-subhead">הערות אחרונות</div>${list}`;
  }

  // One HTML string per mount element in index.html.
  function renderSections(model) {
    return {
      homeHero: renderHero(model),
      homeEntries: renderEntries(model),
      homeSubjects: renderSubjects(model),
      homeWeek: renderWeek(model),
      homeRanking: renderRanking(model),
      homeNotes: renderNotes(model),
    };
  }

  // ---- Block order ----
  // The order is kept on this device only. Hero and the entry buttons always take
  // a full row; the other blocks share a row in pairs.
  const LAYOUT_KEY = "mikbatz2_home_layout_v1";
  const DEFAULT_ORDER = ["hero", "entries", "subjects", "community", "week"];
  const FULL_BLOCKS = ["hero", "entries"];
  const BLOCK_NAMES = {
    hero: "המרפאה של ד״ר חתול",
    entries: "תרגול, כרטיסיות, סימולציה וטעויות",
    subjects: "מפת מוכנות",
    community: "הקהילה",
    week: "השבוע שלי",
  };

  // Unknown or repeated ids are dropped, blocks added later are appended.
  function normalizeOrder(saved) {
    const known = Array.isArray(saved) ? saved.filter((id, i) => DEFAULT_ORDER.includes(id) && saved.indexOf(id) === i) : [];
    return known.concat(DEFAULT_ORDER.filter((id) => !known.includes(id)));
  }

  function moveBlock(order, id, toIndex) {
    const from = order.indexOf(id);
    if (from < 0) return order.slice();
    const next = order.filter((other) => other !== id);
    next.splice(Math.max(0, Math.min(next.length, toIndex)), 0, id);
    return next;
  }

  // Blocks that span the whole row: the fixed ones, and any half with no partner.
  function wideBlocks(order) {
    const wide = [];
    let waiting = null;
    for (const id of order) {
      if (FULL_BLOCKS.includes(id)) {
        if (waiting) wide.push(waiting);
        waiting = null;
        wide.push(id);
      } else waiting = waiting ? null : id;
    }
    if (waiting) wide.push(waiting);
    return wide;
  }

  let exitLayoutEdit = () => {};

  function initLayoutEditor() {
    const view = document.getElementById("homeView");
    const grid = document.getElementById("homeGrid");
    const editBtn = document.getElementById("btnHomeEdit");
    const resetBtn = document.getElementById("btnHomeReset");
    const status = document.getElementById("homeEditStatus");
    if (!view || !grid || !editBtn || !resetBtn || !status) return;

    const blocks = new Map(
      Array.from(grid.querySelectorAll(".home-block"), (node) => [/** @type {HTMLElement} */ (node).dataset.block, node])
    );
    let order = normalizeOrder(readOrder());
    let editing = false;
    let drag = null;

    function readOrder() {
      try { return JSON.parse(localStorage.getItem(LAYOUT_KEY) || "null"); } catch { return null; }
    }

    function saveOrder() {
      try { localStorage.setItem(LAYOUT_KEY, JSON.stringify(order)); } catch { /* storage full or blocked */ }
    }

    function applyOrder() {
      const focused = /** @type {HTMLElement | null} */ (document.activeElement);
      const wide = wideBlocks(order);
      order.forEach((id, index) => {
        const node = blocks.get(id);
        if (!node) return;
        if (grid.children[index] !== node) grid.insertBefore(node, grid.children[index] || null);
        node.classList.toggle("is-wide", wide.includes(id));
      });
      if (focused && grid.contains(focused) && document.activeElement !== focused) focused.focus({ preventScroll: true });
    }

    function announce(id) {
      status.textContent = `${BLOCK_NAMES[id]} — מקום ${order.indexOf(id) + 1} מתוך ${order.length}`;
    }

    function move(id, toIndex) {
      order = moveBlock(order, id, toIndex);
      applyOrder();
      announce(id);
    }

    function toolsFor(id) {
      const tools = document.createElement("div");
      tools.className = "home-block-tools";
      const name = BLOCK_NAMES[id];
      tools.innerHTML = `<div class="home-block-bar">
        <span class="home-block-handle" aria-hidden="true">⠿ ${escapeHtml(name)}</span>
        <button type="button" data-step="-1" aria-label="${escapeHtml(`הקדם את ${name}`)}" title="הקדם">↑</button>
        <button type="button" data-step="1" aria-label="${escapeHtml(`אחר את ${name}`)}" title="אחר">↓</button>
      </div>`;
      tools.addEventListener("click", (event) => {
        const step = /** @type {HTMLElement} */ (event.target).closest("[data-step]");
        if (!step) return;
        move(id, order.indexOf(id) + Number(/** @type {HTMLElement} */ (step).dataset.step));
        saveOrder();
      });
      tools.addEventListener("pointerdown", (event) => startDrag(event, id));
      return tools;
    }

    function setEditing(on) {
      if (on === editing) return;
      editing = on;
      endDrag();
      view.classList.toggle("is-editing", on);
      for (const [id, node] of blocks) {
        node.querySelector(".home-block-body").toggleAttribute("inert", on);
        if (on) node.appendChild(toolsFor(id));
        else node.querySelector(".home-block-tools")?.remove();
      }
      editBtn.innerHTML = on
        ? `${ico("check")}<span>סיום עריכה</span>`
        : `${ico("edit")}<span>עריכת סדר הבלוקים</span>`;
      editBtn.setAttribute("aria-pressed", String(on));
      resetBtn.classList.toggle("hidden", !on);
      status.textContent = on ? "גררו בלוק למקום הרצוי, או השתמשו בחצים." : "";
    }

    // With a mouse the whole block drags; on touch only the handle, so the page still scrolls.
    function startDrag(event, id) {
      const target = /** @type {HTMLElement} */ (event.target);
      if (event.button !== 0 || target.closest("button")) return;
      if (event.pointerType !== "mouse" && !target.closest(".home-block-handle")) return;
      event.preventDefault();
      drag = { id, pointerId: event.pointerId, x: event.clientX, y: event.clientY, over: null, frame: 0 };
      blocks.get(id).classList.add("is-dragging");
      window.addEventListener("pointermove", onDragMove);
      window.addEventListener("pointerup", onDragEnd);
      window.addEventListener("pointercancel", onDragEnd);
      drag.frame = requestAnimationFrame(autoScroll);
    }

    // Live reorder: the dragged block snaps into the grid cell under the pointer.
    function placeUnderPointer() {
      const hit = document.elementFromPoint(drag.x, drag.y)?.closest(".home-block");
      const over = hit && grid.contains(hit) ? /** @type {HTMLElement} */ (hit).dataset.block : null;
      if (!over || over === drag.id) {
        drag.over = null;
        return;
      }
      // Stay put until the pointer leaves this block, so a resize cannot bounce it back.
      if (over === drag.over) return;
      drag.over = over;
      move(drag.id, order.indexOf(over));
    }

    function onDragMove(event) {
      if (!drag || event.pointerId !== drag.pointerId) return;
      drag.x = event.clientX;
      drag.y = event.clientY;
      placeUnderPointer();
    }

    function autoScroll() {
      if (!drag) return;
      const edge = 90;
      const speed = drag.y < edge ? -12 : drag.y > window.innerHeight - edge ? 12 : 0;
      if (speed) {
        window.scrollBy(0, speed);
        placeUnderPointer();
      }
      drag.frame = requestAnimationFrame(autoScroll);
    }

    function onDragEnd(event) {
      if (drag && event.pointerId === drag.pointerId) endDrag();
    }

    function endDrag() {
      if (!drag) return;
      cancelAnimationFrame(drag.frame);
      blocks.get(drag.id).classList.remove("is-dragging");
      window.removeEventListener("pointermove", onDragMove);
      window.removeEventListener("pointerup", onDragEnd);
      window.removeEventListener("pointercancel", onDragEnd);
      drag = null;
      saveOrder();
    }

    editBtn.addEventListener("click", () => setEditing(!editing));
    resetBtn.addEventListener("click", () => {
      order = DEFAULT_ORDER.slice();
      try { localStorage.removeItem(LAYOUT_KEY); } catch { /* ignore */ }
      applyOrder();
      status.textContent = "הוחזר סדר ברירת המחדל.";
    });
    document.addEventListener("keydown", (event) => {
      if (!editing || event.key !== "Escape") return;
      event.stopImmediatePropagation();
      setEditing(false);
      editBtn.focus();
    }, true);

    exitLayoutEdit = () => setEditing(false);
    applyOrder();
  }

  const api = {
    normalizeOrder,
    moveBlock,
    wideBlocks,
    exitLayoutEdit: () => exitLayoutEdit(),
    escapeHtml,
    lastSevenDays,
    computeStreak,
    subjectReadiness,
    weakestSubject,
    recentNotes,
    heroKind,
    buildCatSpeech,
    renderSections,
  };
  if (typeof module === "object" && module.exports) module.exports = api;
  if (typeof window === "object") /** @type {any} */ (window).MikbatzHome = api;
  if (typeof document === "object") initLayoutEditor();
})();
