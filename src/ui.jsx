// ui.jsx — shared building blocks for the "Front Window" look. Dark first, gold is the action colour.
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { User, Star, Martini } from 'lucide-react'
import { fileUrl } from './db'
import { openState } from './hours'
import { useApp } from './store'
import { reduced, springTo, rubber, velocity, impact } from './fx'
import { run, turn, EASE, Swap, useDone } from './motion'
import * as router from './router'
import { useLayout } from './layout'

// ============================================================ icons (exact mockup strokes, 24px grid)
const Svg = ({ size = 24, color = 'currentColor', sw = 2, children, fill = 'none', ...p }) => (
  <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke={color} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" {...p}>{children}</svg>)
export const Icon = {
  Watch: ({ on: _on, ...p }) => <Svg {...p}><rect x="3" y="4" width="18" height="16" rx="3" /><path d="M10 9.2v5.6l4.6-2.8z" fill="currentColor" /></Svg>,
  Map: ({ on, ...p }) => <Svg {...p}><path d="M3 7l6-3 6 3 6-3v13l-6 3-6-3-6 3z" fill={on ? 'rgba(243,239,230,.18)' : 'none'} /><path d="M9 4v13M15 7v13" /></Svg>,
  Scan: p => <Svg {...p}><path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M7 12h10" /></Svg>,
  Here: p => <Svg {...p}><path d="M17.66 16.66L13.41 20.9a2 2 0 0 1-2.83 0l-4.24-4.24a8 8 0 1 1 11.32 0z" /><path d="M8.8 11.2l2.3 2.3 4.2-4.4" /></Svg>,
  Chat: p => <Svg {...p}><path d="M20 11.5a8 8 0 0 1-11.6 7.1L4 20l1.4-4.4A8 8 0 1 1 20 11.5z" /></Svg>,
  More: p => <Svg {...p}><circle cx="5" cy="12" r="1.3" fill="currentColor" /><circle cx="12" cy="12" r="1.3" fill="currentColor" /><circle cx="19" cy="12" r="1.3" fill="currentColor" /></Svg>,
  Save: ({ on, ...p }) => <Svg {...p}><path d="M18 7v14l-6-4-6 4V7a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4z" fill={on ? 'currentColor' : 'none'} /></Svg>,
  You: ({ on: _on, ...p }) => <Svg {...p}><circle cx="12" cy="8" r="4" /><path d="M6 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2" /></Svg>,
  Pin: p => <Svg {...p}><circle cx="12" cy="11" r="3" /><path d="M17.66 16.66L13.41 20.9a2 2 0 0 1-2.83 0l-4.24-4.24a8 8 0 1 1 11.32 0z" /></Svg>,
  ChevronDown: p => <Svg {...p}><path d="M6 9l6 6 6-6" /></Svg>,
  ChevronRight: p => <Svg {...p}><path d="M9 6l6 6-6 6" /></Svg>,
  Back: p => <Svg {...p}><path d="M15 6l-6 6 6 6" /></Svg>,
  Close: p => <Svg {...p}><path d="M18 6L6 18M6 6l12 12" /></Svg>,
  Heart: ({ on, ...p }) => <Svg {...p}><path d="M19.5 12.57L12 20l-7.5-7.43A5 5 0 1 1 12 6.01a5 5 0 1 1 7.5 6.57" fill={on ? 'currentColor' : 'none'} /></Svg>,
  Share: p => <Svg {...p}><path d="M13 4v4C6.43 9.03 3.99 14.92 3 20c2.48-3.5 5.99-5.1 10-5.1V19l8-7.5z" /></Svg>,
  Go: p => <Svg {...p}><path d="M12 18.5l7.27 2.46a.55.55 0 0 0 .7-.69L12 3 4.03 20.27a.55.55 0 0 0 .7.69z" /></Svg>,
  Locate: p => <Svg {...p}><path d="M3 11l18-8-8 18-2-8z" /></Svg>,
  Ticket: p => <Svg {...p}><path d="M15 5v2M15 11v2M15 17v2M5 5h14a2 2 0 0 1 2 2v3a2 2 0 0 0 0 4v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-3a2 2 0 0 0 0-4V7a2 2 0 0 1 2-2" /></Svg>,
  External: p => <Svg {...p}><path d="M14 4h6v6M20 4l-8.5 8.5" /><path d="M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4" /></Svg>,
  Walk: p => <Svg {...p}><circle cx="13.5" cy="4.5" r="1.75" /><path d="M8 12l3.5-3.5 2.5 1.5 2 3" /><path d="M11.5 8.5L10 15l3 2.5V21" /><path d="M10 15l-2.5 6" /></Svg>,
  Car: p => <Svg {...p}><path d="M4 16v-4.5L6.5 6h11l2.5 5.5V16z" /><path d="M4 11.5h16" /><path d="M7 16v2.5M17 16v2.5" /></Svg>,
  Video: p => <Svg {...p}><path d="M15 10l4.55-2.28A1 1 0 0 1 21 8.62v6.76a1 1 0 0 1-1.45.9L15 14z" /><rect x="3" y="6" width="12" height="12" rx="2" /></Svg>,
  Check: p => <Svg sw={3.5} {...p}><path d="M5 12.5l4.5 4.5L19 7.5" /></Svg>,
  Search: p => <Svg {...p}><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></Svg>,
  Discover: ({ on, ...p }) => <Svg {...p}><circle cx="12" cy="12" r="9" /><path d="M15.5 8.5l-2 5-5 2 2-5z" fill={on ? 'currentColor' : 'none'} /></Svg>,
  FriendsTab: ({ on, ...p }) => <Svg {...p}><circle cx="9" cy="8" r="3.5" fill={on ? 'rgba(243,239,230,.18)' : 'none'} /><path d="M2.5 20v-1.5A4 4 0 0 1 6.5 14.5h5a4 4 0 0 1 4 4V20" /><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M21.5 20v-1.5a4 4 0 0 0-3-3.9" /></Svg>,
  Friends: p => <Svg {...p}><circle cx="9" cy="7" r="4" /><path d="M3 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2M16 3.13a4 4 0 0 1 0 7.75M21 21v-2a4 4 0 0 0-3-3.85" /></Svg>,
  Play: p => <Svg {...p} fill="currentColor" stroke="none"><path d="M7 4v16l13-8z" /></Svg>,
}

// Cuisine glyph for pins and badges (C-Map). kind = place.icon.
const GLYPH = {
  pizza: <><path d="M4.5 6.5Q12 2.5 19.5 6.5L12 21Z" /><path d="M6.2 9.6Q12 7 17.8 9.6" /><circle cx="10.5" cy="12.5" r=".9" fill="currentColor" /><circle cx="13.6" cy="14.8" r=".9" fill="currentColor" /></>,
  coffee: <><path d="M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z" /><path d="M16 10.5h1.5a2.5 2.5 0 0 1 0 5H16" /><path d="M9 3.5v2.5M12.5 3.5v2.5" /></>,
  fish: <><path d="M3 12c3-5 9-6.5 13-3l4.5-3v12L16 15c-4 3.5-10 2-13-3z" /><circle cx="8" cy="11.5" r=".9" fill="currentColor" /></>,
  grill: <path d="M12 3c2.5 3.5 6 6 6 11a6 6 0 0 1-12 0c0-3 1.8-4.6 3-7 .8 2 1.8 3 3 3.2C12 8 11.3 5.5 12 3z" />,
  burger: <><path d="M4 11a8 6 0 0 1 16 0z" /><path d="M3.5 14.5h17" /><path d="M5 17.5h14v.5a2.5 2.5 0 0 1-2.5 2.5h-9A2.5 2.5 0 0 1 5 18z" /></>,
  bowl: <><path d="M3.5 11.5h17a8.5 8.5 0 0 1-17 0z" /><path d="M9 20h6" /><circle cx="9" cy="8" r="1.6" /><circle cx="14.5" cy="7" r="1.6" /></>,
}
export function PlaceIcon({ kind, size = 20, color = 'currentColor', sw = 2.4 }) {
  if (kind === 'cocktail') return <Martini size={size} color={color} strokeWidth={sw * 0.9} aria-hidden />
  return <Svg size={size} color={color} sw={sw}>{GLYPH[kind] || GLYPH.bowl}</Svg>
}

// ============================================================ buttons
// variant: 'primary' (gold, the one main action) | 'outline' (hairline) | 'gold' (gold outline on black: save)
//          | 'ghost' (no border). size: 'lg' 52px | 'md' 44px. href renders an <a> (external links open a new tab).
export function Button({ variant = 'primary', size = 'lg', icon, children, href, className = '', full, ...p }) {
  const V = { primary: 'bg-gold text-on-gold font-extrabold', outline: 'border-[1.5px] border-line text-ink font-bold', gold: 'border-[1.5px] border-gold text-gold bg-bg font-bold', ghost: 'text-ink font-bold' }
  const cls = `inline-flex items-center justify-center gap-2.5 rounded-md whitespace-nowrap text-[16px] disabled:opacity-40 ${size === 'lg' ? 'h-[52px] px-5' : 'h-11 px-4 text-[14px]'} ${full ? 'w-full' : ''} ${V[variant] || V.primary} ${className}`
  const inner = <>{icon}{children}</>
  if (href) return <a href={href} target={/^https?:/.test(href) ? '_blank' : undefined} rel="noreferrer" className={cls} {...p}>{inner}</a>
  return <button type="button" className={cls} {...p}>{inner}</button>
}
// Square icon button, 44px minimum. variant: 'glass' (over photos) | 'plain' | 'gold' (gold outline, save) | 'dark' (rail).
export function IconButton({ label, children, variant = 'glass', size = 44, pressed, className = '', ...p }) {
  const V = { glass: 'bg-[rgb(18_17_16/.62)] text-ink', plain: 'text-ink', gold: 'border-[1.5px] border-gold text-gold bg-bg', dark: 'bg-[rgb(18_17_16/.5)] text-ink' }
  return <button type="button" aria-label={label} aria-pressed={pressed} className={`grid place-items-center shrink-0 rounded-md disabled:opacity-40 ${V[variant] || V.glass} ${className}`} style={{ width: Math.max(44, size), height: Math.max(44, size) }} {...p}>{children}</button>
}
// Filter chip (C-Map). on = pressed. icon = any node (Chip.Dot / Chip.Box helpers below).
export function Chip({ on, children, icon, className = '', ...p }) {
  return <button type="button" aria-pressed={!!on} className={`chip ${className}`} {...p}>{icon}{children}</button>
}
Chip.Box = () => <span aria-hidden className="w-[11px] h-[11px] rounded-[4px] border-2 border-gold" />
Chip.Dot = () => <span aria-hidden className="w-2 h-2 rounded-full bg-neon" />
// Two-way switch (Go there: Walk / Drive). options = [[id, label, icon]].
export function Segmented({ options, value, onChange, label }) {
  return (
    <div role="group" aria-label={label} className="h-[52px] rounded-md bg-bg border border-line p-[3px] flex gap-[3px]">
      {options.map(([id, l, ic]) => { const on = id === value; return (
        <button key={id} type="button" aria-pressed={on} onClick={() => onChange(id)} className={`flex-1 rounded-[9px] flex items-center justify-center gap-2 text-[14px] ${on ? 'bg-cream text-bg font-bold' : 'text-soft font-semibold'}`}>{ic}{l}</button>) })}
    </div>)
}
// Underline tabs inside a page (Saved: Clips / Places / Dishes). The bar springs between equal-width tabs.
export const Seg = ({ tabs, value, onChange }) => {
  const i = Math.max(0, tabs.findIndex(t => t[0] === value))
  return (
    <div className="relative flex border-b border-hair mx-4" role="tablist">
      {tabs.map(([id, label]) => <button key={id} role="tab" aria-selected={value === id} onClick={() => onChange(id)} className={`flex-1 h-11 text-ui font-semibold -mb-px ${value === id ? 'text-ink' : 'text-muted'}`}>{label}</button>)}
      <span aria-hidden className="absolute left-0 -bottom-px h-0.5 pointer-events-none" style={{ width: `${100 / tabs.length}%`, translate: `${i * 100}% 0`, transition: 'translate var(--dur-snap) var(--spring-snap)' }}><span className="block mx-auto w-[18px] h-full rounded-full bg-gold" /></span>
    </div>)
}

// ============================================================ place pieces
const ICONS = [[/pizza|italian/i, 'pizza'], [/burger|american|sandwich/i, 'burger'], [/sushi|japanese|fish|seafood/i, 'fish'], [/coffee|cafe|bakery|tea|donut|pastry/i, 'coffee'], [/steak|grill|barbecue|bbq|chicken/i, 'grill']]
export const iconOf = p => (p.kind === 'bars' ? 'cocktail' : ICONS.find(([r]) => r.test(p.cuisine || ''))?.[1] || (p.kind === 'cafes' ? 'coffee' : 'bowl'))
// "Been here" pill. Places you have not been to get no tag (that is the normal case, so it says nothing).
export function StatusTag({ visited, small, className = '' }) {
  if (!visited) return null
  if (small) return <span role="img" aria-label="Been here" className="w-[18px] h-[18px] rounded-full bg-cream text-bg grid place-items-center shrink-0"><Icon.Check size={10} /></span>
  return <span className={`inline-flex items-center gap-1 h-6 px-2 rounded-full bg-[rgb(243_239_230/.92)] text-bg text-mini font-bold shrink-0 ${className}`}><Icon.Check size={11} />Been here</span>
}
// Neon dot + "Open until 11pm", or "Closed, opens 11am". Renders nothing when the hours are unknown.
export function OpenStatus({ place, short, className = '' }) {
  const { now } = useApp(), st = openState(place, now)
  if (!st.known) return null
  if (!st.open) return <span className={`inline-flex items-center gap-1.5 text-muted font-semibold ${className}`}>{short ? 'Closed' : st.label}</span>
  return <span className={`inline-flex items-center gap-1.5 text-neon font-semibold ${className}`}><span aria-hidden className="w-[7px] h-[7px] rounded-full bg-neon shrink-0" />{short ? 'Open' : st.label}</span>
}
export function PlaceName({ place, as: T = 'h1', size = 'lg', className = '' }) {
  const S = { xl: 'text-[34px] leading-[38px]', lg: 'text-[32px] leading-[34px]', md: 'text-[26px] leading-[32px]', sm: 'text-[17px] leading-[22px]' }
  return <T className={`display m-0 text-ink [overflow-wrap:anywhere] ${S[size]} ${className}`}>{place.name}</T>
}
// A place with a clip shows its cover; one without shows its cuisine glyph on a quiet tile. Never a stock photo.
export function PlaceArt({ place, cover, className = '', glyph = 26 }) {
  const [bad, setBad] = useState(false)
  return <span className={`${/\babsolute\b/.test(className) ? '' : 'relative'} grid place-items-center overflow-hidden bg-raised text-muted shrink-0 ${className}`}>{cover && !bad ? <img src={cover} alt="" loading="lazy" decoding="async" draggable={false} onError={() => setBad(true)} className="absolute inset-0 w-full h-full object-cover" /> : <PlaceIcon kind={iconOf(place)} size={glyph} sw={1.8} />}</span>
}
export const OsmCredit = ({ className = '' }) => <p className={`text-mini text-muted ${className}`}>Places from <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="inline-flex items-center min-h-11 underline underline-offset-2">© OpenStreetMap contributors</a></p>

// ============================================================ people
export const Avatar = ({ name, color, size = 40, ring, className = '', src }) => src
  ? <img src={src} alt="" aria-hidden draggable={false} className={`rounded-full object-cover shrink-0 ${ring ? 'border-[1.5px] border-bg' : ''} ${className}`} style={{ width: size, height: size }} />
  : name
  ? <span aria-hidden className={`rounded-full grid place-items-center font-bold shrink-0 text-ink ${ring ? 'border-[1.5px] border-bg' : ''} ${className}`} style={{ width: size, height: size, background: color, fontSize: Math.round(size * 0.48) }}>{name[0]}</span>
  : <span aria-hidden className={`rounded-full grid place-items-center shrink-0 bg-raised text-muted ${className}`} style={{ width: size, height: size }}><User className="w-1/2 h-1/2" strokeWidth={1.8} /></span>
const TONES = ['#5C4E7A', '#3E6A8C', '#7A4E3A', '#4E6B3A', '#3A5C7A', '#7A3A5C', '#5A6B2E']
export const toneOf = id => TONES[[...String(id || '')].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % TONES.length]
/** A real person: their photo, or their first letter until they add one. */
export const Face = ({ p, size = 40, ring }) => <Avatar name={p?.name || p?.username} color={toneOf(p?.id)} size={size} ring={ring} src={fileUrl('avatars', p?.photo_path)} />
export const FaceStack = ({ people, size = 24, max = 3 }) => <span className="flex shrink-0">{people.slice(0, max).map((p, k) => <span key={p.id} style={{ marginLeft: k ? -Math.round(size * 0.3) : 0 }}><Face p={p} size={size} ring /></span>)}</span>

// ============================================================ sheets
// Bottom sheet: opens on the drawer curve, follows the finger, snaps or closes by where a flick would land.
// Traps focus (Tab wraps inside), Escape closes, the phone's Back button closes it (router layer), and the app behind
// it is inert (the shell sets `inert` while a sheet is open). Open one with setSheet({ type, ...props }).
export function Sheet({ title, onClose, children, label }) {
  const id = useId(), box = useRef(null), dim = useRef(null), xb = useRef(null)
  const dlg = useLayout() === 'wide' // tablet / desktop: a centred dialog that fades and lifts 36px instead of a bottom sheet
  const OFF = () => (dlg ? 36 : box.current?.offsetHeight || 600)
  const closeRef = useRef(onClose), anim = useRef(null), yRef = useRef(0), st = useRef(null), closing = useRef(false)
  useLayoutEffect(() => { closeRef.current = onClose })
  const H = () => box.current?.offsetHeight || 600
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
  const close = (v0 = 0) => {
    if (closing.current) return; closing.current = true
    turn(xb.current?.firstElementChild, 90, 280)
    if (reduced()) { closeRef.current(); return }
    if (v0 && !dlg) go(H() + 8, v0, 0, () => closeRef.current())
    else glide(dlg ? OFF() : H() + 8, () => closeRef.current())
  }
  useLayoutEffect(() => {
    draw(OFF()); glide(0); document.documentElement.dataset.sheet = '1'
    return () => { delete document.documentElement.dataset.sheet }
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
    const off = router.onLayerBack(() => close())
    return () => { window.removeEventListener('keydown', h); off(); anim.current?.cancel(); prev?.focus?.() }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const down = e => {
    if (dlg || e.target.closest('button,a,input,textarea')) return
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
  return (
    <div className="absolute inset-0 z-50 flex items-end justify-center wide:items-center wide:p-6" style={{ paddingBottom: 'var(--kb, 0px)' }} onClick={() => close()}>
      <div ref={dim} className="absolute inset-0" style={{ background: 'rgb(0 0 0 / .5)', opacity: 0 }} />
      <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={title ? id : undefined} aria-label={title ? undefined : label} onClick={e => e.stopPropagation()} className="relative w-full max-h-[88%] land:max-w-[620px] wide:max-w-[520px] wide:max-h-full overflow-y-auto hide-scroll rounded-t-xl wide:rounded-xl wide:border wide:border-hair wide:shadow-lift bg-surface px-5 pb-[max(28px,env(safe-area-inset-bottom))] wide:pb-7 outline-none" style={{ transform: dlg ? 'translate3d(0,36px,0)' : 'translate3d(0,100%,0)', opacity: dlg ? 0 : undefined, willChange: 'transform' }}>
        <div data-testid="sheet-grab" className="sheet-grab sticky top-0 z-10 -mx-5 px-5 pt-2 wide:pt-5 pb-2 bg-surface" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
          <div className="mx-auto mb-2 h-1 w-9 rounded-full bg-line wide:hidden" aria-hidden />
          <div className="flex justify-between items-center gap-3"><h3 id={id} className="display text-t4 semiwide !tracking-normal" style={{ fontStretch: '112%' }}>{title}</h3><button ref={xb} onClick={() => close()} aria-label="Close" className="w-11 h-11 -mr-2 grid place-items-center shrink-0 text-ink"><Icon.Close size={20} /></button></div>
        </div>
        {children}
      </div>
    </div>)
}

// ============================================================ copy
// useCopy() -> async (text, okMessage) => boolean. CopyBtn copies `text` (default: this page's link).
export function useCopy() {
  const { say } = useApp()
  return async (text, ok) => { try { await navigator.clipboard.writeText(text); say(ok); success(); return true } catch { say('Press and hold the text to copy it'); return false } }
}
// Copy button: label swaps to a check + "Copied", then the sheet closes.
export function CopyBtn({ copy, msg, label, onDone, text }) {
  const [done, fire] = useDone(1200), t = useRef()
  useEffect(() => () => clearTimeout(t.current), [])
  const go = async () => { if (done) return; const ok = await copy(text || location.href, msg); if (ok) fire(); t.current = setTimeout(onDone, ok ? 560 : 0) }
  return <Button full className="mt-3" onClick={go} data-testid="copy-btn"><Swap k={done ? 'd' : 'i'}>{done ? <><Icon.Check size={19} className="check-pop" />Copied</> : label}</Swap></Button>
}

// ============================================================ toast
// Always mounted so screen readers announce each message. Sits above the tab bar; flick it away.
export function Toast({ top }) {
  const { toast, setToast } = useApp()
  const card = useRef(null), g = useRef(null), last = useRef(null), [, bump] = useState(0)
  if (toast) last.current = toast
  const show = toast || last.current, leaving = !toast && !!last.current
  useLayoutEffect(() => {
    const el = card.current; if (!el || !toast) return
    if (reduced()) { el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150 }); return }
    run(el, [{ translate: `0 ${top ? -16 : 16}px`, opacity: 0 }, { translate: '0 0', opacity: 1 }], { duration: 220, easing: EASE.out, id: 'toast-in' })
  }, [toast?.k]) // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    if (!leaving) return
    const end = () => { last.current = null; bump(x => x + 1) }
    const a = card.current?.animate([{ opacity: 1 }, { opacity: 0, translate: reduced() ? '0 0' : `0 ${top ? -8 : 8}px` }], { duration: 150, easing: 'ease-in', fill: 'forwards', id: 'toast-out' })
    if (a) a.onfinish = end; else end()
  }, [leaving]) // eslint-disable-line react-hooks/exhaustive-deps
  const down = e => { if (leaving || e.target.closest('button')) return; g.current = { x: e.clientX, y: e.clientY }; e.currentTarget.setPointerCapture?.(e.pointerId) }
  const move = e => { const st = g.current; if (!st) return; st.dx = e.clientX - st.x; st.dy = e.clientY - st.y; card.current.style.translate = `${st.dx}px ${top ? Math.min(st.dy, 0) : Math.max(st.dy, 0)}px` }
  const release = () => {
    const st = g.current; g.current = null; const el = card.current; if (!st || !el) return
    el.style.translate = ''
    if (Math.max(Math.abs(st.dx || 0), top ? -(st.dy || 0) : st.dy || 0) > 44) { last.current = null; setToast(null) }
  }
  return (
    <div aria-live="polite" role="status" className="absolute z-[60] inset-x-0 flex justify-center px-5 pointer-events-none" style={top ? { top: 'max(16px, env(safe-area-inset-top))' } : { bottom: 'calc(var(--navfull) + 16px)' }}>
      {show && <div ref={card} key={show.k} data-testid="toast" inert={leaving || undefined} aria-hidden={leaving || undefined} onPointerDown={down} onPointerMove={move} onPointerUp={release} onPointerCancel={release}
        className={`max-w-full flex items-center gap-3 rounded-md bg-cream text-bg text-[14px] font-semibold min-h-11 pointer-events-auto ${show.undo ? 'pl-4 pr-1.5 py-1.5' : 'px-4 py-2.5 text-center'}`} style={{ touchAction: 'none' }}>
        <span>{show.m}</span>
        {show.undo && <button onClick={() => show.undo()} className="shrink-0 h-11 px-4 rounded-sm bg-bg text-ink font-bold">{show.label || 'Undo'}</button>}
      </div>}
    </div>)
}

