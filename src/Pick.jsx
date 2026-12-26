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
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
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
import { foodById, foodsNow, foodsOf, pair, tap, start, widen, rank, reason, noun, goGet, firstOpen, howWePick, learn, loadTaste, saveTaste, onlyOpen, stillThere, passPlace, passedNow, passes, whenWent } from './pick'
import * as router from './router'
import { useAge } from './quiet/state'
import { Icon, Bite, Button, IconButton, Food, OsmCredit, Dots, useBar } from './ui'
import './pick.css'

const DAY = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], EASE_UI = 'cubic-bezier(.23,1,.32,1)'
const OWN = 'sb-pick-v1', own = () => { try { return JSON.parse(localStorage.getItem(OWN)) || {} } catch { return {} } }, keep = o => { try { localStorage.setItem(OWN, JSON.stringify({ ...own(), ...o })) } catch { /* full */ } }
const phoneId = () => { let { id } = own(); if (!id) { id = Math.random().toString(36).slice(2); keep({ id }) } return id }
const paint = id => { const [a, on, t, o] = toneFor(id); return { '--color-gold': a, '--color-on-gold': on, '--color-accent': t, '--color-circle': o } }
const colour = f => ({ '#A31D2D': '#D92D23', '#FFD98A': '#FFB81C' })[toneFor(f.cut)[0]] || toneFor(f.cut)[0] // two reds, or two yellows, one over the other look like a mistake
const SIZE = typeof devicePixelRatio === 'number' && devicePixelRatio >= 2 ? 'l' : 'm'
const got = new Map(), load = id => { if (!got.has(id)) { const i = new Image(); i.src = cut(id, SIZE); got.set(id, i.decode ? i.decode().catch(() => {}) : Promise.resolve()) } return got.get(id) }
let HAND = null // the food a Duel on another screen ended with: /pick opens at the answer

/** Everything Pick knows: places you can go to now, foods worth asking about, and the facts behind a reason. */
export function useKitchen(on = true) {
  const { adult } = useAge(), app = useApp(), { spot, now, feed, blocks, phone, uid, mine, visitsOf, friendsAt, isSaved, likes, demoOn: _d } = app
  const near = useNear(2600, on, 3.8), [facts, setFacts] = useState({}), day = new Date(Date.now() - 5 * 36e5).toDateString()
  const all = useMemo(() => P.sortOpen(near.rows.map(r => r.place), spot, now), [near.rows, spot, now]) // eslint-disable-line react-hooks/exhaustive-deps
  const clips = useMemo(() => { const m = new Map(); visible(feed, blocks).forEach(c => { if (!/^demo-/.test(c.place_id)) m.set(c.place_id, [...(m.get(c.place_id) || []), c]) }); return m }, [feed, blocks])
  const ids = all.map(r => r.place.id).filter(Boolean).slice(0, 60).join()
  useEffect(() => { if (!on || !ids) return undefined; let live = true; placeFacts(ids.split(','), !!uid).then(f => live && setFacts(f), () => {}); return () => { live = false } }, [ids, uid, on])
  const extra = key => {
    const p = P.byKey(key); if (!p) return {}
    const l = (p.id && clips.get(p.id)) || [], v = visitsOf(p), f = friendsAt(p).sort((a, b) => b.at - a.at)[0], when = f && whenWent(f.at), went = l.filter(c => !c.as_shop) // the shop's own clips are not visits
    return { clips: went.length, clip: went[0] || l[0], dish: l.map(c => c.dish).filter(Boolean).join(' '), saved: isSaved(p), visits: v.length, lastDays: v.length ? (Date.now() - v[0].at) / 864e5 : null, ...(p.id && facts[p.id]),
      friend: when ? { name: f.person.name, when } : null }
  }
  const ctx = { mins: now.mins, adult, skip: phone.skip || [], localFirst: !!phone.localFirst, member: !!uid, day, holiday: !!now.holiday, me: uid || phoneId(), passed: passedNow(), extra }
  // Taste: what you picked before (on this phone), plus what your visits and likes already say.
  const taste = useMemo(() => {
    let t = loadTaste(uid); const add = (p, by, at) => p && foodsOf(p).slice(0, 1).forEach(f => { t = learn(t, f.id, by * 0.5 ** ((Date.now() - at) / 2592e6), Date.now()) })
    mine.slice(0, 20).forEach(c => add(P.byDbId(c.place_id), 2, c.at)); (feed || []).filter(c => likes[c.id] && !/^demo-/.test(c.id)).slice(0, 20).forEach(c => add(P.byDbId(c.place_id), 0.5, c.at)); return t
  }, [uid, mine.length, feed]) // eslint-disable-line react-hooks/exhaustive-deps
  const rows = widen(all, { ...ctx, passed: undefined }), foods = foodsNow(rows, ctx, taste)
  return { all, rows, foods, ctx, state: near.state, retry: near.retry, busy: near.state === 'busy' && !rows.length }
}

