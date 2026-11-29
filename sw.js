const CACHE_NAME = "my-notes-shell-v2";
const SHELL_ASSETS = [
  "./",
  "./index.html",
  "./style.css",
  "./chat.css",
  "./moods.css",
  "./manifest.json",
  "./dp.png",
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
    url.pathname === "/firebase-web-config.json"
  ) {
    return;
  }

  event.respondWith(
    fetch(req)
      .then(res => {
        if (res && res.ok && res.type === "basic") {
          const clone = res.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(req, clone)).catch(() => {});
        }
        return res;
      })
      .catch(async () => {
        const cached = await caches.match(req);
        if (cached) return cached;
        if (req.mode === "navigate") {
          return caches.match("./index.html");
        }
        return Response.error();
      })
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
