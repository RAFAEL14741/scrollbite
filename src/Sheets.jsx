import { useEffect, useId, useRef, useState } from 'react'
import { X, MapPin, BadgeCheck, Minus, Plus, Trash2, Tag, Star, Camera, RotateCcw, Store, Bell, ChevronRight } from 'lucide-react'
import { useApp } from './store'
import { COMMENTS, COMMENTS_FALLBACK, HOODS, CATEGORIES, RESTAURANTS, byId, item } from './data'
import { DIETS, priceLines } from './meta'
import { reduced, buzz } from './fx'
import { when } from './ui'

function Sheet({ title, onClose, children }) {
  const id = useId(), box = useRef(null)
  const [y, setY] = useState(0), [drag, setDrag] = useState(false), [closing, setClosing] = useState(false)
  const st = useRef(null), closeRef = useRef(onClose)
  closeRef.current = onClose
  // Animated close (slide down), used by X, backdrop, Escape and drag-release.
  const close = () => { if (reduced()) { closeRef.current(); return } setClosing(true); setTimeout(() => closeRef.current(), 170) }
  useEffect(() => {
    const prev = document.activeElement
    box.current?.focus()
    const h = e => { if (e.key === 'Escape') close() }
    window.addEventListener('keydown', h)
    return () => { window.removeEventListener('keydown', h); prev?.focus?.() }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // Drag the handle/header down to close. Past 110px (or a quick flick) it closes, otherwise it springs back.
  const down = e => { if (e.target.closest('button,a,input,textarea')) return; st.current = { y: e.clientY, t: performance.now() }; setDrag(true); e.currentTarget.setPointerCapture?.(e.pointerId) }
  const move = e => { if (!st.current) return; const dy = e.clientY - st.current.y; setY(dy > 0 ? dy : dy / 6) }
  const up = e => {
    if (!st.current) return
    const dy = e.clientY - st.current.y, v = dy / Math.max(1, performance.now() - st.current.t)
    st.current = null; setDrag(false)
    if (dy > 110 || (v > 0.6 && dy > 30)) close(); else setY(0)
  }
  const ty = closing ? '100%' : `${Math.max(-12, y)}px`
  return (
    <div className="absolute inset-0 z-50 flex items-end" onClick={close}>
      <div className="absolute inset-0 bg-black/60" style={{ opacity: closing ? 0 : Math.max(0.3, 1 - y / 400), transition: drag ? 'none' : 'opacity .17s' }} />
      <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={id} onClick={e => e.stopPropagation()} className="relative w-full max-h-[86%] overflow-y-auto rounded-t-[20px] bg-[#17130f] px-5 pb-8 slideup outline-none"
        style={{ transform: `translateY(${ty})`, transition: drag ? 'none' : closing ? 'transform .17s ease-in' : 'transform .45s cubic-bezier(.34,1.45,.64,1)' }}>
        <div data-testid="sheet-grab" className="sheet-grab sticky top-0 z-10 -mx-5 px-5 pt-2 pb-3 bg-[#17130f]" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
          <div className="mx-auto mb-2 h-1.5 w-10 rounded-full bg-white/25" aria-hidden />
          <div className="flex justify-between items-center"><h3 id={id} className="display text-xl font-extrabold">{title}</h3><button onClick={close} aria-label="Close" className="w-10 h-10 rounded-full bg-white/10 grid place-items-center"><X size={18} /></button></div>
        </div>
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
  const { sheet, setSheet, s, set, say, completeOrder, removeWithUndo, reorder, openRestaurant } = useApp()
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
    const bump = (c, d) => { const next = a => a.map(x => x.placeId === c.placeId && x.itemId === c.itemId ? { ...x, qty: x.qty + d } : x).filter(x => x.qty > 0); if (c.qty + d <= 0) removeWithUndo('cart', next, `${item(c.placeId, c.itemId).name} removed`); else set('cart', next) }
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
        <button onClick={() => { openRestaurant(r.id); setTimeout(() => document.getElementById('reviews')?.scrollIntoView({ block: 'start' }), 60) }} className="mt-3 w-full min-h-10 rounded-[14px] bg-white/10 font-semibold text-sm flex items-center justify-center gap-1.5">All reviews for {r.name} <ChevronRight size={16} /></button>
      </Sheet>)
  }
  if (sheet.type === 'review') return <Sheet title={`Review ${byId[sheet.placeId].name}`} onClose={close}><WriteReview placeId={sheet.placeId} onDone={close} /></Sheet>

  if (sheet.type === 'orderDetail') {
    const o = s.orders.find(x => x.id === sheet.id); if (!o) return null
    const r = byId[o.placeId], sub = o.lines.reduce((a, l) => a + l.price * l.qty, 0)
    return (
      <Sheet title="Order details" onClose={close}>
        <div className="flex items-center gap-3"><span className="w-11 h-11 rounded-full bg-white/10 grid place-items-center"><Store size={20} /></span><div><div className="font-extrabold text-lg leading-tight">{r.name}</div><div className="text-sm text-white/60">{when(o.ts)} · Sent to {r.name}'s own page</div></div></div>
        <div className="mt-4 space-y-2">{o.lines.map(l => <div key={l.id} className="flex justify-between bg-white/10 rounded-xl px-3 py-2.5"><span>{l.qty > 1 ? `${l.qty}× ` : ''}{item(o.placeId, l.id)?.name || 'Dish no longer on menu'}</span><b>${l.price * l.qty}</b></div>)}</div>
        <div className="mt-3 space-y-1 text-sm"><div className="flex justify-between text-white/70"><span>Subtotal</span><span>${sub}</span></div>{o.off > 0 && <div className="flex justify-between text-emerald-400 font-semibold"><span>Deal</span><span>−${o.off}</span></div>}<div className="flex justify-between text-lg font-extrabold display pt-1"><span>Total</span><span>${o.total}</span></div></div>
        <button onClick={() => { reorder(o); close() }} className={`mt-4 flex items-center justify-center gap-2 ${BTN}`}><RotateCcw size={18} /> Reorder</button>
        <button onClick={() => openRestaurant(o.placeId)} className="mt-2 w-full rounded-[14px] py-3 bg-white/10 font-semibold">View menu</button>
        <p className="text-[11px] text-white/60 mt-3 text-center">Demo: prices are from when you ordered. Payment happens on the restaurant's page.</p>
      </Sheet>)
  }

  if (sheet.type === 'settings') return <Sheet title="Settings" onClose={close}><Settings /></Sheet>
  return null
}

const STAR_WORDS = ['', 'Bad', 'Not great', 'Good', 'Great', 'Loved it']
// Shrinks a picked photo to max 640px JPEG so it fits in local storage.
function shrink(file) {
  return new Promise((ok, no) => {
    const url = URL.createObjectURL(file), im = new Image()
    im.onload = () => { const k = Math.min(1, 640 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url); ok(c.toDataURL('image/jpeg', 0.72)) }
    im.onerror = () => { URL.revokeObjectURL(url); no(new Error('bad image')) }
    im.src = url
  })
}

function WriteReview({ placeId, onDone }) {
  const { s, set, say } = useApp()
  const [stars, setStars] = useState(0), [text, setText] = useState(''), [photo, setPhoto] = useState(null)
  const ok = stars > 0 && text.trim().length >= 10
  const pick = async e => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; try { setPhoto(await shrink(f)) } catch { say('That photo could not be read') } }
  const post = () => {
    if (!ok) return
    const rv = { id: 'u' + Date.now(), stars, text: text.trim().slice(0, 500), photo, ts: Date.now(), ordered: !!s.ordered[placeId] }
    set('reviews', o => ({ ...o, [placeId]: [rv, ...(o[placeId] || [])] })); buzz(10); say('Review posted'); onDone()
  }
  return (<>
    <div role="radiogroup" aria-label="Your rating" className="flex items-center gap-1">
      {[1, 2, 3, 4, 5].map(n => <button key={n} role="radio" aria-checked={stars === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} onClick={() => { setStars(n); buzz(4) }} className="w-11 h-11 grid place-items-center"><Star size={30} strokeWidth={1.8} fill={n <= stars ? 'var(--gold)' : 'none'} color={n <= stars ? 'var(--gold)' : 'rgba(255,255,255,.45)'} className={n === stars ? 'pop' : ''} /></button>)}
      <span className="ml-2 text-sm font-semibold text-white/80">{STAR_WORDS[stars] || 'Tap to rate'}</span>
    </div>
    <textarea value={text} onChange={e => setText(e.target.value)} maxLength={500} rows={4} aria-label="your review" placeholder="What did you get, and how was it?" className="mt-3 w-full rounded-[14px] bg-white/10 px-4 py-3 text-[15px] outline-none resize-none placeholder:text-white/40" />
    <div className="flex justify-between text-[12px] text-white/60 mt-1"><span>{text.trim().length < 10 ? `${10 - text.trim().length} more characters` : 'Looks good'}</span><span>{text.length}/500</span></div>
    {photo
      ? <div className="mt-3 relative w-28 h-28 rounded-[14px] overflow-hidden"><img src={photo} alt="Your photo" className="w-full h-full object-cover" /><button onClick={() => setPhoto(null)} aria-label="remove photo" className="absolute top-1 right-1 w-10 h-10 rounded-full bg-black/60 grid place-items-center"><X size={16} /></button></div>
      : <label className="mt-3 inline-flex items-center gap-2 rounded-full bg-white/10 px-4 min-h-10 text-sm font-semibold cursor-pointer"><Camera size={17} /> Add a photo <span className="text-white/50 font-normal">(optional)</span><input type="file" accept="image/*" aria-label="add a photo" className="sr-only" onChange={pick} /></label>}
    <p className="text-[12px] text-white/60 mt-3">{s.ordered[placeId] ? 'You ordered here, so your review shows an Ordered tag.' : 'Order through ScrollBite first and your reviews get an Ordered tag.'} Saved on this device only.</p>
    <button disabled={!ok} onClick={post} className={`mt-4 ${BTN} ${ok ? '' : 'opacity-40'}`}>Post review</button>
  </>)
}

