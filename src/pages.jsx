// pages.jsx — the larger half of the parts: what pages and sheets are made of. Watch does not need them, so they load after the first clip.
// Import everything from './ui' as always; this file is only where the code lives.
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { useApp } from './store'
import { shape } from './cuts'
import { ems, hang, useFrame } from './fit'
import { reduced, springTo, rubber, velocity, impact, success } from './fx'
import { turn, EASE, useDone } from './motion'
import * as router from './router'
import { useLayout } from './layout'
import { Icon, IconButton, BackBtn, CloseBtn, Bite, BigName, Food, Bone, toneOfFood, useBar } from './kit'

/** The top row of every page: 56 high, a 44px round button 8px under the safe area. ONE place for Back and Close in the whole app.
 *  onBack or onClose. light = on a food colour or a photo (white circle at x16); without it the bare glyph stands on the page edge (x20).
 *  title = small and centred, right = one or two nodes (a 44px button). sticky = stays while you scroll. */
export function TopBar({ onBack, onClose, light, title, right, sticky, float, className = '' }) {
  const Btn = onClose ? CloseBtn : BackBtn
  return (
    <div className={`${float ? 'absolute inset-x-0 top-0' : sticky ? 'sticky top-0' : 'relative'} z-20 pt-[env(safe-area-inset-top)] ${className}`} data-topbar>
      <div className={`h-[var(--barh)] pr-4 flex items-center justify-between gap-3 ${light ? 'pl-4' : 'pl-2.5'}`}>
        {onClose || onBack ? <Btn light={light} onClick={onClose || onBack} /> : <span />}{title && <span className="min-w-0 flex-1 text-center text-t4 font-bold truncate">{title}</span>}{right ? <span className="flex items-center gap-2">{right}</span> : title ? <span className="w-11" /> : null}
      </div></div>)
}
/** A quiet page: Settings, Terms, Edit, Take it down. A block of colour with the top row and a 54px title (human = one spoken line over it),
 *  then white. tone = a cut-out id or a tone() style for the colour, butter without it. food = { id, px } in the corner. foot = stays at the bottom. */
