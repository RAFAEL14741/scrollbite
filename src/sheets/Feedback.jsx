import { useState } from 'react'
import { useApp } from '../store'
import * as db from '../db'
import { success } from '../fx'
import { Sheet, Bite } from '../ui'
import { area } from './parts'

function FeedbackSheet({ sheet, onClose }) {
  const { uid, route, say, oops } = useApp(), [t, setT] = useState(sheet.start || ''), [busy, setBusy] = useState(false), [miss, setMiss] = useState(false)
  const send = async () => { if (busy) return; if (t.trim().length < 3) { setMiss(true); return } setBusy(true); try { await db.feedback(uid, t.trim(), sheet.screen || route.path); success(); say('Sent. Thank you.'); onClose() } catch (e) { oops(e, 'Your message did not go through.'); setBusy(false) } }
  return <Sheet title="Send feedback" onClose={onClose}><p className="text-ui text-soft">What broke, what felt slow, what you wish it did. Rafael reads all of it.</p><textarea value={t} onChange={e => { setT(e.target.value); setMiss(false) }} rows={5} maxLength={1000} aria-label="Your feedback" aria-invalid={miss || undefined} className={`${area} mt-4`} />{miss && <p role="alert" className="mt-2 text-ui font-semibold text-danger">Write a few words first.</p>}<Bite className="mt-4" busy={busy} onClick={send}>Send</Bite></Sheet>
}
export default FeedbackSheet
