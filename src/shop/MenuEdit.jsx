// MenuEdit.jsx — the Menu tab of a shop: every dish in one list. During a rush one tap says sold out; in a quiet hour you drag, price and photograph. Everything here is live at once.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useApp } from '../store'
import { getPage, orderDishes, pageNow, priceOf, savePage, setDish } from '../db/shops'
import { buzz, impact, reduced, tick } from '../fx'
import { Bite, Button, Failed, Food, Icon, RowBones } from '../ui'
import { cutOf } from '../cuts'
import { DishForm } from './MenuDish'
import { picSmall } from './PageParts'
import { Grip } from './icons'

const DAYS = 864e5
export default function Menu({ place, page, owner }) {
  const { say } = useApp(), [form, setForm] = useState(undefined), [busy, setBusy] = useState([]), [order, setOrder] = useState(null), [bad, setBad] = useState(false), held = useRef(new Set()), saved = useRef([]), running = useRef(0), next = useRef(null), moving = useRef(false), seen = useRef(page), box = useRef(null), drag = useRef(null), before = useRef(null), raf = useRef(); seen.current = page
  const list = order ? order.map(id => page.dishes.find(d => d.id === id)).filter(Boolean) : page?.dishes || [], reload = () => getPage(place.id), priced = list.filter(d => d.cents != null), old = priced.length > 0 && Math.min(...priced.map(d => Date.parse(d.price_ok_at))) < Date.now() - 90 * DAYS
  // Every dish on its own, so a second tap in a rush counts too. The page is asked again after the last one, so an older answer cannot put a dish back.
  const flip = async d => {
    if (held.current.has(d.id)) return; held.current.add(d.id); setBusy([...held.current]); running.current++; buzz(8)
    const r = await setDish(d.id, d.off ? 'on' : 'off'); say(r.ok ? (d.off ? `${d.name} is on again` : `${d.name}: sold out until tomorrow`) : r.say)
    saved.current.push(d.id); if (--running.current) return
    const ids = saved.current.splice(0); await reload(); ids.forEach(id => held.current.delete(id)); setBusy([...held.current])
  }
  // ---- drag to move. The row follows the finger, the others make room; the list only changes when the finger lets go.
  const rows = () => [...box.current.children]
  const down = (e, i) => { e.preventDefault(); const l = rows(), r = l.map(x => x.getBoundingClientRect()); e.currentTarget.setPointerCapture?.(e.pointerId); drag.current = { i, to: i, y: e.clientY, h: r[i].height, mid: r.map(x => x.top + x.height / 2), el: l[i], scroll: l[i].closest('.layer') }; drag.current.s0 = drag.current.scroll?.scrollTop || 0; l[i].dataset.held = ''; impact() }
  const at = y => { const g = drag.current, s = (g.scroll?.scrollTop || 0) - g.s0, dy = y - g.y + s; g.last = y; g.el.style.transform = `translate3d(0,${dy}px,0) scale(1.02)`; const here = g.mid[g.i] + dy; let to = g.i; g.mid.forEach((m, k) => { if (k < g.i && here < m) to = Math.min(to, k); if (k > g.i && here > m) to = Math.max(to, k) }); if (to !== g.to) { g.to = to; tick(); rows().forEach((x, k) => { if (k !== g.i) x.style.transform = k > g.i && k <= to ? `translateY(${-g.h}px)` : k < g.i && k >= to ? `translateY(${g.h}px)` : '' }) } }
  const edge = () => { const g = drag.current; if (!g?.scroll) return; const b = g.scroll.getBoundingClientRect(), v = g.last < b.top + 130 ? -9 : g.last > b.bottom - 130 ? 9 : 0; if (v) { g.scroll.scrollTop += v; at(g.last) } raf.current = requestAnimationFrame(edge) }
  const move = e => { if (!drag.current) return; at(e.clientY); if (!raf.current) raf.current = requestAnimationFrame(edge) }
  const up = () => { const g = drag.current; if (!g) return; drag.current = null; cancelAnimationFrame(raf.current); raf.current = null; const l = rows(); before.current = new Map(l.map((x, k) => [list[k].id, x.getBoundingClientRect().top])); l.forEach(x => { x.style.transform = ''; delete x.dataset.held }); const ids = list.map(d => d.id); ids.splice(g.to, 0, ids.splice(g.i, 1)[0]); if (g.to === g.i) { setOrder(o => (o ? [...o] : null)); settle(); return } save(ids) }
  const settle = () => { const was = before.current; before.current = null; if (!was || reduced() || !box.current) return; rows().forEach((x, k) => { const d = was.get(x.dataset.id) - x.getBoundingClientRect().top; if (Math.abs(d) > 1) x.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.23,1,.32,1)' }); return k }) }
  useLayoutEffect(settle, [order])
  const save = async ids => { // one at a time; whoever moves on while it runs gets the newest order saved after it
    setOrder(ids); next.current = ids; if (moving.current) return; moving.current = true
    while (next.current) { const l = next.current; next.current = null; const r = await orderDishes(place.id, l.map(id => seen.current?.dishes?.find(d => d.id === id)).filter(Boolean)); if (next.current) continue; if (!r.ok) say(r.say); await reload() }
    moving.current = false; setOrder(null)
  }
  const step = (e, i) => { const n = { ArrowUp: -1, ArrowDown: 1 }[e.key]; if (!n || i + n < 0 || i + n >= list.length) return; e.preventDefault(); const ids = list.map(d => d.id); ids.splice(i + n, 0, ids.splice(i, 1)[0]); save(ids) }
  // Rafael gets a menu ready before it is handed over. Only when the server said there is none: saving over a page nobody could read would drop its draft.
  const start = async () => { setBad(false); await getPage(place.id); if (owner && pageNow(place.id) === null) await savePage(place.id, {}); setBad(!pageNow(place.id)) }
  useEffect(() => { if (!page) start() }, [place.id]) // eslint-disable-line react-hooks/exhaustive-deps
  if (page === null && !owner) return <p className="px-5 pt-8 text-body font-semibold">No menu yet. The owner starts it.</p>
  if (!page) return bad ? <Failed className="pt-8" text="Your menu could not load." onRetry={start} /> : <div className="pt-6"><RowBones n={5} /></div>
  return (
    <div className="pb-6" data-testid="menu-edit">
      <div className="px-5 pt-6 flex items-end justify-between gap-3"><h1 className="display name text-[44px] leading-[1.04]">Menu</h1>{list.length > 0 && <span className="text-cap font-semibold text-soft pb-1.5">{list.length} of 30</span>}</div>
      {!list.length ? <div className="relative px-5 pt-6 min-h-[250px]"><p className="human text-say max-w-[230px]">{owner ? 'Start with the three you sell most.' : 'No dishes yet. The owner adds them.'}</p><Food id={cutOf(place).id} px={220} shadow className="absolute -right-14 top-6" /></div> : <>
        {old && owner && <div className="mx-5 mt-4 p-4 rounded-md bg-white shadow-float flex items-center gap-3"><p className="flex-1 text-ui font-bold">Are these still your prices?</p><Button size="md" onClick={async () => { const r = await setDish(list[0].id, 'prices_ok'); await reload(); say(r.ok ? 'Thank you. Guests see they are checked today.' : r.say) }}>Yes, all</Button></div>}
        <ul ref={box} className="mlist">{list.map((d, i) => (
          <li key={d.id} data-id={d.id} data-off={d.off || undefined}>
            {owner && list.length > 1 && <button type="button" aria-label={`Move ${d.name}. Arrow keys work too`} className="mgrip" onPointerDown={e => down(e, i)} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={e => step(e, i)}><Grip size={20} /></button>}
            <button type="button" disabled={!owner} onClick={() => setForm(d)} className="mrow" aria-label={owner ? `Change ${d.name}` : d.name}>
              {d.photo_path ? <img src={picSmall(d.photo_path)} alt="" loading="lazy" draggable={false} /> : <span className="mrow-none"><Icon.Camera size={22} /></span>}
              <span className="flex-1 min-w-0"><span className="block text-t4 font-bold line-clamp-2 [overflow-wrap:anywhere]">{d.name}</span><span className="block mt-0.5 text-ui font-semibold text-soft tabular">{priceOf(d) || (owner ? 'No price yet' : '')}{d.id === page.pick_dish ? `${priceOf(d) ? ', ' : ''}your pick` : ''}</span></span></button>
            <button type="button" className="msold" aria-pressed={!!d.off} aria-label={d.off ? `${d.name} is sold out. Put it back on` : `${d.name} is sold out`} aria-busy={busy.includes(d.id) || undefined} onClick={() => flip(d)}>{d.off ? 'Back on' : 'Sold out'}</button>
          </li>))}</ul></>}
      {owner && list.length < 30 && <div className="px-5 mt-5"><Bite icon={<Icon.Plus />} onClick={() => setForm(null)}>Add a dish</Bite></div>}
      {list.length > 0 && <p className="px-5 mt-4 text-cap font-medium text-soft">Changes here show right away. Sold out ends by itself tomorrow at 6am.</p>}
      {form !== undefined && <DishForm place={place} page={page} dish={form} onClose={() => setForm(undefined)} onSaved={reload} />}
    </div>)
}