export function Page({ title, human, sub, onBack, onClose, right, food, tone, foot, testid, children, className = '' }) {
  const look = !tone ? toneOfFood('icetea') : typeof tone === 'string' ? toneOfFood(tone) : tone, f = useFrame(), wide = useLayout() === 'wide'
  useBar(look['--color-gold'])
  return (
    <div className={`min-h-full flex flex-col bg-surface ${className}`} data-testid={testid}>
      <header className="on-food relative overflow-clip" style={look}>
        <TopBar light onBack={onBack} onClose={onClose} right={right} />
        <div className="relative z-10 px-5 pt-1 pb-5 wide:mx-auto wide:w-full wide:max-w-[600px]">{human && <p className="human text-say2 mb-0.5">{human}</p>}<BigName name={title} max={54} lines={2} width={Math.min(f, 480) - 40 - (food ? (food.px || 150) * 0.62 : 0)} />{sub && <p className="mt-2 text-ui font-semibold max-w-[320px]">{sub}</p>}</div>
        {food && !wide && <Food id={food.id} px={food.px || 150} eager shadow rotate={food.rotate ?? 8} className="absolute -right-9 -bottom-6" />}
      </header>
      <div className="relative flex-1 pb-[max(28px,env(safe-area-inset-bottom))] wide:mx-auto wide:w-full wide:max-w-[600px]" data-plate style={look}>{children}</div>
      {foot && <div className="sticky bottom-0 z-10 bg-surface px-5 pt-3 pb-[max(16px,env(safe-area-inset-bottom))]">{foot}</div>}
    </div>)
}
/** on = picked: ink with a check before the word. */
export function Chip({ on, children, icon, className = '', ...p }) {
  return <button type="button" aria-pressed={!!on} className={`chip ${className}`} {...p}>{on ? <Icon.Check size={14} /> : icon}{children}</button>
}
/** Two equal big choices: options = [{ id, label, icon, onClick }]. */
export const BigChoice = ({ options, className = '' }) => <div className={`grid grid-cols-2 gap-5 pr-2 ${className}`}>{options.map(o => <button key={o.id || o.label} type="button" className="choice" onClick={o.onClick} disabled={o.disabled} aria-label={o.label}><span className="choice-body"><span className="[overflow-wrap:anywhere]">{o.label}</span></span><span className="choice-disc" aria-hidden>{o.icon}</span></button>)}</div>
/** Two-way switch (walk or drive). options = [[id, label, icon]]. */
export function Segmented({ options, value, onChange, label }) {
  const i = Math.max(0, options.findIndex(o => o[0] === value))
  return (
    <div role="group" aria-label={label} className="relative min-h-[52px] rounded-md bg-raised p-1 flex overflow-clip">
      <span aria-hidden className="slide absolute top-1 bottom-1 left-1 rounded-[14px] bg-white shadow-float" style={{ width: `calc((100% - 8px) / ${options.length})`, translate: `${i * 100}% 0` }} />
      {options.map(([id, l, ic]) => <button key={id} type="button" aria-pressed={id === value} onClick={() => onChange(id)} className={`relative flex-1 min-h-11 px-1 flex items-center justify-center gap-2 text-[15px] font-bold ${id === value ? 'text-ink' : 'text-muted'}`}>{ic}{l}</button>)}
    </div>)
}
/** Tabs inside a page: big words, a bar in the food colour slides behind the foot of the one you are on. */
export function Seg({ tabs, value, onChange }) {
  const box = useRef(null), [bar, setBar] = useState(null), names = tabs.map(t => t[1]).join()
  useLayoutEffect(() => {
    const put = () => { const el = box.current?.querySelector('[aria-selected=true] > span'); if (el) setBar([el.parentElement.offsetLeft + el.offsetLeft, el.offsetWidth]) }
    put(); document.fonts?.ready.then(put); addEventListener('resize', put); return () => removeEventListener('resize', put)
  }, [value, names])
  return (
    <div className="overflow-x-auto hide-scroll"><div ref={box} className="relative flex w-max gap-6 px-5" role="tablist">
      {bar && <span aria-hidden className="slide absolute left-0 h-2 bg-gold pointer-events-none" style={{ top: 28, width: bar[1] + 6, translate: `${bar[0] - 3}px 0` }} />}
      {tabs.map(([id, label]) => <button key={id} role="tab" aria-selected={value === id} onClick={e => { e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' }); onChange(id) }} className={`relative h-12 min-w-11 text-left display text-t3 ${value === id ? 'text-ink' : 'text-muted'}`}><span className="inline-block">{label}</span></button>)}
    </div></div>)
}

/** On or off, a whole row. Under the drawing sits a real iPhone switch: a finger on it gives the phone's own small tick, the only one Safari still has. */
export const Switch = ({ on, onChange, label, hint, disabled, className = '' }) => (
  <label className={`row-press relative w-full flex items-center gap-4 py-2 text-left min-h-[60px] ${disabled ? 'opacity-50' : ''} ${className}`}>
    <span className="flex-1 min-w-0"><span className="block text-t4 font-semibold">{label}</span>{hint && <span className="block mt-0.5 text-cap text-muted">{hint}</span>}</span>
    <span aria-hidden className={`relative shrink-0 w-[52px] h-8 rounded-full transition-colors duration-200 ${on ? 'bg-ink' : 'bg-line'}`}><span className="knob absolute top-1 left-1 w-6 h-6 rounded-full bg-white" style={{ translate: on ? '20px 0' : '0 0' }} /></span>
    <input type="checkbox" role="switch" switch="" className="real-switch" aria-checked={!!on} checked={!!on} disabled={disabled} aria-label={label} onChange={e => onChange(e.target.checked)} />
  </label>)

// ============================================================ fields
/** One field with its label above. hint = small line under it, error = what is wrong, in words. end = a node inside, at the right. */
export function Field({ label, hint, error, end, className = '', ...p }) {
  const id = useId(), note = error || hint
  return (
    <div className={className}><label htmlFor={id} className="eyebrow block">{label}</label>
      <span className="relative block mt-1.5"><input id={id} aria-invalid={!!error || undefined} aria-describedby={note ? id + 'n' : undefined} className={`field w-full px-4 outline-none ${end ? 'pr-14' : ''}`} {...p} />{end && <span className="absolute right-1.5 inset-y-0 grid place-items-center">{end}</span>}</span>
      {note && <p id={id + 'n'} role={error ? 'alert' : undefined} className={`mt-1.5 ${error ? 'text-ui font-semibold text-danger' : 'text-cap text-muted'}`}>{note}</p>}</div>)
}
/** Search box. float = on a colour block (shadow, no outline). onChange gets the text. */
export function SearchField({ value, onChange, label, placeholder = label, float, clearLabel = 'Clear search', className = '', ...p }) {
  return (
    <label className={`field ${float ? 'field-float' : ''} flex items-center gap-2.5 pl-4 pr-1.5 ${className}`}>
      <Icon.Search size={21} className="text-soft shrink-0" />
      <input value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} aria-label={label} enterKeyHint="search" autoCorrect="off" onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()} className="flex-1 min-w-0 h-11 bg-transparent outline-none text-ellipsis" {...p} />
      {value && <IconButton variant="plain" label={clearLabel} onClick={() => onChange('')}><Icon.Close size={18} /></IconButton>}
    </label>)
}
export const Stars = ({ n, size = 16 }) => <span className="inline-flex gap-0.5" aria-label={`${n} out of 5 stars`} role="img">{[1, 2, 3, 4, 5].map(i => <Icon.Star key={i} size={size} on={i <= n} />)}</span>
/** Five stars to tap. Arrow keys work too. */
export function RatingInput({ value = 0, onChange, disabled, label = 'Your rating', size = 40, className = '' }) {
  const box = useRef(null)
  const key = e => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (!d) return; e.preventDefault(); const n = Math.max(1, Math.min(5, value + d)); onChange(n); box.current?.children[n - 1]?.focus() }
  return <div ref={box} role="radiogroup" aria-label={label} aria-disabled={disabled || undefined} onKeyDown={disabled ? undefined : key} className={`flex justify-between max-w-[300px] mx-auto ${disabled ? 'opacity-60' : ''} ${className}`}>{[1, 2, 3, 4, 5].map(n => <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} disabled={disabled} tabIndex={n === (value || 1) ? 0 : -1} onClick={() => onChange(n)} className="w-14 h-14 min-w-11 shrink grid place-items-center"><Icon.Star key={n <= value ? 'y' : 'n'} size={size} on={n <= value} className={n <= value ? 'pop' : ''} /></button>)}</div>
}


