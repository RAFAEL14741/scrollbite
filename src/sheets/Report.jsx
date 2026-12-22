import { useState } from 'react'
import { useApp } from '../store'
import * as db from '../db'
import { Sheet, Icon, Dots } from '../ui'

const REASONS = ['Rude or hateful', 'Not from this place', 'Shows someone who did not agree', 'Sexual or violent', 'Spam', 'Someone could be in danger']
function ReportSheet({ sheet, onClose }) {
  const { uid, say, oops } = useApp(), [busy, setBusy] = useState('')
  const send = async r => { setBusy(r); try { await db.report({ user_id: uid, reason: r, ...sheet.target }); say('Thank you. We will look at it.'); onClose() } catch (e) { if (e.code === '23505') { say('You already reported this'); onClose() } else oops(e, 'Your report did not go through.') } finally { setBusy('') } }
  return <Sheet title={`Report this ${sheet.what}`} onClose={onClose}><p className="text-ui text-soft">They will not know it was you.</p><div className="mt-2 lines">{REASONS.map(r => <button key={r} type="button" disabled={!!busy} onClick={() => send(r)} className="row-press w-full min-h-14 flex items-center justify-between text-left text-[16px] font-bold">{r}{busy === r ? <Dots /> : <Icon.ChevronRight size={18} className="text-muted" />}</button>)}</div></Sheet>
}
export default ReportSheet
