// AskFriends.jsx — "Where are we eating?", made in one sheet: up to four places, a time, send. Open it with
//   setSheet({ type: 'share', what: 'ask', place })     from one place (places: [..] = more of them)
//   setSheet({ type: 'share', what: 'ask', again: plan, take })     new places for a plan where none worked, same link
//   setSheet({ type: 'share', what: 'ask', practice: true, places })     the practice: demo places, demo friends, nothing leaves the phone
import { useEffect, useMemo, useRef, useState } from 'react'
import { useApp } from '../store'
import { isDemo } from '../demo'
import { metersTo, openNear, PLACES } from '../places'
import { openState } from '../hours'
import { useNear } from '../near'
import { covers, visible } from '../feed'
import { impact, success, tick } from '../fx'
import { popIn, shake } from '../motion'
import { planMake, planAgain, planOff, planVote, planUrl, openPlan } from '../db/plans'
import { friendText, LAST, localInput, phl, whenChips, whenLine } from '../plan/words'
import { usePeople } from '../people'
import { isPractice } from '../practice/door'
import { Sheet, Bite, Chip, Face, FoodTile, Icon, Button } from '../ui'
import '../friends.css'

const VOTERS = ['demo-u-maya', 'demo-u-dev', 'demo-u-nia'], MAX = 4, WHY = { network: 'No connection. Nothing was sent.', slow: 'That is ten plans today. Try again tomorrow.', time: 'Pick a time that is still to come.', off: 'Plans are not working right now.' }
function AskFriends({ sheet, onClose }) {
  const app = useApp(), { spot, now, saves, feed, blocks, ensure, nav, say, need, guest, me } = app, again = sheet.again, prac = !!sheet.practice || isPractice(again?.id), near = useNear(1000, prac ? null : true), { friends: real } = usePeople(), friends = prac ? VOTERS.map(id => app.demo.people[id]) : real
  const [list, setList] = useState(() => (sheet.places || [sheet.place]).filter(p => p && isDemo(p) === prac).slice(0, MAX)), [when] = useState(() => whenChips()), [pick, setPick] = useState(when.first), [other, setOther] = useState(null), [to, setTo] = useState(prac ? VOTERS : []), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [made, setMade] = useState(null), plates = useRef(null), clock = useRef(null), [t0] = useState(Date.now)
  const at = again ? again.eat : pick === 'other' ? other : when.chips.find(c => c.id === pick).at, then = useMemo(() => phl(Math.max(at, t0)), [at, t0]), cov = useMemo(() => covers(prac ? app.demo.clips : visible(feed, blocks)), [feed, blocks]) // eslint-disable-line react-hooks/exhaustive-deps
  const has = p => list.some(x => x.key === p.key), shut = p => { const st = openState({ ...p, shut: null }, then); return st.known && !st.open }
  // Saved places first, then the nearest: only ones that can work at that time stand in front.
  const more = useMemo(() => {
    if (prac) return Object.values(app.demo.places).filter(p => !again?.options.some(o => o.place_id === p.id))
    const kept = [...PLACES.values()].filter(p => !p.gone && p.id && saves[p.id]), l = [...kept, ...openNear(spot, now, 24).map(r => r.place)], out = [...new Map(l.map(p => [p.key, p])).values()].filter(p => !again?.options.some(o => o.place_id === p.id)); return out.sort((a, b) => shut(a) - shut(b)).slice(0, 14)
  }, [near.rows, saves, then]) // eslint-disable-line react-hooks/exhaustive-deps
  const add = p => { if (list.length >= MAX) { shake(plates.current); impact(); return } tick(); setErr(''); setList(l => [...l, p]) }, drop = p => { tick(); setList(l => l.filter(x => x.key !== p.key)) }
  useEffect(() => { const e = plates.current?.children[list.length - 1]?.firstElementChild; if (e && list.length > 1) popIn(e, { from: 0.4 }) }, [list.length])
  // Something changed after the plan was made but before it went out: that plan is off, the next tap makes a new one.
  useEffect(() => { if (made) { planOff(made.id); setMade(null) } }, [list, pick, other, to]) // eslint-disable-line react-hooks/exhaustive-deps
  const text = friendText({ names: list.length ? list.map(p => p.name) : ['', ''], at: Math.max(at, t0), now: t0 })
  const out = async m => { // the phone's own share sheet; without one the message is copied
    const all = `${m.text} ${m.url}`
    try { if (navigator.share) await navigator.share({ text: all }); else { await navigator.clipboard.writeText(all); say('Copied. Paste it in your group chat.') } } catch (e) { if (e.name === 'NotAllowedError') { setMade(m); setBusy(false); return } }
    openPlan(m.token, nav) // it closes the sheet too
  }
  const send = async () => {
    if (busy) return; if (made) { out(made); return }
    if (!list.length) { setErr('Pick a place first.'); impact(); return }
    const no = list.find(shut); if (no && list.length > 0) { setErr(`${no.name} is closed then. Take it off or pick another time.`); impact(); return }
    if (!prac && need('ask your friends', 'setSheet', sheet)) return
    setBusy(true); setErr('')
    try {
      const rows = await Promise.all(list.map(async p => ({ id: prac ? p.id : await ensure(p), meters: prac ? 0 : metersTo(spot, p), clip: sheet.clip && p.key === sheet.place?.key ? sheet.clip.id : null })))
      if (again) { const r = await planAgain(again.id, rows); if (r.ok === false) { setErr(WHY[r.reason] || 'That did not go through. Try again.'); setBusy(false); return } sheet.take?.(r); onClose(); say('New places, same link'); return }
      const r = await planMake(rows, at, to); if (!r.ok) { setErr(WHY[r.reason] || 'That did not go through. Try again.'); setBusy(false); return }
      if (rows.length === 1) planVote(r.token, { answer: 'vote', picks: [rows[0].id], name: me?.name.split(' ')[0] || (prac ? 'You' : undefined) }) // you asked for this one: you are in
      success(); if (prac) { openPlan(r.token, nav); return } await out({ id: r.id, token: r.token, url: planUrl(r.token), text })
    } catch { setErr('No connection. Nothing was sent.'); setBusy(false) }
  }
  const setClock = v => { const x = Date.parse(v); if (!x) return; setOther(Math.min(Math.max(x, Date.now()), Date.now() + LAST)); setPick('other') }
  return (
    <Sheet title={again ? 'Try others' : 'Ask friends'} onClose={onClose}>
      <ul ref={plates} className="pp-plates" data-testid="ask-places">{Array.from({ length: MAX }, (_, i) => { const p = list[i]; return <li key={p?.key || i}>{p
        ? <button type="button" onClick={() => drop(p)} aria-label={`Take ${p.name} off`}><span className="pp-plate"><FoodTile place={p} cover={cov[p.id]} big className="absolute inset-0 !rounded-full" /><span className="pp-x" aria-hidden><Icon.Close size={13} /></span></span><span className={`mt-1.5 text-mini font-bold line-clamp-2 [overflow-wrap:anywhere] ${shut(p) ? 'text-danger' : ''}`}>{shut(p) ? 'Closed then' : p.name}</span></button>
        : <span><span className="pp-plate pp-none" aria-hidden>{i === list.length && <Icon.Plus size={22} />}</span></span>}</li> })}</ul>
      {list.length < MAX && more.some(p => !has(p)) && <><p className="human text-say3 mt-4">{list.length === 0 ? 'Where could you go?' : list.length === 1 ? 'Add a few and they vote.' : 'One more?'}</p>
        <ul className="pp-more" data-testid="ask-more">{more.filter(p => !has(p)).map(p => { const no = shut(p); return <li key={p.key}><button type="button" onClick={() => add(p)} disabled={no} aria-label={`Add ${p.name}${no ? ', closed then' : ''}`}><FoodTile place={p} cover={cov[p.id]} size={76} /><span className="mt-1.5 text-mini font-bold line-clamp-2 [overflow-wrap:anywhere]">{p.name}</span>{no && <span className="block text-mini font-medium text-muted">Closed then</span>}</button></li> })}</ul></>}
      {!again && <><div className="q-chips !px-5 -mx-5 mt-4 !pb-0" role="group" aria-label="When">{when.chips.map(c => <Chip key={c.id} on={pick === c.id} onClick={() => { tick(); setPick(c.id) }}>{c.label}</Chip>)}
        <span className="relative shrink-0"><Chip on={pick === 'other'} data-float tabIndex={-1} onClick={() => { try { clock.current.showPicker() } catch { clock.current.focus() } }}>{pick === 'other' ? whenLine(other).replace(' at ', ', ') : 'Another time'}</Chip><input ref={clock} type="datetime-local" className="pp-clock" aria-label="Another time" min={localInput(t0)} max={localInput(t0 + LAST)} step={900} onChange={e => setClock(e.target.value)} /></span></div>
        {friends.length > 0 && <div className="mt-4"><p className="text-cap font-semibold text-soft">{prac ? 'These three vote. They are made up:' : 'Friends in here see it at once:'}</p><ul className="pp-row">{friends.slice(0, 12).map(f => { const on = to.includes(f.id); return <li key={f.id}><button type="button" aria-pressed={on} aria-label={`Ask ${f.name} too`} onClick={() => { tick(); setTo(l => (on ? l.filter(x => x !== f.id) : [...l, f.id])) }}><span className="pp-face"><Face p={f} size={52} />{on && <span className="q-pick !right-[-4px] !top-[-4px]"><Icon.Check size={14} /></span>}</span><span className="block mt-1 text-mini font-bold truncate">{f.name.split(' ')[0]}</span></button></li> })}</ul></div>}
        <p className="pp-say" aria-label="Your message">{text}{!prac && <> <span>scrollbite/t</span></>}</p></>}
      <div className="pp-foot">{err && <p role="alert" className="mb-2 text-ui font-semibold text-danger">{err}</p>}
      <Bite busy={busy} icon={again || prac ? <Icon.Check /> : <Icon.Share />} onClick={send} sub={again ? undefined : prac ? 'Practice. Nothing leaves this phone' : made ? 'It is ready. Tap once more' : 'They vote without an account'} aria-label={again ? 'Ask again' : prac ? 'Ask them' : 'Send the link'}>{again ? 'Ask again' : prac ? 'Ask them' : 'Send the link'}</Bite>
      {guest && !prac && <Button variant="text" className="mt-1" onClick={onClose}>Not now</Button>}</div>
    </Sheet>)
}
export default AskFriends
