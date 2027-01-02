(() => {
  "use strict";
  // Dr. Cat public cat area (stage B). Grid view ("רשת") shows all visible cats
  // not hidden by their owners. Living Room view ("חדר חי") shows only currently
  // online users' cats (15-min window matching /api/online), served by the Worker
  // (/api/cats?online=1) with client-side /api/online fallback if an older Worker
  // is deployed. Nicknames are used only for matching and never shown.
  // Loaded lazily together with the "cat" module.

  let deps = null; // { cosmetics, apiContext, shareSvg, toast }
  let modalEl = null;
  let lastFocused = null;
  let isOpen = false;
  let sort = "recent";
  let query = "";
  let cats = [];
  let hasMore = false;
  let serverOnlineOnly = false;
  let requestSeq = 0; // only the latest search/sort/view/refresh request may render
  let searchTimer = null;
  let refreshTimer = null;
  let roomCtrl = null;
  const GRID_PAGE_SIZE = 60;
  const ROOM_PAGE_SIZE = 100;
  const MAX_FALLBACK_PAGES = 10;
  const ONLINE_REFRESH_MS = 60 * 1000;
  const AREA_VIEW_KEY = "med_exam_cluster2_cat_area_view_v1";

  const VIEW_ICONS = {
    room: '<svg class="cat-ico" viewBox="0 0 12 12" fill="currentColor" shape-rendering="crispEdges" aria-hidden="true"><path d="M5 1h2v2h-2zM5 9h2v2h-2zM1 5h2v2h-2zM9 5h2v2h-2zM4 4h4v4h-4z"/></svg>',
    grid: '<svg class="cat-ico" viewBox="0 0 12 12" fill="currentColor" shape-rendering="crispEdges" aria-hidden="true"><rect x="1" y="1" width="4" height="4"/><rect x="7" y="1" width="4" height="4"/><rect x="1" y="7" width="4" height="4"/><rect x="7" y="7" width="4" height="4"/></svg>',
  };

  function readInitialAreaView() {
    try {
      const saved = localStorage.getItem(AREA_VIEW_KEY);
      if (saved === "room" || saved === "grid") return saved;
    } catch {}
    if (typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return "grid";
    }
    return "room";
  }

  let areaView = readInitialAreaView();

  // ---- Shared dialog behavior for the cat windows ----
  // Only the top window reacts to Escape, Tab stays inside it, and the site's
  // study shortcuts do not fire behind it.
  const dialogStack = [];
  window.MikbatzCatDialogs = {
    opened(modal, close) {
      dialogStack.push({ modal, close });
    },
    closed(modal) {
      const index = dialogStack.findIndex((entry) => entry.modal === modal);
      if (index >= 0) dialogStack.splice(index, 1);
    },
  };
  document.addEventListener("keydown", (event) => {
    const top = dialogStack[dialogStack.length - 1];
    if (!top) return;
    event.stopImmediatePropagation();
    if (event.key === "Escape") {
      event.preventDefault();
      top.close();
      return;
    }
    if (event.key !== "Tab") return;
    const items = Array.from(
      top.modal.querySelectorAll("button:not(:disabled), input:not(:disabled), summary, a[href]")
    ).filter((node) => node.getClientRects().length);
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (!top.modal.contains(active) || active === (event.shiftKey ? first : last)) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    }
  }, true);

  function timeAgo(ts) {
    const diff = Date.now() - (Number(ts) || 0);
    if (!ts || diff < 0) return "";
    const minutes = Math.floor(diff / 60000);
    if (minutes < 1) return "עכשיו";
    if (minutes < 60) return `לפני ${minutes} דק׳`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `לפני ${hours} שע׳`;
    const days = Math.floor(hours / 24);
    return days === 1 ? "אתמול" : `לפני ${days} ימים`;
  }

  function normalizeCatName(raw) {
    return String(raw || "")
      .replace(/[<>\u0000-\u001f\u007f]/g, "")
      .trim()
      .replace(/\s+/g, " ")
      .slice(0, 40);
  }

  function namesSetFromUsers(users) {
    const names = new Set();
    for (const u of users || []) {
      const name = normalizeCatName(u?.name);
      if (name) names.add(name);
    }
    return names;
  }

  function isOnlineCat(cat, onlineNames) {
    if (cat?.isMine) return true;
    const norm = normalizeCatName(cat?.nickname);
    return Boolean(norm && onlineNames.has(norm));
  }

  function sortCatsList(list, mode) {
    const copy = [...list];
    if (mode === "level") {
      copy.sort((a, b) => (Number(b.level) - Number(a.level)) || (Number(b.updatedAt) - Number(a.updatedAt)) || String(a.catId).localeCompare(String(b.catId)));
    } else if (mode === "random") {
      for (let i = copy.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = copy[i];
        copy[i] = copy[j];
        copy[j] = tmp;
      }
    } else {
      copy.sort((a, b) => (Number(b.updatedAt) - Number(a.updatedAt)) || String(a.catId).localeCompare(String(b.catId)));
    }
    return copy;
  }

  async function fetchOnlineNames(ctx, { pingMe = false } = {}) {
    if (typeof ctx.refreshOnlineUsers === "function") {
      try {
        const refreshed = await ctx.refreshOnlineUsers({ pingMe });
        if (refreshed && typeof ctx.getOnlineUsers === "function") {
          return namesSetFromUsers(ctx.getOnlineUsers());
        }
      } catch {}
    }
    const res = await fetch(`${ctx.apiBase}/api/online`, { cache: "no-store" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.ok === false || !Array.isArray(data.onlineUsers)) {
      throw new Error(data.error || `HTTP ${res.status}`);
    }
    return namesSetFromUsers(data.onlineUsers);
  }

  async function fetchCatsPage(ctx, { sortMode, q, offset, limit, onlineOnly }) {
    if (ctx?.simplePost) {
      const payload = { sort: sortMode, limit };
      if (onlineOnly) payload.online = true;
      if (q) payload.q = q;
      if (offset > 0) payload.offset = offset;
      return simplePostFetch("/api/cats/list", payload);
    }
    const params = new URLSearchParams({ sort: sortMode, limit: String(limit) });
    if (onlineOnly) params.set("online", "1");
    if (q) params.set("q", q);
    if (offset > 0) params.set("offset", String(offset));
    return apiFetch(`/api/cats?${params.toString()}`);
  }

  // Public cats are shown by the nickname emoji only, never by name.
  function catEmoji(cat) {
    return cat.emoji || deps.apiContext()?.emojiFor?.(cat.nickname) || "🐱";
  }

  async function apiFetch(path, options = {}) {
    const ctx = deps.apiContext();
    if (!ctx?.apiBase) throw new Error("no-api");
    const headers = { ...(options.headers || {}) };
    if (ctx.userId && ctx.clientSecret) {
      headers["X-User-Id"] = ctx.userId;
      headers["X-Client-Secret"] = ctx.clientSecret;
    }
    if (options.body) headers["Content-Type"] = "application/json";
    const res = await fetch(`${ctx.apiBase}${path}`, { ...options, headers, cache: "no-store" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.ok === false) throw new Error(data.error || `HTTP ${res.status}`);
    return data;
  }

  async function simplePostFetch(path, payload = {}) {
    const ctx = deps.apiContext();
    if (!ctx?.apiBase) throw new Error("no-api");
    const body = { ...payload };
    if (ctx.userId && ctx.clientSecret) {
      body.userId = ctx.userId;
      body.clientSecret = ctx.clientSecret;
    }
    const res = await fetch(`${ctx.apiBase}${path}`, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=UTF-8" },
      body: JSON.stringify(body),
      cache: "no-store",
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.ok === false) throw new Error(data.error || `HTTP ${res.status}`);
    return data;
  }

  function buildModal() {
    const { icon } = deps.cosmetics;
    modalEl = document.createElement("div");
    modalEl.className = "palette-overlay hidden cat-area-overlay";
    modalEl.id = "catAreaModal";
    modalEl.setAttribute("role", "dialog");
    modalEl.setAttribute("aria-modal", "true");
    modalEl.setAttribute("aria-label", "אזור החתולים");
    modalEl.innerHTML = `
      <div class="palette-box cat-win cat-area-box">
        <div class="cat-shop-head">
          <h2>${icon("paw")}אזור החתולים</h2>
          <button type="button" class="cat-hud-btn is-quiet cat-win-close cat-area-close" aria-label="סגור את אזור החתולים">${icon("close")}</button>
        </div>
        <div class="cat-win-scroll">
        <p class="muted cat-area-sub"></p>
        <div class="cat-area-controls">
          <div class="cat-area-view-toggle" role="group" aria-label="תצוגת אזור החתולים">
            <button type="button" class="cat-hud-btn is-small cat-area-view-btn" data-view="room">${VIEW_ICONS.room}<span>חדר חי</span></button>
            <button type="button" class="cat-hud-btn is-small cat-area-view-btn" data-view="grid">${VIEW_ICONS.grid}<span>רשת</span></button>
          </div>
          <input type="search" class="cat-area-search" placeholder="חיפוש לפי כינוי…" aria-label="חיפוש חתול לפי כינוי" maxlength="40" />
          <div class="cat-area-sorts" role="group" aria-label="מיון חתולים">
            <button type="button" class="cat-hud-btn is-small cat-area-sort" data-sort="recent">עודכן לאחרונה</button>
            <button type="button" class="cat-hud-btn is-small cat-area-sort" data-sort="level">רמה</button>
            <button type="button" class="cat-hud-btn is-small cat-area-sort" data-sort="random">אקראי</button>
          </div>
        </div>
        <p class="cat-area-message" role="status" aria-live="polite"></p>
        <div class="cat-area-room hidden"></div>
        <div class="cat-area-grid" role="list"></div>
        <button type="button" class="cat-hud-btn cat-area-more hidden">טען עוד</button>
        <div class="cat-area-detail hidden"></div>
        </div>
      </div>`;
    document.body.appendChild(modalEl);
    modalEl.querySelector(".cat-area-close").addEventListener("click", close);
    modalEl.addEventListener("click", (event) => {
      if (event.target === modalEl) close();
    });
    modalEl.querySelector(".cat-area-more").addEventListener("click", () => void loadCats({ append: true }));
    modalEl.querySelectorAll(".cat-area-view-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextView = btn.dataset.view === "grid" ? "grid" : "room";
        if (nextView === areaView) return;
        areaView = nextView;
        try { localStorage.setItem(AREA_VIEW_KEY, areaView); } catch {}
        cats = [];
        hasMore = false;
        serverOnlineOnly = false;
        if (roomCtrl) roomCtrl.stop();
        modalEl.querySelector(".cat-area-room")?.classList.add("hidden");
        modalEl.querySelector(".cat-area-grid")?.classList.remove("hidden");
        const grid = modalEl.querySelector(".cat-area-grid");
        if (grid) grid.innerHTML = "";
        modalEl.querySelector(".cat-area-more")?.classList.add("hidden");
        updateSubtitle();
        renderViewToggle();
        syncRefreshTimer();
        void loadCats({ pingMe: areaView === "room" });
      });
    });
    modalEl.querySelectorAll(".cat-area-sort").forEach((btn) => {
      btn.addEventListener("click", () => {
        sort = btn.dataset.sort;
        renderSorts();
        void loadCats();
      });
    });
    modalEl.querySelector(".cat-area-search").addEventListener("input", (event) => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        query = event.target.value.trim();
        void loadCats();
      }, 350);
    });
  }

  function updateSubtitle() {
    const el = modalEl?.querySelector(".cat-area-sub");
    if (!el) return;
    el.textContent = areaView === "room"
      ? "בחדר החי מוצגים רק החתולים של מי שמחובר עכשיו (15 הדק׳ האחרונות). אפשר להסתיר את החתול שלך דרך החנות."
      : "החתולים של כולם. אפשר להסתיר את החתול שלך דרך החנות.";
  }

  function setMessage(text) {
    const el = modalEl?.querySelector(".cat-area-message");
    if (el) el.textContent = text || "";
  }

  function renderSorts() {
    modalEl.querySelectorAll(".cat-area-sort").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.sort === sort);
      btn.classList.toggle("is-gold", btn.dataset.sort === sort);
      btn.classList.toggle("is-quiet", btn.dataset.sort !== sort);
      btn.setAttribute("aria-pressed", btn.dataset.sort === sort ? "true" : "false");
    });
  }

  function renderViewToggle() {
    modalEl.querySelectorAll(".cat-area-view-btn").forEach((btn) => {
      const active = btn.dataset.view === areaView;
      btn.classList.toggle("active", active);
      btn.classList.toggle("is-gold", active);
      btn.classList.toggle("is-quiet", !active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });
  }

  function renderAreaContent() {
    if (!modalEl) return;
    updateSubtitle();
    renderSorts();
    renderViewToggle();
    const roomEl = modalEl.querySelector(".cat-area-room");
    const gridEl = modalEl.querySelector(".cat-area-grid");
    const moreEl = modalEl.querySelector(".cat-area-more");
    if (areaView === "room" && cats.length > 0 && window.MikbatzCatRoom) {
      gridEl.classList.add("hidden");
      moreEl.classList.add("hidden");
      roomEl.classList.remove("hidden");
      if (!roomCtrl) {
        roomCtrl = window.MikbatzCatRoom.createRoomController(roomEl, {
          cosmetics: deps.cosmetics,
          getCatLabel: catEmoji,
          onSelectCat: showDetail,
        });
      }
      roomCtrl.setCats(cats);
      roomCtrl.start();
    } else {
      roomEl.classList.add("hidden");
      if (roomCtrl) roomCtrl.stop();
      gridEl.classList.remove("hidden");
      renderGrid();
    }
  }

  function renderGrid() {
    if (!modalEl) return;
    renderSorts();
    modalEl.querySelector(".cat-area-more").classList.toggle("hidden", !hasMore);
    const grid = modalEl.querySelector(".cat-area-grid");
    grid.innerHTML = "";
    if (!cats.length) {
      const empty = document.createElement("p");
      empty.className = "muted cat-area-empty";
      empty.textContent = areaView === "room"
        ? (query
            ? "לא נמצא חתול מחובר עם הכינוי הזה."
            : "אין כרגע חתולים מחוברים — כשמישהו מתחבר (והחתול שלו גלוי), הוא יופיע כאן.")
        : (query
            ? "לא נמצא חתול עם הכינוי הזה."
            : "עוד אין חתולים באזור — היו הראשונים: הפעילו ״הצג את החתול שלי לכולם״ בחנות.");
      grid.appendChild(empty);
      return;
    }
    for (const cat of cats) {
      const card = document.createElement("div");
      card.className = "cat-area-card" + (cat.isMine ? " is-mine" : "");
      card.setAttribute("role", "listitem");
      const preview = document.createElement("button");
      preview.type = "button";
      preview.className = "cat-area-preview";
      preview.setAttribute("aria-label", `החתול של ${catEmoji(cat)}`);
      preview.innerHTML = deps.cosmetics.renderCatSvg(cat.equipped, { label: `החתול של ${catEmoji(cat)}` });
      preview.addEventListener("click", () => showDetail(cat));
      const name = document.createElement("div");
      name.className = "cat-area-name";
      name.textContent = catEmoji(cat) + (cat.isMine ? " (אני)" : "");
      const meta = document.createElement("div");
      meta.className = "cat-area-meta muted";
      meta.textContent = `רמה ${cat.level}${cat.updatedAt ? ` · ${timeAgo(cat.updatedAt)}` : ""}`;
      const likeBtn = document.createElement("button");
      likeBtn.type = "button";
      likeBtn.className = "cat-hud-btn is-small is-quiet cat-area-like" + (cat.likedToday ? " liked" : "");
      likeBtn.innerHTML = `${deps.cosmetics.icon("heart")}<span class="tabular-text">${Number(cat.likes) || 0}</span>`;
      likeBtn.disabled = Boolean(cat.isMine || cat.likedToday);
      likeBtn.setAttribute(
        "aria-label",
        cat.isMine ? "אי אפשר לתת לב לחתול של עצמך" : cat.likedToday ? "כבר נתת לב היום" : `תן לב לחתול של ${catEmoji(cat)}`
      );
      likeBtn.addEventListener("click", () => void likeCat(cat, likeBtn));
      card.append(preview, name, meta, likeBtn);
      grid.appendChild(card);
    }
  }

  function showDetail(cat) {
    const detail = modalEl.querySelector(".cat-area-detail");
    detail.classList.remove("hidden");
    detail.innerHTML = `
      <div class="cat-area-detail-stage"><div class="cat-hud-art"><div>${deps.cosmetics.renderCatSvg(cat.equipped, { label: `החתול של ${catEmoji(cat)}` })}</div></div></div>
      <div class="cat-area-detail-info">
        <strong class="cat-area-detail-name"></strong>
        <span class="muted cat-area-detail-meta"></span>
        <div class="cat-area-detail-actions">
          <button type="button" class="cat-hud-btn is-small is-gold cat-area-detail-like" aria-label="תן לב (${Number(cat.likes) || 0} לבבות)">${deps.cosmetics.icon("heart")}${Number(cat.likes) || 0}</button>
          <button type="button" class="cat-hud-btn is-small cat-area-detail-share">${deps.cosmetics.icon("share")}שתף</button>
          <button type="button" class="cat-hud-btn is-small is-quiet cat-area-detail-back">חזרה לכל החתולים</button>
        </div>
      </div>`;
    detail.querySelector(".cat-area-detail-name").textContent = catEmoji(cat) + (cat.isMine ? " (אני)" : "");
    detail.querySelector(".cat-area-detail-meta").textContent =
      `רמה ${cat.level}${cat.updatedAt ? ` · עודכן ${timeAgo(cat.updatedAt)}` : ""}`;
    const likeBtn = detail.querySelector(".cat-area-detail-like");
    likeBtn.disabled = Boolean(cat.isMine || cat.likedToday);
    likeBtn.addEventListener("click", async () => {
      await likeCat(cat, likeBtn);
      showDetail(cat);
    });
    detail.querySelector(".cat-area-detail-share").addEventListener("click", () => {
      void deps.shareSvg(
        deps.cosmetics.renderCatSvg(cat.equipped, { label: `החתול של ${catEmoji(cat)}` }),
        `הדוקטור חתול של ${catEmoji(cat)}`,
        `רמה ${cat.level} · ${cat.likes} לייקים · מקבץ 2`
      );
    });
    detail.querySelector(".cat-area-detail-back").addEventListener("click", () => {
      detail.classList.add("hidden");
      detail.innerHTML = "";
    });
    detail.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  async function likeCat(cat, btn) {
    if (cat.isMine || cat.likedToday) return;
    btn.disabled = true;
    try {
      // A like is only accepted from an identity the server already knows.
      await deps.apiContext()?.ensureRegistered?.();
      const ctx = deps.apiContext();
      const likePath = `/api/cats/${encodeURIComponent(cat.catId)}/like`;
      const data = ctx?.simplePost
        ? await simplePostFetch(likePath)
        : await apiFetch(likePath, { method: "POST" });
      cat.likes = data.likes;
      cat.likedToday = true;
      if (roomCtrl) roomCtrl.pulseLike(cat.catId);
      renderAreaContent();
    } catch {
      btn.disabled = false;
      setMessage("מתן הלב נכשל — נסו שוב עוד רגע.");
    }
  }

  async function loadCats({ append = false, silent = false, pingMe = false } = {}) {
    if (!isOpen || !modalEl) return;
    const seq = ++requestSeq;
    const activeView = areaView;
    const wantOnlineOnly = activeView === "room";
    const activeSort = sort;
    const activeQuery = query;
    const pageLimit = wantOnlineOnly ? ROOM_PAGE_SIZE : GRID_PAGE_SIZE;
    if (!silent) setMessage(wantOnlineOnly ? "טוען חתולים מחוברים…" : "טוען חתולים…");
    try {
      const ctx = deps.apiContext();
      if (!ctx?.apiBase) throw new Error("no-api");

      if (!wantOnlineOnly) {
        serverOnlineOnly = false;
        const data = await fetchCatsPage(ctx, {
          sortMode: activeSort,
          q: activeQuery,
          offset: append ? cats.length : 0,
          limit: pageLimit,
          onlineOnly: false,
        });
        if (seq !== requestSeq || !isOpen || areaView !== activeView) return;
        const page = Array.isArray(data.cats) ? data.cats : [];
        const known = new Set(append ? cats.map((cat) => cat.catId) : []);
        cats = (append ? cats : []).concat(page.filter((cat) => !known.has(cat.catId)));
        // Random order reshuffles on every request, so paging it makes no sense.
        hasMore = Boolean(data.hasMore) && activeSort !== "random";
        setMessage("");
        renderAreaContent();
        return;
      }

      if (append) {
        if (!serverOnlineOnly) return;
        const data = await fetchCatsPage(ctx, {
          sortMode: activeSort,
          q: activeQuery,
          offset: cats.length,
          limit: pageLimit,
          onlineOnly: true,
        });
        if (seq !== requestSeq || !isOpen || areaView !== activeView) return;
        const page = Array.isArray(data.cats) ? data.cats : [];
        const known = new Set(cats.map((cat) => cat.catId));
        cats = cats.concat(page.filter((cat) => !known.has(cat.catId)));
        hasMore = Boolean(data.hasMore) && activeSort !== "random";
        setMessage("");
        renderAreaContent();
        return;
      }

      const onlinePromise = fetchOnlineNames(ctx, { pingMe }).then(
        (names) => ({ ok: true, names }),
        (err) => ({ ok: false, err })
      );
      const firstPage = await fetchCatsPage(ctx, {
        sortMode: activeSort,
        q: activeQuery,
        offset: 0,
        limit: pageLimit,
        onlineOnly: true,
      });
      if (seq !== requestSeq || !isOpen || areaView !== activeView) return;

      if (firstPage?.onlineOnly === true) {
        serverOnlineOnly = true;
        const page = Array.isArray(firstPage.cats) ? firstPage.cats : [];
        const known = new Set();
        cats = page.filter((cat) => {
          if (known.has(cat.catId)) return false;
          known.add(cat.catId);
          return true;
        });
        hasMore = Boolean(firstPage.hasMore) && activeSort !== "random";
        setMessage("");
        renderAreaContent();
        return;
      }

      // Older Worker fallback: filter strictly against fresh /api/online names.
      serverOnlineOnly = false;
      const onlineResult = await onlinePromise;
      if (seq !== requestSeq || !isOpen || areaView !== activeView) return;
      if (!onlineResult.ok) {
        if (!silent) {
          cats = [];
          hasMore = false;
          renderAreaContent();
          setMessage("לא ניתן לבדוק מי מחובר כרגע — נסו שוב עוד רגע.");
        }
        return;
      }

      const onlineNames = onlineResult.names;
      const knownIds = new Set();
      const matchedNames = new Set();
      const filtered = [];
      const collect = (rows) => {
        for (const cat of rows) {
          if (!cat || knownIds.has(cat.catId)) continue;
          knownIds.add(cat.catId);
          if (isOnlineCat(cat, onlineNames)) {
            filtered.push(cat);
            const norm = normalizeCatName(cat.nickname);
            if (norm && onlineNames.has(norm)) matchedNames.add(norm);
          }
        }
      };

      // When an older Worker returns random page 1 with more pages, restart on
      // deterministic "recent" ordering so scanning pages never skips online cats.
      let scanOffset = 0;
      let scanHasMore = Boolean(firstPage?.hasMore);
      if (scanHasMore && activeSort === "random") {
        const rescan = await fetchCatsPage(ctx, {
          sortMode: "recent",
          q: activeQuery,
          offset: 0,
          limit: pageLimit,
          onlineOnly: true,
        });
        if (seq !== requestSeq || !isOpen || areaView !== activeView) return;
        const rows = Array.isArray(rescan?.cats) ? rescan.cats : [];
        collect(rows);
        scanOffset = rows.length;
        scanHasMore = Boolean(rescan?.hasMore) && rows.length > 0;
      } else {
        const rows = Array.isArray(firstPage?.cats) ? firstPage.cats : [];
        collect(rows);
        scanOffset = rows.length;
      }

      const scanSort = activeSort === "random" ? "recent" : activeSort;
      let pagesFetched = 1;
      while (
        scanHasMore &&
        pagesFetched < MAX_FALLBACK_PAGES &&
        (activeQuery || matchedNames.size < onlineNames.size)
      ) {
        const nextPage = await fetchCatsPage(ctx, {
          sortMode: scanSort,
          q: activeQuery,
          offset: scanOffset,
          limit: pageLimit,
          onlineOnly: true,
        });
        if (seq !== requestSeq || !isOpen || areaView !== activeView) return;
        const rows = Array.isArray(nextPage?.cats) ? nextPage.cats : [];
        if (!rows.length) break;
        collect(rows);
        scanOffset += rows.length;
        scanHasMore = Boolean(nextPage?.hasMore);
        pagesFetched += 1;
      }

      cats = sortCatsList(filtered, activeSort);
      hasMore = false;
      setMessage("");
      renderAreaContent();
    } catch {
      if (seq !== requestSeq || !isOpen || areaView !== activeView) return;
      if (append) {
        setMessage("טעינת חתולים נוספים נכשלה — נסו שוב.");
        return;
      }
      if (silent) return;
      cats = [];
      hasMore = false;
      renderAreaContent();
      setMessage("אזור החתולים לא זמין כרגע — החנות והנקודות ממשיכות לעבוד כרגיל במכשיר.");
    }
  }

  function onVisibilityChange() {
    if (isOpen && areaView === "room" && document.visibilityState === "visible") {
      void loadCats({ silent: true });
    }
  }

  function syncRefreshTimer() {
    clearInterval(refreshTimer);
    refreshTimer = null;
    if (!isOpen || areaView !== "room") return;
    refreshTimer = setInterval(() => {
      if (isOpen && areaView === "room" && document.visibilityState === "visible") {
        void loadCats({ silent: true });
      }
    }, ONLINE_REFRESH_MS);
  }

  function open(dependencies) {
    deps = dependencies;
    if (!modalEl) buildModal();
    isOpen = true;
    lastFocused = document.activeElement;
    updateSubtitle();
    renderViewToggle();
    modalEl.classList.remove("hidden");
    window.MikbatzCatDialogs.opened(modalEl, close);
    modalEl.querySelector(".cat-area-close")?.focus();
    document.removeEventListener("visibilitychange", onVisibilityChange);
    document.addEventListener("visibilitychange", onVisibilityChange);
    syncRefreshTimer();
    void loadCats({ pingMe: areaView === "room" });
  }

  function close() {
    if (!modalEl) return;
    isOpen = false;
    requestSeq += 1;
    clearTimeout(searchTimer);
    clearInterval(refreshTimer);
    refreshTimer = null;
    document.removeEventListener("visibilitychange", onVisibilityChange);
    if (roomCtrl) roomCtrl.stop();
    modalEl.classList.add("hidden");
    window.MikbatzCatDialogs.closed(modalEl);
    if (lastFocused && typeof lastFocused.focus === "function") lastFocused.focus();
  }

  window.MikbatzCatArea = { open, close };
})();
