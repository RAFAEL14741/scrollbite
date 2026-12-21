// YouSheets.jsx — sheets opened from You / Saved / Activity (owner: you builder).
//   setSheet({ type: 'settings' })   name, area, diet, notifications, prototype notes, clear data
//   setSheet({ type: 'invite' })     invite link
// (friend / pickplace / pickfriend live in Friends.jsx, poll in Polls.jsx, pick in Spin.jsx — same owner.)
import { useEffect, useRef, useState } from 'react'
import { Bell, Camera, ChevronRight } from 'lucide-react'
import { useApp } from './store'
import { HOODS, DIETS } from './api'
import { buzz } from './fx'
import { RADII } from './MapSheets'
import { Sheet, Button, Chip, useCopy, CopyBtn, Avatar } from './ui'

const Label = ({ children, cls = 'mt-6' }) => <div className={`eyebrow mb-2 ${cls}`}>{children}</div>

// A picked photo -> a 320px square JPEG data URL (small enough to keep on the phone).
export function squarePhoto(file, size = 320) {
  return new Promise((ok, no) => {
    if (!file || !/^image\//.test(file.type)) return no(new Error('Pick a photo'))
    const url = URL.createObjectURL(file), img = new Image()
    img.onload = () => {
      const c = document.createElement('canvas'); c.width = c.height = size
      const k = Math.min(img.width, img.height), x = (img.width - k) / 2, y = (img.height - k) / 2
      c.getContext('2d').drawImage(img, x, y, k, k, 0, 0, size, size)
      URL.revokeObjectURL(url); ok(c.toDataURL('image/jpeg', 0.82))
    }
    img.onerror = () => { URL.revokeObjectURL(url); no(new Error('That photo could not be read')) }
    img.src = url
  })
}

// Edit profile (Instagram pattern): photo, name, username. Opened from You and from Settings.
function EditProfileSheet({ onClose }) {
  const { s, set, say } = useApp()
  const [name, setName] = useState(s.name), [handle, setHandle] = useState(s.handle), [photo, setPhoto] = useState(s.photo)
  const file = useRef(null)
  const pick = async e => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; try { setPhoto(await squarePhoto(f)) } catch (err) { say(err.message) } }
  const save = () => { set('name', name.trim().slice(0, 30)); set('handle', handle.toLowerCase().replace(/[^a-z0-9._]/g, '').slice(0, 24)); set('photo', photo); buzz(6); say('Profile saved'); onClose() }
  return (
    <Sheet title="Edit profile" onClose={onClose}>
      <div className="flex flex-col items-center">
        <button type="button" onClick={() => file.current?.click()} className="relative rounded-full" aria-label="Change profile photo">
          <Avatar name={name || null} color="#3A3631" size={96} src={photo} />
          <span className="absolute -bottom-0.5 -right-0.5 w-9 h-9 rounded-full bg-gold text-on-gold grid place-items-center ring-4 ring-surface"><Camera size={17} /></span>
        </button>
        <input ref={file} type="file" accept="image/*" className="hidden" onChange={pick} aria-label="profile photo file" />
        <div className="mt-2 flex gap-1">
          <button type="button" onClick={() => file.current?.click()} className="btn-tertiary !text-gold">{photo ? 'Change photo' : 'Add a photo'}</button>
          {photo && <button type="button" onClick={() => setPhoto(null)} className="btn-tertiary !text-danger">Remove</button>}
        </div>
      </div>
      <Label cls="mt-4">Name</Label>
      <input value={name} onChange={e => setName(e.target.value.slice(0, 30))} maxLength={30} aria-label="display name" placeholder="Your name" className="field w-full rounded-md px-4 h-12 font-semibold outline-none" />
      <Label>Username</Label>
      <label className="field w-full rounded-md px-4 h-12 flex items-center gap-1 font-semibold"><span className="text-muted">@</span><input value={handle} onChange={e => setHandle(e.target.value.toLowerCase().replace(/[^a-z0-9._]/g, '').slice(0, 24))} aria-label="username" placeholder="yourname" autoCapitalize="none" autoCorrect="off" className="flex-1 min-w-0 bg-transparent outline-none" /></label>
      <p className="text-cap text-muted mt-2">Friends find you by your name or username. Your photo stays on this phone until accounts exist.</p>
      <Button full className="mt-6" onClick={save}>Save</Button>
    </Sheet>)
}

// A settings group: title + rounded card of rows (iOS / Instagram settings pattern).
const Group = ({ title, children }) => <section className="mt-6 first:mt-1"><div className="eyebrow mb-2">{title}</div>{children}</section>

function Settings() {
  const { s, set, say, reset, weather, setSheet } = useApp()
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
    <Group title="Account">
      <button type="button" onClick={() => setSheet({ type: 'editprofile' })} className="w-full flex items-center gap-3 rounded-lg bg-bg px-3 py-3 text-left min-h-[72px]" data-testid="settings-profile">
        <Avatar name={s.name || null} color="#3A3631" size={48} src={s.photo} />
        <span className="flex-1 min-w-0"><span className="block font-bold text-ui truncate">{s.name || 'Add your name'}</span><span className="block text-cap text-muted truncate">{s.handle ? '@' + s.handle : 'Photo, name and username'}</span></span>
        <ChevronRight size={18} className="text-muted" />
      </button>
    </Group>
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
    <Label>App sounds</Label>
    <button role="switch" aria-checked={s.fxSound} aria-label="app sounds" onClick={() => set('fxSound', v => !v)} className="w-full flex items-center gap-3 rounded-lg bg-bg px-4 py-3 text-left min-h-[64px]">
      <span className="flex-1 min-w-0"><span className="block font-semibold text-ui">Check-in chime and taps</span><span className="block text-cap text-muted">Two small sounds. Clips have their own sound button.</span></span>
      <span className={`relative shrink-0 w-12 h-7 rounded-full ${s.fxSound ? 'bg-gold' : 'bg-line'}`}><span className="knob absolute top-0.5 left-0.5 w-6 h-6 rounded-full bg-cream" style={{ translate: s.fxSound ? '20px 0' : '0 0' }} /></span>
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

export const YOU_SHEETS = { settings: SettingsSheet, invite: InviteSheet, editprofile: EditProfileSheet }
