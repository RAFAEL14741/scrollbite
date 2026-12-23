// ScrollBite service worker (made by vite.config.js). Keeps the app shell on the phone so it opens at once and offline.
// Only files of this app are ever kept. Supabase, maps and routes always go straight to the network.
const V = 'sb-886b95b9e5', PICS = 'pics-1', ONE = /\.(webp|jpg|png)$/, BASE = '/scrollbite/', FILES = ["index.html","assets/Front-CxRmMRfc.js","assets/Lockup-Dj9ciK5a.js","assets/Owner-Di4Zpdf8.js","assets/Page-DWP5W-gs.js","assets/Plan-DQbVxRyB.js","assets/Plan-Dzode2dK.css","assets/Pop-CZOA4U32.js","assets/Stock-CDWTY3G1.js","assets/anton-caps-_hRPWmzI.woff2","assets/archivo-D_9KS9zV.woff2","assets/ask-DDemtXpw.js","assets/blackbox-jbfilwcv.js","assets/chat-B2UK_4AK.js","assets/door-Dq5p1KyX.js","assets/index-RPNgd78Y.js","assets/index-UeEv5eaS.css","assets/lines-BnEGju6U.js","assets/media-D7vOULAG.js","assets/out-BGNMu2Qg.js","assets/parts-3kBadMGN.css","assets/parts-BKVwr_7y.js","assets/parts-BrZvatlT.js","assets/parts-D4s72Ryt.js","assets/pick-BuMUWhA5.js","assets/pick-CkYqDyY5.css","assets/plans-DIOyvFYP.js","assets/push-BSdfVUhF.js","assets/push-Ce3KSK6k.js","assets/quiet-CicZULqE.js","assets/quiet-CmIzPQtr.css","assets/rest-CP1QQ6ZF.css","assets/rest-DDnLIH16.js","assets/serif-Dt6BnBOi.woff2","assets/sw-client-C8SeBEEK.js","assets/tiles-CnEvunTz.js","assets/tone-7TEZ2-SV.js","assets/ui-CfZKlQrr.js","assets/words-CaN8bHvE.js","manifest.webmanifest","icons/icon-192.png"]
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
