// store.jsx — app state. Three kinds: what the phone remembers (settings, the trip), what the server says (feed,
// saves, friends...) and navigation. The labelled demo (demo.js) is a fourth, kept apart: feed, follows, sends, checkins and mine
// are always real only, and a tap on something demo is answered here before anything asks for an account or the server. Taps show at once and are put back with a message if the server says no.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import * as db from './db'
import * as up from './uploads'
import * as demo from './demo'
import { useSellerWatch } from './sellers'
import { PLACES, placesStamp, put, byKey, byDbId, keyOf, osmOf, loadOsm, startSpot, AREAS, REACH, metersTo, awayText, placeAt, forgetAreas } from './places'
import { nowPhl } from './hours'
import { realNear, coverUrl } from './feed'
import { clearDraft } from './invite'
import { locate, follow } from './live'
import * as visits from './db/visits'
import { phaseOf, sane, fromRow, atPlace, sureAt } from './trip'
import { skipVT, vt, success, buzz } from './fx'
import * as saves0 from './db/guest'
import { countIt, hushCounts } from './db/truth'
import { isTester } from './try/mark'
import { flags as askFlags, flagsNow, resetting } from './db/flags'
import * as router from './router'
import { outside } from './inapp'

const Ctx = createContext(null)
export const useApp = () => useContext(Ctx)
/** What is inside keeps the state it last showed while `on` is false: hidden tabs do no work. One extra render when it goes off, so clips pause. */
export function Still({ on, children }) { const v = useContext(Ctx), kept = useRef(v), was = useRef(on); if (on || was.current) kept.current = v; useEffect(() => { was.current = on }); return <Ctx.Provider value={kept.current}>{children}</Ctx.Provider> }
// Which food is on Watch now. Kept outside the app state: it changes with every swipe, and only the shell wants to know (the colour, the Pick button).
let seen = null; const seers = new Set()
export const setSeen = id => { if (id === seen) return; seen = id; seers.forEach(f => f()) }
export const useSeen = () => useSyncExternalStore(f => { seers.add(f); return () => seers.delete(f) }, () => seen)
const LS = 'sb-phone-v1'
const PHONE = { front: 'old', // the first page (try/Front.jsx): 'new' = this phone never had the app, 'seen' = they chose. Phones that had it before are not asked
  area: 'Mayfair', loc: false, locAsked: false, you: null, posted: 0, mode: 'near', trip: null, install: 0, opens: 0,
  autoHere: null, // check me in when I open the app there: null = never asked, false = no, 'trip' = the place I am heading to, 'any' = every place I am surely in
  tripEnd: null, // an answer about a trip the server has not heard yet: { id, went }
  stay: {}, // the last visits, by place: { at, first, auto, dish, fh: answered "first time here?", asked: we asked for stars }
  localFirst: false, // big chains after the others. Off: every place is treated the same
  clipSound: false, // you turned the sound of clips on, last time
  swiped: false, duelled: false, filmed: false, doors: {} } // swiped once, saw the first this or that, saw real clips here, places you live next to (hereNow)
function loadPhone() {
  try {
    const kept = localStorage.getItem(LS), x = { ...PHONE, ...JSON.parse(kept || '{"front":"new"}') }
    if (!AREAS[x.area]) x.area = 'Mayfair'
    x.trip = sane(x.trip); if (!x.stay || typeof x.stay !== 'object') x.stay = {}
    if (x.trip) put(x.trip.place)
    return x
  } catch { return PHONE }
}
export const useUploads = () => useSyncExternalStore(up.subscribe, up.snapshot)
const { isDemo } = demo, NONE = []
const EMPTY = { ratings: {}, me: null, feed: null, likes: {}, saves: {}, follows: [], blocks: {}, checkins: [], sends: [], people: {} }

// What a check-in says while it runs and when it stops. key = the place it is about.
const IDLE = { key: null, state: 'idle', text: '', sub: '', meters: 0 }
const WAITS = { working: ['', ''], slow: ['Checking you are here', ''], slower: ['Slow signal. Keep this open.', ''] }
const waitSay = s => ({ state: s, text: WAITS[s][0], sub: WAITS[s][1] })
function checkSay(state, place, meters, code) {
  const [text, sub] = {
    far: [`You are about ${awayText(meters)} away.`, 'Check in when you are at the door.'], inaccurate: ['Your phone is not sure where you are.', 'Step near a window or outside and try again.'],
    nolocation: code === 'denied' ? ['Location is off.', 'Checking in needs it, only for this moment.'] : code === 'none' ? ['This browser does not share a location.', 'Open ScrollBite in Safari or Chrome.'] : ['Your phone could not find where you are.', 'Step near a window or outside and try again.'],
    notout: [`${place.name} is not out right now.`, 'You can check in while they are.'],
    today: [`You already checked in at ${place.name} today.`, ''], signin: ['You are signed out.', 'Sign in and try once more.'], offline: ['No connection.', 'Nothing was saved. Try again when you have signal.'], limit: ['That is 25 places in one day.', 'Tomorrow you can check in again.'], error: ['The check-in did not go through.', 'Nothing was saved. Try again.'], done: ['You\u2019re checked in', ''],
  }[state]; return { key: place.key, state, text, sub, meters: Math.round(meters || 0), code: code || null }
}
/** The You tab with the newest thing in it: 'saved' | 'been' | 'clips', or null when there is nothing at all. */
export const newestTab = ({ saved = 0, been = 0, clips = 0, anySaved = false }) => { const l = [['clips', clips], ['been', been], ['saved', saved || (anySaved ? 1 : 0)]].filter(x => x[1]).sort((a, b) => b[1] - a[1]); return l[0]?.[0] || null }

// Looking is free. These need an account, and the sheet says which one you were about to do.
const MEMBERS = { comments: 'read and write comments', review: 'rate places', report: 'report something', feedback: 'send feedback' }

