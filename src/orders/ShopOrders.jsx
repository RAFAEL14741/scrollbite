// ShopOrders.jsx — the shop's side of an order (/orders/demo): answer new ones, cook, hand over, give money back, and what today brought in.
// It only asks: every change goes through act() in api.js, which decides. The list is read again after each one, so the screen never guesses.
import { useCallback, useEffect, useRef, useState } from 'react'
import { useApp } from '../store'
import { Page, Bite, Button, Chip, Field, Sheet, Icon, DemoTag, Bone, Empty, Failed } from '../ui'
import Pop from '../shop/Pop'
import { clockAt } from '../hours'
import { success } from '../fx'
import { FEE_BPS, ANSWER_MIN } from './config'
import { feeOf, money } from './rules'
import { shopInfo, shopOrders, act, watch } from './api'
import './shop-orders.css'

const MIN = 6e4, REASONS = ['Sold out', 'Too busy', 'Closing soon', 'Not enough time']
const DATE = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: 'short', day: 'numeric' })
const dayOf = ms => DATE.format(ms), shortDay = ms => dayOf(ms).split(',')[0]
const PAID = ['accepted', 'ready', 'done'], pct = `${FEE_BPS / 100}%`
const ENDED = { done: 'Picked up', declined: 'You declined it', expired: 'Nobody answered in time', canceled: 'They canceled', refunded: 'Refunded' }

/** What one Philadelphia day brought in, by the moment the shop said yes: that is when the card is charged. Only orders the shop accepted count: before that the money is held, and a refund gives it all back. */
export function takings(orders, now) {
  const today = orders.filter(o => dayOf(o.acceptedAt ?? o.madeAt) === dayOf(now)), paid = today.filter(o => PAID.includes(o.state)), sum = (list, k) => list.reduce((n, o) => n + o[k], 0)
  const total = sum(paid, 'total'), fee = sum(paid, 'fee')
  return { count: paid.length, food: sum(paid, 'food'), tax: sum(paid, 'tax'), fee, news: paid.filter(o => o.first).length, keep: total - fee, back: sum(today.filter(o => o.state === 'refunded'), 'total') }
}
/** "12 min left", and by the second in the last two minutes. */
export const leftText = ms => (ms <= 0 ? 'Time is up' : ms < 2 * MIN ? `${Math.floor(Math.ceil(ms / 1000) / 60)}:${String(Math.ceil(ms / 1000) % 60).padStart(2, '0')} left` : `${Math.ceil(ms / MIN)} min left`)
const keepText = o => (o.fee ? `You keep ${money(o.total - o.fee)}. ScrollBite's fee is ${money(o.fee)}: a new customer${o.fee === feeOf(o.food, true) ? `, ${pct} of the food` : ''}.` : `You keep ${money(o.total)}. No ScrollBite fee${o.first ? '' : ': they ordered here before'}.`)

const Lines = ({ o, off }) => (
  <ul className="so-lines">{o.lines.map((l, i) => (
    <li key={i}><span className="so-n tabular">{l.n}×</span><span className="min-w-0 flex-1"><span className="block text-t4 font-bold [overflow-wrap:anywhere]">{l.name}</span>{l.note && <span className="so-note text-ui">{l.note}</span>}{off?.has(l.dish) && <span className="block mt-1 text-cap font-bold text-danger">Marked sold out</span>}</span></li>))}</ul>)

