// store.jsx — app state. Three kinds: what the phone remembers (settings, the trip), what the server says (feed,
// saves, friends...) and navigation. Taps show at once and are put back with a message if the server says no.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import * as db from './db'
import * as up from './uploads'
import { PLACES, put, byKey, byDbId, keyOf, osmOf, loadOsm, areaSpot, AREAS } from './places'
import { nowPhl } from './hours'
import { locate } from './live'
import { vt, success, buzz } from './fx'
import { setSounds, tock } from './sound'
import * as router from './router'

const Ctx = createContext(null)
export const useApp = () => useContext(Ctx)
const LS = 'sb-phone-v1', TRIP_MS = 6 * 36e5
const PHONE = { area: 'Mayfair', loc: false, sound: true, fxSound: true, mode: 'near', trip: null, install: 0, opens: 0 }
function loadPhone() {
  try {
    const x = { ...PHONE, ...JSON.parse(localStorage.getItem(LS) || '{}') }
    if (!AREAS[x.area]) x.area = 'Mayfair'
    if (x.trip && !(x.trip.place && Date.now() - x.trip.at < TRIP_MS)) x.trip = null
    if (x.trip) put(x.trip.place)
    return x
  } catch { return PHONE }
}
export const useUploads = () => useSyncExternalStore(up.subscribe, up.snapshot)
const EMPTY = { me: null, feed: null, likes: {}, saves: {}, follows: [], blocks: {}, checkins: [], sends: [], people: {} }

// Looking is free. These need an account, and the sheet says which one you were about to do.
const MEMBERS = { comments: 'read and write comments', review: 'rate places', report: 'report something', feedback: 'send feedback' }

