const CACHE_VERSION = "v13";
const CACHE_NAME = `rramadhan-static-${CACHE_VERSION}`;
const RUNTIME_CACHE = `rramadhan-runtime-${CACHE_VERSION}`;

const STATIC_ASSETS = [
  "/",
  "/calendar",
  "/journey",
  "/dashboard",
  "/duas",
  "/quran",
  "/tasbih",
  "/names",
  "/qibla",
  "/health",
  "/zakat",
  "/quiz",
  "/nearby",
  "/widget",
  "/iftar",
  "/plan",
  "/charity",
  "/settings",
  "/manifest.json",
  "/favicon.png",
  "/favicon.ico",
  "/og-image.png",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/assets/ramadhan-logo-v2.png",
  "/assets/bg-pattern.png",
  "/assets/moon-lantern.png",
  "/data/duas.json",
  "/data/ayahs.json",
  "/data/hadith.json",
  "/data/names.json",
  "/data/surah_sample.json",
  "/data/quiz.json"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(
        STATIC_ASSETS.map((asset) =>
          cache.add(new Request(asset, { cache: "reload" }))
        )
      )
    )
  );

  // Activate immediately only on initial install (no active controller yet)
  if (!self.registration.active) {
    self.skipWaiting();
  }
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.map((key) => {
            if (![CACHE_NAME, RUNTIME_CACHE].includes(key)) {
              return caches.delete(key);
            }
            return null;
          })
        )
      )
      .then(() => self.clients.claim())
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
  if (url.protocol !== "http:" && url.protocol !== "https:") return;

  // 1. HTML / Navigation requests: Network-First with cache & "/" fallback
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.status === 200) {
            const copy = response.clone();
            caches.open(RUNTIME_CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(async () => {
          const cachedRoute = await caches.match(request);
          if (cachedRoute) return cachedRoute;
          const cachedHome = await caches.match("/");
          if (cachedHome) return cachedHome;
          return new Response("Offline", {
            status: 503,
            headers: { "Content-Type": "text/plain" }
          });
        })
    );
    return;
  }

  // 2. Range / Audio requests: do not attempt to cache 206 Partial Content
  if (request.headers.get("range") || url.pathname.endsWith(".mp3")) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.status === 200) {
            const copy = response.clone();
            caches.open(RUNTIME_CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => caches.match(request))
    );
    return;
  }

  // 3. Same-origin static/data/next chunks: Cache-First + background revalidate for JSON
  if (url.origin === location.origin) {
    const isDataJson = url.pathname.startsWith("/data/");

    if (isDataJson) {
      event.respondWith(
        caches.match(request).then((cached) => {
          const networkFetch = fetch(request)
            .then((response) => {
              if (response && response.status === 200) {
                const copy = response.clone();
                caches.open(RUNTIME_CACHE).then((cache) => cache.put(request, copy));
              }
              return response;
            })
            .catch(() => cached);

          return cached || networkFetch;
        })
      );
      return;
    }

    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request)
          .then((response) => {
            if (response && response.status === 200) {
              const copy = response.clone();
              caches.open(RUNTIME_CACHE).then((cache) => cache.put(request, copy));
            }
            return response;
          })
          .catch(() => cached);
      })
    );
    return;
  }

  // 4. Cross-origin APIs (e.g. Aladhan prayer times & Hijri calendar): Network-First with cache fallback
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.status === 200) {
          const copy = response.clone();
          caches.open(RUNTIME_CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(() => caches.match(request))
  );
});

// Background Web Push Notification Handler
self.addEventListener("push", (event) => {
  let payload = {
    title: "R-Ramadhan",
    body: "Time for remembrance & prayer.",
    url: "/",
    tag: "rramadhan-push"
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = { ...payload, ...parsed };
    } catch {
      payload.body = event.data.text() || payload.body;
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      tag: payload.tag || "rramadhan-push",
      renotify: true,
      data: { url: payload.url || "/" }
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || "/";

  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if (client.url.includes(self.location.origin) && "focus" in client) {
          client.navigate(targetUrl);
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});