// ============================================================ tab bar (C-Feed / C-Map)
// Watch · Map · Check in (raised gold centre action, pushes /checkin) · Saved · You. Active = cream + bold.
export const TAB_ITEMS = [['watch', 'Watch', Icon.Watch], ['discover', 'Discover', Icon.Discover], ['checkin', 'Check in', Icon.Here], ['friends', 'Friends', Icon.FriendsTab], ['you', 'You', Icon.You]]
// Screens that live under a tab: the Map under Discover, Activity under Friends, Saved under You.
export const tabOf = t => ({ map: 'discover', saved: 'you' })[t] || t
export function TabBar({ tab, go, onCheckIn, unread = 0, inert, trip }) {
  const active = tabOf(tab)
  return (
    <nav data-navbar aria-label="Main" inert={inert} style={{ height: 'var(--navfull)' }} className={`absolute bottom-0 inset-x-0 z-20 bg-bg px-2 pt-1.5 ${tab === 'watch' ? '' : 'border-t border-hair'}`}>
      {trip}
      <div className="flex items-start">{TAB_ITEMS.map(([id, label, Ic]) => {
        if (id === 'checkin') return (
          <button key={id} onClick={onCheckIn} aria-label="Check in where you are" className="flex-[1.2] h-14 flex flex-col items-center justify-center gap-1 text-mini font-bold text-ink">
            <span data-ic className="w-[60px] h-10 rounded-md bg-gold items-center justify-center text-on-gold"><Ic size={24} /></span>Check in</button>)
        const on = active === id
        return (
          <button key={id} onClick={() => go(id)} aria-label={label} aria-current={on ? 'page' : undefined} className={`relative flex-1 h-14 flex flex-col items-center justify-center gap-1 text-mini ${on ? 'text-ink font-bold' : 'text-muted font-medium'}`}>
            <span data-ic className="h-10 flex items-center relative"><Ic size={24} on={on} />{id === 'friends' && unread > 0 && !on && <span className="absolute top-1.5 -right-1 w-2.5 h-2.5 rounded-full bg-gold border-2 border-bg" aria-label={`${unread} new`} />}</span>{label}</button>)
      })}</div>
    </nav>)
}

