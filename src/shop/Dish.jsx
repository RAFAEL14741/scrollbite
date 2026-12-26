// Dish.jsx — the picture of one dish, in the three ways a dish can look: a photo; a cut-out of that kind of food on its colour (for a real place always marked "Example picture");
// or, when we have neither, an empty white plate with its name on it. And the deck of them on top of a place page.
import { useEffect, useRef, useState } from 'react'
import { breakName } from '../fit2'
import { ems, fitName } from '../fit'
import { useLayout } from '../layout'
import { reduced } from '../fx'
import { EASE, run } from '../motion'
import { priceOf } from '../db/shops'
import { inView, useDeck } from '../deck'
import { Food, Icon, IconButton } from '../ui'
import { pic, picSmall } from './PageParts'
import '../swipe.css'

/** Before and next. On a phone the finger does it: there they are only heard, and seen once a key or a switch stands on them. */
export function Turns({ i, n, step, wide, before, next }) {
  const one = (label, cls, by, icon) => { const b = <IconButton float label={label} className={cls} onClick={() => step(by)}>{icon}</IconButton>; return wide ? b : <span className="sr-only focus-within:not-sr-only">{b}</span> }
  return <>{i > 0 && one(before, 'dishes-prev', -1, <Icon.Back size={24} />)}{i < n - 1 && one(next, 'dishes-next', 1, <Icon.ChevronRight size={24} />)}</>
}
/** "$12", or "from $12" when there are more sizes. */
export const priceSay = d => (d.from && d.cents != null ? 'from ' : '') + priceOf(d)
export const shotOf = d => d.photo || pic(d.photo_path)
export const smallOf = d => d.photo || picSmall(d.photo_path)
/** The white plate with the name on it. px = its size. */
export function NamePlate({ name, px }) {
  const size = Math.min(fitName(name, px * 0.66, px * 0.2, 4), (px * 0.7) / Math.max(...name.split(/\s+/).map(ems))), cut = breakName(name, size, px * 0.66)
  return <span className="name-plate" style={{ width: px, height: px }}><span className="display name" style={{ fontSize: size, maxWidth: cut.width || px * 0.66 }}>{name}</span></span>
}
/** Fills its box. near = load the photo now. px = how big a cut-out or a plate may be. */
export function DishArt({ d, near = true, eager, px, alt = '' }) {
  const src = shotOf(d), [bad, setBad] = useState(null)
  if (src && bad !== src) return near ? <img src={src} alt={alt} draggable={false} decoding="async" fetchPriority={eager ? 'high' : undefined} onError={() => setBad(src)} className="art-photo" /> : null
  return <span className="art" aria-hidden={!!d.cut || undefined}><span className="art-ring" style={{ width: px * 1.18, height: px * 1.18 }} />{d.cut ? near && <Food id={d.cut} px={px} size="m" eager={eager} shadow className="art-food" /> : <NamePlate name={d.name} px={px * 0.94} />}</span>
}
/** Small and round, for a fan or a list. */
export const DishDot = ({ d, px = 52 }) => { const s = smallOf(d); return <span className="dish-dot" style={{ width: px, height: px }}>{s ? <img src={s} alt="" loading="lazy" decoding="async" draggable={false} /> : d.cut ? <Food id={d.cut} px={px * 1.04} /> : <span className="display text-[20px]">{d.name[0]}</span>}</span> }

let taught = false; try { taught = !!localStorage.getItem('sb-swiped-menu') } catch { taught = true }
const learnt = () => { if (taught) return; taught = true; try { localStorage.setItem('sb-swiped-menu', '1') } catch { /* it asks again next time */ } }
/** The top of a place page: its dishes, edge to edge. lift = px the name sign takes from the foot. onOpen(dish) = the whole menu, on that dish.
 *  poster = no photos: the colour of the food with the place's name over it, `head` px high, `room` px left for the food. */
