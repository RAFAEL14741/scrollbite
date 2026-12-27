// parts.jsx — what a plan is made of: food that gets bitten when you would eat it, bands of food colour, and the moment it is settled.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useApp } from '../store'
import { fileUrl } from '../db'
import { cutOf, shape, toneFor, TONES } from '../cuts'
import { openState } from '../hours'
import { reduced } from '../fx'
import { run, EASE } from '../motion'
import { ems, fitName, hang } from '../fit'
import { breakName } from '../Place'
import { Avatar, Food, Icon, toneOf } from '../ui'
import { phl, timeOf } from './words'

export const coverOf = o => fileUrl('clips', o.poster_path || (o.media === 'image' ? o.media_path : null))
/** A colour for every option, never the same one twice on a page. */
export function tonesFor(options) {
  const free = ['orange', 'red', 'salmon', 'purple', 'butter', 'steak', 'coffee'], used = new Set()
  return options.map(o => { const own = Object.keys(TONES).find(k => TONES[k] === toneFor(cutOf(o.place).id)), t = !used.has(own) ? own : free.find(k => !used.has(k)); used.add(t); return TONES[t] })
}
export const paint = ([a, on, t, c]) => ({ '--color-gold': a, '--color-on-gold': on, '--color-accent': t, '--color-circle': c })
/** Open at the time they want to eat? { ok: true | false | null, text }. null = we do not know, and say so. */
export function openThen(o, at) {
  if (o.place?.demo) return { ok: true, text: 'Made up place' }
  if (o.place?.gone && !o.place.away) return { ok: false, text: 'Closed for good' }
  const st = openState({ ...o.place, shut: null }, phl(at)); if (!st.known) return o.open_at === false ? { ok: false, text: `Closed at ${timeOf(at)}` } : { ok: o.open_at ?? null, text: st.holiday ? 'Holiday, call first' : 'Hours not listed' }
  return st.open ? { ok: true, text: st.label } : { ok: false, text: `Closed at ${timeOf(at)}` }
}

/** The food of a place, or a round photo when somebody filmed there. bit = a mouthful is gone from it. */
export function Dish({ o, px, bit, big, className = '', style }) {
  const cover = coverOf(o), [bad, setBad] = useState(false), id = cutOf(o.place).id, [w, h] = shape(id), k = px / Math.max(w, h), photo = cover && !bad, W = photo ? px : Math.round(w * k), H = photo ? px : Math.round(h * k), el = useRef(null), was = useRef(bit)
  useLayoutEffect(() => { if (bit === was.current) return; was.current = bit; if (bit) run(el.current, [{ scale: '1', rotate: '0deg' }, { scale: '.9 1.04', rotate: '5deg', offset: 0.28 }, { scale: '1.05 .97', rotate: '-2deg', offset: 0.6 }, { scale: '1', rotate: '0deg' }], { duration: 380, easing: 'ease-out', id: 'chomp' }) }, [bit])
  return (
    <span ref={el} aria-hidden className={`pl-dish ${photo ? 'pl-photo' : ''} ${className}`} style={{ width: W, height: H, ...style }}>
      <span className="pl-teeth" data-bit={bit ? '' : undefined} style={{ '--w': `${Math.min(W, H)}px` }}>{photo ? <img src={cover} alt="" draggable={false} onError={() => setBad(true)} /> : <Food id={id} px={px} size={big ? 'l' : 'm'} eager />}</span>
    </span>)
}
export const Letter = ({ name, size = 30 }) => <span className="pl-letter"><Avatar name={name} color={toneOf(name)} size={size} /></span>
/** People as letters, side by side. */
export const Letters = ({ names, size = 30, max = 6 }) => <span className="flex">{names.slice(0, max).map((n, i) => <span key={n + i} style={{ marginLeft: i ? -size * 0.24 : 0 }}><Letter name={n} size={size} /></span>)}</span>

/** The biggest size at which a name stands in a box, on as many lines as that takes (three at most). */
function nameIn(name, w, h) { const long = Math.max(...name.split(/\s+/).map(ems)); for (let s = 46; s > 17; s--) { const n = long * s <= w ? breakName(name, s, w).lines.length : 9; if (n <= 3 && n * s * 1.05 <= h) return s } return 17 }
/** One place you can say yes to: the whole band is the button. n = how many would go (null while you have not voted), names = who. */
export function Band({ o, tone, on, n, names = [], who, at, onTap, disabled, h, me }) { // h = how high it is: the name and the food take what there is
  const name = o.place.name, st = openThen(o, at), px = Math.round(Math.min(230, h * 1.2)), wide = me - 84 - px * 0.78, size = nameIn(name, wide, h - (h > 150 ? 52 : 32))
  return (
    <button type="button" className="pl-band on-food" data-k={o.place_id} data-on={on || undefined} style={paint(tone)} aria-pressed={!!on} disabled={disabled} onClick={onTap}
      aria-label={`${name}. ${st.text}.${o.street ? ` ${o.street}.` : ''}${n === null ? '' : ` ${n === 1 ? '1 person' : `${n} people`} would go${names.length ? `: ${names.join(', ')}` : ''}.`}`}>
      <span className="pl-tick" data-n={n === null ? undefined : ''}>{n === null ? <Icon.Check size={26} /> : <span className="mins" key={n}>{n}</span>}</span>
      <span className="pl-text"><span className="display name block" style={{ fontSize: size, lineHeight: 1.05, maxWidth: wide }}>{name}</span>
        <span className="pl-sub">{names.length ? who : <>{st.text}{o.street && h > 150 && <span className="block font-semibold">{o.street}</span>}</>}</span></span>
      <span className="pl-side" style={{ right: -Math.round(px * 0.2) }}><Dish o={o} px={px} bit={on} /></span>
    </button>)
}