// ============================================================ A. This or that
// How big the word and the food are in a half of w x h. top = room for the buttons over it, foot = room under it.
function fit(f, w, h, top, foot, side, clear, across) { // clear = a line of text stands above it: stay under that
  const wide = w > 480, x = wide ? 36 : 20, free = h - top - foot, len = ems(f.big), [sw, sh] = shape(f.cut), max = Math.max(sw, sh), even = Math.min(1.24, max / Math.sqrt(sw * sh)) // a flat pizza gets as much room as a round bowl
  const font = Math.floor(Math.min((w - x - (wide ? 36 : 30)) / len, free * 0.36, w * (wide ? 0.3 : 0.32), 168)), base = foot + Math.round(Math.min(40, h * 0.1)), end = x + len * font
  let px = Math.min(wide ? 430 : 330, w * 0.78, free * 0.86) * even, fw, fh, left
  const size = () => { fw = (px * sw) / max; fh = (px * sh) / max; left = across && !side ? w - fw - 14 : w - fw * 0.84 } // side by side, the left food ends at the seam: it is never cut there
  size()
  // You read the word before you see the food touch it: half over the last letter alone, or only its foot on the tops of the letters.
  const letters = h - base - font, over = end - left < font * 0.4 ? 0.5 : 0.14, low = letters + font * over, high = clear ? top : side || top < 20 ? -h * 0.05 : top * 0.88
  if (fh > low - high) { px *= (low - high) / fh; size() }
  return { px: Math.round(px), font, x, base, left: Math.round(left), fw: Math.round(fw), fh: Math.round(fh), y: Math.round(Math.max(high, Math.min(low - fh, top + free * 0.5 - fh * 0.5))) }
}
function Half({ f, side, box, top, foot, clear, onPick, inRef, foodRef, btnRef }) {
  const { w, h, across } = box, g = fit(f, w, h, top, foot, side, clear, across)
  return (
    <button ref={btnRef} type="button" aria-label={f.many} data-food={f.id} data-side={side} onClick={onPick} className="duel-hit" style={{ color: 'var(--color-on-gold)', width: w, height: h }}>
      <span ref={inRef} className="duel-in" data-across={across || undefined}>
        <span className="duel-word display" style={{ left: g.x, bottom: g.base, fontSize: g.font, marginLeft: `${hang(f.big)}em` }}>{f.big}</span>
        <span className="duel-food" style={{ left: g.left, top: g.y, width: g.fw, height: g.fh }}><span ref={foodRef} className="duel-lift"><Food id={f.cut} px={g.px} size={SIZE} eager shadow /></span></span>
      </span>
    </button>)
}

export function Duel(props) { const k = useKitchen(props.on !== false); return <DuelView k={k} {...props} /> }
/** memo = a ref that keeps the taps, so the page can go back to them. ctl = a ref that gets { undo }. onDepth(n) = how many taps can be undone. */
function DuelView({ k, compact, on = true, onDone, onEmpty, title = compact, top = compact ? 0 : 58, foot = 0, begin, memo, ctl, onDepth, shown = true }) {
  const { nav } = useApp(), root = useRef(null), [box, setBox] = useState(null)
  const [st, setSt] = useState(() => memo?.current || null) // { s, two: [food, food], past: [] }
  const el = { a: useRef(), b: useRef(), ain: useRef(), bin: useRef(), afood: useRef(), bfood: useRef(), pill: useRef(), abtn: useRef(), bbtn: useRef() }
  const lock = useRef(0), live = useRef([]), foods = k.foods, now = useRef({}); now.current = { st, foods }
  useLayoutEffect(() => { const e = root.current, f = () => { const W = e.clientWidth, H = e.clientHeight, across = W > H * 1.15; if (W && H) setBox({ W, H, across, w: across ? W / 2 : W, h: across ? H : H / 2 }) }; f(); const o = new ResizeObserver(f); o.observe(e); return () => o.disconnect() }, [])
  // The first two foods, once there are places. They stay put: later news from the map only changes what comes next.
  const first = !st && foods.length ? pair(begin || start(), foods, colour) : null, empty = !st && k.state !== 'busy' && !first // not before the map answered: half a list is no reason to skip the question
  useEffect(() => { if (!first) return undefined; let on = true; Promise.race([Promise.all(first.map(f => load(f.cut))), new Promise(r => setTimeout(r, 450))]).then(() => on && setSt(o => o || { s: begin || start(), two: first, past: [], fresh: true })); return () => { on = false } }, [first?.map(f => f.id).join()]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (empty && on) onEmpty?.() }, [empty, on]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (memo && st) memo.current = { ...st, fresh: false }; onDepth?.(st?.past.length || 0); if (st && shown) foods.filter(x => !st.s.out.includes(x.f.id) && !st.two.includes(x.f)).slice(0, 3).forEach(x => load(x.f.cut)) }, [st, shown]) // eslint-disable-line react-hooks/exhaustive-deps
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
    const goneA = done ? stays !== 0 : a, goneB = done ? stays !== 1 : b
    const land = () => { if (done) { done(); return } clear(); setSt(next) }
    if (reduced()) { land(); root.current?.animate([{ opacity: 0.2 }, { opacity: 1 }], 120); if (!done) settle(next, a, b, 0); return }
    clear()
    const ms = done ? 300 : 180, ease = done ? 'cubic-bezier(.5,0,.1,1)' : 'cubic-bezier(.4,0,.6,1)', to = goneA && goneB ? 0 : goneA ? -seam : goneB ? seam : 0, half = to / 2
    let last; root.current.dataset.busy = '1'; if (done && stays >= 0) (stays ? el.bbtn : el.abtn).current?.querySelector('.duel-word')?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, delay: 130, fill: 'both', easing: 'ease-in' })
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
    if (!(a && b)) requestAnimationFrame(() => (a ? el.abtn : el.bbtn).current?.focus({ preventScroll: true })) // VoiceOver goes on with the new food
    delete root.current?.dataset.busy
    if (!reduced()) {
      const e = 'cubic-bezier(.2,.9,.25,1)', ms = 300
      if (a && b) { move(el.ain, T(-seam * 1.1), T(0), ms, e); move(el.bin, T(seam * 1.1), T(0), ms, e) } else {
        move(el.b, T(from), T(0), ms, e); move(el.pill, T(from), T(0), ms, e)
        if (a) { move(el.ain, T(-seam * 0.9), T(0), ms, e); move(el.bin, T(-from / 2), T(0), ms, e) } else { move(el.ain, T(from / 2), T(0), ms, e); move(el.bin, T(seam * 0.2), T(0), ms, e) }
      }
    }
  }
  const pick = id => {
    if (!st || !box || performance.now() < lock.current) return
    const { s, two, past } = st, side = two.findIndex(f => f.id === id), n = tap(s, two, id), q = pair(n, foods, colour), was = { s, two }
    tick(); lean(null); keep({ seen: 1 })
    if (memo) memo.current = { ...st, fresh: false }
    if (!q) { const f = foodById(n.win) || (side < 0 && foods.find(x => !n.out.includes(x.f.id))?.f) || null, end = () => { const r = (side === 0 ? el.afood : el.bfood).current?.getBoundingClientRect(); if (onDone) onDone(f, { from: f && side >= 0 ? r : null, no: n.nos }); else { HAND = { food: f, no: n.nos }; nav('/pick'); setTimeout(() => { clear(); setSt(null) }, 600) } }; turn(null, end, side); return }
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
        <div ref={el.a} className="duel-side" data-wait={!fa || undefined} style={{ ...paint(fa?.cut || 'burger_2'), background: 'var(--color-gold)', width: box.W, height: box.H }}>{fa && <Half key={fa.id} f={fa} side={0} box={box} top={compact && ask ? top + 48 : top} foot={0} clear={compact && ask} onPick={() => pick(fa.id)} inRef={el.ain} foodRef={el.afood} btnRef={el.abtn} />}</div>
        <div ref={el.b} className="duel-side duel-b" data-wait={!fb || undefined} style={{ ...paint(fb?.cut || 'bowl'), background: 'var(--color-gold)', width: box.W, height: box.H, [box.across ? 'left' : 'top']: seam }}>{fb && <Half key={fb.id} f={fb} side={1} box={box} top={box.across ? top : 12} foot={foot} onPick={() => pick(fb.id)} inRef={el.bin} foodRef={el.bfood} btnRef={el.bbtn} />}</div>
        <div ref={el.pill} className="duel-mid" style={{ [box.across ? 'left' : 'top']: seam }}>{st ? <button type="button" className="duel-pill" onClick={() => pick(null)}>Neither</button> : <span className="duel-pill" role="status">{empty ? 'Nothing to pick from yet' : <><span className="sr-only">Looking for food near you</span><Dots /></>}</span>}</div>
      </>}
      {ask && box && <p data-pass className="human duel-ask" style={{ ...paint(fa?.cut || 'burger_2'), top: compact ? top + 14 : undefined }} data-solo={!compact || undefined}>{typeof title === 'string' ? title : 'What sounds good?'}</p>}
    </div>)
}

