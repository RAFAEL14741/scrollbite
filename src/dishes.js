// dishes.js — what you can really get at a place: the dishes people named on their clips, and the ones the shop put on its own page. Nothing else, ever.
import { useEffect, useMemo, useState } from 'react'
import { fileUrl } from './db'
import { useApp } from './store'
import { visible, coverUrl } from './feed'
import { isDemo, isPractice } from './demo'
import { demoMenu } from './demo/menu.js'
import { shopDishes } from './db/visits'

const photoOf = s => s.photo || fileUrl('shops', s.photo_path) // a made-up dish has its picture on the phone
const plain = s => String(s || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()
/** clips = newest first, shop = rows of the shop's page. -> [{ name, photo, films, id }] most filmed first, then the shop's own order. */
export function dishList(clips, shop = []) {
  const m = new Map()
  clips.forEach(c => { const k = plain(c.dish); if (k.length < 2) return; const d = m.get(k) || { name: c.dish.trim(), photo: null, films: 0, id: null }; if (!c.as_shop) d.films++; d.photo ||= coverUrl(c); m.set(k, d) })
  shop.forEach((s, i) => { const k = plain(s.name), d = m.get(k); if (d) { d.id = s.id; d.name = s.name; d.photo = photoOf(s) || d.photo } else m.set(k, { name: s.name, photo: photoOf(s), films: 0, id: s.id, n: i }) })
  return [...m.values()].sort((a, b) => b.films - a.films || !!b.photo - !!a.photo || (a.n || 0) - (b.n || 0)).slice(0, 12)
}
const SHOPS = new Map(), ASK = new Map(), NONE = [] // only real lists are kept: an empty one can also be a lost connection, so that is asked again
const askShop = id => { if (!ASK.has(id)) ASK.set(id, shopDishes(id).finally(() => ASK.delete(id))); return ASK.get(id) } // two hooks on one screen: one question
/** The dishes known at a place, for the screens. */
export function useDishes(p) {
  const { feed, blocks, demo } = useApp(), fake = isDemo(p), [got, setGot] = useState({ id: null, list: NONE }), shop = (got.id === p?.id ? got.list : SHOPS.get(p?.id)) || NONE
  useEffect(() => {
    const own = isPractice(p), id = p?.id; if (!id || (fake && !own) || SHOPS.has(id)) return undefined
    let on = true; const ask = () => { if (!SHOPS.has(id)) askShop(id).then(l => { if (!own && l.length) SHOPS.set(id, l); if (on) setGot({ id, list: l }) }) }
    ask(); addEventListener('online', ask); return () => { on = false; removeEventListener('online', ask) }
  }, [p?.id, fake]) // eslint-disable-line react-hooks/exhaustive-deps
  return useMemo(() => (p ? dishList((fake ? [...demo.mine, ...demo.clips] : visible(feed, blocks)).filter(c => c.place_id === p.id), fake && !shop.length ? demoMenu(p) : shop) : []), [feed, blocks, demo, p, shop, fake]) // eslint-disable-line react-hooks/exhaustive-deps
}
/** Has the shop's page answered? Until then nobody may say that there are no dishes. Also true after a lost connection: it never means "this shop has none". */
export function useDishesReady(p) {
  const id = p?.id, ask = !!id && (!isDemo(p) || isPractice(p)), [done, setDone] = useState(null)
  useEffect(() => { if (!ask || SHOPS.has(id)) return undefined; let on = true; const end = () => on && setDone(id); askShop(id).then(end, end); return () => { on = false } }, [id, ask])
  return !ask || SHOPS.has(id) || done === id
}
/** What you said you want here before you came (the "I want this" of the place page), or null. */
export const wanted = p => { try { return JSON.parse(localStorage.getItem('sb-wants') || '{}')[p.key]?.name || null } catch { return null } }
