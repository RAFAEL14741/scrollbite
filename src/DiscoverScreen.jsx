// DiscoverScreen.jsx — the Discover tab. A DoorDash-style home for small local places: search, food circles, quick
// filters, swipe rows ("Tonight near you", Hidden gem, friends' go-tos, owner's picks, new to you) and every place
// near you as big photo cards. No ranking anyone can pay for: every row is nearest first. The map is one tap away.
import { useMemo, useRef, useState } from 'react'
import { Gem } from 'lucide-react'
import { useApp } from './store'
import { nearby, MILES, CUISINES, byId, item, walkMins, ALL_DISHES, matches } from './api'
import { priceTag } from './hours'
import { placePhoto } from './photos'
import { radiusText } from './MapSheets'
import { myFriends } from './Friends'
import DishArt from './DishArt'
import { Icon, Chip, OpenStatus, AvatarStack, Avatar, possessive } from './ui'
import { tick } from './fx'

const wide = { fontStretch: '112%' }
const partOfDay = m => (m < 11 * 60 ? 'This morning' : m < 16 * 60 ? 'This afternoon' : 'Tonight')

// Rating: "★ 4.8", from people who checked in (only they can rate). No count, it is not a contest.
function Rating({ id }) {
  const { ratingOf } = useApp(), r = ratingOf(id)
  if (!r.n) return null
  return <span className="inline-flex items-center gap-1 text-ink font-semibold"><Star />{r.avg.toFixed(1)}</span>
}
const Star = () => <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden className="text-gold"><path fill="currentColor" d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4L2.8 9.5l6.4-.8z" /></svg>

// The bookmark on a photo: 44px tap area, a small dark circle inside so it reads on any photo.
function SaveBtn({ id, cls = '' }) {
  const { s, toggle, say } = useApp(), on = !!s.savedPlaces[id]
  return (
    <button type="button" aria-label={on ? `Unsave ${byId[id].name}` : `Save ${byId[id].name}`} aria-pressed={on}
      onClick={e => { e.stopPropagation(); toggle('savedPlaces', id); tick(); say(on ? `${byId[id].name} removed from saved` : `${byId[id].name} saved`) }}
      className={`absolute w-11 h-11 grid place-items-center ${cls}`}>
      <span className={`w-9 h-9 rounded-full grid place-items-center bg-[rgb(18_17_16/.62)] backdrop-blur-sm ${on ? 'text-gold' : 'text-ink'}`}><Icon.Save size={18} on={on} /></span>
    </button>)
}

// Only the Hidden gem tag goes on a photo, so photos stay clean.
function PhotoTag({ id }) {
  const { isGem } = useApp()
  if (!isGem(id)) return null
  return <span className="absolute left-2.5 bottom-2.5 h-6 px-2 rounded-full text-mini font-bold inline-flex items-center gap-1 bg-bg/80 border border-gold text-gold"><Gem size={12} />Hidden gem</span>
}

// Store card (DoorDash's row card): photo on top, name, rating · kind · distance, open status + friends.
export function StoreCard({ row, w = 'w-[268px]' }) {
  const { openPlace } = useApp(), ref = useRef(null)
  const { place: p, friends = [] } = row
  return (
    <div className={`relative shrink-0 snap-start ${w}`} data-testid="store-card">
      <button type="button" onClick={() => openPlace(p.id, { from: ref.current })} className="block w-full text-left" aria-label={`${p.name}, ${p.cuisine}, ${MILES[p.id]} miles`}>
        <span ref={ref} className="relative block aspect-[16/10] rounded-lg overflow-hidden bg-media">
          <img src={placePhoto(p.id)} alt="" loading="lazy" decoding="async" draggable={false} className="absolute inset-0 w-full h-full object-cover" />
          <PhotoTag id={p.id} />
        </span>
        <span className="block mt-2 text-[15px] leading-5 font-extrabold truncate" style={wide}>{p.name}</span>
        <span className="mt-0.5 flex items-center gap-1.5 text-cap text-soft min-w-0 whitespace-nowrap"><Rating id={p.id} /><span className="truncate">· {p.cuisine} · {MILES[p.id]} mi · {priceTag(p.id)}</span></span>
        <span className="mt-1 flex items-center gap-2 text-cap min-w-0 min-h-[22px]"><OpenStatus placeId={p.id} short className="shrink-0" />{friends.length > 0 && <span className="flex items-center gap-1.5 min-w-0 text-muted"><AvatarStack people={friends.map(f => f.person)} size={20} max={3} /><span className="truncate">went</span></span>}</span>
      </button>
      <SaveBtn id={p.id} cls="top-0.5 right-0.5" />
    </div>)
}

