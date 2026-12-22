// Place.jsx — /place/:key. The name, the food, and only what is real: clips, ratings from people who checked in, hours, street, phone, website.
// A place whose shop made its own page (sql/005) wears it: shop/PageView.jsx. Everybody else keeps the page we make from the map.
import { useEffect, useMemo, useState } from 'react'
import { useApp } from './store'
import * as db from './db'
import { from, isDemo } from './demo'
import { legOf, nextOpen } from './places'
import { weekRows, openState } from './hours'
import { fitName, useFrame } from './fit'
import { breakName } from './fit2'
import { visible, coverUrl, dayOnly } from './feed'
import { cutOf, TONES } from './cuts'
import { current, parse } from './router'
import { useShopPage, shopState, withHours } from './db/shops'
import { placeTell } from './db/truth'
import { wear } from './quiet/state'
import { shopTone } from './shop/Hero'
import PageView, { Fact } from './shop/PageView'
import { MenuSwipe } from './shop/Menu'
import Pop from './shop/Pop'
import Allergy from './sheets/Allergy'
import { useLayout } from './layout'
import { ClipGrid } from './rows'
import { CheckNote, checking } from './Go'
import { saveFor } from './Watch'
import { Icon, IconButton, Bite, Button, ButtonRow, BigName, DemoTag, Dots, Food, PlaceArt, Stars, Face, FaceStack, H2, Bone, Failed, OsmCredit, ago, dayWord, useBar } from './ui'

