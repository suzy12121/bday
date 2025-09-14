// sw.js — network-first for HTML/CSS/JS, cache-first for assets

const CACHE_NAME = "friend-runner-v8"; // bump this any time you ship code changes

// (Optional) Precache only truly static assets.
// We intentionally DO NOT precache styles.css or game.js,
// so the browser fetches fresh code by default.
const ASSETS = [
  "./",
  "./index.html",
  "./friend.png",
  "./question_box/plant_box.png",
  "./question_box/rose_box.png",
  // add other static images/gifs if you like, e.g. "./gifts/gift1.gif"
];

// Install: warm the cache with static assets (best-effort).
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

// Activate: clean out old caches.
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.map((k) => (k === CACHE_NAME ? null : caches.delete(k))))
    )
  );
  self.clients.claim();
});

// Fetch: network-first for HTML/CSS/JS; cache-first for everything else.
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const accept = req.headers.get("accept") || "";
  const isHTML = accept.includes("text/html");
  const isCSS  = req.destination === "style"  || req.url.endsWith(".css");
  const isJS   = req.destination === "script" || req.url.endsWith(".js");

  if (isHTML || isCSS || isJS) {
    // Network-first: get the newest code; fall back to cache when offline.
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
          return res;
        })
        .catch(() => caches.match(req))
    );
    return;
  }

  // Cache-first for images/fonts/etc.
  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
        return res;
      });
    })
  );
});
