const CACHE_NAME = "cadence-shell-v2";
const APP_SHELL_ROUTES = [
  "/",
  "/habits",
  "/activity",
  "/insights",
  "/settings",
  "/notifications",
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/apple-touch-icon.png",
  "/icons/icon.svg"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL_ROUTES).catch(() => undefined))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
    )
  );
  self.clients.claim();
});

// Standards-based Web Push handler (iOS 16.4+ Home Screen PWAs & modern browsers)
self.addEventListener("push", (event) => {
  let payload = {
    title: "Cadence Reminder",
    body: "Check your schedule for today.",
    url: "/",
    tag: "cadence-reminder",
    category: "custom",
    reminderId: null,
    entityType: null,
    entityId: null,
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      if (parsed && typeof parsed === "object") {
        payload = { ...payload, ...parsed };
      }
    } catch {
      const text = event.data.text();
      if (text) payload.body = text;
    }
  }

  const options = {
    body: payload.body,
    icon: "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
    tag: payload.tag || "cadence-reminder",
    renotify: false,
    data: {
      url: typeof payload.url === "string" && payload.url.startsWith("/") ? payload.url : "/",
      title: payload.title,
      body: payload.body,
      category: payload.category || "custom",
      reminderId: payload.reminderId || null,
      entityType: payload.entityType || null,
      entityId: payload.entityId || null,
    },
  };

  event.waitUntil(self.registration.showNotification(payload.title, options));
});

// Notification tap handler: opens installed PWA and navigates to relevant section/activity
self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const data = event.notification.data || {};
  const relativePath =
    typeof data.url === "string" && data.url.startsWith("/") ? data.url : "/";
  const targetUrl = new URL(relativePath, self.location.origin).href;

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then(async (windowClients) => {
        for (const client of windowClients) {
          if (client.url.startsWith(self.location.origin)) {
            try {
              if ("navigate" in client && typeof client.navigate === "function") {
                await client.navigate(targetUrl);
              }
            } catch {
              // Fallback to postMessage below if navigate fails
            }
            client.postMessage({
              type: "CADENCE_NOTIFICATION_CLICK",
              url: relativePath,
              payload: data,
            });
            if ("focus" in client && typeof client.focus === "function") {
              return client.focus();
            }
            return client;
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
        return undefined;
      })
  );
});

// Notify open clients if browser rotates push subscription keys
self.addEventListener("pushsubscriptionchange", (event) => {
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        client.postMessage({ type: "CADENCE_PUSH_SUBSCRIPTION_CHANGED" });
      }
    })
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          if (cached) return cached;
          return (await caches.match("/")) || new Response("Offline", { status: 503 });
        })
    );
    return;
  }

  if (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname === "/manifest.webmanifest"
  ) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const networkFetch = fetch(request)
          .then((response) => {
            if (response && response.ok) {
              const copy = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
            }
            return response;
          })
          .catch(() => cached);
        return cached || networkFetch;
      })
    );
  }
});
