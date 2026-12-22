// Discover.jsx — what you could eat right now. Places with clips first, then every real place near you, nearest first.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useApp } from './store'
import { legOf, searchOsm, miles, PLACES } from './places'
import { openState } from './hours'
import { visible, covers, byPlace } from './feed'
import { useNear } from './near'
import { craveOf, craveOrder, fits, examplePhoto } from './crave'
import { tick } from './fx'
import { Icon, Chip, Button, Screen, OpenStatus, StatusTag, PlaceArt, H2, Failed, RowBones, OsmCredit, FaceStack, dayWord } from './ui'

const part = m => (m < 300 ? 'Tonight' : m < 660 ? 'This morning' : m < 990 ? 'This afternoon' : 'Tonight')

export function GoPill({ place, className = '' }) {
  const { nav, now, spot } = useApp(), leg = legOf(place, spot, now)
  return (
    <button type="button" onClick={e => { e.stopPropagation(); nav(`/go/${place.key}`) }} aria-label={`Go there: ${place.name}`} className={`h-11 px-3.5 rounded-full inline-flex items-center gap-1.5 text-[14px] font-extrabold whitespace-nowrap tabular shrink-0 border-[1.5px] ${leg.ok ? 'border-gold text-gold' : 'border-line text-soft'} ${className}`}>
      <Icon.Go size={14} />{leg.real ? `${leg.mins} min` : 'Go'}</button>)
}
export function PlaceRow({ place, cover, ex, onOpen, right, sub }) {
  const { openPlace, visited, spot, now } = useApp(), ref = useRef(null), leg = legOf(place, spot, now), st = openState(place, now)
  return (
    <li className="flex items-center gap-1 pr-5" data-testid="place-row" data-key={place.key}>
      <button type="button" onClick={() => (onOpen ? onOpen(place) : openPlace(place, cover ? ref.current : null))} className="row-press flex-1 min-w-0 flex items-center gap-3.5 pl-5 pr-1 py-2.5 min-h-[72px] text-left">
        <span ref={ref} className="shrink-0"><PlaceArt place={place} cover={cover || (ex && examplePhoto(place))} className="w-14 h-14 rounded-md" /></span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2"><span className="text-[16px] leading-5 font-extrabold semiwide line-clamp-2">{place.name}</span><StatusTag small visited={visited(place)} /></span>
          <span className="mt-1 block text-cap text-muted truncate">{sub || <>{place.cuisine} · {leg.dist}{st.known && <> · <span className={st.open ? 'text-neon' : ''}>{st.open ? 'Open' : 'Closed'}</span></>}</>}</span>
        </span>
      </button>{right === undefined ? <GoPill place={place} /> : right}</li>)
}
function ClipCard({ row, cover, big }) {
  const { openPlace, now, spot, friendsAt } = useApp(), ref = useRef(null), { place: p, clips } = row, leg = legOf(p, spot, now), fr = friendsAt(p)
  return (
    <button type="button" onClick={() => openPlace(p, ref.current)} data-testid="clip-place" className={`relative shrink-0 snap-start text-left ${big ? 'w-full' : 'w-[78%] max-w-[330px]'}`} aria-label={`${p.name}, open place`}>
      <span ref={ref} className={`relative block ${big ? 'h-[min(46dvh,400px)]' : 'h-[min(40dvh,340px)]'} min-h-[250px] rounded-xl overflow-hidden bg-raised`}><PlaceArt place={p} cover={cover} className="absolute inset-0" glyph={64} /></span>
      <span aria-hidden className="absolute inset-0 rounded-xl" style={{ background: 'linear-gradient(0deg, rgb(12 11 10 / .95) 0, rgb(12 11 10 / .7) 110px, rgb(12 11 10 / 0) 230px)' }} />
      <span data-over className="absolute left-4 right-4 bottom-4">
        <OpenStatus place={p} className="text-cap" />
        <span className="block display text-[26px] leading-[30px] line-clamp-2">{p.name}</span>
        <span className="mt-1.5 flex items-center gap-2 text-cap text-soft min-w-0">{fr.length > 0 ? <><FaceStack people={fr.map(f => f.person)} size={20} /><span className="truncate">{fr[0].person.name} was here {dayWord(fr[0].at)}</span></> : <span className="truncate">{leg.real ? leg.text : leg.dist}{leg.real && leg.ok ? `, ${leg.arrive.toLowerCase()}` : ''} · {clips.length} clip{clips.length === 1 ? '' : 's'}</span>}</span>
      </span>
    </button>)
}

