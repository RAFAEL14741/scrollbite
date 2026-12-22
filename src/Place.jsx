// Place.jsx — /place/:key. Only what is real: clips, ratings from people who checked in, hours, street, phone, website.
import { useEffect, useMemo, useState } from 'react'
import { Globe, Phone, Clock, MapPin, Star } from 'lucide-react'
import { useApp } from './store'
import * as db from './db'
import { legOf } from './places'
import { weekRows, openState } from './hours'
import { visible, coverUrl } from './feed'
import { examplePhoto } from './crave'
import { Icon, IconButton, Button, PlaceName, PlaceArt, OpenStatus, StatusTag, Stars, Face, FaceStack, H2, Bone, Failed, OsmCredit, ago, dayWord } from './ui'

export function ClipGrid({ clips, place }) {
  const { setSheet } = useApp()
  return <ul className="grid grid-cols-3 gap-0.5" data-testid="clip-grid">{clips.map(c => <li key={c.id}><button type="button" onClick={() => setSheet({ type: 'clip', clip: c, place: place || null, play: true })} aria-label={`Clip${c.dish ? ': ' + c.dish : ''} by ${c.author.name}`} className="relative block w-full aspect-[9/14] overflow-hidden bg-raised">
    {coverUrl(c) ? <img src={coverUrl(c)} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover" /> : <span className="absolute inset-0 grid place-items-center text-muted"><Icon.Play size={26} /></span>}
    {c.dish && <span className="absolute inset-x-0 bottom-0 pt-6 px-2 pb-1.5 text-mini font-bold text-left text-white line-clamp-2 bg-gradient-to-t from-[rgb(12_11_10/.85)] to-transparent">{c.dish}</span>}
  </button></li>)}</ul>
}

function Info({ icon: Ic, children, href, label }) { const c = 'w-full min-h-[52px] px-4 py-3 flex items-start gap-3.5 text-left text-ui'; const inner = <><Ic size={19} className="text-accent shrink-0 mt-0.5" /><span className="flex-1 min-w-0 [overflow-wrap:anywhere]">{children}</span></>; return href ? <a href={href} aria-label={label} target={/^http/.test(href) ? '_blank' : undefined} rel="noreferrer" className={c + ' row-press'}>{inner}<Icon.ChevronRight size={18} className="text-muted mt-0.5" /></a> : <div className={c}>{inner}</div> }

export default function Place({ p }) {
  const { guest, patch, uid, feed, blocks, spot, now, back, nav, setSheet, isSaved, toggleSave, visited, lastVisit, friendsAt, people, learnPeople, oops } = useApp()
  const [rev, setRev] = useState({ state: 'busy', list: [] })
  const loadRev = async () => { if (!p.id) { setRev({ state: 'ok', list: [] }); return } try { if (guest) { const l = await db.guestReviews(p.id); patch('people', o => ({ ...Object.fromEntries(l.map(r => [r.user_id, { id: r.user_id, username: r.username, name: r.name, photo_path: r.photo_path }])), ...o })); setRev({ state: 'ok', list: l }); return } const l = await db.getReviews(p.id); await learnPeople(l.map(r => r.user_id)).catch(() => {}); setRev({ state: 'ok', list: l }) } catch { setRev({ state: 'error', list: [] }) } }
  useEffect(() => { loadRev(); const f = e => e.detail === p.key && loadRev(); addEventListener('sb:reviews', f); return () => removeEventListener('sb:reviews', f) }, [p.id, uid]) // eslint-disable-line react-hooks/exhaustive-deps
  const clips = useMemo(() => visible(feed, blocks).filter(c => c.place_id === p.id), [feed, blocks, p.id])
  const leg = legOf(p, spot, now), saved = isSaved(p), been = visited(p), fr = friendsAt(p), hero = clips.map(coverUrl).find(Boolean), ex = !hero && examplePhoto(p), week = weekRows(p), st = openState(p, now)
  const reviews = rev.list.filter(r => !blocks[r.user_id]), avg = reviews.length ? reviews.reduce((a, r) => a + r.stars, 0) / reviews.length : 0, mine = reviews.find(r => r.user_id === uid)
  return (
    <div className="min-h-full flex flex-col" data-testid="place">
      <div className="flex-1 w-full max-w-[720px] mx-auto">
        <div className={`relative overflow-hidden rounded-b-[26px] ${hero || ex ? 'h-[min(48dvh,400px)] min-h-[260px]' : 'h-[210px]'}`}>
          <div data-hero={p.key} className="absolute inset-0 overflow-hidden"><PlaceArt place={p} cover={hero || ex} className={`absolute inset-0 ${hero || ex ? '' : '!place-items-start !justify-items-center pt-[max(44px,calc(env(safe-area-inset-top)+30px))]'}`} glyph={p.name.length > 26 ? 44 : 68} /></div>
          {(hero || ex) && <div className="absolute inset-x-0 bottom-0 h-[70%]" style={{ background: 'linear-gradient(180deg, rgba(18,12,8,0), rgba(18,12,8,.82))' }} />}
          <div className="absolute top-[max(14px,env(safe-area-inset-top))] inset-x-4 flex justify-between"><IconButton label="Back" onClick={back} data-fx="back"><Icon.Back size={22} /></IconButton><IconButton label={`Send ${p.name} to a friend`} onClick={() => setSheet({ type: 'share', place: p })}><Icon.Share size={21} /></IconButton></div>
          <div className={`absolute inset-x-5 bottom-4 ${hero || ex ? '' : '[&_h1]:!text-on-gold'}`} {...(hero || ex ? { 'data-over': true } : {})}>{ex && <p data-testid="example" className="mb-1.5 text-cap font-semibold text-soft">Example photo, not from here</p>}<div className="mb-2 flex empty:hidden"><StatusTag visited={been} /></div><PlaceName place={p} size={p.name.length > 26 ? 'md' : 'xl'} /></div>
        </div>
        <div className="px-5 mt-3">
          <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[14px] leading-5 font-semibold">{reviews.length > 0 && <span className="inline-flex items-center gap-1"><Star size={13} fill="currentColor" className="text-accent" aria-label="Rated" />{avg.toFixed(1)}</span>}<span className="text-soft">{p.cuisine}</span><OpenStatus place={p} /></p>
          {fr.length > 0 && <p className="mt-3 flex items-center gap-2 text-cap text-soft"><FaceStack people={fr.map(f => f.person)} size={24} />{fr[0].person.name} was here {dayWord(fr[0].at)}</p>}
          {been && <p className="mt-2 text-cap text-muted">You were here {dayWord(lastVisit(p))}</p>}
        </div>

        <section className="mt-6" data-testid="place-clips">
          {clips.length > 0 ? <ClipGrid clips={clips} place={p} /> : feed ? (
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
      <div className="sticky bottom-0 z-30 px-4 pt-3 pb-[max(14px,env(safe-area-inset-bottom))] bg-bg border-t border-hair flex gap-2 wide:justify-center">
        <IconButton label={saved ? `Remove ${p.name} from Saved` : `Save ${p.name}`} pressed={saved} variant="plain" className={`border-[1.5px] ${saved ? 'border-accent text-accent' : 'border-line'}`} size={52} onClick={() => toggleSave(p)}><Icon.Save on={saved} size={22} /></IconButton>
        <Button variant="outline" className="shrink-0 !px-4" onClick={() => nav('/checkin')}>Check in</Button>
        <Button className="flex-1 min-w-0 wide:max-w-[320px]" onClick={() => nav(`/go/${p.key}`)} aria-label={`Go there: ${p.name}`}><span className="flex flex-col items-center leading-none gap-[3px]"><span>Go there</span>{leg.real && <span className="text-mini font-bold opacity-80">{leg.text}{leg.ok && <span className="max-[359px]:hidden">, {leg.at}</span>}</span>}</span></Button>
      </div>
    </div>)
}
