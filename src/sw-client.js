// sw-client.js — registers the service worker and swaps in a new version when nobody is looking: the moment you leave
// the app. If a page or a sheet is open, or a clip is uploading, it waits for the next time. Also: what happens when a notification is tapped.
import { snapshot } from './uploads'
import { parse, current, hasLayer, appBase } from './router'
import { heard, keepFresh } from './push'

// A tapped notification: { go: '/shop/x/answers/y', heard }. The app is open, so it only turns to that page. store.jsx listens to sb:go; without it the page loads there.
function tapped({ go, heard: yes }) {
  if (yes) heard(); if (!go || go === '/heard') return
  if (dispatchEvent(new CustomEvent('sb:go', { detail: go, cancelable: true }))) location.assign(appBase() + go)
}
const free = () => !parse(current()).depth && !hasLayer() && !snapshot().length
export function register() {
  if (!('serviceWorker' in navigator)) return
  let had = !!navigator.serviceWorker.controller
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!had) { had = true; return }
    // Only while nobody looks, and nothing is open or on its way up. Watch opens on the same card again (kept.js).
    const go = () => { if (document.hidden && free()) location.reload() }
    go(); addEventListener('visibilitychange', go)
  })
  navigator.serviceWorker.addEventListener('message', e => { if (e.data?.go) tapped(e.data) }); navigator.serviceWorker.startMessages?.()
  navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js').then(reg => {
    if (!reg) return
    addEventListener('visibilitychange', () => {
      if (document.hidden) { if (reg.waiting && free()) reg.waiting.postMessage('go') } else reg.update().catch(() => {})
    })
  }).catch(() => {})
  // Opened by a tap on a notification while the app was closed: ?heard=1
  const u = new URL(location.href); if (u.searchParams.has('heard')) { u.searchParams.delete('heard'); history.replaceState(history.state, '', u.pathname + u.search + u.hash); heard() } else setTimeout(() => keepFresh().catch(() => {}), 4000)
}
