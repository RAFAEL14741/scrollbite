// ui.jsx — the parts every screen is made of. "The Bite": real food cut out on flat food colour, one bite shape, big letters.
// Food is a photo (cuts.js). Everything you can press is a plain solid shape. One Bite button per screen.
import { MARK } from './mark'
import { isValidElement, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { fileUrl } from './db'
import { openState } from './hours'
import { useApp } from './store'
import { cut as cutUrl, cutOf, shape, toneFor } from './cuts'
import { fitName, ems, hang, useFrame } from './fit'
import { reduced, springTo, rubber, velocity, impact, success } from './fx'
import { run, turn, EASE, useDone } from './motion'
import * as router from './router'
import { useLayout } from './layout'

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
/** Minutes in a row. mins missing = the Go glyph. off = closed or too late. Give it an onClick and an aria-label. */
export const MinDisc = ({ mins, off, className = '', ...p }) => <button type="button" className={`min-disc ${className}`} data-off={off ? '' : undefined} {...p}>{mins == null ? <Icon.Go size={22} /> : <Mins n={mins} />}</button>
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

// ============================================================ food
/** One cut-out. id from cuts.js, px = its longest side. Decoration only: the words beside it say what it is. */
export function Food({ id, px, size, shadow, eager, rotate, className = '', style }) {
  const [w, h] = shape(id), k = px / Math.max(w, h)
  return <img src={cutUrl(id, size || (px <= 84 ? 's' : 'm'))} alt="" aria-hidden draggable={false} decoding="async" loading={eager ? 'eager' : 'lazy'} fetchPriority={eager ? 'high' : undefined} width={Math.round(w * k)} height={Math.round(h * k)} className={`pointer-events-none max-w-none ${shadow ? 'food-shadow' : ''} ${className}`} style={{ width: Math.round(w * k), height: Math.round(h * k), ...(rotate && { transform: `rotate(${rotate}deg)` }), ...style }} />
}
/** The square that stands for a place: the photo of its newest clip, else its food on its colour, a little bigger than the tile.
 *  Size comes from `size` (px) or from className. big = the whole block is the picture (grids, half-screen photos). tag = a node in the corner. */
export function FoodTile({ place, cover, size, big, tag, className = '' }) {
  const [bad, setBad] = useState(null), c = cutOf(place), photo = cover && bad !== cover, large = big || /\babsolute\b|aspect-/.test(className)
  return (
    <span className={`food-tile ${/\babsolute\b/.test(className) ? '' : 'relative'} grid place-items-center shrink-0 ${/\brounded/.test(className) || large ? '' : 'rounded-md'} ${photo || large ? 'overflow-hidden' : ''} ${className}`} style={{ background: photo ? undefined : c.tone[0], ...(size && { width: size, height: size }) }}>
      {photo ? <img src={cover} alt="" loading="lazy" decoding="async" draggable={false} onError={() => setBad(cover)} className="absolute inset-0 w-full h-full object-cover" />
        : large ? <><span aria-hidden className="absolute left-1/2 top-[56%] w-[112%] aspect-square rounded-full -translate-x-1/2 -translate-y-1/2" style={{ background: c.tone[3] }} /><img src={c.m} alt="" aria-hidden draggable={false} decoding="async" loading="lazy" className="absolute left-[-4%] top-[8%] w-[120%] h-[96%] max-w-none object-contain pointer-events-none" /></>
        : <img src={c.s} alt="" aria-hidden draggable={false} decoding="async" loading="lazy" className="absolute left-[-9.5%] top-[-9.5%] w-[119%] h-[119%] max-w-none object-contain pointer-events-none" />}
      {tag && <span className="absolute left-1.5 bottom-1.5 flex">{tag}</span>}
    </span>)
}
export const PlaceArt = FoodTile
/** A name on a label that sticks to the left edge of a photo or the screen. */
export const Sign = ({ children, className = '', ...p }) => <span className={`sign ${className}`} {...p}>{children}</span>
/** A name as large as it can be. pad = px of the screen width it may not use (page side 20 + 20, more beside food). width overrules. */
export function BigName({ name, as: T = 'h1', pad = 40, width, max = 76, lines = 2, className = '', style, ...p }) {
  const f = useFrame(), px = fitName(name, width || f - pad, max, lines)
  return <T className={`display name m-0 ${className}`} style={{ fontSize: px, lineHeight: /[\u00c0-\u00ff]/.test(name) ? 1.17 : 1.04, maxWidth: width || f - pad, marginLeft: `${hang(name)}em`, ...style }} {...p}>{name}</T>
}
export function PlaceName({ place, as: T = 'h1', size = 'lg', className = '' }) {
  const S = { xl: 'text-[36px] leading-[38px]', lg: 'text-t1', md: 'text-t2', sm: 'text-t4' }
  return <T className={`display name m-0 text-ink ${S[size]} ${className}`}>{place.name}</T>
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
  if (!st.known) return st.holiday && place.hours ? <span className={`text-muted font-semibold ${className}`}>Holiday, call first</span> : null
  if (!st.open) return <span className={`inline-flex items-center gap-1.5 text-muted font-semibold ${className}`}>{short ? 'Closed' : st.label}</span>
  return <span className={`inline-flex items-center gap-1.5 text-neon font-semibold ${className}`}><span aria-hidden className="w-[7px] h-[7px] rounded-full bg-neon shrink-0" />{short ? 'Open' : st.label}</span>
}
export const OsmCredit = ({ className = '' }) => <p className={`text-mini text-muted ${className}`}>Places from <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="inline-flex items-center min-h-11 underline underline-offset-2">© OpenStreetMap contributors</a></p>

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

// ============================================================ sheets
// Bottom sheet: opens on the drawer curve, follows the finger, snaps or closes by where a flick would land.
// Traps focus (Tab wraps inside), Escape closes, the phone's Back button closes it (router layer), and the app behind
// it is inert (the shell sets `inert` while a sheet is open). Open one with setSheet({ type, ...props }).
// cut = a cut-out id: food that sits on the top right corner. The outer box moves and never clips, the inner one scrolls.
export function Sheet({ title, onClose, children, label, cut }) {
  const id = useId(), box = useRef(null), dim = useRef(null), xb = useRef(null)
  const dlg = useLayout() === 'wide' // tablet / desktop: a centred dialog that fades and lifts 36px instead of a bottom sheet
  const OFF = () => (dlg ? 36 : H())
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
  const x = <button ref={xb} onClick={() => close()} aria-label="Close" className="icon-btn !bg-raised"><Icon.Close size={20} /></button>
  return (
    <div className="absolute inset-0 z-50 flex items-end justify-center wide:items-center wide:p-6" style={{ paddingBottom: 'var(--kb, 0px)' }} onClick={() => close()}>
      <div ref={dim} className="absolute inset-0" style={{ background: 'rgb(34 19 12 / .45)', opacity: 0 }} />
      <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={title ? id : undefined} aria-label={title ? undefined : label} onClick={e => e.stopPropagation()} className="relative flex flex-col w-full max-h-[88%] land:max-w-[620px] wide:max-w-[520px] wide:max-h-full rounded-t-xl wide:rounded-xl bg-surface outline-none" style={{ transform: dlg ? 'translate3d(0,36px,0)' : 'translate3d(0,100%,0)', opacity: dlg ? 0 : undefined, willChange: 'transform' }}>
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

// ============================================================ toast
// Always mounted so screen readers announce each message. Two seconds, flick it away. over = what it must stay above: 'page' (a
// button row at the foot), 'watch' (the row over the clip), else the tab bar. top = at the top, while a sheet is open.
export function Toast({ top, over }) {
  const { toast, setToast } = useApp()
  const card = useRef(null), g = useRef(null), last = useRef(null), [, bump] = useState(0)
  if (toast) last.current = toast
  const show = toast || last.current, leaving = !toast && !!last.current
  useLayoutEffect(() => {
    const el = card.current; if (!el || !toast) return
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
    <div aria-live="polite" role="status" className="absolute z-[60] inset-x-0 flex justify-center px-5 pointer-events-none" style={top ? { top: 'max(16px, env(safe-area-inset-top))' } : { bottom: over === 'page' ? 'calc(max(14px, env(safe-area-inset-bottom)) + 92px + var(--kb, 0px))' : `calc(var(--navfull) + ${over === 'watch' ? 104 : 28}px)` }}>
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
const pickSays = here => (here ? [`I\u2019m here, check in at ${here.name}`, <>I&#8217;m here</>] : ['Pick my food', 'Pick'])
/** seen = the food on the screen now (its id in crave.js), mins = the clock, here = see PickDisc. */
export function TabBar({ tab, go, onPick, unread = 0, inert, trip, here, seen, mins = 1100 }) {
  const active = tabOf(tab), next = usePickFood(seen, mins), id = here ? cutOf(here).id : next, [say, word] = pickSays(here)
  return (
    <nav data-navbar data-dock={trip ? '' : undefined} aria-label="Main" inert={inert} className="navbar absolute bottom-0 inset-x-0 z-20">
      <div className="navbar-bg" aria-hidden />
      <div className="relative px-1.5">{trip}
        <div className="flex">{TAB_ITEMS.map(([t, label, Ic]) => {
          if (t === 'pick') return <button key={t} type="button" data-float data-testid="pick-btn" onClick={onPick} aria-label={say} className="tab tab-pick"><PickDisc id={id} here={here} size={trip ? 46 : 62} /><span className="pick-word">{word}</span></button>
          const on = active === t
          return <button key={t} type="button" onClick={() => go(t)} aria-label={label} aria-current={on ? 'page' : undefined} className="tab"><span data-ic><Ic size={26} />{t === 'friends' && unread > 0 && !on && <New n={unread} />}</span>{label}</button>
        })}</div></div>
    </nav>)
}
// wide: mark, the four tabs as rows, Pick large under them. land: a slim rail of the same five.
export function NavRail({ tab, go, onPick, onCheckIn, unread = 0, layout, inert, here, seen, mins = 1100 }) {
  const active = tabOf(tab), next = usePickFood(seen, mins), id = here ? cutOf(here).id : next, [say, word] = pickSays(here)
  if (layout === 'land') return (
    <nav data-rail aria-label="Main" inert={inert} className="relative z-10 shrink-0 h-full w-[calc(76px+env(safe-area-inset-left))] pl-[env(safe-area-inset-left)] bg-white shadow-float flex flex-col justify-center gap-0.5">
      {TAB_ITEMS.map(([t, label, Ic]) => {
        if (t === 'pick') return <button key={t} type="button" data-testid="pick-btn" onClick={onPick} aria-label={say} className="rail-btn tab-pick py-1.5 flex flex-col items-center gap-0.5"><PickDisc id={id} here={here} size={56} /><span className="pick-word">{word}</span></button>
        const on = active === t
        return <button key={t} type="button" onClick={() => go(t)} aria-label={label} aria-current={on ? 'page' : undefined} className={`rail-btn mr-2 h-[56px] rounded-r-md flex flex-col items-center justify-center gap-0.5 text-mini ${on ? 'bg-gold text-on-gold font-extrabold' : 'text-muted font-semibold hover:text-ink'}`}><span data-ic className="relative"><Ic size={24} />{t === 'friends' && unread > 0 && !on && <New n={unread} />}</span>{label}</button>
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
/** A load that failed: what happened and one button. */
export const Failed = ({ text, onRetry, className = '' }) => <div className={`px-5 py-4 flex items-center gap-4 ${className}`} role="alert" data-testid="failed"><Food id="fries" px={64} /><div className="min-w-0 text-left"><p className="text-ui font-semibold">{text}</p><Button size="md" variant="outline" className="mt-2" onClick={onRetry}>Try again</Button></div></div>
/** Section title. sub = one spoken line, action = a node at the right. */
export const H2 = ({ children, sub, action }) => (
  <div className="px-5 flex items-end justify-between gap-3"><div className="min-w-0"><h2 className="display name text-t1">{children}</h2>{sub && <p className="human text-say3 text-soft mt-0.5">{sub}</p>}</div>{action}</div>)
export const Bone = ({ className = '' }) => <span aria-hidden className={`sk block ${/\brounded/.test(className) ? '' : 'rounded-md'} ${className}`} />
export const RowBones = ({ n = 4 }) => <div className="px-5" aria-hidden data-testid="bones">{Array.from({ length: n }, (_, i) => <div key={i} className="h-20 flex items-center gap-4"><Bone className="w-16 h-16 shrink-0" /><span className="flex-1"><Bone className="h-4 w-1/2 rounded-[8px]" /><Bone className="h-3 w-1/3 mt-2.5 rounded-[6px]" /></span><Bone className="w-[52px] h-[52px] rounded-full" /></div>)}</div>

/** The colour of the phone's own bar at the top. App sets it per tab; a page with its own colour says so with useBar('#...'). */
const bars = []; let base = '#FFFBF2'
const paint = () => document.querySelector('meta[name=theme-color]')?.setAttribute('content', bars.at(-1)?.c || base)
export const setBar = c => { base = c; paint() }
export const useBar = c => useEffect(() => { if (!c) return undefined; const x = { c }; bars.push(x); paint(); return () => { bars.splice(bars.indexOf(x), 1); paint() } }, [c])

// App mark: a plate with a bite out of it and a play cut through. Same drawing as the Home Screen icon (scripts/icons.py).
export const Logo = ({ size = 64, className = 'text-[#FFB81C]' }) => <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden className={className} dangerouslySetInnerHTML={{ __html: MARK }} />

// "Dec 16, 7:48pm"
export const stamp = ts => { const d = new Date(ts); return `${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}, ${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(' ', '').toLowerCase()}` }
/** "now", "12m", "3h", "2d", "Dec 3" */
export const ago = ts => { const m = Math.max(0, (Date.now() - ts) / 60000); return m < 1 ? 'now' : m < 60 ? `${Math.floor(m)}m` : m < 1440 ? `${Math.floor(m / 60)}h` : m < 10080 ? `${Math.floor(m / 1440)}d` : new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) }
export const dayWord = ts => { const s = new Date(); s.setHours(0, 0, 0, 0); const n = Math.ceil((s - ts) / 864e5); return n <= 0 ? 'today' : n === 1 ? 'yesterday' : n < 7 ? `${n} days ago` : new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) }
export const possessive = n => (/s$/i.test(n) ? `${n}\u2019` : `${n}\u2019s`)