// ============================================================ B. One place
const PhoneGlyph = <svg aria-hidden width="26" height="26" viewBox="0 0 24 24" fill="currentColor"><path d="M7.4 2.6l2.3 4.8a1.6 1.6 0 0 1-.4 1.900L7.800 10.600a12.500 12.500 0 0 0 5.600 5.600l1.300-1.500a1.600 1.600 0 0 1 1.900-.4l4.800 2.300a1.600 1.600 0 0 1 .9 1.800l-.5 2.200a1.700 1.700 0 0 1-1.700 1.300C10.400 21.900 2.100 13.600 2.100 3.900a1.700 1.700 0 0 1 1.300-1.700l2.200-.5a1.600 1.600 0 0 1 1.800.9z" /></svg>
const telOf = p => (p.phone ? `tel:${p.phone.split(/[;,]/)[0].replace(/[^+\d]/g, '')}` : null)
const SAYS = { meat: 'vegetarian', nothalal: 'halal', notkosher: 'kosher' }
const saying = k => k.all.filter(r => r.mi <= 1.6 && r.place.kind !== 'bars' && !r.place.gone && passes(r.place, k.ctx.skip)).length // the same places as the skip sheet counts
const fewWord = k => { const s = k.ctx.skip.map(x => SAYS[x]).filter(Boolean), n = s.length ? saying(k) : 0; return n && n < 6 ? `Only ${n} ${n === 1 ? 'place' : 'places'} near you ${n === 1 ? 'says' : 'say'} ${s.join(' and ')}.` : '' }

