import { useState } from 'react'
import { Sheet, Bite, Button, Dots } from '../ui'

// One question before something you may not want: setSheet({ type: 'sure', title, text, yes, no, danger, onYes }). The answer that
// changes nothing is the loud one. onYes may take its time; the sheet closes when it is done.
function SureSheet({ sheet, onClose }) {
  const [busy, setBusy] = useState(false), go = async () => { if (busy) return; setBusy(true); try { await sheet.onYes() } finally { setBusy(false) } onClose() }
  return (
    <Sheet title={sheet.title} onClose={onClose}>
      {sheet.text && <p className="text-body">{sheet.text}</p>}
      <Bite className="mt-6" onClick={onClose}>{sheet.no || 'Keep it'}</Bite>
      <Button full variant={sheet.danger ? 'delete' : 'outline'} className="mt-3" onClick={go}>{busy ? <Dots /> : sheet.yes}</Button>
    </Sheet>)
}
export default SureSheet
