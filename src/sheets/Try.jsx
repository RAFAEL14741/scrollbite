import { useState } from 'react'
import { savedInvite } from '../invite'
import { useApp } from '../store'
import { inApp } from '../inapp'
import { CodeEntry } from '../Auth'
import { useTry } from '../try/parts'
import { Sheet, Bite, Button } from '../ui'

// "Try it", from the pill on Watch. link = this phone has no invite (or one the server said no to): the server lets nobody in without it.
export default function TrySheet({ sheet, onClose }) {
  const { go, busy, err } = useTry(), { nav, flags, setP } = useApp(), [first] = useState(() => !savedInvite() && !flags.open_join), need = sheet.link || first
  if (need) return (
    <Sheet title={sheet.dead ? 'This link does not work' : 'You need the link'} cut="pretzel" onClose={onClose}>
      <p className="text-body mb-5">{sheet.dead ? 'It may be full, or a letter is wrong. Check it, or ask Rafael for a new one.' : 'The test opens with the link Rafael sends his friends. Tap it in your messages, or paste it here.'}</p>
      {busy ? <Bite busy>I have the link</Bite> : <CodeEntry onPlate label="I have the link" onCode={code => go({ code })} />}
      {err && <p role="alert" className="mt-3 text-ui font-semibold text-danger">{err}</p>}
      <Button variant="text" className="mt-2" onClick={() => { setP('front', 'seen'); onClose() }}>Just look around</Button>
    </Sheet>)
  return (
    <Sheet title="Try everything" cut="tacos" onClose={onClose}>
      <p className="text-body mb-5">No email. No password. You get a test account that only opens {inApp() ? `in ${inApp()}` : 'on this phone'}.</p>
      {err && <p role="alert" className="mb-3 text-ui font-semibold text-danger">{err}</p>}
      <Bite sub="I am 13 or older" busy={busy} onClick={() => go()}>Try it</Bite>
      <div className="mt-2 flex flex-wrap justify-between gap-x-7"><Button variant="text" onClick={onClose}>Keep looking</Button><Button variant="text" onClick={() => nav('/signin')}>I have an account</Button></div>
    </Sheet>)
}
