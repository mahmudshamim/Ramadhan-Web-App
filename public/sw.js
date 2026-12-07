const CACHE_NAME = "rramadhan-v8";
const RUNTIME_CACHE = "rramadhan-runtime";

const STATIC_ASSETS = [
  "/",
  "/calendar",
  "/dashboard",
  "/duas",
  "/quran",
  "/tasbih",
  "/manifest.json",
  "/favicon.png",
  "/favicon.ico",
  "/assets/ramadhan-mosque-logo.png",
  "/og-image.png",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/data/duas.json",
  "/data/ayahs.json",
  "/data/hadith.json",
  "/data/names.json",
  "/data/surah_sample.json"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.map((key) => {
          if (![CACHE_NAME, RUNTIME_CACHE].includes(key)) {
            return caches.delete(key);
          }
          return null;
        })
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);

  if (url.origin === location.origin) {
    event.respondWith(
      caches.match(request).then((cached) =>
        cached ||
        fetch(request)
          .then((response) => {
            const copy = response.clone();
            caches.open(RUNTIME_CACHE).then((cache) => cache.put(request, copy));
            return response;
          })
          .catch(() => cached)
      )
    );
    return;
  }

  event.respondWith(
    fetch(request)
      .then((response) => {
        const copy = response.clone();
        caches.open(RUNTIME_CACHE).then((cache) => cache.put(request, copy));
        return response;
      })
      .catch(() => caches.match(request))
  );
});
