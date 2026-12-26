// sheets/Going.jsx — three small sheets around a trip: when (Later), it was closed (Closed), and "check me in by itself" (AutoHere).
import { useEffect, useMemo, useState } from 'react'
import { useApp } from '../store'
import { openNear } from '../places'
import { placeTell } from '../db/visits'
import { useShopPage, withHours } from '../db/shops'
import { at12, leaveAt, wayOf } from '../trip'
import { instead, laterWord, slots } from '../tripday'
import { clock } from '../hours'
import { cutOf } from '../cuts'
import { tick, success } from '../fx'
import { Sheet, Bite, Button, Chip, BigName, Food, Icon, toneOfFood } from '../ui'
import { useFrame } from '../fit'
import '../going.css'

/** When do you want to eat? Only half hours you can make and while it is open. */
export function Later({ sheet, onClose }) {
  const { now, startTrip, spot, trip, nav, route } = useApp(), p = sheet.place, more = sheet.more || {}, mins = more.mins || (spot.real && !spot.rough ? wayOf(p, spot, now).mins : 0), page = useShopPage(p)
  const [l, first] = useMemo(() => { const a = slots(withHours(p, page, now), now, mins); return [a, a[Math.min(a.length - 1, now.mins < 1080 ? Math.max(0, a.findIndex(x => x.mins >= 1140)) : 1)] || a[0]] }, [page]) // eslint-disable-line react-hooks/exhaustive-deps -- the shop's own hours may come a moment later
  const [ms, setMs] = useState(trip?.when), t = l.find(x => x.ms === ms) || first
  if (!t) return <Sheet title="When?" onClose={onClose}><p className="text-body">Too late for today. Save it for tomorrow.</p><Bite className="mt-6" icon={<Icon.Check />} onClick={onClose}>OK</Bite></Sheet>
  const plan = { when: t.ms, mins, mode: more.mode || 'walk' }, go = () => { success(); startTrip(p, { ...more, ...plan }); if (route.page === 'go') onClose(); else nav(`/go/${p.key}`) }
  return (
    <Sheet title={laterWord(now)} cut={cutOf(p).id} onClose={onClose}>
      <div className="flex flex-wrap gap-2" role="group" aria-label="When you want to eat">{l.map(x => <Chip key={x.ms} on={x === t} onClick={() => { tick(); setMs(x.ms) }}>{clock(x.mins)}</Chip>)}</div>
      <p className="human text-say2 mt-6" aria-live="polite">{p.name} at {clock(t.mins)}.{mins ? ` Leave at ${at12(leaveAt(plan), now)}.` : ''}</p>
      <Bite className="mt-6" icon={<Icon.Check />} onClick={go}>I&#8217;m going</Bite>
      <p className="mt-2.5 text-cap font-medium text-soft">Next you can put it in your calendar, so your phone tells you.</p>
    </Sheet>)
}

