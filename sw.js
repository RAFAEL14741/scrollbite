// ScrollBite service worker (made by vite.config.js). Keeps the app shell on the phone so it opens at once and offline.
// Only files of this app are ever kept. Supabase, maps and routes always go straight to the network.
const V = 'sb-431fb10a81', PICS = 'pics-1', ONE = /\.(webp|jpg|png)$/, BASE = '/scrollbite/', FILES = ["index.html","assets/Front-D99eO95k.js","assets/Lockup-C5IlJ6C0.js","assets/Owner-CFqyzYTi.js","assets/Page-DuG4IFRy.js","assets/Plan-4chCzJ-A.js","assets/Plan-Dzode2dK.css","assets/Pop-DlD-xAnk.js","assets/Stock-zfI8TGOv.js","assets/anton-caps-_hRPWmzI.woff2","assets/archivo-D_9KS9zV.woff2","assets/ask-1kHLL4N6.js","assets/blackbox-DiU3UKt6.js","assets/chat-suZyzXdf.js","assets/door-FvrpQJSV.js","assets/index-CdnP18cV.css","assets/index-gPmPsiHg.js","assets/lines-BnEGju6U.js","assets/map-BP7ct0En.css","assets/map-U9guz55Q.js","assets/media-CNK8liZm.js","assets/out-De3tl4Xw.js","assets/parts-3kBadMGN.css","assets/parts-CGa4zt5o.js","assets/parts-DCPrEWuc.js","assets/parts-DhMOJhv8.js","assets/pick-DhLy38ui.css","assets/pick-mHPXlh_Z.js","assets/plans-Bs5wiI43.js","assets/push-8LMOo_Lj.js","assets/push-Br53uFit.js","assets/quiet-CC4k2Dpu.css","assets/quiet-DxhAArOE.js","assets/rest-CP1QQ6ZF.css","assets/rest-D8G0YEW7.js","assets/serif-Dt6BnBOi.woff2","assets/sw-client-DNQ5co7Z.js","assets/tiles-CnEvunTz.js","assets/tone-D3_yV0kJ.js","assets/ui-ULNwSdil.js","assets/words-CaN8bHvE.js","manifest.webmanifest","icons/icon-192.png"]
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(BASE + f, f.startsWith('assets/') ? undefined : { cache: 'reload' }))))))
self.addEventListener('message', e => { if (e.data === 'go') self.skipWaiting() })
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('sb-') && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())))
// A notification. Always something on the screen: an iPhone takes the permission away from an app that gets one and shows nothing.
// Same tag = the newer one takes the place of the older, and buzzes again. Tapped: the open app turns to that page, a closed one opens there.
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json() } catch { /* shown anyway */ }
  e.waitUntil(self.registration.showNotification(d.title || 'ScrollBite', { body: d.body || '', tag: d.tag || 'sb', renotify: true, icon: BASE + 'icons/icon-192.png', data: { url: typeof d.url === 'string' && /^\/(?!\/)/.test(d.url) ? d.url : '/' } }))
})
self.addEventListener('notificationclick', e => {
  e.notification.close(); const go = e.notification.data?.url || '/', heard = go === '/heard' || go.startsWith('/shop/')
  const u = new URL(BASE + (go === '/heard' ? '' : go.slice(1)), location.origin); if (heard) u.searchParams.set('heard', '1')
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => { const w = l.find(c => c.focused) || l.find(c => c.url.startsWith(location.origin + BASE)); return w ? w.focus().then(c => (c || w).postMessage({ go, heard }), () => w.postMessage({ go, heard })) : self.clients.openWindow(u.href) }))
})
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url)
  if (/\.mp4$/.test(u.pathname) || e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(BASE)) return
  if (e.request.mode === 'navigate') {
    // The page itself: network first, so a new version is never held back. The kept copy is for no signal or a slow one.
    e.respondWith(new Promise(ok => {
      let done = false; const kept = () => caches.match(BASE + 'index.html'), end = r => { if (!done && r) { done = true; ok(r) } }
      const t = setTimeout(() => kept().then(end), 3000)
      fetch(BASE + 'index.html', { cache: 'no-cache' }).then(r => { clearTimeout(t); return r.ok ? end(r) : kept().then(k => end(k || r)) }, () => { clearTimeout(t); kept().then(k => end(k || Response.error())) })
    })); return
  }
  if (u.pathname.startsWith(BASE + 'assets/')) e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(x => { if (x.ok && x.status === 200) { const copy = x.clone(), pic = ONE.test(u.pathname); caches.open(pic ? PICS : V).then(async c => { await c.put(e.request, copy); if (pic) { const l = await c.keys(); if (l.length > 120) await Promise.all(l.slice(0, 20).map(k => c.delete(k))) } }) } return x })))
})
