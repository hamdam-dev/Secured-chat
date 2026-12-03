const CACHE_NAME = "my-notes-shell-v4";
const SHELL_ASSETS = [
  "./",
  "./index.html",
  "./style.css",
  "./chat.css",
  "./moods.css",
  "./manifest.json",
  "./js/app.js",
  "./js/crypto.js",
  "./js/notes.js",
  "./js/chat.js",
  "./js/call.js",
  "./js/care.js",
  "./js/games.js",
  "./js/intimateGames.js",
  "./js/doodle.js",
  "./js/notifications.js",
  "./js/vaultAndTogether.js",
  "./js/featuresStudio.js",
  "./js/ambience.js",
  "./js/closenessFx.js",
  "./shared/chatLogic.js",
  "./shared/gameLogic.js",
  "./shared/intimateLogic.js",
  "./shared/rtcLogic.js",
  "./shared/featuresLogic.js",
  "./shared/emojiCatalog.js"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then(cache => cache.addAll(SHELL_ASSETS).catch(() => {}))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches
      .keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const req = event.request;
  if (!req || req.method !== "GET") return;
  let url;
  try {
    url = new URL(req.url);
  } catch {
    return;
  }
  if (url.origin !== self.location.origin) return;
  if (
    url.pathname.startsWith("/api/") ||
    url.pathname === "/firebase-config.js" ||
    url.pathname === "/firebase-web-config.json" ||
    url.pathname === "/sw.js"
  ) {
    return;
  }

  // Navigations / index.html: fast network race with 1.2s cache fallback so UI never stalls
  if (req.mode === "navigate" || url.pathname === "/" || url.pathname === "/index.html") {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        const cached = (await cache.match(req)) || (await cache.match("./index.html"));
        const netPromise = fetch(req)
          .then(res => {
            if (res && res.ok && res.type === "basic") {
              cache.put(req, res.clone()).catch(() => {});
            }
            return res;
          })
          .catch(() => null);
        if (cached) {
          const race = await Promise.race([
            netPromise,
            new Promise(resolve => setTimeout(() => resolve(null), 1200))
          ]);
          return race || cached;
        }
        return (await netPromise) || Response.error();
      })()
    );
    return;
  }

  // Static JS/CSS/media shell assets: instant Stale-While-Revalidate
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(req);
      const netPromise = fetch(req)
        .then(res => {
          if (res && res.ok && res.type === "basic") {
            cache.put(req, res.clone()).catch(() => {});
          }
          return res;
        })
        .catch(() => null);
      if (cached) {
        event.waitUntil(netPromise);
        return cached;
      }
      return (await netPromise) || Response.error();
    })()
  );
});

self.addEventListener("push", event => {
  let payload = {
    title: "My Notes",
    body: "Notes backup synced",
    kind: "message",
    tag: "my-notes-sync"
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      if (parsed && typeof parsed === "object") {
        payload = { ...payload, ...parsed };
      }
    } catch {
      const txt = event.data.text?.();
      if (txt) payload.body = txt.slice(0, 120);
    }
  }

  const isCall = payload.kind === "call";
  event.waitUntil(
    self.registration.showNotification(payload.title || "My Notes", {
      body: payload.body || "Notes backup synced",
      tag: payload.tag || (isCall ? "my-notes-call" : "my-notes-sync"),
      renotify: true,
      requireInteraction: isCall,
      vibrate: isCall ? [280, 180, 280, 180, 280] : [120, 80, 120],
      data: { kind: payload.kind || "message" }
    })
  );
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(clientList => {
      for (const client of clientList) {
        if ("focus" in client) return client.focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow("./");
    })
  );
});