export function Provider({ children }) {
  const [phone, setPhone] = useState(loadPhone)
  const [auth, setAuth] = useState('loading') // loading | out | in
  const [uid, setUid] = useState(null), [mail, setMail] = useState(''), tester = !!uid && isTester(mail) // only testing ("Try it")
  const [d, setD] = useState(EMPTY)
  const [load, setLoad] = useState({ state: 'idle', msg: '' }) // idle | busy | ok | error
  const [gps, setGps] = useState(null), [gpsState, setGpsState] = useState('idle') // idle | busy | ok | denied | lost | none
  const [, bump] = useState(0), touch = useCallback(() => bump(x => x + 1), []) // a place was learned
  const [now, setNow] = useState(nowPhl)
  const live = useRef({}); live.current = { d, uid, phone, gps }
  useEffect(() => { try { localStorage.setItem(LS, JSON.stringify(phone)) } catch { /* full */ } }, [phone])
  useEffect(() => { const f = () => setNow(nowPhl()), i = setInterval(f, 30000); addEventListener('hashchange', f); return () => { clearInterval(i); removeEventListener('hashchange', f) } }, [])
  const setP = (k, v) => setPhone(o => ({ ...o, [k]: typeof v === 'function' ? v(o[k]) : v }))
  const patch = (k, v) => setD(o => ({ ...o, [k]: typeof v === 'function' ? v(o[k]) : v }))

  // ---- toasts + sheets
  const [toast, setToast] = useState(null), [sheet, setSheetRaw] = useState(null), tt = useRef(), sheetNow = useRef(null); sheetNow.current = sheet
  const demoState = demo.useDemo(), [opened, setOpened] = useState(Date.now) // when this visit to the app began: started, or came back after half an hour
  const say = (m, undo, label) => { setToast({ m, k: Date.now(), undo, label }); clearTimeout(tt.current); tt.current = setTimeout(() => setToast(null), undo ? 6000 : 2000) }
  const oops = (e, what) => say(db.why(e, what))
  const pend = useRef(null), api = useRef({}), [crave, setCrave] = useState(null)
  // Guests: ask to join, remember what they tapped, and do it for them once they are in. true = stop here.
  const need = (why, name, ...args) => { if (live.current.uid) return false; pend.current = name ? { name, args } : null; buzz(5); setSheet({ type: 'gate', why }); return true }
  const demoSheet = x => isDemo(x.clip) || isDemo(x.place)
  const letGo = () => { if (sheetNow.current?.type === 'gate' && !db.keptUser()) pend.current = null } // "Keep looking": the tap that waited is forgotten. After "Try it" the login is already kept on the phone, so the tap still goes on by itself. On the way to Join or Sign in it is kept (nav)
  const setSheet = x => { if (!x) letGo(); if (x && MEMBERS[x.type] && !demoSheet(x) && need(MEMBERS[x.type], 'setSheet', x)) return; setSheetRaw(x); if (x) router.pushLayer(); else router.popLayer() }
  useEffect(() => router.onLayerBack(() => { letGo(); setSheetRaw(null) }), [])

  // ---- session
  useEffect(() => {
    const enter = u => { const id = u?.id || null; setMail(u?.email || ''); hushCounts(isTester(u?.email)); setUid(o => (o === id ? o : id)); setAuth(id ? 'in' : 'out') }
    // Without signal auth-js needs up to 30 seconds to say that it could not renew the login. The login is still kept on the phone, so you are in.
    const t = setTimeout(() => { const u = db.keptUser(); if (u) enter(u) }, 2500)
    const { data } = db.sb.auth.onAuthStateChange((e, s) => {
      clearTimeout(t); enter(s?.user || (e === 'SIGNED_OUT' ? null : db.keptUser()))
      if (e === 'TOKEN_REFRESHED' || e === 'SIGNED_IN') setTimeout(() => { if (api.current.load?.state === 'error') api.current.refresh(true) }, 0) // the line is back
    })
    return () => { clearTimeout(t); data.subscription.unsubscribe() }
  }, [])

  // ---- everything the server knows for you. Run at start, on pull to refresh and when you come back to the app.
  const learnPeople = async ids => {
    const need = [...new Set(ids)].filter(i => i && !live.current.d.people[i]); if (!need.length) return
    const list = await db.getPeople(need); patch('people', o => ({ ...o, ...Object.fromEntries(list.map(p => [p.id, p])) }))
  }
  const learnPlace = async id => { if (byDbId(id) || isDemo(id)) return; const p = await db.getPlaceById(id); if (p) { put(p); touch() } }
  const loading = useRef(false), [flags, setFlags] = useState(flagsNow), posting = flags.posting !== false || !!d.me?.is_admin
  useSellerWatch(flags, touch)
  const paused = () => { if (posting) return false; say('Posting is paused right now. Looking around works.'); return true }
  const onlyPlan = !uid && !d.feed && router.parse(router.current()).page === 't'
  const placesAt = useRef(0), places_ = async quiet => { if (quiet && Date.now() - placesAt.current < 36e5) return []; const l = await db.getPlaces(); placesAt.current = Date.now(); return l }
  // Likes, saves, friends, blocks, check-ins and ratings you tapped while an answer was on its way: that answer is older than the tap. n goes up when one starts and when it ends.
  const taps = useRef({ n: 0, open: 0 }), goneClips = useRef(new Set()), once = useRef(false), tapped = async p => { const c = taps.current; c.n++; c.open++; try { return await p } finally { c.n++; c.open-- } }
  const refresh = async (quiet = false, extra = false) => {
    const me = live.current.uid, who = me || 'guest'; if (loading.current === who) { once.current = true; return false }
    const n0 = taps.current.n, newer = () => taps.current.n !== n0 || taps.current.open > 0; let late = false
    loading.current = who; once.current = false; if (!quiet) setLoad({ state: 'busy', msg: '' }); askFlags().then(setFlags)
    try {
      if (!me) {
        const [places, feed, on] = await Promise.all([places_(quiet), db.guestFeed(), db.demoOn()]); if (live.current.uid) return false
        if (on !== null) demo.setOn(on)
        places.forEach(put); if (!places.length && feed.some(f => !byDbId(f.place_id))) (await db.getPlaces()).forEach(put); setD({ ...EMPTY, feed, people: Object.fromEntries(feed.map(f => [f.author.id, f.author])) }); setLoad({ state: 'ok', msg: '' }); return true
      }
      const [prof, places, feed_, likes, saves, follows, blocks, checkins, sends, on, rated] = await Promise.all([db.getMe(me), places_(quiet), db.getFeed(), db.getLikes(me), db.getSaves(me), db.getFollows(me), db.getBlocks(me), db.getCheckins(), db.getSends(me), db.demoOn(), db.getMyReviews(me).catch(() => null)])
      if (live.current.uid !== me) return false
      if (!prof) throw new Error('no profile')
      const feed = feed_.filter(c => !goneClips.current.has(c.id)) // you deleted it while this answer was on its way
      places.forEach(put); if (!places.length && feed.some(f => !byDbId(f.place_id))) (await db.getPlaces()).forEach(put); if (on !== null) demo.setOn(on)
      const set = (l, k) => Object.fromEntries(l.map(x => [x[k], true]))
      // A friend answered while you were away: the same small message the demo gives.
      const old = live.current.d, was = old.me?.id === me ? new Map(old.sends.map(s => [s.id, s.answer])) : new Map(), got = sends.find(s => s.from_id === me && s.answer && was.has(s.id) && !was.get(s.id)), friend = got && old.people[got.to_id]
      if (friend) say(`${friend.name}: ${got.answer}`, () => go('friends'), 'See')
      late = newer()
      setD(o => { const mine_ = late && o.me?.id === me, hearts = mine_ && new Map((o.feed || []).map(c => [c.id, c.likes])); return ({ ratings: mine_ ? o.ratings : rated ? Object.fromEntries(rated.map(r => [r.place_id, { stars: r.stars, body: r.body || '' }])) : o.me?.id === me ? o.ratings : {}, me: prof, feed: mine_ ? feed.map(c => (hearts.has(c.id) ? { ...c, likes: hearts.get(c.id) } : c)) : feed, likes: mine_ ? o.likes : set(likes, 'clip_id'), saves: mine_ ? o.saves : set(saves, 'place_id'), follows: mine_ ? o.follows : follows, blocks: mine_ ? o.blocks : set(blocks, 'blocked'), checkins: mine_ ? o.checkins : checkins.map(c => ({ ...c, at: Date.parse(c.created_at) })), sends: sends.map(x => ({ ...x, at: Date.parse(x.created_at) })), people: { ...o.people, [prof.id]: prof, ...Object.fromEntries(feed.map(f => [f.author.id, f.author])) } }) })
      setLoad({ state: 'ok', msg: '' }); syncTrip(me)
      learnPeople([...follows.flatMap(f => [f.follower, f.followee]), ...sends.flatMap(s => [s.from_id, s.to_id]), ...checkins.map(c => c.user_id), ...blocks.map(b => b.blocked)]).catch(() => {})
      return true
    } catch (e) {
      if (live.current.uid !== me) return false
      setLoad({ state: live.current.d.feed ? 'ok' : 'error', msg: db.why(e, 'ScrollBite could not load.') }); if (!quiet && live.current.d.feed) oops(e, 'Could not refresh.')
      return false
    } finally { if (loading.current === who) { loading.current = false; const more = once.current || late; once.current = false; if (more && !extra) api.current.refresh(true, true) } } // one more time at most
  }
  useEffect(() => {
    if (auth === 'loading') return
    if (onlyPlan) { askFlags().then(setFlags); return }
    if (!uid) setD(EMPTY) // someone who just joined keeps looking at the same clips while theirs load
    // Another account than last time (a session can end by itself, without Sign out): the last person's trip, and their yes to checking in by itself, are not this one's.
    if (uid) setPhone(o => (o.who === uid ? o : o.who ? { ...o, who: uid, trip: null, tripEnd: null, table: null, stay: {}, you: null, autoHere: null, doors: {} } : { ...o, who: uid }))
    demo.setAccount(uid) // a guest's practice moves along when they join
    refresh(); if (uid) { up.resume(uid); db.log(uid, 'open') }
  }, [uid, auth === 'loading', onlyPlan]) // eslint-disable-line react-hooks/exhaustive-deps

  // ---- where you are. Asked only when you tap for it; after that it is refreshed quietly when you open the app.
  const asked = useRef(0) // a slow quiet refresh must not put an older position back over one you just asked for
  const findMe = async ({ fresh = false, quiet = false } = {}) => {
    const n = quiet ? asked.current : ++asked.current
    if (!quiet) setGpsState('busy')
    if (!quiet) setP('locAsked', true)
    try { const g = { ...await locate({ fresh }), at: Date.now() }; if (quiet && n !== asked.current) return g; setGps(g); setGpsState('ok'); setP('loc', true); return g } catch (e) {
      if (!quiet || !live.current.gps) setGpsState(e.code); if (e.code === 'denied') setP('loc', false); if (quiet) return null; throw e
    }
  }
  const spot = useMemo(() => startSpot(gps, phone.area), [gps?.lat, gps?.lng, gps?.accuracy > 1000, phone.area]) // eslint-disable-line react-hooks/exhaustive-deps
  // Location is asked in one place, once: while canAskLoc is true. After that only a tap that needs it asks.
  const canAskLoc = !gps && !phone.loc && !phone.locAsked, skipLoc = () => setP('locAsked', true)
  const away = useRef(0)
  useEffect(() => {
    if (live.current.phone.loc) findMe({ quiet: true, fresh: !!live.current.phone.trip })
    const f = () => { if (document.hidden) { away.current = Date.now(); return } setNow(nowPhl()); const gone = Date.now() - away.current; if (gone > 30 * 6e4) setOpened(Date.now()); if (gone > 3e5) refresh(true); if (live.current.phone.loc && (gone > 60000 || live.current.phone.trip)) findMe({ quiet: true, fresh: !!live.current.phone.trip }) }
    document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f)
  }, [uid]) // eslint-disable-line react-hooks/exhaustive-deps

  // ---- places
  // The row in `places` for this place, made the first time someone checks in, saves or posts there.
  const ensure = async place => {
    if (isDemo(place)) throw new Error('demo stays on this phone')
    const k = byKey(place.key || keyOf(place)) || put(place); if (k.id) return k.id
    const row = await db.addPlace(live.current.uid, k); put(row); touch(); return row.id
  }
  const openKey = async key => { // a link to a place this phone has not seen yet
    if (byKey(key) || isDemo(key)) return byKey(key)
    if (!osmOf(key) && !/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(key)) return null // not a key of ours: there is nothing to try again
    const osm = osmOf(key), row = await (osm ? db.getPlaceByOsm(osm) : db.getPlaceById(key)); const p = row ? put(row) : osm ? await loadOsm(key) : null
    if (row && osm && !p.hours) loadOsm(key).then(x => x && touch(), () => {}) // our own table has no hours: ask the map, without waiting
    if (p) touch(); return p
  }
  useEffect(() => { up.setHooks({ ensure, done: j => { success(); setPhone(o => ({ ...o, posted: o.posted + 1, filmed: true })); setTimeout(() => say(`Your ${j.kind === 'image' ? 'photo' : 'clip'} from ${j.place.name} is on Watch`), document.querySelector('[data-testid=sent]') ? 2300 : 0); refresh(true) } }) }) // eslint-disable-line react-hooks/exhaustive-deps

  // ---- taps that show at once. One line per item so quick on-off-on taps reach the server in order.
  const line = useRef({})
  const inLine = (k, fn) => { const p = (line.current[k] || Promise.resolve()).then(fn, fn); line.current[k] = p.catch(() => {}); return p }
  const count = (id, n) => patch('feed', l => l && l.map(c => (c.id === id ? { ...c, likes: Math.max(0, c.likes + n) } : c)))
  // Something demo: done on the phone, at once. Nothing to ask for and nothing to put back.
  const local = async (fn, what) => { try { await fn(); return true } catch { say(what || 'That did not work. Try again.'); return false } }
  const toggleLike = async c => {
    if (isDemo(c)) { const on = !demo.snapshot().likes[c.id]; buzz(on ? 8 : 5); await local(() => (on ? demo.like : demo.unlike)(uid, c.id)); return }
    if (need('like clips', 'toggleLike', c)) return
    const on = !live.current.d.likes[c.id], show = (v, n) => { patch('likes', o => ({ ...o, [c.id]: v })); count(c.id, n) }
    if (on) buzz(8); show(on, on ? 1 : -1)
    try { await tapped(inLine('l' + c.id, () => (on ? db.like : db.unlike)(uid, c.id))) } catch (e) { show(!on, on ? -1 : 1); oops(e, 'That like did not go through.') }
  }
  const toggleSave = async place => {
    if (isDemo(place)) { const on = !demo.snapshot().saves[place.id]; buzz(6); if (await local(() => (on ? demo.save : demo.unsave)(uid, place.id))) say(on ? `${place.name} saved` : `${place.name} removed from Saved`); return }
    if (!live.current.uid) { // no account: it stays on this phone, and moves along when they join
      const on = saves0.toggleGuestSave(place); if (on === null) { need(`save ${place.name}`, 'toggleSave', place); return }
      buzz(6); touch(); say(on ? `${place.name} saved on this phone` : `${place.name} removed from Saved`); return
    }
    const cur = live.current.d.saves, id0 = place.id, was = !!((id0 && cur[id0]) || cur['new:' + place.key]), show = (id, v) => patch('saves', o => ({ ...o, [id]: v }))
    buzz(6); show(id0 || 'new:' + place.key, !was)
    try {
      await tapped(inLine('s' + place.key, async () => { const id = await ensure(place); await (was ? db.unsave : db.save)(uid, id); show(id, !was) })); if (!was) setP('you', { saved: Date.now() })
      say(was ? `${place.name} removed from Saved` : `${place.name} saved`)
    } catch (e) { if (id0) show(id0, was); oops(e, `Could not save ${place.name}.`) } finally { if (!id0) show('new:' + place.key, undefined) }
  }
  const isSaved = p => (uid || isDemo(p) ? !!((p.id && saves[p.id]) || d.saves['new:' + p.key]) : saves0.guestSaved(p))
  const iFollow = id => isDemo(id) ? demoState.iFollow(id) : d.follows.some(f => f.follower === uid && f.followee === id), followsMe = id => isDemo(id) ? demoState.followsMe(id) : d.follows.some(f => f.followee === uid && f.follower === id)
  const isFriend = id => iFollow(id) && followsMe(id)
  const toggleFollow = async p => {
    if (isDemo(p)) { const on = !demo.snapshot().iFollow(p.id); buzz(6); if (await local(() => (on ? demo.follow : demo.unfollow)(uid, p.id)) && on && demo.snapshot().isFriend(p.id)) say(`You and ${p.name} (demo) are friends now`); return }
    if (need(`add ${p.name}`, 'toggleFollow', p)) return
    const on = !iFollow(p.id), row = { follower: uid, followee: p.id }, show = v => patch('follows', l => (v ? [...l, row] : l.filter(f => !(f.follower === uid && f.followee === p.id))))
    patch('people', o => ({ ...o, [p.id]: p })); buzz(6); show(on)
    try { await tapped(inLine('f' + p.id, () => (on ? db.follow : db.unfollow)(uid, p.id))); if (on && followsMe(p.id)) say(`You and ${p.name} are friends now`); refresh(true) } catch (e) { show(!on); oops(e, on ? `Could not add ${p.name}.` : `Could not remove ${p.name}.`) }
  }
  const setBlock = async (p, on) => {
    if (isDemo(p)) return false
    if (need('block someone', 'setBlock', p, on)) return false
    try { await tapped((on ? db.block : db.unblock)(uid, p.id)); patch('blocks', o => ({ ...o, [p.id]: on })); say(on ? `${p.name} is blocked` : `${p.name} is unblocked`); refresh(true); return true } catch (e) { oops(e, `Could not ${on ? 'block' : 'unblock'} ${p.name}.`); return false }
  }
  const answer = async (s, a) => {
    if (isDemo(s)) { buzz(6); await local(() => demo.answer(s.id, a)); return }
    const old = s.answer, show = v => patch('sends', l => l.map(x => (x.id === s.id ? { ...x, answer: v } : x))); buzz(6); show(a)
    try { await db.answer(s.id, a) } catch (e) { show(old); oops(e, 'Your answer did not go through.') }
  }
  const removeClip = async c => { if (isDemo(c)) { const ok = await local(() => demo.deleteClip(c)); if (ok) say('Clip deleted'); return ok } try { await tapped(db.deleteClip(c)); goneClips.current.add(c.id); patch('feed', l => l && l.filter(x => x.id !== c.id)); say('Clip deleted'); return true } catch (e) { oops(e, 'Could not delete that clip.'); return false } }

  // ---- check-ins and the trip
  const mine = d.checkins.filter(c => c.user_id === uid)
  const visitsOf = p => (!p?.id ? [] : (isDemo(p) ? demoState.checkins : mine).filter(c => c.place_id === p.id)) // newest first
  const visited = p => visitsOf(p).length > 0, lastVisit = p => visitsOf(p)[0]?.at || null
  const friendsAt = p => isDemo(p) ? (demoOn ? demoState.visits.filter(c => c.place_id === p.id && demoState.isFriend(c.user_id)).map(c => ({ person: demoState.people[c.user_id], at: 0, demo: true })) : []) : (p?.id ? [...new Map(d.checkins.filter(c => c.place_id === p.id && isFriend(c.user_id)).sort((a, b) => a.at - b.at).map(c => [c.user_id, c])).values()].map(c => ({ person: d.people[c.user_id], at: c.at, day: c.day || null })).filter(x => x.person) : [])
  const [check, setCheck] = useState(IDLE), checkRun = useRef(0), clearCheck = () => { checkRun.current++; setCheck(IDLE) }
  // Check in at this place, from any screen. Progress and the reason it stopped are in `check`; when it worked the Checked in page opens.
  // -> { ok, state, meters }. opts.open = false: stay on this screen. (An older screen passes its own position as the second argument.)
  // opts.auto + opts.gps: nobody tapped, the phone is there. Then it never complains, and it never pulls anybody out of what they are doing.
  const doCheckIn = async (place, opts = {}) => {
    const given = typeof opts?.lat === 'number' ? opts : null, auto = !!opts.auto, open = !given && opts.open !== false
    const show = () => {
      if (!open) return; const x = router.parse(routeRef.current.path), done = `/checkin/done/${place.key}`
      if (auto && (sheetNow.current || (x.depth > 0 && !['go', 'at', 'checkin'].includes(x.page) && !(x.page === 'place' && x.key === place.key)))) { say(`You\u2019re checked in at ${place.name}`, () => { setToast(null); nav(done) }, 'Open'); return }
      nav(done, { replace: ['checkin', 'go', 'at'].includes(x.page) })
    }
    if (isDemo(place)) { const ok = await local(() => demo.checkIn(place.id)); if (ok) { success(); setCheck(checkSay('done', place)); show() } return { ok, state: ok ? 'done' : 'error', demo: true } }
    if ((byKey(place.key) || place).away) { if (!auto) setCheck(checkSay('notout', place)); return { ok: false, state: 'notout', reason: 'notout' } } // a seller without a live spot
    if (!auto && outside(setSheet, 'check in', `/place/${place.key}`)) return { ok: false, state: 'busy' }
    if (need(`check in at ${place.name}`, 'doCheckIn', place)) return { ok: false, state: 'guest', reason: 'signin' }
    if (check.key && WAITS[check.state] && !given) return { ok: false, state: 'busy' }
    const run = ++checkRun.current, mineStill = () => run === checkRun.current, last = lastVisit(place)
    const stop = (state, r = {}) => { if (mineStill()) setCheck(auto ? IDLE : checkSay(state, place, r.meters, r.code)); return { ...r, ok: false, state, reason: r.reason || state } }
    if (!given && last && new Date(last).toDateString() === new Date().toDateString()) { if (live.current.phone.trip?.place.key === place.key) closeTrip(true); setCheck(checkSay('done', place)); show(); return { ok: true, state: 'done', again: true } }
    setCheck({ ...IDLE, key: place.key, ...waitSay('working') }); if (!auto) buzz(6)
    const waits = [['slow', 2000], ['slower', 8000]].map(([s, ms]) => setTimeout(() => mineStill() && setCheck(o => ({ ...o, ...waitSay(s) })), ms))
    try {
      let g = given || opts.gps; if (!g) try { g = await findMe({ fresh: true }) } catch (e) { return stop('nolocation', { code: e.code }) }
      const m = metersTo(g, place); if (!given && m > REACH + g.accuracy && !live.current.d.me?.is_admin) return stop('far', { meters: m })
      const id = await ensure(place), r = (await tapped(db.checkIn(id, g))) || { ok: false, reason: 'server' }
      if (r.ok || r.reason === 'today') {
        if (r.ok) { const t = Date.now(), s = live.current.phone.stay[place.key], ok = s?.dish && t - (s.dishAt || 0) < 6 * 36e5; patch('checkins', l => [{ user_id: live.current.uid, place_id: id, at: t }, ...l]); setStay(place, { at: t, first: r.first === true, auto, fh: false, asked: false, dish: ok ? s.dish : null, dishAt: ok ? s.dishAt : null }); countIt('went'); success(); demo.finish() }
        setP('trip', o => (o && o.place.key !== place.key && !(r.ok && phaseOf(o) !== 'later') ? o : null)); if (mineStill()) { setCheck(checkSay(r.ok ? 'done' : 'today', place)); if (r.ok || visited(place)) show() }
        return { ...r, state: r.ok ? 'done' : 'today' }
      }
      return stop({ far: 'far', inaccurate: 'inaccurate', nolocation: 'nolocation', signin: 'signin' }[r.reason] || 'error', { ...r, meters: r.meters ?? m })
    } catch (e) { if (given) throw e; return stop(db.why(e, '') ? 'offline' : e.code === 'P0001' ? 'limit' : 'error', { error: e }) } finally { waits.forEach(clearTimeout) }
  }

  // ---- ratings and posting: one call for real and demo places
  const myRating = p => (!p?.id ? null : isDemo(p) ? demoState.ratings[p.id] || null : d.ratings[p.id] || null)
  /** Save stars (and words). Without words the ones you wrote before stay. -> { stars, body } as saved, or null (a message was shown). */
  const rate = async (place, stars, body) => {
    const words = (body ?? myRating(place)?.body ?? '').trim(), told = () => dispatchEvent(new CustomEvent('sb:reviews', { detail: place.key }))
    if (isDemo(place)) { if (!await local(() => demo.addReview(uid, place.id, stars, words))) return null; told(); return { stars, body: words } }
    if (paused() || need(`rate ${place.name}`, 'setSheet', { type: 'review', place })) return null
    try { const id = await ensure(place); await tapped(inLine('r' + id, () => db.addReview(uid, id, stars, words))); patch('ratings', o => ({ ...o, [id]: { stars, body: words } })); told(); return { stars, body: words } } catch (e) { oops(e, 'Your rating did not go through.'); return null }
  }
  const removeRating = async place => {
    if (isDemo(place)) { const ok = await local(() => demo.deleteReview(uid, place.id)); dispatchEvent(new CustomEvent('sb:reviews', { detail: place.key })); return ok }
    try { await tapped(db.deleteReview(uid, place.id)); patch('ratings', o => ({ ...o, [place.id]: undefined })); dispatchEvent(new CustomEvent('sb:reviews', { detail: place.key })); return true } catch (e) { oops(e, 'Could not delete your rating.'); return false }
  }
  /** Post m (from media.js prepare, or { raw, work, kind } while the phone is still making it small) from a place, or { sample: demo clip id } at a demo place. true = on its way (real) or kept (demo). */
  const postClip = async (place, m, { dish = '', caption = '' } = {}) => {
    if (isDemo(place)) return local(async () => { await demo.addClip({ place_id: place.id, kind: m.kind, blob: m.blob, poster: m.poster, sample: m.sample, dish: dish.trim(), caption: caption.trim() }); demo.finish(); success() }, 'That could not be kept on this phone.')
    if (paused() || need('post', null)) return false
    up.enqueue({ id: crypto.randomUUID(), me: uid, key: place.key, place: { ...place }, kind: m.kind, blob: m.blob || null, raw: m.blob ? null : m.raw, type: m.type, ext: m.ext, poster: m.poster, dish: dish.trim(), caption: caption.trim() }, m.blob ? null : m.work).catch(() => {}); return true
  }
  // ---- the trip (trip.js). It lives on the phone at once and on the server a moment later, so it survives a closed app, a cleared Safari and a new phone.
  const phase = phaseOf(phone.trip, Date.now(), opened), trip = useMemo(() => (phase === 'over' ? null : { ...phone.trip, phase }), [phone.trip, phase])
  const newest = s => Math.max(s.at || 0, s.t || 0) // t = last touched
  const setStay = (p, x) => setP('stay', o => { const l = Object.entries({ ...o, [p.key]: { ...o[p.key], ...(x.dish && { dishAt: Date.now() }), ...x, t: Date.now() } }).sort((a, b) => newest(b[1]) - newest(a[1])); return Object.fromEntries(l.slice(0, 12)) }) // an entry without `at` is a dish picked before the check-in
  const seenClip = useRef({}) // the clip of each place you really looked at last: what made you go
  /** One answer to the server, now or the next time there is a connection. went = true | false | null (just closed). */
  const tellTrip = async (id, went) => { if (!id) return; setP('tripEnd', { id, went }); if (live.current.uid && await visits.tripAnswer(id, went)) setP('tripEnd', o => (o?.id === id ? null : o)) }
  const sendTrip = async t => {
    if (!live.current.uid) { visits.guestGo(t.place.id); return }
    try {
      const placeId = await ensure(t.place), id = await visits.tripStart(placeId, { clip: t.clip?.seen ? t.clip.id : null, plan: t.plan || null, mode: t.mode, mins: t.when ? (t.when - Date.now()) / 6e4 : t.mins }); if (id === undefined) return // no connection: refresh() tries again
      const now_ = live.current.phone.trip; if (now_?.at === t.at) setP('trip', o => (o?.at === t.at ? { ...o, id: id || 'no' } : o)); else if (id && !now_) tellTrip(id, null) // closed again before the server had answered
      if (!t.id) db.log(live.current.uid, 'trip_start', placeId)
    } catch { /* it stays on the phone and goes up with the next refresh */ }
  }
  const syncTrip = async me => {
    const end = live.current.phone.tripEnd; if (end) { if (!await visits.tripAnswer(end.id, end.went)) return; setP('tripEnd', null) }
    const was = live.current.phone.trip, row = await visits.myTrip(), t = live.current.phone.trip; if (row === undefined || live.current.uid !== me || t?.at !== was?.at) return
    if (t && !t.id) { sendTrip(t); return }
    if (!row) { if (t && t.id !== 'no') setP('trip', null); return } // answered or checked in on another phone
    if (t?.id === row.id) return
    const place = byDbId(row.place_id) || await db.getPlaceById(row.place_id).then(p => p && put(p), () => null); if (!place || live.current.uid !== me) return
    const c = row.clip_id && live.current.d.feed?.find(x => x.id === row.clip_id); setP('trip', fromRow(row, place, c ? { id: c.id, seen: true, cover: coverUrl(c), dish: c.dish } : null))
  }
  /** "I am going." more = { mode, mins, clip: { id, cover, dish }, when: ms of tonight, plan: id of a plan with friends }. The same place again only changes the details. */
  const startTrip = (p, more = {}) => {
    if (isDemo(p)) return; const old = live.current.phone.trip, same = old?.place.key === p.key && phaseOf(old) !== 'over' && phaseOf(old) !== 'ask', seen = seenClip.current[p.key]
    const t = { place: byKey(p.key) || p, at: same ? old.at : Date.now(), id: same ? old.id : null, mode: more.mode || old?.mode || 'walk', mins: Math.round(more.mins ?? (same ? old.mins : 0)) || 0, when: more.when === undefined ? (same ? old.when : null) : more.when, left: more.when === undefined ? true : !more.when, clip: same && old.clip ? old.clip : more.clip ? { ...more.clip, seen: seen === more.clip.id } : null, asked: null, plan: more.plan || (same ? old.plan : null) || null, mi: metersTo(live.current.gps || p, p) / 1609.34 }
    setP('trip', t); live.current.phone = { ...live.current.phone, trip: t }; sendTrip(t)
  }
  const closeTrip = went => { const t = live.current.phone.trip; setP('trip', null); live.current.phone = { ...live.current.phone, trip: null }; if (t?.id && t.id !== 'no') tellTrip(t.id, went); return t }
  const endTrip = () => { const t = live.current.phone.trip; closeTrip(null); say('Trip closed', () => { setToast(null); if (t) { const back_ = { ...t, id: null, at: Date.now() }; setP('trip', back_); sendTrip(back_) } }) }
  // Asked once in an earlier visit to the app, or a week old: it goes without a word.
  useEffect(() => { if (phone.trip && phase === 'over') closeTrip(null) }, [phase, !!phone.trip]) // eslint-disable-line react-hooks/exhaustive-deps
  // Leaving for the place: put it on the Maps link (onClick). That is what starts the trip.
  const leaveFor = (p, more) => { if (isDemo(p)) return; log('maps_open', p); countIt('go'); startTrip(p, { ...more, when: undefined }) }
  const log = (kind, place, clip) => { if (isDemo(place) || isDemo(clip)) return; if (/^clip_(view|go)$/.test(kind) && place && clip) seenClip.current[place.key] = clip.id; db.log(uid, kind, place?.id || null, clip?.id || null) }

  const forgetPhone = () => {
    try { Object.keys(localStorage).filter(k => /^sb-(draft-|ticket-|orders$|answers-v1$|plans-v1$|shop$|practice-shop$|wants$|pick-v1$|demo-v1:practice)/.test(k)).forEach(k => localStorage.removeItem(k)); Object.keys(sessionStorage).filter(k => k === 'sb-run' || k.startsWith('sb-order-')).forEach(k => sessionStorage.removeItem(k)); indexedDB.deleteDatabase('scrollbite-practice') } catch { /* storage is off */ }
    import('./orders/standin').then(m => m.forget()).catch(() => {}); import('./db/friends').then(m => m.forgetFound()).catch(() => {})
    import('./db/plans').then(m => m.forgetPlans()).catch(() => {}); import('./chat/out').then(m => m.setWho(null)).catch(() => {}) // a message that never left must not wait for the next person
  }
  // Nothing of yours stays on the phone: waiting clips, practice, areas looked at, the join form. force = true: also with clips still waiting.
  const signOut = async force => {
    const n = up.waiting(live.current.uid); if (n && force !== true) { say(`${n === 1 ? 'One clip is' : `${n} clips are`} still being posted. Signing out deletes ${n === 1 ? 'it' : 'them'}.`, () => signOut(true), 'Sign out'); return false }
    await Promise.all([up.wipe(), demo.wipe()]).catch(() => {}) // first, while demo.js still knows whose practice it is
    await import('./push').then(m => Promise.race([m.turnOff(), new Promise(r => setTimeout(r, 3000))])).catch(() => {}) // the next person on this phone must not hear your news
    try { await db.signOut() } catch { /* offline: the phone forgets you anyway */ }
    forgetPhone(); forgetAreas(); clearDraft(); pend.current = null; checkRun.current++; setCheck(IDLE)
    live.current.uid = null; setD(EMPTY); setUid(null); setAuth('out'); setPhone(o => ({ ...o, trip: null, tripEnd: null, table: null, stay: {}, you: null, posted: 0, mode: 'near', autoHere: null, doors: {} })); setSheetRaw(null); router.replace('/'); setRoute({ path: '/', tab: 'watch' }); return true
  }

  // ---- the demo. How many demo places are left is worked out once per app open, so nothing goes away under a thumb.
  const demoN = useRef(null)
  if (demoN.current === null && d.feed && load.state === 'ok') demoN.current = realNear(d.feed, d.blocks, spot)
  const demoOn = demoState.active && auth !== 'loading', left = tester && demoN.current !== null ? Math.min(demoN.current, 5) : demoN.current // a tester always keeps a few to practise at
  const demoPlaces = useMemo(() => (demoOn && left !== null ? demoState.take(left) : []), [demoOn, left]) // eslint-disable-line react-hooks/exhaustive-deps
  const realFriends = d.follows.some(f => f.follower === uid && d.follows.some(g => g.follower === f.followee && g.followee === uid))
  const demoFriends = demoPlaces.length > 0 && !realFriends, demoSends = demoFriends ? demoState.sends : NONE
  const likes = useMemo(() => (demoOn ? { ...d.likes, ...demoState.likes } : d.likes), [d.likes, demoState, demoOn]), saves = useMemo(() => (demoOn ? { ...d.saves, ...demoState.saves } : d.saves), [d.saves, demoState, demoOn])
  const people = useMemo(() => (demoState.on ? { ...d.people, ...demoState.people } : d.people), [d.people, demoState.on]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => demo.onAnswer(x => {
    const s = sheetNow.current; if (s?.type === 'comments' && s.clip?.id === x.clip_id) return // they are looking at it
    if (x.kind === 'send') say(`${x.person.name} (demo): ${x.text}`, () => go('friends'), 'See'); else say(`${x.person.name} (demo) answered your comment`, () => { const c = demo.snapshot().clips.find(y => y.id === x.clip_id); if (c) setSheet({ type: 'comments', clip: c }) }, 'See')
  }), []) // eslint-disable-line react-hooks/exhaustive-deps
  // Switched off or hidden while a demo page is open: leave it.
  const onDemoPage = p => { const r = router.parse(p); return isDemo(r.key) || demo.isDemoName(r.username) }
  useEffect(() => { if (auth === 'loading' || demo.snapshot().active) return; if (onDemoPage(routeRef.current.path)) run('/', 'pop', 0, () => router.replace('/')); else if (sheetNow.current && (demoSheet(sheetNow.current) || isDemo(sheetNow.current.person))) setSheet(null) }, [demoOn, auth]) // eslint-disable-line react-hooks/exhaustive-deps

  // ---- small answers for screens
  const here = useMemo(() => placeAt(gps, PLACES.values(), trip && trip.phase !== 'later' ? trip.place.key : null), [gps, trip?.place.key, trip?.phase, PLACES.size, d.feed, placesStamp()]) // eslint-disable-line react-hooks/exhaustive-deps
  // The middle button says I'M HERE instead of PICK: on a trip, or at the door of a place you have not checked in at today.
  // Somebody who lives over a pizza shop is "there" every day: after three days at the same door without a check-in it stays PICK.
  const todayIn = p => { const t = lastVisit(p); return !!t && new Date(t).toDateString() === new Date().toDateString() }
  const doors = phone.doors || {}, lives = p => (doors[p.key]?.[0] || 0) > 3 && !visited(p), onWay = !!trip && (trip.phase === 'going' || trip.phase === 'leave'), hereNow = onWay ? trip.place : here && !todayIn(here) && !lives(here) ? here : null
  useEffect(() => { if (!here || trip) return; const day = new Date().toDateString(); setP('doors', o => { const [n, last] = o?.[here.key] || [0]; return last === day ? o : { ...Object.fromEntries(Object.entries(o || {}).slice(-20)), [here.key]: [n + 1, day] } }) }, [here?.key]) // eslint-disable-line react-hooks/exhaustive-deps
  // tripNear: 'door' | 'near' | null, at the place you were heading to. sure: the one place you must be in, without a trip.
  const tripNear = trip && trip.phase !== 'later' && !todayIn(trip.place) ? atPlace(gps, trip.place) : null, sure = useMemo(() => (!trip && gps ? sureAt(gps, PLACES.values()) : null), [gps, !!trip, PLACES.size, d.feed, placesStamp()]) // eslint-disable-line react-hooks/exhaustive-deps
  // Nobody has to remember: open the app there and it is done. Only when you said so (autoHere), only from a good position, and a try that
  // failed is not repeated for three minutes. The server decides, as for every check-in.
  const tried = useRef({})
  useEffect(() => {
    if (!uid || load.state !== 'ok' || !d.me || document.hidden) return
    const p = phone.autoHere && tripNear === 'door' ? trip.place : phone.autoHere === 'any' && sure && !todayIn(sure) && !lives(sure) ? sure : null
    if (!p || check.key || Date.now() - (tried.current[p.key] || 0) < 18e4 || phone.stay[p.key]?.not === new Date().toDateString()) return
    tried.current[p.key] = Date.now(); doCheckIn(p, { auto: true, gps })
  }, [gps, tripNear, sure, phone.autoHere, uid, load.state, !!d.me]) // eslint-disable-line react-hooks/exhaustive-deps
  /** "Not here": it checked you in by itself and it was wrong. */
  const undoCheckIn = async p => {
    const r = await tapped(visits.visitUndo(p.id)); if (!r.ok) { say(r.reason === 'network' ? 'No connection. Nothing changed.' : r.reason === 'used' ? 'You already posted or rated here, so it stays.' : 'That can no longer be taken back.'); return false }
    patch('checkins', l => { const i = l.findIndex(c => c.user_id === uid && c.place_id === p.id); return l.filter((_, k) => k !== i) }); setStay(p, { at: 0, auto: false, not: new Date().toDateString() }); say('Taken back'); return true
  }
  // While you are on your way and looking at the app, the minutes follow you. Nothing runs when the screen is off or there is no trip.
  useEffect(() => {
    if (!onWay || !phone.loc) return undefined; let stop = null
    const f = () => { if (document.hidden) { stop?.(); stop = null } else stop ||= follow(g => { const o = live.current.gps; if (o && metersTo(o, g) < 20 && g.at - o.at < 30000 && g.accuracy > o.accuracy - 15) return; setGps(g); setGpsState('ok') }) }
    f(); document.addEventListener('visibilitychange', f); return () => { document.removeEventListener('visibilitychange', f); stop?.() }
  }, [onWay, phone.loc, trip?.place.key]) // eslint-disable-line react-hooks/exhaustive-deps
  // Stars are asked for once, half an hour or more after you came (three days at most), and never while the trip card has something to ask.
  const rateDue = (() => { const c = mine.find(x => { const p = byDbId(x.place_id), a = Date.now() - x.at; return p && a > 18e5 && a < 3 * 864e5 && !d.ratings[x.place_id] && !phone.stay[p.key]?.asked }); return c && mine[0] === c ? byDbId(c.place_id) : null })()
  // Somebody opened a card on a table without an account and joined later, somewhere else: the visit goes into their own list as "you said so".
  useEffect(() => {
    const t = phone.table; if (!uid || !t || load.state !== 'ok' || !d.me) return undefined
    if (Date.now() - t.at > 864e5 || mine.some(c => c.place_id === t.id && c.at > t.at - 6e5)) { setP('table', null); return undefined }
    const w = setTimeout(async () => { const n = live.current; if (n.d.checkins.some(c => c.user_id === uid && c.place_id === t.id && c.at > t.at - 6e5)) { setP('table', null); return } if (n.phone.trip || Date.now() - t.at < 12e5) return; const id = await visits.tripStart(t.id); if (id && await visits.tripAnswer(id, true)) setP('table', null) }, 9000)
    return () => clearTimeout(w)
  }, [uid, load.state, !!d.me, mine.length, now.mins]) // eslint-disable-line react-hooks/exhaustive-deps
  const imHere = async () => {
    if (!onWay) return nav('/checkin')
    if (check.key === trip.place.key && WAITS[check.state]) return undefined
    log('im_here', trip.place); const r = await doCheckIn(trip.place); if (!r.ok && !['guest', 'busy'].includes(r.state)) nav(`/go/${trip.place.key}`); return undefined // it cannot: the route page says why
  }
  const youTab = newestTab({ saved: phone.you?.saved, anySaved: Object.keys(d.saves).some(k => d.saves[k]), been: mine[0]?.at, clips: d.feed?.find(c => c.user_id === uid && !c.anon)?.at })

  // ---- navigation (every route change runs a page transition, fx.js vt)
  const [route, setRoute] = useState(() => { const p = router.current(); return { path: p, tab: router.baseTab() } })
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
  useEffect(() => router.listen((p, type, dir, seen) => { if (seen) skipVT(); run(p, type, dir, () => {}) }), []) // eslint-disable-line react-hooks/exhaustive-deps
  const go = t => {
    const cur = routeRef.current, p = router.tabPath(t)
    if (cur.path === p) { setSheet(null); dispatchEvent(new CustomEvent('sb:top', { detail: t })); return } // the tab you are on: back to the top
    if (router.parse(cur.path).depth > 0) { run(p, 'pop', 0, () => router.replace(p)); return }
    const dir = Math.sign(router.TABS.indexOf(t) - router.TABS.indexOf(cur.tab))
    if (t === 'watch' && router.previous() === '/' && router.back('tab', dir)) return
    run(p, 'tab', dir, () => (cur.path === '/' ? router.push(p) : router.replace(p)))
  }
  const nav = (p, { replace = false } = {}) => { if (p.startsWith('/u/') && !demo.isDemoName(p.slice(3)) && need('see people', 'nav', p)) return; if (routeRef.current.path === p) { setSheet(null); return } run(p, replace ? 'replace' : 'push', 0, () => (replace ? router.replace(p) : router.push(p))) }
  // A tapped notification turns the open app to its page. Links with a secret behind the # load instead (sw.js does that).
  const navRef = useRef(nav); navRef.current = nav
  useEffect(() => { const f = e => { if (String(e.detail).includes('#')) return; e.preventDefault(); navRef.current(e.detail) }; addEventListener('sb:go', f); return () => removeEventListener('sb:go', f) }, [])
  const openPlace = (place, from = null) => {
    const p = `/place/${place.key}`; if (routeRef.current.path === p) { setSheet(null); return }
    if (from) { from.dataset.heroSrc = place.key; heroSrc.current = from }
    run(p, 'push', 0, () => router.push(p), from ? { name: 'hero', from, to: () => document.querySelector(`[data-hero="${place.key}"]`) } : null)
  }
  const back = () => { if (router.back('pop')) return; const parent = router.tabPath(routeRef.current.tab); run(parent, 'pop', 0, () => router.replace(parent)) }

  // Just joined or signed in: leave the form, then finish what the tap was about.
  const was = useRef(null)
  // After joining: Watch and a welcome, or back to where a tap was waiting. After signing in: back.
  useEffect(() => {
    if (uid && was.current === '') {
      const x = router.parse(routeRef.current.path), name = db.justJoined(); clearDraft()
      if ((x.page === 'join' || x.page === 'signin') && !resetting()) { if (name && !pend.current) run('/', 'pop', 0, () => router.replace('/')); else back() }
      if (name) say(`You\u2019re in, ${name.trim()}.`)
    }
    was.current = uid || (auth === 'out' ? '' : was.current)
  }, [uid, auth]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!uid || load.state !== 'ok' || !d.me || !pend.current) return undefined; const { name, args } = pend.current; pend.current = null; const on = { toggleLike: c => live.current.d.likes[c.id], toggleFollow: p => api.current.iFollow(p.id), toggleSave: p => api.current.isSaved(p) }[name]; const t = setTimeout(() => { if (!on?.(args[0])) api.current[name]?.(...args) }, 450); return () => clearTimeout(t) }, [uid, load.state, !!d.me]) // eslint-disable-line react-hooks/exhaustive-deps
  // What a guest saved goes along into the account.
  useEffect(() => { if (uid && load.state === 'ok' && d.me) saves0.moveGuestSaves(async p => { const id = await ensure(p); await db.save(uid, id); patch('saves', o => ({ ...o, [id]: true })) }).then(n => { if (n) say(n === 1 ? 'Your saved place moved to your account' : `Your ${n} saved places moved to your account`) }) }, [uid, load.state, !!d.me]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setP('opens', n => n + 1); countIt('open') }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const value = {
    need, crave, setCrave, guest: auth === 'out', tester,
    ...d, likes, saves, people, uid, auth, load, refresh, phone, setP, now, spot, gps, gpsState, findMe, places: PLACES, touch, ensure, openKey, learnPeople, learnPlace,
    say, oops, toast, setToast, sheet, setSheet, toggleLike, toggleSave, isSaved, iFollow, followsMe, isFriend, toggleFollow, setBlock, answer, removeClip, patch,
    mine, visited, lastVisit, visitsOf, friendsAt, doCheckIn, check, clearCheck, trip, startTrip, leaveFor, endTrip, closeTrip, tripNear, sure: sure && !todayIn(sure) && !lives(sure) ? sure : null, stay: phone.stay, setStay, undoCheckIn, rateDue, log, signOut,
    demo: demoState, demoOn, demoPlaces, demoFriends, demoSends, near150: here, hereNow, imHere, youTab, canAskLoc, skipLoc, whereLabel: spot.real ? 'Near you' : spot.label, farAway: spot.far === true,
    myRating, rate, removeRating, postClip, flags, posting,
    route: { ...router.parse(route.path), path: route.path, tab: route.tab }, tab: route.tab, go, nav, back, openPlace,
  }
  api.current = value
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