export function Provider({ children }) {
  const [phone, setPhone] = useState(loadPhone)
  const [auth, setAuth] = useState('loading') // loading | out | in
  const [uid, setUid] = useState(null)
  const [d, setD] = useState(EMPTY)
  const [load, setLoad] = useState({ state: 'idle', msg: '' }) // idle | busy | ok | error
  const [gps, setGps] = useState(null), [gpsState, setGpsState] = useState('idle') // idle | busy | ok | denied | lost | none
  const [, bump] = useState(0), touch = useCallback(() => bump(x => x + 1), []) // a place was learned
  const [now, setNow] = useState(nowPhl)
  const live = useRef({}); live.current = { d, uid, phone, gps }
  setSounds(phone.fxSound)
  useEffect(() => { try { localStorage.setItem(LS, JSON.stringify(phone)) } catch { /* full */ } }, [phone])
  useEffect(() => { const f = () => setNow(nowPhl()), i = setInterval(f, 30000); addEventListener('hashchange', f); return () => { clearInterval(i); removeEventListener('hashchange', f) } }, [])
  const setP = (k, v) => setPhone(o => ({ ...o, [k]: typeof v === 'function' ? v(o[k]) : v }))
  const patch = (k, v) => setD(o => ({ ...o, [k]: typeof v === 'function' ? v(o[k]) : v }))

  // ---- toasts + sheets
  const [toast, setToast] = useState(null), [sheet, setSheetRaw] = useState(null), tt = useRef()
  const say = (m, undo, label) => { setToast({ m, k: Date.now(), undo, label }); clearTimeout(tt.current); tt.current = setTimeout(() => setToast(null), undo ? 6000 : 2800) }
  const oops = (e, what) => say(db.why(e, what))
  const pend = useRef(null), api = useRef({}), [crave, setCrave] = useState(null), [food, setFood] = useState(null)
  // Guests: ask to join, remember what they tapped, and do it for them once they are in. true = stop here.
  const need = (why, name, ...args) => { if (live.current.uid) return false; pend.current = name ? { name, args } : null; buzz(5); setSheet({ type: 'gate', why }); return true }
  const setSheet = x => { if (x && MEMBERS[x.type] && need(MEMBERS[x.type], 'setSheet', x)) return; setSheetRaw(x); if (x) router.pushLayer(); else router.popLayer() }
  useEffect(() => router.onLayerBack(() => setSheetRaw(null)), [])

  // ---- session
  useEffect(() => {
    const { data } = db.sb.auth.onAuthStateChange((_e, s) => { const id = s?.user?.id || null; setUid(o => (o === id ? o : id)); setAuth(id ? 'in' : 'out') })
    return () => data.subscription.unsubscribe()
  }, [])

  // ---- everything the server knows for you. Run at start, on pull to refresh and when you come back to the app.
  const learnPeople = async ids => {
    const need = [...new Set(ids)].filter(i => i && !live.current.d.people[i]); if (!need.length) return
    const list = await db.getPeople(need); patch('people', o => ({ ...o, ...Object.fromEntries(list.map(p => [p.id, p])) }))
  }
  const learnPlace = async id => { if (byDbId(id)) return; const p = await db.getPlaceById(id); if (p) { put(p); touch() } }
  const loading = useRef(false)
  const refresh = async (quiet = false) => {
    const me = live.current.uid, who = me || 'guest'; if (loading.current === who) return false
    loading.current = who; if (!quiet) setLoad({ state: 'busy', msg: '' })
    try {
      if (!me) {
        const [places, feed] = await Promise.all([db.getPlaces(), db.guestFeed()]); if (live.current.uid) return false
        places.forEach(put); setD({ ...EMPTY, feed, people: Object.fromEntries(feed.map(f => [f.author.id, f.author])) }); setLoad({ state: 'ok', msg: '' }); return true
      }
      const [prof, places, feed, likes, saves, follows, blocks, checkins, sends] = await Promise.all([db.getMe(me), db.getPlaces(), db.getFeed(), db.getLikes(me), db.getSaves(me), db.getFollows(me), db.getBlocks(me), db.getCheckins(), db.getSends(me)])
      if (live.current.uid !== me) return false
      if (!prof) throw new Error('no profile')
      places.forEach(put)
      const set = (l, k) => Object.fromEntries(l.map(x => [x[k], true]))
      setD(o => ({ me: prof, feed, likes: set(likes, 'clip_id'), saves: set(saves, 'place_id'), follows, blocks: set(blocks, 'blocked'), checkins: checkins.map(c => ({ ...c, at: Date.parse(c.created_at) })), sends: sends.map(x => ({ ...x, at: Date.parse(x.created_at) })), people: { ...o.people, [prof.id]: prof, ...Object.fromEntries(feed.map(f => [f.author.id, f.author])) } }))
      setLoad({ state: 'ok', msg: '' })
      learnPeople([...follows.flatMap(f => [f.follower, f.followee]), ...sends.flatMap(s => [s.from_id, s.to_id]), ...checkins.map(c => c.user_id), ...blocks.map(b => b.blocked)]).catch(() => {})
      return true
    } catch (e) {
      if (live.current.uid !== me) return false
      setLoad({ state: live.current.d.feed ? 'ok' : 'error', msg: db.why(e, 'ScrollBite could not load.') }); if (!quiet && live.current.d.feed) oops(e, 'Could not refresh.')
      return false
    } finally { if (loading.current === who) loading.current = false }
  }
  useEffect(() => {
    if (auth === 'loading') return
    if (!uid) setD(EMPTY) // someone who just joined keeps looking at the same clips while theirs load
    refresh(); if (uid) { up.resume(uid); db.log(uid, 'open') }
  }, [uid, auth === 'loading']) // eslint-disable-line react-hooks/exhaustive-deps

  // ---- where you are. Asked only when you tap for it; after that it is refreshed quietly when you open the app.
  const findMe = async ({ fresh = false, quiet = false } = {}) => {
    if (!quiet) setGpsState('busy')
    try { const g = await locate({ fresh }); setGps({ ...g, at: Date.now() }); setGpsState('ok'); setP('loc', true); return g } catch (e) {
      if (!quiet || !live.current.gps) setGpsState(e.code); if (e.code === 'denied') setP('loc', false); if (quiet) return null; throw e
    }
  }
  const spot = useMemo(() => (gps ? { lat: gps.lat, lng: gps.lng, label: 'you', real: true } : areaSpot(phone.area)), [gps?.lat, gps?.lng, phone.area]) // eslint-disable-line react-hooks/exhaustive-deps
  const away = useRef(0)
  useEffect(() => {
    if (live.current.phone.loc) findMe({ quiet: true })
    const f = () => { if (document.hidden) { away.current = Date.now(); return } setNow(nowPhl()); if (Date.now() - away.current > 60000) { refresh(true); if (live.current.phone.loc) findMe({ quiet: true }) } }
    document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f)
  }, [uid]) // eslint-disable-line react-hooks/exhaustive-deps

  // ---- places
  // The row in `places` for this place, made the first time someone checks in, saves or posts there.
  const ensure = async place => {
    const k = byKey(place.key || keyOf(place)) || put(place); if (k.id) return k.id
    const row = await db.addPlace(live.current.uid, k); put(row); touch(); return row.id
  }
  const openKey = async key => { // a link to a place this phone has not seen yet
    if (byKey(key)) return byKey(key)
    const osm = osmOf(key), row = await (osm ? db.getPlaceByOsm(osm) : db.getPlaceById(key)); const p = row ? put(row) : osm ? await loadOsm(key) : null
    if (p) touch(); return p
  }
  useEffect(() => { up.setHooks({ ensure, done: j => { success(); say(`Your clip from ${j.place.name} is on Watch`); refresh(true) } }) }) // eslint-disable-line react-hooks/exhaustive-deps

  // ---- taps that show at once. One line per item so quick on-off-on taps reach the server in order.
  const line = useRef({})
  const inLine = (k, fn) => { const p = (line.current[k] || Promise.resolve()).then(fn, fn); line.current[k] = p.catch(() => {}); return p }
  const count = (id, n) => patch('feed', l => l && l.map(c => (c.id === id ? { ...c, likes: Math.max(0, c.likes + n) } : c)))
  const toggleLike = async c => {
    if (need('like clips', 'toggleLike', c)) return
    const on = !live.current.d.likes[c.id], show = (v, n) => { patch('likes', o => ({ ...o, [c.id]: v })); count(c.id, n) }
    if (on) { buzz(8); tock() } show(on, on ? 1 : -1)
    try { await inLine('l' + c.id, () => (on ? db.like : db.unlike)(uid, c.id)) } catch (e) { show(!on, on ? -1 : 1); oops(e, 'That like did not go through.') }
  }
  const toggleSave = async place => {
    if (need(`save ${place.name}`, 'toggleSave', place)) return
    const was = place.id && live.current.d.saves[place.id], show = (id, v) => patch('saves', o => ({ ...o, [id]: v }))
    buzz(6); if (!was) tock(); if (place.id) show(place.id, !was); else show('new:' + place.key, true)
    try {
      await inLine('s' + place.key, async () => { const id = await ensure(place); await (was ? db.unsave : db.save)(uid, id); show(id, !was) })
      say(was ? `${place.name} removed from Saved` : `${place.name} saved`)
    } catch (e) { if (place.id) show(place.id, !!was); oops(e, `Could not save ${place.name}.`) } finally { if (!place.id) show('new:' + place.key, undefined) }
  }
  const isSaved = p => !!((p.id && d.saves[p.id]) || d.saves['new:' + p.key])
  const iFollow = id => d.follows.some(f => f.follower === uid && f.followee === id), followsMe = id => d.follows.some(f => f.followee === uid && f.follower === id)
  const isFriend = id => iFollow(id) && followsMe(id)
  const toggleFollow = async p => {
    if (need(`follow ${p.name}`, 'toggleFollow', p)) return
    const on = !iFollow(p.id), row = { follower: uid, followee: p.id }, show = v => patch('follows', l => (v ? [...l, row] : l.filter(f => !(f.follower === uid && f.followee === p.id))))
    patch('people', o => ({ ...o, [p.id]: p })); buzz(6); show(on)
    try { await inLine('f' + p.id, () => (on ? db.follow : db.unfollow)(uid, p.id)); if (on && followsMe(p.id)) say(`You and ${p.name} are friends now`); refresh(true) } catch (e) { show(!on); oops(e, on ? `Could not follow ${p.name}.` : `Could not unfollow ${p.name}.`) }
  }
  const setBlock = async (p, on) => {
    if (need('block someone', 'setBlock', p, on)) return false
    try { await (on ? db.block : db.unblock)(uid, p.id); patch('blocks', o => ({ ...o, [p.id]: on })); say(on ? `${p.name} is blocked` : `${p.name} is unblocked`); refresh(true); return true } catch (e) { oops(e, `Could not ${on ? 'block' : 'unblock'} ${p.name}.`); return false }
  }
  const answer = async (s, a) => {
    const old = s.answer, show = v => patch('sends', l => l.map(x => (x.id === s.id ? { ...x, answer: v } : x))); buzz(6); show(a)
    try { await db.answer(s.id, a) } catch (e) { show(old); oops(e, 'Your answer did not go through.') }
  }
  const removeClip = async c => { try { await db.deleteClip(c); patch('feed', l => l && l.filter(x => x.id !== c.id)); say('Clip deleted'); return true } catch (e) { oops(e, 'Could not delete that clip.'); return false } }

  // ---- check-ins and the trip
  const mine = d.checkins.filter(c => c.user_id === uid)
  const visited = p => !!p?.id && mine.some(c => c.place_id === p.id), lastVisit = p => mine.find(c => c.place_id === p?.id)?.at || null
  const friendsAt = p => (p?.id ? [...new Map(d.checkins.filter(c => c.place_id === p.id && isFriend(c.user_id)).map(c => [c.user_id, c])).values()].map(c => ({ person: d.people[c.user_id], at: c.at })).filter(x => x.person) : [])
  const doCheckIn = async (place, g) => {
    const id = await ensure(place), r = await db.checkIn(id, g)
    if (r?.ok) { patch('checkins', l => [{ user_id: uid, place_id: id, at: Date.now() }, ...l]); setP('trip', null); success() }
    return r || { ok: false, reason: 'server' }
  }
  const trip = phone.trip && Date.now() - phone.trip.at < TRIP_MS ? phone.trip : null
  const startTrip = p => { if (trip?.place.key === p.key) return; setP('trip', { place: byKey(p.key) || p, at: Date.now() }); db.log(uid, 'trip_start', p.id) }
  const endTrip = () => { const old = phone.trip; setP('trip', null); say('Trip closed', () => { setP('trip', old); setToast(null) }) }
  const log = (kind, place, clip) => db.log(uid, kind, place?.id || null, clip?.id || null)

  const signOut = async () => { await db.signOut(); setUid(null); setAuth('out'); setP('trip', null); setSheetRaw(null); router.replace('/'); setRoute({ path: '/', tab: 'watch' }) }

  // ---- navigation (every route change runs a page transition, fx.js vt)
  const [route, setRoute] = useState(() => { const p = router.current(); return { path: p, tab: router.parse(p).tab || 'watch' } })
  const routeRef = useRef(route); routeRef.current = route
  const heroSrc = useRef(null)
  const apply = p => setRoute(r => { const x = router.parse(p); return { path: p, tab: x.depth === 0 ? x.tab : r.tab } })
  const pageEl = p => document.querySelector(`[data-page="${CSS.escape(p)}"]`)
  const run = (p, type, dir, commit, hero) => {
    const from = router.parse(routeRef.current.path), to = router.parse(p)
    if (!hero && type === 'pop' && from.page === 'place') { const src = heroSrc.current; if (src?.isConnected && src.dataset.heroSrc === from.key) hero = { name: 'hero', from: document.querySelector(`[data-hero="${from.key}"]`), to: src } }
    const leaving = (type === 'pop' && from.depth >= to.depth) || (type === 'replace' && from.depth > 0) ? pageEl(routeRef.current.path) : null
    if (document.activeElement?.blur) document.activeElement.blur() // the keyboard goes away with the page
    vt(() => { commit(); apply(p); setSheetRaw(null) }, { type, dir, hero, leaving })
  }
  useEffect(() => router.listen((p, type, dir) => run(p, type, dir, () => {})), []) // eslint-disable-line react-hooks/exhaustive-deps
  const go = t => {
    const cur = routeRef.current, p = router.tabPath(t)
    if (cur.path === p) { setSheet(null); dispatchEvent(new CustomEvent('sb:top', { detail: t })); return } // the tab you are on: back to the top
    if (router.parse(cur.path).depth > 0) { run(p, 'pop', 0, () => router.replace(p)); return }
    const dir = Math.sign(router.TABS.indexOf(t) - router.TABS.indexOf(cur.tab))
    if (t === 'watch' && router.previous() === '/' && router.back('tab', dir)) return
    run(p, 'tab', dir, () => (cur.path === '/' ? router.push(p) : router.replace(p)))
  }
  const nav = (p, { replace = false } = {}) => { if (p.startsWith('/u/') && need('see people and follow them', 'nav', p)) return; if (routeRef.current.path === p) { setSheetRaw(null); return } run(p, replace ? 'replace' : 'push', 0, () => (replace ? router.replace(p) : router.push(p))) }
  const openPlace = (place, from = null) => {
    const p = `/place/${place.key}`; if (routeRef.current.path === p) { setSheet(null); return }
    if (from) { from.dataset.heroSrc = place.key; heroSrc.current = from }
    run(p, 'push', 0, () => router.push(p), from ? { name: 'hero', from, to: () => document.querySelector(`[data-hero="${place.key}"]`) } : null)
  }
  const back = () => { if (router.back('pop')) return; const parent = router.tabPath(routeRef.current.tab); run(parent, 'pop', 0, () => router.replace(parent)) }

  // Just joined or signed in: leave the form, then finish what the tap was about.
  const was = useRef(null)
  useEffect(() => { if (uid && was.current === '') { const x = router.parse(routeRef.current.path); if (x.page === 'join' || x.page === 'signin') back() } was.current = uid || (auth === 'out' ? '' : was.current) }, [uid, auth]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!uid || load.state !== 'ok' || !d.me || !pend.current) return undefined; const { name, args } = pend.current; pend.current = null; const t = setTimeout(() => api.current[name]?.(...args), 450); return () => clearTimeout(t) }, [uid, load.state, !!d.me]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setP('opens', n => n + 1) }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const value = {
    need, crave, setCrave, food, setFood, guest: auth === 'out',
    ...d, uid, auth, load, refresh, phone, setP, now, spot, gps, gpsState, findMe, places: PLACES, touch, ensure, openKey, learnPeople, learnPlace,
    say, oops, toast, setToast, sheet, setSheet, toggleLike, toggleSave, isSaved, iFollow, followsMe, isFriend, toggleFollow, setBlock, answer, removeClip, patch,
    mine, visited, lastVisit, friendsAt, doCheckIn, trip, startTrip, endTrip, log, signOut,
    route: { ...router.parse(route.path), path: route.path, tab: route.tab }, tab: route.tab, go, nav, back, openPlace,
  }
  api.current = value
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