function One({ k, r, food, no, from, only, nth, steers, onNext, onAsk, onGo }) {
  const { now, spot, nav, isSaved, toggleSave, openPlace } = useApp(), p = r.place, st = openState(p, now), W = Math.min(useFrame(), 480), x = k.ctx.extra(p.key), clip = x.clip, saved = isSaved(p)
  const f = food || foodsOf(p, x.dish).find(z => !no.includes(z.id)) || null, id = f?.cut || 'tomato', goes = goGet(f, p), size = fitName(p.name, W - 40, innerHeight < 640 ? 56 : 84, 3), b = breakName(p.name, size, W - 40)
  const root = useRef(null), area = useRef(null), name = useRef(null), art = useRef(null), chew = useRef(null), vid = useRef(null), [g, setG] = useState(null)
  // Where the last letter ends decides where the food lies: beside a short last line, else with its head on the letters.
  useLayoutEffect(() => {
    const put = () => {
      const a = area.current, t = name.current?.firstChild; if (!a || !t) return
      const box = a.getBoundingClientRect(), z = document.createRange(), len = t.textContent.trimEnd().length; z.setStart(t, len - 1); z.setEnd(t, len); const l = z.getBoundingClientRect(), n = name.current.getBoundingClientRect()
      const [sw, sh] = shape(id), wide = sw >= sh, base = clip ? Math.min(190, box.height * 0.6) : Math.min(box.width * 0.86, box.height * (wide ? 1.2 : 1.04), 380), long = Math.round(base * (wide ? Math.min(1.2, Math.sqrt(sw / sh)) : 1)), px = Math.round(Math.min(long, (box.height + size * 0.3) * (wide ? sw / sh : 1))), w = wide ? px : (px * sw) / sh, h = wide ? (px * sh) / sw : px
      const left = box.width - w + (clip ? 8 : w * 0.13), beside = l.right - box.left < left + w * 0.18, up = beside ? size * 0.72 : size * 0.3
      setG({ px, w, h, left, top: Math.round(Math.min(-up + Math.max(0, box.height - h) * 0.1, box.height - h + 6)), hole: /[LZE2]$/i.test(t.textContent.trim()) ? { left: l.right - n.left - size * 0.12, top: l.bottom - n.top - size * 0.22, d: Math.round(size * 0.3) } : { left: l.right - n.left - size * 0.25, top: l.bottom - n.top - size * 0.35, d: Math.round(size * 0.58) } })
    }
    put(); document.fonts?.ready.then(put); const o = new ResizeObserver(put); o.observe(area.current); return () => o.disconnect()
  }, [p.key, size, id, !!clip]) // eslint-disable-line react-hooks/exhaustive-deps
  // The food flies here from the half you tapped and takes a round piece out of the last letter as it lands.
  useLayoutEffect(() => {
    if (!g || !from || reduced() || art.current?.dataset.flown) return; const e = art.current; e.dataset.flown = '1'
    const to = e.getBoundingClientRect(), s = Math.max(from.width / to.width, from.height / to.height), dx = from.left + from.width / 2 - (to.left + to.width / 2), dy = from.top + from.height / 2 - (to.top + to.height / 2)
    const N = 16, kf = Array.from({ length: N + 1 }, (_, i) => { const t = i / N, q = 1 - (1 - t) ** 3, up = Math.sin(Math.PI * q) * -26; return { transform: `translate(${dx * (1 - q)}px,${dy * (1 - q) + up}px) scale(${1 + (s - 1) * (1 - q)}) rotate(${-9 * Math.sin(Math.PI * q)}deg)` } })
    run(e, kf, { duration: 420, easing: 'linear', fill: 'backwards' })
    run(chew.current, [{ scale: '0' }, { scale: '1' }], { duration: 130, delay: 330, easing: EASE_UI, fill: 'backwards' }); run(e.firstElementChild, [{ scale: '1' }, { scale: '1.05 .95', offset: 0.35 }, { scale: '1' }], { duration: 240, delay: 400, easing: 'ease-out' })
    root.current.querySelectorAll('[data-in]').forEach((q, i) => run(q, [{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }], { duration: 260, delay: 20 + i * 24, easing: EASE_UI, fill: 'backwards' }))
  }, [!!g]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!clip || clip.kind !== 'video' || reduced()) return undefined; const v = vid.current, go = () => { if (document.hidden || v.closest('[inert]')) v.pause(); else v.play().catch(() => {}) }; go(); document.addEventListener('visibilitychange', go); const t = setInterval(go, 1500); return () => { clearInterval(t); document.removeEventListener('visibilitychange', go) } }, [clip?.id])
  const open = st.known ? low(st.label) : now.holiday && p.hours ? 'holiday, call first' : 'hours not listed', call = r.kind === 'unknown' && telOf(p), way = r.leg.real ? `${r.leg.mins} min ${r.leg.mode}` : p.street || r.leg.dist // the street says where it is, "250 ft from Mayfair" does not
  const few = fewWord(k), why = reason(r, { ...k.ctx, first: null, member: false }, f) || few || (only && r.kind === 'open' ? `The only ${noun(f)} open near you.` : reason(r, k.ctx, f))
  return (
    <div ref={root} className="one on-food" style={paint(id)} data-testid="one" data-key={p.key}>
      <div className="one-col">
        <p className="human text-say one-say" data-in>{goes ? `Go get ${goes} at` : 'Go eat at'}</p>
        <button type="button" className="one-name" onClick={() => openPlace(p)} aria-label={`${p.name}, see the place`}>
          <h1 ref={name} data-in tabIndex={-1} className="display name relative" style={{ fontSize: size, lineHeight: 1.04, marginLeft: `${hang(p.name)}em`, width: b.width + 4 }}>{p.name}{g && <span ref={chew} aria-hidden className="one-chew" style={{ left: g.hole.left, top: g.hole.top, width: g.hole.d, height: g.hole.d }} />}</h1>
        </button>
        <div ref={area} className="one-art">
          {clip && <button type="button" className="one-clip" onClick={() => openPlace(p)} aria-label={`Clip from ${p.name}`}>{clip.kind === 'video' ? <video ref={vid} src={mediaUrl(clip)} poster={coverUrl(clip) || undefined} muted loop playsInline preload="metadata" /> : <img src={mediaUrl(clip)} alt={clip.dish || ''} />}{clip.as_shop && <span className="absolute left-2 top-2 px-2 rounded-full bg-white text-ink text-mini font-bold grid place-items-center" style={{ width: 'auto', height: 24 }}>From the shop</span>}</button>}
          {g && <span ref={art} aria-hidden className="one-food" style={{ left: g.left, top: g.top, width: g.w, height: g.h }}><span className="grid place-items-center w-full h-full"><Food id={id} px={g.px} size={clip ? 'm' : SIZE} eager shadow /></span></span>}
          {!clip && <p className="one-eg" data-in>Example dish</p>}
        </div>
        <div className="one-foot">
          <p data-in className="one-when" data-testid="pick-when">{way}, {open}</p>
          {why && <p data-in className="human one-why" data-testid="pick-why">{why}</p>}
          {spot.far && <p data-in className="mt-1 text-cap font-semibold">You are far from Philly. Showing {spot.label}.</p>}
          {steers.length > 0 && <div data-in className="one-steer" role="group" aria-label="Another one, but">{steers.map(([how, label]) => <button key={how} type="button" className="steer" onClick={() => onNext(how)}>{label}</button>)}</div>}
          <div data-in className="mt-3">{call ? <Bite icon={PhoneGlyph} href={call} sub={p.phone.split(/[;,]/)[0]} onClick={() => onGo(p, true)}>Call first</Bite> : <Bite mins={r.leg.real ? r.leg.mins : undefined} icon={<Icon.Go />} sub={r.leg.real ? r.leg.arrive || undefined : undefined} onClick={() => onGo(p)} aria-label={`Go there: ${p.name}`}>Go there</Bite>}</div>
          <div data-in className="one-links">{call ? <Button variant="text" onClick={() => nav(`/go/${p.key}`)}>Go there</Button> : null}<Button variant="text" onClick={() => onNext(null)}>{nth}</Button><Button variant="text" onClick={() => onAsk(p)}>Ask friends</Button></div>
        </div>
      </div>
      <span className="one-save"><IconButton label={saved ? `Remove ${p.name} from Saved` : `Save ${p.name}`} pressed={saved} onClick={() => toggleSave(p)}><Icon.Save on={saved} size={23} /></IconButton></span>
    </div>)
}
const low = t => t.charAt(0).toLowerCase() + t.slice(1)

