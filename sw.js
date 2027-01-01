// Service worker for MIKBATZ2_SHAIT (Issue #9).
// Strategy:
// - App shell precached under a versioned cache; bump VERSION every release
//   until content-hashed asset names land (Issue #6).
// - Navigations: network-first, fall back to the cached shell offline.
// - Same-origin static files: stale-while-revalidate.
// - Cross-origin requests (Cloudflare Worker API, R2 note images, fonts):
//   network only. API responses are NEVER cached, so sync, notes and
//   presence can never serve stale data.
const VERSION = "2027-01-01-topbar-declutter-2";
const SHELL_CACHE = `mikbatz2-shell-${VERSION}`;
const RUNTIME_CACHE = `mikbatz2-runtime-${VERSION}`;

// Must match the exact URLs referenced from index.html, including ?v= tags.
const PRECACHE_URLS = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "styles.css?v=d6a854ce41",
  "topbar-declutter.css?v=3ac9fbce31",
  "topbar-declutter.js?v=69c814de91",
  "questions_data.js?v=c90e54a05b",
  "dialog-controls.js?v=e5f528d2f0",
  "recall-groups.js?v=a8e1b516be",
  "topics.js?v=cb3ab026a9",
  "custom-questions.js?v=1630a0bf2b",
  "custom-questions-store.js?v=688666ce96",
  "community-delta.js?v=0abd56ac17",
  "help-requests.js?v=a7950bee09",
  "lazy-loader.js?v=1fa096c90e",
  "shared-constants.js?v=7435170808",
  "cat-progression.js?v=0873f1f1e6",
  "celebration.js?v=2be9091ceb",
  "flashcards-engine.js?v=fec9a4f1b6",
  "home-dashboard.js?v=8f4733298f",
  "app.js?v=ea67f151db",
  "qr.js?v=2202e513e4",
  "drawboard.js?v=1aac81beb4",
  "export.js?v=51c6649389",
  "medgemma-skills.js?v=8889526c97",
  "medgemma-chat.js?v=14c34526ff",
  "quotes-ticker.js?v=c8e5e7c098",
  "cat-ledger.js?v=116312886b",
  "cat-cosmetics.js?v=a03d349ba2",
  "cat-area.js?v=fb59b45c32",
  "cat-shop.js?v=2749d8c93a",
  "favicon.ico?v=20261130-cat-cutout",
  "assets/favicon-192x192.png?v=20261222-small",
  "assets/icon-512x512.png",
  "assets/icon-maskable-512x512.png",
  "assets/apple-touch-icon.png?v=20261222-small",
  "assets/dr-gemma/idle.png",
  "assets/dr-gemma/thinking.png",
  "assets/dr-gemma/talking.png",
  "assets/dr-gemma/happy.png",
  "assets/dr-gemma/sleeping.png",
  "assets/dr-gemma/sad.png",
  "assets/dr-gemma/confused.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) =>
      // Add files individually so one missing asset cannot fail the
      // whole install and leave the app with no offline shell at all.
      Promise.allSettled(PRECACHE_URLS.map((url) => cache.add(url)))
    )
  );
  // No skipWaiting here: updates wait for the user's "עדכן" tap.
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith("mikbatz2-") && key !== SHELL_CACHE && key !== RUNTIME_CACHE)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // API and every other cross-origin request: network only, never cached.
  if (url.origin !== self.location.origin) return;

  // Navigations: network-first so a fresh deploy is picked up immediately,
  // with the cached shell as the offline fallback.
  if (request.mode === "navigate") {
    // Only the app itself may replace the cached shell, not the other pages
    // (whats-new.html, install-extension.html).
    const isShell = /\/(index\.html)?$/.test(url.pathname);
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (isShell && response.ok) {
            const copy = response.clone();
            caches.open(SHELL_CACHE).then((cache) => cache.put("index.html", copy));
          }
          return response;
        })
        .catch(() => caches.match("index.html", { ignoreSearch: true }))
    );
    return;
  }

  // Same-origin static assets: stale-while-revalidate.
  event.respondWith(
    caches.match(request).then((cached) => {
      const network = fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(RUNTIME_CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached);
      return cached || network;
    })
  );
});