function Order({ o, now, prep, off, lead, busy, on }) {
  const left = o.answerBy - now, isNew = o.state === 'waiting', late = isNew && prep != null && now + prep * MIN > o.pickup
  return (
    <li className="so-card" tabIndex={-1} data-order={o.id} data-state={o.state} data-testid="shop-order">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0"><h3 className="display name text-t3">{o.name}</h3><p className="mt-1 text-ui font-semibold text-soft">Pickup {clockAt(o.pickup)}{dayOf(o.pickup) !== dayOf(now) && `, ${shortDay(o.pickup)}`}</p></div>
        {isNew ? <span className="so-left tabular" data-soon={left < 3 * MIN || undefined}>{leftText(left)}</span> : <span className="text-t4 font-bold tabular">{money(o.total)}</span>}
      </div>
      <Lines o={o} off={isNew ? off : null} />
      {isNew && <p className="text-ui"><b className="tabular">{money(o.total)}</b> with tax. {keepText(o)}</p>}
      {late && <p className="mt-2 text-ui font-bold text-danger">This will be late. You need {prep} min.</p>}
      {isNew && left > 0 && <div className="so-acts">
        <Button variant="outline" disabled={busy} onClick={() => on.sheet('decline', o)} aria-label={`Decline ${o.name}`}>Decline</Button>
        {lead ? <Bite full={false} icon={<Icon.Check />} busy={busy} onClick={() => on.run(o, 'accept')} aria-label={`Accept ${o.name}`}>Accept</Bite> : <Button variant="ink" busy={busy} onClick={() => on.run(o, 'accept')} aria-label={`Accept ${o.name}`}>Accept</Button>}
      </div>}
      {isNew && left <= 0 && <p className="mt-3 text-ui font-semibold">Letting go of the hold on their card.</p>}
      {!isNew && <div className="so-acts">
        <Button variant="danger" disabled={busy} onClick={() => on.sheet('refund', o)} aria-label={`Refund ${o.name}`}>Refund</Button>
        {o.state === 'accepted' ? <Button variant="ink" busy={busy} onClick={() => on.run(o, 'ready')} aria-label={`Food is ready, ${o.name}`}>Food is ready</Button> : <Button variant="ink" disabled={busy} onClick={() => on.sheet('pickup', o)} aria-label={`Type their code, ${o.name}`}>Type their code</Button>}
      </div>}
    </li>)
}

const Group = ({ title, list, ...p }) => !!list.length && <section className="so-group"><h2 className="display text-t2" tabIndex={-1}>{title} <span className="tabular">{list.length}</span></h2><ul className="so-list">{list.map((o, i) => <Order key={o.id} o={o} {...p} lead={p.lead && i === 0} busy={p.busy === o.id} />)}</ul></section>

function Money({ t }) {
  return (
    <section className="so-money" data-testid="shop-money">
      <h2 className="display text-t2">Today</h2>
      <p className="mt-1 text-cap font-medium text-soft">{t.count ? `${t.count} ${t.count === 1 ? 'order' : 'orders'} you accepted` : 'No accepted orders yet'}</p>
      <dl className="mt-3 text-t4">
        <div><dt>Food</dt><dd>{money(t.food)}</dd></div>
        <div><dt>Tax</dt><dd>{money(t.tax)}</dd></div>
        <div><dt>ScrollBite fee<span className="block text-cap font-medium text-soft">{t.news ? `${pct} of the food, only on the first order of ${t.news} new ${t.news === 1 ? 'customer' : 'customers'}` : t.count ? 'No new customers, so no fee' : 'Only on a new customer\'s first order'}</span></dt><dd>{t.fee ? money(-t.fee) : money(0)}</dd></div>
        <div className="so-keep"><dt>You keep<span className="block text-cap font-medium text-soft">Before Stripe's own card fee</span></dt><dd>{money(t.keep)}</dd></div>
        {t.back > 0 && <div><dt>Refunded<span className="block text-cap font-medium text-soft">Not counted above</span></dt><dd>{money(t.back)}</dd></div>}
      </dl>
    </section>)
}

function Ended({ list, now, on, busy }) {
  const [all, setAll] = useState(false)
  if (!list.length) return null
  return (
    <section className="so-group"><h2 className="display text-t2" tabIndex={-1}>Finished</h2>
      <ul className="so-ended">{(all ? list : list.slice(0, 6)).map(o => (
        <li key={o.id} tabIndex={-1} data-order={o.id} data-testid="shop-ended"><div className="min-w-0 flex-1"><h3 className="text-t4 font-bold [overflow-wrap:anywhere]">{o.name}</h3><p className="text-cap font-medium text-soft">{ENDED[o.state]}{o.state === 'declined' && o.why ? `: ${o.why}` : ''}{dayOf(o.madeAt) !== dayOf(now) && `, ${shortDay(o.madeAt)}`}</p>
          {o.state === 'done' && <Button variant="danger" className="!text-ui" disabled={busy === o.id} onClick={() => on.sheet('refund', o)} aria-label={`Refund ${o.name}`}>Refund</Button>}</div>
          <span className="shrink-0 text-ui font-bold tabular text-right">{o.state === 'done' ? money(o.total) : o.state === 'refunded' ? `${money(o.total)} back` : 'Not charged'}</span></li>))}</ul>
      {!all && list.length > 6 && <Button variant="text" className="mt-2" onClick={() => setAll(true)}>Show all {list.length}</Button>}
    </section>)
}