/** A name on a label that sticks to the left edge of a photo or the screen. */
export const Sign = ({ children, className = '', ...p }) => <span className={`sign ${className}`} {...p}>{children}</span>

export function PlaceName({ place, as: T = 'h1', size = 'lg', className = '' }) {
  const S = { xl: 'text-[36px] leading-[38px]', lg: 'text-t1', md: 'text-t2', sm: 'text-t4' }
  return <T className={`display name m-0 text-ink ${S[size]} ${className}`}>{place.name}</T>
}

export const OsmCredit = ({ className = '' }) => <p className={`text-mini text-muted ${className}`}>Places from <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="inline-flex items-center min-h-11 underline underline-offset-2">© OpenStreetMap contributors</a></p>


// ============================================================ sheets
// Bottom sheet: opens on the drawer curve, follows the finger, snaps or closes by where a flick would land.
// Traps focus (Tab wraps inside), Escape closes, the phone's Back button closes it (router layer), and the app behind
// it is inert (the shell sets `inert` while a sheet is open). Open one with setSheet({ type, ...props }).
// cut = a cut-out id: food that sits on the top right corner. The outer box moves and never clips, the inner one scrolls.
let LAST = null // height of the sheet that closed in this very moment: the next one starts from there, and the dark behind it never blinks
export function Sheet({ title, onClose, children, label, cut }) {
  const id = useId(), box = useRef(null), dim = useRef(null), xb = useRef(null), root = useRef(null), late = useRef(0)
  const [soon] = useState(() => document.querySelector('[data-testid=soon-sheet] [role=dialog]')?.offsetHeight) // the stand-in that was here until this file came (later.jsx)
  const dlg = useLayout() === 'wide' // tablet / desktop: a centred dialog that fades and lifts 36px instead of a bottom sheet
  const OFF = () => (dlg ? 36 : H()), born = useRef(performance.now())
  const closeRef = useRef(onClose), anim = useRef(null), yRef = useRef(0), st = useRef(null), closing = useRef(false)
  useLayoutEffect(() => { closeRef.current = onClose })
  const H = () => (box.current?.offsetHeight || 600) + (cut ? 60 : 0) // the food on top has to leave too
  const draw = y => {
    yRef.current = y
    const h = OFF(), el = box.current; if (!el) return
    el.style.transform = `translate3d(0,${y}px,0)`
    if (dlg) el.style.opacity = String(Math.max(0, Math.min(1, 1 - y / h)))
    if (dim.current) dim.current.style.opacity = String(Math.max(0, Math.min(1, 1 - y / h)))
  }
  const go = (to, v0, bounce, done) => { anim.current?.cancel(); anim.current = springTo(yRef.current, to, { v0, duration: 0.45, bounce }, (x, end) => { draw(x); if (end) done?.() }) }
  // Open / close without a finger: WAAPI on the drawer curve (compositor). Finger releases keep the JS spring.
  const glide = (to, done) => {
    anim.current?.cancel()
    const el = box.current, d = dim.current; if (!el) return
    if (reduced()) { draw(to); done?.(); return }
    const from = yRef.current, h = OFF(), op = y => String(Math.max(0, Math.min(1, 1 - y / h)))
    const o = { duration: to === 0 ? 420 : 240, easing: to === 0 ? EASE.drawer : 'cubic-bezier(.3,0,.8,.15)' }
    draw(to)
    const a = el.animate([{ transform: `translate3d(0,${from}px,0)`, ...(dlg ? { opacity: op(from) } : {}) }, { transform: `translate3d(0,${to}px,0)`, ...(dlg ? { opacity: op(to) } : {}) }], o)
    const b = d?.animate([{ opacity: op(from) }, { opacity: op(to) }], o)
    a.onfinish = () => done?.()
    anim.current = { cancel() { if (a.playState !== 'running') return; let y = to; try { y = new DOMMatrix(getComputedStyle(el).transform).m42 } catch { /* detached */ } a.cancel(); b?.cancel(); draw(y) } }
  }
  // Leaving: from here on the app under it listens again, so the next tap is not lost. Whatever happens to the animation, it does leave (gone).
  const app = useApp(), appRef = useRef(app); appRef.current = app
  const under = on => { const b = root.current?.closest('[data-content]')?.firstElementChild; if (b && !document.querySelector('.try-front')) b.inert = on; if (root.current) { root.current.style.pointerEvents = on ? '' : 'none'; box.current.style.pointerEvents = 'auto' } }
  const close = (v0 = 0, now) => {
    if (closing.current) return; closing.current = true; st.current = null; const mine = appRef.current.sheet; let left = false
    const gone = () => { if (left) return; left = true; clearTimeout(late.current)
      if (mine && appRef.current.sheet && appRef.current.sheet !== mine) { closing.current = false; under(true); glide(0); return } // a tap asked for this sheet again while it left
      closeRef.current() }
    late.current = setTimeout(gone, 700)
    if (now) { gone(); return }
    under(false)
    turn(xb.current?.firstElementChild, 90, 280)
    if (reduced()) { gone(); return }
    if (v0 && !dlg) go(H() + 8, v0, 0, gone)
    else glide(dlg ? OFF() : H() + 8, gone)
  }
  useLayoutEffect(() => {
    const prev = soon ? { h: soon } : LAST && performance.now() - LAST.at < 120 ? LAST : null, el = box.current
    if (prev && !dlg && !reduced()) {
      const d = el.offsetHeight - prev.h; draw(0) // taller: it rises the missing part. Shorter: it sinks to its size, white under it meanwhile
      el.animate([{ transform: `translate3d(0,${d}px,0)` }, { transform: 'none' }], { duration: 260, easing: EASE.drawer, id: 'sheet-swap' })
      ;[...el.children].forEach(c => c.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 140, easing: 'ease-out', fill: 'backwards' }))
    } else { draw(OFF()); glide(0) }
    if (appRef.current.sheet) under(true) // the one before it may have let go already
    document.documentElement.dataset.sheet = '1'
    return () => { LAST = closing.current ? null : { h: el.offsetHeight, at: performance.now() }; delete document.documentElement.dataset.sheet }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const prev = document.activeElement
    box.current?.focus({ preventScroll: true })
    const h = e => {
      if (e.key === 'Escape') { e.stopPropagation(); close(); return }
      if (e.key !== 'Tab' || !box.current) return
      const f = [...box.current.querySelectorAll('button,a[href],input,textarea,select,[tabindex]:not([tabindex="-1"])')].filter(x => !x.disabled && x.offsetParent !== null)
      if (!f.length) { e.preventDefault(); return }
      const first = f[0], last = f[f.length - 1]
      if (e.shiftKey && (document.activeElement === first || document.activeElement === box.current)) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
    }
    window.addEventListener('keydown', h)
    const off = router.onLayerBack(seen => close(0, seen))
    return () => { window.removeEventListener('keydown', h); off(); clearTimeout(late.current); anim.current?.cancel(); prev?.focus?.() }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // What is in it got shorter or taller (a report sent, a row gone): the edge travels there, it never jumps.
  useLayoutEffect(() => {
    const el = box.current; if (!el || dlg || typeof ResizeObserver === 'undefined') return undefined
    let h = el.offsetHeight
    const o = new ResizeObserver(() => { const n = el.offsetHeight, d = n - h; h = n; if (Math.abs(d) < 24 || st.current || closing.current || yRef.current || reduced() || performance.now() - born.current < 300 || el.contains(document.activeElement?.closest?.('input,textarea') || null)) return; el.animate([{ transform: `translate3d(0,${d}px,0)` }, { transform: 'none' }], { duration: 260, easing: EASE.drawer, id: 'sheet-size' }) })
    o.observe(el); return () => o.disconnect()
  }, [dlg])
  const down = e => {
    if (dlg || closing.current || e.target.closest('button,a,input,textarea')) return
    anim.current?.cancel()
    st.current = { y0: e.clientY, base: yRef.current, s: [[performance.now(), e.clientY]] }
    e.currentTarget.setPointerCapture?.(e.pointerId)
  }
  const move = e => {
    const g = st.current; if (!g) return
    g.s.push([performance.now(), e.clientY]); if (g.s.length > 12) g.s.shift()
    let y = g.base + (e.clientY - g.y0)
    if (y < 0) y = -rubber(-y, H())
    draw(y)
  }
  const up = () => {
    const g = st.current; if (!g) return; st.current = null
    const v = velocity(g.s), y = yRef.current, h = H()
    const med = h > innerHeight * 0.62 ? h - innerHeight * 0.5 : null
    const stops = med ? [0, med, h] : [0, h]
    const proj = y + v * 99 // lambda .99 projection (MOTION-SPEC 1.5)
    let to = stops.reduce((a, b) => (Math.abs(b - proj) < Math.abs(a - proj) ? b : a))
    if (v > 0.11 && y > 30) to = h
    if (to === h) { impact(); close(v); return }
    if (to !== 0) impact()
    go(to, v, 0.05)
  }
  const x = <button ref={xb} onClick={() => close()} aria-label="Close" className="icon-btn !bg-raised"><Icon.Close size={20} /></button>
  return (
    <div ref={root} className="absolute inset-0 z-50 flex items-end justify-center wide:items-center wide:p-6" style={{ paddingBottom: 'var(--kb, 0px)' }} onClick={() => performance.now() - born.current > 380 && close() /* the second half of a quick double tap opened it, it does not close it */}>
      <div ref={dim} className="absolute inset-0" style={{ background: 'rgb(34 19 12 / .45)', opacity: 0 }} />
      <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={title ? id : undefined} aria-label={title ? undefined : label} onClick={e => e.stopPropagation()} className="relative flex flex-col w-full max-h-[88%] land:max-w-[620px] wide:max-w-[520px] wide:max-h-full rounded-t-xl wide:rounded-xl bg-surface outline-none after:content-[''] after:absolute after:inset-x-0 after:top-[calc(100%-1px)] after:h-[60vh] after:bg-surface wide:after:hidden" style={{ transform: dlg ? 'translate3d(0,36px,0)' : 'translate3d(0,100%,0)', opacity: dlg ? 0 : undefined, willChange: 'transform' }}>
        {cut && <Food id={cut} px={96} eager shadow className="food-land absolute z-20 -top-[42px] right-[72px]" />}
        <div data-testid="sheet-grab" className="sheet-grab shrink-0 px-5 pt-2 wide:pt-5 pb-3" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
          <div className="mx-auto h-[5px] w-10 rounded-full bg-hair wide:hidden" aria-hidden />
          {cut ? <><div className="mt-1 flex justify-end">{x}</div><h3 id={id} className="display name text-t2 !mt-0.5 pr-4">{title}</h3></>
            : <div className="mt-2 flex justify-between items-start gap-3"><h3 id={id} className="display name text-t2 !pt-[calc(.14em+6px)] min-w-0">{title}</h3>{x}</div>}
        </div>
        <div className="min-h-0 overflow-y-auto overscroll-contain hide-scroll px-5 pb-[max(28px,env(safe-area-inset-bottom))]">{children}</div>
      </div>
    </div>)
}

