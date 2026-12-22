// CheckIn.jsx — /checkin ("Where are you?": the phone's location against real places) and /checkin/done/:key, the moment you arrive.
// The server decides: within 150 m, once a day per place. doCheckIn in the store asks it; `check` holds its answer, ready to print.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { useApp } from './store'
import { byKey, miles, miText, metersTo, locationSteps, REACH } from './places'
import { useNear } from './near'
import { visible, covers } from './feed'
import { isDemo } from './demo'
import { reduced, impact, tick } from './fx'
import { chime } from './sound'
import { cutOf, cut } from './cuts'
import { ems, useFrame } from './fit'
import { run } from './motion'
import { Burger, burgerH, drop, rise, stampIn } from './Burger'
import { TryDemo, DemoCheckIn } from './Demo'
import { Icon, IconButton, CloseBtn, Bite, Button, BigName, Food, FoodTile, Failed, RowBones, OsmCredit, SearchField, RatingInput, Face, StatusTag, Who, toneOfFood, useBar, stamp, dayWord } from './ui'

const sizeSub = f => { addEventListener('resize', f); return () => removeEventListener('resize', f) }
/** Height of the app, followed when the phone turns. */
export const useTall = () => useSyncExternalStore(sizeSub, () => innerHeight, () => 844)
// Where the finger was last: the colour of Checked in opens from there.
let tapAt = null
if (typeof addEventListener === 'function') addEventListener('pointerdown', e => { tapAt = [e.clientX, e.clientY] }, { capture: true, passive: true })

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

const sameDay = t => !!t && new Date(t).toDateString() === new Date().toDateString()

/** The place you are standing in: its colour, its food, one button. */
function HereCard({ p, trip }) {
  const { doCheckIn, lastVisit, nav } = useApp(), c = cutOf(p), { busy, say, stop } = useCheck(p), f = useFrame(), done = sameDay(lastVisit(p))
  return (
    <li className="mx-5 mt-14 land:mt-9">
      <div className="on-food relative rounded-lg px-4 pt-4 pb-4 shadow-float" style={toneOfFood(c.id)} data-testid="here-card">
        <Food id={c.id} px={f < 360 ? 116 : 150} eager shadow rotate={6} className="absolute -right-3 -top-12 z-10 food-in" />
        <p className="human text-say2">{trip ? 'You made it to' : 'You are at'}</p>
        <BigName as="h2" name={p.name} width={f - 40 - 32 - (f < 360 ? 92 : 124)} max={40} lines={3} className="mt-0.5 min-h-[62px]" />
        <Bite className="mt-4" busy={busy} done={done} sub={done ? 'Already today. Open it again' : say || undefined} icon={<Icon.Here />} aria-label={done ? `Open your check-in at ${p.name}` : `Check in at ${p.name}`} onClick={() => (done ? nav(`/checkin/done/${p.key}`, { replace: true }) : doCheckIn(p))}>{done ? 'Checked in' : 'Check in'}</Bite>
      </div>
      <CheckNote check={stop} onSignIn={() => nav('/signin')} className="mt-3" />
    </li>)
}
function Row({ p, cover, near, away }) {
  const { doCheckIn, visited, lastVisit, nav, check } = useApp(), { busy, stop } = useCheck(p), wait = !busy && ['working', 'slow', 'slower'].includes(check.state), done = sameDay(lastVisit(p))
  return (
    <li><button type="button" disabled={wait} onClick={() => (done ? nav(`/checkin/done/${p.key}`, { replace: true }) : doCheckIn(p))} aria-label={near ? `Check in at ${p.name}` : `${p.name}, ${away}, too far to check in`} className={`row-press w-full px-5 py-2 min-h-20 flex items-center gap-4 text-left ${wait ? 'opacity-50' : ''}`}>
      <FoodTile place={p} cover={cover} size={near ? 64 : 52} /><span className="flex-1 min-w-0"><span className="flex items-center gap-2"><span className={`${near ? 'text-t4' : 'text-ui'} font-bold line-clamp-2 [overflow-wrap:anywhere]`}>{p.name}</span><StatusTag small visited={visited(p)} /></span><span className="mt-0.5 block text-cap font-semibold text-muted truncate">{busy ? check.text || 'One moment' : [away, p.street].filter(Boolean).join(', ')}</span></span>
      {near && <span aria-hidden className="btn btn-outline shrink-0" data-size="md">{busy ? <span className="spin w-5 h-5 rounded-full border-[3px] border-hair border-t-ink" /> : done ? 'Open' : 'Check in'}</span>}
    </button><CheckNote check={stop} onSignIn={() => nav('/signin')} className="mx-5 mb-3" /></li>)
}

