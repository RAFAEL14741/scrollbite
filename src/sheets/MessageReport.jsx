import { useState } from 'react'
import { useApp } from '../store'
import { reportMessage } from '../db/chat'
import { impact, success, tick } from '../fx'
import { Sheet, Bite, Button, Icon } from '../ui'

// Report a message. The desk gets it with the ten lines before it, and it is gone from the chat at once.
const REASONS = ['This person is bothering me', 'Someone could be in danger', 'Sexual or violent', 'Rude or hateful', 'Asks for my number, address or a picture', 'Spam']
export default function MessageReport({ sheet, onClose }) {
  const { say, setBlock } = useApp(), [r, setR] = useState(''), [miss, setMiss] = useState(false), [busy, setBusy] = useState(false), [done, setDone] = useState(false), who = sheet.person
  const send = async () => { if (busy) return; if (!r) { setMiss(true); impact(); return } setBusy(true); const x = await reportMessage(sheet.message.id, r); setBusy(false); if (x.ok === false) { say('Your report did not go through. Try again.'); return } success(); sheet.done?.(); setDone(true) }
  if (done) return <Sheet title="Thank you" onClose={onClose}><p className="text-body" role="status">The message is gone. Rafael looks at every report himself.{r === REASONS[1] ? ' If someone is in danger right now, call 911.' : ''}</p>{who?.name && <p className="mt-3 text-body">Do you want to block {who.name} too? They are not told.</p>}<Bite className="mt-5" icon={<Icon.Check />} onClick={onClose}>Done</Bite>{who?.id && <Button full variant="delete" className="mt-3" onClick={async () => { if (await setBlock(who, true)) onClose() }}>Block {who.name}</Button>}</Sheet>
  return (
    <Sheet title="Report this message" onClose={onClose}><p className="human text-say3 text-soft">They will not know it was you.</p><p className="mt-1.5 text-cap text-soft">We get this message and the ten before it, so we understand it.</p>
      <div className="mt-2 -mx-[18px]" role="radiogroup" aria-label="What is wrong?">{REASONS.map(x => <button key={x} type="button" role="radio" aria-checked={r === x} onClick={() => { tick(); setR(x); setMiss(false) }} className="q-row !min-h-[56px]"><span className="q-dot" aria-hidden /><span className="flex-1 text-t4 font-semibold">{x}</span></button>)}</div>
      {miss && <p role="alert" className="mt-2 text-ui font-semibold text-danger">Pick what is wrong first.</p>}<Bite className="mt-4" busy={busy} onClick={send}>Send report</Bite></Sheet>)
}
