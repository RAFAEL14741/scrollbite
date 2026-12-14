import { useState } from 'react'
import { X, MapPin, BadgeCheck } from 'lucide-react'
import { useApp } from './store'
import { COMMENT_POOL, HOODS, byId } from './data'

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
  const { sheet, setSheet, s, set, say } = useApp()
  const copy = useCopy()
  const [txt, setTxt] = useState('')
  if (!sheet) return null
  const close = () => setSheet(null)

  if (sheet.type === 'hood') return (
    <Sheet title="Where are you?" onClose={close}>
      <p className="text-sm text-white/60 mb-3">Filters the feed and Explore to places in that neighborhood.</p>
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
    const r = byId[sheet.placeId], items = sheet.items, total = items.reduce((a, i) => a + i.price, 0)
    return (
      <Sheet title={`${r.cta} from ${r.name}`} onClose={close}>
        <div className="space-y-2">{items.map(i => <div key={i.id} className="flex justify-between bg-white/10 rounded-xl px-3 py-2"><span>{i.name}</span><b>${i.price}</b></div>)}</div>
        <div className="flex justify-between mt-3 text-lg font-extrabold display"><span>Total</span><span>${total}</span></div>
        <p className="text-xs text-white/55 mt-2">You finish on {r.name}'s own page, same price as ordering direct. ScrollBite earns a small referral fee from the restaurant.</p>
        <a href={r.orderUrl} target="_blank" rel="noreferrer" onClick={() => { set('ordered', o => ({ ...o, [r.id]: true })); say('Marked as ordered. Your reviews here get a ✓ Verified badge'); close() }} className="mt-4 block text-center w-full rounded-2xl py-3.5 font-extrabold display text-lg" style={grad}>Continue to {r.name} →</a>
        <button onClick={close} className="mt-2 w-full rounded-2xl py-3 bg-white/10 font-semibold">Not yet</button>
        <p className="text-[10px] text-white/35 mt-2 text-center">Demo: tapping Continue counts as ordering so you can test verified reviews</p>
      </Sheet>)
  }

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