// ============================================================ Your three, and everything
const NUM = ['Nothing', 'One', 'Two', 'Three']
function Three({ k, list, all, food, onSkip, onAgain }) {
  const { spot, now } = useApp(), [every, setEvery] = useState(false), [how, setHow] = useState(false), id = food?.cut || 'burger_2', shown = every ? all : list, few = fewWord(k)
  const sub = r => { const st = openState(r.place, now); return reason(r, k.ctx, food) || (st.known ? st.label : now.holiday && r.place.hours ? 'Holiday, call first' : 'Hours not listed') }
  return (
    <div className="three" data-testid="three" style={paint(id)}>
      <div className="three-top on-food"><p className="human text-say">{list.length > 1 ? 'Now pick one.' : 'That was it'}</p><h1 tabIndex={-1} className="display three-word">{list.length > 1 ? `Your ${NUM[list.length]}` : 'Just one'}</h1><span aria-hidden className="three-food"><Food id={id} px={170} eager shadow rotate={8} /></span></div>
      <ul className="three-list">{shown.map(r => <PlaceRow key={r.place.key} place={r.place} sub={sub(r)} />)}</ul>
      <div className="px-5 pb-10 flex flex-col items-start">
        {!every && all.length > list.length && <Button variant="text" onClick={() => setEvery(true)}>Show all {all.length}</Button>}
        <Button variant="text" onClick={onAgain}>Pick another food</Button>
        <Button variant="text" onClick={onSkip}>What I skip</Button>
        <Button variant="text" aria-expanded={how} onClick={() => setHow(v => !v)}>How we pick</Button>
        {how && <p className="mt-1 text-ui text-soft max-w-[330px] fadein" data-testid="how">{howWePick(k.ctx.localFirst)}</p>}
        {(spot.far || few) && <p className="mt-3 text-cap font-semibold">{spot.far ? `You are far from Philly. Showing ${spot.label}.` : few}</p>}
        <OsmCredit className="mt-3" />
      </div>
    </div>)
}

// ============================================================ C. Not just me
function Group({ foods, onDone }) {
  const [no, setNo] = useState([]), eight = foods.slice(0, 8), left = eight.filter(x => !no.includes(x.f.id)).length
  const flip = id => { tick(); setNo(l => (l.includes(id) ? l.filter(x => x !== id) : [...l, id])) }
  return (
    <div className="group on-food" style={paint('burger_2')} data-testid="group"><div className="group-col">
      <p className="human text-say">Pass it around.</p><h1 tabIndex={-1} className="display group-word">Any nos?</h1>
      <p className="mt-1.5 text-ui font-semibold">Tap what you don&#8217;t want tonight.</p>
      <div className="group-grid" role="group" aria-label="Tap the foods somebody does not want">{eight.map(({ f }) => { const off = no.includes(f.id); return (
        <button key={f.id} type="button" className="group-tile" aria-pressed={off} aria-label={`${f.many}, ${off ? 'no' : 'fine'}`} onClick={() => flip(f.id)} style={{ background: toneFor(f.cut)[0], color: toneFor(f.cut)[1], '--plate': toneFor(f.cut)[3] }}>
          <span aria-hidden className="group-plate" /><span aria-hidden className="group-food"><Food id={f.cut} px={104} size="m" eager /></span><span className="group-name display" style={{ fontSize: Math.min(26, Math.floor(110 / ems(f.big))) }}>{f.big}</span></button>) })}</div>
      <div className="group-foot"><Bite disabled={!left} onClick={() => onDone(no)}>{left ? 'Pick from the rest' : 'Leave us one'}</Bite></div>
    </div></div>)
}

