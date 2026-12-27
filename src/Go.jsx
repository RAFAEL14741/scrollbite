// Go.jsx — /go/:key: the way there. Before you leave: minutes, the clip you chose, one button that starts leading you, on this map, turn by turn (guide.js,
// Guide.jsx), and a quiet one beside it for Google Maps, Apple Maps or Waze (sheets/Maps.jsx). Stopped on the way: how much is left, and the walk as a line
// that ends at the food. At the door: I'm here, or "It's closed". Planned for later: the time, and a reminder for the calendar.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useApp } from './store'
import { driveMins, walkMins, miText, nextOpen, locationSteps, metersTo, outOfTown, REACH } from './places'
import { arrival, openState } from './hours'
import { shopState, useShopPage, withHours } from './db/shops'
import { getWay } from './routes'
import { cutAt } from './way'
import { began, keepOn, useGuide, wasOn } from './guide'
import { GuideFoot, MapButtons, NeedLocation, Turn } from './Guide'
import { isDemo } from './demo'
import { visible, coverUrl, mediaUrl } from './feed'
import { cut, cutOf } from './cuts'
import { wanted } from './dishes'
import { shareUrl } from './invite'
import { inApp, outside } from './inapp'
import { at12, doneOf, leaveAt, wayOf } from './trip'
import { calendar, cutRoute, laterWord, slots } from './tripday'
import { reduced, tick } from './fx'
import { PlaceMap } from './Map'
import { DemoGo } from './DemoGo'
import { saveFor } from './Watch'
import { useFrame } from './fit'
import { Icon, Bite, Button, ButtonRow, IconButton, BigName, Food, Segmented, OpenStatus, Switch, TopBar } from './ui'
import './going.css'

/** What a check-in at this place says while it runs slowly, and why it stopped. Nothing when there is nothing to say.
 *  It goes with the note; keep = the page clears it itself (here the note moves between two sheets while a check-in still runs). */
export function CheckNote({ place, className = '', keep = false }) {
  const { check, clearCheck } = useApp(), me = check.key === place.key
  useEffect(() => (keep ? undefined : () => clearCheck()), []) // eslint-disable-line react-hooks/exhaustive-deps
  if (!me || !check.text || check.state === 'done') return null
  const wait = /^slow/.test(check.state)
  return (
    <div role="status" data-testid="check-note" data-state={check.state} className={`rounded-md bg-raised pl-4 pr-1 py-2 flex items-start gap-1 fadein ${className}`}>
      <div className="flex-1 min-w-0 py-1"><p className="text-ui font-bold">{check.text}</p>{check.sub && <p className="text-cap font-semibold text-soft mt-0.5">{check.sub}</p>}
        {check.code === 'denied' && <ol className="mt-1.5 text-cap font-semibold text-soft list-decimal pl-4">{locationSteps().map(s => <li key={s}>{s}</li>)}</ol>}</div>
      {!wait && <IconButton variant="plain" label="Close this message" onClick={clearCheck}><Icon.Close size={18} /></IconButton>}
    </div>)
}
export const checking = (check, place) => check.key === place.key && ['working', 'slow', 'slower'].includes(check.state)

/** The clip you chose, playing without sound in a small upright frame. A photo, or a clip that cannot play here, is its picture. */
function Chosen({ clip, trip }) {
  const v = useRef(null), src = clip?.kind === 'video' ? mediaUrl(clip) : null, pic = clip ? coverUrl(clip) : trip?.clip?.cover, [bad, setBad] = useState(false)
  useEffect(() => { if (v.current && !reduced()) { v.current.muted = true; v.current.play?.().catch(() => {}) } }, [src])
  return <div className="go-clip" aria-hidden data-testid="go-clip">{pic && <img src={pic} alt="" />}{src && !bad && !reduced() && <video ref={v} src={src} poster={pic || undefined} muted loop playsInline autoPlay preload="metadata" disablePictureInPicture onError={() => setBad(true)} />}</div>
}
/** A new answer for the way: without a live one the line that is there stays, only the minutes and miles are the new estimate. */
const newer = (old, x) => (x.live || !old?.live ? x : { ...old, mins: x.mins, miles: x.miles })
const Dot = () => <span aria-hidden className="mx-1.5 inline-block w-[4px] h-[4px] rounded-full bg-current align-middle" />

