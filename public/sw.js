/*
 * Runs in the background on the user's device. It does three things: shows a
 * page when there's no internet, receives things shared from other apps, and
 * shows notifications. It never stores private pages.
 */
const OFFLINE_CACHE = "offline-v1";
const SHARED_CACHE = "shared";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(OFFLINE_CACHE)
      .then((cache) => cache.add("/offline.html"))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    Promise.all([
      self.clients.claim(),
      // Lets the page start loading while this worker wakes up.
      self.registration.navigationPreload?.enable(),
    ]),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const { origin, pathname } = new URL(request.url);

  if (
    request.method === "POST" &&
    origin === self.location.origin &&
    pathname === "/share"
  ) {
    event.respondWith(receiveShare(request));
  } else if (request.mode === "navigate") {
    event.respondWith(openPage(event));
  }
});

/** The page from the network, started early if possible; the offline page if not. */
async function openPage(event) {
  try {
    return (await event.preloadResponse) || (await fetch(event.request));
  } catch {
    return (await caches.match("/offline.html")) || Response.error();
  }
}

/**
 * Keeps what was shared on this device until the app picks it up. It never goes
 * to the server from here, because it could be a password.
 */
async function receiveShare(request) {
  const data = await request.formData();
  const cache = await caches.open(SHARED_CACHE);

  const parts = ["title", "text", "url"].map((name) => data.get(name));
  const text = [...new Set(parts.filter(Boolean))].join("\n");
  if (text) await cache.put("/shared/text", new Response(text));

  const file = data.get("file");
  if (file instanceof File && file.size > 0) {
    await cache.put(
      "/shared/file",
      new Response(file, {
        headers: {
          "Content-Type": file.type,
          "X-File-Name": encodeURIComponent(file.name),
        },
      }),
    );
  }
  return Response.redirect("/home", 303);
}

self.addEventListener("push", (event) => {
  const { title, body, tag, url } = event.data.json();
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      tag,
      data: { url },
      icon: "/icons/icon-192.png",
      badge: "/icons/badge-96.png",
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data.url, self.location.origin).href;
  event.waitUntil(openApp(url));
});

async function openApp(url) {
  const windows = await self.clients.matchAll({ type: "window" });
  const open = windows.at(0);
  if (!open) return self.clients.openWindow(url);
  await open.focus();
  return open.navigate(url);
}
