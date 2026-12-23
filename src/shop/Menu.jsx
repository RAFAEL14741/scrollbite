// Menu.jsx — a shop's dishes. MenuShelf is the part of the page; MenuSwipe is the whole menu, one dish a screen, sideways like more clips on Watch.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useApp } from '../store'
import { isPractice } from '../demo'
import { legOf } from '../places'
import { coverUrl, visible } from '../feed'
import { fitName, useFrame } from '../fit'
import { buzz, reduced, success } from '../fx'
import { priceOf, setWant, useWants } from '../db/shops'
import { useLayout } from '../layout'
import { Bite, Icon, IconButton } from '../ui'
import { pic, picSmall } from './PageParts'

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

// ---- the whole menu, one dish a screen
function Slide({ d, page, place, near, checked, clips, wanted, onWant, onGo, mins, W, onAllergy }) {
  const { setSheet } = useApp(), shot = d.photo_path, isPick = d.id === page.pick_dish, size = fitName(d.name, W - 40, shot ? 56 : 96, shot ? 2 : 4)
  return (
    <section className="dish" data-bare={!shot || undefined} data-off={d.off || undefined} aria-label={d.name} data-dish={d.id}>
      {shot && <div className="dish-pic">{near && <img src={pic(shot)} alt={d.name} draggable={false} decoding="async" />}{isPick && <span className="shelf-tab">{pickTag(page)}</span>}</div>}
      <div className="dish-say">
        <h2 className="display name" style={{ fontSize: size, lineHeight: 1.04 }}>{d.name}</h2>
        <p className="mt-2 text-t4 font-bold tabular">{d.off ? 'Sold out today, back tomorrow' : priceOf(d)}</p>
        {isPick && page.pick_why ? <p className="human text-say2 mt-2.5 text-balance">&ldquo;{page.pick_why}&rdquo;</p> : d.words && <p className="mt-2 text-body font-medium max-w-[340px]">{d.words}</p>}
        {clips.length > 0 && <div className="mt-4 flex items-center gap-2.5">{clips.slice(0, 3).map(c => <button key={c.id} type="button" aria-label={`Clip of the ${d.name} by ${c.author.name}`} onClick={() => setSheet({ type: 'clip', clip: c, place, play: true })} className="dish-clip">{coverUrl(c) && <img src={coverUrl(c)} alt="" loading="lazy" />}<Icon.Play size={18} /></button>)}<span className="text-cap font-bold">{clips.length === 1 ? 'A guest filmed it' : `${clips.length} guests filmed it`}</span></div>}
        <div className="flex-1 min-h-4" />
        <Bite key={wanted ? 'go' : 'want'} className="swap-in" icon={wanted ? <Icon.Go /> : <Icon.Heart solid />} mins={wanted ? mins : undefined} onClick={wanted ? onGo : onWant}>{wanted ? 'Go get it' : 'I want this'}</Bite>
        <p className="dish-foot">{wanted ? <><span>On your list.</span><button type="button" className="btn-text !text-cap" onClick={onWant}>Take it off</button></> : <>{checked && <span>Prices from the shop, checked {checked}. You pay there.</span>}<button type="button" className="btn-text !text-cap" onClick={onAllergy}>Allergy?</button></>}</p>
      </div>
    </section>)
}
export function MenuSwipe({ place, page, start, onAllergy }) {
  const { uid, back, nav, feed, blocks, isSaved, toggleSave, spot, now, setSheet, setToast } = useApp(), list = useMemo(() => dishesOf(page), [page]), box = useRef(null), first = Math.max(0, list.findIndex(d => d.id === start)), [i, setI] = useState(first), W = Math.min(useFrame(), 480), wide = useLayout() !== 'phone', want = useWants()[place.key]?.id, leg = legOf(place, spot, now), d = list[i] || list[0], g = useRef(null), checked = checkedOn(page)
  const clips = useMemo(() => visible(feed, blocks).filter(c => c.place_id === place.id), [feed, blocks, place.id]), of = x => clips.filter(c => c.dish_id === x.id || (c.dish || '').trim().toLowerCase() === x.name.toLowerCase())
  const sections = [...new Set(list.map(x => x.section).filter(Boolean))], to = (n, smooth = true) => box.current?.scrollTo({ left: n * box.current.clientWidth, behavior: smooth && !reduced() ? 'smooth' : 'instant' })
  useLayoutEffect(() => { to(first, false) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const onScroll = e => { const el = e.currentTarget, n = Math.round(el.scrollLeft / el.clientWidth); if (n !== i && n >= 0 && n < list.length) { setI(n); buzz(4) } }
  useEffect(() => { const f = e => { const n = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (n && !document.querySelector('[role=dialog]')) { e.preventDefault(); to(Math.max(0, Math.min(list.length - 1, i + n))) } }; addEventListener('keydown', f); return () => removeEventListener('keydown', f) }, [i, list.length])
  const wish = x => { const on = want !== x.id; if (on) success(); else buzz(5); setWant(uid, place, on ? x : null); if (on && !isSaved(place)) toggleSave(place).then(() => setToast(null)) } // the line under the button says it already
  // Pull down to close, like a photo on an iPhone. Only a clear downward drag: sideways belongs to the dishes.
  const down = e => { g.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, on: null } }
  const move = e => { const s = g.current; if (!s) return; const dx = e.touches[0].clientX - s.x, dy = e.touches[0].clientY - s.y; if (s.on === null && Math.hypot(dx, dy) > 10) s.on = dy > Math.abs(dx) * 1.4; if (s.on) { s.dy = Math.max(0, dy); box.current.style.transform = `translate3d(0,${s.dy * 0.9}px,0) scale(${1 - Math.min(0.12, s.dy / 2600)})`; box.current.style.borderRadius = '32px' } }
  const up = () => { const s = g.current; g.current = null; if (!s?.on) return; const el = box.current; if (s.dy > 110) { back(); return } el.animate([{ transform: el.style.transform }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.23,1,.32,1)' }); el.style.transform = ''; el.style.borderRadius = '' }
  return (
    <div className="dishes" data-testid="menu-swipe">
      <h1 className="sr-only">Menu of {place.name}</h1>
      <div ref={box} className="dishes-row hide-scroll" onScroll={onScroll} onTouchStart={down} onTouchMove={move} onTouchEnd={up} onTouchCancel={up}>
        {list.map((x, n) => <div key={x.id} className="dish-cell" inert={n !== i || undefined}>{Math.abs(n - i) < 3 && <Slide {...{ d: x, page, place, checked, W, onAllergy }} near={Math.abs(n - i) < 2} clips={of(x)} wanted={want === x.id} onWant={() => wish(x)} onGo={() => nav(`/go/${place.key}`)} mins={leg.real ? leg.mins : undefined} />}</div>)}
      </div>
      <div className="dishes-top"><IconButton label="Close the menu" onClick={back}><Icon.Close size={22} /></IconButton><span className="dishes-n tabular" aria-live="polite">{isPractice(place) && 'Practice, '}{i + 1} of {list.length}</span><IconButton label={`Send the ${d?.name} to a friend`} onClick={() => setSheet({ type: 'share', place, note: `The ${d.name}?` })}><Icon.Share size={22} /></IconButton></div>
      {sections.length > 1 && <div className="dishes-sec hide-scroll" role="group" aria-label="Parts of the menu">{sections.map(s => <button key={s} type="button" aria-pressed={d?.section === s} onClick={() => to(list.findIndex(x => x.section === s))} className="chip">{s}</button>)}</div>}
      {wide && <>{i > 0 && <IconButton float label="The dish before" className="dishes-prev" onClick={() => to(i - 1)}><Icon.Back size={24} /></IconButton>}{i < list.length - 1 && <IconButton float label="The next dish" className="dishes-next" onClick={() => to(i + 1)}><Icon.ChevronRight size={24} /></IconButton>}</>}
    </div>)
}
