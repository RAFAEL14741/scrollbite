// rows.jsx — pieces that know the app's data and are used by more than one screen: a place in a list, its minutes,
// the location row, clips as a grid, and the page a guest sees on a tab that needs an account.
import { useRef } from 'react'
import { useApp } from './store'
import { legOf } from './places'
import { openState } from './hours'
import { coverUrl } from './feed'
import { Icon, Bite, Button, BigName, DemoTag, FoodTile, Food, MinDisc, StatusTag } from './ui'
import { outside } from './inapp'

/** Quiet rows, for Settings, a person's menu, a list of links. No boxes, no group titles: a wide band of plate between groups says "something else".
 *    <Rows><Line label="Eating near" value="Mayfair" onClick={..} /><Switch label="Sound" .. /></Rows>
 *    <Rows><Line label="Delete account" danger onClick={..} /></Rows>
 *  Line: 60 high, words 17px. value = what it is now, at the right (then no arrow). note = small second line. end = a node instead of the arrow (null = none). */
export const Rows = ({ children, className = '' }) => <div className={`rows ${className}`}>{children}</div>
export function Line({ label, value, note, end, icon, danger, onClick, href, disabled, ...p }) {
  const all = { className: `row-press w-full min-h-[60px] py-2 flex items-center gap-4 text-left text-t4 font-semibold ${danger ? 'text-danger' : ''}`, ...p }
  const inner = <>{icon}<span className="flex-1 min-w-0"><span className="block [overflow-wrap:anywhere]">{label}</span>{note && <span className="block mt-0.5 text-cap font-medium text-muted">{note}</span>}</span>
    {value != null && <span className="shrink-0 max-w-[50%] truncate font-bold">{value}</span>}{end !== undefined ? end : value == null && !danger && (onClick || href) ? <Icon.ChevronRight size={18} className="text-muted shrink-0" /> : null}</>
  return href ? <a href={href} {...all}>{inner}</a> : onClick ? <button type="button" onClick={onClick} disabled={disabled} {...all}>{inner}</button> : <div {...all}>{inner}</div>
}

/** How long it takes you to get to a place, as a disc that opens the route. Without your location it says Go. */
export function GoPill({ place, className = '' }) {
  const { nav, now, spot } = useApp(), leg = legOf(place, spot, now)
  return <MinDisc mins={leg.real ? leg.mins : undefined} off={!leg.ok} className={className} onClick={e => { e.stopPropagation(); nav(`/go/${place.key}`) }} aria-label={`Go there: ${place.name}`} />
}
const low = t => t.charAt(0).toLowerCase() + t.slice(1)
/** A place in a list. cover = photo of its newest clip. sub = second line instead of kind and hours. right = node instead of the minutes (null = none). tag = node beside the name. */
export function PlaceRow({ place, cover, onOpen, right, sub, tag }) {
  const { openPlace, visited, spot, now } = useApp(), ref = useRef(null), leg = legOf(place, spot, now), st = openState(place, now)
  return (
    <li className="flex items-center gap-1 pr-5" data-testid="place-row" data-key={place.key}>
      <button type="button" onClick={() => (onOpen ? onOpen(place) : openPlace(place, cover ? ref.current : null))} className="row-press flex-1 min-w-0 flex items-center gap-4 pl-5 pr-1.5 py-2 min-h-20 text-left">
        <span ref={ref} className="shrink-0"><FoodTile place={place} cover={cover} size={64} /></span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2"><span className="text-t4 font-bold line-clamp-2 [overflow-wrap:anywhere]">{place.name}</span><StatusTag small visited={visited(place)} />{tag}</span>
          <span className="mt-0.5 block text-cap font-semibold text-muted line-clamp-2 text-pretty">{/* two lines: the hour at the end is what you need */}{sub || [(place.cuisine || '').split(',')[0], st.known ? low(st.label) : leg.dist].filter(Boolean).join(', ')}</span>
        </span>
      </button>{right === undefined ? !place.away && <GoPill place={place} /> : right}</li>)
}

