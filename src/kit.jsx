// kit.jsx — the parts Watch and the shell need at once (ui.jsx = these and pages.jsx together). "The Bite": real food cut out on flat food colour, one bite shape, big letters.
// Food is a photo (cuts.js). Everything you can press is a plain solid shape. One Bite button per screen.
import { MARK } from './mark'
import { isValidElement, useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { fileUrl } from './db'
import { openState } from './hours'
import { useApp, useSeen } from './store'
import { cut as cutUrl, cutOf, shape, toneFor } from './cuts'
import { fitName, hang, useFrame } from './fit'
import { reduced } from './fx'
import { run, EASE } from './motion'

// ============================================================ glyphs (24px grid, solid)
const Svg = ({ size = 24, children, ...p }) => <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="currentColor" stroke="none" strokeLinecap="round" strokeLinejoin="round" {...p}>{children}</svg>
const line = (sw = 2.6) => ({ fill: 'none', stroke: 'currentColor', strokeWidth: sw })
const PIN = 'M12 1.6a8.7 8.7 0 0 0-8.7 8.7c0 5.5 5.3 9.4 7.6 11.4a1.7 1.7 0 0 0 2.2 0c2.3-2 7.6-5.9 7.6-11.4A8.7 8.7 0 0 0 12 1.6z'
const BITTEN = 'M12 20.8l-8-7.6A5.6 5.6 0 0 1 12 5.4c1.4-1.5 3.2-2 4.9-1.7a3.5 3.5 0 0 0 2.4 4.700 3.5 3.5 0 0 0 2.300 2.300c-.2.900-.7 1.800-1.600 2.500z'
const HEART = 'M12 20.8l-8-7.6A5.6 5.6 0 0 1 12 5.4a5.6 5.6 0 0 1 8 7.8z', FLAG = 'M7.2 2.5h9.6A2.2 2.2 0 0 1 19 4.7v15.6a1.2 1.2 0 0 1-1.9 1L12 17.6l-5.1 3.7a1.2 1.2 0 0 1-1.9-1V4.7a2.2 2.2 0 0 1 2.2-2.2z', SPEAKER = 'M11.6 4.3v15.4a1 1 0 0 1-1.7.7L5.6 16H3.4A1.4 1.4 0 0 1 2 14.6V9.4A1.4 1.4 0 0 1 3.4 8h2.2l4.3-4.4a1 1 0 0 1 1.7.7z'
const g = f => function Glyph({ on: _on, ...p }) { return <Svg {...p}>{f}</Svg> }
export const Icon = {
  Watch: g(<path fillRule="evenodd" d="M7 3h10a4.5 4.5 0 0 1 4.5 4.5v9A4.5 4.5 0 0 1 17 21H7a4.5 4.5 0 0 1-4.5-4.5v-9A4.5 4.5 0 0 1 7 3zm3.9 5.2a1 1 0 0 0-1.5.9v5.8a1 1 0 0 0 1.5.9l5-2.9a1 1 0 0 0 0-1.8z" />),
  Discover: g(<g {...line(3.6)}><circle cx="10.3" cy="10.3" r="6.6" /><path d="M15.6 15.6l5 5" /></g>),
  Search: g(<g {...line(2.8)}><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5L20.5 20.5" /></g>),
  Here: g(<path fillRule="evenodd" d={PIN + 'M8.9 9.3L11 11.4 15.1 7.2 17 9.1 11 15.2 7 11.2Z'} />),
  Pin: g(<path fillRule="evenodd" d={PIN + 'M12 7a3.3 3.3 0 1 0 0 6.6A3.3 3.3 0 0 0 12 7z'} />),
  FriendsTab: g(<><circle cx="8.6" cy="7.8" r="4.3" /><path d="M1 19.6c0-4 3.2-6.4 7.6-6.4s7.6 2.4 7.6 6.4a1.2 1.2 0 0 1-1.2 1.2H2.2A1.2 1.2 0 0 1 1 19.6z" /><path d="M14.7 11.6a4 4 0 1 0 .1-7.6 6.3 6.3 0 0 1-.1 7.6zM16.2 13.3c1.6 1.5 2.4 3.6 2.4 6.3 0 .4-.1.8-.2 1.2h3.4a1.2 1.2 0 0 0 1.2-1.2c0-3.9-2.7-6.3-6.8-6.3z" /></>),
  You: g(<><circle cx="12" cy="7.4" r="4.9" /><path d="M3 20.2c0-4.3 3.8-6.9 9-6.9s9 2.6 9 6.9a1.3 1.3 0 0 1-1.3 1.3H4.3A1.3 1.3 0 0 1 3 20.2z" /></>),
  Map: g(<path d="M2.5 6.7a1.3 1.3 0 0 1 .8-1.2L7.7 3.7v14.5l-3.5 1.5a1.2 1.2 0 0 1-1.7-1.1zM9.3 3.7l5.4 2.1v14.5l-5.4-2.1zM16.3 5.8l3.5-1.5a1.2 1.2 0 0 1 1.7 1.1v11.9a1.3 1.3 0 0 1-.8 1.2l-4.4 1.8z" />),
  Chat: g(<path d="M12 2.8c5.5 0 9.8 3.8 9.8 8.7s-4.3 8.7-9.8 8.7c-1 0-2-.1-2.9-.4l-4 1.9a.9.9 0 0 1-1.3-1l.7-3.6a8.2 8.2 0 0 1-2.3-5.6c0-4.9 4.3-8.7 9.8-8.7z" />),
  More: g(<><circle cx="4.8" cy="12" r="2.2" /><circle cx="12" cy="12" r="2.2" /><circle cx="19.2" cy="12" r="2.2" /></>),
  /** on = liked: the heart with a bite gone. */
  Heart: ({ on, solid, ...p }) => <Svg {...p}><path d={on ? BITTEN : HEART} {...(!on && !solid && line(2.4))} /></Svg>,
  Save: ({ on, solid, ...p }) => <Svg {...p}><path d={FLAG} {...(!on && !solid && line(2.4))} /></Svg>,
  Share: g(<path d="M13.2 4.2a1 1 0 0 1 1.7-.7l7 6.7a1.2 1.2 0 0 1 0 1.7l-7 6.7a1 1 0 0 1-1.7-.7v-3.4c-4.3 0-7.2 1.3-9.6 4.5a.7.7 0 0 1-1.3-.5C3.3 12.2 6.8 8.3 13.2 7.6z" />),
  Go: g(<path d="M13.3 2.7l7.3 16.5a1.3 1.3 0 0 1-1.7 1.7L12 18l-6.9 2.9a1.3 1.3 0 0 1-1.7-1.7l7.3-16.5a1.4 1.4 0 0 1 2.6 0z" />),
  Locate: g(<path d="M20.9 4.9l-6.7 15.5a1.2 1.2 0 0 1-2.3-.2l-1.5-6.6-6.6-1.5a1.2 1.2 0 0 1-.2-2.3l15.5-6.7a1.4 1.4 0 0 1 1.8 1.8z" />),
  Walk: g(<><circle cx="13.6" cy="3.7" r="2.2" /><path {...line(2.7)} d="M7.8 12l1.3-3.2 3.3-1.1 2.3 3.1 3 1.4M12.1 8.3l-1.5 5.9 3.2 2.9.7 4.2M10.4 14.7l-1.2 3.1L6.6 21" /></>),
  Car: g(<path fillRule="evenodd" d="M7.3 4.5h9.4a2 2 0 0 1 1.9 1.3l1.7 4.5a2.8 2.8 0 0 1 1.7 2.6V17a1.3 1.3 0 0 1-1.3 1.3H20v1a1.5 1.5 0 0 1-3 0v-1H7v1a1.5 1.5 0 0 1-3 0v-1h-.7A1.3 1.3 0 0 1 2 17v-4.1a2.8 2.8 0 0 1 1.7-2.6l1.7-4.5a2 2 0 0 1 1.9-1.3zM7.7 6.8L6.5 10h11l-1.2-3.2zM6.3 12.6a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8zm11.4 0a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8z" />),
  Camera: g(<path fillRule="evenodd" d="M9.1 4h5.8c.5 0 1 .3 1.3.7L17.4 6.5H19a3 3 0 0 1 3 3V17a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V9.5a3 3 0 0 1 3-3h1.6l1.2-1.8c.3-.4.8-.7 1.3-.7zM12 8.7a4.3 4.3 0 1 0 0 8.6 4.3 4.3 0 0 0 0-8.6zm0 2.3a2 2 0 1 1 0 4 2 2 0 0 1 0-4z" />),
  Video: g(<><rect x="1.500" y="5" width="14" height="14" rx="3.600" /><path d="M17 10.3l3.9-2.5a1 1 0 0 1 1.6.8v6.8a1 1 0 0 1-1.6.8L17 13.7z" /></>),
  Play: g(<path d="M8.4 3.7l11.4 7a1.5 1.5 0 0 1 0 2.6l-11.4 7A1.5 1.5 0 0 1 6 19V5a1.5 1.5 0 0 1 2.4-1.3z" />),
  Sound: g(<><path d={SPEAKER} /><path {...line()} d="M15.3 9a4.2 4.2 0 0 1 0 6M18.3 6.2a8.2 8.2 0 0 1 0 11.6" /></>),
  Mute: g(<><path d={SPEAKER} /><path {...line()} d="M15.7 9.3l5.4 5.4M21.1 9.3l-5.4 5.4" /></>),
  Gear: g(<g fill="none" stroke="currentColor"><circle cx="12" cy="12" r="6" strokeWidth="4.4" /><circle cx="12" cy="12" r="9.2" strokeWidth="3.2" strokeLinecap="butt" strokeDasharray="4.026 3.2" strokeDashoffset="2.013" /></g>),
  Close: g(<path {...line(2.8)} d="M18 6L6 18M6 6l12 12" />),
  Check: g(<path {...line(3.6)} d="M5 12.7l4.6 4.5L19 7.3" />),
  Back: g(<path {...line(2.8)} d="M14.5 5l-7 7 7 7" />),
  Arrow: g(<path {...line(3.2)} d="M4.5 12h14M12.5 5.5L19 12l-6.5 6.5" />),
  External: g(<path {...line(3)} d="M7 17L17.5 6.5M8.5 6h9.5v9.5" />),
  ChevronDown: g(<path {...line(2.8)} d="M6 9l6 6 6-6" />),
  ChevronRight: g(<path {...line(2.6)} d="M9 5.5l6.5 6.5L9 18.5" />),
  Plus: g(<path {...line(3)} d="M12 5v14M5 12h14" />),
  Star: ({ on = true, ...p }) => <Svg {...p}><path d="M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5L2.6 9.4l6.5-.9z" fill={on ? '#FFB81C' : '#fff'} stroke="#22130C" strokeWidth="1.5" /></Svg>,
}
Icon.Friends = Icon.FriendsTab

/** Three dots breathing: used inside a button while the server answers. */
export const Dots = () => <span className="inline-flex gap-1" role="status" aria-label="Working">{[0, 1, 2].map(i => <span key={i} className="dotp w-1.5 h-1.5 rounded-full bg-current" style={{ animationDelay: i * 140 + 'ms' }} />)}</span>

// ============================================================ buttons
const Mins = ({ n }) => <><span className="mins" style={n > 99 ? { fontSize: 19 } : undefined}>{n}</span><small>min</small></>
/** The one main action of a screen. The disc says what you get: minutes (mins), a glyph (icon), else an arrow. sub = second
 *  line. busy = dots, done = a check. tone="plate" = white, for use on a food colour (automatic inside .on-food). href makes it a link. */
export function Bite({ children, sub, mins, icon, tone, busy, done, disabled, href, full = true, className = '', ...p }) {
  const id = useId(), said = useRef(null), dots = isValidElement(children) && children.type === Dots, wait = busy || dots
  if (!dots) said.current = children // the label stays while the dots run
  const label = said.current, off = disabled && !wait
  const all = { className: `bite ${full ? 'w-full' : ''} ${className}`, 'data-tone': tone, 'data-off': off ? '' : undefined, 'aria-busy': wait || undefined, ...(sub && typeof label === 'string' && { 'aria-label': label, 'aria-describedby': id }), ...p }
  const inner = <>
    <span className="bite-body"><span className="bite-label">{label}</span>{sub && <span id={id} className="bite-sub">{sub}</span>}</span>
    <span className="bite-disc" aria-hidden>{wait ? <Dots /> : done ? <Icon.Check className="check-pop" /> : mins != null ? <Mins n={mins} /> : icon || <Icon.Arrow />}</span></>
  return href ? <a href={href} target={/^https?:/.test(href) ? '_blank' : undefined} rel="noreferrer" {...all}>{inner}</a> : <button type="button" disabled={disabled} {...all}>{inner}</button>
}
/** Which one? Bite = the one loud action of a screen (never two in view). Everything smaller is a Button:
 *    <Button size="md">Follow</Button>              ink: a small yes. Any number of them, one per row.
 *    <Button variant="outline">Following</Button>   the other choice, or a yes already said
 *    <Button variant="text">Not now</Button>        the way out, a side door
 *    <Button variant="danger">Delete account</Button>   red words at the left. It opens a sheet that asks, it never deletes by itself
 *    <Button variant="delete">Delete everything</Button> the red filled one, only inside that sheet, under a Bite that keeps things
 *    variant="media" = over a photo or video. size: lg 52 | md 44 | xl 60 (beside a Bite). See them all on /parts. */
export function Button({ variant = 'primary', size = 'lg', icon, children, href, className = '', full, busy, ...p }) {
  if (variant === 'primary' && size !== 'md') return <Bite full={!!full} icon={icon} href={href} busy={busy} className={className} {...p}>{children}</Bite>
  const kind = { primary: 'ink', soft: 'outline', gold: 'outline', ghost: 'text' }[variant] || variant
  const all = { className: `${/^(text|danger)$/.test(kind) ? '' : 'btn'} btn-${kind} ${full ? 'w-full' : ''} ${className}`, 'data-size': size, 'aria-busy': busy || undefined, ...p }, inner = busy ? <Dots /> : <>{icon}{children}</>
  return href ? <a href={href} target={/^https?:/.test(href) ? '_blank' : undefined} rel="noreferrer" {...all}>{inner}</a> : <button type="button" {...all}>{inner}</button>
}
/** Buttons side by side, the Bite last: it takes the room that is left, and its own full row when there is none. */
export const ButtonRow = ({ children, className = '', ...p }) => <div className={`btn-row ${className}`} {...p}>{children}</div>
/** Round, 44px. variant: 'light' (white, on colour, photo or map) | 'plain' (no fill). square = 18px corners with an outline. float = shadow. */
export function IconButton({ label, children, variant = 'light', size = 44, pressed, square, float, className = '', ...p }) {
  return <button type="button" aria-label={label} aria-pressed={pressed} data-plain={variant === 'plain' || undefined} data-square={square || undefined} data-float={float || undefined} className={`icon-btn ${className}`} style={{ width: Math.max(44, size), height: Math.max(44, size) }} {...p}>{children}</button>
}
export const BackBtn = ({ onClick, label = 'Back', light }) => <IconButton variant={light ? 'light' : 'plain'} onClick={onClick} label={label} data-fx="back"><Icon.Back size={24} /></IconButton>
export const CloseBtn = ({ onClick, label = 'Close', light }) => <IconButton variant={light ? 'light' : 'plain'} onClick={onClick} label={label} data-fx="x"><Icon.Close size={22} /></IconButton>
/** Minutes in a row. mins missing = the Go glyph. off = closed or too late. Give it an onClick and an aria-label. */
export const MinDisc = ({ mins, off, className = '', ...p }) => <button type="button" className={`min-disc ${className}`} data-off={off ? '' : undefined} {...p}>{mins == null ? <Icon.Go size={22} /> : <Mins n={mins} />}</button>
// ============================================================ food
const WHOLE = new Set()
/** The picture of a food. It shows when it is whole, never painted from the top down on a slow line. When it does not come (no signal), another size
 *  of the same food does, or nothing at all: the colour under it stands by itself. Never a broken picture. */
function Cut({ id, size, style, ...p }) {
  const sizes = [...new Set([size, 'm', 's', 'l'].map(s => cutUrl(id, s)))].filter(Boolean), n = useRef(0), src = sizes[0]
  const el = useCallback(e => { if (e && !WHOLE.has(src) && !(e.complete && e.naturalWidth)) e.style.visibility = 'hidden' }, [src])
  useLayoutEffect(() => { n.current = 0 }, [src])
  return <img key={src} ref={el} src={src} alt="" aria-hidden draggable={false} decoding="async" onLoad={e => { const x = e.currentTarget; WHOLE.add(src); if (x.style.visibility) { x.style.visibility = ''; run(x, [{ opacity: 0 }, { opacity: 1 }], { duration: 140, easing: 'ease-out' }) } }}
    onError={e => { const next = sizes[++n.current]; e.currentTarget.style.visibility = 'hidden'; if (next) e.currentTarget.src = next }} style={style} {...p} />
}
/** One cut-out. id from cuts.js, px = its longest side. Decoration only: the words beside it say what it is. */
export function Food({ id, px, size, shadow, eager, rotate, className = '', style }) {
  const [w, h] = shape(id), k = px / Math.max(w, h)
  return <Cut id={id} size={size || (px <= 84 ? 's' : 'm')} loading={eager ? 'eager' : 'lazy'} fetchPriority={eager ? 'high' : undefined} width={Math.round(w * k)} height={Math.round(h * k)} className={`pointer-events-none max-w-none ${shadow ? 'food-shadow' : ''} ${className}`} style={{ width: Math.round(w * k), height: Math.round(h * k), ...(rotate && { transform: `rotate(${rotate}deg)` }), ...style }} />
}
/** The square that stands for a place: the photo of its newest clip, else its food on its colour, a little bigger than the tile.
 *  Size comes from `size` (px) or from className. big = the whole block is the picture (grids, half-screen photos). tag = a node in the corner. */
export function FoodTile({ place, cover, size, big, tag, className = '' }) {
  const [bad, setBad] = useState(null), c = cutOf(place), photo = cover && bad !== cover, large = big || /\babsolute\b|aspect-/.test(className)
  return (
    <span className={`food-tile ${/\babsolute\b/.test(className) ? '' : 'relative'} grid place-items-center shrink-0 ${/\brounded/.test(className) || large ? '' : 'rounded-md'} ${photo || large ? 'overflow-hidden' : ''} ${className}`} style={{ background: photo ? undefined : c.tone[0], ...(size && { width: size, height: size }) }}>
      {photo ? <img src={cover} alt="" loading="lazy" decoding="async" draggable={false} onError={() => setBad(cover)} className="absolute inset-0 w-full h-full object-cover" />
        : large ? <><span aria-hidden className="absolute left-1/2 top-[56%] w-[112%] aspect-square rounded-full -translate-x-1/2 -translate-y-1/2" style={{ background: c.tone[3] }} /><Cut id={c.id} size="m" loading="lazy" className="absolute left-[-4%] top-[8%] w-[120%] h-[96%] max-w-none object-contain pointer-events-none" /></>
        : <Cut id={c.id} size="s" loading="lazy" className="absolute left-[-9.5%] top-[-9.5%] w-[119%] h-[119%] max-w-none object-contain pointer-events-none" />}
      {tag && <span className="absolute left-1.5 bottom-1.5 flex">{tag}</span>}
    </span>)
}
export const PlaceArt = FoodTile
/** A name as large as it can be. pad = px of the screen width it may not use (page side 20 + 20, more beside food). width overrules. */
export function BigName({ name, as: T = 'h1', pad = 40, width, max = 76, lines = 2, className = '', style, ...p }) {
  const f = useFrame(), px = fitName(name, width || f - pad, max, lines)
  return <T className={`display name m-0 ${className}`} style={{ fontSize: px, lineHeight: /[\u00c0-\u00ff]/.test(name) ? 1.17 : 1.04, maxWidth: width || f - pad, marginLeft: `${hang(name)}em`, ...style }} {...p}>{name}</T>
}
/** Your food colour, as style for a block that has its own (a card, a tile, a page). Same as tone() for a cut-out id. */
export const toneOfFood = id => { const [a, on, t, o] = toneFor(id); return { '--color-gold': a, '--color-on-gold': on, '--color-accent': t, '--color-circle': o } }

// "Been here". Places you have not been to get no tag (that is the normal case, so it says nothing).
export function StatusTag({ visited, small, className = '' }) {
  if (!visited) return null
  if (small) return <span role="img" aria-label="Been here" className="w-[18px] h-[18px] rounded-full bg-ink text-bg grid place-items-center shrink-0"><Icon.Check size={11} /></span>
  return <span className={`inline-flex items-center gap-1 h-6 px-2 rounded-full bg-white text-[#22130C] text-mini font-bold shrink-0 ${className}`}><Icon.Check size={12} />Been here</span>
}
// Neon dot + "Open until 11pm", or "Closed, opens 11am". Renders nothing when the hours are unknown.
export function OpenStatus({ place, short, className = '' }) {
  const { now } = useApp(), st = openState(place, now)
  if (place.gone && !place.away) return null
  if (!st.known) return st.holiday && place.hours ? <span className={`text-muted font-semibold ${className}`}>Holiday, call first</span> : null
  if (!st.open) return <span className={`inline-flex items-center gap-1.5 text-muted font-semibold ${className}`}>{short ? 'Closed' : st.label}</span>
  return <span className={`inline-flex items-center gap-1.5 text-neon font-semibold ${className}`}><span aria-hidden className="w-[7px] h-[7px] rounded-full bg-neon shrink-0" />{short ? 'Open' : st.label}</span>
}
/** The word Demo: beside a name, or in the corner of a tile (FoodTile tag). With onClick it is a button that explains itself. */
export const DemoTag = ({ onClick, on, className = '' }) => onClick ? <button type="button" onClick={e => { e.stopPropagation(); onClick(e) }} aria-label="Demo, what is this?" data-on={on || undefined} className={`demo-tag ${className}`}>Demo</button> : <span data-on={on || undefined} className={`demo-tag ${className}`}>Demo</span>
const demo = x => /^demo-/.test(x?.id || x?.key || '')

// ============================================================ people
const TONES = ['#D92D23', '#7D4526', '#6E2C8F', '#A31D2D', '#14713A', '#A84B08']
export const toneOf = id => TONES[[...String(id || '')].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % TONES.length]
/** A round face: photo, else the first letter, else (nobody known) a plain figure. A photo that does not load falls back to the letter. */
export function Avatar({ name, color, size = 46, ring, className = '', src }) {
  const [bad, setBad] = useState(null), px = { width: size, height: size }, r = `rounded-full shrink-0 ${ring ? 'ring-2 ring-white' : ''} ${className}`
  if (src && bad !== src) return <img src={src} alt="" aria-hidden draggable={false} onError={() => setBad(src)} className={`object-cover bg-raised ${r}`} style={px} />
  const ch = [...String(name || '').trim()][0]
  return ch ? <span aria-hidden className={`display grid place-items-center text-[#FFFBF2] ${r}`} style={{ ...px, background: color || TONES[0], fontSize: Math.round(size * 0.54), lineHeight: 1 }}>{ch}</span>
    : <span aria-hidden className={`grid place-items-end justify-center overflow-hidden bg-raised text-line ${r}`} style={px}><Icon.You size={Math.round(size * 0.8)} style={{ marginBottom: -Math.round(size * 0.06) }} /></span>
}
/** A person: their photo, or their first letter until they add one. p may be missing. */
export const Face = ({ p, size = 46, ring }) => <Avatar name={p?.name || p?.username} color={toneOf(p?.id)} size={size} ring={ring} src={fileUrl('avatars', p?.photo_path)} />
export const FaceStack = ({ people, size = 24, max = 3 }) => <span className="flex shrink-0">{people.slice(0, max).map((p, k) => <span key={p.id} className="rounded-full" style={{ marginLeft: k ? -Math.round(size * 0.3) : 0 }}><Face p={p} size={size} ring /></span>)}</span>
/** A person's name with room for the Demo tag: the name is cut, the tag never. */
export const Who = ({ p, name = p?.name || 'Someone', onDemo, className = '' }) => <span className={`flex items-center gap-2 min-w-0 ${className}`}><span className="truncate">{name}</span>{demo(p) && <DemoTag onClick={onDemo} />}</span>

// ============================================================ toast
// Always mounted so screen readers announce each message. Two seconds, flick it away. over = what it must stay above: 'page' (a
// button row at the foot), 'watch' (the row over the clip), else the tab bar. top = at the top, while a sheet is open.
export function Toast({ top, over }) {
  const { toast, setToast } = useApp()
  const slot = useRef(null), card = useRef(null), g = useRef(null), last = useRef(null), [, bump] = useState(0)
  if (toast) last.current = toast
  const show = toast || last.current, leaving = !toast && !!last.current
  useLayoutEffect(() => {
    const el = card.current; if (!el || !toast) return
    if (over === 'watch' && !top) { // over the clip: above the name and all the buttons of the card you look at, whatever their height
      const box = slot.current.parentElement.getBoundingClientRect(), foot = [...document.querySelectorAll('[data-tab=watch] .foot')].map(x => x.getBoundingClientRect()).find(q => q.top > box.top + 150 && q.bottom < box.bottom + 40)
      if (foot) Object.assign(slot.current.style, { bottom: Math.round(box.bottom - foot.top + 12) + 'px', paddingRight: '76px' }) // and beside the heart, not on it
    }
    if (reduced()) { el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150 }); return }
    run(el, [{ translate: `0 ${top ? -16 : 16}px`, opacity: 0 }, { translate: '0 0', opacity: 1 }], { duration: 220, easing: EASE.out, id: 'toast-in' })
  }, [toast?.k]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!toast || toast.undo) return undefined; const t = setTimeout(() => setToast(null), 2000); return () => clearTimeout(t) }, [toast?.k]) // eslint-disable-line react-hooks/exhaustive-deps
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
    <div ref={slot} key={over === 'watch'} aria-live="polite" role="status" className="absolute z-[60] inset-x-0 flex justify-center px-5 pointer-events-none" style={top ? { top: 'max(16px, env(safe-area-inset-top))' } : { bottom: over === 'page' ? 'calc(max(14px, env(safe-area-inset-bottom)) + 92px + var(--kb, 0px))' : `calc(var(--navfull) + ${over === 'watch' ? 104 : 28}px)` }}>
      {show && <div ref={card} key={show.k} data-testid="toast" inert={leaving || undefined} aria-hidden={leaving || undefined} onPointerDown={down} onPointerMove={move} onPointerUp={release} onPointerCancel={release}
        className={`max-w-full flex items-center gap-2 rounded-md bg-[#22130C] text-white text-ui font-semibold min-h-12 shadow-float ring-1 ring-[rgb(255_251_242/.18)] pointer-events-auto ${show.undo ? 'pl-5 pr-1.5 py-0.5' : 'px-5 py-3 text-center'}`} style={{ touchAction: 'none' }}>
        <span>{show.m}</span>
        {show.undo && <button onClick={() => show.undo()} className="shrink-0 h-11 px-3.5 text-[#FFB81C] font-bold">{show.label || 'Undo'}</button>}
      </div>}
    </div>)
}

