// Discover.jsx — what you could eat right now. Places with clips first, then every real place near you, nearest first.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useApp } from './store'
import { legOf, searchOsm, miles, PLACES } from './places'
import { openState } from './hours'
import { visible, covers, byPlace } from './feed'
import { useNear } from './near'
import { craveOf, tone, craveOrder, fits } from './crave'
import { tick } from './fx'
import { Icon, Chip, Button, IconButton, SearchField, Screen, OpenStatus, PlaceArt, Food, H2, Failed, RowBones, OsmCredit, FaceStack, dayWord } from './ui'
import { PlaceRow, LocationAsk } from './rows'

const part = m => (m < 300 ? 'Tonight' : m < 660 ? 'Morning' : m < 990 ? 'Afternoon' : 'Tonight')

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
    <div className="relative h-full" data-tone style={want ? tone(want) : undefined}>
      <Screen title={part(now.mins)} tab="discover" testid="discover" className="pb-24"
        left={<button type="button" onClick={() => setSheet({ type: 'area' })} className="h-11 px-3 flex items-center gap-1.5 text-ui font-bold" aria-label="Change where you start from">{gps ? 'Where you are' : phone.area}<Icon.ChevronDown size={14} /></button>}
        human={part(now.mins) === 'Tonight' ? 'Hungry' : 'Hungry this'} food={{ id: want ? want.cut : { Morning: 'toast', Afternoon: 'wrap' }[part(now.mins)] || 'burger_hero' }} collapsed={!!term}
        field={<SearchField float value={q} onChange={setQ} label="Find a place by name" />} fieldEnd={!term && <IconButton label="Show the map" size={56} float className="!rounded-md" onClick={() => go('map')} data-testid="map-bubble"><Icon.Map size={25} /></IconButton>}>
        {term ? (
          <section className="mt-4" data-testid="results">
            <ul>{results.map(p => <PlaceRow key={p.key} place={p} cover={cov[p.id]} />)}</ul>
            {find.state === 'busy' && results.length === 0 && <RowBones n={3} />}
            {find.state === 'error' && <Failed text="The map service did not answer." onRetry={() => { const x = q; setQ(''); setTimeout(() => setQ(x), 0) }} />}
            {find.state !== 'busy' && find.state !== 'error' && results.length === 0 && <p className="px-5 text-ui text-soft">{term.length < 3 ? 'Keep typing.' : `No place called "${term}" within 5 miles.`}</p>}
            <OsmCredit className="px-5 mt-4" />
          </section>
        ) : (<>
          <section className="mt-[52px]" data-testid="craves"><h2 className="sr-only">What are you craving?</h2>
            <div className="pt-[30px] pb-1 flex gap-2.5 overflow-x-auto hide-scroll scroll-px-5 px-5" role="group" aria-label="Pick a food">{craveOrder(now.mins).map(c => <button key={c.id} type="button" aria-pressed={crave === c.id} onClick={() => pickCrave(c.id)} className={`relative shrink-0 w-[108px] h-[118px] rounded-lg text-left ${crave === c.id ? 'outline outline-[3px] outline-ink' : ''}`} style={{ background: c.tone[0], color: c.tone[1] }}><Food id={c.cut} px={104} size="m" className="absolute left-1/2 -translate-x-1/2 bottom-9" /><span className="absolute left-3 bottom-2 display text-say2">{c.short}</span></button>)}</div></section>
          <LocationAsk className="mt-5" />
          {!want && withClips.length > 0 && <section className="mt-5" data-testid="with-clips">
            <div className="flex gap-3 overflow-x-auto hide-scroll snap-x snap-mandatory scroll-px-5 px-5 overscroll-x-contain">{withClips.map(r => <ClipCard key={r.place.key} row={r} cover={cov[r.place.id]} big={withClips.length === 1} />)}</div>
          </section>}
          <section className="mt-9" data-testid="near">
            <H2 sub="Nearest first. Nobody pays to move up." action={want && <Button size="md" variant="outline" onClick={() => setCrave(null)}>Show all</Button>}>{want ? `${want.many} near` : 'Near'} {gps ? 'you' : phone.area}</H2>
            <div className="mt-3 flex gap-2 overflow-x-auto hide-scroll px-5" role="group" aria-label="Filters"><Chip on={openOnly} onClick={() => { tick(); setOpen(o => !o) }}>Open now</Chip>{KINDS.map(([id, l]) => <Chip key={id} on={kind === id} onClick={() => { tick(); setKind(k => (k === id ? null : id)) }}>{l}</Chip>)}</div>
            <div className="mt-2">
              {rows.length === 0 && src.state === 'busy' ? <div className="pt-3"><RowBones n={5} /></div> : <ul>{rows.slice(0, n).map(r => <PlaceRow key={r.place.key} place={r.place} cover={cov[r.place.id]}  />)}</ul>}
              {src.state === 'error' && <Failed text="The map service did not answer, so some places are missing." onRetry={src.retry} />}
              {src.state === 'ok' && rows.length === 0 && <p className="px-5 py-3 text-ui text-soft">{want ? `We do not know one within 3 miles yet. Try the search, it looks at names farther out.` : openOnly ? 'No place here says it is open right now. Many places do not list their hours.' : 'No places found here. Try another area.'}</p>}
              {rows.length > n && <button type="button" onClick={() => setN(x => x + 20)} className="btn-text mx-5">Show more</button>}
            </div>
            <p className="px-5 mt-4 text-mini text-muted">Food pictures are examples until someone films the place.</p>
            <OsmCredit className="px-5" />
          </section></>)}
      </Screen>
    </div>)
}
