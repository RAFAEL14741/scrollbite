import { RotateCcw, ShoppingBag } from 'lucide-react'
import { useApp } from './store'
import { YourOrder } from './Activity'
import { Thumb, Title, Empty, Section, when } from './ui'
import { byId, item, priceLines } from './api'
import { unitPrice, summary, money } from './options'
import { Roll, Swap, useDone } from './motion'
import { Check } from 'lucide-react'

// Lines for one place, priced with the chosen options. Shared by the Bite bar and the Bag tab.
export function bagLines(s, pid) {
  return s.cart.filter(c => c.placeId === pid).map(c => {
    const it = item(pid, c.itemId), sum = summary(c.itemId, c.sel)
    return { ...it, name: sum ? `${it.name} (${sum})` : it.name, price: unitPrice(c.itemId, it.price, c.sel || {}), qty: c.qty, sel: c.sel, note: c.note }
  })
}
export function bagTotal(s) {
  return [...new Set(s.cart.map(c => c.placeId))].reduce((a, pid) => a + priceLines(pid, bagLines(s, pid), s).total, 0)
}

// Reorder morphs to "Added" with a check for a beat; the arrow spins once on tap.
function ReorderBtn({ onClick }) {
  const [on, fire] = useDone(1200)
  return <button onClick={() => { onClick(); fire() }} className="mt-2 btn btn-sm border border-line"><Swap k={on ? 'd' : 'i'} cls="inline-flex items-center gap-2">{on ? <><Check size={14} strokeWidth={3} className="check-pop text-leaf" /> Added</> : <><RotateCcw size={14} /> Reorder</>}</Swap></button>
}

export default function Bag() {
  const { s, go, setSheet, reorder, openRestaurant } = useApp()
  const pids = [...new Set(s.cart.map(c => c.placeId))]
  return (
    <div className="screen pb-10" data-testid="bag-screen">
      <Title sub={pids.length ? `${pids.length} open ${pids.length > 1 ? 'bags' : 'bag'}` : undefined}>Bag</Title>
      {pids.length === 0 ? (
        <Empty icon={ShoppingBag} title="Your bag is empty" text="Tap + on any video and it lands here." action={<button onClick={() => go('feed')} className="btn btn-primary mt-5">Watch the feed</button>} />
      ) : <div className="stagger">{pids.map(pid => {
        const r = byId[pid], lines = bagLines(s, pid), { total, off } = priceLines(pid, lines, s), n = lines.reduce((a, l) => a + l.qty, 0)
        return (
          <section key={pid} className="mx-4 mb-3 rounded-lg bg-raised card-shadow p-4" data-testid="bag-card">
            <div className="flex items-center justify-between gap-2"><button onClick={() => openRestaurant(pid)} className="display text-[18px] truncate text-left">{r.name}</button><span className="text-cap text-muted shrink-0"><Roll v={n} /> item{n > 1 ? 's' : ''}</span></div>
            <div className="mt-3 flex items-center gap-2">{lines.slice(0, 4).map(l => <Thumb key={l.id} placeId={pid} itemId={l.id} cls="w-12 h-12" />)}{lines.length > 4 && <span className="text-cap text-muted">+{lines.length - 4}</span>}</div>
            {off > 0 && <div className="mt-2 text-cap font-bold text-leaf">−${off} deal applied</div>}
            <button onClick={() => setSheet({ type: 'cart' })} className="btn btn-primary w-full mt-3 !justify-between"><span>Review and continue</span><span className="tabular-nums"><Roll v={money(total)} /></span></button>
          </section>)
      })}</div>}
      {s.orders[0] && <YourOrder o={s.orders[0]} />}
      <div className="mt-6"><Section title="Past orders" /></div>
      {s.orders.length === 0 ? <p className="px-4 mt-2 text-cap text-muted">Nothing ordered yet. Orders you finish on a restaurant's page show up here.</p> : (
        <ul className="divide-y divide-line">{s.orders.map(o => { const r = byId[o.placeId], n = o.lines.reduce((x, l) => x + l.qty, 0) || o.items.length; return (
          <li key={o.id} className="px-4 py-3" data-testid="order">
            <button onClick={() => setSheet({ type: 'orderDetail', id: o.id })} className="w-full text-left" aria-label={`order from ${r.name}, details`}>
              <div className="flex items-center gap-3"><Thumb placeId={o.placeId} itemId={o.lines[0]?.id} cls="w-12 h-12" /><div className="flex-1 min-w-0"><div className="flex justify-between gap-2"><b className="text-ui font-semibold truncate">{r.name}</b><span className="text-cap text-muted shrink-0">{when(o.ts)}</span></div><div className="text-cap text-muted">{n} item{n > 1 ? 's' : ''}</div></div></div>
              <div className="text-cap text-muted mt-2 line-clamp-2">{o.items.join(', ')}</div>
              {o.off > 0 && <div className="text-cap text-leaf font-semibold mt-1">Saved ${o.off} with a deal</div>}
            </button>
            {o.lines.length > 0 && <ReorderBtn onClick={() => reorder(o)} />}
          </li>) })}</ul>)}
    </div>
  )
}
