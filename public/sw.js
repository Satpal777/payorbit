const shell = "payorbit-shell-1";
self.addEventListener("install", (event) =>
  event.waitUntil(
    caches
      .open(shell)
      .then((cache) => cache.add("/offline.html"))
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener("fetch", (event) => {
  if (
    event.request.mode === "navigate" &&
    new URL(event.request.url).origin === self.location.origin
  )
    event.respondWith(
      fetch(event.request).catch(() => caches.match("/offline.html")),
    );
});
self.addEventListener("activate", (event) =>
  event.waitUntil(self.clients.claim()),
);
self.addEventListener("push", (event) => {
  event.waitUntil(
    (async () => {
      const { body, date, binding, details } = event.data.json();
      const cached = await (
        await caches.open("payorbit-device-v2")
      ).match("/__payorbit_device");
      if (!cached || !binding) return;
      const current = await cached.json();
      if (current.binding !== binding) return;
      const show =
        details === true &&
        current.details === true &&
        Date.now() < current.until;
      await self.registration.showNotification("PayOrbit · Balance check", {
        body: show ? body : "Check your balance in PayOrbit.",
        tag: "balance-" + date,
        icon: "/192.png",
      });
    })(),
  );
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(self.clients.openWindow("/"));
});
