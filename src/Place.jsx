// Place.jsx — /place/:key. The name, the food, and only what is real: clips, ratings from people who checked in, hours, street, phone, website.
// A place whose shop made its own page (sql/005) wears it: shop/PageView.jsx. Everybody else keeps the page we make from the map.
import { useEffect, useMemo, useState, useRef } from 'react'
import { useApp } from './store'
import * as db from './db'
import { from, isDemo, isPractice } from './demo'
import { legOf, mapsUrl, nextOpen } from './places'
import { parseHours, openState } from './hours'
import { fitName, useFrame } from './fit'
import { breakName } from './fit2'
import { coverUrl, dayOnly } from './feed'
import { cutOf, TONES } from './cuts'
import { current, parse } from './router'
import { useShopPage, shopState, withHours } from './db/shops'
import { placeTell } from './db/truth'
import SellerLine from './SellerLine'
import { wear } from './quiet/state'
import { shopTone } from './shop/Hero'
import PageView from './shop/PageView'
import './pshop.css'
import Find from './shop/PageFind'
import { MenuSwipe } from './shop/Menu'
import { DishDeck, MenuWords, SwipeCard, shotOf } from './shop/Dish'
import Near from './shop/Near'
import { useMenu } from './menu'
import Pop from './shop/Pop'
import Allergy from './sheets/Allergy'
import { orderKey } from './orders/where'
import { useLayout } from './layout'
import { ClipGrid } from './rows'
import { CheckNote, checking } from './Go'
import { saveFor } from './Watch'
import { Icon, IconButton, Bite, Button, ButtonRow, BigName, DemoTag, Dots, Food, Stars, Face, FaceStack, H2, Bone, Failed, OsmCredit, ago, dayWord, useBar } from './ui'

