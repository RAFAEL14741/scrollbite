import { useEffect, useState } from 'react'
import { useApp } from '../store'
import { isDemo } from '../demo'
import { CheckNote, useCheck } from '../CheckIn'
import { cutOf } from '../cuts'
import { success, tick } from '../fx'
import { GOOD, PAID, canAdd, placeSays, visitMore } from '../db/visits'
import { Sheet, Bite, Button, RatingInput, Icon } from '../ui'
import { usePaused } from '../quiet/state'
import { area } from './parts'

const WORDS = ['How was it?', 'Bad', 'Not great', 'Good', 'Great', 'Loved it']
/** After the stars, one more question at the very most, taking turns: what you paid until three people have said it, then what the place is good for.
 *  -> { kind: 'paid' | 'good', title, options: [[value, words]] } or null while it is not known which. */
export function useExtra(p) {
  const [q, setQ] = useState(null)
  useEffect(() => { let on = true; placeSays([p.id]).then(r => { if (on) setQ((r[p.id]?.payers || 0) < 3 ? { kind: 'paid', title: 'About how much was yours?', options: PAID.map((t, i) => [i, t]).slice(1) } : { kind: 'good', title: 'What is it good for?', options: Object.entries(GOOD) }) }); return () => { on = false } }, [p.id])
  return q
}
export function Extra({ p, onDone, className = '' }) {
  const q = useExtra(p), { say, lastVisit } = useApp(), [got, setGot] = useState(null), late = !canAdd(lastVisit(p))
  useEffect(() => { if (late) onDone() }, [late]) // eslint-disable-line react-hooks/exhaustive-deps -- an older visit cannot take an answer any more, so nothing is asked
  const tap = async v => { if (got !== null) return; tick(); setGot(v); const r = await visitMore(p, { [q.kind]: v }); if (!r.ok) say(r.reason === 'network' ? 'No connection. That was not saved.' : 'That was not saved.'); setTimeout(onDone, r.ok ? 520 : 0) }
  if (!q || late) return null
  return (
    <div className={`${className} fade-up`} data-testid="extra" data-kind={q.kind}>
      <p className="text-ui font-bold">{q.title}</p>
      <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label={q.title}>{q.options.map(([v, t]) => <button key={v} type="button" aria-pressed={got === v} className="chip" onClick={() => tap(v)}>{got === v && <Icon.Check size={14} />}{t}</button>)}</div>
      <Button variant="text" onClick={onDone}>Skip</Button>
    </div>)
}

function ReviewSheet({ sheet, onClose }) {
  const { uid, visited, nav, say, rate, myRating, lastVisit, doCheckIn, clearCheck, route } = useApp(), p = sheet.place, old = myRating(p) || sheet.mine, [stars, setStars] = useState(old?.stars || 0), [body, setBody] = useState(old?.body || ''), [busy, setBusy] = useState(false), [miss, setMiss] = useState(false), c = useCheck(p), paused = usePaused() && !isDemo(p)
  const [more, setMore] = useState(!!sheet.more && canAdd(lastVisit(p))) // the stars are in: the one extra question
  useEffect(() => clearCheck, []) // eslint-disable-line react-hooks/exhaustive-deps
  if (!visited(p)) return <Sheet title={`Rate ${p.name}`} cut={cutOf(p).id} onClose={onClose}><p className="text-body">Ratings only come from people who were there. Check in at {p.name} first.</p><CheckNote check={c.stop} onSignIn={() => nav('/signin')} className="mt-4" /><Bite className="mt-5" icon={<Icon.Here />} busy={c.busy} sub={c.say || undefined} onClick={() => doCheckIn(p)}>Check in</Bite></Sheet>
  const food = route.page === 'checkedin' ? undefined : cutOf(p).id // never the same dish twice in one view
  if (more && !isDemo(p)) return <Sheet title="Thank you" cut={food} onClose={onClose}><p className="human text-say2">One small thing, for the next person.</p><Extra p={p} onDone={onClose} className="mt-5 min-h-[150px]" /></Sheet>
  const post = async () => { if (busy) return; if (!stars) { setMiss(true); return } setBusy(true); const r = await rate(p, stars, body); if (!r) { setBusy(false); return } success(); if (!old) say('Your rating is up'); if (old || isDemo(p) || !canAdd(lastVisit(p))) onClose(); else setMore(true) }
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