// ============================================================ D. Nothing open
function Shut({ k, onAgain, tried, wait }) {
  const { now, phone, spot, isSaved, toggleSave, setSheet, gps } = useApp(), [show, setShow] = useState(false), list = useRef(null), x = useMemo(() => firstOpen(k.all, k.ctx, now, parseHours), [k.all.length, now.mins]) // eslint-disable-line react-hooks/exhaustive-deps
  const night = now.mins >= 1200 || now.mins < 300, dunno = k.all.filter(r => r.kind === 'unknown').slice(0, 20), saved = x && isSaved(x.place), few = fewWord(k), when = x && `${clock(x.at)}${x.day === 0 ? '' : x.day === 1 && now.mins >= 300 ? ' tomorrow' : ` ${DAY[(now.day + x.day) % 7]}`}`
  const dead = k.state === 'error' && !k.all.length, looking = k.state === 'busy' && !tried && (wait || !k.all.length), skips = k.ctx.skip.length > 0, askSkip = () => setSheet({ type: 'skip' }), skipFirst = skips && !tried && !dead && !looking && !k.busy && !x
  const say = looking ? 'Looking near you.' : dead ? 'The map did not answer.' : tried ? 'That was everything open.' : !k.all.length ? 'Nothing on the map here.' : skips && !x && (few || !saying(k)) ? few || 'Nothing near you says that.' : 'Kitchens are closed.', word = looking || dead ? 'Hold on.' : tried ? 'Picky. Good.' : night ? 'Sleep on it.' : !k.all.length ? 'Look wider' : 'Not yet.'
  return (
    <div className="shut on-food" data-testid="shut" style={paint('toast')}><div className="shut-col">
      <p className="human text-say">{say}</p><h1 tabIndex={-1} className="display shut-word" style={{ fontSize: Math.min(116, innerHeight * 0.13, Math.floor((Math.min(innerWidth, 480) - 40) / Math.max(...word.split(' ').map(ems)) * (word.length < 9 ? 0.72 : 1))) }}>{word}</h1>
      <span aria-hidden className="shut-food"><Food id="toast" px={Math.min(300, innerHeight * 0.36)} size={SIZE} eager shadow /></span>
      <div className="shut-foot">
        {tried ? <Bite onClick={onAgain}>Start over</Bite> : dead ? <Bite onClick={k.retry}>Try again</Bite> : looking || k.busy ? <Bite busy>Try again</Bite> : x ? <><p className="one-when mb-3">First one open: {x.place.name}, {when}.</p><Bite icon={<Icon.Save solid />} done={saved} onClick={() => !saved && toggleSave(x.place)}>{saved ? 'Saved' : night || x.day ? 'Save it for the morning' : 'Save it for later'}</Bite></>
          : skipFirst ? <Bite onClick={askSkip}>What I skip</Bite> : spot.real ? <Bite onClick={k.retry}>Try again</Bite> : <Bite icon={<Icon.Pin />} onClick={() => setSheet({ type: 'area' })}>{gps ? 'Pick another area' : `Not in ${phone.area}?`}</Bite>}
        {skips && !skipFirst && <div className="flex justify-center"><Button variant="text" onClick={askSkip}>What I skip</Button></div>}
        {!tried && dunno.length > 0 && <div className="flex justify-center"><Button variant="text" aria-expanded={show} onClick={() => { setShow(v => !v); setTimeout(() => list.current?.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' }), 60) }}>Show what we know</Button></div>}
      </div></div>
      {show && <div ref={list} className="shut-list"><p className="px-5 pt-5 text-ui font-bold">{now.holiday ? 'Holiday hours can differ. Call before you go.' : 'These did not tell us their hours. Call before you go.'}</p><ul className="mt-2">{dunno.map(r => <PlaceRow key={r.place.key} place={r.place} sub={r.place.phone ? r.place.phone.split(/[;,]/)[0] : now.holiday && r.place.hours ? 'Holiday, call first' : 'Hours not listed'} right={telOf(r.place) ? <a className="min-disc" href={telOf(r.place)} aria-label={`Call ${r.place.name}`}>{PhoneGlyph}</a> : null} />)}</ul></div>}
    </div>)
}

// ============================================================ the page
export default function Pick() {
  const app = useApp(), { back, nav, sheet, setSheet, route, log, uid } = app, k = useKitchen(), here = route.page === 'pick'
  const [cur, setCur] = useState(() => { const h = HAND; HAND = null; return h ? { view: 'one', food: h.food, no: h.no, id: 1, first: true } : { view: 'duel', memo: { current: null }, id: 1 } }), [past, setPast] = useState([]), [depth, setDepth] = useState(0), [old, setOld] = useState(null)
  const ctl = useRef(null), n = useRef(1), stage = useRef(null), now = useRef({}); now.current = { cur, past, depth }
  useEffect(() => { count('pick_open') }, [])
  const show = (next, { keep: k2 = true, up = true } = {}) => { const c = now.current.cur; next = { ...next, id: ++n.current, up: up && !reduced() }; if (k2) setPast(l => [...l, { ...c, up: false, from: null }]); setOld(next.up ? c : null); setCur(next); if (c.view === 'duel') setDepth(0) }
  // The phone's Back undoes one tap, then one screen, then leaves. One history entry stands for all of it (router layer).
  const undo = () => { const { past: l, depth: d } = now.current; if (now.current.cur.view === 'duel' && d > 0) { ctl.current?.undo(); return } const p = l.at(-1); if (!p) { back(); return } setPast(l.slice(0, -1)); setOld(null); setCur({ ...p, id: ++n.current, up: false }) }
  const doUndo = useRef(undo); doUndo.current = undo
  const more = past.length > 0 || depth > 0
  useEffect(() => router.onLayerBack(() => doUndo.current()), [])
  useEffect(() => { if (!here || sheet || !more) return undefined; const t = setTimeout(() => router.pushLayer(), router.hasLayer() ? 0 : 140); return () => clearTimeout(t) }, [here, !!sheet, more, past.length, depth]) // eslint-disable-line react-hooks/exhaustive-deps
  // One screen slides up over the other, like on Watch.
  useLayoutEffect(() => {
    const s = stage.current; if (!s) return
    const a = s.querySelector('[data-now]'), z = s.querySelector('[data-old]')
    if (cur.up) { run(a, [{ transform: 'translateY(100%)' }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.32,.72,0,1)' }); const o = run(z, [{ transform: 'none' }, { transform: 'translateY(-100%)' }], { duration: 420, easing: 'cubic-bezier(.32,.72,0,1)', fill: 'forwards' }); if (o) o.onfinish = () => setOld(null); else setOld(null) } else if (reduced() && cur.id > 1) a.animate([{ opacity: 0 }, { opacity: 1 }], 120)
    if (cur.id > 1 && cur.view !== 'duel') a.querySelector('h1')?.focus({ preventScroll: true })
  }, [cur.id]) // eslint-disable-line react-hooks/exhaustive-deps

  // ---- which place. The list is made once per food, so nothing changes under your thumb; what you passed stays passed this evening.
  const ctxOf = c => ({ ...k.ctx, no: c.no || [], passed: new Set([...k.ctx.passed].filter(x => !(c.seen || []).includes(x))) })
  const listOf = c => { const ctx = ctxOf(c); let l = rank(c.food, k.rows, ctx); if (!l.length) l = rank(c.food, k.rows, { ...ctx, passed: new Set() }); return l }
  const settle = c => { const ctx = ctxOf(c), seen = c.seen || [], left = listOf(c).filter(r => !seen.includes(r.place.key)), last = P.byKey(seen.at(-1)); if (!left.length) return null
    if (c.how) { const l = rank(c.food, left, { ...ctx, lastMins: last ? wayMins(k, last) : 99 }, c.how)[0]; if (l) return l } return left[0] }
  const one = c => { const r = settle(c); return r ? { ...c, view: 'one', key: r.place.key } : null }
  const answer = (food, { from = null, no = [] } = {}, opts) => { const c = one({ food, no, seen: [], from }); if (c) { count('pick_show'); show(c, { up: !from, ...opts }) } else show(k.state === 'busy' ? { view: 'shut', wait: true, food, no } : { view: 'shut', tried: true }, opts) } // still looking: wait for the map with this answer, never ask the same again
  // Opened with a food already chosen on another screen.
  useEffect(() => { if (cur.view === 'one' && !cur.key && (k.rows.length || !k.busy)) { const c = one({ ...cur, seen: [] }); if (!c && k.state === 'busy') { if (!cur.wait) setCur({ ...cur, wait: true }); return } count('pick_show'); setCur(c ? { ...c, id: cur.id } : { view: 'shut', id: cur.id }) } }) // eslint-disable-line react-hooks/exhaustive-deps
  const next = how => {
    const c = now.current.cur, seen = [...(c.seen || []), c.key]; count('pick_pass'); tick()
    if (how === 'not') { passPlace(c.key); show({ view: 'duel', memo: { current: null }, begin: start([c.food.id], 2) }); return }
    passPlace(c.key); const x = seen.length < 3 ? one({ ...c, seen, how, from: null }) : null
    if (x) { count('pick_show'); show(x) } else show({ view: 'three', food: c.food, no: c.no, seen })
  }
  const go = (p, called) => { const c = now.current.cur; count('pick_go'); log('pick_go', p); if (c.food) saveTaste(uid, learn(loadTaste(uid), c.food.id, 1, Date.now())); if (!called) nav(`/go/${p.key}`) }
  const empty = () => {
    if (cur.view !== 'duel') return
    const quiet = { keep: false, up: false }, out = cur.begin?.out
    if (out) { if (out.length) answer(k.foods.find(x => !out.includes(x.f.id))?.f || null, { no: out }, quiet); else show({ view: 'shut', tried: true }, quiet); return } // "Something else" with one food or none left: take it, never two blank halves
    if (past.length) return; if (k.rows.length) answer(k.foods[0]?.f || null, {}, quiet); else { count('pick_none'); show({ view: 'shut' }, quiet) }
  }
  const again = () => { setPast([]); setDepth(0); show({ view: 'duel', memo: { current: null } }, { keep: false }) }

  const skipKey = k.ctx.skip.join(), skipWas = useRef(skipKey)
  useEffect(() => { if (skipWas.current !== skipKey) { skipWas.current = skipKey; if (!sheet) again(); else skipWas.current = '?' } }, [skipKey, !!sheet]) // what you skip changed: ask again, with what is left
  useEffect(() => {
    if (cur.view !== 'shut' || cur.tried) return
    if (!cur.wait) { if (k.rows.length) again(); return } // another area, or the map came back
    const c = one({ food: cur.food, no: cur.no, seen: [] })
    if (c) { count('pick_show'); setCur({ ...c, id: cur.id }) } else if (k.state !== 'busy') setCur({ view: 'shut', tried: k.rows.length > 0, id: cur.id })
  })
  const known = key => k.all.some(z => z.place.key === key), lost = cur.view === 'one' ? !!cur.key && !known(cur.key) : cur.view === 'three' && !stillThere(cur.seen, k.all).length
  useEffect(() => { if (here && !sheet && lost) again() }, [here, !!sheet, lost]) // eslint-disable-line react-hooks/exhaustive-deps -- you moved, or the place is gone: ask again where you are now

  const draw = (c, live) => {
    if (c.view === 'duel') return <DuelView k={k} title memo={c.memo} begin={c.begin} ctl={live ? ctl : undefined} onDepth={live ? setDepth : undefined} foot={14} onEmpty={live ? empty : undefined} onDone={(food, o) => answer(food, o)} />
    if (c.view === 'one' && c.key) {
      const l = listOf({ ...c, seen: [] }), r = l.find(z => z.place.key === c.key) || k.all.find(z => z.place.key === c.key); if (!r) return null
      const seen = c.seen || [], left = l.filter(z => z.place.key !== c.key && !seen.includes(z.place.key)), first = rank(c.food, k.rows, { ...ctxOf(c), passed: new Set() }).sort((a, b) => a.mi - b.mi)[0], only = !!c.food && k.state === 'ok' && onlyOpen(c.food, c.key, k.all, k.ctx, app.now), kk = { ...k, ctx: { ...k.ctx, first: k.state === 'ok' ? first?.place.key : null } }, mine = kk.ctx.extra(c.key)
      const steers = !seen.length ? [] : [left.some(z => wayMins(k, z.place) < wayMins(k, r.place)) && ['closer', 'Closer'], uid && mine.visits > 0 && left.some(z => !k.ctx.extra(z.place.key).visits) && ['new', 'Somewhere new'], c.food && k.foods.length > 2 && ['not', `Not ${low(c.food.id === 'chinese' ? 'Chinese' : c.food.big)}`], left.filter(z => k.ctx.extra(z.place.key).paid).length >= 3 && ['cheaper', 'Cheaper']].filter(Boolean)
      return <One k={kk} r={r} food={c.food} no={c.no || []} from={c.from} only={only} steers={steers} nth={left.length && seen.length < 2 ? 'Another one' : seen.length ? 'See them together' : 'Something else'} onNext={h => (!left.length && !seen.length ? show({ view: 'duel', memo: { current: null }, begin: start(c.food ? [c.food.id] : []) }) : next(h))} onAsk={p => setSheet({ type: 'share', what: 'ask', place: p })} onGo={go} />
    }
    if (c.view === 'one' && c.wait) return <Shut k={k} wait onAgain={again} />
    if (c.view === 'three') { const ctx = { ...k.ctx, no: c.no || [], passed: new Set() }, ranked = rank(c.food, k.rows, ctx), list = stillThere(c.seen, k.all), all = [...list.filter(z => !ranked.some(r => r.place.key === z.place.key)), ...ranked], first = [...all].sort((a, b) => a.mi - b.mi)[0]; return <Three k={{ ...k, ctx: { ...k.ctx, first: k.state === 'ok' ? first?.place.key : null } }} food={c.food} list={list} all={all} onSkip={() => setSheet({ type: 'skip' })} onAgain={again} /> }
    if (c.view === 'group') return <Group foods={k.foods} onDone={no => { count('group_pick'); answer(null, { no }) }} />
    if (c.view === 'shut') return <Shut k={k} tried={c.tried} wait={c.wait} onAgain={again} />
    return null
  }
  const memoFood = cur.view === 'duel' ? null : cur.view === 'three' ? cur.food?.cut || 'burger_2' : null
  useBar(memoFood ? toneFor(memoFood)[0] : undefined)
  return (
    <div className="pick" data-testid="pick" ref={stage}>
      {old && <div key={old.id} data-old inert aria-hidden className="pick-card">{draw(old, false)}</div>}
      <div key={cur.id} data-now className="pick-card">{draw(cur, true)}</div>
      <div className="pick-top"><IconButton label="Close" onClick={back}><Icon.Close size={22} /></IconButton>
        {cur.view === 'duel' && depth === 0 && k.foods.length > 3 && <button type="button" className="pick-us" onClick={() => show({ view: 'group' })}>Not just me</button>}</div>
    </div>)
}
const wayMins = (k, p) => { const r = k.all.find(x => x.place.key === p.key); return !r ? 99 : r.leg.mode === 'drive' ? 30 + r.leg.mins : r.leg.mins }