// ============================================================ tab bar and rail
export const TAB_ITEMS = [['watch', 'Watch', Icon.Watch], ['discover', 'Discover', Icon.Discover], ['pick'], ['friends', 'Friends', Icon.FriendsTab], ['you', 'You', Icon.You]]
// Screens that live under a tab: the Map under Discover, Saved under You.
export const tabOf = t => ({ map: 'discover', saved: 'you' })[t] || t
const New = ({ n }) => <span className="absolute -top-0.5 -right-1 w-[14px] h-[14px] rounded-full bg-[#D92D23] border-2 border-white" role="img" aria-label={`${n} new`} />
// ---- PICK: the button in the middle. Real food on its colour, one bite already gone. It never moves by itself: when the food on
// the screen changes, another food rolls in, always a different one ("or this?"). Press it and it is bitten once more.
const MENU = { early: ['pancakes', 'c2', 'croissant', 'toast'], day: ['burger_2', 'sushi', 'st', 'ramen', 'p2', 'dumplings', 'bowl', 'hotdog2'] }
function usePickFood(seen, mins) {
  const list = mins >= 300 && mins < 660 ? MENU.early : MENU.day, i = useRef(0), was = useRef(seen)
  const like = id => id === seen || (seen === 'burger' && id === 'burger_2') || (seen === 'pizza' && id === 'p2') || (seen === 'steak' && id === 'st') || (seen === 'coffee' && id === 'c2')
  if (was.current !== seen) { was.current = seen; i.current++ }
  while (like(list[i.current % list.length])) i.current++
  return list[i.current % list.length]
}
/** here = the place you are at or heading to: then the button is I'M HERE, in that place's colour with its food and a pin. */
function PickDisc({ id, here, size }) {
  const old = useRef(id), box = useRef(null), [gone, setGone] = useState(null)
  useLayoutEffect(() => {
    const p = old.current; old.current = id; if (p === id || reduced()) return undefined
    setGone(p); run(box.current, [{ transform: 'translateX(104%) rotate(80deg)' }, { transform: 'none' }], { duration: 420, easing: EASE.out, id: 'pick-in' })
    const t = setTimeout(() => setGone(null), 420); return () => clearTimeout(t)
  }, [id])
  const px = Math.round(size * 1.06)
  return (
    <span className="pick-disc" data-here={here ? '' : undefined} style={{ width: size, height: size, ...toneOfFood(id) }}>
      <span className="pick-plate">{gone && <span key={gone} className="pick-food pick-out"><Food id={gone} px={px} eager /></span>}<span ref={box} className="pick-food"><Food id={id} px={px} eager /></span></span>
      {here && <span className="pick-pin"><Icon.Here size={Math.round(size * 0.3)} /></span>}
    </span>)
}
// Until somebody used it once, it says what it does. After that one word is enough. (sb-pick-v1 is written by the first tap in Pick.jsx.)
const used = () => { try { return !!JSON.parse(localStorage.getItem('sb-pick-v1'))?.seen } catch { return true } }
const pickSays = (here, room) => (here ? [`I\u2019m here, check in at ${here.name}`, <>I&#8217;m here</>] : room && !used() ? ['Pick for me', 'Pick for me'] : ['Pick my food', 'Pick'])
/** seen = the food on the screen now (its id in crave.js), mins = the clock, here = see PickDisc. */
export function TabBar({ tab, go, onPick, unread = 0, inert, trip, here, seen, mins = 1100 }) {
  const active = tabOf(tab), clip = useSeen(), next = usePickFood(tab === 'watch' ? clip || seen : seen, mins), id = here ? cutOf(here).id : next, [say, word] = pickSays(here, true)
  return (
    <nav data-navbar data-dock={trip ? '' : undefined} aria-label="Main" inert={inert} className="navbar absolute bottom-0 inset-x-0 z-20">
      <div className="navbar-bg" aria-hidden />
      <div className="relative px-1.5">{trip}
        <div className="flex">{TAB_ITEMS.map(([t, label, Ic]) => {
          if (t === 'pick') return <button key={t} type="button" data-float data-testid="pick-btn" onClick={onPick} aria-label={say} className="tab tab-pick"><PickDisc id={id} here={here} size={trip ? 46 : 62} /><span className="pick-word">{word}</span></button>
          const on = active === t
          return <button key={t} type="button" onClick={() => go(t)} aria-label={t === 'friends' && unread > 0 && !on ? `${label}, ${unread} new` : label} aria-current={on ? 'page' : undefined} className="tab"><span data-ic><Ic size={26} />{t === 'friends' && unread > 0 && !on && <New n={unread} />}</span>{label}</button>
        })}</div></div>
    </nav>)
}
// wide: mark, the four tabs as rows, Pick large under them. land: a slim rail of the same five.
export function NavRail({ tab, go, onPick, onCheckIn, unread = 0, layout, inert, here, seen, mins = 1100 }) {
  const active = tabOf(tab), clip = useSeen(), next = usePickFood(tab === 'watch' ? clip || seen : seen, mins), id = here ? cutOf(here).id : next, [say, word] = pickSays(here)
  if (layout === 'land') return (
    <nav data-rail aria-label="Main" inert={inert} className="relative z-10 shrink-0 h-full w-[calc(76px+env(safe-area-inset-left))] pl-[env(safe-area-inset-left)] bg-white shadow-float flex flex-col justify-center gap-0.5">
      {TAB_ITEMS.map(([t, label, Ic]) => {
        if (t === 'pick') return <button key={t} type="button" data-testid="pick-btn" onClick={onPick} aria-label={say} className="rail-btn tab-pick py-1.5 flex flex-col items-center gap-0.5"><PickDisc id={id} here={here} size={56} /><span className="pick-word">{word}</span></button>
        const on = active === t
        return <button key={t} type="button" onClick={() => go(t)} aria-label={t === 'friends' && unread > 0 && !on ? `${label}, ${unread} new` : label} aria-current={on ? 'page' : undefined} className={`rail-btn mr-2 h-[56px] rounded-r-md flex flex-col items-center justify-center gap-0.5 text-mini ${on ? 'bg-gold text-on-gold font-extrabold' : 'text-muted font-semibold hover:text-ink'}`}><span data-ic className="relative"><Ic size={24} />{t === 'friends' && unread > 0 && !on && <New n={unread} />}</span>{label}</button>
      })}
    </nav>)
  return (
    <nav data-rail aria-label="Main" inert={inert} className="relative z-10 shrink-0 h-full w-[208px] min-[1280px]:w-[240px] bg-white shadow-float flex flex-col pt-7 pb-6 overflow-y-auto overflow-x-clip hide-scroll">
      <div className="flex items-center gap-2.5 px-5 mb-8"><Logo size={36} /><span className="display text-[24px] leading-7">ScrollBite</span></div>
      <div className="flex flex-col gap-1 pr-4">
        {TAB_ITEMS.filter(i => i[0] !== 'pick').map(([t, label, Ic]) => {
          const on = active === t
          return <button key={t} type="button" onClick={() => go(t)} aria-current={on ? 'page' : undefined} className={`rail-btn h-[52px] rounded-r-md flex items-center gap-3.5 pl-5 pr-3 text-[16px] text-left ${on ? 'bg-gold text-on-gold font-extrabold' : 'text-soft font-semibold hover:bg-bg hover:text-ink'}`}><span data-ic className="relative"><Ic size={25} />{t === 'friends' && unread > 0 && !on && <New n={unread} />}</span>{label}</button>
        })}
      </div>
      <button type="button" data-testid="pick-btn" onClick={onPick} aria-label={say} className="tab-pick rail-btn mt-8 mx-5 flex flex-col items-start gap-2 text-left"><PickDisc id={id} here={here} size={132} /><span className="pick-word !text-[34px] !leading-[36px]">{word}</span></button>
      <p className="px-5 mt-1 text-cap text-muted">{here ? here.name : 'Three taps, one place.'}</p>
      {!here && <div className="mt-auto px-5 pt-6"><Button variant="text" onClick={onCheckIn} aria-label="Check in where you are">Check in</Button></div>}
    </nav>)
}

/** A load that failed: what happened and one button. */
export const Failed = ({ text, onRetry, className = '' }) => <div className={`px-5 py-4 flex items-center gap-4 ${className}`} role="alert" data-testid="failed"><Food id="fries" px={64} /><div className="min-w-0 text-left"><p className="text-ui font-semibold">{text}</p><Button size="md" variant="outline" className="mt-2" onClick={onRetry}>Try again</Button></div></div>
export const Bone = ({ className = '' }) => <span aria-hidden className={`sk block ${/\brounded/.test(className) ? '' : 'rounded-md'} ${className}`} />
/** The colour of the phone's own bar at the top. App sets it per tab; a page with its own colour says so with useBar('#...'). */
const bars = []; let base = '#FFFBF2'
const paint = () => document.querySelector('meta[name=theme-color]')?.setAttribute('content', bars.at(-1)?.c || base)
export const setBar = c => { base = c; paint() }
export const useBar = c => useLayoutEffect(() => { if (!c) return undefined; const x = { c }; bars.push(x); paint(); return () => { bars.splice(bars.indexOf(x), 1); paint() } }, [c])

// App mark: a plate with a bite out of it and a play cut through. Same drawing as the Home Screen icon (scripts/icons.py).
export const Logo = ({ size = 64, className = 'text-[#FFB81C]' }) => <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden className={className} dangerouslySetInnerHTML={{ __html: MARK }} />

/** "now", "12m", "3h", "2d", "Dec 3" */
export const ago = ts => { const m = Math.max(0, (Date.now() - ts) / 60000); return m < 1 ? 'now' : m < 60 ? `${Math.floor(m)}m` : m < 1440 ? `${Math.floor(m / 60)}h` : m < 10080 ? `${Math.floor(m / 1440)}d` : new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) }
export const dayWord = ts => { const s = new Date(); s.setHours(0, 0, 0, 0); const n = Math.ceil((s - ts) / 864e5); return n <= 0 ? 'today' : n === 1 ? 'yesterday' : n < 7 ? `${n} days ago` : new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) }
export const possessive = n => (/s$/i.test(n) ? `${n}\u2019` : `${n}\u2019s`)