// Big card for the top carousel: full photo, text on a dark fade.
function HeroCard({ row }) {
  const { openPlace, nav } = useApp(), ref = useRef(null)
  const { place: p, miles } = row
  return (
    <div className="relative shrink-0 snap-start w-[86%] max-w-[440px] wide:w-[440px]" data-testid="hero-card">
      <button type="button" onClick={() => openPlace(p.id, { from: ref.current })} className="block w-full text-left" aria-label={`${p.name}, open place`}>
        <span ref={ref} className="relative block aspect-[5/4] rounded-xl overflow-hidden bg-media">
          <img src={placePhoto(p.id)} alt="" decoding="async" draggable={false} className="absolute inset-0 w-full h-full object-cover" />
          <span aria-hidden className="absolute inset-x-0 bottom-0 h-[62%] bg-gradient-to-t from-[rgb(12_11_10/.94)] via-[rgb(12_11_10/.55)] to-transparent" />
          <span className="absolute left-4 right-4 bottom-4">
            <span className="block text-mini font-bold text-gold">{p.familyRun ? `Family-run · ${p.street}` : p.street}</span>
            <span className="block mt-1 display text-[26px] leading-[30px] line-clamp-2" style={wide}>{p.name}</span>
            <span className="mt-1.5 flex items-center gap-1.5 text-cap text-soft whitespace-nowrap min-w-0"><Rating id={p.id} /><span className="truncate">· {p.cuisine} · {walkMins(miles)} min walk</span></span>
          </span>
        </span>
      </button>
      <SaveBtn id={p.id} cls="top-1 right-1" />
      <button type="button" onClick={() => nav(`/go/${p.id}`)} aria-label={`Go there: ${p.name}`} className="absolute right-3 bottom-3 w-11 h-11 rounded-full bg-gold text-on-gold grid place-items-center shadow-lift"><Icon.Go size={19} /></button>
    </div>)
}

// A dish card (friends' go-tos, owner's picks): square photo, who says so, the dish, the place.
export function DishCard({ placeId, itemId, who, quote }) {
  const { openPlace } = useApp(), ref = useRef(null), it = item(placeId, itemId), r = byId[placeId]
  if (!it) return null
  return (
    <button type="button" onClick={() => openPlace(placeId, { dish: itemId, from: ref.current })} className="shrink-0 snap-start w-[168px] text-left" data-testid="dish-card" aria-label={`${it.name} at ${r.name}`}>
      <span ref={ref} className="relative block aspect-square rounded-lg overflow-hidden"><DishArt mini iid={itemId} />
        {who && <span className="absolute left-2 top-2 h-7 pl-0.5 pr-2.5 rounded-full bg-bg/80 backdrop-blur-sm inline-flex items-center gap-1.5 text-mini font-bold"><Avatar name={who.name} color={who.color} size={24} />{possessive(who.name)} go-to</span>}
      </span>
      <span className="block mt-2 text-ui font-bold leading-tight line-clamp-2">{it.name}</span>
      <span className="block mt-0.5 text-cap text-muted truncate">{r.name} · ${it.price}</span>
      {quote && <span className="block mt-1 text-cap text-soft italic leading-[17px] line-clamp-3">"{quote}"</span>}
    </button>)
}

// A titled swipe row. Hidden when it has nothing to show.
function Row({ title, sub, children, testid, action }) {
  const list = [].concat(children).filter(Boolean)
  if (!list.length) return null
  return (
    <section className="mt-8" data-testid={testid}>
      <div className="px-5 flex items-end justify-between gap-3">
        <div className="min-w-0"><h2 className="text-t3 font-extrabold" style={wide}>{title}</h2>{sub && <p className="text-cap text-muted mt-0.5">{sub}</p>}</div>
        {action}
      </div>
      <div className="mt-3 flex gap-3 overflow-x-auto hide-scroll snap-x snap-mandatory scroll-px-5 px-5 pb-1 overscroll-x-contain">{list}</div>
    </section>)
}

// Food circles, DoorDash style. Tap again to clear.
function Circles({ value, onPick }) {
  return (
    <div className="mt-4 flex gap-3.5 overflow-x-auto hide-scroll px-5 pb-1" role="group" aria-label="What kind of place">
      {CUISINES.filter(c => c.id !== 'all').map(c => { const on = value === c.id; return (
        <button key={c.id} type="button" onClick={() => onPick(on ? null : c.id)} aria-pressed={on} className="shrink-0 w-[68px] flex flex-col items-center gap-1.5">
          <span className={`w-[64px] h-[64px] rounded-full overflow-hidden ${on ? 'ring-2 ring-gold ring-offset-2 ring-offset-bg' : ''}`}><DishArt thumb iid={c.iid} /></span>
          <span className={`text-mini text-center leading-4 ${on ? 'text-gold font-bold' : 'text-soft font-semibold'}`}>{c.label}</span>
        </button>) })}
    </div>)
}