const low = t => t.charAt(0).toLowerCase() + t.slice(1), many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`
export { breakName } // Pick and Discover take it from here
/** Under a rating: what the shop said back. Everybody can read it. */
const Reply = ({ r, place }) => (r?.body ? <div className="reply" data-testid="reply"><p className="text-cap font-bold">{place.name} replied</p><p className="mt-0.5 text-ui [overflow-wrap:anywhere]">{r.body}</p></div> : null)
// "Ask" lives in sheets/Ask.jsx. Only shown where the server says a question will be answered; without it there is the phone.
const askFile = Object.values(import.meta.glob('./sheets/Ask.jsx'))[0]
function AskSlot({ place, page }) { const [C, setC] = useState(null); useEffect(() => { let on = true; askFile?.().then(m => on && setC(() => m.AskButton || null), () => {}); return () => { on = false } }, []); return C ? <C place={place} page={page} /> : null }

// Street, hours, phone, website: our looked-up facts (PlaceFacts.jsx). It takes the place of Find; until that file is here, Find stays. Its dishes are ours to show, so it gets none.
const Facts = Object.values(import.meta.glob('./PlaceFacts.jsx', { eager: true }))[0]?.default || null

/** One or two clips: the clip, and beside it what the one who filmed it said. Never a big stamp of the picture that is on top already. */
function Voices({ clips, place, fake, onDemo }) {
  const { setSheet } = useApp()
  return <ul className="px-5 space-y-5" data-testid="clip-grid">{clips.map(c => <li key={c.id} className="voice"><button type="button" className="voice-clip" onClick={() => setSheet({ type: 'clip', clip: c, place, play: true })} aria-label={`Clip${c.dish ? ': ' + c.dish : ''} by ${c.author.name}`}>{coverUrl(c) && <img src={coverUrl(c)} alt="" loading="lazy" decoding="async" />}{c.kind !== 'image' && <Icon.Play size={30} />}</button>
    <div className="min-w-0 flex-1">{(c.caption || c.dish) && <p className="human text-say2 text-pretty [overflow-wrap:anywhere]">{c.caption ? <>&ldquo;{c.caption}&rdquo;</> : c.dish}</p>}<p className="mt-2 text-ui font-bold flex flex-wrap items-center gap-x-2">{c.mine ? 'You' : c.anon ? 'A member' : c.author.name}{fake && <DemoTag onClick={onDemo} />}</p>{c.caption && c.dish && <p className="text-cap font-medium text-soft">{c.dish}</p>}</div></li>)}</ul>
}

const WHY = 'tell us what is wrong here'
/** At the foot of every real place: tell us what is wrong here, without leaving the page. */
function Wrong({ p }) {
  const { uid, ensure, say, need, sheet, setSheet } = useApp(), [open, setOpen] = useState(false), [sent, setSent] = useState(false), later = useRef('')
  const tell = async what => { if (need(WHY, null)) { later.current = what; return } try { const id = await ensure(p), r = await placeTell({ ...p, id }, what); if (r.ok) setSent(true); else say(r.reason === 'slow' ? 'That is a lot for one day. Try again tomorrow.' : r.reason === 'network' ? 'No connection. Nothing was sent.' : 'That did not go through.') } catch { say('That did not go through.') } }
  useEffect(() => { if (uid && later.current) { const w = later.current; later.current = ''; tell(w) } }, [uid]) // eslint-disable-line react-hooks/exhaustive-deps -- a guest tapped it, joined, and it is told now
  useEffect(() => { if (sheet?.type === 'gate' && sheet.why !== WHY) later.current = '' }, [sheet]) // they left it and tapped something else: only the last tap is done after joining
  if (sent) return <p className="px-5 mt-5 text-ui font-semibold" role="status">Thank you. A second person makes it certain.</p>
  return <div className="px-5 mt-3"><button type="button" aria-expanded={open} className="btn-text !text-cap" onClick={() => setOpen(o => !o)}>Something wrong here?</button>{open && <div className="mt-2 flex flex-wrap gap-2 fade-up"><button type="button" className="chip" onClick={() => tell('gone')}>Closed for good</button><button type="button" className="chip" onClick={() => tell('shut')}>Closed right now</button><button type="button" className="chip" onClick={() => tell('wrong')}>Wrong hours or spot</button><button type="button" className="chip" onClick={() => setSheet({ type: 'feedback', start: `${p.name}: `, screen: `/place/${p.key}` })}>Something else</button></div>}</div>
}

export default function Place({ p, menu }) {
  const page = useShopPage(p), [allergy, setAllergy] = useState(null)
  // A shop's page is looked at once before anything is drawn, so the page never changes its clothes in front of you.
  const drawn = useRef(null), [late, setLate] = useState(false), wait = drawn.current !== p.key && !late && p.id && (!isDemo(p) || isPractice(p)) && page === undefined, ask = (pl, pg) => setAllergy({ place: pl, phone: pg?.phone || (pl.key === p.key ? page?.phone : undefined) }) // the menu swipes on to other places: the call goes to the kitchen of that dish
  // Once drawn it stays: the first check-in at a place gives it its id, and going back to grey boxes then threw the check-in and its answer away.
  useEffect(() => { if (!wait) drawn.current = p.key }, [wait, p.key])
  useEffect(() => { if (!wait) return undefined; const t = setTimeout(() => setLate(true), 900); return () => clearTimeout(t) }, [wait])
  if (wait) return <div className="min-h-full" aria-busy="true"><div data-hero={p.key} className="sk h-[46dvh] w-full" /><div className="px-5"><Bone className="h-6 w-1/2 mt-8" /><Bone className="h-5 w-1/3 mt-3" /></div></div>
  const look = page ? wear(shopTone(p, page)) : undefined
  return <div className="min-h-full h-full" style={look}>{menu ? <MenuSwipe place={p} page={page?.dishes?.length ? page : null} start={parse(current()).id} onAllergy={ask} /> : <Front p={p} page={page || null} onAllergy={() => ask(p, page)} />}{allergy && <Pop onClose={() => setAllergy(null)}>{close => <Allergy sheet={allergy} onClose={close} />}</Pop>}</div>
}
function Front({ p, page, onAllergy }) {
  useBar(page ? TONES[shopTone(p, page)][0] : null)
  const { guest, patch, uid, feed, blocks, spot, now, back, nav, setSheet, isSaved, toggleSave, visited, lastVisit, friendsAt, people, learnPeople, demo, doCheckIn, check, openPlace, myRating, removeRating, flags } = useApp(), { clips, menu } = useMenu(p, page), fake = isDemo(p), layout = useLayout()
  const [rev, setRev] = useState({ state: 'busy', list: [] })
  const loadRev = async () => {
    if (!p.id) { setRev({ state: 'ok', list: [] }); return }
    try {
      if (guest && !fake) { const l = await db.guestReviews(p.id); patch('people', o => ({ ...Object.fromEntries(l.filter(r => !r.anon).map(r => [r.user_id, { id: r.user_id, username: r.username, name: r.name, photo_path: r.photo_path }])), ...o })); setRev({ state: 'ok', list: l }); return }
      const l = await from(p.id, db).getReviews(p.id); if (!fake) await learnPeople(l.map(r => r.user_id)).catch(() => {}); setRev({ state: 'ok', list: l })
    } catch { setRev({ state: 'error', list: [] }) }
  }
  useEffect(() => { loadRev(); const f = e => e.detail === p.key && loadRev(); addEventListener('sb:reviews', f); return () => removeEventListener('sb:reviews', f) }, [p.id, uid]) // eslint-disable-line react-hooks/exhaustive-deps
  const at = useMemo(() => withHours(p, page, now), [p, page, now]), leg = legOf(at, spot, now), saved = isSaved(p), been = visited(p), fr = friendsAt(p), dishes = page ? [] : menu?.dishes || [], shot = dishes.some(shotOf), hero = clips.map(coverUrl).find(Boolean), photo = !!hero || shot, toDish = d => nav(`/place/${p.key}/menu/${d.id}`), food = cutOf(p), st = page ? shopState(p, page, now) : openState(p, now), shut = !fake && (!leg.ok || !!p.gone || (!!page && st.known && !st.open)), other = shut ? nextOpen(p, spot, now) : null
  const reviews = rev.list.filter(r => !blocks[r.user_id]), avg = reviews.length ? reviews.reduce((a, r) => a + r.stars, 0) / reviews.length : 0, own = r => r.mine || (!!uid && r.user_id === uid), mine = myRating(p) || reviews.find(own)
  const kind = (p.cuisine || '').split(',')[0], busy = checking(check, p)
  const open = st.known && !p.gone && !p.seller ? st.label : null, W = Math.min(useFrame(), 480), land = layout === 'land', small = W < 360, px = land ? 180 : small ? 200 : 270, pad = small ? 150 : 190 // pad = what the food takes of the width
  const size = photo ? fitName(p.name, W - 104, 48, 2) : fitName(p.name, W - 40, land ? 48 : small ? 58 : 76, 3), cutName = breakName(p.name, size, W - (photo ? 104 : 40))
  // The food may touch the foot of the last line, never more: long names push it down.
  const foot = 72 + cutName.lines.length * size * 1.04, top = land ? 48 : Math.max(160, Math.round(foot - size * (20 + cutName.lines.at(-1) * size > W - pad ? 0.14 : 0.9))), hang = Math.max(90, top + px - 340), roll = !photo && dishes.length > 0, room = land ? 150 : small ? 236 : 308, lift = Math.max(0, Math.ceil(cutName.lines.length * size * 1.04 + 26 - 40)) // roll = no photo, but dishes we know by name: they roll by under the name. lift = what the name sign takes from the foot of the photos
  const away = leg.real ? `, ${leg.mins} minute${leg.mins === 1 ? '' : 's'} away` : ''
  // The parts both kinds of page have.
  const buttons = <><IconButton label="Back" onClick={back} data-fx="back"><Icon.Back size={24} /></IconButton>{isPractice(p) && <span className="pshop-tag">Practice</span>}<span className="flex gap-2">
            {!shut && <IconButton className="min-[360px]:hidden" label={saved ? `Remove ${p.name} from Saved` : `Save ${p.name}`} pressed={saved} onClick={() => toggleSave(p)}><Icon.Save on={saved} size={23} /></IconButton>}
            <IconButton label={`Send ${p.name} to a friend`} onClick={() => setSheet({ type: 'share', place: p })}><Icon.Share size={23} /></IconButton></span></>
  const notes = <>
          {fr.length > 0 && <p className="mt-3 flex items-center gap-2 text-cap font-semibold text-soft"><FaceStack people={fr.map(f => f.person)} size={26} />{fr[0].person.name} was here{fr[0].demo ? '' : ' ' + dayWord(fr[0].at)}</p>}
          {been && <p className="mt-2 text-cap font-semibold text-soft flex items-center gap-1.5"><Icon.Check size={14} />You were here {dayWord(lastVisit(p))}</p>}
  </>
  const some = !!(p.street || p.phone || p.website || p.hours || p.facts || p.seller) // else there is nothing to list, and one line under the name says so
  const bare = useMemo(() => (p.facts ? { ...p, facts: { ...p.facts, dishes: [] } } : p), [p])
  const clipsPart = (
        <section className={page || clips.length ? 'mt-9' : 'mt-6'} data-testid="place-clips">
          {clips.length > 2 || (page && clips.length > 0) ? <ClipGrid clips={clips} place={p} lead /> : clips.length > 0 ? <Voices clips={clips} place={p} fake={fake} onDemo={() => setSheet({ type: 'demo' })} /> : !feed && <div className="px-5"><Bone className="h-24 w-full" /></div>}
          {been && <div className="px-5 mt-4"><Button size="md" variant="outline" icon={<Icon.Camera size={20} />} onClick={() => nav(`/create/${p.key}`)}>Post a photo or clip</Button></div>}
        </section>)
  const ratings = (
        <section className="mt-9" data-testid="reviews">
          {reviews.length > 0 && !fake ? <div className="px-5 flex items-end gap-3"><h2 className="display name text-[64px] leading-[64px]" aria-label={`Ratings: ${avg.toFixed(1)} of 5`}>{avg.toFixed(1)}</h2><p className="human text-say3 flex-1 min-w-0 pb-1.5">from {reviews.length === 1 ? 'one person' : `${reviews.length} people`} who really went</p><Button size="md" variant="outline" className="mb-1" onClick={() => setSheet({ type: 'review', place: p, mine })}>{mine ? 'Edit yours' : 'Rate'}</Button></div>
            : <H2 sub="Only people who checked in can rate" action={<Button size="md" variant="outline" onClick={() => setSheet({ type: 'review', place: p, mine })}>{mine ? 'Edit yours' : 'Rate'}</Button>}>Ratings</H2>}
          <div className="px-5 mt-3">
            {rev.state === 'busy' && <Bone className="h-12 w-full mt-2" />}{rev.state === 'error' && <Failed className="!px-0" text="Ratings could not load." onRetry={loadRev} />}
            {rev.state === 'ok' && reviews.length === 0 && <p className="text-ui text-soft">{fake ? 'No ratings yet.' : 'Nobody has rated it yet. Go, check in, and yours is the first.'}</p>}
            {reviews.map(r => { const me = own(r), who = r.anon ? null : people[r.user_id] || (fake && demo.people[r.user_id]) || undefined; return (
              <article key={r.id || r.user_id} className="py-4 flex gap-3.5 border-b border-hair last:border-0"><Face p={who} size={40} /><div className="min-w-0 flex-1"><div className="flex items-center gap-2"><span className="text-ui font-bold truncate">{me ? 'You' : r.anon ? 'A member' : who?.name || 'Someone'}</span>{fake ? <DemoTag onClick={() => setSheet({ type: 'demo' })} /> : <span className="ml-auto text-mini font-semibold text-muted shrink-0">{r.anon ? dayOnly(Date.parse(r.created_at)) : ago(Date.parse(r.created_at))}</span>}</div><Stars n={r.stars} size={15} />{r.body && <p className="mt-1 text-ui [overflow-wrap:anywhere]">{r.body}</p>}
                <Reply r={page?.replies?.[r.id]} place={p} />{me && <button type="button" className="h-11 min-w-11 text-left text-cap font-semibold text-muted" onClick={() => removeRating(p)}>Delete</button>}{!me && !fake && r.id && <button type="button" className="h-11 min-w-11 text-left text-cap font-semibold text-muted" onClick={() => setSheet({ type: 'report', target: { review_id: r.id }, what: 'rating' })}>Report</button>}</div></article>) })}
          </div>
        </section>)
  const end = <>{!page && !p.seller && <Near place={p} />}
        <section className="pb-6">
          {!fake && <Wrong p={p} />}
          {isPractice(p) && <div className="mx-5 mt-5 pt-2 border-t border-hair flex items-center justify-between gap-3"><span className="text-ui font-bold">This shop is made up. You run it.</span><button type="button" className="btn-text" onClick={() => nav('/shop/practice/page')}>Change it</button></div>}
          {!fake && !page && !p.seller && <div className="mx-5 mt-5 pt-2 border-t border-hair flex items-center justify-between gap-3"><span className="text-ui font-bold">Do you run this place?</span><button type="button" className="btn-text" onClick={() => nav('/run')}>Make it yours</button></div>}
          {!fake && !p.seller && <OsmCredit className="px-5 mt-2" />}
        </section></>
  const gone = p.gone && !p.away && <p data-testid="gone" className="mt-3 text-body font-bold">{p.off ? 'This shop is not on ScrollBite.' : p.goneMine ? 'You told us it closed for good.' : 'Closed for good, people told us.'}</p>
  const nextButton = other && <button type="button" className="btn-text max-w-full text-left" onClick={() => openPlace(other.place)}>Open now: {other.place.name}{other.leg.real ? `, ${other.leg.mins} min` : ''}</button>
  return (
    <div className="min-h-full flex flex-col" data-testid="place">
      <div className="flex-1 w-full max-w-[720px] land:max-w-none mx-auto">
        {page ? <PageView place={p} page={page} cover={hero} rating={reviews.length > 2 ? <>{avg.toFixed(1)} stars from {many(reviews.length, 'visit')}</> : null} top={<div className="shop-top">{buttons}</div>} seller={p.seller ? <SellerLine place={p} /> : null} notes={<>{gone}{p.gone && !p.away && nextButton}{notes}</>} clips={clips.length > 0 || been ? clipsPart : null} ask={flags.ask && !p.gone ? <AskSlot place={p} page={page} /> : null} reviews={<>{ratings}{end}</>} onAllergy={onAllergy} /> : <>
        <div className={`on-food relative ${photo ? 'h-[56dvh] max-h-[500px] min-h-[280px] land:min-h-[220px]' : roll ? '' : 'min-h-[340px] land:min-h-[200px] pb-6'}`} style={roll ? { height: Math.round(foot) + room + 64 } : p.seller && !photo && !land ? { minHeight: `calc(${340 + hang}px + env(safe-area-inset-top))` } : undefined}>
          <div data-hero={p.key} className="absolute inset-0 overflow-hidden">
            {shot || (!photo && roll) ? <DishDeck place={p} dishes={dishes} W={W} lift={photo ? lift : 0} poster={roll} head={Math.round(foot)} room={room} onOpen={toDish} /> : hero ? <button type="button" className="absolute inset-0 w-full !scale-100" aria-label={`Play the clip of ${p.name}`} onClick={() => setSheet({ type: 'clip', clip: clips.find(coverUrl), place: p, play: true })}><img src={hero} alt="" draggable={false} className="absolute inset-0 w-full h-full object-cover" /></button> : <span aria-hidden className="absolute rounded-full bg-circle w-[360px] h-[360px] -right-[96px] top-[96px]" />}
            {photo && <span aria-hidden className="shade-top !h-20 pointer-events-none" />}</div>
          <div className="relative z-10 pt-[max(14px,env(safe-area-inset-top))] px-4 flex justify-between pointer-events-none [&_button]:pointer-events-auto">{buttons}</div>
          {photo ? <div className="absolute z-10 left-0 right-0 -bottom-10 leading-none pointer-events-none"><span className="sign !pt-3.5 !pb-3 !pr-6"><BigName name={p.name} width={cutName.width} max={size} lines={3} className="line-clamp-3 !mr-0" /></span></div>
            : <><div className="relative z-10 px-5 mt-3.5 pointer-events-none"><BigName name={p.name} max={size} lines={3} width={W - 40} />{!roll && <p className="human text-say2 mt-3" style={{ maxWidth: land ? undefined : W - pad - 8 }}>{kind}{away}</p>}</div>
              {!roll && <div aria-hidden className="absolute inset-x-0 top-0 -bottom-[240px] overflow-clip pointer-events-none"><Food id={food.id} px={px} eager shadow style={{ top: `calc(${top}px + env(safe-area-inset-top))`, right: land ? 90 : small ? -52 : -70 }} className="absolute" /></div>}</>}
        </div>
        <div className={`px-5 ${photo ? 'mt-[60px]' : 'mt-5'}`} style={photo || roll || land || p.seller ? undefined : { minHeight: hang - 12, paddingRight: pad }}>
          {p.seller ? <SellerLine place={p} /> : photo || roll ? <p className="text-ui font-bold flex flex-wrap items-center gap-x-2">{fake ? <>{kind}, made up place<DemoTag onClick={() => setSheet({ type: 'demo' })} /></> : <span>{[reviews.length ? many(avg.toFixed(1).replace('.0', ''), 'star') : null, kind + away, open && low(open)].filter(Boolean).join(', ')}</span>}</p>
            : <><p className="text-ui font-bold">{open || 'No clips yet'}</p><p className="mt-1 text-ui text-soft">{open ? 'No clips yet. ' : ''}Yours could be the first.{!some && ' We know the name and the spot, not more yet.'}</p>{food.known && <p data-testid="example" className="mt-2 text-mini font-semibold text-muted">Example dish</p>}</>}
          {gone}{!p.away && nextButton}
          {notes}
        </div>
        {orderKey(p) && <div className="px-5 mt-5"><Button full variant="outline" onClick={() => nav(`/order/${orderKey(p)}`)}>Order for pickup</Button></div>}
        {dishes.length > 2 && <SwipeCard menu={menu} onOpen={toDish} />}
        {Facts && !fake && !p.seller && some && <Facts place={bare} />}
        {Facts && !fake && !p.away && <div className="px-5 pt-9" data-testid="place-info"><button type="button" className="find-street w-full text-left" onClick={() => nav(`/go/${p.key}`)}><span className="flex-1 min-w-0"><span className="block display name text-t2">On the map</span><span className="block mt-1 text-ui font-medium text-soft">{leg.real ? `${leg.mins} minute${leg.mins === 1 ? '' : 's'} away` : leg.dist}</span></span><span aria-hidden className="find-pin"><Icon.Pin size={26} /></span></button></div>}
        {(menu?.kind === 'demo' || dishes.length > 2) && <MenuWords menu={menu} onOpen={toDish} />}

        {clipsPart}
        {fake ? p.street && <div className="px-5 pt-9" data-testid="place-info"><p className="display name text-t2">{p.street}</p><p className="mt-1 text-ui font-medium text-soft">A made-up street, so it is not on the map</p></div>
          : Facts ? null
          : <Find place={p} dist={leg.real ? `${leg.mins} minute${leg.mins === 1 ? '' : 's'} away` : leg.dist} map={mapsUrl(p)} onMap={e => { e.preventDefault(); nav(`/go/${p.key}`) }} week={parseHours(p.hours)} now={now} links={{ phone: p.phone?.split(/[;,]/)[0], site: p.website }} />}

        {ratings}{end}</>}
      </div>
      <div className="sticky bottom-0 z-30 px-4 pt-3 pb-[max(14px,env(safe-area-inset-bottom))] bg-white shadow-[0_-8px_22px_rgb(60_30_0/.10)]"><div className="max-w-[560px] mx-auto">
        <CheckNote place={p} className="mb-3" />
        <ButtonRow>
          {!shut && <span className="max-[359px]:hidden"><IconButton square label={saved ? `Remove ${p.name} from Saved` : `Save ${p.name}`} pressed={saved} size={60} onClick={() => toggleSave(p)}><Icon.Save on={saved} size={25} /></IconButton></span>}
          {!shut && <Button variant="outline" size="xl" className="!px-4 min-w-[100px]" onClick={() => !busy && doCheckIn(p)} aria-label={`Check in at ${p.name}`} aria-busy={busy || undefined}>{busy ? <Dots /> : 'Check in'}</Button>}
          {shut ? <Bite full={false} icon={<Icon.Save solid />} done={saved} onClick={() => toggleSave(p)} aria-label={saved ? `Remove ${p.name} from Saved` : `Save ${p.name}`}>{saved ? 'Saved' : p.gone ? 'Save' : saveFor(st)}</Bite>
            : <Bite full={false} mins={leg.real ? leg.mins : undefined} icon={<Icon.Go />} onClick={() => nav(`/go/${p.key}`)} aria-label={`Go there: ${p.name}`}>Go there</Bite>}
        </ButtonRow>
        {shut && !p.gone && <div className="mt-1 -mb-1 flex justify-center gap-7"><Button variant="text" onClick={() => nav(`/go/${p.key}`)} aria-label={`Go there: ${p.name}`}>Go there</Button><Button variant="text" onClick={() => !busy && doCheckIn(p)} aria-label={`Check in at ${p.name}`}>{busy ? <Dots /> : 'Check in'}</Button></div>}
      </div></div>
    </div>)
}
