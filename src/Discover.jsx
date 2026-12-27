// Discover.jsx — what you could eat right now. Pick a food, see it on video, or take the nearest open place.
import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { useApp } from './store'
import { legOf, searchOsm, sortOpen, findPlaces, craveNear } from './places'
import { openKind, openState } from './hours'
import { useAge } from './quiet/state'
import { visible, covers, watchRows, demoRows, coverUrl } from './feed'
import { mapFrom, useNear } from './near'
import { craveOf, tone, craveAll, foodOf } from './crave'
import { cutOf } from './cuts'
import { tick } from './fx'
import { Icon, Chip, Button, IconButton, SearchField, Screen, PlaceArt, Food, H2, Failed, RowBones, OsmCredit, DemoTag, Sign, dayWord } from './ui'
import { PlaceRow, LocationAsk } from './rows'
import { ems, fitName, useFrame } from './fit'
import { breakName } from './Place'

const part = m => (m < 300 ? 'Tonight' : m < 660 ? 'Morning' : m < 900 ? 'Afternoon' : 'Tonight')
const low = t => t.charAt(0).toLowerCase() + t.slice(1)
const SAY = { unknown: 'Hours not listed', closed: 'Closed right now' }, saying = (kind, now) => (kind === 'unknown' && now.holiday ? 'Holiday, call first' : SAY[kind]) // on a holiday we may have the hours, only not trust them

/** A place with clips: the photo clean, its name on a label, one line under it. */
function ClipCard({ row, cover }) {
  const { openPlace, now, spot, friendsAt } = useApp(), ref = useRef(null), { place: p, clips, demo } = row, leg = legOf(p, spot, now), fr = friendsAt(p)[0], n = `${clips.length} clip${clips.length === 1 ? '' : 's'}`, size = fitName(p.name, 196, 28, 2)
  return (
    <button type="button" onClick={() => openPlace(p, ref.current)} data-testid="clip-place" className="relative shrink-0 snap-start text-left w-[min(280px,78cqw)]" aria-label={`${p.name}, open place`}>
      <span className="relative block h-[340px] land:h-[230px]"><span ref={ref} className="absolute inset-0 rounded-lg overflow-hidden bg-raised"><PlaceArt place={p} cover={cover} className="absolute inset-0" />{demo && <span className="absolute right-3 top-3 flex"><DemoTag on /></span>}</span>
        <Sign className="absolute left-0 bottom-5" style={tone(foodOf(p))}><span className="display name block line-clamp-2" style={{ fontSize: size, lineHeight: 1.08, width: breakName(p.name, size, 200).width }}>{p.name}</span></Sign></span>
      <span className="mt-2.5 block text-cap font-semibold text-soft truncate">{demo ? `Made up place, ${n}` : fr ? `${fr.person.name} was here ${dayWord(fr.at)}, ${n}` : `${leg.real ? leg.text : leg.dist}, ${n}`}</span>
    </button>)
}

