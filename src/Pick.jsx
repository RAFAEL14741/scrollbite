// Pick.jsx — /pick: "Help me pick the food." Two foods, three taps, one place. The rules are in pick.js, this is what you see and touch.
//
// <Duel /> is screen A as a part of its own, for a card on Watch or anywhere else:
//   import it late, so Watch stays light:  rest.js: export { default as Pick, Duel } from './Pick'   Watch.jsx: const Duel = later('Duel')
//   <Duel compact />                 fills its parent (which needs a height; any height from 380 up, any width from 300 up, sideways too)
//   on={bool}        true (default) = look for places. Give it `near` or `on` of the card, so a card far away does no work
//   onDone(food)     food = one of FOODS, or null when they said Neither twice. Without it the Duel opens /pick at the answer by itself
//   title={false}    hides "What sounds good?" (compact shows it always, the page only the first time)
//   top, foot        px it keeps free at the top (Watch's own bar: 56) and at the foot (--under: 48)
//   It shows nothing to tap until it knows two foods you can really get now. onEmpty() = there are fewer than two: skip the card.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useApp } from './store'
import * as P from './places'
import { openState, parseHours, clock } from './hours'
import { visible, mediaUrl, coverUrl } from './feed'
import { useNear } from './near'
import { cut, shape, toneFor } from './cuts'
import { tick, reduced } from './fx'
import { run, EASE } from './motion'
import { ems, fitName, hang, useFrame } from './fit'
import { breakName } from './Place'
import { PlaceRow } from './rows'
import { count, placeFacts } from './db/pick'
import { FOODS, foodById, foodsNow, foodsOf, pair, tap, start, widen, rank, reason, goGet, firstOpen, howWePick, learn, loadTaste, saveTaste, passPlace, passedNow } from './pick'
import * as router from './router'
import { Icon, Bite, Button, IconButton, Food, OsmCredit, Dots, useBar } from './ui'
import './pick.css'

const DAY = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], EASE_UI = 'cubic-bezier(.23,1,.32,1)'
const OWN = 'sb-pick-v1', own = () => { try { return JSON.parse(localStorage.getItem(OWN)) || {} } catch { return {} } }, keep = o => { try { localStorage.setItem(OWN, JSON.stringify({ ...own(), ...o })) } catch { /* full */ } }
const phoneId = () => { let { id } = own(); if (!id) { id = Math.random().toString(36).slice(2); keep({ id }) } return id }
const paint = id => { const [a, on, t, o] = toneFor(id); return { '--color-gold': a, '--color-on-gold': on, '--color-accent': t, '--color-circle': o } }
const colour = f => toneFor(f.cut)[0]
const SIZE = typeof devicePixelRatio === 'number' && devicePixelRatio >= 2 ? 'l' : 'm'
const got = new Map(), load = id => { if (!got.has(id)) { const i = new Image(); i.src = cut(id, SIZE); got.set(id, i.decode ? i.decode().catch(() => {}) : Promise.resolve()) } return got.get(id) }
let HAND = null // the food a Duel on another screen ended with: /pick opens at the answer

