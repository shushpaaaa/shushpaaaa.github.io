// MatrixLab Offline-First Service Worker & 1-Click Update Engine
// Bump CACHE_NAME whenever APP_VERSION / version.json changes.
const CACHE_NAME = "matrixlab-v2.6.0";
const KATEX_CACHE = "matrixlab-katex-v1";

const CORE_ASSETS = [
  "./",
  "./index.html",
  "./styles.css",
  "./engine.js",
  "./docs.js",
  "./admin/config.js",
  "./app.js",
  "./manifest.json",
  "./icon.svg",
  "./icon-192.png",
  "./icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      // Use cache: "reload" so an update fetch always bypasses stale HTTP disk cache
      Promise.all(
        CORE_ASSETS.map((url) =>
          fetch(new Request(url, { cache: "reload" }))
            .then((res) => {
              if (res && res.ok) return cache.put(url, res);
            })
            .catch(() => {})
        )
      )
    )
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k.startsWith("matrixlab-") && k !== CACHE_NAME && k !== KATEX_CACHE)
          .map((k) => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (!event.data) return;
  if (event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  } else if (event.data.type === "PURGE_AND_RELOAD") {
    event.waitUntil(
      caches.keys()
        .then((keys) => Promise.all(keys.filter((k) => k.startsWith("matrixlab-") && k !== KATEX_CACHE).map((k) => caches.delete(k))))
        .then(() => self.skipWaiting())
    );
  }
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);

  // Never intercept /matrix/admin/ or /matrix/test/ portal pages/assets (except admin/config.js used by /matrix/)
  if (
    (url.pathname.includes("/admin/") && !url.pathname.endsWith("/admin/config.js")) ||
    url.pathname.includes("/test/")
  ) {
    return;
  }

  // Never cache version.json or binary desktop installers (.dmg / .exe)
  if (url.pathname.endsWith("/version.json") || url.pathname === "/version.json" || url.pathname.includes("/downloads/")) {
    event.respondWith(fetch(req, { cache: "no-store" }));
    return;
  }

  // Runtime cache for KaTeX CDN assets (CSS, JS, woff2 fonts) so math works 100% offline
  if (url.origin === "https://cdn.jsdelivr.net" && url.pathname.includes("/katex")) {
    event.respondWith(
      caches.open(KATEX_CACHE).then((cache) =>
        cache.match(req).then((cached) => {
          if (cached) return cached;
          return fetch(req).then((res) => {
            if (res && res.ok) cache.put(req, res.clone());
            return res;
          });
        })
      )
    );
    return;
  }

  // Only handle same-origin app requests
  if (url.origin !== self.location.origin) return;

  // Navigation requests (index.html / root): cache-first with network fallback, ignoring query strings like ?v=13
  if (req.mode === "navigate") {
    event.respondWith(
      caches.open(CACHE_NAME).then((cache) =>
        cache.match("./index.html").then((cached) => {
          if (cached) return cached;
          return fetch(req).then((res) => {
            if (res && res.ok) cache.put("./index.html", res.clone());
            return res;
          });
        })
      )
    );
    return;
  }

  // Core static assets: cache-first, fallback to network + store in active cache
  event.respondWith(
    caches.open(CACHE_NAME).then((cache) =>
      cache.match(req, { ignoreSearch: true }).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((res) => {
          if (res && res.ok) cache.put(req, res.clone());
          return res;
        });
      })
    )
  );
});
