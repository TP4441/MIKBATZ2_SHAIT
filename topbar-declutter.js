/* Topbar declutter (local copy experiment, 2027-01-01).
   Plan: ../topbar-declutter-plan.md. No feature removed: secondary nav lives
   in the grouped "עוד" menu (see index.html), personal/status controls move
   into a user menu behind the user's emoji, and the lecturer quote is a
   shutter row under the bar. declutter3: analytics/leaderboard/help stay
   in the bar when width allows. declutter4: closed shutter is only a
   floating symbol (no empty strip), and bar placement survives
   dialog-controls' fit() via data-declutter-bar. declutter6: online
   count + save/sync status dot beside the emoji, centered quote text,
   and a UX audit pass (menu layering, labelled rows, popover reset,
   modal-opener focus, touch targets, focus-study/print shutter). */
(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);

  /* ---------- Avatar user menu: sync / theme / identity / online / admin ---------- */
  const utils = document.querySelector(".topbar-utils");
  if (utils && !$("userMenuWrap")) {
    const wrap = document.createElement("div");
    wrap.className = "user-menu-wrap";
    wrap.id = "userMenuWrap";

    const avatarBtn = document.createElement("button");
    avatarBtn.type = "button";
    avatarBtn.className = "user-avatar-btn";
    avatarBtn.id = "btnUserMenu";
    avatarBtn.setAttribute("aria-expanded", "false");
    avatarBtn.setAttribute("aria-controls", "userMenuPanel");
    avatarBtn.title = "תפריט משתמש";
    avatarBtn.setAttribute("aria-label", "תפריט משתמש");
    // declutter6 (Tal): beside the emoji, the online count and a
    // save/sync status dot (green synced / orange browser-only or
    // pending / grey offline), mirrored from the existing controls.
    avatarBtn.innerHTML =
      '<span class="user-emoji" id="userMenuEmoji" aria-hidden="true">🍎</span>' +
      '<span class="user-status-dot is-orange" id="userMenuStatusDot" aria-hidden="true"></span>' +
      '<span class="user-online-count" id="userMenuOnlineCount" aria-hidden="true">—</span>' +
      '<svg class="user-online-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
      'stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" />' +
      '<path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></svg>';

    const panel = document.createElement("div");
    panel.className = "user-menu-panel hidden";
    panel.id = "userMenuPanel";
    panel.setAttribute("role", "group");
    panel.setAttribute("aria-label", "תפריט משתמש");

    // Move (not clone) the existing controls so every handler keeps working.
    const identity = $("userIdentityPill");
    const sync = $("btnSyncModal");
    const themeWrap = $("themePickerWrap");
    const onlineWrap = $("onlineUsersWrap");
    const admin = $("btnAdminPanel");
    for (const node of [identity, sync, themeWrap, onlineWrap, admin]) {
      if (node) panel.appendChild(node);
    }
    // Label the icon-only theme button inside the menu. Query inside the
    // (still detached) panel: getElementById cannot see it yet — that is
    // why the label silently never appeared before declutter6.
    const themeBtn = themeWrap?.querySelector("#btnTheme");
    if (themeBtn && !themeBtn.querySelector(".user-menu-row-label")) {
      themeBtn.classList.remove("icon-only");
      const label = document.createElement("span");
      label.className = "user-menu-row-label";
      label.textContent = "תצוגה ועיצוב";
      themeBtn.appendChild(label);
    }
    // Same for the online row: a bare count is not a label.
    const onlineBtn = onlineWrap?.querySelector("#btnOnlineUsers");
    if (onlineBtn && !onlineBtn.querySelector(".user-menu-row-label")) {
      const label = document.createElement("span");
      label.className = "user-menu-row-label";
      label.textContent = "מחוברים עכשיו";
      onlineBtn.insertBefore(label, onlineBtn.querySelector("#onlineUsersCount"));
    }

    wrap.appendChild(avatarBtn);
    wrap.appendChild(panel);
    utils.appendChild(wrap);

    const setOpen = (open) => {
      panel.classList.toggle("hidden", !open);
      avatarBtn.setAttribute("aria-expanded", String(open));
      if (open) {
        syncEmoji();
      } else {
        // In-panel popovers must not still be expanded on next open.
        for (const [popId, btnId] of [["themePopover", "btnTheme"], ["onlineUsersPopover", "btnOnlineUsers"]]) {
          panel.querySelector("#" + popId)?.classList.add("hidden");
          panel.querySelector("#" + btnId)?.setAttribute("aria-expanded", "false");
        }
      }
    };
    const syncEmoji = () => {
      const badge = $("userIdentityBadge");
      const text = badge ? badge.textContent.trim() : "";
      // The identity badge is "<emoji> <nickname>"; the button shows the emoji.
      const emojiEl = $("userMenuEmoji");
      const first = text.split(/\s+/)[0] || "";
      if (emojiEl) {
        emojiEl.textContent = /\p{Extended_Pictographic}/u.test(first) ? first : "🍎";
      }
    };
    syncEmoji();
    const badgeEl = $("userIdentityBadge");
    if (badgeEl) {
      new MutationObserver(syncEmoji).observe(badgeEl, {
        childList: true, characterData: true, subtree: true,
      });
    }
    avatarBtn.addEventListener("click", () => setOpen(panel.classList.contains("hidden")));
    // Rows that open a modal: close the panel first and put focus on the
    // avatar, so the modal's opener is visible when it closes (capture
    // runs before the row's own handler opens the modal).
    panel.addEventListener("click", (event) => {
      if (event.target.closest("#btnSyncModal, #userIdentityPill, #btnAdminPanel")) {
        setOpen(false);
        avatarBtn.focus({ preventScroll: true });
      }
    }, true);
    document.addEventListener("pointerdown", (event) => {
      if (!wrap.contains(event.target)) setOpen(false);
    });
    wrap.addEventListener("focusout", (event) => {
      if (event.relatedTarget && !wrap.contains(event.relatedTarget)) setOpen(false);
    });
    // Capture, like the "עוד" menu: Escape closes this menu only, and does not
    // also reach the app's handler (drawing board, chat, modals).
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !panel.classList.contains("hidden")) {
        setOpen(false);
        avatarBtn.focus();
        event.stopImmediatePropagation();
      }
    }, true);

    // declutter6 chip: online count + status dot beside the emoji,
    // mirrored from the existing online count and sync pill state.
    // Green = synced to cloud, orange = browser-only save / pending,
    // grey = no internet connection.
    const statusDot = $("userMenuStatusDot");
    const chipCount = $("userMenuOnlineCount");
    const syncChip = () => {
      const countEl = $("onlineUsersCount");
      const count = countEl ? countEl.textContent.trim() || "—" : "—";
      if (chipCount) chipCount.textContent = count;
      const label = $("syncText")?.textContent.trim() || "שמירה בדפדפן";
      let state = "is-orange";
      let stateLabel = label;
      if (!navigator.onLine) {
        state = "is-grey";
        stateLabel = "לא מחובר לאינטרנט";
      } else if (sync?.classList.contains("online")) {
        state = "is-green";
      }
      if (statusDot) {
        statusDot.classList.remove("is-green", "is-orange", "is-grey", "is-syncing");
        statusDot.classList.add(state);
        if (state !== "is-grey" && sync?.classList.contains("syncing")) statusDot.classList.add("is-syncing");
      }
      const describe = `תפריט משתמש — מחוברים עכשיו: ${count}, מצב שמירה: ${stateLabel}`;
      avatarBtn.title = describe;
      avatarBtn.setAttribute("aria-label", describe);
    };
    if (sync) {
      new MutationObserver(syncChip).observe(sync, { attributes: true, attributeFilter: ["class"] });
    }
    const syncTextEl = $("syncText");
    if (syncTextEl) {
      new MutationObserver(syncChip).observe(syncTextEl, { childList: true, characterData: true, subtree: true });
    }
    const onlineCountEl = $("onlineUsersCount");
    if (onlineCountEl) {
      new MutationObserver(syncChip).observe(onlineCountEl, { childList: true, characterData: true, subtree: true });
    }
    window.addEventListener("online", syncChip);
    window.addEventListener("offline", syncChip);
    syncChip();
  }

  /* ---------- Responsive placement ----------
     Flashcards: main nav on desktop, "עוד" on phones.
     Analytics / leaderboard / help (Tal, declutter3): stay in the bar when
     there is room, otherwise live in "עוד" — never duplicated, never gone.
     Breakpoints leave slack for brand + coins/bell/emoji chip on the
     sides (raised in declutter6 for the wider emoji+count chip):
       >=1320px  all three in the bar
       1160-1319 analytics + leaderboard in the bar, help in "עוד"
       <1160px   all three in "עוד" (phones keep the 5-target dock)
     The breakpoints are only the upper limit: the RPG font is wider and the
     coin count grows, so whatever still overlaps the left cluster is moved
     to "עוד" by measurement, last item first. */
  const nav = $("modeTabs");
  const more = $("navMore");
  const menu = $("navMoreMenu");
  if (nav && more && menu) {
    const phone = window.matchMedia("(max-width: 720px)");
    const wide = window.matchMedia("(min-width: 1320px)");
    const mid = window.matchMedia("(min-width: 1160px)");
    // Bar order; the last one is the first to give up its place.
    const movable = [
      { el: $("modeTab-flashcard"), group: "learn", allowed: () => true },
      { el: $("modeTab-analytics"), group: "learn", allowed: () => mid.matches },
      { el: $("modeTab-leaderboard"), group: "community", allowed: () => mid.matches },
      { el: $("modeTab-help"), group: "system", allowed: () => wide.matches },
    ].filter((x) => x.el);
    // nav takes exactly the space left between the brand and the left cluster.
    const overflows = () =>
      nav.clientWidth > 0 && more.getBoundingClientRect().left < nav.getBoundingClientRect().left - 0.5;

    const toBar = (el) => {
      el.classList.remove("nav-item");
      el.classList.add("nav-btn");
      // dialog-controls' fit() demotes menu items found in the bar on
      // resize/font/body changes; this mark tells it the placement is
      // deliberate (declutter4 — without it the three extras vanished
      // from a very wide bar in a real browser).
      el.setAttribute("data-declutter-bar", "1");
      nav.insertBefore(el, more);
    };
    const toMenu = (el, group) => {
      el.classList.remove("nav-btn");
      el.classList.add("nav-item");
      el.removeAttribute("data-declutter-bar");
      if (el.parentElement === menu) return;
      const title = menu.querySelector(`[data-nav-group="${group}"]`);
      if (title) title.after(el);
      else menu.prepend(el);
    };
    // Hide a group title when every item under it moved to the bar.
    const syncGroupTitles = () => {
      for (const title of menu.querySelectorAll(".nav-group-title")) {
        let hasItem = false;
        for (let n = title.nextElementSibling; n && !n.classList.contains("nav-group-title"); n = n.nextElementSibling) {
          if (n.classList.contains("nav-item") && !n.classList.contains("hidden")) { hasItem = true; break; }
        }
        title.classList.toggle("hidden", !hasItem);
      }
    };
    const place = () => {
      const focused = document.activeElement;
      const inBar = movable.filter((x) => !phone.matches && x.allowed());
      for (const { el } of inBar) toBar(el);
      for (const item of [...movable].reverse()) {
        if (!inBar.includes(item) || overflows()) toMenu(item.el, item.group);
      }
      // Moving a node drops its focus; give it back when it is still visible.
      if (focused !== document.activeElement && nav.contains(focused)) focused.focus({ preventScroll: true });
      syncGroupTitles();
      updateDueDot();
      // "עוד" itself reads active when the current screen lives inside it
      // (fit() also does this, but only on its own resize schedule).
      $("btnNavMore")?.classList.toggle("active", Boolean(menu.querySelector("[data-mode].active")));
    };
    const updateDueDot = () => {
      const badge = $("flashcardDueBadge");
      const due = badge && !badge.classList.contains("hidden") && Number(badge.textContent) > 0;
      $("btnNavMore")?.classList.toggle("has-due", Boolean(phone.matches && due));
    };
    const badge = $("flashcardDueBadge");
    if (badge) {
      new MutationObserver(updateDueDot).observe(badge, {
        attributes: true,
        attributeFilter: ["class"],
        childList: true,
        characterData: true,
        subtree: true,
      });
    }
    // Keep the "עוד" active mark in step with screen changes inside it.
    new MutationObserver(() => {
      $("btnNavMore")?.classList.toggle("active", Boolean(menu.querySelector("[data-mode].active")));
    }).observe(menu, { attributes: true, attributeFilter: ["class"], subtree: true });
    let frame = 0;
    const schedulePlace = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(place);
    };
    // nav's size covers window resizes, a growing coin count and a hidden bar
    // coming back; the badges and the theme font change the tabs themselves.
    const sizes = new ResizeObserver(schedulePlace);
    for (const node of [nav, badge, $("helpCountBadge")]) if (node) sizes.observe(node);
    new MutationObserver(schedulePlace).observe(document.documentElement, {
      attributes: true, attributeFilter: ["data-ui-style"],
    });
    for (const mq of [phone, wide, mid]) mq.addEventListener("change", schedulePlace);
    document.fonts?.ready.then(schedulePlace);
    document.fonts?.addEventListener?.("loadingdone", schedulePlace);
    place();
  }

  /* ---------- Lecturer quote shutter (declutter3, floating in declutter4) ----------
     Closed: only the quote symbol, floating under the bar — no empty
     strip, no reserved height (Tal, 2027-01-01). Click opens the quote
     row under the bar with the symbol inside it; clicking the symbol
     again closes back to the floating symbol alone.
     Reuses quotes-ticker.js as-is: its fold button owns the saved
     preference (lecturerQuotesFolded_v2); the symbol just clicks it.
     Default: closed, unless the user previously left it open. */
  const buildShutter = () => {
    const ticker = $("lecturerTicker");
    const topbar = document.querySelector("header.topbar");
    if (!ticker || !topbar || $("quoteShutter")) return false;

    const shutter = document.createElement("div");
    shutter.className = "quote-shutter is-closed";
    shutter.id = "quoteShutter";

    const symbolBtn = document.createElement("button");
    symbolBtn.type = "button";
    symbolBtn.className = "quote-shutter-symbol";
    symbolBtn.id = "btnQuoteShutter";
    symbolBtn.setAttribute("aria-expanded", "false");
    symbolBtn.setAttribute("aria-controls", "lecturerTicker");
    symbolBtn.title = "ציטוט מהמרצה";
    symbolBtn.setAttribute("aria-label", "ציטוט מהמרצה — פתיחה וסגירה");
    symbolBtn.innerHTML =
      '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' +
      '<path d="M9.6 5C6 6.2 4 8.9 4 12.4V19h6.4v-6.4H6.8c.1-2 1.2-3.4 3.3-4.2L9.6 5zm10 0c-3.6 1.2-5.6 3.9-5.6 7.4V19h6.4v-6.4h-3.6c.1-2 1.2-3.4 3.3-4.2L19.6 5z"/></svg>';

    const body = document.createElement("div");
    body.className = "quote-shutter-body";
    body.appendChild(ticker);

    shutter.appendChild(symbolBtn);
    shutter.appendChild(body);
    topbar.after(shutter);
    document.documentElement.style.setProperty("--ticker-h", "0px");

    const foldBtn = ticker.querySelector(".lecturer-ticker-fold");
    // declutter5: "קפל חלון" is removed from the row (CSS hides it; the
    // symbol is the close control) — keep it only as the ticker's saved-
    // preference mechanism, out of the tab order and a11y tree.
    if (foldBtn) {
      foldBtn.setAttribute("aria-hidden", "true");
      foldBtn.tabIndex = -1;
    }
    // declutter5: "ציטוט הבא" becomes a theme arrow symbol (RTL: next
    // points left), same handler, labelled for a11y/hover.
    const nextBtn = ticker.querySelector(".lecturer-ticker-next");
    if (nextBtn) {
      nextBtn.classList.add("quote-next-arrow");
      nextBtn.title = "ציטוט הבא";
      nextBtn.setAttribute("aria-label", "ציטוט הבא");
      nextBtn.innerHTML =
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
        'stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" ' +
        'aria-hidden="true"><path d="M19 12H5"/><path d="m11 5-7 7 7 7"/></svg>';
    }
    // Respect a saved preference; first time in the decluttered bar: closed.
    let saved = null;
    try { saved = localStorage.getItem("lecturerQuotesFolded_v2"); } catch (e) { /* ignore */ }
    if (saved === null && !ticker.classList.contains("is-folded") && foldBtn) {
      foldBtn.click(); // folds + saves the preference
    }
    const sync = () => {
      const open = !ticker.classList.contains("is-folded");
      shutter.classList.toggle("is-closed", !open);
      shutter.classList.toggle("is-open", open);
      symbolBtn.setAttribute("aria-expanded", String(open));
      symbolBtn.classList.toggle("is-open", open);
    };
    new MutationObserver(sync).observe(ticker, {
      attributes: true, attributeFilter: ["class"],
    });
    symbolBtn.addEventListener("click", () => { foldBtn?.click(); sync(); });
    sync();
    return true;
  };
  if (!buildShutter()) {
    const observer = new MutationObserver(() => {
      if (buildShutter()) observer.disconnect();
    });
    observer.observe(document.body, { childList: true, subtree: true });
    setTimeout(() => observer.disconnect(), 30000);
  }
})();
