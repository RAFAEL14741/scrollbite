import { useState } from 'react'
import { X, MapPin, BadgeCheck, Minus, Plus, Trash2, Tag } from 'lucide-react'
import { useApp } from './store'
import { COMMENT_POOL, HOODS, CATEGORIES, RESTAURANTS, byId, item } from './data'
import { DIETS, DEALS, score } from './meta'

function Sheet({ title, onClose, children }) {
  return (
    <div className="absolute inset-0 z-50 flex items-end" onClick={onClose}>
      <div className="absolute inset-0 bg-black/60" />
      <div onClick={e => e.stopPropagation()} className="relative w-full max-h-[82%] overflow-y-auto rounded-t-3xl bg-[#17130f] p-5 pb-8 slideup">
        <div className="flex justify-between items-center mb-3"><h3 className="display text-xl font-extrabold">{title}</h3><button onClick={onClose} className="w-9 h-9 rounded-full bg-white/10 grid place-items-center"><X size={18} /></button></div>
        {children}
      </div>
    </div>
  )
}

const grad = { background: 'linear-gradient(90deg, var(--hot), #ff8a2c)' }
const LINK = () => location.href

function useCopy() {
  const { say } = useApp()
  return async (text, ok) => { try { await navigator.clipboard.writeText(text); say(ok) } catch { say('Press and hold the text to copy it') } }
}

