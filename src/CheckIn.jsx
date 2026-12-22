// CheckIn.jsx — /checkin ("Where are you?": the phone's location against real places) and /checkin/done/:key.
// The server decides: within 150 m, once a day per place. This screen only explains its answer.
import { useEffect, useMemo, useState } from 'react'
import { useApp } from './store'
import { byKey, miles, miText } from './places'
import { useNear } from './near'
import { visible, covers } from './feed'
import { reduced, impact, buzz } from './fx'
import { chime } from './sound'
import { why } from './db'
import { Icon, Button, Dots, PlaceArt, PlaceName, Failed, RowBones, OsmCredit, Face, StatusTag, stamp, dayWord } from './ui'

const REACH = 150 / 1609.34 // the server's 150 m
const feet = m => `${Math.round((m * 3.28084) / 50) * 50} feet`

export function CheckIn() {
  const { need, back, nav, findMe, gps, gpsState, trip, spot, doCheckIn, visited, lastVisit, me, setSheet, feed, blocks } = useApp()
  const [busy, setBusy] = useState(null), [note, setNote] = useState(null), [q, setQ] = useState(''), [first, setFirst] = useState(true)
  const look = () => { setNote(null); findMe({ fresh: true }).catch(() => {}).finally(() => setFirst(false)) }
  useEffect(() => { look() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const near = useNear(400, !!gps, 0.4), cov = useMemo(() => covers(visible(feed, blocks)), [feed, blocks])
  const slop = gps ? Math.min(100, gps.accuracy) / 1609.34 : 0, inReach = p => miles(spot, p) <= REACH + slop
  const all = near.rows.map(r => r.place); if (trip && !all.some(p => p.key === trip.place.key)) all.unshift(byKey(trip.place.key) || trip.place)
  const list = all.filter(p => !q.trim() || p.name.toLowerCase().includes(q.trim().toLowerCase())).sort((a, b) => (inReach(b) - inReach(a)) || ((b.key === trip?.place.key) - (a.key === trip?.place.key)) || miles(spot, a) - miles(spot, b)).slice(0, q ? 20 : 12)
  const today = p => { const t = lastVisit(p); return t && new Date(t).toDateString() === new Date().toDateString() }
  const pick = async p => {
    if (busy || need(`check in at ${p.name}`)) return
    if (today(p)) { nav(`/checkin/done/${p.key}`, { replace: true }); return }
    setBusy(p.key); setNote(null); buzz(6)
    try {
      const g = await findMe({ fresh: true }).catch(e => { throw Object.assign(e, { gps: true }) })
      const d = miles(g, p) * 1609.34
      if (d > 150 + g.accuracy && !me?.is_admin) { setNote({ p, t: `${p.name} is about ${feet(d)} away`, s: 'Check in when you are inside or at the door.' }); return }
      const r = await doCheckIn(p, g)
      if (r.ok) { nav(`/checkin/done/${p.key}`, { replace: true }); return }
      setNote({ p, ...({
        far: { t: `${p.name} is about ${feet(r.meters || d)} away`, s: 'Check in when you are inside or at the door.' }, inaccurate: { t: 'Your phone is not sure where you are', s: 'Step near a window or outside, wait a moment and try again.' },
        nolocation: { t: 'Your phone did not share a location', s: 'Turn location on and try again.' }, today: { t: `You already checked in at ${p.name} today`, s: 'Once a day is plenty.' }, signin: { t: 'You are signed out', s: 'Sign in again and try once more.' },
      }[r.reason] || { t: 'The check-in did not go through', s: 'Nothing was saved. Try again.' }) })
    } catch (e) { setNote(e.gps ? { p, t: e.message, s: e.code === 'denied' ? 'Turn it on for ScrollBite in your phone settings.' : 'Step near a window or outside and try again.' } : { p, t: 'The check-in did not go through', s: why(e, 'Nothing was saved. Try again.') }) } finally { setBusy(null) }
  }
  const waiting = !gps && (gpsState === 'busy' || first), off = !gps && !waiting
  return (
    <div className="min-h-full pb-[max(28px,env(safe-area-inset-bottom))]" data-testid="checkin">
      <div className="h-[calc(56px+env(safe-area-inset-top))] pt-[env(safe-area-inset-top)] px-2 flex items-center"><button type="button" onClick={back} aria-label="Close" className="w-11 h-11 grid place-items-center"><Icon.Close size={23} /></button></div>
      <h1 className="px-5 display text-t1">Where are you?</h1>
      <p className="px-5 mt-1.5 text-ui text-soft">Tap the place you are at. Your phone&#8217;s location proves it.</p>
      {note && <div role="alert" data-testid="checkin-note" className="mx-5 mt-4 rounded-lg bg-surface p-4 fade-up"><p className="text-ui font-bold">{note.t}</p><p className="mt-0.5 text-cap text-soft">{note.s}</p><Button size="md" variant="outline" className="mt-3" onClick={() => pick(note.p)}>Try again</Button></div>}
      {off && <div className="mx-5 mt-5 rounded-lg bg-surface p-4" data-testid="gps-off"><p className="text-ui font-bold">{gpsState === 'denied' ? 'Location is off for ScrollBite' : 'We cannot find you yet'}</p><p className="mt-1 text-cap text-soft">{gpsState === 'denied' ? 'iPhone: Settings, Privacy, Location Services, then your browser or ScrollBite. Android: hold the app icon, App info, Permissions.' : 'Step near a window or outside and try again.'}</p><Button className="mt-4" full onClick={look}>Try again</Button></div>}
      {waiting && <div className="mt-6" role="status" aria-label="Finding where you are"><RowBones n={5} /></div>}
      {gps && <>
        <ul className="mt-4" data-testid="here-list">{list.map(p => { const ok = inReach(p), b = busy === p.key; return (
          <li key={p.key}><button type="button" disabled={!!busy && !b} onClick={() => pick(p)} className={`row-press w-full px-5 py-2.5 min-h-[72px] flex items-center gap-3.5 text-left ${busy && !b ? 'opacity-40' : ''}`}>
            <PlaceArt place={p} cover={cov[p.id]} className="w-14 h-14 rounded-md" /><span className="flex-1 min-w-0"><span className="flex items-center gap-2"><span className="text-[16px] leading-5 font-extrabold semiwide line-clamp-2">{p.name}</span><StatusTag small visited={visited(p)} /></span><span className="mt-1 block text-cap text-muted truncate">{p.key === trip?.place.key ? 'You were heading here · ' : ''}{miText(miles(spot, p))}{p.street ? ` · ${p.street}` : ''}</span></span>
            <span className={`shrink-0 h-10 min-w-[84px] px-3.5 rounded-full grid place-items-center text-[14px] font-extrabold ${b ? 'bg-gold text-on-gold' : today(p) ? 'text-soft' : ok ? 'bg-gold text-on-gold' : 'border-[1.5px] border-line text-soft'}`}>{b ? <Dots /> : today(p) ? 'Done' : 'Check in'}</span>
          </button></li>) })}</ul>
        {near.state === 'busy' && list.length === 0 && <RowBones n={5} />}
        {near.state === 'error' && <Failed text="The map service did not answer, so the list may be missing places." onRetry={near.retry} />}
        {near.state === 'ok' && list.length === 0 && <p className="px-5 py-3 text-ui text-soft">{q ? 'No match close to you.' : 'No food places right around you.'}</p>}
        {(all.length > 6 || q) && <label className="mx-5 mt-2 h-12 rounded-md bg-white border border-line flex items-center gap-2.5 px-4"><Icon.Search size={18} className="text-soft" /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Search close to you" aria-label="Search close to you" className="flex-1 min-w-0 bg-transparent outline-none" /></label>}
        <button type="button" onClick={() => need('add a place') || setSheet({ type: 'addplace', onAdd: pick })} className="mx-5 mt-2 h-11 text-cap font-bold text-accent">Not listed? Add it</button>
        <OsmCredit className="px-5 mt-1" />
      </>}
    </div>)
}

export function CheckedIn({ p }) {
  const { uid, feed, blocks, mine, go, nav, openPlace, lastVisit, friendsAt, setSheet } = useApp(), at = lastVisit(p)
  const [fresh] = useState(() => !!at && Date.now() - at < 6000) // the lights only come on when you have just walked in
  useEffect(() => { if (!fresh) return undefined; const t = setTimeout(chime, reduced() ? 0 : 430), u = setTimeout(impact, reduced() ? 0 : 1150); return () => { clearTimeout(t); clearTimeout(u) } }, []) // eslint-disable-line react-hooks/exhaustive-deps
  if (!at) return <div className="min-h-full grid place-items-center text-center px-8"><div><h1 className="display text-t3">Not checked in yet</h1><Button className="mt-5" onClick={() => nav('/checkin', { replace: true })}>Check in</Button></div></div>
  const clips = visible(feed, blocks).filter(c => c.place_id === p.id), cover = covers(clips)[p.id], posted = clips.some(c => c.user_id === uid), here = mine.filter(c => c.place_id === p.id), prev = here[1]?.at, friend = friendsAt(p)[0]?.person
  return (
    <div className={`night bg-bg relative min-h-full flex flex-col ${fresh ? 'lo' : ''}`} data-testid="checked-in">
      <div className="relative h-[56dvh] min-h-[240px] shrink-0 overflow-hidden bg-surface">
        <div className="lo-photo absolute inset-0"><PlaceArt place={p} cover={cover} className="absolute inset-0 !bg-raised !text-accent" glyph={110} /></div>
        <span aria-hidden className="lo-glow absolute inset-x-0 -bottom-[45%] h-[145%] pointer-events-none" style={{ background: 'radial-gradient(90% 60% at 50% 100%, rgba(255,214,130,.6), rgba(255,214,130,0))' }} />
        <span aria-hidden className="lo-dark absolute inset-0 pointer-events-none bg-[#0A0908]" />
        <span aria-hidden className="absolute inset-x-0 bottom-0 h-[62%] pointer-events-none" style={{ background: 'linear-gradient(180deg, rgba(21,16,12,0), rgba(21,16,12,.72) 58%, #15100C)' }} />
        <button type="button" onClick={() => go('watch')} aria-label="Close" className="icon-btn absolute left-4 top-[max(14px,env(safe-area-inset-top))]"><Icon.Close size={22} /></button>
        <div className="absolute inset-x-0 bottom-0 px-5 pb-1 text-center"><p className="lo-late flex items-center justify-center gap-2 text-[14px] font-semibold"><span aria-hidden className="w-[18px] h-[18px] rounded-full bg-gold grid place-items-center text-on-gold"><Icon.Check size={12} /></span>You&#8217;re checked in</p><div className="lo-name mt-2"><PlaceName place={p} size="lg" /></div></div>
      </div>
      <p className="lo-late px-5 mt-1.5 text-center text-cap text-muted">{stamp(at)}{prev ? `. Last time was ${dayWord(prev)}.` : p.street ? ` · ${p.street}` : ''}</p>
      {!posted && <p className="lo-ticket px-8 mt-6 text-center text-body font-semibold">{clips.length ? 'Show people what you got.' : 'Nobody has filmed this place yet. Yours would be the first clip here.'}</p>}
      <div className="px-5 mt-5 space-y-2.5">
        <button type="button" onClick={() => setSheet({ type: 'review', place: p })} className="lo-end row-press w-full min-h-[56px] rounded-lg bg-surface px-4 flex items-center justify-between text-ui font-bold">Rate it<Icon.ChevronRight size={18} className="text-muted" /></button>
        {friend && <button type="button" onClick={() => setSheet({ type: 'share', place: p, note: 'I made it here' })} className="lo-end row-press w-full min-h-[56px] rounded-lg bg-surface px-3.5 flex items-center gap-3 text-left text-ui"><Face p={friend} size={32} /><span className="flex-1 min-w-0 truncate"><b>{friend.name}</b> has been here too</span><span className="text-[14px] font-bold text-accent">Tell them</span></button>}
      </div>
      <div className="lo-end mt-auto pt-5 px-5 pb-[max(18px,env(safe-area-inset-bottom))] sticky bottom-0 bg-bg flex gap-2.5"><Button className="flex-1" icon={<Icon.Video size={22} />} onClick={() => nav(`/create/${p.key}`)}>Post a clip</Button><Button variant="outline" className="w-28" onClick={() => openPlace(p)}>Done</Button></div>
    </div>)
}