// Under "Closed right now" a row says when it opens, not again that it is closed.
function Row({ r, why, now, cover }) { const st = openState(r.place, now), food = (r.place.cuisine || '').split(',')[0]; return <PlaceRow place={r.place} cover={cover} sub={why || (r.kind === 'closed' ? [food, st.open ? 'closes before you get there' : /, (opens.*)/.exec(st.label)?.[1]].filter(Boolean).join(', ') : undefined)} /> }
/** The way out of a list: let the app ask. */
const PickRow = ({ onClick, className = '' }) => <button type="button" onClick={onClick} data-testid="pick-row" className={`pick-row ${className}`}><span aria-hidden className="relative w-16 h-14 shrink-0"><Food id="tacos" px={54} className="absolute left-0 top-0" /><Food id="pizza_marg" px={52} className="absolute left-5 top-5" /></span><span className="flex-1 min-w-0"><span className="display block text-t3">Can&#8217;t decide?</span><span className="block text-cap font-semibold">Three taps, one place.</span></span><Icon.ChevronRight size={20} /></button>
/** The door to the live map, big on purpose. The pins are real places, set as they lie around you; the streets are only drawn. */
function MapCard({ rows, state, spot, now, may, onClick }) {
  const all = rows.map(r => r.place).filter(p => may(p) && !p.gone), open = all.filter(p => openKind(p, now) === 'open').length, kx = Math.cos(spot.lat * Math.PI / 180)
  const pins = useMemo(() => { // at most seven, never two on top of each other, none under the words
    const put = [], far = Math.max(.004, ...all.slice(0, 14).map(p => Math.max(Math.abs(p.lat - spot.lat), Math.abs(p.lng - spot.lng) * kx)))
    for (const p of all) { const x = 50 + (p.lng - spot.lng) * kx / far * 42, y = 34 - (p.lat - spot.lat) / far * 25; if (put.length > 6) break; if (x < 7 || x > 93 || y < 13 || y > 60 || Math.hypot(x - 50, (y - 34) * .55) < 7 || put.some(o => Math.hypot(o.x - x, (o.y - y) * .55) < 13)) continue; put.push({ p, x, y }) }
    return put }, [all.length, spot.lat, spot.lng]) // eslint-disable-line react-hooks/exhaustive-deps
  const say = all.length > 1 ? `${all.length} places${open > 1 ? `, ${open} open now` : ''}` : state === 'busy' ? 'Looking around' : 'Everything around you'
  return (
    <button type="button" onClick={onClick} data-testid="map-card" className="map-door mt-6" aria-label={`Open the map. ${say}`}>
      <svg aria-hidden viewBox="0 0 350 190" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 w-full h-full"><rect width="350" height="190" fill="#FBF1DC" /><path d="M286 0c-14 40 22 66 8 112s10 60 4 78h52V0z" fill="#D6E5B4" /><path d="M318 0c-12 44 18 70 6 116s8 54 4 74" fill="none" stroke="#B9DEE4" strokeWidth="13" /><path d="M28 118l46-28 26 42-46 28z" fill="#D6E5B4" />
        <g fill="none" stroke="#fff" strokeWidth="5">{[-60, -22, 16, 92, 130, 168, 206, 244].map(x => <path key={x} d={`M${x} 200L${x + 122} -10`} />)}{[-34, 4, 80, 118, 156, 194, 232].map(y => <path key={y} d={`M-10 ${y - 40}L300 ${y + 138}`} />)}</g>
        <g fill="none" strokeLinecap="round"><path d="M-10 160C90 140 190 70 360 34M54 200L176 -10" stroke="#EBC988" strokeWidth="13" /><path d="M-10 160C90 140 190 70 360 34M54 200L176 -10" stroke="#FFE9B4" strokeWidth="10" /></g></svg>
      <i aria-hidden className="map-door-me" />
      {pins.map(({ p, x, y }) => <span key={p.key} aria-hidden className="map-door-pin" style={{ left: `${x}%`, top: `${y}%`, background: cutOf(p).tone[0] }}><Food id={cutOf(p).id} px={46} /></span>)}
      <span className="map-door-foot"><span className="flex-1 min-w-0"><span className="display block text-t2">The map</span><span className="block text-ui font-semibold truncate">{say}</span></span><span aria-hidden className="map-door-go"><Icon.Map size={24} /></span></span>
    </button>)
}
const KINDS = [['food', 'Food'], ['cafes', 'Coffee and sweets'], ['bars', 'Bars']]
export default function Discover({ active }) {
  const { feed, blocks, spot, now, gps, gpsState, canAskLoc, setSheet, go, nav, touch, crave, setCrave, demo, demoPlaces, places } = useApp(), want = craveOf(crave)
  const toMap = () => { mapFrom.tab = 'discover'; go('map') }
  const [q, setQ] = useState(''), [kind, setKind] = useState(null), [n, setN] = useState(12), [find, setFind] = useState('idle'), [again, setAgain] = useState(0), [at, setAt] = useState(false) // at = the search is open, with or without a word in it
  const { minor } = useAge(), may = p => !p.away && !(minor && p.kind === 'bars'), near = useNear(1000, active || !!feed), clips = useMemo(() => visible(feed, blocks), [feed, blocks]), cov = useMemo(() => covers(clips), [clips])
  const wider = useNear(2600, active, 3)
  // Foods you can get now stand first, then the ones whose hours nobody listed, then what is closed.
  const foods = useMemo(() => { const at = x => (!x.n ? 1 : x.rows.some(r => openKind(r.place, now) === 'open') ? 0 : x.rows.some(r => openKind(r.place, now) === 'unknown') ? 1 : 2)
    return craveNear(craveAll(now.mins), wider.rows.filter(r => may(r.place)), wider.state, clips).filter(x => x.n || x.crave.id === crave || (wider.state !== 'ok' && x.crave.video)).map(x => [at(x), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]) }, [wider.rows, wider.state, clips, crave, now, minor]) // eslint-disable-line react-hooks/exhaustive-deps
  const term = q.trim(), finding = at || !!term, field = useRef(null), leave = () => { setQ(''); setAt(false); field.current?.querySelector('input')?.blur() }
  // What the phone knows shows at once; the map is asked too, for places farther out.
  useEffect(() => {
    if (term.length < 3) { setFind('idle'); return undefined }
    const ctl = new AbortController(); setFind('busy')
    const t = setTimeout(() => searchOsm(term, spot, ctl.signal).then(() => { if (!ctl.signal.aborted) { touch(); setFind('ok') } }, () => { if (!ctl.signal.aborted) setFind('error') }), 600)
    return () => { clearTimeout(t); ctl.abort() }
  }, [term, again]) // eslint-disable-line react-hooks/exhaustive-deps
  const got = term ? findPlaces(term, spot, now, clips, { places: [...places.values()].filter(may) }) : null, waiting = find === 'busy' && !got?.hits.length
  const videos = useMemo(() => [...watchRows(feed, blocks, spot, now), ...demoRows(demo, demoPlaces)].filter(r => may(r.place)), [feed, blocks, spot, now.mins, demo, demoPlaces, minor]).slice(0, 6), anyReal = videos.some(r => !r.demo) // eslint-disable-line react-hooks/exhaustive-deps
  const src = want ? wider : near, pool = want ? foods.find(x => x.crave.id === crave)?.rows || [] : src.rows, rows = sortOpen(pool.map(r => r.place).filter(p => may(p) && (!kind || want || p.kind === kind)), spot, now)
  const pickCrave = id => { tick(); setN(12); setCrave(crave === id ? null : id) }, asking = !gps && (canAskLoc || ['busy', 'denied', 'lost', 'none'].includes(gpsState))
  const row = (r, why) => <Row key={r.place.key} r={r} why={why} now={now} cover={cov[r.place.id]} />
  const openNow = finding && !term ? sortOpen(near.rows.slice(0, 40).map(r => r.place).filter(may), spot, now).filter(r => r.kind === 'open').slice(0, 5) : []
  const day = part(now.mins), small = useFrame() < 350
  const undecided = <button key="cant" type="button" data-testid="cant-decide" onClick={() => nav('/pick')} aria-label="Can&#8217;t decide? Help me pick" className="cant"><span aria-hidden className="cant-a"><Food id="tacos" px={92} size="m" /></span><span aria-hidden className="cant-b"><Food id="p2" px={92} size="m" /></span><span className="cant-word display">Can&#8217;t<br />decide?</span></button>
  return (
    <div className="relative h-full" data-tone style={want ? tone(want) : undefined}>
      <Screen title={day} tab="discover" testid="discover" className="pb-16"
        left={<button type="button" onClick={() => setSheet({ type: 'area' })} className="h-11 px-3 flex items-center gap-1.5 text-ui font-bold" aria-label="Change where you start from">{spot.real ? (small ? 'Near you' : 'Where you are') : spot.label}<Icon.ChevronDown size={14} /></button>}
        human={day === 'Tonight' ? 'Hungry' : 'Hungry this'} food={{ id: want ? want.cut : { Morning: 'toast', Afternoon: 'tacos' }[day] || 'burger_hero' }} collapsed={finding}
        field={<div ref={field}><SearchField float value={q} onChange={setQ} onFocus={() => setAt(true)} label="Find a place by name" placeholder={small ? 'Tacos or a place' : 'Tacos, pizza, or a place'} /></div>} fieldEnd={finding ? <button type="button" onClick={leave} className="min-h-14 px-1 text-ui font-bold">Cancel</button> : <IconButton label="Show the map" size={56} float className="!rounded-md" onClick={() => toMap()} data-testid="map-bubble"><Icon.Map size={25} /></IconButton>}>
        {finding && !term ? (
          <section className="mt-12" data-testid="search-open">
            <PickRow onClick={() => nav('/pick')} />
            <div className="px-5 mt-4 flex gap-2 overflow-x-auto hide-scroll" role="group" aria-label="Foods near you">{foods.map(({ crave: c }) => <Chip key={c.id} onClick={() => setQ(c.search || c.short)}>{c.short}</Chip>)}</div>
            {openNow.length > 0 && <><p className="human text-say2 px-5 mt-7 mb-2">Open near you now</p><ul>{openNow.map(r => row(r))}</ul></>}
          </section>
        ) : term ? (
          <section className="mt-12" data-testid="results">
            {got.hits.length > 0 && <ul>{got.hits.map(r => row(r, r.why === 'dish' ? `${r.dish}, on video` : undefined))}</ul>}
            {waiting && <RowBones n={4} />}
            {!waiting && !got.hits.length && <div data-testid="no-hits"><div className="px-5 flex items-center gap-4"><Food id="tomato" px={72} /><h2 className="display name text-t2 min-w-0">{got.food ? `No ${term.toLowerCase()} found close by` : `No place called ${term} close by`}</h2></div>
              {got.near.some(r => may(r.place)) && <><p className="human text-say2 px-5 mt-6 mb-2">Open near you now</p><ul>{got.near.filter(r => may(r.place)).map(r => row(r))}</ul></>}<PickRow onClick={() => nav('/pick')} className="mt-3" /></div>}
            {find === 'error' && <Failed className="mt-2" text="The map did not answer, so some places may be missing." onRetry={() => setAgain(x => x + 1)} />}
            <OsmCredit className="px-5 mt-4" />
          </section>
        ) : (<>
          <section className="mt-[42px]" data-testid="craves"><h2 className="sr-only">What are you craving?</h2>
            <div className="pt-10 pb-1 flex gap-2.5 overflow-x-auto hide-scroll scroll-px-5 px-5" role="group" aria-label="Pick a food">{foods.map(({ crave: c }, i) => <Fragment key={c.id}>{i === 2 && undecided}<button type="button" aria-label={c.title} aria-pressed={crave === c.id} onClick={() => pickCrave(c.id)} className={`relative shrink-0 w-[108px] h-[118px] rounded-lg text-left ${crave === c.id ? 'outline outline-[3px] outline-offset-0 outline-ink' : ''}`} style={{ background: c.tone[0], color: c.tone[1] }}><span className="crave-food"><Food id={c.cut} px={106} size="m" /></span><span className="absolute left-3 bottom-2 display whitespace-nowrap" style={{ fontSize: Math.min(24, Math.floor(86 / ems(c.short))), lineHeight: '26px' }}>{c.short}</span></button></Fragment>)}{foods.length < 3 && undecided}</div></section>
          {!want && <MapCard rows={wider.rows} state={wider.state} spot={spot} now={now} may={may} onClick={() => toMap()} />}
          {asking && <LocationAsk className="mt-4" />}
          {!want && videos.length > 0 && <section className="mt-9" data-testid="with-clips"><H2>{anyReal ? 'Filmed near you' : 'On video'}</H2>
            <div className="mt-3.5 flex gap-3 overflow-x-auto hide-scroll snap-x snap-mandatory scroll-px-5 px-5 overscroll-x-contain">{videos.map(r => <ClipCard key={r.k} row={r} cover={r.clips.map(coverUrl).find(Boolean)} />)}</div>
          </section>}
          <section className="mt-9" data-testid="near">
            <H2 action={want && <Button variant="text" className="-mb-1" onClick={() => setCrave(null)}>Show all</Button>}>{want ? `${want.many} near` : 'Near'} {spot.real ? 'you' : spot.label}</H2>
            {spot.far && <p className="px-5 mt-1.5 text-ui font-semibold" data-testid="far">You are far from Philly. Showing {spot.label}.</p>}
            {!want && <div className="mt-3.5 flex gap-2 overflow-x-auto hide-scroll px-5" role="group" aria-label="Filters">{KINDS.filter(k => !minor || k[0] !== 'bars').map(([id, l]) => <Chip key={id} on={kind === id} onClick={() => { tick(); setN(12); setKind(k => (k === id ? null : id)) }}>{l}</Chip>)}</div>}
            <div className="mt-2.5">
              {rows.length === 0 && src.state === 'busy' ? <RowBones n={5} /> : <ul>{rows.slice(0, n).map((r, i) => <Fragment key={r.place.key}>{SAY[r.kind] && rows[i - 1]?.kind !== r.kind && <li className={`px-5 pb-1 text-cap font-bold text-soft ${i ? 'pt-5' : 'pt-2'}`}>{saying(r.kind, now)}</li>}{row(r)}</Fragment>)}</ul>}
              {src.state === 'error' && <Failed text="The map did not answer, so some places are missing." onRetry={src.retry} />}
              {src.state === 'ok' && rows.length === 0 && <p className="px-5 py-3 text-ui">{want ? `No ${low(want.many)} found close by.` : `No places found here.${spot.real ? '' : ' Try another area.'}`}</p>}
              {rows.length > n && <button type="button" onClick={() => setN(x => x + 20)} className="btn-text mx-5 mt-1">Show more</button>}
            </div>
            <p className="px-5 mt-7 text-cap text-soft">Nearest first, nobody pays to move up. Food pictures are examples until someone films the place.</p>
            <OsmCredit className="px-5" />
          </section></>)}
      </Screen>
    </div>)
}
