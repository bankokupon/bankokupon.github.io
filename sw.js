// Banko: bildirimler için basit servis çalışanı (önbellek tutmaz)
// Push: GitHub otomasyonu Firebase Cloud Messaging ile veri mesajı yollar, burada bildirim olarak gösterilir.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {} } catch { d = { body: e.data ? e.data.text() : '' } }
  const n = d.notification || {}, x = d.data || d;
  const title = x.title || n.title || 'Banko', body = x.body || n.body || '';
  e.waitUntil(self.registration.showNotification(title, { body, icon: 'icon-192.png', badge: 'icon-192.png', tag: x.tag || undefined, data: { url: x.url || './' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) if ('focus' in c) { if ('navigate' in c && c.url !== url) c.navigate(url).catch(() => { }); return c.focus() }
    return self.clients.openWindow(url);
  }));
});
