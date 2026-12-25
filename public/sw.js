// Ontvangt meldingen voor de webversie van De Spelkast.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("push", (e) => {
  let m = {};
  try { m = e.data.json(); } catch {}
  e.waitUntil(self.registration.showNotification(m.titel || "De Spelkast", { body: m.tekst || "", tag: m.id, icon: "/icoon-192.png", badge: "/icoon-192.png", data: { doel: m.doel || "thuis" } }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const doel = e.notification.data?.doel || "thuis";
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (r) => {
      const open = r.find((c) => new URL(c.url).pathname.startsWith("/spelen"));
      if (!open) return self.clients.openWindow("/spelen?doel=" + encodeURIComponent(doel));
      open.postMessage({ doel });
      return open.focus();
    }),
  );
});
