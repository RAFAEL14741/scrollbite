// Answers.jsx — /shop/:key/answers: what guests ask tonight, the oldest first, and what the team said. Asks the server every 5 seconds while it is on screen.
import { useState } from 'react'
import { isPractice } from '../demo'
import { askSeen, shopAsks, useEvery } from '../db/ask'
import { shopTonight } from '../db/month'
import { Bone, Button, Food, Icon } from '../ui'
import { cutOf } from '../cuts'
import AskCard, { split } from './AskCard'
import { at } from './parts'
import '../tonight.css'

const kept = new Map() // what was there last time, so coming back shows it at once
/** [questions, load(), ok]. undefined while the first answer is on its way. seen = tell the guest somebody has it on the screen. onOff = you were taken off the team. */
export function useAsks(place, ms = 5000, seen = false, onOff) {
  const [l, set] = useState(kept.get(place.id)), [ok, setOk] = useState(true)
  const load = async () => { const x = await shopAsks(place); if (x === null) { kept.delete(place.id); set(undefined); setOk(true); onOff?.(); return } setOk(!!x); if (!x) return; kept.set(place.id, x); set(x); if (seen && x.some(a => a.state === 'open')) askSeen(place) }
  useEvery(load, ms, place.id); return [l, load, ok]
}
export default function Answers({ place, go, reload }) {
  const [l, load, ok] = useAsks(place, 5000, true, reload), [t, setT] = useState(null), now = Date.now(); useEvery(async () => setT(await shopTonight(place)), 60000, place.id)
  const open = l?.filter(a => a.state === 'open') || [], day = 20 * 36e5, done = (l || []).filter(a => a.state !== 'open' && now - Date.parse(a.at) < day).reverse(), k = t?.ask, off = k && (!k.on || !k.hears || k.off_until || k.silent)
  return (
    <div className="an" data-testid="answers">
      <h1 className="sr-only">Questions from guests</h1>
      {!ok && <p role="status" className="tn-lost">No connection. New questions show up when it is back.</p>}
      {!l ? <div className="p-5"><Bone className="h-64 w-full" /></div> : <>
        {open.length > 0 && <ul className="an-open">{open.map(a => <li key={a.id}><AskCard a={a} closes={t?.closes} now={now} onDone={load} /></li>)}</ul>}
        {!open.length && <div className="an-none"><div className="relative z-10"><p className="human text-say2">{off ? 'Guests cannot ask you right now.' : done.length ? 'All answered.' : 'It is quiet.'}</p><p className="display text-t1 mt-1">{off ? 'Questions are off' : <>No questions<br />waiting</>}</p>
          {off ? <Button className="mt-4" variant="outline" onClick={() => go('')}>Turn them on in Tonight</Button> : <p className="mt-2 text-ui font-semibold text-soft">{isPractice(place) ? 'In a real shop your phone buzzes when one comes in.' : 'Your phone buzzes when one comes in.'}</p>}</div><Food id={cutOf(place).id} px={190} shadow rotate={-8} className="an-food" /></div>}
        {done.length > 0 && <section className="px-5 mt-8"><h2 className="display text-t3">Answered</h2><ul className="mt-2">{done.map(a => { const said = a.lines.filter(x => x.shop).at(-1), [w, n] = split(a.lines.find(x => !x.shop)?.body), late = said && a.state === 'answered' && Date.parse(a.ends_at) > now && a.lines.filter(x => x.shop).length === 1
          return late ? <li key={a.id} className="mt-3"><AskCard a={a} closes={t?.closes} now={now} onDone={load} compact /></li> : <li key={a.id} className="an-row"><span className="flex-1 min-w-0"><span className="block text-ui font-bold">{w}{n && `, ${n}`}</span><span className="block mt-0.5 text-cap font-medium text-soft">{a.back ? 'They took it back' : said ? `You said: ${said.body}` : 'Nobody answered'}{a.state === 'noshow' ? '. They cannot make it.' : ''}</span></span><span className="text-cap font-semibold text-muted shrink-0">{at(a.at)}</span></li> })}</ul></section>}
        <p className="an-foot"><Icon.Chat size={18} className="shrink-0 mt-px" />You never see who asked. A question about allergies does not come here: we send those people to talk to you.</p></>}
    </div>)
}