// ============================================================ navigation rail (tablet / desktop / phone sideways)
// wide: wordmark, Watch / Map / Saved / You as rows with labels, the gold Check in action under them.
// land: a slim rail of the same five items as the tab bar (icon over label), Check in as the gold tile in the middle.
export function NavRail({ tab, go, onCheckIn, unread = 0, layout, inert }) {
  const active = tabOf(tab)
  const land = layout === 'land'
  const Dot = ({ id, on }) => id === 'friends' && unread > 0 && !on ? <span className="absolute top-2 left-[26px] w-2.5 h-2.5 rounded-full bg-gold border-2 border-bg" aria-label={`${unread} new`} /> : null
  if (land) return (
    <nav data-rail aria-label="Main" inert={inert} className="shrink-0 h-full w-[calc(72px+env(safe-area-inset-left))] pl-[env(safe-area-inset-left)] bg-bg border-r border-hair flex flex-col items-center justify-center gap-1">
      {TAB_ITEMS.map(([id, label, Ic]) => {
        if (id === 'checkin') return (
          <button key={id} onClick={onCheckIn} aria-label="Check in where you are" className="rail-btn w-14 h-[56px] rounded-md bg-gold text-on-gold flex flex-col items-center justify-center gap-0.5 text-mini font-extrabold"><span><Ic size={22} /></span>Check in</button>)
        const on = active === id
        return (
          <button key={id} onClick={() => go(id)} aria-label={label} aria-current={on ? 'page' : undefined} className={`rail-btn relative w-14 h-[56px] rounded-md flex flex-col items-center justify-center gap-0.5 text-mini hover:bg-surface ${on ? 'text-ink font-bold bg-surface' : 'text-muted font-medium hover:text-ink'}`}><span><Ic size={22} on={on} /></span>{label}<Dot id={id} on={on} /></button>)
      })}
    </nav>)
  return (
    <nav data-rail aria-label="Main" inert={inert} className="shrink-0 h-full w-[200px] min-[1280px]:w-[240px] bg-bg border-r border-hair flex flex-col px-4 pt-7 pb-6">
      <div className="flex items-center gap-2.5 px-2 mb-9"><Logo size={34} /><span className="display text-[15px] leading-5" style={{ fontStretch: '112%' }}>ScrollBite</span></div>
      <div className="flex flex-col gap-1">
        {TAB_ITEMS.filter(i => i[0] !== 'checkin').map(([id, label, Ic]) => {
          const on = active === id
          return (
            <button key={id} onClick={() => go(id)} aria-current={on ? 'page' : undefined} className={`rail-btn relative h-12 rounded-md flex items-center gap-3.5 pl-4 pr-3 text-[15px] text-left hover:bg-surface ${on ? 'text-ink font-bold bg-surface' : 'text-soft font-semibold hover:text-ink'}`}>
              {on && <span aria-hidden className="absolute left-0 top-3 bottom-3 w-[3px] rounded-full bg-gold" />}
              <span className="relative"><Ic size={22} on={on} />{id === 'friends' && unread > 0 && !on && <span className="absolute -top-0.5 -right-1 w-2.5 h-2.5 rounded-full bg-gold border-2 border-bg" aria-label={`${unread} new`} />}</span>{label}</button>)
        })}
      </div>
      <Button full className="mt-5" icon={<Icon.Here size={22} />} onClick={onCheckIn} aria-label="Check in where you are">Check in</Button>
      <p className="mt-3 px-1 text-mini text-muted">Checking in works on your phone, at the place.</p>
    </nav>)
}

