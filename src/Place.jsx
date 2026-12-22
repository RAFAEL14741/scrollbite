// Place.jsx — /place/:key. Only what is real: clips, ratings from people who checked in, hours, street, phone, website.
import { useEffect, useMemo, useState } from 'react'
import { Globe, Phone, Clock, MapPin } from 'lucide-react'
import { useApp } from './store'
import * as db from './db'
import { legOf } from './places'
import { weekRows, openState } from './hours'
import { visible, coverUrl } from './feed'
import { cutOf } from './cuts'
import { ClipGrid } from './rows'
import { Icon, IconButton, Bite, Button, ButtonRow, BigName, Food, PlaceArt, OpenStatus, StatusTag, Stars, Face, FaceStack, H2, Bone, Failed, OsmCredit, ago, dayWord } from './ui'

function Info({ icon: Ic, children, href, label }) { const c = 'w-full min-h-[52px] px-4 py-3 flex items-start gap-3.5 text-left text-ui'; const inner = <><Ic size={19} className="text-accent shrink-0 mt-0.5" /><span className="flex-1 min-w-0 [overflow-wrap:anywhere]">{children}</span></>; return href ? <a href={href} aria-label={label} target={/^http/.test(href) ? '_blank' : undefined} rel="noreferrer" className={c + ' row-press'}>{inner}<Icon.ChevronRight size={18} className="text-muted mt-0.5" /></a> : <div className={c}>{inner}</div> }

