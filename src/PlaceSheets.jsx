// PlaceSheets.jsx — sheets opened from the place page (owner: place builder).
//   setSheet({ type: 'review', placeId, stars? })   rate + review (only after a check-in there)
//   setSheet({ type: 'hours', placeId })            address, hours, Directions
import { useState } from 'react'
import { Star, Camera, X } from 'lucide-react'
import { useApp } from './store'
import { byId, MILES, item } from './api'
import { hoursText } from './hours'
import { buzz } from './fx'
import { Sheet, Button, OpenStatus, Icon } from './ui'
import DishArt from './DishArt'

const STAR_WORDS = ['', 'Bad', 'Not great', 'Good', 'Great', 'Loved it']
// Shrinks a picked photo to max 640px JPEG so it fits in local storage.
function shrink(file) {
  return new Promise((ok, no) => {
    const url = URL.createObjectURL(file), im = new Image()
    im.onload = () => { const k = Math.min(1, 640 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url); ok(c.toDataURL('image/jpeg', 0.72)) }
    im.onerror = () => { URL.revokeObjectURL(url); no(new Error('bad image')) }
    im.src = url
  })
}

function ReviewSheet({ sheet, onClose }) {
  const { set, say, visited, nav } = useApp()
  const r = byId[sheet.placeId]
  const [stars, setStars] = useState(sheet.stars || 0), [text, setText] = useState(''), [photo, setPhoto] = useState(null)
  const ok = stars > 0 && text.trim().length >= 10
  const pick = async e => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; try { setPhoto(await shrink(f)) } catch { say('That photo could not be read') } }
  const post = () => {
    if (!ok) return
    set('reviews', o => ({ ...o, [r.id]: [{ id: 'u' + Date.now(), stars, text: text.trim().slice(0, 500), photo, ts: Date.now() }, ...(o[r.id] || [])] })); buzz(10); say('Review posted'); onClose()
  }
  if (!visited(r.id)) return (
    <Sheet title={`Rate ${r.name}`} onClose={onClose}>
      <p className="text-ui text-soft">Ratings here only come from people who checked in. Scan the code at {r.name}'s counter first, then rate it.</p>
      <Button full className="mt-4" onClick={() => { onClose(); nav('/checkin') }}>Check in</Button>
    </Sheet>)
  return (
    <Sheet title={`Rate ${r.name}`} onClose={onClose}>
      <div role="radiogroup" aria-label="Your rating" className="flex items-center gap-1">
        {[1, 2, 3, 4, 5].map(n => <button key={n} role="radio" aria-checked={stars === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} onClick={() => { setStars(n); buzz(4) }} className="w-11 h-11 grid place-items-center"><Star size={30} strokeWidth={1.8} fill={n <= stars ? 'var(--color-cream)' : 'none'} color={n <= stars ? 'var(--color-cream)' : 'var(--color-muted)'} /></button>)}
        <span className="ml-2 text-ui font-semibold text-soft">{STAR_WORDS[stars] || 'Tap to rate'}</span>
      </div>
      <textarea value={text} onChange={e => setText(e.target.value)} maxLength={500} rows={4} aria-label="your review" placeholder="What did you get, and how was it?" className="field mt-3 w-full rounded-md px-4 py-3 text-[15px] outline-none resize-none" />
      <div className="flex justify-between text-cap text-muted mt-1"><span>{text.trim().length < 10 ? `${10 - text.trim().length} more characters` : 'Looks good'}</span><span>{text.length}/500</span></div>
      {photo
        ? <div className="mt-3 relative w-28 h-28 rounded-md overflow-hidden"><img src={photo} alt="Your photo" className="w-full h-full object-cover" /><button onClick={() => setPhoto(null)} aria-label="remove photo" className="absolute top-0 right-0 w-11 h-11 grid place-items-center"><span className="w-8 h-8 rounded-full bg-[rgb(18_17_16/.7)] grid place-items-center"><X size={16} /></span></button></div>
        : <label className="mt-3 inline-flex items-center gap-2 rounded-md border-[1.5px] border-line px-4 min-h-11 text-ui font-semibold cursor-pointer"><Camera size={17} /> Add a photo <span className="text-muted font-normal">(optional)</span><input type="file" accept="image/*" aria-label="add a photo" className="sr-only" onChange={pick} /></label>}
      <p className="text-cap text-muted mt-3">You checked in here, so your rating counts. Saved on this device only for now.</p>
      <Button full className="mt-4" disabled={!ok} onClick={post}>Post review</Button>
    </Sheet>)
}

function HoursSheet({ sheet, onClose }) {
  const { nav } = useApp()
  const r = byId[sheet.placeId]
  return (
    <Sheet title={r.name} onClose={onClose}>
      <div className="text-ui">{r.street}, {r.hood} · {MILES[r.id]} mi</div>
      <div className="text-ui text-soft mt-1">{hoursText(r.id)}</div>
      <OpenStatus placeId={r.id} className="mt-2 text-ui" />
      <Button full className="mt-4" onClick={() => { onClose(); nav(`/go/${r.id}`) }}>Go there</Button>
    </Sheet>)
}

// A clip from the place page, closer up. Still a photo until real video exists. Information only.
function ClipSheet({ sheet, onClose }) {
  const { wants, toggleWant, say } = useApp()
  const r = byId[sheet.placeId], m = item(sheet.placeId, sheet.itemId)
  if (!r || !m) return null
  const on = wants(r.id, m.id), service = r.category === 'salons'
  return (
    <Sheet title={m.name} onClose={onClose}>
      <div className="relative h-[220px] rounded-md overflow-hidden bg-media"><DishArt mini iid={m.id} /></div>
      <div className="mt-3 flex items-baseline justify-between gap-3"><span className="text-cap text-muted min-w-0">{sheet.by ? `Clip by ${sheet.by}` : r.name}</span><span className="tabular font-bold">${m.price}</span></div>
      <p className="text-ui text-soft mt-1">{m.desc}</p>
      {!service && <Button full variant={on ? 'outline' : 'primary'} className="mt-4" icon={on ? <Icon.Check size={20} /> : <Icon.Save size={20} />} onClick={() => { toggleWant(r.id, m.id); buzz(5); say(on ? `${m.name} removed from Want to try` : `${m.name} saved to Want to try`) }}>{on ? 'In Want to try' : 'Want to try'}</Button>}
    </Sheet>)
}

export const PLACE_SHEETS = { review: ReviewSheet, hours: HoursSheet, clip: ClipSheet }
