import { useState } from 'react'
import { useApp } from '../store'
import { byVotes, list } from '../plan/words'
import { Sheet, Icon } from '../ui'
import { Row, Question } from '../quiet/parts'
import { Bin, Nope } from './parts'
import { isPractice } from '../practice/door'

// What only the person who asked can do: send it again, decide, other places, take a name off, call it off.
export default function PlanMenu({ sheet, onClose }) {
  const { setSheet } = useApp(), { plan: p } = sheet, [ask, setAsk] = useState(''), [busy, setBusy] = useState(false), yes = async f => { if (busy) return; setBusy(true); await f(); setBusy(false); onClose() }
  const names = [...new Set(p.votes.filter(v => !(p.mine && v.name === p.mine.name)).map(v => v.name))], rows = byVotes(p), end = p.winner ? 'Change it' : 'You decide'
  if (ask === 'off') return <Sheet title="Call it off?" onClose={onClose}><Question text={isPractice(p.id) ? 'Your demo friends stay home.' : 'Everybody with the link sees that it is off.'} yes="Call it off" no="Keep it" busy={busy} onNo={() => setAsk('')} onYes={() => yes(sheet.off)} /></Sheet>
  if (ask === 'pick') return <Sheet title={end} onClose={onClose}><p className="human text-say3 text-soft">{p.winner ? 'Everybody sees the new place right away.' : 'This ends the vote.'}</p><div className="-mx-[18px] mt-2">{rows.filter(r => r.o.place_id !== p.winner).map(({ o, n }) => <Row key={o.place_id} food={o.place} title={o.place.name} sub={n ? `${n} would go` : 'No votes'} plain onClick={() => yes(() => sheet.pick(o.place_id))} />)}</div></Sheet>
  if (ask === 'drop') return <Sheet title="Take a name off" onClose={onClose}><p className="text-body">Their vote goes with it. They can vote again with the link.</p><div className="-mx-[18px] mt-2">{names.map(n => <Row key={n} title={n} plain onClick={() => yes(() => sheet.drop(n))} />)}</div></Sheet>
  return (
    <Sheet title="Your plan" onClose={onClose}><p className="human text-say3 text-soft">{names.length ? `${list(names)} answered.` : 'Nobody answered yet.'}</p>
      <div className="-mx-[18px] mt-2">
        {!isPractice(p.id) && <Row icon={Icon.Share} title="Send it again" onClick={() => { onClose(); sheet.askNow() }} />}
        {p.options.length > 1 && <Row icon={Icon.Check} title={end} sub={p.winner ? 'Another place from the list' : 'Pick the place yourself'} onClick={() => setAsk('pick')} />}
        {!p.winner && <Row icon={Icon.Plus} title="Try other places" sub="Same link, the votes start over" onClick={() => setSheet({ type: 'share', what: 'ask', again: p, take: sheet.take, places: [] })} />}
        {names.length > 0 && <Row icon={Nope} title="Take a name off" onClick={() => setAsk('drop')} />}
        <Row icon={Bin} title="Call it off" danger onClick={() => setAsk('off')} />
      </div></Sheet>)
}
