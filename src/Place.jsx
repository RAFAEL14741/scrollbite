// Place.jsx — /place/:key. The name, the food, and only what is real: clips, ratings from people who checked in, hours, street, phone, website.
import { useEffect, useMemo, useState } from 'react'
import { useApp } from './store'
import * as db from './db'
import { from, isDemo } from './demo'
import { legOf, nextOpen } from './places'
import { weekRows, openState } from './hours'
import { ems, fitName, useFrame } from './fit'
import { visible, coverUrl, dayOnly } from './feed'
import { cutOf } from './cuts'
import { useLayout } from './layout'
import { ClipGrid } from './rows'
import { CheckNote, checking } from './Go'
import { saveFor } from './Watch'
import { Icon, IconButton, Bite, Button, ButtonRow, BigName, DemoTag, Dots, Food, PlaceArt, Stars, Face, FaceStack, H2, Bone, Failed, OsmCredit, ago, dayWord } from './ui'

const low = t => t.charAt(0).toLowerCase() + t.slice(1), many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`
/** How a name breaks at this size: its lines, and the width they need. A label around it can then be as wide as the words. */
export function breakName(name, size, width) {
  const words = String(name || '').trim().split(/\s+/), wrap = room => { const l = []; for (const w of words) { const x = l.length ? l[l.length - 1] + 0.23 + ems(w) : 0; if (l.length && x <= room) l[l.length - 1] = x; else l.push(ems(w)) } return l }
  const max = width / size, n = wrap(max).length; let room = max; while (room > 0.6 && wrap(room - 0.05).length === n && Math.max(...words.map(ems)) <= room - 0.05) room -= 0.05
  const lines = wrap(room); return { lines, width: Math.ceil(Math.max(...lines) * size) + 3 }
}
// One fact: what it is, what it says, and a word to tap when there is something to do.
const Fact = ({ label, children, href, act, aria }) => (
  <div className="flex items-start gap-3 py-[17px] border-b border-hair first:border-t"><span className="w-[72px] shrink-0 text-cap font-semibold text-muted pt-px">{label}</span><span className="flex-1 min-w-0 text-[16px] leading-5 font-bold [overflow-wrap:anywhere]">{children}</span>
    {href && <a href={href} aria-label={aria} target={/^http/.test(href) ? '_blank' : undefined} rel="noreferrer" className="btn-text -my-3">{act}</a>}</div>)

export default function Place({ p }) {
  const { guest, patch, uid, feed, blocks, spot, now, back, nav, setSheet, isSaved, toggleSave, visited, lastVisit, friendsAt, people, learnPeople, demo, doCheckIn, check, openPlace, myRating, removeRating } = useApp(), fake = isDemo(p), layout = useLayout()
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
  const leg = legOf(p, spot, now), saved = isSaved(p), been = visited(p), fr = friendsAt(p), hero = clips.map(coverUrl).find(Boolean), food = cutOf(p), week = weekRows(p), st = openState(p, now), shut = !fake && !leg.ok, other = shut ? nextOpen(p, spot, now) : null
  const reviews = rev.list.filter(r => !blocks[r.user_id]), avg = reviews.length ? reviews.reduce((a, r) => a + r.stars, 0) / reviews.length : 0, own = r => r.mine || (!!uid && r.user_id === uid), mine = myRating(p) || reviews.find(own)
  const kind = (p.cuisine || '').split(',')[0], busy = checking(check, p)
  const open = st.known ? st.label : null, W = Math.min(useFrame(), 480), land = layout === 'land', small = W < 360, px = land ? 180 : small ? 200 : 270, pad = small ? 150 : 190 // pad = what the food takes of the width
  const size = hero ? fitName(p.name, W - 104, 48, 2) : fitName(p.name, W - 40, land ? 48 : small ? 58 : 76, 3), cutName = breakName(p.name, size, W - (hero ? 104 : 40))
  // The food may touch the foot of the last line, never more: long names push it down.
  const foot = 72 + cutName.lines.length * size * 1.04, top = land ? 48 : Math.max(160, Math.round(foot - size * (20 + cutName.lines.at(-1) * size > W - pad ? 0.14 : 0.9))), hang = Math.max(90, top + px - 340)
  return (
    <div className="min-h-full flex flex-col" data-testid="place">
      <div className="flex-1 w-full max-w-[720px] land:max-w-none mx-auto">
        <div className={`on-food relative ${hero ? 'h-[46dvh] max-h-[430px] min-h-[260px] land:min-h-[190px]' : 'min-h-[340px] land:min-h-[200px] pb-6'}`}>
          <div data-hero={p.key} className="absolute inset-0 overflow-hidden">{hero ? <PlaceArt place={p} cover={hero} className="absolute inset-0" /> : <span aria-hidden className="absolute rounded-full bg-circle w-[360px] h-[360px] -right-[96px] top-[96px]" />}{hero && <span aria-hidden className="shade-top !h-20" />}</div>
          <div className="relative z-10 pt-[max(14px,env(safe-area-inset-top))] px-4 flex justify-between"><IconButton label="Back" onClick={back} data-fx="back"><Icon.Back size={24} /></IconButton><span className="flex gap-2">
            {!shut && <IconButton className="min-[360px]:hidden" label={saved ? `Remove ${p.name} from Saved` : `Save ${p.name}`} pressed={saved} onClick={() => toggleSave(p)}><Icon.Save on={saved} size={23} /></IconButton>}
            <IconButton label={`Send ${p.name} to a friend`} onClick={() => setSheet({ type: 'share', place: p })}><Icon.Share size={23} /></IconButton></span></div>
          {hero ? <div className="absolute left-0 right-0 -bottom-10 leading-none"><span className="sign !pt-3.5 !pb-3 !pr-6"><BigName name={p.name} width={cutName.width} max={size} lines={3} className="line-clamp-3 !mr-0" /></span></div>
            : <><div className="relative px-5 mt-3.5"><BigName name={p.name} max={size} lines={3} width={W - 40} /><p className="human text-say2 mt-3" style={{ maxWidth: land ? undefined : W - pad - 8 }}>{kind}{leg.real ? `, ${leg.mins} minute${leg.mins === 1 ? '' : 's'} away` : ''}</p></div>
              <div aria-hidden className="absolute inset-x-0 top-0 -bottom-[240px] overflow-clip pointer-events-none"><Food id={food.id} px={px} eager shadow style={{ top: `calc(${top}px + env(safe-area-inset-top))`, right: land ? 90 : small ? -52 : -70 }} className="absolute" /></div></>}
        </div>
        <div className={`px-5 ${hero ? 'mt-[60px]' : 'mt-5'}`} style={hero || land ? undefined : { minHeight: hang - 12, paddingRight: pad }}>
          {hero ? <p className="text-ui font-bold flex flex-wrap items-center gap-x-2">{fake ? <>{kind}, made up place<DemoTag onClick={() => setSheet({ type: 'demo' })} /></> : <span>{[reviews.length ? many(avg.toFixed(1).replace('.0', ''), 'star') : null, kind, open && low(open)].filter(Boolean).join(', ')}</span>}</p>
            : <><p className="text-ui font-bold">{open || 'No clips yet'}</p><p className="mt-1 text-ui text-soft">{open ? 'No clips yet. ' : ''}Yours could be the first.</p>{food.known && <p data-testid="example" className="mt-2 text-mini font-semibold text-muted">Example dish</p>}</>}
          {other && <button type="button" className="btn-text max-w-full text-left" onClick={() => openPlace(other.place)}>Open now: {other.place.name}{other.leg.real ? `, ${other.leg.mins} min` : ''}</button>}
          {fr.length > 0 && <p className="mt-3 flex items-center gap-2 text-cap font-semibold text-soft"><FaceStack people={fr.map(f => f.person)} size={26} />{fr[0].person.name} was here{fr[0].demo ? '' : ' ' + dayWord(fr[0].at)}</p>}
          {been && <p className="mt-2 text-cap font-semibold text-soft flex items-center gap-1.5"><Icon.Check size={14} />You were here {dayWord(lastVisit(p))}</p>}
        </div>

        <section className="mt-6" data-testid="place-clips">
          {clips.length > 0 ? <ClipGrid clips={clips} place={p} lead /> : !feed && <div className="px-5"><Bone className="h-24 w-full" /></div>}
          {been && <div className="px-5 mt-4"><Button size="md" variant="outline" icon={<Icon.Camera size={20} />} onClick={() => nav(`/create/${p.key}`)}>Post a photo or clip</Button></div>}
        </section>

        {(!fake || p.street) && <section className={`px-5 ${clips.length || been ? 'mt-9' : 'mt-6'}`} data-testid="place-info">
          {fake ? <Fact label="Address">{p.street}</Fact> : <>
            <Fact label={p.street || p.area ? 'Address' : 'Distance'}>{[p.street, p.area].filter(Boolean).join(', ') || leg.dist}{p.street && <span className="block mt-0.5 text-cap font-semibold text-muted">{leg.dist}</span>}</Fact>
            {week && <Fact label="Open">{week.map(([d, t]) => <span key={d} className="flex flex-wrap justify-between gap-x-4">{week.length > 1 && <span className="font-medium text-soft">{d}</span>}<span className={`tabular ${week.length > 1 ? 'ml-auto text-right' : ''}`}>{t}</span></span>)}{!st.known && <span className="block mt-0.5 text-cap font-semibold text-muted">Holiday today, hours may be different.</span>}</Fact>}
            {p.phone && <Fact label="Phone" act="Call" href={`tel:${p.phone.split(/[;,]/)[0].replace(/[^+\d]/g, '')}`} aria={`Call ${p.name}`}>{p.phone.split(/[;,]/)[0]}</Fact>}
            {p.website && /^https?:\/\//.test(p.website) && <Fact label="Website" act="Open" href={p.website} aria={`${p.name} website`}>{p.website.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '').slice(0, 40)}</Fact>}</>}
        </section>}

        <section className="mt-9 pb-6" data-testid="reviews">
          {reviews.length > 0 && !fake ? <div className="px-5 flex items-end gap-3"><h2 className="display name text-[64px] leading-[64px]" aria-label={`Ratings: ${avg.toFixed(1)} of 5`}>{avg.toFixed(1)}</h2><p className="human text-say3 flex-1 min-w-0 pb-1.5">from {reviews.length === 1 ? 'one person' : `${reviews.length} people`} who really went</p><Button size="md" variant="outline" className="mb-1" onClick={() => setSheet({ type: 'review', place: p, mine })}>{mine ? 'Edit yours' : 'Rate'}</Button></div>
            : <H2 sub="Only people who checked in can rate" action={<Button size="md" variant="outline" onClick={() => setSheet({ type: 'review', place: p, mine })}>{mine ? 'Edit yours' : 'Rate'}</Button>}>Ratings</H2>}
          <div className="px-5 mt-3">
            {rev.state === 'busy' && <Bone className="h-12 w-full mt-2" />}{rev.state === 'error' && <Failed className="!px-0" text="Ratings could not load." onRetry={loadRev} />}
            {rev.state === 'ok' && reviews.length === 0 && <p className="text-ui text-soft">No ratings yet.</p>}
            {reviews.map(r => { const me = own(r), who = r.anon ? null : people[r.user_id]; return (
              <article key={r.id || r.user_id} className="py-4 flex gap-3.5 border-b border-hair last:border-0"><Face p={who} size={40} /><div className="min-w-0 flex-1"><div className="flex items-center gap-2"><span className="text-ui font-bold truncate">{me ? 'You' : r.anon ? 'A member' : who?.name || 'Someone'}</span>{fake ? <DemoTag onClick={() => setSheet({ type: 'demo' })} /> : <span className="ml-auto text-mini font-semibold text-muted shrink-0">{r.anon ? dayOnly(Date.parse(r.created_at)) : ago(Date.parse(r.created_at))}</span>}</div><Stars n={r.stars} size={15} />{r.body && <p className="mt-1 text-ui [overflow-wrap:anywhere]">{r.body}</p>}
                {me && <button type="button" className="h-11 min-w-11 text-left text-cap font-semibold text-muted" onClick={() => removeRating(p)}>Delete</button>}{!me && !fake && r.id && <button type="button" className="h-11 min-w-11 text-left text-cap font-semibold text-muted" onClick={() => setSheet({ type: 'report', target: { review_id: r.id }, what: 'rating' })}>Report</button>}</div></article>) })}
          </div>
          {!fake && <OsmCredit className="px-5 mt-4" />}
        </section>
      </div>
      <div className="sticky bottom-0 z-30 px-4 pt-3 pb-[max(14px,env(safe-area-inset-bottom))] bg-white shadow-[0_-8px_22px_rgb(60_30_0/.10)]"><div className="max-w-[560px] mx-auto">
        <CheckNote place={p} className="mb-3" />
        <ButtonRow>
          {!shut && <span className="max-[359px]:hidden"><IconButton square label={saved ? `Remove ${p.name} from Saved` : `Save ${p.name}`} pressed={saved} size={60} onClick={() => toggleSave(p)}><Icon.Save on={saved} size={25} /></IconButton></span>}
          {!shut && <Button variant="outline" size="xl" className="!px-4 min-w-[100px]" onClick={() => !busy && doCheckIn(p)} aria-label={`Check in at ${p.name}`} aria-busy={busy || undefined}>{busy ? <Dots /> : 'Check in'}</Button>}
          {shut ? <Bite full={false} icon={<Icon.Save solid />} done={saved} onClick={() => toggleSave(p)} aria-label={saved ? `Remove ${p.name} from Saved` : `Save ${p.name}`}>{saved ? 'Saved' : saveFor(st)}</Bite>
            : <Bite full={false} mins={leg.real ? leg.mins : undefined} icon={<Icon.Go />} onClick={() => nav(`/go/${p.key}`)} aria-label={`Go there: ${p.name}`}>Go there</Bite>}
        </ButtonRow>
        {shut && <div className="mt-1 -mb-1 flex justify-center gap-7"><Button variant="text" onClick={() => nav(`/go/${p.key}`)} aria-label={`Go there: ${p.name}`}>Go there</Button><Button variant="text" onClick={() => !busy && doCheckIn(p)} aria-label={`Check in at ${p.name}`}>{busy ? <Dots /> : 'Check in'}</Button></div>}
      </div></div>
    </div>)
}
