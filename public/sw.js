// Kişisel veri önbelleğe alınmaz. Yalnız bildirim ve çevrimdışı uyarısı.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  if (e.request.mode !== "navigate") return;
  e.respondWith(
    fetch(e.request).catch(
      () =>
        new Response(
          '<!doctype html><html lang="tr"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Bağlantı yok</title><body style="font:17px/1.5 system-ui;padding:12vh 24px;color:#102e45"><h1>Bağlantı yok</h1><p>Staj Merkezi için internete bağlanıp sayfayı yenileyin.</p>',
          { headers: { "Content-Type": "text/html; charset=utf-8" } },
        ),
    ),
  );
});
self.addEventListener("push", (e) => {
  const data = e.data ? e.data.json() : {};
  e.waitUntil(
    self.registration.showNotification(data.title || "Staj Merkezi", {
      body: data.body || "Yeni bir bildiriminiz var.",
      icon: "/icon-192.png",
    }),
  );
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(
    self.clients
      .matchAll({ type: "window" })
      .then((list) =>
        list[0] ? list[0].focus() : self.clients.openWindow("/"),
      ),
  );
});