const CHIPS = [['open', 'Open now'], ['friends', 'Friends went'], ['new', 'New to you'], ['gem', 'Hidden gems']]

export default function DiscoverScreen() {
  const { s, setSheet, go, now, isGem, cozy } = useApp()
  const [q, setQ] = useState(''), [kind, setKind] = useState(null), [chips, setChips] = useState([])
  const flip = id => { tick(); setChips(x => (x.includes(id) ? x.filter(y => y !== id) : [...x, id])) }
  const base = { checkins: s.checkins, friends: s.friends, now, radius: s.radius }
  const all = nearby(base)
  const filtering = !!q.trim() || !!kind || chips.length > 0
  const results = filtering ? nearby({ ...base, query: q, filter: chips.filter(c => c !== 'gem') }).filter(x => (!kind || x.place.cuisine === kind) && (!chips.includes('gem') || isGem(x.place.id))) : []

  // Dishes that match the search (Uber Eats shows dishes next to stores), only from places in range.
  const dishHits = q.trim().length > 1 ? ALL_DISHES.filter(d => MILES[d.placeId] <= s.radius && (!kind || byId[d.placeId].cuisine === kind) && matches(d.name + ' ' + d.desc, q)).slice(0, 10) : []
  const open = all.filter(x => x.open), heroes = (open.length ? open : all).slice(0, 5)
  const gems = all.filter(x => isGem(x.place.id))
  const fresh = all.filter(x => !x.visited)
  const friends = myFriends(s)
  const gotos = useMemo(() => friends.map(p => ({ who: p, ...p.goTo })).filter(g => byId[g.placeId] && MILES[g.placeId] <= s.radius), [friends, s.radius]) // eslint-disable-line react-hooks/exhaustive-deps
  const picks = all.filter(x => x.place.ownerPick).map(x => ({ placeId: x.place.id, ...x.place.ownerPick }))
  const clear = () => { setQ(''); setKind(null); setChips([]) }
  const title = kind ? `${CUISINES.find(c => c.id === kind)?.label || kind} near you` : q.trim() ? `"${q.trim()}"` : CHIPS.filter(c => chips.includes(c[0])).map(c => c[1]).join(' · ')

  return (
    <div className="relative">
    <div className="screen pb-28" data-testid="discover">
      <header className="sticky top-0 z-10 bg-bg/95 backdrop-blur-md pt-[max(8px,env(safe-area-inset-top))] pb-3">
        <div className="pl-3 pr-4 h-12 flex items-center justify-between gap-2">
          <button type="button" onClick={() => setSheet({ type: 'area' })} className="h-11 min-w-0 flex items-center gap-1.5 px-2 text-ui font-bold" aria-label={`Change area: ${s.hood}, ${radiusText(s.radius)}`}>
            <Icon.Pin size={20} className="text-gold shrink-0" /><span className="truncate">{s.hood} · {radiusText(s.radius)}</span><Icon.ChevronDown size={16} className="shrink-0" />
          </button>
        </div>
        <label className="mx-5 mt-1 h-12 rounded-full bg-raised border border-line flex items-center gap-2.5 pl-4 pr-1 focus-within:border-soft">
          <Icon.Search size={19} className="text-soft shrink-0" />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Pizza, tacos, a latte, a shop name…" aria-label="Search places or food" enterKeyHint="search" className="flex-1 min-w-0 bg-transparent outline-none text-ui font-medium" />
          {q && <button type="button" aria-label="Clear search" onClick={() => setQ('')} className="w-11 h-11 grid place-items-center text-soft shrink-0"><Icon.Close size={18} /></button>}
        </label>
      </header>

      <Circles value={kind} onPick={k => { tick(); setKind(k) }} />
      <div className="mt-3 flex gap-2 overflow-x-auto hide-scroll px-5" role="group" aria-label="Filters">
        <Chip onClick={() => setSheet({ type: 'walk' })} icon={<Icon.Walk size={16} />} className="shrink-0 !border-gold !text-gold">Walk tonight</Chip>
        {CHIPS.map(([id, label]) => <Chip key={id} on={chips.includes(id)} onClick={() => flip(id)} className="shrink-0">{label}</Chip>)}
      </div>

      {filtering ? (
        <section className="mt-6 fade-up" key={title} data-testid="discover-results">
          <div className="px-5 flex items-center justify-between gap-3">
            <h2 className="text-t3 font-extrabold truncate" style={wide}>{title}</h2>
            <button type="button" onClick={clear} className="h-11 px-1 text-cap font-bold text-gold shrink-0">Clear</button>
          </div>
          {dishHits.length > 0 && <div className="mt-3" data-testid="dish-hits"><p className="px-5 eyebrow">Dishes</p><div className="mt-2 flex gap-3 overflow-x-auto hide-scroll snap-x scroll-px-5 px-5 pb-1">{dishHits.map(d => <DishCard key={d.placeId + d.id} placeId={d.placeId} itemId={d.id} />)}</div><p className="px-5 mt-5 eyebrow">Places</p></div>}
          {results.length === 0 ? (
            <div className="px-5 mt-3">
              <p className="text-ui text-soft">Nothing {radiusText(s.radius)} matches that.</p>
              <button type="button" onClick={() => setSheet({ type: 'area' })} className="btn-tertiary mt-1 !px-0">Look farther</button>
            </div>) : (
            <div className="mt-3 px-5 grid gap-x-4 gap-y-6 grid-cols-1 min-[640px]:grid-cols-2 min-[1100px]:grid-cols-3">{results.map(r => <StoreCard key={r.place.id} row={r} w="w-full" />)}</div>)}
        </section>
      ) : (
        <div className="fade-up">
          {cozy && <p className="mx-5 mt-5 rounded-lg bg-surface px-4 py-3 text-cap text-soft" data-testid="cozy-note">Bad weather out. The closest spots are first today.</p>}
          {heroes.length > 0 && <section className="mt-6" data-testid="row-tonight">
            <h2 className="px-5 text-t3 font-extrabold" style={wide}>{partOfDay(now)} near you</h2>
            <div className="mt-3 flex gap-3 overflow-x-auto hide-scroll snap-x snap-mandatory scroll-px-5 px-5 pb-1 overscroll-x-contain">{heroes.map(r => <HeroCard key={r.place.id} row={r} />)}</div>
          </section>}

          <Row title="Your friends' go-tos" sub="The one thing they always get" testid="row-gotos">
            {gotos.map(g => <DishCard key={g.who.id} placeId={g.placeId} itemId={g.itemId} who={g.who} />)}
          </Row>
          <Row title="Hidden gems" sub="Loved by the few who've been" testid="row-gems">
            {gems.map(r => <StoreCard key={r.place.id} row={r} w={gems.length === 1 ? 'w-full max-w-[520px]' : undefined} />)}
          </Row>
          <Row title="Owner's picks" sub="What each owner is proudest of" testid="row-picks">
            {picks.map(p => <DishCard key={p.placeId} placeId={p.placeId} itemId={p.itemId} quote={p.note} />)}
          </Row>
          <Row title="New to you" sub="Close by, never been" testid="row-new">
            {fresh.map(r => <StoreCard key={r.place.id} row={r} />)}
          </Row>

          <section className="mt-9" data-testid="all-near">
            <div className="px-5"><h2 className="text-t3 font-extrabold" style={wide}>Every place near you</h2><p className="text-cap text-muted mt-0.5">Nearest first. Nobody pays to move up.</p></div>
            {all.length === 0 ? (
              <div className="px-5 mt-3"><p className="text-ui text-soft">Nothing {radiusText(s.radius)} yet.</p><button type="button" onClick={() => setSheet({ type: 'area' })} className="btn-tertiary mt-1 !px-0">Look farther</button></div>
            ) : <div className="mt-4 px-5 grid gap-x-4 gap-y-6 grid-cols-1 min-[640px]:grid-cols-2 min-[1100px]:grid-cols-3">{all.map(r => <StoreCard key={r.place.id} row={r} w="w-full" />)}</div>}
          </section>
          {friends.length === 0 && <button type="button" onClick={() => go('friends')} className="mx-5 mt-8 w-[calc(100%-2.5rem)] rounded-lg bg-surface p-4 text-left flex items-center gap-3"><Icon.Friends size={22} className="text-gold shrink-0" /><span className="flex-1 text-ui text-soft">Follow friends to see their go-to spots here.</span><Icon.ChevronRight size={18} className="text-muted" /></button>}
        </div>)}
    </div>
    {/* Map bubble, Airbnb style: always there at the bottom, so nobody misses the live map */}
    <button type="button" onClick={() => go('map')} data-testid="map-bubble" data-float aria-label="Show the map"
      className="absolute left-1/2 -translate-x-1/2 bottom-4 z-20 h-12 pl-4 pr-5 rounded-full bg-cream text-bg flex items-center gap-2 text-ui font-extrabold shadow-[0_10px_30px_rgb(0_0_0/.55)] active:scale-95 transition-transform bubble-in">
      <span className="relative grid place-items-center"><Icon.Map size={20} /><span aria-hidden className="absolute -top-0.5 -right-1 w-2.5 h-2.5 rounded-full bg-gold ring-2 ring-cream" /></span>Map
    </button>
    </div>)
}