/** No position: big, plain, and the two steps for this phone. */
function NoPlace({ denied, onRetry }) {
  const tallish = useTall() < 640 ? 165 : 210
  return (
    <div className="px-5 mt-2 flex-1 flex flex-col" data-testid="gps-off">
      <div className="relative z-10"><p className="human text-say2 max-w-[340px]">{denied ? 'Location is off, so we cannot tell.' : 'Your phone could not say.'}</p>
      {denied ? <><p className="mt-5 text-ui font-bold">Turn it on in two steps</p><Steps className="mt-2.5 max-w-[330px]" /></> : <p className="mt-4 text-ui text-soft max-w-[300px]">Step near a window or outside, then try again.</p>}</div>
      <div aria-hidden className="relative flex-1 min-h-[200px] land:min-h-[120px] overflow-x-clip -mx-5"><span className="absolute -right-8 bottom-3 w-[250px] h-[250px] max-[340px]:w-[190px] max-[340px]:h-[190px] land:w-[130px] land:h-[130px] rounded-full bg-tint" /><Food id="tomato" px={tallish} eager shadow className="absolute right-0 bottom-6 land:!w-[120px] land:!h-auto land:bottom-4" /></div>
      <div className="pt-3"><Bite onClick={onRetry} icon={<Icon.Locate />}>Try again</Bite><div className="mt-1 flex justify-center"><TryDemo /></div></div>
    </div>)
}

