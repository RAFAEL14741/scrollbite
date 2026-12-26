// OrderStatus.jsx — /order/:key/:id. Where your order stands, the pickup code, what happens next. It changes by itself when the shop answers.
import { useCallback, useEffect, useRef, useState } from 'react'
import { useApp } from '../store'
import { Bite, Bone, Button, DemoTag, Empty, Failed, Icon, Page } from '../ui'
import { clockAt } from '../hours'
import { success } from '../fx'
import { cancel, order as readOrder, watch } from './api'
import { ANSWER_MIN } from './config'
import { money } from './rules'
import { at } from './when'
import './orders.css'

const down = { ok: false, say: 'No answer. Check your signal and try again.' }, ask = p => p.catch(() => down)
const STEPS = [['waiting', 'Order sent'], ['accepted', 'The shop said yes'], ['ready', 'Food is ready'], ['done', 'Picked up']]
const free = 'You were not charged. The hold on your card is let go.'
// [title, spoken line, what happens next]
const words = (o, late) => ({
  unpaid: ['Not paid yet', 'The shop has not seen this order.', 'Pay to send it. If you just paid, wait a moment: this page changes by itself.'],
  waiting: ['Waiting for the shop', late ? 'Their time to answer is up.' : `They answer by ${clockAt(o.answerBy)}.`, late ? 'This order is closing. You are not charged.' : 'Your card is not charged yet. When they say yes, your pickup code shows here.'],
  accepted: ['They said yes', o.readyBy ? `Running late. Ready around ${at(o.readyBy)}.` : `Pick it up at ${at(o.pickup)}.`, 'They are making your food. This page tells you when it is ready.'],
  ready: ['Your food is ready', 'Go get it.', 'Say your code at the counter.'],
  done: ['Picked up', 'Enjoy your food.', 'This order is finished.'],
  declined: ['It did not go through', o.why || 'The shop cannot make this order.', free],
  expired: ['The shop did not answer', `Nobody answered in ${ANSWER_MIN} minutes.`, free],
  canceled: ['Canceled', 'This order will not be made.', 'You were not charged.'],
  refunded: ['Refunded', o.why || 'The shop gave your money back.', `All ${money(o.total)} goes back to your card. A bank can take some days to show it.`],
})[o.state]

