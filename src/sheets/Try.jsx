import { useState } from 'react'
import { savedInvite } from '../invite'
import { useApp } from '../store'
import { inApp } from '../inapp'
import { CodeEntry } from '../Auth'
import { useTry } from '../try/parts'
import { Sheet, Bite, Button } from '../ui'

// "Try it", from the pill on Watch. link = this phone has no invite (or a used up one): the server lets nobody in without it.
export default function TrySheet({ sheet, onClose }) {
  const { go, busy, err } = useTry(), { nav, flags, setP } = useApp(), [need] = useState(() => sheet.link || (!savedInvite() && !flags.open_join))
  if (need) return (
    <Sheet title={sheet.dead ? 'This link is full' : 'You need the link'} cut="pretzel" onClose={onClose}>
      <p className="text-body mb-5">{sheet.dead ? 'It let in as many people as it could. Ask Rafael for a new one.' : 'The test opens with the link Rafael sends his friends. Tap it in your messages, or paste it here.'}</p>
      {busy ? <Bite busy>I have the link</Bite> : <CodeEntry onPlate label="I have the link" onCode={code => go({ code })} />}
      {err && <p role="alert" className="mt-3 text-ui font-semibold text-danger">{err}</p>}
      <Button variant="text" className="mt-2" onClick={() => { setP('front', 'seen'); onClose() }}>Just look around</Button>
    </Sheet>)
  return (
    <Sheet title="Try everything" cut="tacos" onClose={onClose}>
      <p className="text-body mb-5">No email. No password. You get a test account that lives {inApp() ? `in ${inApp()}` : 'on this phone'}.</p>
      {err && <p role="alert" className="mb-3 text-ui font-semibold text-danger">{err}</p>}
      <Bite sub="I am 13 or older" busy={busy} onClick={() => go()}>Try it</Bite>
      <div className="mt-2 flex flex-wrap justify-between gap-x-7"><Button variant="text" onClick={onClose}>Keep looking</Button><Button variant="text" onClick={() => nav('/signin')}>I have an account</Button></div>
    </Sheet>)
}
