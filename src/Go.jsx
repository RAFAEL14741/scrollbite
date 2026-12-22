// Go.jsx — /go/:key: the way there. Before you leave: minutes, the clip you chose, one button that hands you to Maps. On your way: how much is left,
// and the walk as a line that ends at the food. At the door: I'm here, or "It's closed". Planned for later: the time, and a reminder for the calendar.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useApp } from './store'
import { mapsUrl, driveMins, walkMins, miText, nextOpen, locationSteps, metersTo, REACH } from './places'
import { arrival, openState } from './hours'
import { useShopPage, withHours } from './db/shops'
import { getRoute } from './live'
import { isDemo } from './demo'
import { visible, coverUrl, mediaUrl } from './feed'
import { cut, cutOf } from './cuts'
import { wanted } from './dishes'
import { shareUrl } from './invite'
import { at12, doneOf, leaveAt, wayOf } from './trip'
import { calendar, cutRoute, laterWord, slots } from './tripday'
import { reduced, tick } from './fx'
import { PlaceMap } from './Map'
import { DemoGo } from './DemoGo'
import { saveFor } from './Watch'
import { useFrame } from './fit'
import { Icon, Bite, Button, IconButton, BigName, Food, Segmented, OpenStatus, Switch, TopBar } from './ui'
import './going.css'