export default function OrderStatus({ k, id }) {
  const { nav, back, setSheet, say } = useApp(), [o, setO] = useState(undefined), [fail, setFail] = useState(''), [now, setNow] = useState(Date.now), was = useRef(null), payAt = useRef('')
  const load = useCallback(async () => {
    const r = await ask(readOrder(id)); if (!r.ok) { setFail(r.say); return }
    setFail(''); setNow(Date.now()); setO(r.order || null); payAt.current = /^https:\/\//.test(r.pay) ? r.pay : '' // Stripe's own page, once the shop is on it
    if (r.order && was.current && was.current !== r.order.state && /^(accepted|ready)$/.test(r.order.state)) success()
    was.current = r.order?.state
  }, [id])
  useEffect(() => { load(); const stop = watch(id, load), seen = () => { if (!document.hidden) load() }; document.addEventListener('visibilitychange', seen); return () => { stop?.(); document.removeEventListener('visibilitychange', seen) } }, [id, load])
  useEffect(() => { const t = setInterval(() => { if (!document.hidden) setNow(Date.now()) }, 30000); return () => clearInterval(t) }, []) // "tomorrow" turns into today while the page is open
  // Their time to answer runs out: look again then.
  const until = o?.state === 'waiting' ? o.answerBy : 0
  useEffect(() => { if (!until) return undefined; const t = setTimeout(load, Math.max(0, until - Date.now()) + 400); return () => clearTimeout(t) }, [until, load])

  const stop = () => setSheet({ type: 'sure', title: 'Cancel this order?', text: 'The shop will not make it, and you are not charged.', yes: 'Cancel the order', no: 'Keep it', danger: true, onYes: async () => { const r = await ask(cancel(id)); if (!r.ok) say(r.say); await load() } })
  if (o === undefined) return <Page title="Your order" onBack={back} right={<DemoTag />} testid="order-status">{fail ? <><Failed text={fail} onRetry={load} className="mt-4" /><Button variant="text" className="ml-5" onClick={() => nav(`/order/${k}`)}>See the menu</Button></> : <div className="px-5 pt-6 grid gap-4" role="status" aria-label="Loading your order"><Bone className="h-28 w-full" /><Bone className="h-40 w-full" /></div>}</Page>
  if (!o) return <Page title="Your order" onBack={back} right={<DemoTag />} testid="order-status"><Empty title="Not found" text="We cannot find that order." action={<Bite full={false} onClick={() => nav(`/order/${k}`)}>See the menu</Bite>} /></Page>

  const late = o.state === 'waiting' && now >= o.answerBy, [title, human, next] = words(o, late), step = STEPS.findIndex(s => s[0] === o.state), over = ['done', 'declined', 'expired', 'canceled', 'refunded'].includes(o.state), code = /^(accepted|ready)$/.test(o.state) && o.code
  return (
    <Page title={title} human={human} onBack={back} right={<DemoTag />} tone="burger_2" testid="order-status"
      foot={<div className="wide:mx-auto wide:max-w-[560px]">{o.state === 'unpaid' && <Bite onClick={() => (payAt.current ? location.assign(payAt.current) : nav(`/order/${o.key || k}/pay/${o.id}`))}>Go to payment</Bite>}
        {over && <Bite onClick={() => nav(`/order/${o.key || k}`)}>{o.state === 'done' ? 'Order again' : 'See the menu'}</Bite>}
        <p className={`${o.state === 'unpaid' || over ? 'mt-2 ' : ''}text-cap font-semibold text-soft text-center`} data-testid="test-tag">Test order. No money moves.</p></div>}>
      <div className="px-5 pt-6" data-state={o.state}>
        <p className="sr-only" role="status">{title}. {human}</p>
        {fail && <Failed text={fail} onRetry={load} className="!px-0 !pt-0" />}
        {code && <div className="mb-5" data-testid="code"><p className="eyebrow">Your pickup code</p><strong className="display ord-code" aria-label={[...code].join(' ')}>{code}</strong><p className="text-ui text-soft">For {o.name}</p></div>}
        <p className="text-body font-semibold">{next}</p>
        {step >= 0 && step < 3 && <ol className="ord-steps mt-6" aria-label="Steps">{STEPS.map(([s, t], i) => { const is = i <= step ? (i === step ? 'now' : 'past') : 'next'; return <li key={s} data-is={is} aria-current={is === 'now' ? 'step' : undefined}><span className="ord-dot" aria-hidden>{is !== 'next' && <Icon.Check size={14} />}</span><span className={`text-body ${is === 'next' ? 'text-muted' : 'font-bold'}`}>{t}</span></li> })}</ol>}
        {code && <p className="mt-5 text-ui text-soft">Need to change something? Ask the shop. Only they can cancel it now.</p>}
        {/^(unpaid|waiting)$/.test(o.state) && !late && <Button variant="danger" className="mt-4" onClick={stop}>Cancel order</Button>}

        <section className="mt-8" aria-label="What you ordered"><h2 className="display text-t3">{o.shopName}</h2><p className="mt-1 text-ui text-soft">Pickup {at(o.pickup)}, for {o.name}</p>
          <ul className="mt-2">{o.lines.map((l, i) => <li key={i} className="ord-line"><span className="tabular text-body font-bold min-w-[24px]">{l.n}</span><span className="flex-1 min-w-0"><span className="block text-body font-bold [overflow-wrap:anywhere]">{l.name}</span>{l.note && <span className="block text-cap text-soft [overflow-wrap:anywhere]">{l.note}</span>}</span><span className="tabular text-body">{money(l.cents * l.n)}</span></li>)}</ul>
          <dl className="ord-sums mt-4 text-body"><dt>Food</dt><dd className="tabular">{money(o.food)}</dd><dt>Tax</dt><dd className="tabular">{money(o.tax)}</dd><dt className="text-t4 font-bold">Total</dt><dd className="tabular text-t4 font-bold">{money(o.total)}</dd></dl>
        </section>
        {o.state !== 'unpaid' && <section className="mt-8 pt-3 border-t border-hair"><p className="text-ui text-soft">This is a demo, so you can be the shop too.</p><Button variant="text" onClick={() => nav(`/orders/${o.key || k}`)}>Open the shop&rsquo;s screen</Button></section>}
      </div>
    </Page>)
}