export function DishDeck({ place, dishes, W, lift = 0, poster, head = 0, room = 300, onOpen }) {
  const box = useRef(null), track = useRef(null), born = useRef(0), n = dishes.length, wide = useLayout() !== 'phone', { i, step, onScroll } = useDeck(box, n, { keys: () => inView(box.current), onTurn: learnt })
  useEffect(() => { born.current = performance.now() }, [])
  const open = d => { if (performance.now() - born.current > 450) onOpen(d) } // the second half of a double tap on the list you came from is not a tap on the food
  // Once per phone it moves a little by itself, so a thumb knows that there is more at the side.
  useEffect(() => { if (taught || n < 2 || reduced()) return undefined; const t = setTimeout(() => { if (!taught && box.current?.scrollLeft === 0 && inView(box.current)) run(track.current, [{ transform: 'none', easing: EASE.inOut }, { transform: 'translate3d(-54px,0,0)', offset: 0.4, easing: EASE.inOut }, { transform: 'none' }], { duration: 1000, id: 'deck-hint' }) }, 1100); return () => clearTimeout(t) }, [n])
  return (
    <div className="deck" data-poster={poster || undefined} role="group" aria-roledescription="carousel" aria-label={`Dishes at ${place.name}`} data-testid="dish-deck">
      <div ref={box} className="deck-row hide-scroll" onScroll={onScroll}><div ref={track} className="deck-track">
        {dishes.map((d, k) => (
          <button key={d.id} type="button" className="deck-cell" inert={k !== i || undefined} onClick={() => open(d)} aria-label={[d.name, priceSay(d), 'open it'].filter(Boolean).join(', ')} data-dish={d.id} data-photo={!!shotOf(d) || undefined} style={{ '--head': `${head}px`, '--lift': `${lift}px` }}>
            <DishArt d={d} near={Math.abs(k - i) < 2} eager={k === 0} px={poster ? Math.min(300, W * 0.72, room * 0.92) : Math.min(330, W * 0.78)} />
            <span className="deck-say">{(shotOf(d) || d.cut) && <span className="human text-say line-clamp-2">{d.name}</span>}<span className="deck-price tabular">{(d.off || priceOf(d)) && <span>{d.off ? 'Sold out today' : priceSay(d)}</span>}{d.example && <span className="text-mini font-semibold">Example picture</span>}</span></span>
          </button>))}
      </div></div>
      {n > 1 && <span className="deck-n tabular" aria-live="polite" style={{ bottom: lift + 16 }}>{i + 1} of {n}</span>}
      <Turns {...{ i, n, step, wide }} before="The dish before" next="The next dish" />
    </div>)
}
/** "Swipe the menu": three of its dishes fanned out, one tap to the whole menu. */
export function SwipeCard({ menu, onOpen }) {
  const l = menu.dishes, see = d => (smallOf(d) ? 0 : d.cut ? 1 : 2), three = [...l].sort((a, b) => see(a) - see(b)).slice(0, 3), all = menu.kind === 'here' ? 'Swipe the food' : 'Swipe the menu'
  return (
    <button type="button" className="swipe-card row-press" onClick={() => onOpen(l[0])} data-testid="swipe-card" aria-label={`${all}, ${l.length} dishes`}>
      <span aria-hidden className="fan" style={{ width: 58 + 21 * (three.length - 1) }}>{three.map((d, k) => <span key={d.id} style={{ '--k': k }}>{smallOf(d) ? <img src={smallOf(d)} alt="" decoding="async" draggable={false} /> : d.cut ? <Food id={d.cut} px={58} /> : <i />}</span>)}</span>
      <span className="flex-1 min-w-0"><span className="block display text-t3">{all}</span><span className="block mt-1 text-cap font-semibold text-soft">{l.length} dishes, one at a time</span></span><Icon.ChevronRight size={20} className="shrink-0" /></button>)
}
/** The menu as words, the way a paper menu says it. */
export function MenuWords({ menu, onOpen }) {
  const l = menu.dishes, parts = [...new Set(l.map(d => d.section || ''))], made = menu.kind === 'demo', src = l.find(d => d.source && d.cents != null)
  return (
    <section className="pt-9 px-5" data-testid="menu-words">
      <h2 className="display name text-t1">{menu.title}</h2>{made && <p className="human text-say3 mt-0.5 text-soft">Made up, like the place</p>}
      {parts.map(s => <div key={s} className="mt-4">{parts.length > 1 && <h3 className="text-cap font-bold text-accent">{s || 'More'}</h3>}
        <ul>{l.filter(d => (d.section || '') === s).map(d => <li key={d.id}><button type="button" onClick={() => onOpen(d)} className="menu-line row-press"><span className="flex-1 min-w-0"><span className="block text-t4 font-bold [overflow-wrap:anywhere]">{d.name}</span>{(d.words || d.films > 0) && <span className="block mt-0.5 text-cap font-medium text-soft">{d.words || (d.films === 1 ? 'Filmed by a guest' : `Filmed by ${d.films} guests`)}</span>}</span>{priceOf(d) && <span className="tabular text-t4 font-bold shrink-0">{priceSay(d)}</span>}</button></li>)}</ul></div>)}
      {src && <p className="mt-3 text-cap font-medium text-muted">Prices from their own menu{src.at ? `, seen ${new Date(src.at + 'T12:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}` : ''}. They can change.</p>}
    </section>)
}