/** A giant name with a piece bitten out of its last letter, and the food against it: it may touch the letters, never hide their feet. from = where the food was a moment ago (the vote), then it flies. */
export function Giant({ o, W, from, human, onOpen }) {
  const p = o.place, size = fitName(p.name, W - 40, typeof innerHeight === 'number' && innerHeight < 640 ? 60 : 92, 3), b = breakName(p.name, size, W - 40), area = useRef(null), name = useRef(null), art = useRef(null), chew = useRef(null), [g, setG] = useState(null), photo = !!coverOf(o), id = cutOf(p).id
  useLayoutEffect(() => {
    const put = () => {
      const a = area.current, t = name.current?.firstChild; if (!a || !t) return
      const box = a.getBoundingClientRect(), z = document.createRange(), len = t.textContent.trimEnd().length; z.setStart(t, len - 1); z.setEnd(t, len); const l = z.getBoundingClientRect(), n = name.current.getBoundingClientRect()
      const [sw, sh] = photo ? [1, 1] : shape(id), px = Math.round(Math.min(box.width * 0.94, photo ? box.height + size * 0.1 : (box.height + size * 0.04) * Math.max(1, sw / sh), 400)), w = Math.round(px * Math.min(1, sw / sh)), h = Math.round(px * Math.min(1, sh / sw)), beside = l.right - box.left < box.width - w * 0.92
      setG({ px, left: Math.round(box.width - w * 0.9), top: Math.round(Math.min(-size * (beside ? 0.7 : 0.04), box.height - h)), hole: /[LZE2]$/i.test(t.textContent.trim()) ? { left: l.right - n.left - size * 0.12, top: l.bottom - n.top - size * 0.22, d: Math.round(size * 0.3) } : { left: l.right - n.left - size * 0.25, top: l.bottom - n.top - size * 0.35, d: Math.round(size * 0.56) } }) // an L without its foot would be an I
    }
    put(); document.fonts?.ready.then(put); const ro = new ResizeObserver(put); ro.observe(area.current); return () => ro.disconnect()
  }, [p.key, size, id, photo])
  useLayoutEffect(() => {
    if (!g || reduced() || art.current?.dataset.flown) return; const e = art.current; e.dataset.flown = '1'
    const to = e.getBoundingClientRect(), a = from || { left: to.left + to.width * 0.8, top: to.top + to.height * 0.1, width: to.width * 0.8, height: to.height * 0.8 }, s = a.width / to.width, dx = a.left + a.width / 2 - (to.left + to.width / 2), dy = a.top + a.height / 2 - (to.top + to.height / 2), N = 16
    run(e, Array.from({ length: N + 1 }, (_, i) => { const q = 1 - (1 - i / N) ** 3; return { transform: `translate(${dx * (1 - q)}px,${dy * (1 - q) - Math.sin(Math.PI * q) * 34}px) scale(${1 + (s - 1) * (1 - q)}) rotate(${-10 * Math.sin(Math.PI * q)}deg)` } }), { duration: 520, delay: from ? 60 : 0, easing: 'linear', fill: 'backwards', id: 'fly' })
    run(chew.current, [{ scale: '0' }, { scale: '1' }], { duration: 130, delay: from ? 470 : 400, easing: EASE.out, fill: 'backwards', id: 'chew' })
  }, [!!g]) // eslint-disable-line react-hooks/exhaustive-deps
  return <>
    {human && <p className="human text-say" data-in>{human}</p>}
    <button type="button" className="pl-name" onClick={onOpen} aria-label={`${p.name}, see the place`}><h1 ref={name} tabIndex={-1} data-in className="display name relative" style={{ fontSize: size, lineHeight: 1.04, marginLeft: `${hang(p.name)}em`, width: b.width + 4 }}>{p.name}{g && <span ref={chew} aria-hidden className="one-chew" style={{ left: g.hole.left, top: g.hole.top, width: g.hole.d, height: g.hole.d }} />}</h1></button>
    <div ref={area} className="pl-art">{g && <span ref={art} aria-hidden className="absolute" style={{ left: g.left, top: g.top }}><Dish o={o} px={g.px} big /></span>}</div></>
}
/** Things that slide: when the order or the height of the bands changes, each one travels from where it was. */
export function useFlip(ref, key) {
  const old = useRef(null)
  useLayoutEffect(() => {
    const els = [...(ref.current?.children || [])], at = new Map(els.map(e => [e.dataset.k, e.offsetTop])), was = old.current; old.current = at; if (!was) return
    els.forEach(e => { const d = (was.get(e.dataset.k) ?? at.get(e.dataset.k)) - at.get(e.dataset.k); if (Math.abs(d) > 1) run(e, [{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 420, easing: EASE.drawer, id: 'flip' }) })
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
}
/** Runs f now and again every ms, only while the page is on the screen. go() = right now. */
export function useAgain(f, ms) {
  const fn = useRef(f), { route } = useApp(); fn.current = f
  useEffect(() => {
    if (!ms) return undefined; let t = null, on = true
    const go = () => { clearTimeout(t); if (!on || document.hidden) return; Promise.resolve(fn.current()).finally(() => { if (on) t = setTimeout(go, ms) }) }, see = () => (document.hidden ? clearTimeout(t) : go())
    t = setTimeout(go, ms); document.addEventListener('visibilitychange', see); addEventListener('online', see); return () => { on = false; clearTimeout(t); document.removeEventListener('visibilitychange', see); removeEventListener('online', see) }
  }, [ms, route.path])
}
