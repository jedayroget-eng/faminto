// Só cuida das notificações. Não guarda páginas, para o app nunca ficar preso numa versão antiga.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch {}
  e.waitUntil(self.registration.showNotification(d.titulo || 'Faminto', { body: d.corpo || '', icon: 'icone-192.png', tag: d.tag, renotify: !!d.tag, data: { ir: d.ir || '' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const alvo = new URL(e.notification.data?.ir || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async abertas => {
    const j = abertas.find(c => c.url.startsWith(self.registration.scope));
    if (j) { await j.focus(); j.postMessage({ ir: e.notification.data?.ir || '' }); } else await self.clients.openWindow(alvo);
  }));
});