export function CheckIn() {
  const { need, back, findMe, gps, gpsState, trip, spot, doCheckIn, clearCheck, lastVisit, setSheet, feed, blocks } = useApp()
  const [q, setQ] = useState(''), [first, setFirst] = useState(true)
  const look = () => { clearCheck(); findMe({ fresh: true }).catch(() => {}).finally(() => setFirst(false)) }
  useEffect(() => { look() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const near = useNear(400, !!gps, 0.4), cov = useMemo(() => covers(visible(feed, blocks)), [feed, blocks])
  const slop = gps ? Math.min(100, gps.accuracy) : 0, inReach = p => metersTo(spot, p) <= REACH + slop
  const all = near.rows.map(r => r.place); if (trip && !all.some(p => p.key === trip.place.key)) all.unshift(byKey(trip.place.key) || trip.place)
  const list = all.filter(p => !q.trim() || p.name.toLowerCase().includes(q.trim().toLowerCase())).sort((a, b) => ((b.key === trip?.place.key) - (a.key === trip?.place.key)) || miles(spot, a) - miles(spot, b))
  const here = list.filter(inReach).sort((a, b) => sameDay(lastVisit(a)) - sameDay(lastVisit(b))), far = list.filter(p => !inReach(p)).slice(0, q ? 20 : 5), away = p => `${miText(miles(spot, p))} away`.replace(' ft ', ' feet ')
  const waiting = !gps && (gpsState === 'busy' || first), none = gps && near.state === 'ok' && !list.length
  return (
    <div className="min-h-full flex flex-col pb-[max(24px,env(safe-area-inset-bottom))]" data-testid="checkin">
      <div className="shrink-0 h-[calc(56px+env(safe-area-inset-top))] pt-[env(safe-area-inset-top)] px-2 flex items-center"><CloseBtn onClick={back} /></div>
      <div className="px-5"><BigName name="Where are you?" max={54} lines={1} className="whitespace-nowrap" /></div>
      {!gps && !waiting && <NoPlace denied={gpsState === 'denied'} onRetry={look} />}
      {waiting && <div className="mt-6" role="status" aria-label="Finding where you are"><p className="px-5 human text-say2 text-soft">Looking around you</p><div className="mt-4"><RowBones n={4} /></div></div>}
      {gps && <>
        <ul data-testid="here-list">
          {here[0] && !q && <HereCard key={here[0].key} p={here[0]} trip={here[0].key === trip?.place.key} />}
          {here.slice(q ? 0 : 1).length > 0 && <li className="px-5 pt-8 pb-1"><h2 className="display text-t3">{q ? 'Here' : 'Or one of these'}</h2></li>}
          {here.slice(q ? 0 : 1).map(p => <Row key={p.key} p={p} cover={cov[p.id]} near away={away(p)} />)}
          {!here.length && !none && list.length > 0 && !q && <li className="px-5 mt-2"><p className="human text-say2 text-soft max-w-[300px]">You are not at a place we know yet.</p></li>}
          {far.length > 0 && <li className="px-5 pt-9 pb-1"><h2 className="display text-t3">Too far to check in</h2></li>}
          {far.map(p => <Row key={p.key} p={p} cover={cov[p.id]} away={away(p)} />)}
        </ul>
        {near.state === 'busy' && !list.length && <div className="mt-5"><RowBones n={4} /></div>}
        {near.state === 'error' && <Failed className="mt-3" text="The map did not answer, so places may be missing." onRetry={near.retry} />}
        {q && near.state === 'ok' && !list.length && <p className="px-5 py-4 text-ui text-soft">No match close to you.</p>}
        {(all.length > 6 || q) && <SearchField className="mx-5 mt-4" value={q} onChange={setQ} label="Search close to you" />}
        {none && !q && <div className="flex-1 grid place-items-center text-center px-8 py-8" data-testid="none-near"><div><span className="relative grid place-items-center w-[190px] h-[190px] mx-auto"><span aria-hidden className="absolute inset-0 rounded-full bg-tint" /><Food id="tomato" px={176} shadow className="relative" /></span><p className="human text-say2 mt-5">No food places right around you.</p></div></div>}
        <div className="px-5 mt-4 flex flex-wrap items-center gap-x-6"><Button variant="text" onClick={() => need('add a place') || setSheet({ type: 'addplace', onAdd: doCheckIn })}>Not listed? Add it</Button>{!here.length && <TryDemo />}</div>
        <OsmCredit className="px-5 mt-auto pt-2" />
      </>}
    </div>)
}

// ---- Checked in
// Opens in the food's colour from the finger that pressed the button, over the screen it was pressed on. The page transition the app
// would play is ended at once: this is the transition.
function openFrom(el) {
  const page = el.closest('[data-page]'), box = page?.parentNode; if (!box || !document.documentElement.dataset.vt) return
  const old = [...box.children].find(n => n.inert && n.getAttribute('aria-hidden') === 'true' && n.style.zIndex === '45'), r = page.getBoundingClientRect(), [x, y] = tapAt ? [tapAt[0] - r.left, tapAt[1] - r.top] : [r.width / 2, r.height * 0.6]
  let copy = null; if (old) { copy = old.cloneNode(true); Object.assign(copy.style, { zIndex: page.style.zIndex, opacity: 1 }); box.insertBefore(copy, page); copy.scrollTop = old.scrollTop }
  ;[...box.children].forEach(n => n.getAnimations().forEach(a => { try { a.finish() } catch { /* already over */ } }))
  const R = Math.ceil(Math.hypot(Math.max(x, r.width - x), Math.max(y, r.height - y)))
  const a = page.animate([{ clipPath: `circle(26px at ${x}px ${y}px)` }, { clipPath: `circle(${R}px at ${x}px ${y}px)` }], { duration: 420, easing: 'cubic-bezier(.5,0,.2,1)', id: 'open' })
  a.finished.catch(() => {}).finally(() => copy?.remove())
}

export function CheckedIn({ p }) {
  const { lastVisit } = useApp(), at = lastVisit(p)
  if (at) return <Arrived key={p.key} p={p} at={at} />
  return isDemo(p) ? <DemoCheckIn p={p} /> : <NotYet p={p} />
}
function NotYet({ p }) {
  const { back, doCheckIn, nav, clearCheck } = useApp(), { busy, say, stop } = useCheck(p); useEffect(() => clearCheck, []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Standing p={p} onClose={back} human="Are you at" testid="not-yet"><CheckNote check={stop} onSignIn={() => nav('/signin')} className="mb-3 !text-ink [--color-soft:#57433A]" /><Bite icon={<Icon.Here />} busy={busy} sub={say || undefined} onClick={() => doCheckIn(p)}>Check in</Bite></Standing>)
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

/** Five stars, one tap saves. Then your words, whenever you like. */
function Rate({ p, box }) {
  const { rate, myRating, setSheet } = useApp(), mine = myRating(p), [now, setNow] = useState(null), stars = now ?? mine?.stars ?? 0
  const tap = async n => { tick(); setNow(n); await rate(p, n); setNow(null) }
  return (
    <div data-testid="rate" className="text-center">
      <p className="human text-say2" aria-live="polite">{mine && !now ? `You gave it ${mine.stars} star${mine.stars > 1 ? 's' : ''}` : 'How was it?'}</p>
      <div ref={box}><RatingInput value={stars} onChange={tap} size={42} className="mt-1" /></div>
      <div className="min-h-11">{!mine && !now && <p className="text-cap font-semibold text-muted">Saves right away</p>}{mine && !now && <div className="fade-up">{mine.body && <p className="text-ui text-soft line-clamp-2 [overflow-wrap:anywhere]">{mine.body}</p>}<Button variant="text" onClick={() => setSheet({ type: 'review', place: p, mine })}>{mine.body ? 'Edit' : 'Add a few words'}</Button></div>}</div>
    </div>)
}

function Arrived({ p, at }) {
  const { uid, feed, blocks, demo, go, nav, visitsOf, friendsAt, setSheet, clearCheck } = useApp()
  const [fresh] = useState(() => Date.now() - at < 6000 && !reduced()) // the entrance plays only when you have just walked in
  const f = useFrame(), tall = useTall(), c = cutOf(p), page = useRef(null), dish = useRef(null), name = useRef(null), hi = useRef(null), when = useRef(null), table = useRef(null), stars = useRef(null)
  const clips = useMemo(() => (isDemo(p) ? [...demo.mine, ...demo.clips] : visible(feed, blocks)).filter(x => x.place_id === p.id), [feed, blocks, demo, p]), cover = isDemo(p) ? null : covers(clips)[p.id], posted = clips.some(x => (isDemo(x) ? x.mine : x.user_id === uid))
  const prev = visitsOf(p)[1]?.at, friend = friendsAt(p)[0]?.person, side = f >= 480 && tall < 500
  // A burger place gets its name inside the burger, when it fits on one line and there is room for it.
  const w = Math.min(f - 48, 330, (tall - 470) / 1.02), stack = c.id === 'burger_2' && !cover && !side && w > 210 && w / ems(p.name) >= 38
  useBar(c.tone[0])
  useLayoutEffect(() => {
    if (!fresh) return undefined
    queueMicrotask(() => page.current && openFrom(page.current))
    rise(hi.current, { delay: stack ? 760 : 470 }); run(table.current, [{ transform: 'translateY(105%)' }, { transform: 'none' }], { duration: 420, delay: 130, easing: 'cubic-bezier(.32,.72,0,1)', fill: 'backwards', id: 'table' })
    drop(dish.current, { delay: 200, hit: 340, tilt: cover ? 0 : -13 }); stampIn(name.current, { delay: 540 }); rise(when.current, { delay: stack ? 820 : 760, y: 8 })
    const five = stars.current?.querySelectorAll('[role=radio]') || []; five.forEach((s, i) => run(s, [{ transform: 'scale(.2) rotate(-40deg)', opacity: 0, easing: 'cubic-bezier(.2,.9,.3,1)' }, { transform: 'scale(1.22) rotate(6deg)', opacity: 1, offset: 0.6 }, { transform: 'none', opacity: 1 }], { duration: 330, delay: 720 + i * 50, fill: 'backwards', id: 'star' }))
    const t = stack ? 0 : setTimeout(() => { impact(); chime() }, 738); return () => clearTimeout(t)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (Date.now() - at < 6000 && reduced()) chime(); return clearCheck }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const time = <p ref={when} className="mt-1.5 text-cap font-semibold">{stamp(at)}{prev ? `. Last time was ${dayWord(prev)}.` : p.street ? `, ${p.street}` : ''}</p>
  return (
    <div ref={page} className="on-food relative min-h-full flex flex-col land:grid land:grid-cols-2 overflow-x-clip" data-testid="checked-in">
      <div className="relative flex-1 flex flex-col min-h-0">
        {!stack && <span aria-hidden className="absolute inset-x-0 top-0 -bottom-20 land:bottom-0 overflow-clip"><span className="absolute left-1/2 -translate-x-1/2 bottom-5 w-[330px] h-[330px] rounded-full bg-circle" /></span>}
        <div className="absolute z-20 left-4 top-[max(14px,env(safe-area-inset-top))]"><IconButton label="Close" onClick={() => go('watch')} data-fx="x"><Icon.Close size={22} /></IconButton></div>
        <div className="relative z-10 px-5 pt-[calc(max(14px,env(safe-area-inset-top))+8px)] text-center flex flex-col items-center"><p ref={hi} className="human text-t1 px-12">You&#8217;re here.</p>
          {stack ? time : <><div ref={name} className="mt-2.5 max-[359px]:mt-2"><BigName name={p.name} max={tall < 640 ? 48 : 76} lines={2} className="!ml-0" /></div>{time}</>}</div>
        {stack ? <div className="relative z-10 flex-1 grid place-items-center pt-3" style={{ minHeight: burgerH(p.name, w, 92) }}><span aria-hidden className="absolute rounded-full bg-circle" style={{ width: w * 1.12, height: w * 1.12 }} /><Burger name={p.name} width={w} max={92} play={fresh ? 60 : null} onShut={fresh ? () => { impact(); chime() } : undefined} /></div>
          : <div aria-hidden className="relative z-10 flex-1 min-h-[136px]">
            <div ref={dish} className="absolute inset-x-0 top-2 -bottom-5 land:bottom-3 flex items-end justify-center pointer-events-none" style={{ transformOrigin: '50% 100%' }}>{cover ? <img src={cover} alt="" className="h-full max-h-[250px] w-auto aspect-square rounded-full object-cover ring-[6px] ring-white shadow-float" /> : <img src={cut(c.id, 'm')} alt="" className="food-shadow h-full max-h-[300px] w-[min(310px,82vw)] object-contain object-bottom" />}</div></div>}
      </div>
      <div ref={table} className="relative bg-white text-ink rounded-t-xl land:rounded-t-none land:self-stretch land:flex land:flex-col land:justify-center px-5 pt-9 pb-[max(14px,env(safe-area-inset-bottom))] [--color-soft:#57433A] [--color-muted:#75604F]" data-plate>
        <Rate p={p} box={stars} />
        {friend && <div className="mb-3 -mt-1 flex items-center gap-3 border-t border-hair pt-3"><Face p={friend} size={32} /><span className="flex-1 min-w-0 text-ui flex items-center gap-1.5 flex-wrap"><b><Who p={friend} onDemo={() => setSheet({ type: 'demo' })} /></b> was here too</span><Button variant="text" onClick={() => setSheet({ type: 'share', place: p, note: 'I made it here' })}>Tell {friend.name.split(' ')[0]}</Button></div>}
        {posted ? <Bite icon={<Icon.Check />} onClick={() => go('watch')}>Done</Bite> : <><Bite icon={<Icon.Camera />} sub={clips.length || cover ? undefined : 'The first one from here'} onClick={() => nav(`/create/${p.key}`)}>Post a photo or clip</Bite>
          <div className="mt-1 flex justify-center"><Button variant="text" className="px-4" onClick={() => go('watch')}>Done</Button></div></>}
      </div>
    </div>)
}