// ============================================================ copy
// useCopy() -> async (text, okMessage) => boolean. CopyBtn copies `text` (default: this page's link).
export function useCopy() {
  const { say } = useApp()
  return async (text, ok) => { try { await navigator.clipboard.writeText(text); say(ok); success(); return true } catch { say('Press and hold the text to copy it'); return false } }
}
// Copy button: the disc turns into a check, then the sheet closes.
export function CopyBtn({ copy, msg, label, onDone, text }) {
  const [done, fire] = useDone(1200), t = useRef()
  useEffect(() => () => clearTimeout(t.current), [])
  const go = async () => { if (done) return; const ok = await copy(text || location.href, msg); if (ok) fire(); t.current = setTimeout(onDone, ok ? 560 : 0) }
  return <Bite className="mt-3" done={done} onClick={go} data-testid="copy-btn">{done ? 'Copied' : label}</Bite>
}


// ============================================================ screens
const LANDED = new Set() // the food lands once per screen and visit, never again when you come back
const useFirst = key => { const [first] = useState(() => !!key && !LANDED.has(key)); useEffect(() => { if (key) LANDED.add(key) }, [key]); return first }
/** The colour block: food colour, lighter circle, giant letters, food on top.
 *  word = one giant word, or name = a name fitted to the space (max, lines, pad). human = the spoken line (Serif), sub = small line under the word.
 *  food = { id, px 150, top 38, right -42, rotate 8 }. circle = the lighter ring behind it (Discover only). end = a node at the right that hangs 36px over the lower edge (a face).
 *  field = a node half out of the block (SearchField float), fieldEnd = an IconButton at its right end. once = key for the entrance.
 *  collapsed = only the field is left (searching). height = the block without the top row of Screen (--barh) (bar: it starts under that bar). */