export default function Place({ p }) {
  const { guest, patch, uid, feed, blocks, spot, now, back, nav, setSheet, isSaved, toggleSave, visited, lastVisit, friendsAt, people, learnPeople, oops } = useApp()
  const [rev, setRev] = useState({ state: 'busy', list: [] })
  const loadRev = async () => { if (!p.id) { setRev({ state: 'ok', list: [] }); return } try { if (guest) { const l = await db.guestReviews(p.id); patch('people', o => ({ ...Object.fromEntries(l.map(r => [r.user_id, { id: r.user_id, username: r.username, name: r.name, photo_path: r.photo_path }])), ...o })); setRev({ state: 'ok', list: l }); return } const l = await db.getReviews(p.id); await learnPeople(l.map(r => r.user_id)).catch(() => {}); setRev({ state: 'ok', list: l }) } catch { setRev({ state: 'error', list: [] }) } }
  useEffect(() => { loadRev(); const f = e => e.detail === p.key && loadRev(); addEventListener('sb:reviews', f); return () => removeEventListener('sb:reviews', f) }, [p.id, uid]) // eslint-disable-line react-hooks/exhaustive-deps
  const clips = useMemo(() => visible(feed, blocks).filter(c => c.place_id === p.id), [feed, blocks, p.id])
  const leg = legOf(p, spot, now), saved = isSaved(p), been = visited(p), fr = friendsAt(p), hero = clips.map(coverUrl).find(Boolean), food = cutOf(p), week = weekRows(p), st = openState(p, now)
  const reviews = rev.list.filter(r => !blocks[r.user_id]), avg = reviews.length ? reviews.reduce((a, r) => a + r.stars, 0) / reviews.length : 0, mine = reviews.find(r => r.user_id === uid)
  return (
    <div className="min-h-full flex flex-col" data-testid="place">
      <div className="flex-1 w-full max-w-[720px] mx-auto">
        <div className={`on-food relative ${hero ? 'h-[min(46dvh,400px)] min-h-[260px]' : 'min-h-[300px] land:min-h-[190px] pb-5'}`}>
          <div data-hero={p.key} className="absolute inset-0 overflow-hidden">{hero ? <PlaceArt place={p} cover={hero} className="absolute inset-0" /> : <span aria-hidden className="absolute rounded-full bg-circle w-[360px] h-[360px] -right-[90px] top-10" />}</div>
          <div className="relative z-10 pt-[max(14px,env(safe-area-inset-top))] px-4 flex justify-between"><IconButton label="Back" onClick={back} data-fx="back"><Icon.Back size={24} /></IconButton><IconButton label={`Send ${p.name} to a friend`} onClick={() => setSheet({ type: 'share', place: p })}><Icon.Share size={23} /></IconButton></div>
          {hero ? <div className="absolute left-0 right-0 -bottom-8"><span className="sign"><BigName name={p.name} pad={90} max={48} className="line-clamp-3" /></span></div>
            : <><div className="relative px-5 mt-3"><BigName name={p.name} max={76} lines={3} /><p className="human text-say2 mt-2 max-w-[190px] land:text-say3">{p.cuisine}{leg.real ? `, ${leg.mins} minutes away` : ''}</p>{food.known && <p data-testid="example" className="mt-1 text-mini font-semibold">Example dish</p>}</div>
              <div aria-hidden className="absolute right-0 left-0 top-0 -bottom-[90px] overflow-clip pointer-events-none"><Food id={food.id} px={200} eager shadow className="absolute -right-[60px] bottom-0 land:hidden" /></div></>}
        </div>
        <div className={`px-5 ${hero ? 'mt-12' : 'mt-5 pr-[150px]'}`}>
          <div className="mb-2 flex empty:hidden"><StatusTag visited={been} className="!bg-raised" /></div>
          <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[14px] leading-5 font-semibold">{reviews.length > 0 && <span className="inline-flex items-center gap-1"><Icon.Star size={16} />{avg.toFixed(1)}</span>}<span className="text-soft">{p.cuisine}</span><OpenStatus place={p} /></p>
          {fr.length > 0 && <p className="mt-3 flex items-center gap-2 text-cap text-soft"><FaceStack people={fr.map(f => f.person)} size={24} />{fr[0].person.name} was here {dayWord(fr[0].at)}</p>}
          {been && <p className="mt-2 text-cap text-muted">You were here {dayWord(lastVisit(p))}</p>}
        </div>

        <section className="mt-9" data-testid="place-clips">
          {clips.length > 0 ? <ClipGrid clips={clips} place={p} lead /> : feed ? (
            <div className="mx-5 rounded-lg bg-surface p-4"><p className="text-ui font-bold">No clips from here yet</p><p className="mt-1 text-cap text-soft">{been ? 'You have been here, so you can post the first one.' : 'Go, check in, and yours is the first one people see.'}</p></div>) : <div className="px-5"><Bone className="h-24 w-full" /></div>}
          {been && <div className="px-5 mt-3"><Button size="md" variant="outline" full icon={<Icon.Video size={18} />} onClick={() => nav(`/create/${p.key}`)}>Post a clip from here</Button></div>}
        </section>

        <section className="mt-7" data-testid="place-info"><div className="mx-5 rounded-lg bg-surface divide-y divide-hair overflow-hidden">
          <Info icon={MapPin}>{[p.street, p.area].filter(Boolean).join(', ') || 'On the map'}<span className="block text-cap text-muted">{leg.dist}</span></Info>
          {week && <Info icon={Clock}>{week.map(([d, t]) => <span key={d} className="flex justify-between gap-4"><span className="text-soft">{d}</span><span className="text-right tabular">{t}</span></span>)}{!st.known && <span className="block text-cap text-muted">Holiday today, hours may be different.</span>}</Info>}
          {p.phone && <Info icon={Phone} href={`tel:${p.phone.split(/[;,]/)[0].replace(/[^+\d]/g, '')}`} label={`Call ${p.name}`}>{p.phone.split(/[;,]/)[0]}</Info>}
          {p.website && /^https?:\/\//.test(p.website) && <Info icon={Globe} href={p.website} label={`${p.name} website`}>{p.website.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '').slice(0, 40)}</Info>}
        </div></section>

        <section className="mt-8" data-testid="reviews">
          <H2 sub="Only people who checked in can rate" action={<Button size="md" variant="outline" onClick={() => setSheet({ type: 'review', place: p, mine })}>{mine ? 'Edit yours' : 'Rate'}</Button>}>Ratings</H2>
          <div className="px-5 mt-2">
            {rev.state === 'busy' && <Bone className="h-12 w-full mt-2" />}{rev.state === 'error' && <Failed className="!px-0" text="Ratings could not load." onRetry={loadRev} />}
            {rev.state === 'ok' && reviews.length === 0 && <p className="text-ui text-soft py-2">No ratings yet.</p>}
            {reviews.map(r => { const who = people[r.user_id]; return (
              <article key={r.user_id} className="py-3.5 flex gap-3 border-b border-hair last:border-0"><Face p={who} size={36} /><div className="min-w-0 flex-1"><div className="flex items-center justify-between gap-2"><span className="text-ui font-bold truncate">{r.user_id === uid ? 'You' : who?.name || 'Someone'}</span><span className="text-mini text-muted shrink-0">{ago(Date.parse(r.created_at))}</span></div><Stars n={r.stars} size={13} />{r.body && <p className="mt-1 text-ui text-soft [overflow-wrap:anywhere]">{r.body}</p>}
                {r.user_id === uid && <button type="button" className="h-11 text-cap font-semibold text-muted" onClick={async () => { try { await db.deleteReview(uid, p.id); loadRev() } catch (e) { oops(e, 'Could not delete your rating.') } }}>Delete</button>}{r.user_id !== uid && r.id && <button type="button" className="h-11 text-cap font-semibold text-muted" onClick={() => setSheet({ type: 'report', target: { review_id: r.id }, what: 'rating' })}>Report</button>}</div></article>) })}
          </div>
          <OsmCredit className="px-5 mt-5 pb-6" />
        </section>
      </div>
      <ButtonRow className="sticky bottom-0 z-30 px-4 pt-3 pb-[max(14px,env(safe-area-inset-bottom))] bg-white shadow-[0_-8px_22px_rgb(60_30_0/.10)] wide:justify-center">
        <IconButton square label={saved ? `Remove ${p.name} from Saved` : `Save ${p.name}`} pressed={saved} size={60} onClick={() => toggleSave(p)}><Icon.Save on={saved} size={25} /></IconButton>
        <Button variant="outline" size="xl" className="!px-4" onClick={() => nav('/checkin')}>Check in</Button>
        <Bite full={false} mins={leg.real ? leg.mins : undefined} className="wide:max-w-[340px]" onClick={() => nav(`/go/${p.key}`)} aria-label={`Go there: ${p.name}`}>Go there</Bite>
      </ButtonRow>
    </div>)
}