/** One quiet row that asks for the location, gone once we have it. When it was refused it says so and offers the areas. */
export function LocationAsk({ className = '' }) {
  const { gps, gpsState, findMe, setSheet, phone } = useApp(); if (gps) return null
  const bad = ['denied', 'lost', 'none'].includes(gpsState), busy = gpsState === 'busy', ask = () => outside(setSheet, 'use your location') || findMe().catch(() => {})
  const dot = <span aria-hidden className="w-11 h-11 rounded-full bg-[#2F6BFF] text-white grid place-items-center shrink-0"><Icon.Locate size={22} /></span>
  if (!bad) return (
    <button type="button" onClick={ask} disabled={busy} aria-label="Use my location" data-testid="location-ask" className={`row-press w-full min-h-[60px] px-5 flex items-center gap-4 text-left ${className}`}>
      {dot}<span className="flex-1 min-w-0"><span className="block text-t4 font-bold">{busy ? 'Looking for you' : 'Use my location'}</span><span className="block mt-0.5 text-cap font-semibold text-muted">Real walking times. Now from {phone.area}.</span></span><Icon.ChevronRight size={18} className="text-muted" /></button>)
  return (
    <div className={`px-5 flex items-start gap-4 ${className}`} data-testid="location-ask">{dot}
      <div className="flex-1 min-w-0"><p className="text-t4 font-bold">{gpsState === 'denied' ? 'Location is off' : 'We could not find you'}</p>
        <p className="mt-0.5 text-cap font-semibold text-muted">{gpsState === 'denied' ? 'Turn it on in your phone settings, or pick your area.' : 'Step near a window or outside and try again, or pick your area.'}</p>
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1"><Button size="md" variant="outline" disabled={busy} onClick={ask}>{busy ? 'Looking' : 'Try again'}</Button><Button variant="text" onClick={() => setSheet({ type: 'area' })}>Pick an area</Button></div></div>
    </div>)
}

/** Clips edge to edge, 3px apart. One clip fills the width, two share it, from three on the first one is large. Never a stamp with a hole beside it.
 *  lead={false} = small from the start (a second group on the same page). */
export function ClipGrid({ clips, place, lead = true }) {
  const { setSheet } = useApp(), n = clips.length, big = lead && n > 2
  return <ul className={`grid gap-[3px] ${n < 3 ? (n === 1 ? 'grid-cols-1' : 'grid-cols-2') : 'grid-cols-3'}`} data-testid="clip-grid">{clips.map((c, i) => <li key={c.id} className={big && i === 0 ? 'col-span-2 row-span-2' : ''}><button type="button" onClick={() => setSheet({ type: 'clip', clip: c, place: place || null, play: true })} aria-label={`Clip${c.dish ? ': ' + c.dish : ''} by ${c.author.name}`} className={`relative block w-full h-full overflow-hidden bg-raised ${n === 1 ? 'aspect-[13/14]' : 'aspect-[9/14]'}`}>
    {coverUrl(c) ? <img src={coverUrl(c)} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover" /> : <span className="absolute inset-0 grid place-items-center text-line"><Icon.Play size={30} /></span>}
    {/^demo-/.test(c.id) && <span className="absolute left-2 top-2"><DemoTag on /></span>}
    {c.as_shop && <span className="absolute left-2 top-2 h-6 px-2 rounded-full bg-white text-ink text-mini font-bold grid place-items-center">From the shop</span>}
    {c.dish && <span className="absolute inset-x-0 bottom-0 pt-8 px-2.5 pb-2 text-left bg-gradient-to-t from-[rgb(34_19_12/.8)] to-transparent"><span className="block text-cap font-bold text-white line-clamp-2">{c.dish}</span></span>}
  </button></li>)}</ul>
}

/** Signed out on Friends or You: a whole page of food colour that says what an account is for. cut = the food. children = quiet buttons at the foot. */
export function GuestPanel({ title, text, cut = 'st', children }) {
  const { nav } = useApp()
  return (
    <div className="on-food bleed relative overflow-clip flex flex-col min-h-[calc(100%-var(--barh)-env(safe-area-inset-top))]" data-testid="guest">
      <div className="px-5 pt-3 relative z-10"><BigName as="h2" name={title} max={55} lines={3} /><p className="mt-3 text-body font-semibold max-w-[300px]">{text}</p></div>
      <div aria-hidden className="relative flex-1 min-h-[210px] land:min-h-[150px]"><Food id={cut} px={300} eager shadow className="absolute -right-[52px] top-1/2 -translate-y-1/2" /></div>
      <div className="relative z-10 px-5 pb-6"><Bite sub="Free, about a minute" aria-label="Join" onClick={() => nav('/join')}>Join</Bite>
        <div className="mt-2 flex flex-wrap justify-center gap-x-6"><Button variant="text" onClick={() => nav('/signin')}>I have an account</Button>{children}</div></div>
    </div>)
}