/** Everything Pick knows: places you can go to now, foods worth asking about, and the facts behind a reason. */
export function useKitchen(on = true) {
  const app = useApp(), { spot, now, feed, blocks, phone, uid, me, mine, visitsOf, friendsAt, isSaved, likes, demoOn: _d } = app
  const near = useNear(2600, on, 3.8), [facts, setFacts] = useState({}), day = new Date(Date.now() - 5 * 36e5).toDateString()
  const all = useMemo(() => P.sortOpen(near.rows.map(r => r.place), spot, now), [near.rows.length, near.state, spot, now.mins, now.day, feed]) // eslint-disable-line react-hooks/exhaustive-deps
  const clips = useMemo(() => { const m = new Map(); visible(feed, blocks).forEach(c => { if (!/^demo-/.test(c.place_id)) m.set(c.place_id, [...(m.get(c.place_id) || []), c]) }); return m }, [feed, blocks])
  const ids = all.map(r => r.place.id).filter(Boolean).slice(0, 60).join()
  useEffect(() => { if (!on || !ids) return undefined; let live = true; placeFacts(ids.split(','), !!uid).then(f => live && setFacts(f), () => {}); return () => { live = false } }, [ids, uid, on])
  const extra = key => {
    const p = P.byKey(key); if (!p) return {}
    const l = (p.id && clips.get(p.id)) || [], v = visitsOf(p), f = friendsAt(p).sort((a, b) => b.at - a.at)[0], days = f && Math.floor((Date.now() - f.at) / 864e5)
    return { clips: l.length, clip: l[0], dish: l.map(c => c.dish).filter(Boolean).join(' '), saved: isSaved(p), visits: v.length, lastDays: v.length ? (Date.now() - v[0].at) / 864e5 : null, ...(p.id && facts[p.id]),
      friend: f && days < 60 ? { name: f.person.name, when: days < 1 ? 'today' : days < 2 ? 'yesterday' : days < 7 ? DAY[(new Date(f.at).getDay() + 6) % 7] : days < 14 ? 'last week' : days < 31 ? `${Math.round(days / 7)} weeks ago` : 'last month' } : null }
  }
  const ctx = { mins: now.mins, adult: me?.adult === true, skip: phone.skip || [], localFirst: !!phone.localFirst, member: !!uid, day, me: uid || phoneId(), passed: passedNow(), extra }
  // Taste: what you picked before (on this phone), plus what your visits and likes already say.
  const taste = useMemo(() => {
    let t = loadTaste(uid); const add = (p, by, at) => p && foodsOf(p).slice(0, 1).forEach(f => { t = learn(t, f.id, by * 0.5 ** ((Date.now() - at) / 2592e6), Date.now()) })
    mine.slice(0, 20).forEach(c => add(P.byDbId(c.place_id), 2, c.at)); (feed || []).filter(c => likes[c.id] && !/^demo-/.test(c.id)).slice(0, 20).forEach(c => add(P.byDbId(c.place_id), 0.5, c.at)); return t
  }, [uid, mine.length, feed]) // eslint-disable-line react-hooks/exhaustive-deps
  const rows = widen(all, ctx), foods = foodsNow(rows, ctx, taste)
  return { all, rows, foods, ctx, state: near.state, retry: near.retry, busy: near.state === 'busy' && !rows.length }
}

// ============================================================ A. This or that
// How big the word and the food are in a half of w x h. top = room for the buttons over it, foot = room under it.
function fit(f, w, h, top, foot) {
  const wide = w > 480, x = wide ? 36 : 20, free = h - top - foot, len = ems(f.big), [sw, sh] = shape(f.cut), flat = Math.min(1.24, Math.sqrt(Math.max(sw, sh) / Math.min(sw, sh))), px = Math.round(Math.min(wide ? 420 : 330, w * 0.76, free * (len > 3 ? 0.78 : 0.86)) * (sw >= sh ? flat : Math.min(1.06, flat)))
  const font = Math.floor(Math.min((w - x - (wide ? 36 : 30)) / len, free * 0.36, w * (wide ? 0.3 : 0.32), 168)), base = foot + Math.round(Math.min(40, h * 0.1)), end = x + len * font
  const right = -Math.round(px * 0.17), left = w - right - px, into = Math.max(0, end - left) // how far the word runs under the food
  // A short word ends under the edge of the food; under a long one the food moves up and only its foot stands on the letters.
  const room = h - base - font, over = into < px * 0.36 ? 0.86 : into < px * 0.6 ? 0.6 : 0.34, y = Math.round(Math.max(top * 0.35, Math.min(room + font * over - px, top + free * 0.5 - px * 0.5 + 6)))
  return { px, font, x, base, right, y }
}
function Half({ f, side, box, top, foot, onPick, inRef, foodRef, btnRef }) {
  const { w, h, across } = box, g = fit(f, w, h, top, foot)
  return (
    <button ref={btnRef} type="button" aria-label={f.many} data-food={f.id} data-side={side} onClick={onPick} className="duel-hit" style={{ color: 'var(--color-on-gold)', width: w, height: h }}>
      <span ref={inRef} className="duel-in" data-across={across || undefined}>
        <span className="duel-word display" style={{ left: g.x, bottom: g.base, fontSize: g.font, marginLeft: `${hang(f.big)}em` }}>{f.big}</span>
        <span className="duel-food" style={{ right: g.right, top: g.y, width: g.px, height: g.px }}><span ref={foodRef} className="duel-lift"><Food id={f.cut} px={g.px} size={SIZE} eager shadow /></span></span>
      </span>
    </button>)
}

