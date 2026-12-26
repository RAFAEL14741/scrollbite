// Close.jsx — closing at 9, kitchen closed, sold out. One tap each, only for tonight: it ends by itself.
import { useState } from 'react'
import { useApp } from '../store'
import { shopClose } from '../db/month'
import { success } from '../fx'
import { Bite, Button, Dots, Icon, Sheet } from '../ui'
import { at, halfHours, MIN } from './parts'

export default function Close({ t, place, owner, onClose, onDone, go }) {
  const { say } = useApp(), [busy, setBusy] = useState(''), see = t.live ? 'Guests see: ' : '', now = t.live ? '. Guests see it now.' : '', e = t.early, end = t.closes ? Date.parse(t.closes) : Date.now() + 6 * 60 * MIN, times = t.open ? halfHours(end) : []
  const set = async (key, how, when, words) => { if (busy) return; setBusy(key); const r = await shopClose(place, how, when); if (r.ok) { await onDone(); success(); say(words); onClose() } else { say(r.say); setBusy('') } }
  const big = (key, how, words, small) => <button key={key} type="button" className="cl-big" disabled={!!busy} onClick={() => set(key, how, null, `${words}${now}`)}>{busy === key ? <Dots /> : <><span className="display text-t3">{words}</span><small>{small}</small></>}</button>
  return (
    <Sheet title="Only for today" onClose={onClose}>
      {e ? <><p className="text-body font-semibold">{see}{e.why === 'kitchen' ? 'Kitchen closed.' : e.why === 'sold' ? 'Sold out for today.' : `Closing at ${at(e.at)}.`}</p><Bite className="mt-5" busy={busy === 'open'} icon={<Icon.Check />} onClick={() => set('open', null, null, 'Open as usual again')}>Open as usual</Bite></>
        : <>
          {times.length > 0 && <><p className="eyebrow">We close early, at</p><div className="cl-times">{times.map(x => <button key={x} type="button" className="cl-time display" disabled={!!busy} onClick={() => set('t' + x, 'early', x, `Closing at ${at(x)}${now}`)}>{busy === 't' + x ? <Dots /> : at(x)}</button>)}</div></>}
          <div className="cl-two">{big('kitchen', 'kitchen', 'Kitchen closed', 'No more food tonight')}{big('sold', 'sold', 'Sold out', 'Nothing left tonight')}{big('all', 'early', t.open !== false ? 'Closed now' : 'Closed today', 'We are not open')}</div>
          <p className="mt-4 text-ui text-soft">Tomorrow is a normal day by itself.</p>
          <div className="mt-1 flex flex-wrap gap-x-6"><Button variant="text" onClick={() => { go('menu'); onClose() }}>Only one dish is sold out</Button>{t.open === null && owner && <Button variant="text" onClick={() => { go('page'); onClose() }}>Set your normal hours</Button>}</div></>}
    </Sheet>)
}
