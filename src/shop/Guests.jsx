// Guests.jsx — under the switches on Tonight: the week in one line, and what guests left behind. No views, no followers, no charts.
import { useState } from 'react'
import { useApp } from '../store'
import { fileUrl } from '../db'
import { isPractice } from '../demo'
import { people, setReply } from '../db/month'
import { Bite, Button, FoodTile, Icon, Sheet, Stars } from '../ui'
import Pop from './Pop'

const STARTS = { low: ['Thank you for telling us.', 'I am sorry about that.', 'Next time ask for me.'], high: ['Thank you for coming.'] }
function Reply({ r, onClose, onDone }) {
  const { say } = useApp(), [v, setV] = useState(r.reply || ''), [busy, setBusy] = useState(''), [bad, setBad] = useState(''), starts = STARTS[r.stars < 4 ? 'low' : 'high']
  const save = async (body, k) => { setBusy(k); const x = await setReply(r.id, body); setBusy(''); if (!x.ok) { setBad(x.say); return } await onDone(); say(body ? 'Your answer is up' : 'Your answer is gone'); onClose() }
  return (
    <Sheet title="Your answer" onClose={onClose}>
      <div className="flex items-center gap-3"><Stars n={r.stars} /><span className="text-ui font-semibold">{r.name}</span></div>{r.body && <p className="mt-2 text-body">{r.body}</p>}
      {!v && <div className="sp-chips">{starts.map(x => <button key={x} type="button" className="chip" onClick={() => setV(x + ' ')}>{x}</button>)}</div>}
      <textarea rows={4} maxLength={300} value={v} onChange={e => { setV(e.target.value); setBad('') }} aria-label="Your answer" placeholder="Write like you talk" className="field w-full mt-4 px-4 py-3 outline-none text-body" />
      <p className="mt-1.5 text-cap font-medium text-soft">Everyone can read this.</p>{bad && <p role="alert" className="mt-2 text-ui font-semibold text-danger">{bad}</p>}
      <Bite className="mt-4" icon={<Icon.Check />} busy={busy === 'save'} disabled={!v.trim() || v.trim() === (r.reply || '')} onClick={() => save(v.trim(), 'save')}>Put it up</Bite>
      {r.reply && <div className="mt-2"><Button variant="danger" busy={busy === 'del'} onClick={() => save('', 'del')}>Take my answer away</Button></div>}
    </Sheet>)
}
export default function Guests({ t, owner, place, go, reload }) {
  const [on, setOn] = useState(null), last = t.last_week, week = `${people(t.week)} this week${last ? `, ${last} the week before` : ''}.`
  return (
    <section className="gs">
      <div className="gs-week"><p className="text-body font-semibold">{t.week ? week : last ? `Nobody yet this week, ${last} the week before.` : 'Nobody checked in this week yet.'}</p>{t.go_week && <p className="mt-0.5 text-ui text-soft">{t.go_week} tapped Go there in the last 7 days.</p>}{t.table_card > 0 && <p className="mt-0.5 text-ui text-soft">{t.table_card === 1 ? 'Once' : `${t.table_card} times`} somebody opened your table card this week.</p>}
        {t.wants?.length > 0 && <p className="mt-0.5 text-ui text-soft">{t.wants.map(w => `${w.n} people want the ${w.name}`).join(', ')}.</p>}
        {owner && <Button variant="text" className="mt-1" onClick={() => go('month')}>See the whole month</Button>}</div>
      {(t.clips?.length > 0 || t.ratings?.length > 0) && <h2 className="display text-t3 mt-7">New from guests</h2>}{isPractice(place) && <p className="text-cap font-medium text-soft">Made-up guests and sample numbers.</p>}
      {t.clips?.length > 0 && <ul className="gs-clips">{t.clips.map(c => <li key={c.id}><FoodTile place={place} cover={fileUrl('clips', c.poster_path || (c.kind === 'image' ? c.media_path : null))} big className="!rounded-md w-full aspect-[3/4]" /><p className="mt-1.5 text-cap font-semibold line-clamp-2">{c.name} filmed {c.dish ? `the ${c.dish}` : 'here'}</p></li>)}</ul>}
      {t.ratings?.length > 0 && <ul className="mt-3">{t.ratings.map(r => <li key={r.id} className="gs-rate"><div className="flex items-center gap-3"><Stars n={r.stars} /><span className="text-cap font-semibold text-soft truncate">{r.name}</span></div>{r.body && <p className="mt-1.5 text-body [overflow-wrap:anywhere]">{r.body}</p>}{r.reply && <p className="gs-said"><b>You said</b> {r.reply}</p>}{owner && <Button variant="text" onClick={() => setOn(r)}>{r.reply ? 'Change your answer' : 'Answer'}</Button>}</li>)}</ul>}
      {on && <Pop onClose={() => setOn(null)}>{close => <Reply r={on} onClose={close} onDone={reload} />}</Pop>}
    </section>)
}
