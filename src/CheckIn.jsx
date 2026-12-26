// CheckIn.jsx — /checkin ("Where are you?": the phone's location against real places). The moment you arrive is Arrived.jsx.
// The server decides: within 150 m, once a day per place. doCheckIn in the store asks it; `check` holds its answer, ready to print.
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { useApp } from './store'
import { byKey, miles, miText, metersTo, locationSteps, REACH } from './places'
import { useNear } from './near'
import { visible, covers } from './feed'
import { wayOf } from './trip'
import { cutOf } from './cuts'
import { useFrame } from './fit'
import { TryDemo } from './Demo'
import { Icon, CloseBtn, Bite, Button, BigName, Food, FoodTile, Failed, RowBones, OsmCredit, SearchField, StatusTag, TopBar, toneOfFood } from './ui'

const sizeSub = f => { addEventListener('resize', f); return () => removeEventListener('resize', f) }
/** Height of the app, followed when the phone turns. */
export const useTall = () => useSyncExternalStore(sizeSub, () => innerHeight, () => 844)
/** What stopped a check-in, or how to turn the location on. Ink on a warm field, no box in a box. */
export function CheckNote({ check, onSignIn, className = '' }) {
  if (['idle', 'working', 'slow', 'slower', 'done'].includes(check.state)) return null
  return (
    <div role="alert" data-testid="checkin-note" className={`rounded-md bg-raised px-4 py-3.5 fade-up ${className}`}><p className="text-ui font-bold">{check.text}</p>{check.sub && <p className="mt-0.5 text-cap font-semibold text-soft">{check.sub}</p>}
      {check.code === 'denied' && <Steps />}{check.state === 'signin' && <Button size="md" variant="outline" className="mt-3" onClick={onSignIn}>Sign in</Button>}</div>)
}
const Steps = ({ className = 'mt-3' }) => <ol className={`space-y-2 ${className}`}>{locationSteps().map((t, i) => <li key={t} className="flex gap-3 text-ui font-semibold"><span className="display text-[20px] leading-[22px] w-4 shrink-0">{i + 1}</span>{t}</li>)}</ol>
/** The label on a check-in button and the line under it, while the server answers. */
export const useCheck = p => { const { check } = useApp(), mine = check.key === p.key, busy = mine && ['working', 'slow', 'slower'].includes(check.state); return { busy, say: busy ? check.text : '', stop: mine && !busy ? check : { state: 'idle' } } }

export { CheckedIn } from './Arrived'
export const sameDay = t => !!t && new Date(t).toDateString() === new Date().toDateString()

