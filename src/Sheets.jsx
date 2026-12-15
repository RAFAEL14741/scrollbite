import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { Check, X, MapPin, BadgeCheck, Minus, Plus, Trash2, Tag, Star, Camera, RotateCcw, Store, Bell, ChevronRight } from 'lucide-react'
import { useApp } from './store'
import { commentsSync, HOODS, CATEGORIES, RESTAURANTS, byId, item, DIETS, priceLines } from './api'
import { reduced, buzz, springTo, rubber, velocity, impact, tick, success } from './fx'
import { run, turn, EASE, Roll, Swap, useDone } from './motion'
import { when, Thumb, Avatar } from './ui'
import OptionsSheet from './Options'
import { FriendSheet, PickPlaceSheet, PickFriendSheet, myFriends } from './Friends'
import { PollSheet } from './Polls'
import SpinSheet from './Spin'
import { SwipeRow } from './interact'
import { hasOpts, summary, unitPrice, keyOf, money } from './options'

// iOS-style sheet: opens on a spring, follows the finger, snaps to a "medium" stop or closes by where a flick would
// land (velocity projection), rubber-bands past the top, and can be interrupted by the next touch.
export function Sheet({ title, onClose, children }) {
  const id = useId(), box = useRef(null), dim = useRef(null), grab = useRef(null), xb = useRef(null)
  const closeRef = useRef(onClose), anim = useRef(null), yRef = useRef(0), st = useRef(null), closing = useRef(false)
  closeRef.current = onClose
  const H = () => box.current?.offsetHeight || 600
  const draw = y => {
    yRef.current = y
    const h = H(), el = box.current; if (!el) return
    el.style.transform = `translate3d(0,${y}px,0)`
    if (dim.current) dim.current.style.opacity = String(Math.max(0, Math.min(1, 1 - y / h)))
  }
  const go = (to, v0, bounce, done) => {
    anim.current?.cancel()
    anim.current = springTo(yRef.current, to, { v0, duration: 0.5, bounce }, (x, end) => { draw(x); if (end) done?.() })
  }
  // Open / close with no finger on it: a WAAPI animation with the spring sampled into linear(), so it runs on the
  // compositor and does not stutter while React mounts the sheet's content. Finger releases keep the JS spring (velocity).
  const glide = (to, done) => {
    anim.current?.cancel()
    const el = box.current, d = dim.current; if (!el) return
    if (reduced()) { draw(to); done?.(); return }
    const from = yRef.current, h = H(), op = y => String(Math.max(0, Math.min(1, 1 - y / h)))
    const o = { duration: 575, easing: document.documentElement.style.getPropertyValue('--spring-sheet') || 'cubic-bezier(.2,1,.3,1)' }
    draw(to)
    const a = el.animate([{ transform: `translate3d(0,${from}px,0)` }, { transform: `translate3d(0,${to}px,0)` }], o)
    const b = d?.animate([{ opacity: op(from) }, { opacity: op(to) }], o)
    a.onfinish = () => done?.()
    anim.current = { cancel() { if (a.playState !== 'running') return; let y = to; try { y = new DOMMatrix(getComputedStyle(el).transform).m42 } catch { /* detached */ } a.cancel(); b?.cancel(); draw(y) } }
  }
  const close = (v0 = 0) => {
    if (closing.current) return; closing.current = true
    turn(xb.current?.firstElementChild, 90, 280)
    if (reduced()) { closeRef.current(); return }
    if (v0) go(H() + 8, v0, 0, () => closeRef.current())
    else glide(H() + 8, () => closeRef.current())
  }
  useLayoutEffect(() => {
    draw(H()); glide(0); document.documentElement.dataset.sheet = '1'
    // The first 4 rows of content settle in one after another as the sheet lands.
    ;[...(box.current?.children || [])].slice(1, 5).forEach((el, i) => run(el, [{ translate: '0 16px', opacity: 0 }, { translate: '0 0', opacity: 1 }], { duration: 460, delay: 130 + i * 45, easing: EASE.snap(), fill: 'backwards', id: 'sheet-row' }))
    return () => { delete document.documentElement.dataset.sheet }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const prev = document.activeElement
    box.current?.focus({ preventScroll: true })
    const h = e => { if (e.key === 'Escape') close() }
    window.addEventListener('keydown', h)
    return () => { window.removeEventListener('keydown', h); anim.current?.cancel(); prev?.focus?.() }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const down = e => {
    if (e.target.closest('button,a,input,textarea')) return
    anim.current?.cancel()
    st.current = { y0: e.clientY, base: yRef.current, s: [[performance.now(), e.clientY]], over: false }
    e.currentTarget.setPointerCapture?.(e.pointerId)
  }
  const move = e => {
    const g = st.current; if (!g) return
    g.s.push([performance.now(), e.clientY]); if (g.s.length > 12) g.s.shift()
    let y = g.base + (e.clientY - g.y0)
    if (y < 0) y = -rubber(-y, H()) // past the top stop: resists like a rubber band
    draw(y)
  }
  const up = () => {
    const g = st.current; if (!g) return; st.current = null
    const v = velocity(g.s), y = yRef.current, h = H()
    const med = h > innerHeight * 0.62 ? h - innerHeight * 0.5 : null // a medium stop only for tall sheets
    const stops = med ? [0, med, h] : [0, h]
    const proj = y + v * 499 // where a flick at this speed would come to rest
    let to = stops.reduce((a, b) => (Math.abs(b - proj) < Math.abs(a - proj) ? b : a))
    if (v > 1.0 && y > 20) to = h
    if (to === h) { impact(); close(v); return }
    if (to !== 0) impact()
    go(to, v, 0.12)
  }
  return (
    <div className="absolute inset-0 z-50 flex items-end" onClick={() => close()}>
      <div ref={dim} className="absolute inset-0" style={{ background: 'rgb(0 0 0 / .32)', opacity: 0 }} />
      <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={id} onClick={e => e.stopPropagation()} className="sheet relative w-full max-h-[86%] overflow-y-auto hide-scroll rounded-t-lg bg-bg px-5 pb-[max(28px,env(safe-area-inset-bottom))] outline-none shadow-[0_-1px_14px_rgb(0_0_0/.1)]" style={{ transform: 'translate3d(0,100%,0)', willChange: 'transform' }}>
        <div ref={grab} data-testid="sheet-grab" className="sheet-grab sticky top-0 z-10 -mx-5 px-5 pt-2 pb-3 bg-bg" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
          <div className="mx-auto mb-3 h-1 w-9 rounded-full bg-ink/20" aria-hidden />
          <div className="flex justify-between items-center gap-3"><h3 id={id} className="display text-t3">{title}</h3><button ref={xb} onClick={() => close()} aria-label="Close" className="w-10 h-10 rounded-full bg-raised grid place-items-center shrink-0"><X size={18} /></button></div>
        </div>
        {children}
      </div>
    </div>
  )
}

const BTN = 'btn btn-primary w-full'
const LINK = () => location.href

function useCopy() {
  const { say } = useApp()
  return async (text, ok) => { try { await navigator.clipboard.writeText(text); say(ok); success(); return true } catch { say('Press and hold the text to copy it'); return false } }
}

export default function Sheets() {
  const { sheet, setSheet, s, set, toggle, say, completeOrder, removeWithUndo, reorder, openRestaurant, go } = useApp()
  const copy = useCopy()
  // The draft belongs to the sheet it was typed in, so a new sheet never inherits an old draft.
  const [draft, setDraft] = useState({ on: null, t: '' })
  const txt = draft.on === sheet ? draft.t : '', setTxt = t => setDraft({ on: sheet, t })
  if (!sheet) return null
  const close = () => setSheet(null)

  if (sheet.type === 'options') return <OptionsSheet key={sheet.itemId + (sheet.editKey || '')} sheet={sheet} onClose={close} />

  if (sheet.type === 'hood') return (
    <Sheet title="Where are you?" onClose={close}>
      <p className="text-ui text-muted mb-3">Filters the feed and Discover to places in that neighborhood.</p>
      <div className="grid grid-cols-2 gap-2">
        {HOODS.map(h => <button key={h} onClick={() => { set('hood', h); close(); say(h === 'All' ? 'Showing all of Philly' : `Showing ${h}`) }} className={`rounded-md py-3 font-semibold ${s.hood === h ? 'bg-accent text-white' : 'bg-raised'}`}>{h === 'All' ? <><MapPin size={14} className="inline -mt-0.5" /> All Philly</> : h}</button>)}
      </div>
    </Sheet>)

  if (sheet.type === 'share') return <ShareSheet sheet={sheet} onClose={close} copy={copy} />

  if (sheet.type === 'poll') return <PollSheet placeId={sheet.placeId} onClose={close} Sheet={Sheet} />
  if (sheet.type === 'spin') return <SpinSheet onClose={close} Sheet={Sheet} />
  if (sheet.type === 'friend') return <FriendSheet id={sheet.id} onClose={close} Sheet={Sheet} />
  if (sheet.type === 'pickplace') return <PickPlaceSheet id={sheet.id} onClose={close} Sheet={Sheet} />
  if (sheet.type === 'pickfriend') return <PickFriendSheet placeId={sheet.placeId} onClose={close} Sheet={Sheet} />
  if (sheet.type === 'invite') return (
    <Sheet title="Invite friends" onClose={close}>
      <p className="text-ui text-muted">You see what friends order and where they keep going back.</p>
      <div className="rounded-sm bg-bg p-3 text-cap break-all select-all text-muted mt-3">{LINK()}</div>
      <CopyBtn copy={copy} msg="Invite link copied" label="Copy invite link" onDone={close} />
    </Sheet>)

  if (sheet.type === 'order') {
    const r = byId[sheet.placeId], lines = sheet.items.map(i => ({ id: i.id, name: i.name, price: i.price, qty: i.qty || 1 }))
    const { deal, off, total } = priceLines(r.id, lines, s)
    return (
      <Sheet title={`${r.cta} from ${r.name}`} onClose={close}>
        <div className="space-y-2">{lines.map(l => <div key={l.id} className="flex justify-between bg-raised rounded-sm px-3 py-2"><span>{l.qty > 1 ? `${l.qty}× ` : ''}{l.name}</span><b>{money(l.price * l.qty)}</b></div>)}</div>
        {deal && <div className={`flex justify-between mt-2 text-ui font-semibold ${off ? 'text-accent' : 'text-muted'}`}><span><Tag size={13} className="inline -mt-0.5" /> {deal.label}</span><span>{off ? `−$${off}` : `Add $${deal.min - (total + off)} more`}</span></div>}
        <div className="flex justify-between mt-3 text-lg display"><span>Total</span><span>{money(total)}</span></div>
        <p className="text-cap text-muted mt-2">You finish on {r.name}'s own page, same price as ordering direct. ScrollBite earns a small referral fee from the {r.cta === 'Book' ? 'shop' : 'restaurant'}.</p>
        <a href={r.orderUrl} target="_blank" rel="noreferrer" onClick={() => { completeOrder(r.id, lines, sheet.source); say('Marked as ordered'); close() }} className={`mt-4 block text-center ${BTN}`}>Continue to {r.name}</a>
        <button onClick={close} className="mt-2 w-full rounded-md py-3 bg-raised font-semibold">Not yet</button>
        <p className="text-mini text-muted mt-2 text-center">Tapping Continue saves this order to Activity and Profile.</p>
      </Sheet>)
  }

  if (sheet.type === 'cart') {
    const groups = [...new Set(s.cart.map(c => c.placeId))]
    const kOf = c => c.key || c.itemId
    const bump = (c, d) => { const next = a => a.map(x => x.placeId === c.placeId && kOf(x) === kOf(c) ? { ...x, qty: x.qty + d } : x).filter(x => x.qty > 0); if (c.qty + d <= 0) removeWithUndo('cart', next, `${item(c.placeId, c.itemId).name} removed`); else set('cart', next) }
    return (
      <Sheet title="Your order" onClose={close}>
        {groups.length === 0 && (
          <div className="py-8 text-center empty-in" data-testid="cart-empty">
            <svg viewBox="0 0 120 120" className="float-once w-24 h-24 mx-auto" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><circle cx="60" cy="60" r="44" className="text-ink/20" /><circle cx="60" cy="60" r="28" className="text-ink/15" /><path d="M28 18v22M22 18v14a6 6 0 0 0 12 0V18M96 18c-8 4-10 14-10 24h10v-24zM96 42v22" className="text-ink/30" /></svg>
            <div className="display text-t3 mt-3">Your bag is empty</div>
            <p className="text-cap text-muted mt-1">Tap + on a dish and it lands here.</p>
            <button onClick={() => { close(); go('feed') }} className={`mt-4 ${BTN}`}>Back to the feed</button>
          </div>)}
        {groups.map(pid => {
          const r = byId[pid], cs = s.cart.filter(c => c.placeId === pid)
          const lines = cs.map(c => { const it = item(pid, c.itemId), sum = summary(c.itemId, c.sel); return { ...it, name: sum ? `${it.name} (${sum})` : it.name, price: unitPrice(c.itemId, it.price, c.sel || {}), qty: c.qty, sel: c.sel, note: c.note } })
          const { deal, off, total, sub } = priceLines(pid, lines, s)
          const n = cs.reduce((a, c) => a + c.qty, 0)
          return (
          <div key={pid} className="mb-5 space-y-3" data-testid="cart-group">
            <section className="rounded-md bg-raised card-shadow p-4">
              <div className="flex items-center gap-3">
                <Thumb placeId={pid} cls="w-11 h-11" round="rounded-full" />
                <div className="flex-1 min-w-0"><div className="display text-[18px] truncate">{r.name}</div><div className="text-cap text-muted">{n} item{n > 1 ? 's' : ''}</div></div>
                <button onClick={() => { close(); openRestaurant(pid) }} className="chip">+ Add more</button>
              </div>
              <div className="mt-2 divide-y divide-line">
                {cs.map(c => { const it = item(pid, c.itemId), sum = summary(c.itemId, c.sel), unit = unitPrice(c.itemId, it.price, c.sel || {}); return (
                  <SwipeRow key={kOf(c)} cls="!rounded-none" rightLabel="Add one" onRight={() => bump(c, 1)} onLeft={() => removeWithUndo('cart', a => a.filter(x => !(x.placeId === c.placeId && kOf(x) === kOf(c))), `${it.name} removed`)}><div className="flex items-center gap-3 py-3 bg-raised" data-testid="cart-line">
                    <Thumb placeId={pid} itemId={c.itemId} cls="w-14 h-14" />
                    <button onClick={() => hasOpts(c.itemId) && setSheet({ type: 'options', placeId: pid, itemId: c.itemId, editKey: kOf(c) })} className="flex-1 min-w-0 text-left">
                      <span className="block text-ui font-bold truncate">{it.name}</span>
                      {(sum || c.note) && <span className="block text-cap text-muted line-clamp-2">{[sum, c.note && `“${c.note}”`].filter(Boolean).join(' · ')}</span>}
                      <span className="block text-cap font-bold tabular-nums mt-0.5">{money(unit * c.qty)}{hasOpts(c.itemId) && <span className="text-accent font-semibold"> · Edit</span>}</span>
                    </button>
                    <div className="flex items-center rounded-full bg-surface p-0.5 shrink-0">
                      <button aria-label={c.qty === 1 ? `remove ${it.name}` : 'less'} data-fx={c.qty === 1 ? 'trash' : 'minus'} onClick={() => bump(c, -1)} className="w-10 h-10 rounded-full grid place-items-center">{c.qty === 1 ? <Trash2 size={15} /> : <Minus size={16} />}</button>
                      <b className="w-5 text-center tabular-nums"><Roll v={c.qty} /></b>
                      <button aria-label="more" data-fx="plus" onClick={() => bump(c, 1)} className="w-10 h-10 rounded-full grid place-items-center"><Plus size={16} /></button>
                    </div>
                  </div></SwipeRow>) })}
              </div>
            </section>
            {deal && (
              <section className="rounded-md bg-raised card-shadow p-4" data-testid="deal-card">
                <div className={`flex justify-between text-ui font-bold ${off ? 'text-leaf' : ''}`}><span><Tag size={14} className="inline -mt-0.5" /> {deal.label}</span><span>{off ? `−$${off} applied` : `Add $${Math.max(0, deal.min - sub)} more`}</span></div>
                <div className="mt-2 h-2 rounded-full bg-surface overflow-hidden"><div className={`grow-x h-full rounded-full ${off ? 'bg-leaf' : 'bg-accent'}`} style={{ transform: `scaleX(${Math.min(1, sub / deal.min)})` }} /></div>
              </section>)}
            <section className="rounded-md bg-raised card-shadow p-4 text-ui space-y-1.5">
              <div className="flex justify-between text-muted"><span>Subtotal</span><span className="tabular-nums"><Roll v={money(sub)} /></span></div>
              {off > 0 && <div className="flex justify-between text-leaf font-semibold"><span>Deal</span><span className="tabular-nums">−{money(off)}</span></div>}
              <div className="flex justify-between display text-[20px] items-center rounded-md bg-brown text-cream px-3 py-2.5 mt-2"><span>Total</span><span className="tabular-nums"><Roll v={money(total)} /></span></div>
              <p className="text-mini text-muted">Same price as ordering direct. You finish on {r.name}'s own page.</p>
            </section>
            <button onClick={() => setSheet({ type: 'order', placeId: pid, items: lines, source: 'cart' })} className="btn btn-primary w-full !justify-between"><span>Checkout</span><span className="tabular-nums"><Roll v={money(total)} /></span></button>
          </div>) })}
      </Sheet>)
  }

  if (sheet.type === 'filters') return (
    <Sheet title="Filters" onClose={close}>
      <div className="text-ui text-muted mb-2">Where</div>
      <div className="flex gap-2 flex-wrap">{HOODS.map(h => <button key={h} onClick={() => set('hood', h)} aria-pressed={s.hood === h} className={`rounded-full px-4 py-2.5 font-semibold ${s.hood === h ? 'bg-accent text-white' : 'bg-raised'}`}>{h === 'All' ? 'All Philly' : h}</button>)}</div>
      <div className="text-ui text-muted mt-5 mb-2">What are you in the mood for</div>
      <div className="flex gap-2 flex-wrap">{CATEGORIES.map(c => <button key={c.id} onClick={() => set('cat', c.id)} className={`rounded-full px-4 py-2.5 font-semibold ${s.cat === c.id ? 'bg-accent text-white' : 'bg-raised'}`}>{c.label}</button>)}</div>
      <div className="text-ui text-muted mt-5 mb-2">Dietary</div>
      <div className="flex gap-2 flex-wrap">{DIETS.map(d => <button key={d.id} onClick={() => set('diet', a => a.includes(d.id) ? a.filter(x => x !== d.id) : [...a, d.id])} className={`rounded-full px-4 py-2.5 font-semibold ${s.diet.includes(d.id) ? 'bg-accent text-bg' : 'bg-raised'}`}>{d.label}</button>)}</div>
      <p className="text-cap text-muted mt-3">Diet tags are best guesses, not allergen info. Ask the restaurant about serious allergies.</p>
      <button onClick={close} className={`mt-4 ${BTN}`}>Show videos</button>
    </Sheet>)

  if (sheet.type === 'rate') return (
    <Sheet title="Your scores" onClose={close}>
      <p className="text-ui text-muted mb-3">Give places you have been to your own score from 0 to 10. Score 3 to unlock your Food Court.</p>
      <div className="space-y-3">{RESTAURANTS.map(r => { const v = s.ratings[r.id] || 0; return (
        <div key={r.id} className="rounded-md bg-raised p-3"><div className="flex justify-between"><span className="font-bold">{r.name}</span><b className={v ? 'text-accent' : 'text-muted'}>{v ? `${v.toFixed(1)}/10` : 'No score'}</b></div>
          <input type="range" min="0" max="10" step="0.5" value={v} aria-label={`rate ${r.name}`} onChange={e => set('ratings', o => ({ ...o, [r.id]: +e.target.value }))} className="w-full mt-2 h-8 accent-[#ff5a2c]" /></div>) })}</div>
      <button onClick={close} className={`mt-4 ${BTN}`}>Done</button>
    </Sheet>)

  if (sheet.type === 'comments') {
    const f = sheet.f, r = byId[f.placeId]
    const mine = s.comments[f.id] || []
    const seed = commentsSync(f.itemId)
    const all = [...mine, ...seed]
    const post = () => { if (!txt.trim()) return; set('comments', c => ({ ...c, [f.id]: [{ who: 'You', text: txt.trim(), verified: !!s.ordered[r.id] }, ...(c[f.id] || [])] })); setTxt('') }
    return (
      <Sheet title={`Reviews (${all.length})`} onClose={close}>
        {f.by !== '@you' && <div className="flex items-center justify-between gap-3 mb-3 rounded-md bg-raised p-3"><span className="text-ui"><span className="text-muted">Video by </span><b>{f.by}</b></span><button onClick={() => { toggle('follows', f.by); if (!s.follows[f.by]) success(); say(s.follows[f.by] ? 'Unfollowed' : `Following ${f.by}`) }} className="btn btn-sm bg-accent text-white">{s.follows[f.by] ? <Swap k="on"><Check size={14} strokeWidth={3} className="check-pop" />Following</Swap> : <Swap k="off">Follow</Swap>}</button></div>}
        <div className="space-y-3">
          {all.map((c, i) => <div key={i} className="flex gap-3"><span className="w-8 h-8 shrink-0 rounded-full bg-raised grid place-items-center text-ui font-bold">{c.who[0]}</span><div><div className="text-ui"><b>{c.who}</b> {c.verified && <span className="text-mini text-accent font-bold ml-1"><BadgeCheck size={12} className="inline -mt-0.5" /> Ordered here</span>}</div><div className="text-ui text-ink/90">{c.text}</div></div></div>)}
        </div>
        <div className="flex gap-2 mt-4">
          <input value={txt} onChange={e => setTxt(e.target.value)} onKeyDown={e => e.key === 'Enter' && post()} aria-label="write a review" placeholder="Add a comment" className="flex-1 rounded-full bg-raised px-4 py-2.5 text-ui outline-none" />
          <button onClick={post} className="px-5 min-h-10 rounded-full font-bold bg-accent text-bg">Post</button>
        </div>
        {!s.ordered[r.id] && <p className="text-cap text-muted mt-2">Ordered from {r.name}? Your review gets an "Ordered" tag.</p>}
        <button onClick={() => { openRestaurant(r.id); setTimeout(() => document.getElementById('reviews')?.scrollIntoView({ block: 'start' }), 60) }} className="mt-3 w-full min-h-10 rounded-md bg-raised font-semibold text-ui flex items-center justify-center gap-1.5">All reviews for {r.name} <ChevronRight size={16} /></button>
      </Sheet>)
  }
  if (sheet.type === 'review') return <Sheet title={`Review ${byId[sheet.placeId].name}`} onClose={close}><WriteReview placeId={sheet.placeId} initial={sheet.stars || 0} onDone={close} /></Sheet>

  if (sheet.type === 'orderDetail') {
    const o = s.orders.find(x => x.id === sheet.id); if (!o) return null
    const r = byId[o.placeId], sub = o.lines.reduce((a, l) => a + l.price * l.qty, 0)
    return (
      <Sheet title="Order details" onClose={close}>
        <div className="flex items-center gap-3"><span className="w-11 h-11 rounded-full bg-raised grid place-items-center"><Store size={20} /></span><div><div className="font-extrabold text-lg leading-tight">{r.name}</div><div className="text-ui text-muted">{when(o.ts)} · Sent to {r.name}'s own page</div></div></div>
        <div className="mt-4 space-y-2">{o.lines.map(l => <div key={l.id} className="flex justify-between bg-raised rounded-sm px-3 py-2.5"><span>{l.qty > 1 ? `${l.qty}× ` : ''}{item(o.placeId, l.id)?.name || 'Dish no longer on menu'}</span><b>{money(l.price * l.qty)}</b></div>)}</div>
        <div className="mt-3 space-y-1 text-ui"><div className="flex justify-between text-muted"><span>Subtotal</span><span>${sub}</span></div>{o.off > 0 && <div className="flex justify-between text-accent font-semibold"><span>Deal</span><span>−${o.off}</span></div>}<div className="flex justify-between text-lg display pt-1"><span>Total</span><span>${o.total}</span></div></div>
        <button onClick={() => { reorder(o); close() }} className={`mt-4 flex items-center justify-center gap-2 ${BTN}`}><RotateCcw size={18} /> Reorder</button>
        <button onClick={() => openRestaurant(o.placeId)} className="mt-2 w-full rounded-md py-3 bg-raised font-semibold">View menu</button>
        <p className="text-mini text-muted mt-3 text-center">Prices are from when you ordered. Payment happens on the restaurant's page.</p>
      </Sheet>)
  }

  if (sheet.type === 'settings') return <Sheet title="Settings" onClose={close}><Settings /></Sheet>
  return null
}

// Share: send the dish straight to a friend (simulated outbox, see store sendTo) with an emoji note, or copy the link.
const NOTES = [['😋', 'yum'], ['🔥', 'fire'], ['👀', 'eyes'], ['get this!', 'get']]
function ShareSheet({ sheet, onClose, copy }) {
  const { s, sendTo } = useApp()
  const [note, setNote] = useState(''), [sent, setSent] = useState({}), tm = useRef([])
  useEffect(() => () => tm.current.forEach(clearTimeout), [])
  const fr = myFriends(s), dish = !!sheet.placeId
  // Sent at once (toast + outbox); the avatar shows a short spinner, then the check pops.
  const send = p => { if (sent[p.id]) return; sendTo(p.id, { placeId: sheet.placeId, itemId: sheet.itemId, note }); setSent(o => ({ ...o, [p.id]: 'sending' })); tm.current.push(setTimeout(() => { setSent(o => ({ ...o, [p.id]: 'sent' })); success() }, 420)) }
  return (
    <Sheet title="Share" onClose={onClose}>
      <div className="text-ui text-muted mb-3">{sheet.text}</div>
      {dish && fr.length > 0 && <>
        <div className="eyebrow">Send to</div>
        <div className="mt-2 -mx-5 px-5 flex gap-3 overflow-x-auto hide-scroll" role="group" aria-label="Friends">
          {fr.map(p => <button key={p.id} onClick={() => send(p)} aria-label={`Send to ${p.name}`} data-testid="send-friend" className="shrink-0 w-[64px] flex flex-col items-center gap-1.5">
            <span className="relative"><Avatar name={p.name} color={p.color} cls="w-14 h-14 text-[22px]" />{sent[p.id] === 'sending' && <span className="react-in absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-ink grid place-items-center ring-2 ring-bg" data-testid="sending"><span className="spin w-3 h-3 rounded-full border-2 border-white/30 border-t-white" /></span>}
              {sent[p.id] === 'sent' && <span className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-leaf text-white grid place-items-center ring-2 ring-bg" data-testid="sent-check"><Check size={13} strokeWidth={3} className="check-pop" /></span>}</span>
            <span className="text-cap font-semibold truncate w-full text-center">{sent[p.id] === 'sent' ? 'Sent' : sent[p.id] ? 'Sending' : p.name}</span>
          </button>)}
        </div>
        <div className="mt-3 flex gap-2 flex-wrap" role="group" aria-label="Add a note">
          {NOTES.map(([n, k]) => <button key={k} onClick={() => { setNote(x => x === n ? '' : n); tick() }} aria-pressed={note === n} aria-label={`Note ${n}`} data-testid={`note-${k}`} className={`chip !h-10 !px-3.5 ${n.length < 3 ? 'text-[18px]' : ''}`}>{n}</button>)}
        </div>
        <div className="mt-4 border-t border-line" />
      </>}
      <div className="mt-3 rounded-sm bg-surface p-3 text-cap break-all select-all text-muted">{LINK()}</div>
      <CopyBtn copy={copy} msg="Link copied" label="Copy link" onDone={onClose} />
      <p className="text-cap text-muted mt-2 text-center">Anyone with the link can open ScrollBite</p>
    </Sheet>)
}

// Copy button: label morphs to a popping check + "Copied", then the sheet closes.
function CopyBtn({ copy, msg, label, onDone }) {
  const [done, fire] = useDone(1200), t = useRef()
  useEffect(() => () => clearTimeout(t.current), [])
  const go = async () => { if (done) return; const ok = await copy(LINK(), msg); if (ok) fire(); t.current = setTimeout(onDone, ok ? 560 : 0) }
  return <button onClick={go} className={`mt-3 ${BTN}`} data-testid="copy-btn"><Swap k={done ? 'd' : 'i'}>{done ? <><Check size={19} strokeWidth={3} className="check-pop" />Copied</> : label}</Swap></button>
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

function WriteReview({ placeId, initial = 0, onDone }) {
  const { s, set, say } = useApp()
  const [stars, setStars] = useState(initial), [text, setText] = useState(''), [photo, setPhoto] = useState(null)
  const ok = stars > 0 && text.trim().length >= 10
  const pick = async e => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; try { setPhoto(await shrink(f)) } catch { say('That photo could not be read') } }
  const post = () => {
    if (!ok) return
    const rv = { id: 'u' + Date.now(), stars, text: text.trim().slice(0, 500), photo, ts: Date.now(), ordered: !!s.ordered[placeId] }
    set('reviews', o => ({ ...o, [placeId]: [rv, ...(o[placeId] || [])] })); buzz(10); say('Review posted'); onDone()
  }
  return (<>
    <div role="radiogroup" aria-label="Your rating" className="flex items-center gap-1">
      {[1, 2, 3, 4, 5].map(n => <button key={n} role="radio" aria-checked={stars === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} onClick={() => { setStars(n); buzz(4) }} className="w-11 h-11 grid place-items-center"><Star size={30} strokeWidth={1.8} fill={n <= stars ? 'var(--color-gold)' : 'none'} color={n <= stars ? 'var(--color-gold)' : 'rgba(255,255,255,.45)'} className={n === stars ? 'pop' : ''} /></button>)}
      <span className="ml-2 text-ui font-semibold text-ink/90">{STAR_WORDS[stars] || 'Tap to rate'}</span>
    </div>
    <textarea value={text} onChange={e => setText(e.target.value)} maxLength={500} rows={4} aria-label="your review" placeholder="What did you get, and how was it?" className="mt-3 w-full rounded-md bg-raised px-4 py-3 text-[15px] outline-none resize-none placeholder:text-ink/40" />
    <div className="flex justify-between text-cap text-muted mt-1"><span>{text.trim().length < 10 ? `${10 - text.trim().length} more characters` : 'Looks good'}</span><span>{text.length}/500</span></div>
    {photo
      ? <div className="mt-3 relative w-28 h-28 rounded-md overflow-hidden"><img src={photo} alt="Your photo" className="w-full h-full object-cover" /><button onClick={() => setPhoto(null)} aria-label="remove photo" className="absolute top-1 right-1 w-10 h-10 rounded-full bg-black/60 grid place-items-center"><X size={16} /></button></div>
      : <label className="mt-3 inline-flex items-center gap-2 rounded-full bg-raised px-4 min-h-10 text-ui font-semibold cursor-pointer"><Camera size={17} /> Add a photo <span className="text-muted font-normal">(optional)</span><input type="file" accept="image/*" aria-label="add a photo" className="sr-only" onChange={pick} /></label>}
    <p className="text-cap text-muted mt-3">{s.ordered[placeId] ? 'You ordered here, so your review shows an Ordered tag.' : 'Order through ScrollBite first and your reviews get an Ordered tag.'} Saved on this device only.</p>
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
  const L = 'text-cap font-bold uppercase tracking-wide text-muted mt-5 mb-2'
  return (<>
    <div className={L + ' !mt-1'}>Display name</div>
    <input value={s.name} onChange={e => set('name', e.target.value.slice(0, 30))} maxLength={30} aria-label="display name" placeholder="Your name" className="w-full rounded-md bg-raised px-4 h-12 font-semibold outline-none placeholder:text-ink/40" />
    <div className={L}>Area</div>
    <div className="flex flex-wrap gap-2">{HOODS.map(h => <button key={h} aria-pressed={s.hood === h} onClick={() => set('hood', h)} className={`rounded-full px-4 min-h-10 text-ui font-semibold ${s.hood === h ? 'bg-accent text-white' : 'bg-raised'}`}>{h === 'All' ? 'All Philly' : h}</button>)}</div>
    <div className={L}>Diet</div>
    <div className="flex flex-wrap gap-2">{DIETS.map(d => { const on = s.diet.includes(d.id); return <button key={d.id} aria-pressed={on} onClick={() => set('diet', a => on ? a.filter(x => x !== d.id) : [...a, d.id])} className={`rounded-full px-4 min-h-10 text-ui font-semibold ${on ? 'bg-accent text-bg' : 'bg-raised'}`}>{d.label}</button> })}</div>
    <div className={L}>Notifications</div>
    <button role="switch" aria-checked={s.notif} aria-label="notifications" onClick={() => set('notif', v => !v)} className="w-full flex items-center gap-3 rounded-md bg-raised px-4 py-3 text-left">
      <Bell size={20} /><span className="flex-1"><span className="block font-semibold">Order updates and deals</span><span className="block text-cap text-muted">Nothing is sent yet</span></span>
      <span className={`relative w-12 h-7 rounded-full transition-colors ${s.notif ? 'bg-accent' : 'bg-ink/20'}`}><span className="knob absolute top-0.5 left-0.5 w-6 h-6 rounded-full bg-white shadow" style={{ translate: s.notif ? '20px 0' : '0 0' }} /></span>
    </button>
    <div className={L}>Your data</div>
    <button onClick={clear} className={`w-full rounded-md py-3.5 font-bold ${sure ? 'bg-accent text-bg' : 'bg-raised'}`}>{sure ? 'Tap again to clear saved items' : 'Clear saved data'}</button>
    <p className="text-cap text-muted mt-2">Clears saved videos, dishes, places and recent searches. Orders and reviews stay. Everything lives on this device only.</p>
  </>)
}
