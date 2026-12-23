import { useState } from 'react'
import { useApp } from '../store'
import { savedInvite } from '../invite'
import { inApp } from '../inapp'
import { CodeEntry } from '../Auth'
import { TryLine } from '../try/parts'
import { SafariSheet } from '../quiet/Outside'
import { Sheet, Bite, Button } from '../ui'

// Shown when a guest taps something that needs an account. Says exactly what for, and what it takes.
function GateSheet({ sheet, onClose }) {
  const { nav } = useApp(), [code] = useState(savedInvite)
  if (inApp()) return <SafariSheet sheet={sheet} onClose={onClose} />
  return (
    <Sheet title={`Join to ${sheet.why}`} cut="sushi" onClose={onClose}>
      <p className="text-body mb-5">{code ? 'Free, about a minute. You can keep looking around without it.' : 'You need an invite to join. Looking around is free.'}</p>
      {code ? <Bite onClick={() => nav('/join')}>Join</Bite> : <CodeEntry onPlate onCode={() => nav('/join')} />}
      {sheet.why !== 'add a place' && <TryLine className="mt-3" />}{/* a test puts nothing on everybody's map, so it is not offered as the way there */}
      <div className="mt-2 flex flex-wrap justify-between gap-x-7"><Button variant="text" onClick={onClose}>Keep looking</Button><Button variant="text" onClick={() => nav('/signin')}>I have an account</Button></div>
    </Sheet>)
}
export default GateSheet