export function Hero({ word, name, as: T = 'h1', max = 76, lines = 2, pad, human, sub, food, circle = false, end, field, fieldEnd, height = 176, collapsed, once, bar, className = '', style, children }) {
  const f = useFrame(), land = useLayout() === 'land', first = useFirst(once), h = collapsed ? 68 : land ? Math.min(height, 112) : height, fade = { opacity: collapsed ? 0 : 1, transition: 'opacity .15s' }
  const giant = word && Math.floor(Math.min(land ? 56 : 100, (f - 100) / ems(word))), from = bar ? 'calc(var(--barh) + env(safe-area-inset-top))' : '0px'
  const px = Math.round((food?.px || 150) * (land ? 0.72 : 1)), [fw, fh] = food ? shape(food.id) : [1, 1], k = px / Math.max(fw, fh), top = food?.top ?? (land ? 14 : 38), right = food?.right ?? -42, ring = Math.round(px * 1.3)
  const at = (dx = 0, dy = 0) => ({ top: `calc(${from} + ${Math.round(top - dy)}px)`, right: `calc(${Math.round(right - dx)}px + var(--gut, 0px))` })
  return (
    <section className={`on-food bleed relative ${className}`} style={{ minHeight: `calc(${h}px + ${from})`, paddingTop: from, marginTop: bar ? 'calc(-1 * (var(--barh) + env(safe-area-inset-top)))' : undefined, marginBottom: field ? 28 : undefined, ...style }}>
      {food && circle && <div aria-hidden className="absolute inset-0 overflow-clip pointer-events-none" style={fade}><span className="absolute rounded-full bg-circle" style={{ width: ring, height: ring, ...at((ring - fw * k) / 2, (ring - fh * k) / 2) }} /></div>}
      <div className={`${collapsed ? 'absolute' : 'relative'} px-5 ${name ? 'pb-4' : ''}`} style={fade} inert={collapsed || undefined}>
        {human && <p className="human text-say land:text-say3 -mt-[5px]">{human}</p>}
        {word && <T className={`display whitespace-nowrap ${first ? 'word-in' : ''}`} style={{ fontSize: giant, lineHeight: 1, marginTop: human ? 1 : 0, marginLeft: `${hang(word)}em` }}>{word}</T>}
        {name && <BigName as={T} name={name} max={land ? 44 : max} lines={lines} pad={pad ?? (end ? 160 : 40)} className={first ? 'word-in' : ''} />}
        {sub && <p className="mt-1.5 text-cap font-semibold" style={{ maxWidth: end ? 'calc(100% - 120px)' : undefined }}>{sub}</p>}
        {children}
      </div>
      {food && <div aria-hidden className="absolute inset-x-0 top-0 bottom-[-200px] overflow-clip pointer-events-none" style={fade}><span className={`absolute ${first ? 'food-in' : ''}`} style={at()}><Food id={food.id} px={px} eager shadow rotate={food.rotate ?? 8} /></span></div>}
      {end && <div className="absolute bottom-[-36px]" style={{ right: 'calc(20px + var(--gut, 0px))' }}>{end}</div>}
      {field && <div className="absolute -bottom-7 flex gap-2.5" style={{ left: 'calc(20px + var(--gut, 0px))', right: 'calc(20px + var(--gut, 0px))' }}><div className="flex-1 min-w-0">{field}</div>{fieldEnd}</div>}
    </section>)
}
/** One tab screen: a slim bar that stays, the colour block under it that scrolls away, then the content on the plate. Tapping
 *  the tab you are on scrolls back up. tab = the tab it belongs to. Takes every Hero prop; hero={false} = only the slim bar.
 *  Without word or name the title is the giant word. */
