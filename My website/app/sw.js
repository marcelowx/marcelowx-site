/* Phone alerts: shows a notification that arrives, and opens the app when it is tapped. It keeps no pages */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("push", (e) => {
  let n; try { n = e.data.json().notification; } catch { n = null; }
  n ||= { title: "MarceloWXTV", body: "Weather alert: open the app. / Alerta del tiempo: abre la app.", navigate: "/app/#alerts" };
  e.waitUntil(self.registration.showNotification(n.title, { body: n.body, lang: n.lang, tag: n.tag, renotify: !!n.tag, icon: "/img/icon-192.png", requireInteraction: n.tag !== "test", data: { go: n.navigate } }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close(); const to = new URL(e.notification.data?.go || "/app/#alerts", self.location.origin); if (to.origin !== self.location.origin) return;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (all) => { const w = all.find((c) => new URL(c.url).pathname.startsWith("/app/")); if (w) { w.postMessage({ go: to.hash }); return w.focus(); } return self.clients.openWindow(to.href); }));
});
self.addEventListener("pushsubscriptionchange", (e) => e.waitUntil((async () => { // the browser changed this phone's address
  const old = e.oldSubscription; if (!old) return; const sub = e.newSubscription || await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: old.options.applicationServerKey });
  await fetch("/api/push/move", { method: "POST", body: JSON.stringify({ endpoint: old.endpoint, sub: sub.toJSON() }) });
})()));
