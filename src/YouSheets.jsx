// YouSheets.jsx — sheets opened from You / Saved / Activity (owner: you builder).
//   setSheet({ type: 'settings' })   name, area, diet, notifications, prototype notes, clear data
//   setSheet({ type: 'invite' })     invite link
// (friend / pickplace / pickfriend live in Friends.jsx, poll in Polls.jsx, pick in Spin.jsx — same owner.)
import { useEffect, useRef, useState } from 'react'
import { Bell } from 'lucide-react'
import { useApp } from './store'
import { HOODS, DIETS } from './api'
import { buzz } from './fx'
import { Sheet, Button, Chip, useCopy, CopyBtn } from './ui'

function Settings() {
  const { s, set, say } = useApp()
  const [sure, setSure] = useState(false), t = useRef()
  useEffect(() => () => clearTimeout(t.current), [])
  const clear = () => {
    if (!sure) { setSure(true); clearTimeout(t.current); t.current = setTimeout(() => setSure(false), 3000); return }
    clearTimeout(t.current); setSure(false)
    set('saved', {}); set('wantToTry', {}); set('savedPlaces', {}); set('recent', []); buzz(12); say('Saved clips, dishes and places cleared')
  }
  return (<>
    <div className="eyebrow mt-1 mb-2">Display name</div>
    <input value={s.name} onChange={e => set('name', e.target.value.slice(0, 30))} maxLength={30} aria-label="display name" placeholder="Your name" className="field w-full rounded-md px-4 h-12 font-semibold outline-none" />
    <div className="eyebrow mt-5 mb-2">Area</div>
    <div className="flex flex-wrap gap-2">{HOODS.map(h => <Chip key={h} on={s.hood === h} onClick={() => set('hood', h)}>{h}</Chip>)}</div>
    <div className="eyebrow mt-5 mb-2">Diet</div>
    <div className="flex flex-wrap gap-2">{DIETS.map(d => { const on = s.diet.includes(d.id); return <Chip key={d.id} on={on} onClick={() => set('diet', a => on ? a.filter(x => x !== d.id) : [...a, d.id])}>{d.label}</Chip> })}</div>
    <div className="eyebrow mt-5 mb-2">Notifications</div>
    <button role="switch" aria-checked={s.notif} aria-label="notifications" onClick={() => set('notif', v => !v)} className="w-full flex items-center gap-3 rounded-md bg-bg px-4 py-3 text-left">
      <Bell size={20} /><span className="flex-1"><span className="block font-semibold">Friends' check-ins and new places</span><span className="block text-cap text-muted">Nothing is sent yet</span></span>
      <span className={`relative w-12 h-7 rounded-full ${s.notif ? 'bg-gold' : 'bg-line'}`}><span className="knob absolute top-0.5 left-0.5 w-6 h-6 rounded-full bg-cream" style={{ translate: s.notif ? '20px 0' : '0 0' }} /></span>
    </button>
    <div className="eyebrow mt-5 mb-2">How check-in works right now</div>
    <p className="text-cap text-soft" data-testid="prototype-note">This is a prototype. The sample places have made-up locations, so the app does not check that you are really at the shop. Real shops will have a QR code at the counter; for now you can test with the counter cards in the app.</p>
    <div className="eyebrow mt-5 mb-2">Your data</div>
    <Button full variant={sure ? 'primary' : 'outline'} onClick={clear}>{sure ? 'Tap again to clear saved items' : 'Clear saved data'}</Button>
    <p className="text-cap text-muted mt-2">Clears saved clips, dishes and places. Check-ins and reviews stay. Everything lives on this device only.</p>
  </>)
}

const SettingsSheet = ({ onClose }) => <Sheet title="Settings" onClose={onClose}><Settings /></Sheet>
function InviteSheet({ onClose }) {
  const copy = useCopy()
  return (
    <Sheet title="Invite friends" onClose={onClose}>
      <p className="text-ui text-soft">See where your friends check in, and where they keep going back.</p>
      <div className="rounded-sm bg-bg p-3 text-cap break-all select-all text-muted mt-3">{location.href}</div>
      <CopyBtn copy={copy} msg="Invite link copied" label="Copy invite link" onDone={onClose} />
    </Sheet>)
}

export const YOU_SHEETS = { settings: SettingsSheet, invite: InviteSheet }
