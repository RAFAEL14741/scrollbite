// demo/media.js — which file each demo clip shows. Sources and licences: README.md here. Never a photo crave.js uses as an example.
// The try is for plain node (the tests), which has no import.meta.glob. In the app Vite turns these calls into file addresses.
let v = {}, old = {}, own = {}
try {
  v = import.meta.glob('../parked/videos/{s1,g1,a1,b1,v1,t1}.{mp4,jpg}', { eager: true, query: '?url', import: 'default' })
  old = import.meta.glob('../parked/photos/{pizza_margherita,fries_basket,sushi_platter,espresso,chili,wings_bbq,bowl_granola}.webp', { eager: true, query: '?url', import: 'default' })
  own = import.meta.glob('./demo_*.webp', { eager: true, query: '?url', import: 'default' })
} catch { /* node: no addresses, only names */ }

const video = id => [`../parked/videos/${id}.mp4`, `../parked/videos/${id}.jpg`], photo = id => [`../parked/photos/${id}.webp`], added = id => [`./demo_${id}.webp`]
/** clip id -> [file, cover]. A photo is its own cover. */
export const FILES = Object.fromEntries(Object.entries({
  p1: video('s1'), p2: photo('pizza_margherita'), t1: added('tacos_lime'), t2: added('tacos_plate'), b1: video('g1'), b2: photo('fries_basket'), n1: added('ramen_egg'), n2: added('noodle_soup'),
  s1: video('a1'), s2: photo('sushi_platter'), c1: added('chicken_dip'), c2: photo('wings_bbq'), k1: video('b1'), k2: photo('espresso'), r1: added('pancakes'), g1: video('v1'), g2: photo('chili'),
  y1: added('curry'), w1: video('t1'), w2: photo('bowl_granola'), d1: added('donuts'),
}).map(([k, f]) => [`demo-c-${k}`, f]))
const at = f => v[f] || old[f] || own[f] || null
/** clip id -> { url, cover } */
export const MEDIA = Object.fromEntries(Object.entries(FILES).map(([k, [file, cover]]) => [k, { url: at(file), cover: at(cover || file) }]))