// ============================================================ screens
// One scrolling screen, phone style: a large title that shrinks into a slim bar as you scroll. Tapping the tab you are
// on scrolls back up. tab = the tab it belongs to (for that tap).
export function Screen({ title, tab, right, left, children, className = '', testid, pull }) {
  const box = useRef(null), bar = useRef(null)
  const own = useRef(null), ref = pull?.ref || own
  useEffect(() => {
    const f = e => { if (e.detail === tab) ref.current?.scrollTo({ top: 0, behavior: reduced() ? 'auto' : 'smooth' }) }
    addEventListener('sb:top', f); return () => removeEventListener('sb:top', f)
  }, [tab]) // eslint-disable-line react-hooks/exhaustive-deps
  const onScroll = e => { const k = Math.max(0, Math.min(1, (e.currentTarget.scrollTop - 14) / 26)); if (bar.current) { bar.current.style.opacity = k; bar.current.style.transform = `translateY(${(1 - k) * 8}px)` } if (box.current) box.current.style.opacity = 1 - k }
  return (
    <div ref={ref} onScroll={onScroll} className={`screen ${className}`} data-testid={testid}>
      <header className="sticky top-0 z-20 bg-bg/92 backdrop-blur-md pt-[env(safe-area-inset-top)] -mx-px px-px">
        <div className="h-12 px-2 flex items-center justify-between relative">
          <span className="min-w-11 flex">{left}</span>
          <span ref={bar} aria-hidden className="absolute inset-x-16 text-center text-t4 font-extrabold semiwide truncate pointer-events-none" style={{ opacity: 0 }}>{title}</span>
          <span className="flex">{right}</span>
        </div>
      </header>
      <h1 ref={box} className="px-5 display text-t1">{title}</h1>
      {children}
    </div>)
}
export const BackBtn = ({ onClick, label = 'Back' }) => <button type="button" onClick={onClick} aria-label={label} data-fx="back" className="w-11 h-11 grid place-items-center shrink-0"><Icon.Back size={24} /></button>
export const Empty = ({ icon: Ic, title, text, action }) => (
  <div className="text-center px-8 py-10 empty-in" data-testid="empty">{Ic && <span className="block w-fit mx-auto text-gold"><Ic size={34} /></span>}<div className="display text-t3 mt-4">{title}</div>{text && <p className="text-ui text-soft mt-2 max-w-[300px] mx-auto">{text}</p>}{action && <div className="mt-5 flex flex-col items-center gap-2">{action}</div>}</div>)
