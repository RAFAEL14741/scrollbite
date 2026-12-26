// StandinPay.jsx — /order/demo/pay/:id. Stands where Stripe's own payment page will be. It says so, and it never has a field for a card.
import { useCallback, useEffect, useState } from 'react'
import { Page, Bite, Button, Bone, Failed, DemoTag, Icon } from '../ui'
import { useApp } from '../store'
import { success } from '../fx'
import { order as ask, watch } from './api'
import { pay } from './standin'
import { money } from './rules'
import { at } from './when'

const Line = ({ children, cents, strong }) => <div className={`flex items-baseline justify-between gap-4 py-1.5 ${strong ? 'text-t4 font-bold' : 'text-ui font-semibold text-soft'}`}><span className="min-w-0 [overflow-wrap:anywhere]">{children}</span><span className="tabular shrink-0">{money(cents)}</span></div>

export default function StandinPay({ k = 'demo', id }) {
  const { nav, back } = useApp()
  const [o, setO] = useState(null), [bad, setBad] = useState(''), [says, setSays] = useState(''), [busy, setBusy] = useState('')
  const load = useCallback(async () => { const r = await ask(id); if (r.ok) { setO(r.order); setBad('') } else setBad(r.say) }, [id])
  useEffect(() => { load(); return watch(id, load) }, [id, load])

  const see = () => nav(`/order/${k}/${id}`, { replace: true }), menu = () => nav(`/order/${k}`, { replace: true })
  const tap = async works => {
    if (busy) return
    setBusy(works ? 'yes' : 'no'); setSays('')
    const r = await pay(id, works).catch(() => ({ ok: false, say: 'That did not work. Try again.' }))
    setBusy('')
    if (r.ok) { success(); see(); return }
    setSays(r.say); load()
  }
  const open = o?.state === 'unpaid', closed = o && ['canceled', 'declined', 'expired', 'refunded'].includes(o.state)
  const main = !o ? null
    : open ? <><Bite icon={<Icon.Check />} busy={busy === 'yes'} sub={`${money(o.total)} in all`} onClick={() => tap(true)}>Card works</Bite>
      <Button full variant="outline" className="mt-3" busy={busy === 'no'} onClick={() => tap(false)}>Card declined</Button>
      <div className="mt-1 flex justify-center"><Button variant="text" onClick={() => back()}>Go back</Button></div></>
    : closed ? <Bite onClick={menu}>Back to the menu</Bite> : <Bite onClick={see}>See your order</Bite>
  const foot = <div className="wide:mx-auto wide:max-w-[560px]">{main}<p className={`text-cap font-semibold text-soft text-center ${main && !open ? 'mt-2' : ''}`} data-testid="test-tag">Test payment. No money moves.</p></div>
  return (
    <Page title="Test payment" onBack={() => back()} right={<DemoTag />} tone="burger_2" food={{ id: 'burger_2', px: 150 }} foot={foot} testid="standin-pay">
      <div className="px-5 pt-5">
        {bad ? <Failed text={bad} onRetry={load} /> : !o ? <div role="status" aria-label="Loading your order"><Bone className="h-20 w-full" /><Bone className="h-32 w-full mt-4" /></div> : <>
          <p className="text-body font-semibold">{open ? 'Pick what the card does.' : closed ? 'This order is closed. No money moved.' : 'This order is already paid. It was a test, no money moved.'}</p>
          <div role="alert">{says && <p className="mt-3 text-body font-bold text-danger" data-testid="pay-says">{says}</p>}</div>
          <section className="mt-5 border-t border-hair pt-3" aria-label="Your order">
            {o.lines.map((l, i) => <Line key={i} cents={l.cents * l.n}>{l.n} x {l.name}</Line>)}
            <Line cents={o.tax}>Tax</Line>
            <div className="mt-1 border-t border-hair pt-1"><Line strong cents={o.total}>Total</Line></div>
          </section>
          <p className="mt-3 text-cap font-medium text-soft">{o.shopName}, pickup {at(o.pickup)}{open && '. A real card would only be charged when the shop accepts.'}</p>
        </>}
      </div>
    </Page>)
}