export function Screen({ title, tab, right, left, children, className = '', testid, pull, top, hero = true, ...h }) {
  const bar = useRef(null), head = useRef(null), own = useRef(null), ref = pull?.ref || own
  useEffect(() => {
    const f = e => { if (e.detail === tab) ref.current?.scrollTo({ top: 0, behavior: reduced() ? 'auto' : 'smooth' }) }
    addEventListener('sb:top', f); return () => removeEventListener('sb:top', f)
  }, [tab]) // eslint-disable-line react-hooks/exhaustive-deps
  const onScroll = e => { const y = e.currentTarget.scrollTop, k = Math.max(0, Math.min(1, (y - 70) / 40)); head.current?.toggleAttribute('data-stuck', y > 1); if (bar.current) { bar.current.style.opacity = k; bar.current.style.transform = `translateY(${(1 - k) * 8}px)` } }
  return (
    <div ref={ref} onScroll={onScroll} className={`screen ${className}`} data-testid={testid}>
      <header ref={head} data-clear={hero ? '' : undefined} className="on-food bleed sticky top-0 z-20 pt-[env(safe-area-inset-top)]">
        <div className="h-[var(--barh)] px-2 flex items-center justify-between relative">
          <span ref={bar} aria-hidden className="absolute inset-x-16 text-center text-t4 font-bold truncate pointer-events-none" style={{ opacity: 0 }}>{title}</span>
          <span className="relative min-w-11 flex">{left}</span><span className="relative flex gap-2 mr-2">{right}</span>
        </div>
      </header>
      {hero ? <Hero circle={tab === 'discover'} {...h} bar word={h.word || (h.name ? undefined : title)} once={h.once || 'tab-' + tab}>{top}</Hero> : <h1 className="sr-only">{title}</h1>}
      {children}
    </div>)
}
/** Nothing here yet: one spoken line or a title at the left, the food running off the right edge, one Bite. Never a centred stack. */
export const Empty = ({ cut = 'fries', title, line: say, text, action, className = '' }) => (
  <div className={`relative overflow-x-clip px-5 pt-8 pb-8 empty-in ${className}`} data-testid="empty">
    <div className="min-h-[176px] flex flex-col justify-center pr-[150px]">{title && <div className="display text-t1 text-balance">{title}</div>}{say && <p className={`human text-say text-balance ${title ? 'mt-2' : ''}`}>{say}</p>}{text && <p className="text-ui text-soft mt-2">{text}</p>}</div>
    <Food id={cut} px={210} shadow rotate={-8} className="absolute -right-[58px] top-4" />
    {action && <div className="relative mt-4 flex flex-col items-start gap-1">{action}</div>}</div>)

/** Section title. sub = one spoken line, action = a node at the right. */
export const H2 = ({ children, sub, action }) => (
  <div className="px-5 flex items-end justify-between gap-3"><div className="min-w-0"><h2 className="display name text-t1">{children}</h2>{sub && <p className="human text-say3 text-soft mt-0.5">{sub}</p>}</div>{action}</div>)

export const RowBones = ({ n = 4 }) => <div className="px-5" aria-hidden data-testid="bones">{Array.from({ length: n }, (_, i) => <div key={i} className="h-20 flex items-center gap-4"><Bone className="w-16 h-16 shrink-0" /><span className="flex-1"><Bone className="h-4 w-1/2 rounded-[8px]" /><Bone className="h-3 w-1/3 mt-2.5 rounded-[6px]" /></span><Bone className="w-[52px] h-[52px] rounded-full" /></div>)}</div>


// "Dec 16, 7:48pm"
export const stamp = ts => { const d = new Date(ts); return `${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}, ${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(' ', '').toLowerCase()}` }