export function LocationAsk({ className = '' }) {
  const { gps, gpsState, findMe, setSheet, phone } = useApp(); if (gps) return null
  const bad = ['denied', 'lost', 'none'].includes(gpsState)
  return (
    <div className={`rounded-lg bg-surface p-4 ${className}`} data-testid="location-ask">
      <p className="text-ui font-bold">{bad ? (gpsState === 'denied' ? 'Location is off' : 'We could not find you') : 'See what you can walk to'}</p>
      <p className="mt-1 text-cap text-soft">{gpsState === 'denied' ? 'Turn it on for ScrollBite in your phone settings, or pick your area.' : bad ? 'Step near a window or outside and try again, or pick your area.' : `Right now distances start from ${phone.area}.`}</p>
      <div className="mt-3 flex flex-wrap gap-2"><Button size="md" disabled={gpsState === 'busy'} onClick={() => findMe().catch(() => {})}>{gpsState === 'busy' ? 'Looking' : bad ? 'Try again' : 'Use my location'}</Button><Button size="md" variant="outline" onClick={() => setSheet({ type: 'area' })}>Pick an area</Button></div>
    </div>)
}

const KINDS = [['food', 'Food'], ['cafes', 'Coffee and sweets'], ['bars', 'Bars']]
export default function Discover({ active }) {
  const { feed, blocks, spot, now, gps, phone, setSheet, go, touch, crave, setCrave } = useApp(), want = craveOf(crave)
  const [q, setQ] = useState(''), [kind, setKind] = useState(null), [openOnly, setOpen] = useState(false), [n, setN] = useState(15), [find, setFind] = useState({ state: 'idle', hits: [] })
  const near = useNear(1000, active || !!feed), clips = useMemo(() => visible(feed, blocks), [feed, blocks]), cov = useMemo(() => covers(clips), [clips])
  const wider = useNear(2600, active && !!want, 3)
  const term = q.trim()
  useEffect(() => {
    if (term.length < 3) { setFind({ state: 'idle', hits: [] }); return undefined }
    const ctl = new AbortController(); setFind(f => ({ ...f, state: 'busy' }))
    const t = setTimeout(() => searchOsm(term, spot, ctl.signal).then(h => { if (!ctl.signal.aborted) { touch(); setFind({ state: 'ok', hits: h.map(p => p.key) }) } }, () => { if (!ctl.signal.aborted) setFind({ state: 'error', hits: [] }) }), 600)
    return () => { clearTimeout(t); ctl.abort() }
  }, [term]) // eslint-disable-line react-hooks/exhaustive-deps
  const has = p => p.name.toLowerCase().includes(term.toLowerCase()) || (p.cuisine || '').toLowerCase().includes(term.toLowerCase())
  const results = term ? [...new Map([...PLACES.values()].filter(p => has(p) || find.hits.includes(p.key)).map(p => [p.key, p])).values()].sort((a, b) => miles(spot, a) - miles(spot, b)).slice(0, 30) : []
  const ok = p => (!kind || p.kind === kind) && (!openOnly || openState(p, now).open)
  const withClips = byPlace(clips).filter(r => ok(r.place)).map(r => ({ ...r, leg: legOf(r.place, spot, now) })).sort((a, b) => b.leg.ok - a.leg.ok || a.leg.mi - b.leg.mi).slice(0, 12)
  const src = want ? wider : near, rows = src.rows.filter(r => ok(r.place) && (!want || fits(want, r.place)))
  const pickCrave = id => { tick(); setN(15); setCrave(crave === id ? null : id) }
  return (
    <div className="relative h-full">
      <Screen title={part(now.mins)} tab="discover" testid="discover" className="pb-24"
        left={<button type="button" onClick={() => setSheet({ type: 'area' })} className="h-11 px-3 flex items-center gap-1.5 text-cap font-bold text-soft" aria-label="Change where you start from"><Icon.Pin size={17} className="text-gold" />{gps ? 'Where you are' : phone.area}<Icon.ChevronDown size={14} /></button>}>
        <label className="mx-5 mt-3 h-12 rounded-md bg-raised flex items-center gap-2.5 pl-4 pr-1">
          <Icon.Search size={19} className="text-soft shrink-0" />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Find a place by name" aria-label="Find a place by name" enterKeyHint="search" autoCorrect="off" onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()} className="flex-1 min-w-0 bg-transparent outline-none" />
          {q && <button type="button" aria-label="Clear search" onClick={() => setQ('')} className="w-11 h-11 grid place-items-center text-soft shrink-0"><Icon.Close size={18} /></button>}
        </label>
        {term ? (
          <section className="mt-4" data-testid="results">
            <ul>{results.map(p => <PlaceRow key={p.key} place={p} cover={cov[p.id]} />)}</ul>
            {find.state === 'busy' && results.length === 0 && <RowBones n={3} />}
            {find.state === 'error' && <Failed text="The map service did not answer." onRetry={() => { const x = q; setQ(''); setTimeout(() => setQ(x), 0) }} />}
            {find.state !== 'busy' && find.state !== 'error' && results.length === 0 && <p className="px-5 text-ui text-soft">{term.length < 3 ? 'Keep typing.' : `No place called "${term}" within 5 miles.`}</p>}
            <OsmCredit className="px-5 mt-4" />
          </section>
        ) : (<>
          <section className="mt-5" data-testid="craves"><H2>What are you craving?</H2>
            <div className="mt-3 flex gap-2.5 overflow-x-auto hide-scroll scroll-px-5 px-5" role="group" aria-label="Pick a food">{craveOrder(now.mins).map(c => <button key={c.id} type="button" aria-pressed={crave === c.id} onClick={() => pickCrave(c.id)} className={`relative shrink-0 w-[112px] h-[148px] rounded-lg overflow-hidden bg-raised text-left ${crave === c.id ? 'outline outline-[3px] -outline-offset-[3px] outline-gold' : ''}`}><img src={c.poster} alt="" draggable={false} className="absolute inset-0 w-full h-full object-cover" /><span aria-hidden className="absolute inset-x-0 bottom-0 h-20" style={{ background: 'linear-gradient(0deg, rgb(12 11 10 / .9), rgb(12 11 10 / 0))' }} /><span data-over className="absolute left-3 right-2 bottom-2.5 text-[15px] leading-[18px] font-extrabold semiwide">{c.title}</span></button>)}</div></section>
          <LocationAsk className="mx-5 mt-5" />
          {!want && withClips.length > 0 && <section className="mt-5" data-testid="with-clips">
            <div className="flex gap-3 overflow-x-auto hide-scroll snap-x snap-mandatory scroll-px-5 px-5 overscroll-x-contain">{withClips.map(r => <ClipCard key={r.place.key} row={r} cover={cov[r.place.id]} big={withClips.length === 1} />)}</div>
          </section>}
          <section className="mt-7" data-testid="near">
            <H2 sub="Nearest first. Nobody pays to move up." action={want && <Button size="md" variant="outline" onClick={() => setCrave(null)}>Show all</Button>}>{want ? `${want.many} near` : 'Near'} {gps ? 'you' : phone.area}</H2>
            <div className="mt-3 flex gap-2 overflow-x-auto hide-scroll px-5" role="group" aria-label="Filters"><Chip on={openOnly} onClick={() => { tick(); setOpen(o => !o) }}>Open now</Chip>{KINDS.map(([id, l]) => <Chip key={id} on={kind === id} onClick={() => { tick(); setKind(k => (k === id ? null : id)) }}>{l}</Chip>)}</div>
            <div className="mt-2">
              {rows.length === 0 && src.state === 'busy' ? <div className="pt-3"><RowBones n={5} /></div> : <ul>{rows.slice(0, n).map(r => <PlaceRow key={r.place.key} place={r.place} cover={cov[r.place.id]} ex />)}</ul>}
              {src.state === 'error' && <Failed text="The map service did not answer, so some places are missing." onRetry={src.retry} />}
              {src.state === 'ok' && rows.length === 0 && <p className="px-5 py-3 text-ui text-soft">{want ? `We do not know one within 3 miles yet. Try the search, it looks at names farther out.` : openOnly ? 'No place here says it is open right now. Many places do not list their hours.' : 'No places found here. Try another area.'}</p>}
              {rows.length > n && <button type="button" onClick={() => setN(x => x + 20)} className="mx-5 h-11 text-cap font-bold text-gold">Show more</button>}
            </div>
            <p className="px-5 mt-4 text-mini text-muted">Food photos are examples until someone films the place.</p>
            <OsmCredit className="px-5" />
          </section></>)}
      </Screen>
      {!term && <button type="button" onClick={() => go('map')} data-testid="map-bubble" data-float aria-label="Show the map" className="absolute left-1/2 -translate-x-1/2 bottom-4 z-20 h-12 pl-4 pr-5 rounded-full bg-cream text-bg flex items-center gap-2 text-ui font-extrabold shadow-[0_10px_30px_rgb(0_0_0/.55)] bubble-in"><Icon.Map size={20} />Map</button>}
    </div>)
}
