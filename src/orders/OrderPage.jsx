// OrderPage.jsx — /order/:key. The menu of a shop that takes orders, the dish tray, and the order itself: pickup time, name, food, tax, total, pay.
// Prices on screen come from the shop and are only shown here: place() works out the real ones. The payment itself is another page.
import { useCallback, useEffect, useRef, useState } from 'react'
import { useApp } from '../store'
import { Bite, Bone, Button, Chip, DemoTag, Empty, Failed, Field, H2, Icon, IconButton, Page, Sheet } from '../ui'
import { DishArt, DishDot } from '../shop/Dish'
import Pop from '../shop/Pop'
import { reduced, tick } from '../fx'
import { cancel, myOrders, order as readOrder, place, shopInfo, watch } from './api'
import { MAX_N, MAX_NOTE, money, slots, totals } from './rules'
import { takeDish } from './where'
import { at } from './when'
import Delivery from './Delivery'
import './orders.css'

// What you picked stays while this tab lives, also when the payment page takes you out of the app and back.
const box = k => 'sb-order-' + k
const recall = k => { try { const o = JSON.parse(sessionStorage.getItem(box(k))); return Array.isArray(o?.lines) ? o : null } catch { return null } }
const keep = (k, o) => { try { sessionStorage.setItem(box(k), JSON.stringify(o)) } catch { /* it lives on this screen only */ } }
const newId = () => crypto.randomUUID?.() || [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, '0')).join('')
const down = { ok: false, say: 'No answer. Check your signal and try again.' }, ask = p => p.catch(() => down)
const OPEN = { waiting: 'Your order: waiting for the shop', accepted: 'Your order: they said yes', ready: 'Your food is ready' }
const count = n => (n === 1 ? '1 item' : `${n} items`)

/** One dish: how many, a note. line = the one you are changing, without it a new one. rest = the other lines: the same dish with the same note becomes one line, and one line holds 20. */
function Tray({ d, line, rest, onSave, onDrop, onClose }) {
  const [many, setN] = useState(line?.n || 1), [note, setNote] = useState(line?.note || '')
  const have = rest.find(x => x.dish === d.id && x.note === note.trim())?.n || 0, room = MAX_N - have, n = Math.max(1, Math.min(many, room)), step = by => { tick(); setN(Math.min(room, Math.max(1, n + by))) }
  return (
    <Sheet title={d.name} onClose={onClose}>
      <div className="ord-shot"><DishArt d={d} px={170} eager /></div>
      {d.words && <p className="human text-say2 mt-4">{d.words}</p>}
      <div className="mt-5 flex items-center justify-between gap-4">
        <span className="text-t4 font-bold tabular">{money(d.cents)}</span>
        <div className="flex items-center gap-3" role="group" aria-label="How many">
          <IconButton square label="One less" disabled={n <= 1} onClick={() => step(-1)}><span aria-hidden className="text-[26px] leading-none font-bold">−</span></IconButton>
          <span className="display text-t3 min-w-[36px] text-center tabular" aria-live="polite">{n}</span>
          <IconButton square label="One more" disabled={n >= room} onClick={() => step(1)}><Icon.Plus /></IconButton>
        </div>
      </div>
      <p role="status" className={n >= room ? 'mt-4 text-ui font-semibold' : 'sr-only'}>{n >= room ? `You can order up to ${MAX_N} of ${d.name}.${have ? ` You have ${have} already.` : ''}` : ''}</p>
      <label className="block mt-5"><span className="eyebrow block">Note for the kitchen</span>
        <textarea className="field w-full px-4 py-3 mt-1.5 outline-none resize-none text-body" rows={2} maxLength={MAX_NOTE} value={note} onChange={e => setNote(e.target.value)} placeholder="No onions" /></label>
      <p className="mt-1 text-cap text-muted">{note.length > MAX_NOTE - 30 ? `${MAX_NOTE - note.length} letters left` : 'You can leave this empty.'}</p>
      <Bite className="mt-5" icon={line ? <Icon.Check /> : <Icon.Plus />} sub={room > 0 ? money(d.cents * n) : undefined} disabled={room < 1} onClick={() => onSave({ dish: d.id, n, note: note.trim() })}>{line ? 'Save' : 'Add to order'}</Bite>
      {line && <Button variant="text" className="mt-2" onClick={onDrop}>Take it off</Button>}
    </Sheet>)
}