/** The place you are standing in: its colour, its food, one button. */
function HereCard({ p, trip }) {
  const { doCheckIn, lastVisit, nav } = useApp(), c = cutOf(p), { busy, say, stop } = useCheck(p), f = useFrame(), done = sameDay(lastVisit(p))
  return (
    <li className="mx-5 mt-14 land:mt-9">
      <div className="on-food relative rounded-lg px-4 pt-4 pb-4 shadow-float" style={toneOfFood(c.id)} data-testid="here-card">
        <Food id={c.id} px={f < 360 ? 116 : 150} eager shadow rotate={6} className="absolute -right-3 -top-12 z-10 food-in" />
        <p className="human text-say2">{trip ? 'You made it to' : 'You are at'}</p>
        <BigName as="h2" name={p.name} width={f - 40 - 32 - (f < 360 ? 92 : 124)} max={40} lines={3} className="mt-0.5 min-h-[62px]" />
        <Bite className="mt-4" busy={busy} done={done} sub={done ? 'Already today. Open it again' : say || 'See what to get'} icon={<Icon.Here />} aria-label={done ? `Open your check-in at ${p.name}` : `Check in at ${p.name}`} onClick={() => (done ? nav(`/checkin/done/${p.key}`, { replace: true }) : doCheckIn(p))}>{done ? 'Checked in' : <>I&#8217;m here</>}</Bite>
      </div>
      <CheckNote check={stop} onSignIn={() => nav('/signin')} className="mt-3" />
    </li>)
}
function Row({ p, cover, near, away }) {
  const { doCheckIn, visited, lastVisit, nav, check, spot, now } = useApp(), leg = wayOf(p, spot, now), { busy, stop } = useCheck(p), wait = !busy && ['working', 'slow', 'slower'].includes(check.state), done = sameDay(lastVisit(p))
  return (
    <li><button type="button" disabled={wait} onClick={() => (done ? nav(`/checkin/done/${p.key}`, { replace: true }) : near ? doCheckIn(p) : nav(`/go/${p.key}`))} aria-label={near ? `Check in at ${p.name}` : `${p.name}, ${away}. Go there`} className={`row-press w-full px-5 py-2 min-h-20 flex items-center gap-4 text-left ${wait ? 'opacity-50' : ''}`}>
      <FoodTile place={p} cover={cover} size={near ? 64 : 52} /><span className="flex-1 min-w-0"><span className="flex items-center gap-2"><span className={`${near ? 'text-t4' : 'text-ui'} font-bold line-clamp-2 [overflow-wrap:anywhere]`}>{p.name}</span><StatusTag small visited={visited(p)} /></span><span className="mt-0.5 block text-cap font-semibold text-muted truncate">{busy ? check.text || 'One moment' : [away, p.street].filter(Boolean).join(', ')}</span></span>
      {!near && !done && <span aria-hidden className="min-disc"><span className="mins">{leg.mins}</span><small>min</small></span>}
      {near && <span aria-hidden className="btn btn-outline shrink-0" data-size="md">{busy ? <span className="spin w-5 h-5 rounded-full border-[3px] border-hair border-t-ink" /> : done ? 'Open' : 'Check in'}</span>}
    </button><CheckNote check={stop} onSignIn={() => nav('/signin')} className="mx-5 mb-3" /></li>)
}

/** No position: big, plain, and the two steps for this phone. */
function NoPlace({ denied, still, onRetry }) { // still = tried again and nothing changed: say so, a button never answers with nothing
  const tallish = useTall() < 640 ? 165 : 210
  return (
    <div className="px-5 mt-2 flex-1 flex flex-col" data-testid="gps-off">
      <div className="relative z-10"><p className="human text-say2 max-w-[340px]">{denied ? 'Location is off, so we cannot tell.' : 'Your phone could not say.'}</p>
      {denied ? <><p className="mt-5 text-ui font-bold">Turn it on in two steps</p><Steps className="mt-2.5 max-w-[330px]" /></> : <p className="mt-4 text-ui text-soft max-w-[300px]">Step near a window or outside, then try again.</p>}</div>
      <div aria-hidden className="relative flex-1 min-h-[200px] land:min-h-[120px] overflow-x-clip -mx-5"><span className="absolute -right-8 bottom-3 w-[250px] h-[250px] max-[340px]:w-[190px] max-[340px]:h-[190px] land:w-[130px] land:h-[130px] rounded-full bg-tint" /><Food id="tomato" px={tallish} eager shadow className="absolute right-0 bottom-6 land:!w-[120px] land:!h-auto land:bottom-4" /></div>
      <div className="pt-3">{still && <p role="status" className="mb-2.5 text-ui font-bold">{denied ? 'Still off. Turn it on first, then try again.' : 'Still nothing. A step outside helps most.'}</p>}<Bite onClick={onRetry} icon={<Icon.Locate />}>Try again</Bite><div className="mt-1 flex justify-center"><TryDemo /></div></div>
    </div>)
}

export function CheckIn() {
  const { need, back, findMe, gps, gpsState, trip, spot, doCheckIn, clearCheck, lastVisit, setSheet, feed, blocks, tester } = useApp()
  const [q, setQ] = useState(''), [first, setFirst] = useState(true), [still, setStill] = useState(false)
  const look = () => { clearCheck(); return findMe({ fresh: true }).then(() => true, () => false).finally(() => setFirst(false)) }, again = async () => { setStill(false); setStill(!await look()) }
  useEffect(() => { look() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const near = useNear(400, !!gps, 0.4), cov = useMemo(() => covers(visible(feed, blocks)), [feed, blocks])
  const slop = gps ? Math.min(100, gps.accuracy) : 0, inReach = p => metersTo(spot, p) <= REACH + slop
  const all = near.rows.map(r => r.place); if (trip && !all.some(p => p.key === trip.place.key)) all.unshift(byKey(trip.place.key) || trip.place)
  const list = all.filter(p => !q.trim() || p.name.toLowerCase().includes(q.trim().toLowerCase())).sort((a, b) => ((b.key === trip?.place.key) - (a.key === trip?.place.key)) || miles(spot, a) - miles(spot, b))
  const here = list.filter(inReach).sort((a, b) => sameDay(lastVisit(a)) - sameDay(lastVisit(b))), far = list.filter(p => !inReach(p)).slice(0, q ? 20 : 5), away = p => `${miText(miles(spot, p))} away`.replace(' ft ', ' feet ')
  const waiting = !gps && (gpsState === 'busy' || first), none = gps && near.state === 'ok' && !list.length
  return (
    <div className="min-h-full flex flex-col pb-[max(24px,env(safe-area-inset-bottom))]" data-testid="checkin">
      <TopBar onClose={back} />
      <div className="px-5"><BigName name="Where are you?" max={54} lines={1} className="whitespace-nowrap" /></div>
      {!gps && !waiting && <NoPlace denied={gpsState === 'denied'} still={still} onRetry={again} />}
      {waiting && <div className="mt-6" role="status" aria-label="Finding where you are"><p className="px-5 human text-say2 text-soft">Looking around you</p><div className="mt-4"><RowBones n={4} /></div></div>}
      {gps && <>
        <ul data-testid="here-list">
          {here[0] && !q && <HereCard key={here[0].key} p={here[0]} trip={here[0].key === trip?.place.key} />}
          {here.slice(q ? 0 : 1).length > 0 && <li className="px-5 pt-8 pb-1"><h2 className="display text-t3">{q ? 'Here' : 'Or one of these'}</h2></li>}
          {here.slice(q ? 0 : 1).map(p => <Row key={p.key} p={p} cover={cov[p.id]} near away={away(p)} />)}
          {!here.length && !none && list.length > 0 && !q && <li className="px-5 mt-2"><p className="human text-say2 text-soft max-w-[300px]">You are not at a place we know yet.</p></li>}
          {far.length > 0 && <li className="px-5 pt-8 pb-1"><h2 className="text-ui font-bold text-soft">Not there yet?</h2></li>}
          {far.map(p => <Row key={p.key} p={p} cover={cov[p.id]} away={away(p)} />)}
        </ul>
        {near.state === 'busy' && !list.length && <div className="mt-5"><RowBones n={4} /></div>}
        {near.state === 'error' && <Failed className="mt-3" text="The map did not answer, so places may be missing." onRetry={near.retry} />}
        {q && near.state === 'ok' && !list.length && <p className="px-5 py-4 text-ui text-soft">No match close to you.</p>}
        {(all.length > 6 || q) && <SearchField className="mx-5 mt-4" value={q} onChange={setQ} label="Search close to you" />}
        {none && !q && <div className="flex-1 grid place-items-center text-center px-8 py-8" data-testid="none-near"><div><span className="relative grid place-items-center w-[190px] h-[190px] mx-auto"><span aria-hidden className="absolute inset-0 rounded-full bg-tint" /><Food id="tomato" px={176} shadow className="relative" /></span><p className="human text-say2 mt-5">No food places right around you.</p></div></div>}
        <div className="px-5 mt-4 flex flex-wrap items-center gap-x-6">{!tester && <Button variant="text" onClick={() => { const x = { type: 'addplace', onAdd: doCheckIn }; if (!need('add a place', 'setSheet', x)) setSheet(x) }}>Not listed? Add it</Button>/* a test puts nothing on everybody's map */}{!here.length && <TryDemo />}</div>
        <OsmCredit className="px-5 mt-auto pt-2" />
      </>}
    </div>)
}

/** A page in a place's colour: a spoken line, the name, its food, something at the foot. */
export function Standing({ p, human, onClose, children, testid, note }) {
  const tall = useTall(), c = cutOf(p)
  return (
    <div className="on-food min-h-full flex flex-col" data-testid={testid}>
      <div className="pt-[max(14px,env(safe-area-inset-top))] px-4"><CloseBtn light onClick={onClose} /></div>
      <div className="relative z-10 px-5 pt-5"><p className="human text-say">{human}</p><BigName name={p.name} max={tall < 640 ? 50 : 76} lines={3} className="mt-1" />{note}</div>
      <div aria-hidden className="relative flex-1 min-h-[170px] land:min-h-[74px] overflow-x-clip"><span className="absolute rounded-full bg-circle w-[360px] h-[360px] max-[340px]:w-[270px] max-[340px]:h-[270px] land:w-[250px] land:h-[250px] -right-[70px] top-1/2 -translate-y-1/2" /><Food id={c.id} px={tall < 460 ? 150 : tall < 640 ? 190 : 310} eager shadow className="absolute -right-8 top-1/2 -translate-y-1/2" /></div>
      <div className="relative px-5 pb-[max(18px,env(safe-area-inset-bottom))]">{children}</div>
    </div>)
}
