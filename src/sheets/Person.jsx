import { useState } from 'react'
import { useApp } from '../store'
import { Sheet } from '../ui'
import { Row, Question } from '../quiet/parts'
import { Flag, Ban } from './parts'

// The three dots on somebody's page.
function PersonSheet({ sheet, onClose }) {
  const { blocks, setBlock, setSheet } = useApp(), p = sheet.person, on = !!blocks[p.id], [ask, setAsk] = useState(false), [busy, setBusy] = useState(false)
  const block = async v => { if (busy) return; setBusy(true); const ok = await setBlock(p, v); setBusy(false); if (ok) onClose() }
  if (ask) return <Sheet title={`Block ${p.name}?`} onClose={onClose}><Question text="You will not see each other any more, not here and not in search. They are not told." yes={`Block ${p.name}`} no="Never mind" busy={busy} onNo={() => setAsk(false)} onYes={() => block(true)} /></Sheet>
  return (
    <Sheet title={p.name} onClose={onClose}><div className="-mx-[18px]">
      <Row icon={Flag} title={`Report ${p.name}`} sub="They will not know it was you" onClick={() => setSheet({ type: 'report', target: { reported_user: p.id }, what: 'person' })} />
      {on ? <Row icon={Ban} title={`Unblock ${p.name}`} plain onClick={() => block(false)} /> : <Row icon={Ban} title={`Block ${p.name}`} danger plain onClick={() => setAsk(true)} />}
    </div></Sheet>)
}
export default PersonSheet