/** The three questions. go(what, extra) -> a sentence when it did not work. */
function Ask({ what, o, close, go }) {
  const [why, setWhy] = useState(''), [code, setCode] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false), at = useRef(false), form = useRef(null)
  const run = async extra => { if (at.current) return; at.current = true; setBusy(true); setErr(''); const no = await go(o, what, extra); at.current = false; setBusy(false); if (no) { setErr(no); setCode(''); form.current?.querySelector('input')?.focus() } else close() }
  const bad = err && <p role="alert" className="mt-4 text-ui font-semibold text-danger">{err}</p>
  if (what === 'pickup') return (
    <Sheet title="Pickup code" onClose={close}><form ref={form} onSubmit={e => { e.preventDefault(); if (code.length === 4) run({ code }) }}>
      <p className="text-body mb-4">Ask {o.name} for the 4 numbers on their phone.</p>
      <Field label="Code" value={code} onChange={e => { setCode(e.target.value.replace(/\D/g, '').slice(0, 4)); setErr('') }} error={err} inputMode="numeric" autoComplete="off" enterKeyHint="done" className="so-code" />
      <Bite type="submit" className="mt-5" icon={<Icon.Check />} disabled={code.length !== 4} busy={busy}>Picked up</Bite></form></Sheet>)
  if (what === 'decline') return (
    <Sheet title="Decline order" onClose={close}>
      <p className="text-body">{o.name} is not charged. Pick a reason, they will see it.</p>
      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Reason">{REASONS.map(r => <Chip key={r} on={why === r} disabled={busy} onClick={() => setWhy(r)}>{r}</Chip>)}</div>{bad}
      <Bite className="mt-6" onClick={close}>Keep the order</Bite><Button full variant="delete" className="mt-3" disabled={!why} busy={busy} onClick={() => run({ why })}>Decline it</Button></Sheet>)
  return (
    <Sheet title="Refund order" onClose={close}>
      <p className="text-body"><b className="tabular">{money(o.total)}</b> goes back to {o.name}: all of it, tax too.</p>
      <p className="mt-3 text-ui text-soft">{o.fee > 0 ? `ScrollBite gives you back its ${money(o.fee)} fee. ` : 'ScrollBite took no fee on this one. '}With real payments, Stripe can keep its own card fee.</p>{bad}
      <Bite className="mt-6" onClick={close}>No refund</Bite><Button full variant="delete" className="mt-3" busy={busy} onClick={() => run({})}>Give back {money(o.total)}</Button></Sheet>)
}

const OK = { accept: 'Accepted', decline: 'Declined. Nobody was charged.', ready: 'They can see it is ready', pickup: 'Picked up' }
const LOST = 'That did not go through. Try again.'

