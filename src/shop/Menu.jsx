// Menu.jsx — dishes to swipe. MenuShelf is the part of a shop's own page; MenuSwipe is the whole screen: one dish a screen, sideways, and after the last dish the next place,
// like stories: dish, dish, dish, next place. A place we know no dish of is one card, so swiping always goes somewhere.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useApp } from '../store'
import { isDemo, isPractice } from '../demo'
import { legOf } from '../places'
import { openState } from '../hours'
import { coverUrl } from '../feed'
import { cutOf } from '../cuts'
import { fitName, useFrame } from '../fit'
import { buzz, success } from '../fx'
import { getPage, priceOf, setWant, shopState, useWants } from '../db/shops'
import { clipsAt, menuOf } from '../menu'
import { useNext } from '../next'
import { useNear } from '../near'
import { useDeck } from '../deck'
import { wear } from '../quiet/state'
import { useLayout } from '../layout'
import { Bite, Bone, Button, DemoTag, Failed, Food, Icon, IconButton, toneOfFood } from '../ui'
import { DishArt, Turns, priceSay, shotOf } from './Dish'
import { shopTone } from './Hero'
import { picSmall } from './PageParts'
import { askDish, orderKey } from '../orders/where'

const pickOf = page => page.dishes?.find(d => d.id === page.pick_dish)
export const pickTag = page => (page.signed ? `${page.signed}\u2019s pick` : 'Our pick')
/** In the order of the menu, the shop's pick first. */
export function dishesOf(page) { const p = pickOf(page), l = page.dishes || []; return p ? [p, ...l.filter(d => d !== p)] : l }
/** The day the oldest price was looked at, as "Dec 22". */
export const checkedOn = page => { const t = (page.dishes || []).filter(x => x.cents != null).map(x => Date.parse(x.price_ok_at)); return t.length ? new Date(Math.min(...t)).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '' }
const Price = ({ d, className = '' }) => (d.off ? <span className={`font-bold ${className}`}>Sold out today</span> : priceOf(d) ? <span className={`tabular font-bold ${className}`}>{priceOf(d)}</span> : null)

export function MenuShelf({ place, page, onAllergy }) {
  const { nav } = useApp(), all = dishesOf(page), pick = pickOf(page), shots = all.filter(d => d.photo_path), plain = all.filter(d => !d.photo_path), some = plain.slice(0, shots.length ? 4 : 7), open = d => nav(`/place/${place.key}/menu${d ? '/' + d.id : ''}`)
  if (!all.length) return null
  return (
    <section className="pt-9" data-testid="menu">
      <div className="px-5 flex items-end justify-between gap-3"><h2 className="display name text-t1">Menu</h2>{all.length > 2 && <button type="button" className="btn-text -my-2" onClick={() => open(all[0])}>All {all.length}</button>}</div>
      {shots.length > 0 && <ul className="shelf hide-scroll">{shots.map((d, i) => (
        <li key={d.id}><button type="button" onClick={() => open(d)} className="shelf-card" data-off={d.off || undefined}>
          <span className="shelf-pic"><img src={picSmall(d.photo_path)} alt="" loading={i < 2 ? 'eager' : 'lazy'} decoding="async" draggable={false} />{d === pick && <span className="shelf-tab">{pickTag(page)}</span>}</span>
          <span className="block mt-2.5 text-t4 font-bold line-clamp-2 [overflow-wrap:anywhere]">{d.name}</span><span className="block mt-0.5 text-ui text-soft"><Price d={d} /></span>{d === pick && page.pick_why && <span className="shelf-why">&ldquo;{page.pick_why}&rdquo;</span>}</button></li>))}</ul>}
      {some.length > 0 && <ul className="px-5 mt-4">{some.map(d => <li key={d.id}><button type="button" onClick={() => open(d)} className="menu-line"><span className="flex-1 min-w-0"><span className="block text-t4 font-bold [overflow-wrap:anywhere]">{d.name}</span>{(d === pick || d.words) && <span className="block mt-0.5 text-cap font-medium text-soft">{d === pick ? pickTag(page) : d.words}</span>}</span><Price d={d} className="text-t4" /></button></li>)}</ul>}
      {pick && !pick.photo_path && page.pick_why && <p className="px-5 mt-4 text-ui font-medium text-soft">{pickTag(page)}: &ldquo;{page.pick_why}&rdquo;</p>}
      <p className="px-5 mt-3 flex flex-wrap items-center gap-x-2 text-cap font-semibold text-soft"><span>Allergy? Tell the staff before you order.</span><button type="button" className="btn-text !text-cap" onClick={onAllergy}>What to say</button></p>
    </section>)
}