/** What a check-in at this place says while it runs slowly, and why it stopped. Nothing when there is nothing to say. */
export function CheckNote({ place, className = '' }) {
  const { check, clearCheck } = useApp(), me = check.key === place.key
  useEffect(() => () => clearCheck(), []) // eslint-disable-line react-hooks/exhaustive-deps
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
const Dot = () => <span aria-hidden className="mx-1.5 inline-block w-[4px] h-[4px] rounded-full bg-current align-middle" />

export default function Go({ p }) { return isDemo(p) ? <DemoGo p={p} /> : <RealGo p={p} /> }
function RealGo({ p }) {
  const app = useApp(), { back, spot, now, trip: t, leaveFor, endTrip, setSheet, log, doCheckIn, check, isSaved, toggleSave, openPlace, feed, blocks, phone, setP, findMe, gpsState, say } = app
  const trip = t?.place.key === p.key ? t : null, planned = trip?.phase === 'later', going = !!trip && !planned, way = wayOf(p, spot, now, trip), f = useFrame()
  const [mode, setMode] = useState(way.mode), [r, setR] = useState({}), touched = useRef(!!trip)
  useEffect(() => { log('go_there', p) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!touched.current) setMode(way.mode) }, [way.mode]) // the position came later: the better way comes first, until you choose
  const near4 = `${spot.lat.toFixed(3)},${spot.lng.toFixed(3)}`
  useEffect(() => { if (!spot.real) { setR({}); return undefined } let on = true; ['walk', 'drive'].forEach(m => getRoute(spot, p, m).then(x => on && setR(o => ({ ...o, [m]: x })))); return () => { on = false } }, [near4, spot.real, p.key]) // eslint-disable-line react-hooks/exhaustive-deps
  const w = r.walk?.mins ?? walkMins(way.mi), d = r.drive?.mins ?? driveMins(way.mi), mins = mode === 'walk' ? w : d, miles = r[mode]?.miles ?? way.mi, page = useShopPage(p), at2 = withHours(p, page, now), st = openState(at2, now), eta = arrival(at2, now, spot.real ? mins : 0), at = spot.real ? metersTo(spot, p) <= REACH : false
  const late = !eta.ok && !trip, other = late ? nextOpen(p, spot, now) : null, saved = isSaved(p), food = cutOf(p)
  // The clip: the one this trip began with, else the newest one from here.
  const clips = useMemo(() => visible(feed, blocks).filter(c => c.place_id === p.id), [feed, blocks, p.id]), clip = clips.find(c => c.id === trip?.clip?.id) || clips[0] || null, pic = !!(clip || trip?.clip?.cover)
  const more = { mode, mins: spot.real ? mins : 0, clip: clip && { id: clip.id, cover: coverUrl(clip), dish: clip.dish } }, start = mode === 'walk' ? 'Start walking' : 'Start driving', maps = { href: mapsUrl(p, mode), onClick: () => leaveFor(p, more) }
  const part = useMemo(() => (going && r[mode]?.coords ? cutRoute(r[mode].coords, spot) : { done: null, left: r[mode]?.coords }), [going, r, mode, spot.lat, spot.lng])
  const pick = m => { touched.current = true; tick(); setMode(m); if (trip) app.startTrip(p, { mode: m, mins: m === 'walk' ? w : d }) }
  const small = f < 360, dish = wanted(p), name = Math.min(f - 40, 350) - (pic ? 122 : 110), here = () => { log('im_here', p); doCheckIn(p) }, busy = checking(check, p)
  const remind = () => { const url = shareUrl(`/place/${p.key}`) || '', file = new File([calendar(trip, url)], 'scrollbite.ics', { type: 'text/calendar' }); const save = () => { const a = document.createElement('a'), u = URL.createObjectURL(file); a.href = u; a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 20000); say('Open the file to put it in your calendar') }
    if (navigator.standalone && navigator.canShare?.({ files: [file] })) navigator.share({ files: [file] }).catch(e => e.name !== 'AbortError' && save()); else save() } // a Home Screen app on an iPhone cannot download, it can share
  const locate = () => findMe().catch(() => {})
  const head = planned ? <><h1 className="human text-say2 line-clamp-2" style={{ maxWidth: name }}>{p.name}</h1><p className="mt-1"><BigName as="span" name={at12(trip.when, now)} max={88} lines={1} width={name + 20} className="block" /></p></>
    : at && going ? <><p className="human text-say2">You made it to</p><BigName name={p.name} max={64} lines={3} width={name} className="mt-1" /></>
    : spot.real ? <><h1 className="human text-say2 line-clamp-2" style={{ maxWidth: name }}>{going ? 'On your way to' : 'To'} {p.name}</h1><p aria-live="polite" className="go-num mt-2"><i className="sr-only">{`${mins} minutes ${mode === 'walk' ? 'on foot' : 'by car'}${going ? ' left' : ''}`}</i><b aria-hidden>{mins}</b><span aria-hidden>min<br />{going ? 'left' : mode}</span></p></>
    : <><p className="human text-say2">{going ? 'On your way to' : 'Go to'}</p><BigName name={p.name} max={64} lines={3} width={name} className="mt-1" /></>
  return (
    <div className="min-h-full land:h-full flex flex-col land:flex-row overflow-x-clip" data-testid="go" data-state={planned ? 'later' : at && going ? 'door' : going ? 'going' : late ? 'late' : 'before'}>
      <div className="relative flex-1 min-h-[240px] flex">
        <PlaceMap className="flex-1 [&_.maplibregl-ctrl-bottom-right]:!bottom-7 land:[&_.maplibregl-ctrl-bottom-right]:!bottom-0" user={spot.real ? spot : { lat: p.lat, lng: p.lng, real: false }} pins={[{ place: p, cut: true, state: st.known && !st.open ? 'closed' : 'open' }]} route={{ coords: part.left, done: part.done }} selected={p.key} fitKey={`${mode} ${at} ${going}${going ? '' : near4}`} pad={{ top: 104, bottom: 96, left: 60, right: 60 }} still={false} />
        <TopBar float light onBack={back} className="map-top" right={!spot.real && gpsState !== 'denied' ? <button type="button" className="map-pill !m-0" data-quiet onClick={locate}>{gpsState === 'busy' ? 'Looking for you' : 'Where am I?'}</button> : null} /></div>
      <div className="go-sheet land:mt-0 land:w-[400px] land:overflow-y-auto land:rounded-none wide:w-full wide:max-w-[560px] wide:mx-auto">
        {pic ? <Chosen clip={clip} trip={trip} /> : <span aria-hidden className="go-food"><Food id={food.id} px={small ? 130 : 158} eager shadow rotate={6} /></span>}
        {head}
        {planned ? <p className="mt-2.5 text-ui font-semibold text-soft">Leave at {at12(leaveAt(trip), now)}<Dot />{trip.mins} min {trip.mode}</p>
          : late ? <p className="mt-2.5 text-ui font-bold text-danger" data-testid="eta-warn" style={{ maxWidth: name }}>{st.open ? `Closes before you get there, at ${eta.text.replace(/^Closes at |, too.*$/g, '')}` : eta.text}</p>
          : <p className="mt-2.5 text-ui font-semibold text-soft flex flex-wrap items-center gap-y-0.5" style={{ maxWidth: pic || !going ? name : undefined }}>{spot.real && !at && going && <span data-testid="eta">{eta.text}</span>}{(!going || at) && <OpenStatus place={p} />}{!spot.real && !st.known && <span>{p.street || way.dist}</span>}</p>}
        {dish && !late && <p className="human text-say3 mt-1.5" style={{ maxWidth: name }}>For the {dish.charAt(0).toLowerCase() + dish.slice(1)}</p>}
        {other && <button type="button" className="btn-text max-w-full" onClick={() => openPlace(other.place)}><span className="truncate">Open now: {other.place.name}{other.leg.real ? `, ${other.leg.mins} min` : ''}</span></button>}
        {going && spot.real && !at && <div className="go-line" aria-hidden style={{ '--k': Math.max(0, doneOf(way.mi, trip.mi)) }}><i /><u>{mode === 'walk' ? <Icon.Walk size={19} /> : <Icon.Car size={19} />}</u><img src={cut(food.id, 's')} alt="" width="54" height="54" className="object-contain" /></div>}
        {!going && !planned && <div className="mt-4"><Segmented label="How you get there" value={mode} onChange={pick} options={[['walk', spot.real && mode !== 'walk' ? `Walk, ${w} min` : 'Walk', <Icon.Walk key="w" size={20} />], ['drive', spot.real && mode !== 'drive' ? `Drive, ${d} min` : 'Drive', <Icon.Car key="c" size={21} />]]} /></div>}
        <CheckNote place={p} className="mt-3" />
        <div className="mt-3.5 flex flex-col gap-2.5">
          {planned ? <><Bite icon={<Icon.Plus />} onClick={remind} sub="A file for your calendar">Remind me at {at12(leaveAt(trip), now)}</Bite><Button full variant="outline" {...maps}>Go now instead</Button></>
            : going && (at || !spot.real) ? <><Bite icon={<Icon.Here />} busy={busy} sub={busy ? check.text || undefined : undefined} onClick={here}>I&#8217;m here, check in</Bite>{!at && <Button full variant="outline" {...maps}>Open in Maps</Button>}</>
            : going ? <><Bite {...maps} icon={<Icon.External />} aria-label="Open in Maps again">Open in Maps</Bite><Button full variant="outline" busy={busy} onClick={here}>I&#8217;m here, check in</Button></>
            : late ? <Bite icon={<Icon.Save solid />} done={saved} onClick={() => toggleSave(p)} aria-label={saved ? `Remove ${p.name} from Saved` : `Save ${p.name}`}>{saved ? 'Saved' : saveFor(st)}</Bite>
            : <Bite {...maps} icon={<Icon.External />} aria-label={`${start}, opens Maps`} sub={spot.real ? <span data-testid="eta">{eta.text}{miles ? `, ${miText(miles)}` : ''}</span> : 'Maps shows you the way'}>{start}</Bite>}
        </div>
        <div className="mt-1.5 flex flex-wrap justify-center gap-x-7">
          {late && <a className="btn-text" {...maps} target="_blank" rel="noreferrer">{start}</a>}
          {planned ? <><Button variant="text" onClick={() => setSheet({ type: 'later', place: p, more })}>Another time</Button><Button variant="text" onClick={endTrip}>Not going</Button></>
            : going ? at ? <><Button variant="text" onClick={() => setSheet({ type: 'closed', place: p })}>It&#8217;s closed</Button><a className="btn-text" {...maps} target="_blank" rel="noreferrer">Open in Maps</a></> : <><Button variant="text" onClick={() => pick(mode === 'walk' ? 'drive' : 'walk')}>{mode === 'walk' ? `Drive${spot.real ? `, ${d} min` : ''}` : `Walk${spot.real ? `, ${w} min` : ''}`}</Button><Button variant="text" onClick={() => { endTrip(); back() }}>Not going</Button></>
            : !late && slots(p, now, mins).length > 0 && <Button variant="text" onClick={() => setSheet({ type: 'later', place: p, more })}>{laterWord(now)}</Button>}
          {!going && <Button variant="text" onClick={() => setSheet({ type: 'share', what: 'ask', place: p, clip, note: 'Come with me' })}>Ask friends</Button>}
        </div>
        {!late && !at && <div className="mt-1 border-t border-hair">{phone.autoHere
          ? <button type="button" onClick={() => setSheet({ type: 'autohere', place: p })} className="w-full min-h-[52px] flex items-center gap-2.5 text-left text-cap font-semibold text-soft"><Icon.Check size={17} className="shrink-0 text-neon" /><span>Open ScrollBite there and you&#8217;re checked in.</span></button>
          : <Switch on={false} label="Check me in by itself" hint="When you open ScrollBite there" onChange={() => { setP('autoHere', 'trip'); if (!phone.loc) locate() }} />}</div>}
      </div>
    </div>)
}
