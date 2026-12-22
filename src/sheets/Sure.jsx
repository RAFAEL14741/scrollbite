import { useState } from 'react'
import { Sheet, Bite, Button, Dots, Icon } from '../ui'

// One question before something you may not want: setSheet({ type: 'sure', title, text, yes, no, danger, onYes }). danger = it cannot be
// undone: then the answer that changes nothing is the loud one. onYes may take its time; the sheet closes when it is done.
function SureSheet({ sheet, onClose }) {
  const [busy, setBusy] = useState(false), go = async () => { if (busy) return; setBusy(true); try { await sheet.onYes() } finally { setBusy(false) } onClose() }
  return (
    <Sheet title={sheet.title} onClose={onClose}>
      {sheet.text && <p className="text-body">{sheet.text}</p>}
      {sheet.danger ? <><Bite className="mt-6" icon={<Icon.Check />} onClick={onClose}>{sheet.no || 'Keep it'}</Bite><Button full variant="delete" className="mt-3" onClick={go}>{busy ? <Dots /> : sheet.yes}</Button></>
        : <><Bite className="mt-6" busy={busy} onClick={go}>{sheet.yes}</Bite><Button variant="text" className="mt-2" onClick={onClose}>{sheet.no || 'Not now'}</Button></>}
    </Sheet>)
}
export default SureSheet
