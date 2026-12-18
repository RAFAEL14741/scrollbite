// YouSheets.jsx — sheets opened from You / Saved / Activity (owner: you builder).
//   setSheet({ type: 'settings' })   name, area, diet, notifications, prototype notes, clear data
//   setSheet({ type: 'invite' })     invite link
// (friend / pickplace / pickfriend live in Friends.jsx, poll in Polls.jsx, pick in Spin.jsx — same owner.)
import { useEffect, useRef, useState } from 'react'
import { Bell } from 'lucide-react'
import { useApp } from './store'
import { HOODS, DIETS } from './api'
import { buzz } from './fx'
import { RADII } from './MapSheets'
import { Sheet, Button, Chip, useCopy, CopyBtn } from './ui'

const Label = ({ children, cls = 'mt-6' }) => <div className={`eyebrow mb-2 ${cls}`}>{children}</div>

function Settings() {
  const { s, set, say, reset, weather } = useApp()
  const [sure, setSure] = useState(''), t = useRef()
  useEffect(() => () => clearTimeout(t.current), [])
  const arm = k => { setSure(k); clearTimeout(t.current); t.current = setTimeout(() => setSure(''), 3000) }
  const clear = () => {
    if (sure !== 'clear') return arm('clear')
    clearTimeout(t.current); setSure('')
    set('liked', {}); set('wantToTry', {}); set('savedPlaces', {}); set('recent', []); buzz(12); say('Saved clips, dishes and places cleared')
  }
  const wipe = () => { if (sure !== 'wipe') return arm('wipe'); clearTimeout(t.current); reset() }
  return (<>
    <Label cls="mt-1">Your name</Label>
    <input value={s.name} onChange={e => set('name', e.target.value.slice(0, 30))} maxLength={30} aria-label="display name" placeholder="Your name" className="field w-full rounded-md px-4 h-12 font-semibold outline-none" />
    <Label>Area</Label>
    <div className="flex flex-wrap gap-2">{HOODS.map(h => <Chip key={h} on={s.hood === h} onClick={() => set('hood', h)}>{h}</Chip>)}</div>
    <Label>How far</Label>
    <div className="flex flex-wrap gap-2" role="group" aria-label="How far">{RADII.map(([r, l]) => <Chip key={r} on={s.radius === r} onClick={() => set('radius', r)}>{l}</Chip>)}</div>
    <p className="text-cap text-muted mt-2">Places within this distance of the area you pick.</p>
    <Label>Food you avoid</Label>
    <div className="flex flex-wrap gap-2">{DIETS.map(d => { const on = s.diet.includes(d.id); return <Chip key={d.id} on={on} onClick={() => set('diet', a => on ? a.filter(x => x !== d.id) : [...a, d.id])}>{d.label}</Chip> })}</div>
    <Label>Bad weather</Label>
    <div className="flex flex-wrap gap-2" role="group" aria-label="Bad weather mode">{[['auto', 'Automatic'], ['on', 'Always on'], ['off', 'Off']].map(([k, l]) => <Chip key={k} on={s.wxMode === k} onClick={() => set('wxMode', k)}>{l}</Chip>)}</div>
    <p className="text-cap text-muted mt-2">When it rains, snows or drops under 40°F, places a 5 minute walk away come first.{weather.temp != null ? ` Now: ${weather.why || `${weather.temp}°F and dry`}.` : ''}</p>
    <Label>Notifications</Label>
    <button role="switch" aria-checked={s.notif} aria-label="notifications" onClick={() => set('notif', v => !v)} className="w-full flex items-center gap-3 rounded-lg bg-bg px-4 py-3 text-left min-h-[64px]">
      <Bell size={20} className="shrink-0" /><span className="flex-1 min-w-0"><span className="block font-semibold text-ui">Friends' check-ins and new places</span><span className="block text-cap text-muted">Nothing is sent yet</span></span>
      <span className={`relative shrink-0 w-12 h-7 rounded-full ${s.notif ? 'bg-gold' : 'bg-line'}`}><span className="knob absolute top-0.5 left-0.5 w-6 h-6 rounded-full bg-cream" style={{ translate: s.notif ? '20px 0' : '0 0' }} /></span>
    </button>
    <Label>Motion</Label>
    <p className="text-cap text-soft">ScrollBite follows your phone's Reduce Motion setting. Turn it on in your phone's settings and the app switches to simple fades.</p>
    <Label>This is a prototype</Label>
    <div className="rounded-lg border border-line p-3.5" data-testid="prototype-note">
      <p className="text-cap text-soft">The places, people and ratings are samples. Their locations are made up, so check-in is in test mode: the app does not check that you are really at the shop. Real shops will have a QR code at the counter. For now, test with the counter cards inside the app.</p>
    </div>
    <Label>Your data</Label>
    <Button full variant="outline" onClick={clear}>{sure === 'clear' ? 'Tap again to clear saved items' : 'Clear saved places, clips and dishes'}</Button>
    <p className="text-cap text-muted mt-2">Check-ins stay. Everything lives on this phone only.</p>
    <Button full variant="outline" className="mt-3 !text-danger" onClick={wipe}>{sure === 'wipe' ? 'Tap again to erase everything' : 'Erase everything and start over'}</Button>
  </>)
}

const SettingsSheet = ({ onClose }) => <Sheet title="Settings" onClose={onClose}><Settings /></Sheet>
function InviteSheet({ onClose }) {
  const copy = useCopy()
  return (
    <Sheet title="Invite friends" onClose={onClose}>
      <p className="text-ui text-soft">See where your friends check in, and where they keep going back.</p>
      <div className="rounded-md bg-bg p-3 text-cap break-all select-all text-muted mt-3">{location.href}</div>
      <CopyBtn copy={copy} msg="Invite link copied" label="Copy invite link" onDone={onClose} />
    </Sheet>)
}

export const YOU_SHEETS = { settings: SettingsSheet, invite: InviteSheet }