/** A load that failed: what happened and one button. */
export const Failed = ({ text, onRetry, className = '' }) => <div className={`px-5 py-4 ${className}`} role="alert" data-testid="failed"><p className="text-ui text-soft">{text}</p><Button size="md" variant="outline" className="mt-3" onClick={onRetry}>Try again</Button></div>
export const H2 = ({ children, sub, action }) => (
  <div className="px-5 flex items-end justify-between gap-3"><div className="min-w-0"><h2 className="text-t3 font-extrabold semiwide">{children}</h2>{sub && <p className="text-cap text-muted mt-0.5">{sub}</p>}</div>{action}</div>)
export const Bone = ({ className = '' }) => <span aria-hidden className={`sk block rounded-md ${className}`} />
export const RowBones = ({ n = 4 }) => <div className="px-5 space-y-3" aria-hidden data-testid="bones">{Array.from({ length: n }, (_, i) => <div key={i} className="flex items-center gap-3"><Bone className="w-14 h-14 shrink-0" /><span className="flex-1"><Bone className="h-4 w-1/2" /><Bone className="h-3 w-1/3 mt-2" /></span></div>)}</div>
export const Stars = ({ n, size = 12 }) => <span className="inline-flex gap-px" aria-label={`${n} out of 5 stars`} role="img">{[1, 2, 3, 4, 5].map(i => <Star key={i} size={size} fill={i <= n ? 'var(--color-gold)' : 'none'} color={i <= n ? 'var(--color-gold)' : 'var(--color-line)'} aria-hidden />)}</span>
export const Switch = ({ on, onChange, label, hint }) => (
  <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className="w-full flex items-center gap-3 px-4 py-3 text-left min-h-[60px]">
    <span className="flex-1 min-w-0"><span className="block font-semibold text-ui">{label}</span>{hint && <span className="block text-cap text-muted">{hint}</span>}</span>
    <span className={`relative shrink-0 w-12 h-7 rounded-full transition-colors ${on ? 'bg-gold' : 'bg-line'}`}><span className="knob absolute top-0.5 left-0.5 w-6 h-6 rounded-full bg-cream" style={{ translate: on ? '20px 0' : '0 0' }} /></span>
  </button>)