function Settings() {
  const { s, set, say } = useApp()
  const [sure, setSure] = useState(false), t = useRef()
  useEffect(() => () => clearTimeout(t.current), [])
  const clear = () => {
    if (!sure) { setSure(true); clearTimeout(t.current); t.current = setTimeout(() => setSure(false), 3000); return }
    clearTimeout(t.current); setSure(false)
    set('saved', {}); set('picks', {}); set('savedPlaces', {}); set('recent', []); buzz(12); say('Saved videos, dishes and places cleared')
  }
  const L = 'text-[12px] font-bold uppercase tracking-wide text-white/60 mt-5 mb-2'
  return (<>
    <div className={L + ' !mt-1'}>Display name</div>
    <input value={s.name} onChange={e => set('name', e.target.value.slice(0, 30))} maxLength={30} aria-label="display name" placeholder="Your name" className="w-full rounded-[14px] bg-white/10 px-4 h-12 font-semibold outline-none placeholder:text-white/40" />
    <div className={L}>Area</div>
    <div className="flex flex-wrap gap-2">{HOODS.map(h => <button key={h} aria-pressed={s.hood === h} onClick={() => set('hood', h)} className={`rounded-full px-4 min-h-10 text-sm font-semibold ${s.hood === h ? 'bg-[var(--cream)] text-black' : 'bg-white/10'}`}>{h === 'All' ? 'All Philly' : h}</button>)}</div>
    <div className={L}>Diet</div>
    <div className="flex flex-wrap gap-2">{DIETS.map(d => { const on = s.diet.includes(d.id); return <button key={d.id} aria-pressed={on} onClick={() => set('diet', a => on ? a.filter(x => x !== d.id) : [...a, d.id])} className={`rounded-full px-4 min-h-10 text-sm font-semibold ${on ? 'bg-[var(--hot)] text-white' : 'bg-white/10'}`}>{d.label}</button> })}</div>
    <div className={L}>Notifications</div>
    <button role="switch" aria-checked={s.notif} aria-label="notifications" onClick={() => set('notif', v => !v)} className="w-full flex items-center gap-3 rounded-[14px] bg-white/10 px-4 py-3 text-left">
      <Bell size={20} /><span className="flex-1"><span className="block font-semibold">Order updates and deals</span><span className="block text-[12px] text-white/60">Demo: nothing is actually sent</span></span>
      <span className={`relative w-12 h-7 rounded-full transition-colors ${s.notif ? 'bg-emerald-500' : 'bg-white/25'}`}><span className={`absolute top-0.5 w-6 h-6 rounded-full bg-white shadow transition-[left] duration-200 ${s.notif ? 'left-[22px]' : 'left-0.5'}`} /></span>
    </button>
    <div className={L}>Your data</div>
    <button onClick={clear} className={`w-full rounded-[14px] py-3.5 font-bold ${sure ? 'bg-red-600 text-white' : 'bg-white/10'}`}>{sure ? 'Tap again to clear saved items' : 'Clear saved data'}</button>
    <p className="text-[12px] text-white/60 mt-2">Clears saved videos, dishes, places and recent searches. Orders and reviews stay. Everything lives on this device only.</p>
  </>)
}
