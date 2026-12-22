import { useEffect, useState } from 'react'
import { useApp } from '../store'
import { isDemo } from '../demo'
import { CheckNote, useCheck } from '../CheckIn'
import { cutOf } from '../cuts'
import { success, tick } from '../fx'
import { Sheet, Bite, RatingInput, Icon } from '../ui'
import { usePaused } from '../quiet/state'
import { area } from './parts'

const WORDS = ['How was it?', 'Bad', 'Not great', 'Good', 'Great', 'Loved it']
function ReviewSheet({ sheet, onClose }) {
  const { uid, visited, nav, say, rate, myRating, doCheckIn, clearCheck, route } = useApp(), p = sheet.place, old = myRating(p) || sheet.mine, [stars, setStars] = useState(old?.stars || 0), [body, setBody] = useState(old?.body || ''), [busy, setBusy] = useState(false), [miss, setMiss] = useState(false), c = useCheck(p)
  useEffect(() => clearCheck, []) // eslint-disable-line react-hooks/exhaustive-deps
  if (!visited(p)) return <Sheet title={`Rate ${p.name}`} cut={cutOf(p).id} onClose={onClose}><p className="text-body">Ratings only come from people who were there. Check in at {p.name} first.</p><CheckNote check={c.stop} onSignIn={() => nav('/signin')} className="mt-4" /><Bite className="mt-5" icon={<Icon.Here />} busy={c.busy} sub={c.say || undefined} onClick={() => doCheckIn(p)}>Check in</Bite></Sheet>
  const paused = usePaused() && !isDemo(p), food = route.page === 'checkedin' ? undefined : cutOf(p).id // never the same dish twice in one view
  const post = async () => { if (busy) return; if (!stars) { setMiss(true); return } setBusy(true); const r = await rate(p, stars, body); if (!r) { setBusy(false); return } success(); if (!old) say('Your rating is up'); onClose() }
  if (paused) return <Sheet title={`Rate ${p.name}`} cut={food} onClose={onClose}><p className="text-body">Ratings are paused for a moment. Looking around works. Yours can wait until tomorrow.</p><Bite className="mt-6" icon={<Icon.Check />} onClick={onClose}>OK</Bite></Sheet>
  return (
    <Sheet title={`Rate ${p.name}`} cut={food} onClose={onClose}>
      <RatingInput value={stars} onChange={n => { setStars(n); setMiss(false); tick() }} />
      <p className="mt-1 text-center human text-say2" aria-live="polite">{miss ? 'Tap a star first' : WORDS[stars]}</p>
      <textarea value={body} onChange={e => setBody(e.target.value)} maxLength={500} rows={3} aria-label="Your review" placeholder="What did you get, and how was it? (optional)" className={`${area} mt-4`} />
      <Bite className="mt-4" busy={busy} icon={<Icon.Check />} onClick={post}>{old ? 'Save' : 'Post'}</Bite>
      <p className="mt-2.5 text-cap font-medium text-soft">{isDemo(p) || !uid ? 'Only you will see this. It stays on this phone.' : 'It shows people you were at this place, and when.'}</p>
    </Sheet>)
}
export default ReviewSheet
