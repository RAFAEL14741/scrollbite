// ScrollBite service worker (made by vite.config.js). Keeps the app shell on the phone so it opens at once and offline.
// Only files of this app are ever kept. Supabase, maps and routes always go straight to the network.
const V = 'sb-00a592fe7a', BASE = '/scrollbite/', FILES = ["index.html","assets/a1-CtPucr0z.jpg","assets/archivo-latin-wdth-normal-DY7AcnAa.woff2","assets/b1-BODdwjjk.jpg","assets/bowl_acai-Ek1iocKG.webp","assets/burger_smash-BOiTWdGN.webp","assets/croissant-5QNYsA_3.webp","assets/g1-CYtsFPZD.jpg","assets/gyoza-BplF85qd.webp","assets/index-4B-sKgwl.css","assets/index-MEnpT19o.js","assets/latte_brown-BS9VzzAZ.webp","assets/pizza_cheese-BgwQfdTp.webp","assets/pretzel_soft-B5MPHm--.webp","assets/s1-Dm1mz3xt.jpg","assets/shake_cookies-bd3eFFUy.webp","assets/steak_plate-Di6u7QBg.webp","assets/sushi_salmon-7rJAoUsx.webp","assets/sw-client-BC6msRJA.js","assets/t1-DdrkuF0u.jpg","assets/v1-C0YPp-tv.jpg","assets/wings_buffalo-TMfHP09D.webp","manifest.webmanifest","icons/icon-192.png"]
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(BASE + f, { cache: 'reload' }))))))
self.addEventListener('message', e => { if (e.data === 'go') self.skipWaiting() })
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('sb-') && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())))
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
  if (u.pathname.startsWith(BASE + 'assets/')) e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(x => { if (x.ok && x.status === 200) { const copy = x.clone(); caches.open(V).then(c => c.put(e.request, copy)) } return x })))
})