export default function Sheets() {
  const { sheet, setSheet, s, set, say, completeOrder } = useApp()
  const copy = useCopy()
  const [txt, setTxt] = useState('')
  if (!sheet) return null
  const close = () => setSheet(null)

  if (sheet.type === 'hood') return (
    <Sheet title="Where are you?" onClose={close}>
      <p className="text-sm text-white/60 mb-3">Filters the feed and Discover to places in that neighborhood.</p>
      <div className="grid grid-cols-2 gap-2">
        {HOODS.map(h => <button key={h} onClick={() => { set('hood', h); close(); say(h === 'All' ? 'Showing all of Philly' : `Showing ${h}`) }} className={`rounded-2xl py-3 font-semibold ${s.hood === h ? 'bg-[var(--cream)] text-black' : 'bg-white/10'}`}>{h === 'All' ? <><MapPin size={14} className="inline -mt-0.5" /> All Philly</> : h}</button>)}
      </div>
    </Sheet>)

  if (sheet.type === 'share') return (
    <Sheet title="Share" onClose={close}>
      <div className="text-sm text-white/70 mb-3">{sheet.text}</div>
      <div className="rounded-xl bg-black/40 p-3 text-xs break-all select-all text-white/70">{LINK()}</div>
      <button onClick={() => { copy(LINK(), 'Link copied'); close() }} className="mt-3 w-full rounded-2xl py-3.5 font-extrabold display text-lg" style={grad}>Copy link</button>
      <p className="text-[11px] text-white/40 mt-2 text-center">Send it to a friend so they can open ScrollBite</p>
    </Sheet>)

  if (sheet.type === 'invite') return (
    <Sheet title="Invite friends" onClose={close}>
      <p className="text-sm text-white/70">Friends make the feed better: you see what they order and where they go back to.</p>
      <div className="rounded-xl bg-black/40 p-3 text-xs break-all select-all text-white/70 mt-3">{LINK()}</div>
      <button onClick={() => { copy(LINK(), 'Invite link copied'); close() }} className="mt-3 w-full rounded-2xl py-3.5 font-extrabold display text-lg" style={grad}>Copy invite link</button>
    </Sheet>)

  if (sheet.type === 'order') {
    const r = byId[sheet.placeId], lines = sheet.items.map(i => ({ name: i.name, price: i.price, qty: i.qty || 1 })), sub = lines.reduce((a, l) => a + l.price * l.qty, 0)
    const d = DEALS[r.id], off = d ? Math.min(d.off, sub) : 0
    return (
      <Sheet title={`${r.cta} from ${r.name}`} onClose={close}>
        <div className="space-y-2">{lines.map((l, k) => <div key={k} className="flex justify-between bg-white/10 rounded-xl px-3 py-2"><span>{l.qty > 1 ? `${l.qty}× ` : ''}{l.name}</span><b>${l.price * l.qty}</b></div>)}</div>
        {d && <div className="flex justify-between mt-2 text-sm text-emerald-400 font-semibold"><span><Tag size={13} className="inline -mt-0.5" /> {d.label}</span><span>−${off}</span></div>}
        <div className="flex justify-between mt-3 text-lg font-extrabold display"><span>Total</span><span>${sub - off}</span></div>
        <p className="text-xs text-white/55 mt-2">You finish on {r.name}'s own page, same price as ordering direct. ScrollBite earns a small referral fee from the restaurant.</p>
        <a href={r.orderUrl} target="_blank" rel="noreferrer" onClick={() => { completeOrder(r.id, lines); say('Marked as ordered. Your reviews here get a ✓ Verified badge'); close() }} className="mt-4 block text-center w-full rounded-2xl py-3.5 font-extrabold display text-lg text-white" style={grad}>Continue to {r.name}</a>
        <button onClick={close} className="mt-2 w-full rounded-2xl py-3 bg-white/10 font-semibold">Not yet</button>
        <p className="text-[10px] text-white/35 mt-2 text-center">Demo: tapping Continue counts as ordering so you can test verified reviews</p>
      </Sheet>)
  }

  if (sheet.type === 'cart') {
    const groups = [...new Set(s.cart.map(c => c.placeId))]
    const bump = (c, d) => set('cart', a => a.map(x => x === c ? { ...x, qty: x.qty + d } : x).filter(x => x.qty > 0))
    return (
      <Sheet title="Your cart" onClose={close}>
        {groups.length === 0 && <p className="text-white/60 text-sm py-6 text-center">Your cart is empty. Tap Add to cart on a dish.</p>}
        {groups.map(pid => { const r = byId[pid], cs = s.cart.filter(c => c.placeId === pid), sub = cs.reduce((a, c) => a + item(pid, c.itemId).price * c.qty, 0), d = DEALS[pid], off = d ? Math.min(d.off, sub) : 0
          const lines = cs.map(c => ({ ...item(pid, c.itemId), qty: c.qty }))
          return (
          <div key={pid} className="mb-5 rounded-2xl bg-white/5 p-3">
            <div className="font-extrabold mb-2">{r.name}</div>
            {cs.map(c => { const it = item(pid, c.itemId); return <div key={c.itemId} className="flex items-center gap-2 py-1.5"><span className="flex-1 min-w-0 truncate">{it.name}</span><button aria-label="less" onClick={() => bump(c, -1)} className="w-7 h-7 rounded-full bg-white/10 grid place-items-center">{c.qty === 1 ? <Trash2 size={13} /> : <Minus size={14} />}</button><b className="w-5 text-center">{c.qty}</b><button aria-label="more" onClick={() => bump(c, 1)} className="w-7 h-7 rounded-full bg-white/10 grid place-items-center"><Plus size={14} /></button><span className="w-12 text-right font-bold">${it.price * c.qty}</span></div> })}
            {d && <div className="flex justify-between text-sm text-emerald-400 font-semibold mt-1"><span><Tag size={13} className="inline -mt-0.5" /> {d.label}</span><span>−${off}</span></div>}
            <button onClick={() => setSheet({ type: 'order', placeId: pid, items: lines })} className="mt-3 w-full rounded-2xl py-3 font-extrabold display text-white flex justify-between px-5" style={grad}><span>Checkout</span><span>${sub - off}</span></button>
          </div>) })}
      </Sheet>)
  }

  if (sheet.type === 'filters') return (
    <Sheet title="Filters" onClose={close}>
      <div className="text-sm text-white/60 mb-2">What are you in the mood for</div>
      <div className="flex gap-2 flex-wrap">{CATEGORIES.map(c => <button key={c.id} onClick={() => set('cat', c.id)} className={`rounded-full px-4 py-2 font-semibold ${s.cat === c.id ? 'bg-[var(--cream)] text-black' : 'bg-white/10'}`}>{c.label}</button>)}</div>
      <div className="text-sm text-white/60 mt-5 mb-2">Dietary</div>
      <div className="flex gap-2 flex-wrap">{DIETS.map(d => <button key={d.id} onClick={() => set('diet', a => a.includes(d.id) ? a.filter(x => x !== d.id) : [...a, d.id])} className={`rounded-full px-4 py-2 font-semibold ${s.diet.includes(d.id) ? 'bg-[var(--hot)]' : 'bg-white/10'}`}>{d.label}</button>)}</div>
      <p className="text-[11px] text-white/40 mt-3">Diet tags are demo guesses. Ask the restaurant about serious allergies.</p>
      <button onClick={close} className="mt-4 w-full rounded-2xl py-3.5 font-extrabold display text-lg text-white" style={grad}>Show videos</button>
    </Sheet>)

  if (sheet.type === 'rate') return (
    <Sheet title="Rate places" onClose={close}>
      <p className="text-sm text-white/60 mb-3">Score places you have been to, 0 to 10. Rate 3 to unlock your Food Court.</p>
      <div className="space-y-3">{RESTAURANTS.map(r => { const v = s.ratings[r.id] || 0; return (
        <div key={r.id} className="rounded-2xl bg-white/5 p-3"><div className="flex justify-between"><span className="font-bold">{r.name}</span><b className={v ? 'text-emerald-400' : 'text-white/40'}>{v ? v.toFixed(1) : 'Not rated'}</b></div>
          <input type="range" min="0" max="10" step="0.5" value={v} aria-label={`rate ${r.name}`} onChange={e => set('ratings', o => ({ ...o, [r.id]: +e.target.value }))} className="w-full mt-2 accent-[#ff5a2c]" /></div>) })}</div>
      <button onClick={close} className="mt-4 w-full rounded-2xl py-3.5 font-extrabold display text-lg text-white" style={grad}>Done</button>
    </Sheet>)

  if (sheet.type === 'comments') {
    const f = sheet.f, r = byId[f.placeId]
    const mine = s.comments[f.id] || []
    const seed = [0, 1, 2].map(k => COMMENT_POOL[(f.id + k) % COMMENT_POOL.length])
    const all = [...mine, ...seed]
    const post = () => { if (!txt.trim()) return; set('comments', c => ({ ...c, [f.id]: [{ who: 'You', text: txt.trim(), verified: !!s.ordered[r.id] }, ...(c[f.id] || [])] })); setTxt('') }
    return (
      <Sheet title={`Comments (${all.length})`} onClose={close}>
        <div className="space-y-3">
          {all.map((c, i) => <div key={i} className="flex gap-3"><span className="w-8 h-8 shrink-0 rounded-full bg-white/15 grid place-items-center text-sm font-bold">{c.who[0]}</span><div><div className="text-sm"><b>{c.who}</b> {c.verified && <span className="text-[10px] text-emerald-400 font-bold ml-1"><BadgeCheck size={12} className="inline -mt-0.5" /> VERIFIED ORDER</span>}</div><div className="text-sm text-white/80">{c.text}</div></div></div>)}
        </div>
        <div className="flex gap-2 mt-4">
          <input value={txt} onChange={e => setTxt(e.target.value)} onKeyDown={e => e.key === 'Enter' && post()} placeholder={s.ordered[r.id] ? 'Add a verified comment' : 'Add a comment'} className="flex-1 rounded-full bg-white/10 px-4 py-2.5 text-sm outline-none" />
          <button onClick={post} className="px-5 rounded-full font-bold" style={grad}>Post</button>
        </div>
        {!s.ordered[r.id] && <p className="text-[11px] text-white/40 mt-2">Order from {r.name} first and your comments get a ✓ Verified badge.</p>}
      </Sheet>)
  }
  return null
}