/** You stand at a locked door. The next place comes first, what happened here is one tap under it. */
export function Closed({ sheet, onClose }) {
  const { spot, now, ensure, closeTrip, nav, say, touch, uid, need } = useApp(), p = sheet.place, [what, setWhat] = useState('shut'), [busy, setBusy] = useState(false), W = Math.min(useFrame(), 480) - 40
  const next = useMemo(() => instead(p, openNear(spot, now, 40, undefined, 3), x => cutOf(x).id), []) // eslint-disable-line react-hooks/exhaustive-deps
  const n = next?.place, food = n && cutOf(n), way = n && wayOf(n, spot, now)
  const done = async go => {
    if (busy) return; setBusy(true)
    if (uid) { let r; try { r = await placeTell({ ...p, id: await ensure(p) }, what) } catch { r = { ok: false, reason: 'network' } }
      if (!r.ok) say(r.reason === 'slow' ? 'That is a lot of closed doors for one day. Rafael will look.' : 'Your note did not go through.') }
    closeTrip(false); touch(); nav(go ? `/go/${n.key}` : '/pick') // a page takes the place of the open sheet: closing it first would step back over it
  }
  useEffect(() => { if (!uid && !n) need('say that a place is closed', null) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Sheet title="Sorry" onClose={onClose}>
      <p className="human text-say2">That one is on us.</p>
      {n && <div className="on-food relative mt-10 rounded-lg px-4 pt-4 pb-4" style={toneOfFood(food.id)} data-testid="next-one"><Food id={food.id} px={128} eager shadow rotate={6} className="absolute -right-2 -top-12" /><p className="text-cap font-semibold">{food.id === cutOf(p).id ? 'Open now, same food' : 'Open now'}</p><div className="min-h-[56px] mt-0.5"><BigName as="h4" name={n.name} max={36} lines={2} width={W - 32 - 104} /></div>
        <Bite className="mt-3" busy={busy} mins={way.real ? way.mins : undefined} icon={<Icon.Go />} sub={way.arrive || undefined} aria-label={`Next one: ${n.name}`} onClick={() => done(true)}>Next one</Bite></div>}
      {uid && <><p className="mt-6 text-ui font-bold">What did you find?</p><div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="What did you find?"><Chip on={what === 'shut'} onClick={() => { tick(); setWhat('shut') }}>Just closed now</Chip><Chip on={what === 'gone'} onClick={() => { tick(); setWhat('gone') }}>Closed for good</Chip></div>
        <p className="mt-2 text-cap font-medium text-soft">{what === 'shut' ? 'We tell everybody for the next three hours.' : 'When a second person says so too, it leaves the map.'}</p></>}
      {!n ? <Bite className="mt-6" busy={busy} onClick={() => done(false)}>Pick something else</Bite> : <div className="mt-2 flex justify-center"><Button variant="text" onClick={() => done(false)}>Something else</Button></div>}
    </Sheet>)
}

const Opt = ({ v, now, set, title, sub }) => <button type="button" role="radio" aria-checked={now === v} onClick={() => set(v === 'no' ? false : v)} className="row-press w-full min-h-[72px] flex items-center gap-4 py-2 text-left"><span className="flex-1 min-w-0"><span className="block text-t4 font-bold">{title}</span><span className="block mt-0.5 text-cap font-medium text-soft">{sub}</span></span><span aria-hidden className={`w-8 h-8 rounded-full grid place-items-center shrink-0 ${now === v ? 'bg-ink text-white' : 'shadow-[inset_0_0_0_1.5px_#8A6F55]'}`}>{now === v && <Icon.Check size={17} />}</span></button>
/** Asked once, off until somebody says yes, and always changeable here. sheet.after = right after "Yes, I went" or a check-in by hand. */
export function AutoHere({ sheet, onClose }) {
  const { phone, setP, findMe, gps } = useApp(), first = phone.autoHere === null || phone.autoHere === false && sheet.after, now_ = phone.autoHere || 'no'
  const set = v => { tick(); setP('autoHere', v); if (v && !phone.loc && !gps) findMe().catch(() => {}) }
  if (first) return (
    <Sheet title="Next time by itself?" cut="toast" onClose={() => { if (phone.autoHere === null) setP('autoHere', false); onClose() }}>
      <p className="text-body">Open ScrollBite at the place and you&#8217;re checked in. No tap, nothing to remember.</p>
      <Bite className="mt-6" icon={<Icon.Here />} onClick={() => { set('trip'); onClose() }}>Yes, do that</Bite>
      <div className="mt-1 flex justify-center"><Button variant="text" onClick={() => { setP('autoHere', false); onClose() }}>I&#8217;ll tap it myself</Button></div>
      <p className="mt-2 text-cap font-medium text-soft">Only while the app is open, and only for places you were heading to. You can stop it any time.</p>
    </Sheet>)
  return (
    <Sheet title="Check me in" onClose={onClose}>
      <p className="human text-say2">When you open ScrollBite there.</p>
      <div className="lines mt-3" role="radiogroup" aria-label="Check me in by itself"><Opt now={now_} set={set} v="trip" title="Where I&#8217;m heading" sub="The place you pressed Start for." /><Opt now={now_} set={set} v="any" title="Every place I&#8217;m in" sub="Only when your phone is sure which one it is." /><Opt now={now_} set={set} v="no" title="Never" sub="You tap I&#8217;m here yourself." /></div>
      <Bite className="mt-5" icon={<Icon.Check />} onClick={onClose}>Done</Bite>
    </Sheet>)
}