export default function Go({ p }) { return isDemo(p) ? <DemoGo p={p} /> : p.away ? <NotOut p={p} /> : <RealGo p={p} /> }
/** A seller without a live spot: there is nowhere to go yet, and it says so. */
function NotOut({ p }) {
  const { back, isSaved, toggleSave, openPlace, trip, endTrip } = useApp(), saved = isSaved(p), food = cutOf(p)
  return (
    <div className="min-h-full flex flex-col" data-testid="go" data-state="notout">
      <TopBar onBack={back} />
      <div className="flex-1 px-5 max-w-[560px] w-full mx-auto"><Food id={food.id} px={170} eager shadow rotate={6} /><p className="human text-say2 mt-4">{p.say}</p><BigName name={p.name} max={56} lines={3} className="mt-1" /><p className="mt-3 text-body text-soft">There is nowhere to go yet. You can go there and check in while they are out.</p></div>
      <div className="px-5 pt-4 pb-[max(16px,env(safe-area-inset-bottom))] max-w-[560px] w-full mx-auto">
        <Bite icon={<Icon.Save solid />} done={saved} onClick={() => toggleSave(p)} aria-label={saved ? `Remove ${p.name} from Saved` : `Save ${p.name}`}>{saved ? 'Saved' : 'Save for later'}</Bite>
        <div className="mt-1 flex justify-center gap-7"><Button variant="text" onClick={() => openPlace(p)}>See their page</Button>{trip?.place.key === p.key && <Button variant="text" onClick={() => { endTrip(); back() }}>Not going</Button>}</div>
      </div>
    </div>)
}
function RealGo({ p }) {
  const app = useApp(), { back, spot, now, trip: t, startTrip, endTrip, setSheet, log, doCheckIn, check, isSaved, toggleSave, openPlace, feed, blocks, phone, setP, findMe, gpsState, gps, say, uid, clearCheck } = app
  const trip = t?.place.key === p.key ? t : null, planned = trip?.phase === 'later', going = !!trip && !planned, sharp = spot.real && !spot.rough, way = wayOf(p, spot, now, planned && spot.real && !trip.mins ? null : trip), f = useFrame()
  const [mode, setMode] = useState(way.mode), [r, setR] = useState({}), touched = useRef(trip?.mins > 0), [there, setThere] = useState(false) // there = led to the door. A trip without minutes was made without knowing where you are: its walk or drive was only a guess
  const ask = useRef(0), [net, setNet] = useState(0) // ask: an answer about where you are counts only while nobody tapped something else or left. net: the signal came back
  useEffect(() => { log('go_there', p); return () => { ask.current++; clearCheck() } }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const f = () => setNet(x => x + 1); addEventListener('online', f); return () => removeEventListener('online', f) }, [])
  useEffect(() => () => setR({}), [p.key]) // another place: the old way goes
  useEffect(() => { if (!touched.current) setMode(way.mode) }, [way.mode]) // the position came later: the better way comes first, until you choose
  const near4 = `${spot.lat.toFixed(3)},${spot.lng.toFixed(3)}`
  const [led, setLed] = useState(() => wasOn() === p.key && going), [need, setNeed] = useState(null), [held, setHeld] = useState(false), [n, setN] = useState(0) // led = the app is leading you right now
  useEffect(() => { if (!spot.real) { setR({}); return undefined } if (led) return undefined; let on = true; (mode === 'walk' ? ['walk', 'drive'] : ['drive', 'walk']).forEach(m => getWay(spot, p, m, { still: () => on }).then(x => on && setR(o => ({ ...o, [m]: newer(o[m], x) })))); return () => { on = false } }, [near4, spot.real, p.key, led, net]) // eslint-disable-line react-hooks/exhaustive-deps -- the chosen way is asked first
  const w = r.walk?.mins ?? walkMins(way.mi), d = r.drive?.mins ?? driveMins(way.mi), mins = mode === 'walk' ? w : d, miles = r[mode]?.miles ?? way.mi, page = useShopPage(p), at2 = withHours(p, page, now), st = page ? shopState(p, page, now) : openState(p, now), eta = st.known && !st.open ? { ok: false, text: st.label } : arrival(at2, now, sharp ? mins : 0), at = there || (sharp ? metersTo(spot, p) <= REACH : false)
  const late = (p.gone || !eta.ok) && !trip, other = late ? nextOpen(p, spot, now) : null, saved = isSaved(p), food = cutOf(p)
  // The clip: the one this trip began with, else the newest one from here.
  const clips = useMemo(() => visible(feed, blocks).filter(c => c.place_id === p.id), [feed, blocks, p.id]), clip = clips.find(c => c.id === trip?.clip?.id) || clips[0] || null, pic = !!(clip || trip?.clip?.cover)
  const more = { mode, mins: sharp ? mins : 0, clip: clip && { id: clip.id, cover: coverUrl(clip), dish: clip.dish } }, start = mode === 'walk' ? 'Start walking' : 'Start driving'
  // ---- leading you there, in here
  const stop = () => { setLed(false); keepOn(null); setHeld(false) }
  const g = useGuide({ p, mode, on: led && going, first: r[mode]?.way, seed: gps, onThere: () => { stop(); setThere(true) }, onDenied: () => { stop(); setNeed('denied') } })
  const lead = own => { setNeed(null); setThere(false); setHeld(false); g.again(); if (!going) began(); startTrip(p, { ...more, ...own, when: undefined }); keepOn(p.key); setLed(true) } // from a tap: only then an iPhone may ask for its compass
  const begin = () => (spot.real ? lead() : setNeed(spot.far || gps ? 'far' : gpsState === 'none' || gpsState === 'denied' ? gpsState : 'ask'))
  // The first position: walk or drive and the minutes are worked out from there, not from the middle of the area. What you chose yourself stays.
  const find = () => { const k = ++ask.current; findMe({ fresh: true }).then(x => {
    if (k !== ask.current) return; if (outOfTown(x)) { setNeed('far'); return }
    const q = wayOf(p, { lat: x.lat, lng: x.lng, real: true }, now), m = touched.current ? mode : q.mode; setMode(m); lead({ mode: m, mins: x.accuracy > 1000 ? 0 : m === 'walk' ? walkMins(q.mi) : driveMins(q.mi) })
  }, e => { if (k === ask.current) setNeed(e.code || 'lost') }) }
  const openMaps = () => setSheet({ type: 'maps', place: p, mode, more, onLeave: () => { ask.current++; stop(); setNeed(null) } })
  useEffect(() => { if (led && !going) stop() }, [going]) // eslint-disable-line react-hooks/exhaustive-deps -- checked in, or the trip was closed
  const on = g.live, step = on && g.line ? Math.round(g.line.m / 3) : -1, cut2 = useMemo(() => (on && g.way ? cutAt(g.way, g.line) : null), [on, g.way, step]) // eslint-disable-line react-hooks/exhaustive-deps
  const part = useMemo(() => cut2 || (going && r[mode]?.coords ? cutRoute(r[mode].coords, spot) : { done: null, left: r[mode]?.coords }), [cut2, going, r, mode, spot.lat, spot.lng])
  const pick = m => { touched.current = true; tick(); setMode(m); if (trip) app.startTrip(p, { mode: m, mins: sharp ? (m === 'walk' ? w : d) : 0 }) }
  const small = f < 360, dish = wanted(p), name = Math.min(f - 40, 350) - (pic ? 122 : 110), here = () => { log('im_here', p); doCheckIn(p) }, busy = checking(check, p)
  const known = planned ? trip.mins || (sharp ? mins : 0) : 0, plan = planned ? { ...trip, mins: known } : null, bell = planned ? at12(known ? leaveAt(plan) : trip.when, now) : '' // no minutes known: no time to leave either
  const remind = () => { const url = shareUrl(`/place/${p.key}`) || '', file = new File([calendar(plan, url)], 'scrollbite.ics', { type: 'text/calendar' }); const save = () => { const a = document.createElement('a'), u = URL.createObjectURL(file); a.href = u; a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 20000); say('Open the file to put it in your calendar') }
    const inside = inApp(), other = inside ? () => outside(setSheet, 'set a reminder', `/go/${p.key}`) : save // a Home Screen app on an iPhone and the browser inside Instagram cannot download, they may share
    if ((navigator.standalone || inside) && navigator.canShare?.({ files: [file] })) navigator.share({ files: [file] }).catch(e => e.name !== 'AbortError' && other()); else other() }
  const where = () => { if (gpsState === 'busy') return; const k = ++ask.current; findMe().then(x => { if (k === ask.current && outOfTown(x)) setNeed('far') }, e => { if (k === ask.current) setNeed(e.code || 'lost') }) }
  const locate = () => findMe().catch(() => {}), maps = <Button variant="text" onClick={openMaps}>Open in Maps</Button>, other_ = <Button variant="outline" size="xl" onClick={openMaps} aria-label="Open in Maps" className="go-out"><span>Open in{f < 340 ? ' ' : <br />}Maps</span></Button>, first = { icon: mode === 'walk' ? <Icon.Walk /> : <Icon.Car />, onClick: begin }
  const head = planned ? <><h1 className="human text-say2 line-clamp-2" style={{ maxWidth: name }}>{p.name}</h1><p className="mt-1"><BigName as="span" name={at12(trip.when, now)} max={88} lines={1} width={name + 20} className="block" /></p></>
    : at && going ? <><p className="human text-say2">{there ? 'You\u2019re here' : 'You made it to'}</p><BigName name={p.name} max={64} lines={3} width={name} className="mt-1" /></>
    : sharp ? <><h1 className="human text-say2 line-clamp-2" style={{ maxWidth: name }}>{going ? 'On your way to' : 'To'} {p.name}</h1><p aria-live="polite" className="go-num mt-2"><i className="sr-only">{`${mins} minutes ${mode === 'walk' ? 'on foot' : 'by car'}${going ? ' left' : ''}`}</i><b aria-hidden>{mins}</b><span aria-hidden>min<br />{going ? 'left' : mode}</span></p></>
    : <><p className="human text-say2">{going ? 'On your way to' : 'Go to'}</p><BigName name={p.name} max={64} lines={3} width={name} className="mt-1" /></>
  return (
    <div className={`${on ? 'h-full' : 'min-h-full'} land:h-full flex flex-col land:flex-row overflow-x-clip`} data-testid="go" data-state={on ? 'led' : planned ? 'later' : at && going ? 'door' : going ? 'going' : late ? 'late' : 'before'}>
      <div className={`relative flex-1 flex ${on ? 'min-h-0' : 'min-h-[240px]'}`}>
        <PlaceMap className="flex-1 way-map [&_.maplibregl-ctrl-bottom-left]:!bottom-7 land:[&_.maplibregl-ctrl-bottom-left]:!bottom-0" user={spot.real ? spot : { lat: p.lat, lng: p.lng, real: false }} pins={[{ place: p, cut: true, state: st.known && !st.open ? 'closed' : 'open' }]} route={there ? {} : { coords: part.left, done: part.done }} selected={p.key} fitKey={`${mode} ${at} ${going} ${on}${going ? '' : near4}`} pad={{ top: 104, bottom: 96, left: 60, right: 60, ahead: 0.36 }} still={false}
          cam={on ? { c: g.at, turn: g.heading, zoom: mode === 'walk' ? 17.1 : g.to > 700 ? 15.4 : 16.3, n } : null} onHold={() => setHeld(true)} />
        {on ? <><Turn g={g} p={p} car={mode === 'drive'} /><MapButtons g={g} held={held} onMe={() => { setHeld(false); setN(x => x + 1) }} /></> : <TopBar float light onBack={back} className="map-top" right={!spot.real && gpsState !== 'denied' ? <button type="button" className="map-pill !m-0" data-quiet onClick={where}>{gpsState === 'busy' ? 'Looking for you' : 'Where am I?'}</button> : null} />}</div>
      {on ? <GuideFoot {...{ g, p, at2, mode, busy }} onStop={stop} onMaps={openMaps} onHere={here}><CheckNote keep place={p} className="mt-3" /></GuideFoot> : <div className="go-sheet land:mt-0 land:w-[400px] land:overflow-y-auto land:rounded-none wide:w-full wide:max-w-[560px] wide:mx-auto">
        {need ? <NeedLocation why={need} busy={gpsState === 'busy'} onYes={find} onMaps={openMaps} onNo={() => { ask.current++; setNeed(null) }} onBrowser={() => outside(setSheet, 'be led there', `/go/${p.key}`)} /> : <>
        {pic ? <Chosen clip={clip} trip={trip} /> : <span aria-hidden className="go-food"><Food id={food.id} px={small ? 130 : 158} eager shadow rotate={6} /></span>}
        {head}
        {planned ? known > 0 && <p className="mt-2.5 text-ui font-semibold text-soft">Leave at {bell}<Dot />{known} min {mode}</p>
          : late ? <p className="mt-2.5 text-ui font-bold text-danger" data-testid="eta-warn" style={{ maxWidth: name }}>{p.gone ? (p.off ? 'This shop is not on ScrollBite.' : p.goneMine ? 'You told us it closed for good.' : 'Closed for good, people told us.') : st.open ? `Closes before you get there, at ${eta.text.replace(/^Closes at |, too.*$/g, '')}` : eta.text}</p>
          : <p className="mt-2.5 text-ui font-semibold text-soft flex flex-wrap items-center gap-y-0.5" style={{ maxWidth: pic || !going ? name : undefined }}>{sharp && !at && going && <span data-testid="eta">{eta.text}</span>}{(!going || at) && <OpenStatus place={at2} />}{!spot.real && !st.known && <span>{p.street || way.dist}</span>}</p>}
        {dish && !late && <p className="human text-say3 mt-1.5" style={{ maxWidth: name }}>For the {dish.charAt(0).toLowerCase() + dish.slice(1)}</p>}
        {other && <button type="button" className="btn-text max-w-full" onClick={() => openPlace(other.place)}><span className="truncate">Open now: {other.place.name}{other.leg.real ? `, ${other.leg.mins} min` : ''}</span></button>}
        {going && sharp && !at && <div className="go-line" aria-hidden style={{ '--k': Math.max(0, doneOf(way.mi, trip.mi)) }}><i /><u>{mode === 'walk' ? <Icon.Walk size={19} /> : <Icon.Car size={19} />}</u><img src={cut(food.id, 's')} alt="" width="54" height="54" className="object-contain" /></div>}
        {!going && !planned && <div className="mt-4"><Segmented label="How you get there" value={mode} onChange={pick} options={[['walk', sharp && mode !== 'walk' ? `Walk, ${w} min` : 'Walk', <Icon.Walk key="w" size={20} />], ['drive', sharp && mode !== 'drive' ? `Drive, ${d} min` : 'Drive', <Icon.Car key="c" size={21} />]]} /></div>}
        <CheckNote keep place={p} className="mt-3" />
        <div className="mt-3.5 flex flex-col gap-2.5">
          {planned ? <><Bite icon={<Icon.Plus />} onClick={remind} sub="A file for your calendar">Remind me at {bell}</Bite><Button full variant="outline" onClick={begin}>Go now instead</Button></>
            : going && (at || !sharp) ? <Bite icon={<Icon.Here />} busy={busy} sub={busy ? check.text || undefined : undefined} onClick={here}>I&#8217;m here, check in</Bite>
            : going ? <><ButtonRow className="go-start">{other_}<Bite full={false} {...first}>{mode === 'walk' ? 'Keep walking' : 'Keep driving'}</Bite></ButtonRow><Button full variant="outline" busy={busy} onClick={here}>I&#8217;m here, check in</Button></>
            : late ? <Bite icon={<Icon.Save solid />} done={saved} onClick={() => toggleSave(p)} aria-label={saved ? `Remove ${p.name} from Saved` : `Save ${p.name}`}>{saved ? 'Saved' : p.gone ? 'Save' : saveFor(st)}</Bite>
            : <ButtonRow className="go-start">{other_}<Bite full={false} {...first} sub={sharp ? <span data-testid="eta">{eta.text}{miles && (f < 340 || f > 379) ? `, ${miText(miles)}` : ''}</span> : 'We lead the way'}>{start}</Bite></ButtonRow>}
          {!planned && !late && !at && mode === 'drive' && <p className="text-cap font-semibold text-soft">Good for short drives. No live traffic in here.</p>}
        </div>
        <div className="mt-1.5 flex flex-wrap justify-center gap-x-7">
          {late && !p.gone && <><Button variant="text" onClick={begin}>{start}</Button>{maps}</>}
          {planned ? <><Button variant="text" onClick={() => setSheet({ type: 'later', place: p, more })}>Another time</Button><Button variant="text" onClick={endTrip}>Not going</Button></>
            : going ? at ? <><Button variant="text" onClick={() => setSheet({ type: 'closed', place: p })}>It&#8217;s closed</Button>{!there && <Button variant="text" onClick={begin}>Lead me to the door</Button>}{maps}</> : <>{sharp ? <Button variant="text" onClick={() => pick(mode === 'walk' ? 'drive' : 'walk')}>{mode === 'walk' ? `Drive, ${d} min` : `Walk, ${w} min`}</Button> : <><Button variant="text" onClick={begin}>Lead me there</Button>{maps}</>}<Button variant="text" onClick={() => { endTrip(); back() }}>Not going</Button></>
            : !late && slots(at2, now, more.mins).length > 0 && <Button variant="text" onClick={() => setSheet({ type: 'later', place: p, more })}>{laterWord(now)}</Button>}
          {!going && <Button variant="text" onClick={() => setSheet({ type: 'share', what: 'ask', place: p, clip, note: 'Come with me' })}>Ask friends</Button>}
        </div>
        {!late && !at && uid && <div className="mt-1 border-t border-hair">{phone.autoHere
          ? <button type="button" onClick={() => setSheet({ type: 'autohere', place: p })} className="w-full min-h-[52px] flex items-center gap-2.5 text-left text-cap font-semibold text-soft"><Icon.Check size={17} className="shrink-0 text-neon" /><span>Open ScrollBite there and you&#8217;re checked in.</span></button>
          : <Switch on={false} label="Check me in by itself" hint="When you open ScrollBite there" onChange={() => { setP('autoHere', 'trip'); if (!phone.loc) locate() }} />}</div>}</>}
      </div>}
    </div>)
}
