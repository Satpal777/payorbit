const shell = "payorbit-shell-1";
self.addEventListener("install", (event) =>
  event.waitUntil(
    caches.open(shell).then((cache) => cache.add("/offline.html")),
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
self.addEventListener("push", (event) => {
  const { body, date } = event.data.json();
  event.waitUntil(
    self.registration.showNotification("PayOrbit · Balance check", {
      body,
      tag: "balance-" + date,
      icon: "/192.png",
    }),
  );
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(self.clients.openWindow("/"));
});
