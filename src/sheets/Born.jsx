import { useEffect, useRef, useState } from 'react'
import { useApp } from '../store'
import { setBirthday } from '../db/account'
import { success } from '../fx'
import { Sheet, Bite, Button, Icon } from '../ui'
import Wheel from '../quiet/Wheel'
import { account, monthYear, wear } from '../quiet/state'

// The month and year you were born. Two uses: the join form fills its field with it (onPick), and members from before we asked
// answer it once. Then it says the month back first, because the server takes it only one time.
function BornSheet({ sheet, onClose }) {
  const { uid, say, signOut } = useApp(), [b, setB] = useState(sheet.value || { month: null, year: null }), [ask, setAsk] = useState(false), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [stop, setStop] = useState(false), full = b.month && b.year
  const save = async () => {
    if (busy) return; setBusy(true); setErr(''); const r = await setBirthday(b.year, b.month); setBusy(false)
    if (r.ok || r.reason === 'already') { account.get(uid, true); success(); say('Thank you'); onClose(); return }
    if (r.reason === 'age') { setStop(true); return }
    setErr({ network: 'No connection. Nothing was saved.', off: 'Not possible yet. We ask again another day.', date: 'That month is not here yet.', signin: 'You are signed out. Sign in and try again.' }[r.reason] || 'That did not go through. Try again.')
  }
  // The account is gone: however this sheet closes, also with the phone's Back button, they are signed out. Once.
  const left = useRef(false), out = () => { if (left.current) return; left.current = true; signOut(true) }
  useEffect(() => (stop ? out : undefined), [stop]) // eslint-disable-line react-hooks/exhaustive-deps
  if (stop) return <Sheet title="See you later" cut="pancakes" onClose={out}><p className="text-body">ScrollBite is for people who are 13 or older. Your account and what you posted are deleted. Come back when you are 13, we would love that.</p><Bite className="mt-6" icon={<Icon.Check />} onClick={out}>OK</Bite></Sheet>
  if (ask) return (
    <Sheet title={`${monthYear(b)}?`} onClose={onClose}><div style={wear('orange')}>
      <p className="text-body">You can only tell us once, so please check it.</p>{err && <p role="alert" className="mt-3 text-ui font-semibold text-danger">{err}</p>}
      <Bite className="mt-6" busy={busy} icon={<Icon.Check />} onClick={save}>That&#8217;s right</Bite><Button variant="text" className="mt-2" onClick={() => setAsk(false)}>Change it</Button>
    </div></Sheet>)
  return (
    <Sheet title="When were you born?" onClose={onClose}><div style={wear('orange')}>
      <p className="text-body">So we can hide teens from strangers. Nobody sees it.</p>
      <Wheel value={b} onChange={x => setB(o => ({ ...o, ...x }))} />
      <Bite className="mt-5" disabled={!full} icon={<Icon.Check />} onClick={() => { if (sheet.onPick) { sheet.onPick(b); onClose() } else setAsk(true) }}>{full ? monthYear(b) : b.month ? 'Now the year' : 'Roll to your month'}</Bite>
      {!sheet.onPick && <Button variant="text" className="mt-2" onClick={onClose}>Not now</Button>}
    </div></Sheet>)
}
export default BornSheet
