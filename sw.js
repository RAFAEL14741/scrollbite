// ScrollBite service worker (made by vite.config.js). Keeps the app shell on the phone so it opens at once and offline.
// Only files of this app are ever kept. Supabase, maps and routes always go straight to the network.
const V = 'sb-449ccd042b', BASE = '/scrollbite/', FILES = ["index.html","assets/a1-CtPucr0z.jpg","assets/anton-caps-_hRPWmzI.woff2","assets/archivo-D_9KS9zV.woff2","assets/b1-BODdwjjk.jpg","assets/bowl-s-0_BAR3Zq.webp","assets/bowl_granola-CqRhlIPp.webp","assets/burger_2-s-r4EBTlxb.webp","assets/c2-s-Bpx414ma.webp","assets/cheesecake-s-CkLK8HBx.webp","assets/chili-Bs7Zikl4.webp","assets/crepes-s-BVJKTQ2H.webp","assets/croissant-s-DI3lAqbV.webp","assets/demo_chicken_dip-DS15-rc0.webp","assets/demo_curry-BRL0oYiM.webp","assets/demo_donuts-BoGaDQ-g.webp","assets/demo_noodle_soup-9rHKxRvV.webp","assets/demo_pancakes-Cgnspqvi.webp","assets/demo_ramen_egg-B0DowMmh.webp","assets/demo_tacos_lime-6KfFKH5K.webp","assets/demo_tacos_plate-CGK0Yg-G.webp","assets/donuts-s-CCo23vUQ.webp","assets/dumplings-s-DZUCeJgX.webp","assets/espresso-BMiqqJGd.webp","assets/fries-s-tSNXJ6ty.webp","assets/fries_basket-CpkT3P-a.webp","assets/g1-CYtsFPZD.jpg","assets/hotdog2-s-T8UiJidV.webp","assets/icetea-s-Bn0Nw2y-.webp","assets/index-cspShOqL.css","assets/index-zPTFHOFG.js","assets/p2-s-DJkgBO8W.webp","assets/pancakes-s-D-9RY6f8.webp","assets/penne-s-rqqbQuV7.webp","assets/pizza_margherita-ma280ahw.webp","assets/pizza_whole-s-B8WvqBZR.webp","assets/pretzel-s-Cr6ihTbo.webp","assets/ramen-s-KhNVQBsz.webp","assets/s1-Dm1mz3xt.jpg","assets/salad-s-C_cpgrZO.webp","assets/serif-Dt6BnBOi.woff2","assets/shake-s-CwC-hLY5.webp","assets/st-s-BrSx4go2.webp","assets/sushi-s-Dr839vuF.webp","assets/sushi_platter-CFgdZtew.webp","assets/sw-client-D6hViFvz.js","assets/t1-DdrkuF0u.jpg","assets/toast-s-BpjEppaD.webp","assets/tomato-s-C0cBLc-l.webp","assets/v1-C0YPp-tv.jpg","assets/wings_bbq-mpGCI9H5.webp","assets/wrap-s-BDd-so6O.webp","assets/x1-s-Y4li0gpC.webp","manifest.webmanifest","icons/icon-192.png"]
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
