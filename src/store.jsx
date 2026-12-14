import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { FEED, byId } from './data'

const Ctx = createContext(null)
export const useApp = () => useContext(Ctx)

const KEY = 'scrollbite-v3'
const INIT = { liked: {}, saved: {}, picks: {}, savedPlaces: {}, follows: {}, added: {}, comments: {}, ordered: {}, posts: [], hood: 'All', cat: 'food' }
const load = () => { try { const s = JSON.parse(localStorage.getItem(KEY)); return s ? { ...INIT, ...s, posts: (s.posts || []).map(p => ({ ...p, video: null })) } : INIT } catch { return INIT } }

export function Provider({ children }) {
  const [s, setS] = useState(load)
  const [toast, setToast] = useState(null)
  const [sheet, setSheet] = useState(null)
  const [tab, setTab] = useState('home')
  const [rest, setRest] = useState(null)
  const [swipe, setSwipe] = useState(false)
  const tref = useRef()

  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify({ ...s, posts: s.posts.map(p => ({ ...p, video: null })) })) } catch {} }, [s])

  const say = m => { setToast(m); clearTimeout(tref.current); tref.current = setTimeout(() => setToast(null), 2000) }
  const set = (k, v) => setS(o => ({ ...o, [k]: typeof v === 'function' ? v(o[k]) : v }))
  const toggle = (k, id) => set(k, o => ({ ...o, [id]: !o[id] }))
  const feedAll = [...s.posts, ...FEED]
  const feed = feedAll.filter(f => { const r = byId[f.placeId]; return r.category === s.cat && (s.hood === 'All' || r.hood === s.hood) })
  const openRestaurant = id => { setRest(id); setSwipe(false); setSheet(null) }
  const go = t => { setTab(t); setRest(null); setSwipe(false); setSheet(null) }
  const reset = () => { setS(INIT); setSheet(null); setRest(null); setSwipe(false) }

  return <Ctx.Provider value={{ s, set, toggle, say, toast, sheet, setSheet, tab, go, rest, setRest, swipe, setSwipe, feed, feedAll, openRestaurant, reset }}>{children}</Ctx.Provider>
}