export default function ShopOrders({ k }) {
  const { back, say, setToast } = useApp(), [shop, setShop] = useState(), [list, setList] = useState(null), [err, setErr] = useState(''), [now, setNow] = useState(Date.now), [busy, setBusy] = useState(''), [ask, setAsk] = useState(null)
  const turn = useRef(0), last = useRef(0), seen = useRef(null), at = useRef(false), calm = useRef({ id: '', t: -1e4 }), moved = useRef(''), box = useRef(null), sayRef = useRef(say); sayRef.current = ask ? () => {} : say // a message would lie on the buttons of an open question

  const load = useCallback(async () => {
    const mine = ++turn.current; last.current = Date.now()
    const r = await shopOrders(k).catch(() => null)
    if (mine !== turn.current) return // a newer answer is on its way
    if (!r?.ok) { setErr(r?.say || 'We could not get your orders.'); return }
    const fresh = r.orders.filter(o => o.state === 'waiting' && seen.current && !seen.current.has(o.id))
    seen.current = new Set(r.orders.map(o => (o.state === 'unpaid' ? '' : o.id)))
    setErr(''); setList(r.orders); setNow(Date.now())
    if (fresh.length) sayRef.current(fresh.length === 1 ? `New order from ${fresh[0].name}` : `${fresh.length} new orders`)
  }, [k])
  const start = useCallback(async () => {
    setErr(''); const r = await shopInfo(k).catch(() => null)
    if (!r?.ok) { setErr(r?.say || 'We could not open this screen.'); return }
    setShop(r.shop?.demo ? r.shop : null); if (r.shop?.demo) load()
  }, [k, load])
  useEffect(() => { start(); return () => { turn.current++ } }, [start])
  useEffect(() => {
    if (!shop) return undefined
    const stop = watch(k, load), wake = () => { if (!document.hidden) load() }
    document.addEventListener('visibilitychange', wake)
    return () => { stop?.(); document.removeEventListener('visibilitychange', wake) }
  }, [shop, k, load])
  // The clock on the new orders. Once one runs out we ask again, and the answer says it is over: this screen never decides that.
  const waits = !!list?.some(o => o.state === 'waiting')
  useEffect(() => {
    const t = setInterval(() => { const n = Date.now(); setNow(n); if (waits && n - last.current > 5000 && list.some(o => o.state === 'waiting' && o.answerBy <= n)) load() }, waits ? 1000 : 30000)
    return () => clearInterval(t)
  }, [waits, list, load])

  const go = async (o, what, extra = {}) => {
    const r = await act(o.id, what, extra).catch(() => null)
    if (r?.ok) moved.current = o.id
    await Promise.race([load(), new Promise(done => setTimeout(done, 3000))]) // the buttons stay locked until the list has moved
    if (!r?.ok) return r?.say || LOST
    success(); say(what === 'refund' ? `${money(o.total)} goes back to ${o.name}` : OK[what]); return ''
  }
  // The list moves up after a yes, and the next order's button lands under the same finger: the second half of a double tap is not a yes to that one.
  const run = async (o, what) => { if (at.current || (o.id !== calm.current.id && performance.now() - calm.current.t < 600)) return; at.current = true; setBusy(o.id); const no = await go(o, what); at.current = false; if (!no) calm.current = { id: o.id, t: performance.now() }; setBusy(''); if (no) say(no) }
  // The button that was pressed is gone with its card: the keyboard goes on from the same order, or from the top of the list. By touch nothing scrolls.
  useEffect(() => {
    const id = moved.current; if (!id || ask) return
    moved.current = ''
    if (document.activeElement && document.activeElement !== document.body) return
    const all = [...(box.current?.querySelectorAll('[data-order], h2[tabindex]') || [])].filter(e => e.getClientRects().length), to = all.find(e => e.dataset.order === id) || all.find(e => e.tagName === 'H2')
    to?.focus({ preventScroll: true }); if (to?.matches(':focus-visible')) to.scrollIntoView({ block: 'nearest' })
  }, [list, ask])
  const on = { run, sheet: (what, o) => { setToast(null); setAsk({ what, o }) } }

  const of = (s, by) => (list || []).filter(o => o.state === s).sort((a, b) => a[by] - b[by])
  const fresh = of('waiting', 'answerBy'), cook = of('accepted', 'pickup'), ready = of('ready', 'pickup'), ended = (list || []).filter(o => ENDED[o.state]).sort((a, b) => b.madeAt - a.madeAt)
  const p = { now, prep: shop?.prepMin, off: new Set(shop?.dishes?.filter(d => d.off).map(d => d.id)), busy, on }
  return (
    <Page className="so-page" title="Orders" human={shop?.name} foot={shop ? <p className="text-cap font-semibold text-soft text-center" data-testid="test-tag">Demo shop. No money moves.</p> : undefined} onBack={back} right={shop ? <DemoTag /> : undefined} tone="burger_2" food={{ id: 'burger_2', px: 130 }} testid="shop-orders">
      {shop === null ? <Empty title="No orders here" text="This place does not take orders on ScrollBite." action={<Bite full={false} onClick={back}>Go back</Bite>} />
        : !list ? err ? <Failed text={err} onRetry={shop ? load : start} /> : <div className="so-wrap" role="status" aria-label="Loading the orders"><Bone className="h-52 w-full" /><Bone className="h-52 w-full" /></div>
          : <div className="so-wrap" ref={box}>
            <div className="min-w-0">
              {err && <div role="alert" className="so-off"><p className="flex-1 text-ui font-semibold">{err} This list may be old.</p><Button variant="outline" size="md" onClick={load}>Try again</Button></div>}
              <Group title="New" list={fresh} {...p} lead />
              <Group title="Making" list={cook} {...p} />
              <Group title="Ready" list={ready} {...p} />
              {!fresh.length && !cook.length && !ready.length && <Empty className="so-empty" title="No orders now" text={`New ones show up here. You have ${ANSWER_MIN} min to answer.`} />}
              <div className="so-only-wide"><Ended list={ended} now={now} on={on} busy={busy} /></div>
            </div>
            <div className="min-w-0"><Money t={takings(list, now)} /><div className="so-only-phone"><Ended list={ended} now={now} on={on} busy={busy} /></div></div>
          </div>}
      {ask && <Pop onClose={() => setAsk(null)}>{close => <Ask what={ask.what} o={ask.o} close={close} go={go} />}</Pop>}
    </Page>)
}