/** k = the shop's key. dish = the id of the dish you tapped somewhere else: its tray opens by itself, once. */
export default function OrderPage({ k, dish }) {
  const { nav, back, me } = useApp(), [was] = useState(() => recall(k))
  const [shop, setShop] = useState(undefined), [fail, setFail] = useState(''), [now, setNow] = useState(Date.now)
  const [lines, setLines] = useState(was?.lines || []), [name, setName] = useState(was?.name || me?.name || ''), [chosen, setChosen] = useState(was?.chosen || null)
  const [sent, setSent] = useState(was?.sent || null) // { sig, token, id }: the order these lines became. The same lines again = the same token = the same order.
  const [open, setOpen] = useState([]) // orders under way: the way back to them, and to the code
  const [tray, setTray] = useState(null), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [noName, setNoName] = useState(false), [seen, setSeen] = useState(false)
  const mine = useRef(null), end = useRef(null), head = useRef(null), who = useRef(null), lock = useRef(false), calm = useRef(0)

  const load = useCallback(async () => { const r = await ask(shopInfo(k)); if (r.ok) { setShop(r.shop); setFail('') } else setFail(r.say); return r }, [k])
  useEffect(() => { load() }, [load])
  useEffect(() => { keep(k, { lines, name, chosen, sent }) }, [k, lines, name, chosen, sent])
  const under = open.map(o => o.id).join()
  useEffect(() => {
    let on = true; const look = async () => { const r = await ask(myOrders(k)); if (on && r.ok) setOpen(r.orders) }, seen = () => { if (!document.hidden) look() }
    look(); const stops = under.split(',').filter(Boolean).map(x => watch(x, look)); document.addEventListener('visibilitychange', seen)
    return () => { on = false; stops.forEach(f => f()); document.removeEventListener('visibilitychange', seen) }
  }, [k, under])
  // Pickup times go by while you read.
  useEffect(() => { const go = () => { if (!document.hidden) setNow(Date.now()) }, t = setInterval(go, 15000); document.addEventListener('visibilitychange', go); return () => { clearInterval(t); document.removeEventListener('visibilitychange', go) } }, [])

  // Paid: the order is on its way, so this page starts empty again. Canceled before paying: your food stays, the next try is a new order.
  const settle = useCallback(o => { if (!o || o.state === 'unpaid') return; setSent(null); if (!['canceled', 'expired', 'declined'].includes(o.state)) { setLines([]); setChosen(null) } }, [])
  const id = sent?.id
  useEffect(() => {
    if (!id) return undefined
    let on = true; const look = async () => { const r = await ask(readOrder(id)); if (on && r.ok) settle(r.order) }
    look(); const stop = watch(id, look); return () => { on = false; stop?.() }
  }, [id, settle])

  const dishes = shop?.dishes || [], dishOf = x => dishes.find(d => d.id === x), full = lines.map(l => ({ ...l, d: dishOf(l.dish) })), good = full.filter(l => l.d && !l.d.off), stuck = full.length - good.length
  const sum = shop && good.length ? totals(good.map(l => ({ cents: l.d.cents, n: l.n })), shop.taxBps) : null, many = good.reduce((a, l) => a + l.n, 0)
  const times = shop?.open ? slots(now, shop) : [], passed = !!chosen && !!shop && !times.includes(chosen), pickup = passed ? null : chosen || times[0] || null, first = times.slice(0, 4), later = times.slice(4)
  const has = lines.length > 0 && !!shop

  // The foot button brings you to the order first. It says "Pay" once the order is in view.
  useEffect(() => {
    if (!has) { setSeen(false); return undefined }
    const on = {}, o = new IntersectionObserver(l => { l.forEach(e => { on[e.target === mine.current ? 'a' : 'b'] = e.isIntersecting }); setSeen(!!on.a) }, { rootMargin: '0px 0px -38% 0px' }), p = new IntersectionObserver(l => { on.end = l[0].isIntersecting; if (on.end) setSeen(true) })
    o.observe(mine.current); p.observe(end.current); return () => { o.disconnect(); p.disconnect() }
  }, [has])
  const show = () => { calm.current = performance.now(); head.current?.focus({ preventScroll: true }); mine.current?.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' }) }

  const save = (i, l) => setLines(old => {
    const rest = old.filter((_, j) => j !== i), twin = rest.findIndex(x => x.dish === l.dish && x.note === l.note)
    if (twin >= 0) return rest.map((x, j) => (j === twin ? { ...x, n: Math.min(MAX_N, x.n + l.n) } : x)) // the same dish with the same note is one line
    return i == null ? [...old, l] : old.map((x, j) => (j === i ? l : x))
  })
  // You came from a dish: open that one.
  const [from] = useState(() => dish || takeDish()), asked = useRef(from)
  useEffect(() => { const d = shop?.open && asked.current && shop.dishes.find(x => x.id === asked.current); if (shop) asked.current = null; if (d && !d.off) setTray({ d }) }, [shop])
  const drop = i => setLines(old => old.filter((_, j) => j !== i))

  const start = async () => {
    const list = lines.map(({ dish, n, note }) => ({ dish, n, note })), person = name.trim(), sig = JSON.stringify([list, pickup, person])
    let s = sent
    if (s?.sig !== sig) {
      if (s?.id) { const o = await ask(readOrder(s.id)); if (o.ok && o.order?.state === 'unpaid') await ask(cancel(s.id)) } // you changed it: the older one can not be paid any more
      s = { sig, token: newId(), id: null }; setSent(s)
    }
    const r = await ask(place({ key: k, lines: list, pickup, name: person, token: s.token }))
    if (!r.ok) { setErr(r.say); if (r !== down) load(); return }
    const o = await ask(readOrder(r.id))
    if (!o.ok || !o.order) { setSent({ ...s, id: r.id }); setErr(o.say || down.say); return }
    if (o.order.state !== 'unpaid') { settle(o.order); nav(`/order/${k}/${r.id}`); return }
    if (o.order.total !== sum.total) { await ask(cancel(r.id)); setSent(null); await load(); setErr('The price changed. Check the new total.'); return }
    setSent({ ...s, id: r.id })
    if (/^https:\/\//.test(r.pay)) location.assign(r.pay); else nav(r.pay)
  }
  const pay = async () => {
    if (lock.current || performance.now() - calm.current < 500) return // the second half of a double tap on "See your order" does not pay
    setErr('')
    if (stuck) { setErr('Something you picked is sold out. Take it off to go on.'); return }
    if (!pickup) { setErr(passed ? 'That time has passed. Pick a new one.' : 'No pickup times left today.'); return }
    if (!name.trim()) { setNoName(true); who.current?.querySelector('input')?.focus(); return }
    lock.current = true; setBusy(true)
    try { await start() } catch { setErr(down.say) } finally { lock.current = false; setBusy(false) }
  }

  const test = <p className="text-cap font-semibold text-soft text-center" data-testid="test-tag">Test order. No money moves.</p>
  if (shop === undefined) return <Page title="Order" onBack={back} right={<DemoTag />} testid="order">{fail ? <Failed text={fail} onRetry={load} className="mt-4" /> : <div className="px-5 pt-6 grid gap-4" role="status" aria-label="Loading the menu">{[0, 1, 2, 3].map(i => <Bone key={i} className="h-[72px] w-full" />)}</div>}</Page>
  if (!shop) return <Page title="Order" onBack={back} testid="order"><Empty title="No orders here" text="This place does not take orders in ScrollBite." action={<Bite full={false} onClick={() => nav('/discover')}>See places</Bite>} /></Page>

  const shut = !shop.open || !times.length, canPay = !shut && has, parts = [...new Set(dishes.map(d => d.section || ''))], inOrder = x => lines.reduce((a, l) => a + (l.dish === x ? l.n : 0), 0)
  return (
    <Page title={shop.name} human="Order here, pick it up" sub="Made up, to try ordering" onBack={back} right={<DemoTag />} food={{ id: 'burger_2', px: 150 }} tone="burger_2" testid="order"
      foot={<div className="wide:mx-auto wide:max-w-[560px]">{err && <p role="alert" className="mb-2 text-ui font-semibold text-danger">{err}</p>}
        {canPay && (seen ? <Bite busy={busy} sub={pickup ? `Pick up at ${at(pickup)}` : 'Pick a time first'} onClick={pay}>{sum ? `Pay ${money(sum.total)}` : 'Pay'}</Bite> : <Bite icon={<Icon.ChevronDown />} sub={sum ? `${count(many)}, ${money(sum.total)} with tax` : undefined} onClick={show}>See your order</Bite>)}
        <div className={canPay ? 'mt-2' : ''}>{test}</div></div>}>
      {open.length > 0 && <ul className="px-5 pt-2" aria-label="Your orders under way" data-testid="my-orders">{open.map(o => <li key={o.id}><button type="button" className="ord-line row-press !items-center" onClick={() => nav(`/order/${k}/${o.id}`)}>
        <span className="flex-1 min-w-0"><span className="block text-t4 font-bold">{OPEN[o.state]}</span><span className="block mt-0.5 text-cap font-medium text-soft [overflow-wrap:anywhere]">{o.state === 'ready' ? 'See your code' : `Pickup ${at(o.pickup)}`}, for {o.name}</span></span><Icon.ChevronRight size={20} className="shrink-0" /></button></li>)}</ul>}
      {shut && <p className="mx-5 mt-5 text-body font-semibold" role="status">{shop.open ? 'No pickup times left today. You can still look at the menu.' : 'Closed right now, so you cannot order. You can still look at the menu.'}</p>}
      <Delivery delivery={shop.delivery} className="px-5 pt-3" />
      <section className="px-5 pt-4" aria-label="Menu">
        {parts.map(s => <div key={s} className="mt-3">{parts.length > 1 && <h2 className="display text-t3">{s || 'More'}</h2>}
          <ul>{dishes.filter(d => (d.section || '') === s).map(d => <li key={d.id}>
            <button type="button" className="ord-dish row-press" disabled={!!d.off || shut} onClick={() => setTray({ d })} data-dish={d.id}>
              <DishDot d={d} px={64} />
              <span className="flex-1 min-w-0"><span className="block text-t4 font-bold [overflow-wrap:anywhere]">{d.name}</span>{d.words && <span className="block mt-0.5 text-cap font-medium text-soft">{d.words}</span>}{inOrder(d.id) > 0 && <span className="block mt-0.5 text-cap font-bold text-accent">{inOrder(d.id)} in your order</span>}</span>
              <span className="shrink-0 text-right tabular text-t4 font-bold">{d.off ? <span className="text-cap text-soft">Sold out today</span> : money(d.cents)}</span>
            </button></li>)}</ul></div>)}
      </section>

      {has && <section ref={mine} className="pt-10 scroll-mt-2" data-testid="your-order">
        <div ref={head} tabIndex={-1} className="outline-none"><H2>Your order</H2></div>
        <ul className="px-5 mt-2">{full.map((l, i) => <li key={i}>
          {l.d && !l.d.off ? <button type="button" className="ord-line row-press" onClick={() => setTray({ d: l.d, i })} aria-label={`Change ${l.n} ${l.d.name}${l.note ? `, ${l.note}` : ''}, ${money(l.d.cents * l.n)}`}>
            <span className="tabular text-t4 font-bold min-w-[24px]">{l.n}</span><span className="flex-1 min-w-0"><span className="block text-t4 font-bold [overflow-wrap:anywhere]">{l.d.name}</span>{l.note && <span className="block mt-0.5 text-cap text-soft [overflow-wrap:anywhere]">{l.note}</span>}<span className="block mt-0.5 text-cap font-semibold underline underline-offset-4">Change</span></span><span className="tabular text-t4 font-bold">{money(l.d.cents * l.n)}</span></button>
            : <div className="ord-line !items-center"><span className="flex-1 min-w-0"><span className="block text-t4 font-bold">{l.d?.name || 'A dish that is gone'}</span><span className="block mt-0.5 text-cap font-semibold text-danger">{l.d ? 'Sold out today' : 'Not on the menu any more'}</span></span><Button variant="text" onClick={() => drop(i)}>Take it off</Button></div>}</li>)}</ul>

        {!shut && <div className="px-5 mt-7" role="group" aria-label="Pickup time"><h3 className="eyebrow">Pickup time</h3>
          <div className="mt-2 flex flex-wrap gap-2">{first.map((t, i) => <Chip key={t} on={t === pickup} onClick={() => { tick(); setErr(''); setChosen(i === 0 ? null : t) }}>{i === 0 ? `Soonest, ${at(t)}` : at(t)}</Chip>)}</div>
          {later.length > 0 && <label className="block mt-3"><span className="text-cap font-semibold text-soft">Or later</span><span className="relative block mt-1"><select className="field w-full pl-4 pr-12 text-body appearance-none" value={later.includes(pickup) ? pickup : ''} onChange={e => { setErr(''); setChosen(Number(e.target.value) || null) }}><option value="">Pick a later time</option>{later.map(t => <option key={t} value={t}>{at(t)}</option>)}</select><Icon.ChevronDown size={20} className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" /></span></label>}
          {passed && <p role="alert" className="mt-2 text-ui font-semibold text-danger">That time has passed. Pick a new one.</p>}</div>}

        <div ref={who} className="px-5 mt-7"><Field label="Name for pickup" value={name} maxLength={40} autoComplete="given-name" enterKeyHint="done" onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()} onChange={e => { setName(e.target.value); setNoName(false) }} error={noName ? 'Write a name, so they know whose food it is.' : ''} /></div>

        {sum && <dl className="ord-sums px-5 mt-7 text-body" data-testid="sums"><dt>Food</dt><dd className="tabular">{money(sum.food)}</dd><dt>Tax</dt><dd className="tabular">{money(sum.tax)}</dd><dt className="text-t4 font-bold">Total</dt><dd className="tabular text-t4 font-bold">{money(sum.total)}</dd></dl>}
        <p className="px-5 mt-4 text-cap text-soft">Card only. Your card is charged when the shop says yes. If they say no or do not answer, it is not charged.</p>
        <span ref={end} className="block h-px" />
      </section>}

      {tray && <Pop onClose={() => setTray(null)}>{close => <Tray d={tray.d} line={tray.i == null ? null : lines[tray.i]} rest={lines.filter((_, j) => j !== tray.i)} onClose={close} onSave={l => { setErr(''); save(tray.i, l); close() }} onDrop={() => { drop(tray.i); close() }} />}</Pop>}
    </Page>)
}