export function Duel(props) { const k = useKitchen(props.on !== false); return <DuelView k={k} {...props} /> }
/** memo = a ref that keeps the taps, so the page can go back to them. ctl = a ref that gets { undo }. onDepth(n) = how many taps can be undone. */
function DuelView({ k, compact, on = true, onDone, onEmpty, title = compact, top = compact ? 0 : 58, foot = 0, begin, memo, ctl, onDepth, children }) {
  const { nav, spot, phone } = useApp(), root = useRef(null), [box, setBox] = useState(null)
  const [st, setSt] = useState(() => memo?.current || null) // { s, two: [food, food], past: [] }
  const el = { a: useRef(), b: useRef(), ain: useRef(), bin: useRef(), afood: useRef(), bfood: useRef(), pill: useRef(), abtn: useRef(), bbtn: useRef() }
  const lock = useRef(0), live = useRef([]), foods = k.foods, now = useRef({}); now.current = { st, foods }
  useLayoutEffect(() => { const e = root.current, f = () => { const W = e.clientWidth, H = e.clientHeight, across = W > H * 1.15; if (W && H) setBox({ W, H, across, w: across ? W / 2 : W, h: across ? H : H / 2 }) }; f(); const o = new ResizeObserver(f); o.observe(e); return () => o.disconnect() }, [])
  // The first two foods, once there are places. They stay put: later news from the map only changes what comes next.
  const first = !st && foods.length ? pair(begin || start(), foods, colour) : null, empty = !st && !k.busy && !first
  useEffect(() => { if (!first) return undefined; let on = true; Promise.race([Promise.all(first.map(f => load(f.cut))), new Promise(r => setTimeout(r, 450))]).then(() => on && setSt(o => o || { s: begin || start(), two: first, past: [], fresh: true })); return () => { on = false } }, [first?.map(f => f.id).join()]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (empty && on) onEmpty?.() }, [empty, on]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (memo && st) memo.current = { ...st, fresh: false }; onDepth?.(st?.past.length || 0); if (st) foods.filter(x => !st.s.out.includes(x.f.id) && !st.two.includes(x.f)).slice(0, 3).forEach(x => load(x.f.cut)) }, [st]) // eslint-disable-line react-hooks/exhaustive-deps
  const move = (e, from, to, ms, ease, o = {}) => { if (!e.current) return null; const a = e.current.animate([{ transform: from }, { transform: to }], { duration: ms, easing: ease, fill: 'both', ...o }); live.current.push(a); return a }
  const T = v => (box.across ? `translate3d(${v}px,0,0)` : `translate3d(0,${v}px,0)`), clear = () => { live.current.forEach(a => { try { a.cancel() } catch { /* gone */ } }); live.current = [] }
  useLayoutEffect(() => { // the first pair comes in from its own edges
    if (!st?.fresh || !box) return
    if (reduced()) { root.current.animate([{ opacity: 0 }, { opacity: 1 }], 120); return }
    const d = (box.across ? box.w : box.h) * 0.9
    move(el.ain, T(-d), T(0), 520, EASE.out, { delay: compact ? 0 : 60 }); move(el.bin, T(d), T(0), 520, EASE.out, { delay: compact ? 60 : 120 }); run(el.pill.current, [{ scale: '.4', opacity: 0 }, { scale: '1', opacity: 1 }], { duration: 400, delay: 320, easing: EASE.pop(), fill: 'backwards' })
  }, [!!st?.fresh, !!box]) // eslint-disable-line react-hooks/exhaustive-deps

  // From the two on screen to the next two. The side that changes is pushed out over its own edge by the other one, then the new food pushes back in.
  const seam = box ? (box.across ? box.w : box.h) : 0
  const turn = (next, done, stays) => {
    lock.current = performance.now() + 300; const cur = now.current.st, a = !next || next.two[0] !== cur.two[0], b = !next || next.two[1] !== cur.two[1]
    const goneA = done ? stays === 1 : a, goneB = done ? stays === 0 : b
    const land = () => { if (done) { done(); return } clear(); setSt(next) }
    if (reduced()) { land(); root.current?.animate([{ opacity: 0.2 }, { opacity: 1 }], 120); if (!done) settle(next, a, b, 0); return }
    clear()
    const ms = done ? 300 : 180, ease = done ? 'cubic-bezier(.5,0,.1,1)' : 'cubic-bezier(.4,0,.6,1)', to = goneA && goneB ? 0 : goneA ? -seam : goneB ? seam : 0, half = to / 2
    let last
    if (goneA && goneB) { move(el.ain, T(0), T(-seam * 1.1), ms, ease); last = move(el.bin, T(0), T(seam * 1.1), ms, ease) } else {
      last = move(el.b, T(0), T(to), ms, ease); move(el.pill, T(0), T(to), ms, ease)
      if (goneA) { move(el.ain, T(0), T(-seam * 0.7), ms, ease); move(el.bin, T(0), T(-half), ms, ease) } else { move(el.ain, T(0), T(half), ms, ease); move(el.bin, T(0), T(seam * 0.2), ms, ease) }
      run((goneA ? el.bfood : el.afood).current, [{ scale: '1' }, { scale: '1.12', offset: 0.45 }, { scale: '1' }], { duration: 420, easing: 'ease-out' })
    }
    if (!last) { land(); return }
    last.onfinish = () => { if (done) { done(); return } const old = live.current; live.current = []; setSt(next); requestAnimationFrame(() => { settle(next, a, b, to); old.forEach(x => x.cancel()) }) }
  }
  // Second half of a turn: the seam comes back to the middle with the new food.
  const settle = (next, a, b, from) => {
    if (!reduced()) {
      const e = 'cubic-bezier(.2,.9,.25,1)', ms = 300
      if (a && b) { move(el.ain, T(-seam * 1.1), T(0), ms, e); move(el.bin, T(seam * 1.1), T(0), ms, e) } else {
        move(el.b, T(from), T(0), ms, e); move(el.pill, T(from), T(0), ms, e)
        if (a) { move(el.ain, T(-seam * 0.9), T(0), ms, e); move(el.bin, T(-from / 2), T(0), ms, e) } else { move(el.ain, T(from / 2), T(0), ms, e); move(el.bin, T(seam * 0.2), T(0), ms, e) }
      }
    }
    if (!(a && b)) (a ? el.abtn : el.bbtn).current?.focus({ preventScroll: true })
  }
  const pick = id => {
    if (!st || !box || performance.now() < lock.current) return
    const { s, two, past } = st, side = two.findIndex(f => f.id === id), n = tap(s, two, id), q = pair(n, foods, colour), was = { s, two }
    tick(); lean(null); keep({ seen: 1 })
    if (memo) memo.current = { ...st, fresh: false }
    if (!q) { const f = foodById(n.win) || (side < 0 && foods.find(x => !n.out.includes(x.f.id))?.f) || null, r = (side === 0 ? el.afood : el.bfood).current?.getBoundingClientRect(), end = () => { if (onDone) onDone(f, { from: f && side >= 0 ? r : null, no: n.nos }); else { HAND = { food: f, no: n.nos }; nav('/pick'); setTimeout(() => { clear(); setSt(null) }, 600) } }; turn(null, end, side); return }
    // The one you kept stays where it is.
    const next = side === 1 ? [q[1], q[0]] : q
    turn({ s: n, two: side < 0 ? q : next, past: [...past, was] })
  }
  if (ctl) ctl.current = { undo: () => { const p = st?.past.at(-1); if (!p) return false; turn({ ...p, past: st.past.slice(0, -1) }); return true } }
  // Under the finger a half grows to 62%. Only while it is held: a scroll that starts on it lets go again.
  const lean = v => { const r = root.current; if (r) { if (v === null) delete r.dataset.lean; else r.dataset.lean = v } }
  const hold = e => { const b = e.target.closest?.('[data-side]'); lean(b && st ? b.dataset.side : null) }
  const seen = own().seen, ask = title && (compact || !seen), [fa, fb] = st?.two || [], off = box ? { '--lean': `${Math.round(seam * 0.24)}px`, '--half': `${Math.round(seam * 0.12)}px` } : {}
  return (
    <div ref={root} className="duel" data-testid="duel" data-axis={box?.across ? 'x' : 'y'} role="group" aria-label="What sounds good? Pick one of two." onPointerDown={hold} onPointerUp={() => lean(null)} onPointerCancel={() => lean(null)} onPointerLeave={() => lean(null)} style={off}>
      {box && <>
        <div ref={el.a} className="duel-side" data-wait={!fa || undefined} style={{ ...paint(fa?.cut || 'burger_2'), background: 'var(--color-gold)', width: box.W, height: box.H }}>{fa && <Half key={fa.id} f={fa} side={0} box={box} top={top} foot={0} onPick={() => pick(fa.id)} inRef={el.ain} foodRef={el.afood} btnRef={el.abtn} />}</div>
        <div ref={el.b} className="duel-side duel-b" data-wait={!fb || undefined} style={{ ...paint(fb?.cut || 'bowl'), background: 'var(--color-gold)', width: box.W, height: box.H, [box.across ? 'left' : 'top']: seam }}>{fb && <Half key={fb.id} f={fb} side={1} box={box} top={box.across ? top : 12} foot={foot} onPick={() => pick(fb.id)} inRef={el.bin} foodRef={el.bfood} btnRef={el.bbtn} />}</div>
        <div ref={el.pill} className="duel-mid" style={{ [box.across ? 'left' : 'top']: seam }}>{st ? <button type="button" className="duel-pill" onClick={() => pick(null)}>Neither</button> : <span className="duel-pill" role="status">{empty ? 'Nothing to pick from yet' : <><span className="sr-only">Looking for food near you</span><Dots /></>}</span>}</div>
      </>}
      {ask && box && <p className="human duel-ask" style={{ ...paint(fa?.cut || 'burger_2'), top: compact ? top + 14 : undefined }} data-page={!compact || undefined}>{typeof title === 'string' ? title : 'What sounds good?'}</p>}
      {children && <div className="duel-top" style={paint(fa?.cut || 'burger_2')}>{children}</div>}
      {k.state === 'error' && !foods.length && <div className="duel-none"><p className="human text-say2">The map did not answer{spot.real ? '' : ` for ${phone.area}`}.</p><Button variant="outline" size="md" onClick={k.retry}>Try again</Button></div>}
    </div>)
}
export default function Pick() { return <Page /> }
function Page() {
  const { back } = useApp(), k = useKitchen()
  return <div className="h-full"><DuelView k={k} title onDone={() => {}}><IconButton label="Close" onClick={back}><Icon.Close size={22} /></IconButton></DuelView></div>
}
