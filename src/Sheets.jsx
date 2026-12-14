import { useEffect, useId, useRef, useState } from 'react'
import { X, MapPin, BadgeCheck, Minus, Plus, Trash2, Tag } from 'lucide-react'
import { useApp } from './store'
import { COMMENTS, COMMENTS_FALLBACK, HOODS, CATEGORIES, RESTAURANTS, byId, item } from './data'
import { DIETS, priceLines } from './meta'

function Sheet({ title, onClose, children }) {
  const id = useId(), box = useRef(null)
  useEffect(() => {
    const prev = document.activeElement
    box.current?.focus()
    const h = e => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', h)
    return () => { window.removeEventListener('keydown', h); prev?.focus?.() }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="absolute inset-0 z-50 flex items-end" onClick={onClose}>
      <div className="absolute inset-0 bg-black/60" />
      <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={id} onClick={e => e.stopPropagation()} className="relative w-full max-h-[82%] overflow-y-auto rounded-t-[20px] bg-[#17130f] p-5 pb-8 slideup outline-none">
        <div className="flex justify-between items-center mb-3"><h3 id={id} className="display text-xl font-extrabold">{title}</h3><button onClick={onClose} aria-label="Close" className="w-10 h-10 rounded-full bg-white/10 grid place-items-center"><X size={18} /></button></div>
        {children}
      </div>
    </div>
  )
}

const BTN = 'w-full rounded-[14px] py-3.5 font-extrabold display text-lg text-white bg-[var(--hot)]'
const LINK = () => location.href

function useCopy() {
  const { say } = useApp()
  return async (text, ok) => { try { await navigator.clipboard.writeText(text); say(ok) } catch { say('Press and hold the text to copy it') } }
}

export default function Sheets() {
  const { sheet, setSheet, s, set, say, completeOrder } = useApp()
  const copy = useCopy()
  // The draft belongs to the sheet it was typed in, so a new sheet never inherits an old draft.
  const [draft, setDraft] = useState({ on: null, t: '' })
  const txt = draft.on === sheet ? draft.t : '', setTxt = t => setDraft({ on: sheet, t })
  if (!sheet) return null
  const close = () => setSheet(null)

  if (sheet.type === 'hood') return (
    <Sheet title="Where are you?" onClose={close}>
      <p className="text-sm text-white/70 mb-3">Filters the feed and Discover to places in that neighborhood.</p>
      <div className="grid grid-cols-2 gap-2">
        {HOODS.map(h => <button key={h} onClick={() => { set('hood', h); close(); say(h === 'All' ? 'Showing all of Philly' : `Showing ${h}`) }} className={`rounded-[14px] py-3 font-semibold ${s.hood === h ? 'bg-[var(--cream)] text-black' : 'bg-white/10'}`}>{h === 'All' ? <><MapPin size={14} className="inline -mt-0.5" /> All Philly</> : h}</button>)}
      </div>
    </Sheet>)

  if (sheet.type === 'share') return (
    <Sheet title="Share" onClose={close}>
      <div className="text-sm text-white/70 mb-3">{sheet.text}</div>
      <div className="rounded-xl bg-black/40 p-3 text-xs break-all select-all text-white/70">{LINK()}</div>
      <button onClick={() => { copy(LINK(), 'Link copied'); close() }} className={`mt-3 ${BTN}`}>Copy link</button>
      <p className="text-[12px] text-white/60 mt-2 text-center">Send it to a friend so they can open ScrollBite</p>
    </Sheet>)

  if (sheet.type === 'invite') return (
    <Sheet title="Invite friends" onClose={close}>
      <p className="text-sm text-white/70">You see what friends order and where they keep going back.</p>
      <div className="rounded-xl bg-black/40 p-3 text-xs break-all select-all text-white/70 mt-3">{LINK()}</div>
      <button onClick={() => { copy(LINK(), 'Invite link copied'); close() }} className={`mt-3 ${BTN}`}>Copy invite link</button>
    </Sheet>)

  if (sheet.type === 'order') {
    const r = byId[sheet.placeId], lines = sheet.items.map(i => ({ id: i.id, name: i.name, price: i.price, qty: i.qty || 1 }))
    const { deal, off, total } = priceLines(r.id, lines, s)
    return (
      <Sheet title={`${r.cta} from ${r.name}`} onClose={close}>
        <div className="space-y-2">{lines.map(l => <div key={l.id} className="flex justify-between bg-white/10 rounded-xl px-3 py-2"><span>{l.qty > 1 ? `${l.qty}× ` : ''}{l.name}</span><b>${l.price * l.qty}</b></div>)}</div>
        {deal && <div className={`flex justify-between mt-2 text-sm font-semibold ${off ? 'text-emerald-400' : 'text-white/60'}`}><span><Tag size={13} className="inline -mt-0.5" /> {deal.label}</span><span>{off ? `−$${off}` : `Add $${deal.min - (total + off)} more`}</span></div>}
        <div className="flex justify-between mt-3 text-lg font-extrabold display"><span>Total</span><span>${total}</span></div>
        <p className="text-xs text-white/60 mt-2">You finish on {r.name}'s own page, same price as ordering direct. ScrollBite earns a small referral fee from the {r.cta === 'Book' ? 'shop' : 'restaurant'}.</p>
        <a href={r.orderUrl} target="_blank" rel="noreferrer" onClick={() => { completeOrder(r.id, lines, sheet.source); say('Marked as ordered'); close() }} className={`mt-4 block text-center ${BTN}`}>Continue to {r.name}</a>
        <button onClick={close} className="mt-2 w-full rounded-[14px] py-3 bg-white/10 font-semibold">Not yet</button>
        <p className="text-[11px] text-white/60 mt-2 text-center">Demo: tapping Continue counts as ordering, so you can test reviews</p>
      </Sheet>)
  }

  if (sheet.type === 'cart') {
    const groups = [...new Set(s.cart.map(c => c.placeId))]
    const bump = (c, d) => set('cart', a => a.map(x => x.placeId === c.placeId && x.itemId === c.itemId ? { ...x, qty: x.qty + d } : x).filter(x => x.qty > 0))
    return (
      <Sheet title="Your cart" onClose={close}>
        {groups.length === 0 && <p className="text-white/70 text-sm py-6 text-center">Your cart is empty. Tap Add to cart on a dish.</p>}
        {groups.map(pid => {
          const r = byId[pid], cs = s.cart.filter(c => c.placeId === pid)
          const lines = cs.map(c => ({ ...item(pid, c.itemId), qty: c.qty }))
          const { deal, off, total, sub } = priceLines(pid, lines, s)
          return (
          <div key={pid} className="mb-5 rounded-[14px] bg-white/5 p-3">
            <div className="font-extrabold mb-1">{r.name}</div>
            {cs.map(c => { const it = item(pid, c.itemId); return <div key={c.itemId} className="flex items-center gap-2 py-1"><span className="flex-1 min-w-0 truncate">{it.name}</span><button aria-label={c.qty === 1 ? `remove ${it.name}` : 'less'} onClick={() => bump(c, -1)} className="w-10 h-10 rounded-full bg-white/10 grid place-items-center">{c.qty === 1 ? <Trash2 size={15} /> : <Minus size={16} />}</button><b className="w-5 text-center">{c.qty}</b><button aria-label="more" onClick={() => bump(c, 1)} className="w-10 h-10 rounded-full bg-white/10 grid place-items-center"><Plus size={16} /></button><span className="w-12 text-right font-bold">${it.price * c.qty}</span></div> })}
            {deal && <div className={`flex justify-between text-sm font-semibold mt-1 ${off ? 'text-emerald-400' : 'text-white/60'}`}><span><Tag size={13} className="inline -mt-0.5" /> {deal.label}</span><span>{off ? `−$${off}` : `Add $${deal.min - sub} more`}</span></div>}
            <button onClick={() => setSheet({ type: 'order', placeId: pid, items: lines, source: 'cart' })} className="mt-3 w-full rounded-[14px] py-3 font-extrabold display text-white bg-[var(--hot)] flex justify-between px-5"><span>Checkout</span><span>${total}</span></button>
          </div>) })}
      </Sheet>)
  }

  if (sheet.type === 'filters') return (
    <Sheet title="Filters" onClose={close}>
      <div className="text-sm text-white/70 mb-2">What are you in the mood for</div>
      <div className="flex gap-2 flex-wrap">{CATEGORIES.map(c => <button key={c.id} onClick={() => set('cat', c.id)} className={`rounded-full px-4 py-2.5 font-semibold ${s.cat === c.id ? 'bg-[var(--cream)] text-black' : 'bg-white/10'}`}>{c.label}</button>)}</div>
      <div className="text-sm text-white/70 mt-5 mb-2">Dietary</div>
      <div className="flex gap-2 flex-wrap">{DIETS.map(d => <button key={d.id} onClick={() => set('diet', a => a.includes(d.id) ? a.filter(x => x !== d.id) : [...a, d.id])} className={`rounded-full px-4 py-2.5 font-semibold ${s.diet.includes(d.id) ? 'bg-[var(--hot)]' : 'bg-white/10'}`}>{d.label}</button>)}</div>
      <p className="text-[12px] text-white/60 mt-3">Diet tags are demo guesses. Ask the restaurant about serious allergies.</p>
      <button onClick={close} className={`mt-4 ${BTN}`}>Show videos</button>
    </Sheet>)

  if (sheet.type === 'rate') return (
    <Sheet title="Your scores" onClose={close}>
      <p className="text-sm text-white/70 mb-3">Give places you have been to your own score from 0 to 10. Score 3 to unlock your Food Court.</p>
      <div className="space-y-3">{RESTAURANTS.map(r => { const v = s.ratings[r.id] || 0; return (
        <div key={r.id} className="rounded-[14px] bg-white/5 p-3"><div className="flex justify-between"><span className="font-bold">{r.name}</span><b className={v ? 'text-emerald-400' : 'text-white/60'}>{v ? `${v.toFixed(1)}/10` : 'No score'}</b></div>
          <input type="range" min="0" max="10" step="0.5" value={v} aria-label={`rate ${r.name}`} onChange={e => set('ratings', o => ({ ...o, [r.id]: +e.target.value }))} className="w-full mt-2 h-8 accent-[#ff5a2c]" /></div>) })}</div>
      <button onClick={close} className={`mt-4 ${BTN}`}>Done</button>
    </Sheet>)

  if (sheet.type === 'comments') {
    const f = sheet.f, r = byId[f.placeId]
    const mine = s.comments[f.id] || []
    const seed = (COMMENTS[f.itemId] || COMMENTS_FALLBACK).map(([who, text]) => ({ who, text }))
    const all = [...mine, ...seed]
    const post = () => { if (!txt.trim()) return; set('comments', c => ({ ...c, [f.id]: [{ who: 'You', text: txt.trim(), verified: !!s.ordered[r.id] }, ...(c[f.id] || [])] })); setTxt('') }
    return (
      <Sheet title={`Reviews (${all.length})`} onClose={close}>
        <div className="space-y-3">
          {all.map((c, i) => <div key={i} className="flex gap-3"><span className="w-8 h-8 shrink-0 rounded-full bg-white/15 grid place-items-center text-sm font-bold">{c.who[0]}</span><div><div className="text-sm"><b>{c.who}</b> {c.verified && <span className="text-[11px] text-emerald-400 font-bold ml-1"><BadgeCheck size={12} className="inline -mt-0.5" /> Ordered here</span>}</div><div className="text-sm text-white/85">{c.text}</div></div></div>)}
        </div>
        <div className="flex gap-2 mt-4">
          <input value={txt} onChange={e => setTxt(e.target.value)} onKeyDown={e => e.key === 'Enter' && post()} aria-label="write a review" placeholder="Add a comment" className="flex-1 rounded-full bg-white/10 px-4 py-2.5 text-sm outline-none" />
          <button onClick={post} className="px-5 min-h-10 rounded-full font-bold bg-[var(--hot)] text-white">Post</button>
        </div>
        {!s.ordered[r.id] && <p className="text-[12px] text-white/60 mt-2">Ordered from {r.name}? Your review gets an "Ordered" tag.</p>}
      </Sheet>)
  }
  return null
}