/** Three dots breathing: used inside a button while the server answers. */
export const Dots = () => <span className="inline-flex gap-1" role="status" aria-label="Working">{[0, 1, 2].map(i => <span key={i} className="dotp w-1.5 h-1.5 rounded-full bg-current" style={{ animationDelay: i * 140 + 'ms' }} />)}</span>

// App mark: a gold plate with a bite out of it and a play cut through. Same drawing as the Home Screen icon (scripts/icons.py).
export const MARK = 'M32 6a26 26 0 1 0 25.6 30.6 7.2 7.2 0 0 1-9.4-8.2 7.6 7.6 0 0 1-8.6-10.6A7.4 7.4 0 0 1 35 6.2 26 26 0 0 0 32 6zM21.5 25v19.4a1.6 1.6 0 0 0 2.4 1.4l16-9.7a1.6 1.6 0 0 0 0-2.8l-16-9.7a1.6 1.6 0 0 0-2.4 1.4z'
export const Logo = ({ size = 64 }) => <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden><path fill="#D2A93A" fillRule="evenodd" d={MARK} /></svg>

// "Dec 16, 7:48pm"
export const stamp = ts => { const d = new Date(ts); return `${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}, ${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(' ', '').toLowerCase()}` }
/** "now", "12m", "3h", "2d", "Dec 3" */
export const ago = ts => { const m = Math.max(0, (Date.now() - ts) / 60000); return m < 1 ? 'now' : m < 60 ? `${Math.floor(m)}m` : m < 1440 ? `${Math.floor(m / 60)}h` : m < 10080 ? `${Math.floor(m / 1440)}d` : new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) }
export const dayWord = ts => { const s = new Date(); s.setHours(0, 0, 0, 0); const n = Math.ceil((s - ts) / 864e5); return n <= 0 ? 'today' : n === 1 ? 'yesterday' : n < 7 ? `${n} days ago` : new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) }
export const possessive = n => (/s$/i.test(n) ? `${n}\u2019` : `${n}\u2019s`)