// ---- the whole screen
const low = t => t.charAt(0).toLowerCase() + t.slice(1), dayOf = at => new Date(at + 'T12:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
/** What stands under the button: where the price comes from. Nothing when there is no price. */
const priceNote = (menu, d, checked, orders) => (orders ? 'Made up, like the place.' : menu.kind === 'demo' ? 'Made up, like the place. Nothing is sold here.' : menu.kind === 'shop' ? checked && `Prices from the shop, checked ${checked}. You pay there.` : d.cents != null ? `From their own menu${d.at ? `, seen ${dayOf(d.at)}` : ''}.` : '')
function Slide({ d, menu, place, near, eager, checked, clips, wanted, onWant, onGo, mins, W, artPx, onAllergy }) {
  const { setSheet, nav } = useApp(), orders = !d.off && orderKey(place), shot = shotOf(d), isPick = d.id === menu.pick_dish, plate = !shot && !d.cut, guests = clips.filter(c => !c.as_shop).length, size = fitName(d.name, W - 40, useLayout() === 'land' ? 36 : 56, 2)
  return (
    <section className="dish" data-off={d.off || undefined} aria-label={d.name} data-dish={d.id}>
      <div className="dish-pic"><DishArt d={d} near={near} eager={eager} alt={d.name} px={menu.dishes.some(x => x.section) && innerWidth < 560 ? artPx * 0.86 : artPx} />{isPick && <span className="shelf-tab">{pickTag(menu)}</span>}{d.example && <span className="dish-ex">Example picture</span>}</div>
      <div className="dish-say">
        <h2 className={plate ? 'sr-only' : 'display name'} style={{ fontSize: size, lineHeight: 1.04 }}>{d.name}</h2>
        <p className={`${plate ? '' : 'mt-2 '}text-t4 font-bold tabular`}>{d.off ? 'Sold out today, back tomorrow' : priceSay(d)}</p>
        {isPick && menu.pick_why ? <p className="human text-say2 mt-2.5 text-balance">&ldquo;{menu.pick_why}&rdquo;</p> : d.words ? <p className="mt-2 text-body font-medium max-w-[340px]">{d.words}</p> : menu.kind === 'here' && d.known && <p className="human text-say2 mt-1">On the menu of {place.name}</p>}
        {plate && menu.kind === 'here' && <p className="mt-2 text-body font-medium max-w-[340px]">Nobody has filmed it yet. Go, check in, and show us.</p>}
        {clips.length > 0 && <div className="mt-4 flex items-center gap-2.5">{clips.slice(0, 3).map(c => <button key={c.id} type="button" aria-label={`Clip of the ${d.name} by ${c.author.name}`} onClick={() => setSheet({ type: 'clip', clip: c, place, play: true })} className="dish-clip">{coverUrl(c) && <img src={coverUrl(c)} alt="" loading="lazy" />}<Icon.Play size={18} /></button>)}<span className="text-cap font-bold">{!guests ? 'From the shop' : guests < clips.length ? `${clips.length} clips` : guests === 1 ? 'A guest filmed it' : `${guests} guests filmed it`}</span></div>}
        <div className="flex-1 min-h-4" />
        <Bite key={wanted ? 'go' : 'want'} className="swap-in" icon={wanted ? <Icon.Go /> : <Icon.Heart solid />} mins={wanted ? mins : undefined} onClick={wanted ? onGo : onWant}>{wanted ? 'Go get it' : 'I want this'}</Bite>
        <p className="dish-foot">{wanted ? <><span>On your list.</span><button type="button" className="btn-text !text-cap" onClick={onWant}>Take it off</button></> : <>{priceNote(menu, d, checked, orders) && <span>{priceNote(menu, d, checked, orders)}</span>}{orders && <button type="button" className="btn-text !text-cap" onClick={() => { askDish(d.id); nav(`/order/${orders}`) }}>Order this</button>}{menu.kind !== 'demo' && <button type="button" className="btn-text !text-cap" onClick={onAllergy}>Allergy?</button>}</>}</p>
      </div>
    </section>)
}
/** The card of a place: its picture, its name, how far, and the way there. dishes = how many come after it. */
function PlaceCard({ e, near, W, artPx }) {
  const { spot, now, nav, openPlace, setSheet } = useApp(), { place, page, menu, clips } = e, demo = isDemo(place), leg = legOf(place, spot, now), st = page ? shopState(place, page, now) : openState(place, now), cover = clips.map(coverUrl).find(Boolean) || menu?.dishes.map(shotOf).find(Boolean), food = cutOf(place), n = menu?.dishes.length || 0, layout = useLayout()
  return (
    <section className="dish" aria-label={place.name} data-place={place.key}>
      <div className="dish-pic">{cover ? near && <img src={cover} alt="" draggable={false} decoding="async" className="art-photo" /> : <><span className="art"><span className="art-ring" style={{ width: artPx * 1.18, height: artPx * 1.18 }} />{near && <Food id={food.id} px={artPx} shadow className="art-food" />}</span>{food.known && <span className="dish-ex">Example dish</span>}</>}</div>
      <div className="dish-say">
        <h2 className="display name" style={{ fontSize: fitName(place.name, W - 40, layout === 'land' ? 40 : 64, 2), lineHeight: 1.04 }}>{place.name}</h2>
        <p className="mt-2 text-t4 font-bold flex flex-wrap items-center gap-x-2">{[(place.cuisine || '').split(',')[0], demo ? 'made up place' : leg.real ? `${leg.mins} minutes away`.replace(/^1 minutes/, '1 minute') : leg.dist].filter(Boolean).join(', ')}{demo && <DemoTag onClick={() => setSheet({ type: 'demo' })} />}</p>
        {st.known && <p className="mt-1 text-body font-medium">{st.label}</p>}
        {n > 0 && <p className="human text-say2 mt-2.5">{n === 1 ? `Swipe on: ${low(menu.dishes[0].name)}` : `Swipe on, ${n} dishes`}</p>}
        <div className="flex-1 min-h-4" />
        <Bite icon={<Icon.Go />} mins={leg.real ? leg.mins : undefined} onClick={() => nav(`/go/${place.key}`)} aria-label={`Go there: ${place.name}`}>Go there</Bite>
        <p className="dish-foot"><button type="button" className="btn-text !text-cap" onClick={() => openPlace(place)}>See the place</button></p>
      </div>
    </section>)
}
/** Nothing to swipe to: still looking, no signal, or really nobody. off = nobody is asked here (demo, or a shop's own page). */
function NoNext({ place, more, off }) {
  const { back } = useApp(), { state, retry } = useNear(1000, off ? null : true)
  return <div className="dishes !bg-bg" data-testid="menu-swipe"><div className="dishes-top"><IconButton label="Close" onClick={back}><Icon.Close size={22} /></IconButton></div><div className="px-5 pt-28">{more || (!off && state === 'busy') ? <Bone className="h-72 w-full" /> : !off && state === 'error' ? <Failed className="!px-0" text="Places close by could not load." onRetry={retry} /> : <><p className="human text-say">We know no other open place close by.</p><Button size="md" className="mt-5" onClick={back}>Back to {place.name}</Button></>}</div></div>
}
/** start = a dish's id, or 'next': begin at the place after this one. */
export function MenuSwipe({ place, page, start, onAllergy }) {
  const { feed, blocks, demo } = useApp()
  // A shop that made its own page keeps it to itself: after its last dish comes nobody else.
  const { places: more } = useNext(place, !page), [chain, setChain] = useState(() => (start === 'next' ? [] : [{ place, page }])), asking = useRef(false)
  // The first place is taken as it is now: its page, or what we looked up about it, may arrive after the menu is open.
  const all = useMemo(() => (page && start !== 'next' ? chain.slice(0, 1) : chain).map(x => { const c = x.place.key === place.key ? { ...x, place, page } : x, clips = clipsAt({ feed, blocks, demo }, c.place), m = menuOf(c.place, c.page, clips); return { ...c, clips, menu: m && { ...m, dishes: dishesOf(m) } } }), [chain, feed, blocks, demo, place, page, start])
  const cells = useMemo(() => all.flatMap((e, k) => [...(k || !e.menu || start === 'next' ? [{ k: e.place.key, e }] : []), ...(e.menu?.dishes || []).map((d, n) => ({ k: `${e.place.key} ${d.id}`, e, d, n }))]), [all, start])
  const grow = () => {
    if (asking.current) return; const p = more.find(x => !chain.some(c => c.place.key === x.key)); if (!p) return
    asking.current = true; (isDemo(p) || !p.id ? Promise.resolve(null) : getPage(p.id)).then(pg => { asking.current = false; setChain(c => [...c, { place: p, page: pg?.dishes?.length ? pg : null }]) })
  }
  const none = !cells.length
  useEffect(() => { if (none) grow() }, [none, more.length]) // eslint-disable-line react-hooks/exhaustive-deps
  if (none) return <NoNext place={place} more={more.length > 0} off={isDemo(place) || !!page} />
  return <Row {...{ cells, start, onAllergy, grow }} home={place.key} news={`${more.length} ${chain.length}`} />
}
/** The row itself. It mounts together with its first card, so the mouse and the resize watcher (deck.js) find it. grow() = add the next place, news = when to try again, home = the place of the link: other places can have a dish with the same id. */
function Row({ cells, start, home, onAllergy, grow, news }) {
  const app = useApp(), { uid, back, nav, isSaved, toggleSave, spot, now, setSheet, setToast } = app, box = useRef(null), phone = useFrame(), layout = useLayout(), wide = layout !== 'phone', frame = wide ? innerWidth - (layout === 'land' ? 76 : innerWidth >= 1280 ? 240 : 208) : phone, W = Math.min(480, wide ? Math.round(frame * 0.46) : frame), wants = useWants(), g = useRef(null)
  const at = cells.findIndex(c => c.e.place.key === home && c.d?.id === start), put = useRef(Math.max(0, at)), touched = useRef(false)
  const { i, to, step, onScroll } = useDeck(box, cells.length, { first: Math.max(0, at), keys: () => !!box.current && !box.current.closest('[inert]') })
  // The dish of the link can arrive after the row does. As long as nobody touched the row, it stays on that dish.
  useLayoutEffect(() => { if (at >= 0 && at !== put.current && i === put.current && !touched.current) { put.current = at; to(at, false) } }, [at]) // eslint-disable-line react-hooks/exhaustive-deps
  const near2 = i >= cells.length - 3
  useEffect(() => { if (near2) grow() }, [near2, news]) // eslint-disable-line react-hooks/exhaustive-deps
  const cell = cells[i] || cells[0], cur = cell?.e, d = cell?.d, sections = [...new Set((cur?.menu?.dishes || []).map(x => x.section).filter(Boolean))], artPx = wide ? Math.min(420, frame * 0.4, innerHeight * 0.66) : Math.min(330, W * 0.8, 0.8 * Math.min(W * 1.18, innerHeight * 0.56, innerHeight - 362))
  const wish = (p, x) => { const on = wants[p.key]?.id !== x.id; if (on) success(); else buzz(5); setWant(uid, p, on ? x : null); if (on && !isSaved(p)) toggleSave(p).then(() => setToast(t => (t?.m?.startsWith(`${p.name} saved`) ? null : t))) } // the line under the button says it already. "Could not save" stays
  // Pull down to close, like a photo on an iPhone. Only a clear downward drag: sideways belongs to the dishes.
  // Two fingers, or a card whose own text is scrolled down: that is not a pull.
  const settle = () => { const el = box.current; el.animate([{ transform: el.style.transform }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.23,1,.32,1)' }); el.style.transform = ''; el.style.borderRadius = '' }
  const down = e => {
    if (g.current?.on) settle(); g.current = null; if (e.touches.length > 1) return
    for (let el = e.target; el && el !== box.current; el = el.parentElement) if (el.scrollTop > 0) return
    g.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, on: null }
  }
  const move = e => { const s = g.current; if (!s) return; const dx = e.touches[0].clientX - s.x, dy = e.touches[0].clientY - s.y; if (s.on === null && Math.hypot(dx, dy) > 10) s.on = dy > Math.abs(dx) * 1.4; if (s.on) { s.dy = Math.max(0, dy); box.current.style.transform = `translate3d(0,${s.dy * 0.9}px,0) scale(${1 - Math.min(0.12, s.dy / 2600)})`; box.current.style.borderRadius = '32px' } }
  const up = () => { const s = g.current; g.current = null; if (!s?.on) return; if (s.dy > 110) { back(); return } settle() }
  const look = e => (e.page ? wear(shopTone(e.place, e.page)) : toneOfFood(cutOf(e.place).id))
  return (
    <div className="dishes" data-testid="menu-swipe" data-chips={sections.length > 1 || undefined} style={look(cur)}>
      <h1 className="sr-only">{cur.menu ? `Menu of ${cur.place.name}` : cur.place.name}</h1>
      <div ref={box} className="dishes-row hide-scroll" onScroll={onScroll} onPointerDown={() => { touched.current = true }} onTouchStart={down} onTouchMove={move} onTouchEnd={up} onTouchCancel={up}>
        {cells.map((c, n) => <div key={c.k} className="dish-cell" style={look(c.e)} inert={n !== i || undefined}>{Math.abs(n - i) < 3 && (c.d
          ? <Slide {...{ d: c.d, menu: c.e.menu, place: c.e.place, W, artPx }} onAllergy={() => onAllergy(c.e.place, c.e.page)} checked={c.e.page ? checkedOn(c.e.page) : ''} near={Math.abs(n - i) < 2} eager={n === i} clips={c.e.clips.filter(x => x.dish_id === c.d.id || (x.dish || '').trim().toLowerCase() === c.d.name.toLowerCase())} wanted={wants[c.e.place.key]?.id === c.d.id} onWant={() => wish(c.e.place, c.d)} onGo={() => nav(`/go/${c.e.place.key}`)} mins={(l => (l.real ? l.mins : undefined))(legOf(c.e.place, spot, now))} />
          : <PlaceCard e={c.e} near={Math.abs(n - i) < 2} {...{ W, artPx }} />)}</div>)}
      </div>
      <div className="dishes-top"><IconButton label="Close the menu" onClick={back}><Icon.Close size={22} /></IconButton>
        {d && <span className="dishes-n tabular" aria-live="polite">{!isPractice(cur.place) && <span className="dishes-at">{cur.place.name}, </span>}<span className="shrink-0">{isPractice(cur.place) && 'Practice, '}{cell.n + 1} of {cur.menu.dishes.length}</span></span>}
        <IconButton label={`Send ${d ? `the ${d.name}` : cur.place.name} to a friend`} onClick={() => setSheet({ type: 'share', place: cur.place, ...(d && { note: `The ${d.name}?` }) })}><Icon.Share size={22} /></IconButton></div>
      {d && sections.length > 1 && <div className="dishes-sec hide-scroll" role="group" aria-label="Parts of the menu" key={cur.place.key}>{sections.map(s => <button key={s} type="button" aria-pressed={d.section === s} onClick={() => to(cells.findIndex(x => x.e === cur && x.d?.section === s))} className="chip">{s}</button>)}</div>}
      <Turns {...{ i, step, wide }} n={cells.length} before="Before" next="Next" />
    </div>)
}
