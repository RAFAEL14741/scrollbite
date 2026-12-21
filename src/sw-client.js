// sw-client.js — registers the service worker and swaps in a new version when nobody is looking: the moment you leave
// the app. If a page or a sheet is open, or a clip is uploading, it waits for the next time.
import { snapshot } from './uploads'
import { parse, current, hasLayer } from './router'
export function register() {
  if (!('serviceWorker' in navigator)) return
  let had = !!navigator.serviceWorker.controller
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) location.reload(); had = true })
  navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js').then(reg => {
    addEventListener('visibilitychange', () => {
      if (document.hidden) { if (reg.waiting && !parse(current()).depth && !hasLayer() && !snapshot().length) reg.waiting.postMessage('go') } else reg.update().catch(() => {})
    })
  }).catch(() => {})
}