const low = t => t.charAt(0).toLowerCase() + t.slice(1), many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`
export { breakName } // Pick and Discover take it from here
/** Under a rating: what the shop said back. Everybody can read it. */
const Reply = ({ r, place }) => (r?.body ? <div className="reply" data-testid="reply"><p className="text-cap font-bold">{place.name} replied</p><p className="mt-0.5 text-ui [overflow-wrap:anywhere]">{r.body}</p></div> : null)
// "Ask" lives in sheets/Ask.jsx. Only shown where the server says a question will be answered; without it there is the phone.
const askFile = Object.values(import.meta.glob('./sheets/Ask.jsx'))[0]
function AskSlot({ place, page }) { const [C, setC] = useState(null); useEffect(() => { let on = true; askFile?.().then(m => on && setC(() => m.AskButton || null), () => {}); return () => { on = false } }, []); return C ? <C place={place} page={page} /> : null }

/** At the foot of every real place: tell us what is wrong here, without leaving the page. */
function Wrong({ p }) {
  const { ensure, say, need, setSheet } = useApp(), [open, setOpen] = useState(false), [sent, setSent] = useState(false)
  const tell = async what => { if (need('tell us what is wrong here', null)) return; try { const id = await ensure(p), r = await placeTell({ ...p, id }, what); if (r.ok) setSent(true); else say(r.reason === 'slow' ? 'That is a lot for one day. Try again tomorrow.' : r.reason === 'network' ? 'No connection. Nothing was sent.' : 'That did not go through.') } catch { say('That did not go through.') } }
  if (sent) return <p className="px-5 mt-5 text-ui font-semibold" role="status">Thank you. A second person makes it certain.</p>
  return <div className="px-5 mt-3"><button type="button" aria-expanded={open} className="btn-text !text-cap" onClick={() => setOpen(o => !o)}>Something wrong here?</button>{open && <div className="mt-2 flex flex-wrap gap-2 fade-up"><button type="button" className="chip" onClick={() => tell('gone')}>Closed for good</button><button type="button" className="chip" onClick={() => tell('shut')}>Closed right now</button><button type="button" className="chip" onClick={() => tell('wrong')}>Wrong hours or spot</button><button type="button" className="chip" onClick={() => setSheet({ type: 'feedback', start: `${p.name}: `, screen: `/place/${p.key}` })}>Something else</button></div>}</div>
}

export default function Place({ p, menu }) {
  const page = useShopPage(p), [allergy, setAllergy] = useState(false)
  // A shop's page is looked at once before anything is drawn, so the page never changes its clothes in front of you.
  const [late, setLate] = useState(false), wait = !late && p.id && !isDemo(p) && page === undefined, ask = () => setAllergy(true)
  useEffect(() => { if (!wait) return undefined; const t = setTimeout(() => setLate(true), 900); return () => clearTimeout(t) }, [wait])
  if (wait) return <div className="min-h-full" aria-busy="true"><div data-hero={p.key} className="sk h-[46dvh] w-full" /><div className="px-5"><Bone className="h-6 w-1/2 mt-8" /><Bone className="h-5 w-1/3 mt-3" /></div></div>
  const look = page ? wear(shopTone(p, page)) : undefined
  return <div className="min-h-full h-full" style={look}>{menu && page?.dishes?.length ? <MenuSwipe place={p} page={page} start={parse(current()).id} onAllergy={ask} /> : <Front p={p} page={page || null} onAllergy={ask} />}{allergy && <Pop onClose={() => setAllergy(false)}>{close => <Allergy sheet={{ place: p, phone: page?.phone }} onClose={close} />}</Pop>}</div>
}
function Front({ p, page, onAllergy }) {
  useBar(page ? TONES[shopTone(p, page)][0] : null)
  const { guest, patch, uid, feed, blocks, spot, now, back, nav, setSheet, isSaved, toggleSave, visited, lastVisit, friendsAt, people, learnPeople, demo, doCheckIn, check, openPlace, myRating, removeRating, flags } = useApp(), fake = isDemo(p), layout = useLayout()
  const [rev, setRev] = useState({ state: 'busy', list: [] })
  const loadRev = async () => {
    if (!p.id) { setRev({ state: 'ok', list: [] }); return }
    try {
      if (guest && !fake) { const l = await db.guestReviews(p.id); patch('people', o => ({ ...Object.fromEntries(l.filter(r => !r.anon).map(r => [r.user_id, { id: r.user_id, username: r.username, name: r.name, photo_path: r.photo_path }])), ...o })); setRev({ state: 'ok', list: l }); return }
      const l = await from(p.id, db).getReviews(p.id); if (!fake) await learnPeople(l.map(r => r.user_id)).catch(() => {}); setRev({ state: 'ok', list: l })
    } catch { setRev({ state: 'error', list: [] }) }
  }
  useEffect(() => { loadRev(); const f = e => e.detail === p.key && loadRev(); addEventListener('sb:reviews', f); return () => removeEventListener('sb:reviews', f) }, [p.id, uid]) // eslint-disable-line react-hooks/exhaustive-deps
  const clips = useMemo(() => (fake ? [...demo.mine, ...demo.clips] : visible(feed, blocks)).filter(c => c.place_id === p.id), [feed, blocks, p.id, fake, demo])
  const at = useMemo(() => withHours(p, page, now), [p, page, now]), leg = legOf(at, spot, now), saved = isSaved(p), been = visited(p), fr = friendsAt(p), hero = clips.map(coverUrl).find(Boolean), food = cutOf(p), week = weekRows(p), st = page ? shopState(p, page, now) : openState(p, now), shut = !fake && (!leg.ok || !!p.gone), other = shut ? nextOpen(p, spot, now) : null
  const reviews = rev.list.filter(r => !blocks[r.user_id]), avg = reviews.length ? reviews.reduce((a, r) => a + r.stars, 0) / reviews.length : 0, own = r => r.mine || (!!uid && r.user_id === uid), mine = myRating(p) || reviews.find(own)
  const kind = (p.cuisine || '').split(',')[0], busy = checking(check, p)
  const open = st.known ? st.label : null, W = Math.min(useFrame(), 480), land = layout === 'land', small = W < 360, px = land ? 180 : small ? 200 : 270, pad = small ? 150 : 190 // pad = what the food takes of the width
  const size = hero ? fitName(p.name, W - 104, 48, 2) : fitName(p.name, W - 40, land ? 48 : small ? 58 : 76, 3), cutName = breakName(p.name, size, W - (hero ? 104 : 40))
  // The food may touch the foot of the last line, never more: long names push it down.
  const foot = 72 + cutName.lines.length * size * 1.04, top = land ? 48 : Math.max(160, Math.round(foot - size * (20 + cutName.lines.at(-1) * size > W - pad ? 0.14 : 0.9))), hang = Math.max(90, top + px - 340)
  // The parts both kinds of page have.
  const buttons = <><IconButton label="Back" onClick={back} data-fx="back"><Icon.Back size={24} /></IconButton><span className="flex gap-2">
            {!shut && <IconButton className="min-[360px]:hidden" label={saved ? `Remove ${p.name} from Saved` : `Save ${p.name}`} pressed={saved} onClick={() => toggleSave(p)}><Icon.Save on={saved} size={23} /></IconButton>}
            <IconButton label={`Send ${p.name} to a friend`} onClick={() => setSheet({ type: 'share', place: p })}><Icon.Share size={23} /></IconButton></span></>
  const notes = <>
          {fr.length > 0 && <p className="mt-3 flex items-center gap-2 text-cap font-semibold text-soft"><FaceStack people={fr.map(f => f.person)} size={26} />{fr[0].person.name} was here{fr[0].demo ? '' : ' ' + dayWord(fr[0].at)}</p>}
          {been && <p className="mt-2 text-cap font-semibold text-soft flex items-center gap-1.5"><Icon.Check size={14} />You were here {dayWord(lastVisit(p))}</p>}
  </>
  const clipsPart = (
        <section className={page ? 'mt-9' : 'mt-6'} data-testid="place-clips">
          {clips.length > 0 ? <ClipGrid clips={clips} place={p} lead /> : !feed && <div className="px-5"><Bone className="h-24 w-full" /></div>}
          {been && <div className="px-5 mt-4"><Button size="md" variant="outline" icon={<Icon.Camera size={20} />} onClick={() => nav(`/create/${p.key}`)}>Post a photo or clip</Button></div>}
        </section>)
  const ratings = (
        <section className="mt-9 pb-6" data-testid="reviews">
          {reviews.length > 0 && !fake ? <div className="px-5 flex items-end gap-3"><h2 className="display name text-[64px] leading-[64px]" aria-label={`Ratings: ${avg.toFixed(1)} of 5`}>{avg.toFixed(1)}</h2><p className="human text-say3 flex-1 min-w-0 pb-1.5">from {reviews.length === 1 ? 'one person' : `${reviews.length} people`} who really went</p><Button size="md" variant="outline" className="mb-1" onClick={() => setSheet({ type: 'review', place: p, mine })}>{mine ? 'Edit yours' : 'Rate'}</Button></div>
            : <H2 sub="Only people who checked in can rate" action={<Button size="md" variant="outline" onClick={() => setSheet({ type: 'review', place: p, mine })}>{mine ? 'Edit yours' : 'Rate'}</Button>}>Ratings</H2>}
          <div className="px-5 mt-3">
            {rev.state === 'busy' && <Bone className="h-12 w-full mt-2" />}{rev.state === 'error' && <Failed className="!px-0" text="Ratings could not load." onRetry={loadRev} />}
            {rev.state === 'ok' && reviews.length === 0 && <p className="text-ui text-soft">No ratings yet.</p>}
            {reviews.map(r => { const me = own(r), who = r.anon ? null : people[r.user_id]; return (
              <article key={r.id || r.user_id} className="py-4 flex gap-3.5 border-b border-hair last:border-0"><Face p={who} size={40} /><div className="min-w-0 flex-1"><div className="flex items-center gap-2"><span className="text-ui font-bold truncate">{me ? 'You' : r.anon ? 'A member' : who?.name || 'Someone'}</span>{fake ? <DemoTag onClick={() => setSheet({ type: 'demo' })} /> : <span className="ml-auto text-mini font-semibold text-muted shrink-0">{r.anon ? dayOnly(Date.parse(r.created_at)) : ago(Date.parse(r.created_at))}</span>}</div><Stars n={r.stars} size={15} />{r.body && <p className="mt-1 text-ui [overflow-wrap:anywhere]">{r.body}</p>}
                <Reply r={page?.replies?.[r.id]} place={p} />{me && <button type="button" className="h-11 min-w-11 text-left text-cap font-semibold text-muted" onClick={() => removeRating(p)}>Delete</button>}{!me && !fake && r.id && <button type="button" className="h-11 min-w-11 text-left text-cap font-semibold text-muted" onClick={() => setSheet({ type: 'report', target: { review_id: r.id }, what: 'rating' })}>Report</button>}</div></article>) })}
          </div>
          {!fake && <Wrong p={p} />}
          {!fake && !page && <div className="mx-5 mt-5 pt-2 border-t border-hair flex items-center justify-between gap-3"><span className="text-ui font-bold">Do you run this place?</span><button type="button" className="btn-text" onClick={() => nav('/run')}>Make it yours</button></div>}
          {!fake && <OsmCredit className="px-5 mt-2" />}
        </section>)
  const gone = p.gone && <p data-testid="gone" className="mt-3 text-body font-bold">Closed for good, people told us.</p>
  const nextButton = other && <button type="button" className="btn-text max-w-full text-left" onClick={() => openPlace(other.place)}>Open now: {other.place.name}{other.leg.real ? `, ${other.leg.mins} min` : ''}</button>
  return (
    <div className="min-h-full flex flex-col" data-testid="place">
      <div className="flex-1 w-full max-w-[720px] land:max-w-none mx-auto">
        {page ? <PageView place={p} page={page} cover={hero} rating={reviews.length > 2 ? <>{avg.toFixed(1)} stars from {many(reviews.length, 'visit')}</> : null} top={<div className="shop-top">{buttons}</div>} notes={<>{gone}{p.gone && nextButton}{notes}</>} clips={clips.length > 0 || been ? clipsPart : null} ask={flags.ask && !p.gone ? <AskSlot place={p} page={page} /> : null} reviews={ratings} onAllergy={onAllergy} /> : <>
        <div className={`on-food relative ${hero ? 'h-[46dvh] max-h-[430px] min-h-[260px] land:min-h-[190px]' : 'min-h-[340px] land:min-h-[200px] pb-6'}`}>
          <div data-hero={p.key} className="absolute inset-0 overflow-hidden">{hero ? <PlaceArt place={p} cover={hero} className="absolute inset-0" /> : <span aria-hidden className="absolute rounded-full bg-circle w-[360px] h-[360px] -right-[96px] top-[96px]" />}{hero && <span aria-hidden className="shade-top !h-20" />}</div>
          <div className="relative z-10 pt-[max(14px,env(safe-area-inset-top))] px-4 flex justify-between">{buttons}</div>
          {hero ? <div className="absolute left-0 right-0 -bottom-10 leading-none"><span className="sign !pt-3.5 !pb-3 !pr-6"><BigName name={p.name} width={cutName.width} max={size} lines={3} className="line-clamp-3 !mr-0" /></span></div>
            : <><div className="relative px-5 mt-3.5"><BigName name={p.name} max={size} lines={3} width={W - 40} /><p className="human text-say2 mt-3" style={{ maxWidth: land ? undefined : W - pad - 8 }}>{kind}{leg.real ? `, ${leg.mins} minute${leg.mins === 1 ? '' : 's'} away` : ''}</p></div>
              <div aria-hidden className="absolute inset-x-0 top-0 -bottom-[240px] overflow-clip pointer-events-none"><Food id={food.id} px={px} eager shadow style={{ top: `calc(${top}px + env(safe-area-inset-top))`, right: land ? 90 : small ? -52 : -70 }} className="absolute" /></div></>}
        </div>
        <div className={`px-5 ${hero ? 'mt-[60px]' : 'mt-5'}`} style={hero || land ? undefined : { minHeight: hang - 12, paddingRight: pad }}>
          {hero ? <p className="text-ui font-bold flex flex-wrap items-center gap-x-2">{fake ? <>{kind}, made up place<DemoTag onClick={() => setSheet({ type: 'demo' })} /></> : <span>{[reviews.length ? many(avg.toFixed(1).replace('.0', ''), 'star') : null, kind, open && low(open)].filter(Boolean).join(', ')}</span>}</p>
            : <><p className="text-ui font-bold">{open || 'No clips yet'}</p><p className="mt-1 text-ui text-soft">{open ? 'No clips yet. ' : ''}Yours could be the first.</p>{food.known && <p data-testid="example" className="mt-2 text-mini font-semibold text-muted">Example dish</p>}</>}
          {gone}{nextButton}
          {notes}
        </div>

        {clipsPart}
        {(!fake || p.street) && <section className={`px-5 ${clips.length || been ? 'mt-9' : 'mt-6'}`} data-testid="place-info">
          {fake ? <Fact label="Address">{p.street}</Fact> : <>
            <Fact label={p.street || p.area ? 'Address' : 'Distance'}>{[p.street, p.area].filter(Boolean).join(', ') || leg.dist}{p.street && <span className="block mt-0.5 text-cap font-semibold text-muted">{leg.dist}</span>}</Fact>
            {week && <Fact label="Open">{week.map(([d, t]) => <span key={d} className="flex flex-wrap justify-between gap-x-4">{week.length > 1 && <span className="font-medium text-soft">{d}</span>}<span className={`tabular ${week.length > 1 ? 'ml-auto text-right' : ''}`}>{t}</span></span>)}{!st.known && <span className="block mt-0.5 text-cap font-semibold text-muted">Holiday today, hours may be different.</span>}</Fact>}
            {p.phone && <Fact label="Phone" act="Call" href={`tel:${p.phone.split(/[;,]/)[0].replace(/[^+\d]/g, '')}`} aria={`Call ${p.name}`}>{p.phone.split(/[;,]/)[0]}</Fact>}
            {p.website && /^https?:\/\//.test(p.website) && <Fact label="Website" act="Open" href={p.website} aria={`${p.name} website`}>{p.website.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '').slice(0, 40)}</Fact>}</>}
        </section>}

        {ratings}</>}
      </div>
      <div className="sticky bottom-0 z-30 px-4 pt-3 pb-[max(14px,env(safe-area-inset-bottom))] bg-white shadow-[0_-8px_22px_rgb(60_30_0/.10)]"><div className="max-w-[560px] mx-auto">
        <CheckNote place={p} className="mb-3" />
        <ButtonRow>
          {!shut && <span className="max-[359px]:hidden"><IconButton square label={saved ? `Remove ${p.name} from Saved` : `Save ${p.name}`} pressed={saved} size={60} onClick={() => toggleSave(p)}><Icon.Save on={saved} size={25} /></IconButton></span>}
          {!shut && <Button variant="outline" size="xl" className="!px-4 min-w-[100px]" onClick={() => !busy && doCheckIn(p)} aria-label={`Check in at ${p.name}`} aria-busy={busy || undefined}>{busy ? <Dots /> : 'Check in'}</Button>}
          {shut ? <Bite full={false} icon={<Icon.Save solid />} done={saved} onClick={() => toggleSave(p)} aria-label={saved ? `Remove ${p.name} from Saved` : `Save ${p.name}`}>{saved ? 'Saved' : saveFor(st)}</Bite>
            : <Bite full={false} mins={leg.real ? leg.mins : undefined} icon={<Icon.Go />} onClick={() => nav(`/go/${p.key}`)} aria-label={`Go there: ${p.name}`}>Go there</Bite>}
        </ButtonRow>
        {shut && !p.gone && <div className="mt-1 -mb-1 flex justify-center gap-7"><Button variant="text" onClick={() => nav(`/go/${p.key}`)} aria-label={`Go there: ${p.name}`}>Go there</Button><Button variant="text" onClick={() => !busy && doCheckIn(p)} aria-label={`Check in at ${p.name}`}>{busy ? <Dots /> : 'Check in'}</Button></div>}
      </div></div>
    </div>)
}
