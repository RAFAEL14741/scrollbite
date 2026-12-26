// You.jsx — the You tab: your name on your colour, your four plates, then the places you kept, where you have been, what you posted.
// Demo things you did are in a group of their own, always under the real ones.
import { useEffect, useMemo, useState } from 'react'
import { useApp } from './store'
import { isDemo } from './demo'
import { byDbId, openNear, sortOpen } from './places'
import { visible, covers } from './feed'
import { openKind } from './hours'
import { useNear } from './near'
import { guestSaves } from './db/guest'
import { isApple } from './inapp'
import { TONES } from './cuts'
import { PlaceRow, ClipGrid } from './rows'
import { InstallRow } from './Install'
import { Plates } from './quiet/parts'
import { plateList } from './quiet/Edit'
import { foodOfTone, plates, useAge, useTone, wear } from './quiet/state'
import { Icon, IconButton, Bite, Button, Screen, BackBtn, Face, FoodTile, DemoTag, Failed, RowBones, Empty, Seg, dayWord, useBar } from './ui'
import { saidVisits } from './db/visits'
import MyShops from './shop/Row'
import { TesterCard, TryLine } from './try/parts'

const Head = ({ children, demo }) => { const { setSheet } = useApp(); return <div className="px-5 flex items-center gap-3"><h2 className="display text-t3">{children}</h2>{demo && <DemoTag onClick={() => setSheet({ type: 'demo' })} />}</div> }
const useCovers = () => { const { feed, blocks, demo } = useApp(); return useMemo(() => ({ ...covers(demo.clips), ...covers(visible(feed, blocks)) }), [feed, blocks, demo]) }

export function SavedList({ join = true }) {
  const { saves, spot, now, demoOn, guest, nav, setSheet } = useApp(), cov = useCovers(), kept = Object.keys(saves).filter(k => saves[k]).map(byDbId).filter(Boolean), all = guest ? [...kept.filter(isDemo), ...guestSaves().map(x => x.place)] : kept
  const rows = sortOpen(all.filter(p => !isDemo(p)), spot, now), yes = rows.filter(r => r.kind !== 'closed'), no = rows.filter(r => r.kind === 'closed'), demo = demoOn ? all.filter(isDemo) : []
  if (!rows.length && !demo.length) return <Start say="Nothing saved yet." />
  return <div data-testid="saved-list">{[['Still time tonight', yes.map(r => r.place)], ['Closed or too late', no.map(r => r.place)], ['Practice', demo]].map(([h, l], i) => l.length > 0 && <section key={h} className="mt-7"><Head demo={i === 2}>{i === 0 && now.mins < 960 ? 'You could go now' : h}</Head><ul className="mt-2">{l.map(p => <PlaceRow key={p.key} place={p} cover={cov[p.id]} sub={i === 2 ? p.street : undefined} />)}</ul></section>)}{!guest && yes.length > 1 && <div className="px-5 mt-6"><Button variant="outline" full onClick={() => setSheet({ type: 'share', what: 'ask', places: yes.slice(0, 4).map(r => r.place) })}>Ask friends which one</Button></div>}{guest && rows.length > 0 && (join || isApple) && <div className="px-5 mt-7"><p className="human text-say3 text-soft max-w-[320px]">{isApple ? 'Safari may clear these after a week.' : 'These live only on this phone.'}{join ? ' Join to keep them.' : ''}</p>{join && <Button variant="text" onClick={() => nav('/join')}>Join</Button>}</div>}</div>
}
export function Saved() { const { go } = useApp(); return <Screen title="Saved" food={{ id: 'donuts', right: -30 }} tab="saved" className="pb-10" testid="saved" left={<BackBtn onClick={() => go('you')} label="Back to You" />}><SavedList /></Screen> }

function BeenGrid({ list, cov }) {
  const { openPlace } = useApp()
  return <ul className="mt-3 grid grid-cols-2 min-[640px]:grid-cols-3 gap-x-[3px] gap-y-5" data-testid="been-list">{list.map(c => { const p = byDbId(c.place_id); return <li key={c.place_id}><button type="button" onClick={e => openPlace(p, cov[p.id] ? e.currentTarget.firstElementChild : null)} className="block w-full text-left"><FoodTile place={p} cover={cov[p.id]} big className="!block w-full aspect-[4/5]" /><span className="block mt-2.5 px-4 text-[16px] leading-5 font-bold line-clamp-2 [overflow-wrap:anywhere]">{p.name}</span><span className="block mt-0.5 px-4 text-cap font-semibold text-muted">{dayWord(c.at)}</span></button></li> })}</ul>
}
const once = l => l.filter((c, i) => byDbId(c.place_id) && l.findIndex(x => x.place_id === c.place_id) === i) // the last visit of each place, newest first
function Been({ real, demo }) {
  const { nav } = useApp(), cov = useCovers()
  const { uid } = useApp(), [said, setSaid] = useState([]); useEffect(() => { let on = true; if (uid) saidVisits(uid, real).then(l => on && setSaid(l || []), () => {}); return () => { on = false } }, [uid, real.length]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!real.length && !demo.length && !said.length) return <Empty cut="pancakes" line="Nowhere yet." action={<Bite icon={<Icon.Here />} onClick={() => nav('/checkin')}>Check in</Bite>} />
  return <>{real.length > 0 && <BeenGrid list={real} cov={cov} />}{said.length > 0 && <section className="mt-8"><Head>You said so</Head><BeenGrid list={once(said)} cov={cov} /></section>}{demo.length > 0 && <section className="mt-8"><Head demo>Practice</Head><BeenGrid list={demo} cov={cov} /></section>}</>
}
function Clips({ real, demo, been }) {
  const { nav } = useApp()
  if (!real.length && !demo.length) return <Empty cut="fries" line="Nothing posted yet." action={been ? <Bite icon={<Icon.Camera />} onClick={() => nav('/create')}>Post a photo or clip</Bite> : <Bite icon={<Icon.Here />} onClick={() => nav('/checkin')}>Check in first</Bite>} />
  return <>{real.length > 0 && <div className="mt-3"><ClipGrid clips={real} /></div>}{been > 0 && <div className="px-5 mt-5"><Bite icon={<Icon.Camera />} onClick={() => nav('/create')}>Post a photo or clip</Bite></div>}{demo.length > 0 && <section className="mt-8"><Head demo>Practice</Head><div className="mt-3"><ClipGrid clips={demo} lead={!real.length} /></div></section>}</>
}
/** Somebody new, or nothing kept yet: not an empty tab, but three places that are open and a way to keep them. */
function Start({ say = 'Nothing here yet.' }) {
  const { spot, now, isSaved, toggleSave, go } = useApp(), { adult } = useAge(), near = useNear(1000), rows = openNear(spot, now, 12).filter(r => (adult || r.place.kind !== 'bars') && !((now.mins >= 1260 || now.mins < 300) && openKind(r.place, now) === 'unknown')).slice(0, 3), cov = useCovers()
  if (!rows.length && near.state === 'busy') return <div className="mt-9"><RowBones n={3} /></div>
  if (!rows.length) return <section className="mt-9 px-5" style={wear('orange')} data-testid="start"><p className="human text-say2 max-w-[330px]">{say} Save a place and it waits for you.</p><Bite className="mt-5" onClick={() => go('discover')}>Find a place</Bite></section>
  return (
    <section className="mt-9" data-testid="start"><p className="px-5 human text-say2 max-w-[330px]">{say} Keep one of these for {now.mins >= 960 ? 'tonight' : 'later'}.</p>
      <ul className="mt-3">{rows.map(({ place: p }) => <PlaceRow key={p.key} place={p} cover={cov[p.id]} right={<IconButton square label={isSaved(p) ? `Remove ${p.name} from Saved` : `Save ${p.name}`} pressed={isSaved(p)} size={48} onClick={() => toggleSave(p)}><Icon.Save on={isSaved(p)} size={23} /></IconButton>} />)}</ul>
      <Button variant="text" className="mx-5 mt-3" onClick={() => go('discover')}>See more places</Button></section>)
}

export default function You({ active }) {
  const { guest, tester, me, uid, feed, blocks, mine, load, refresh, nav, openPlace, demo, demoOn, saves, youTab, route } = useApp(), [tone] = useTone(), chosen = plates.use(uid), cov = useCovers()
  const clips = useMemo(() => visible(feed, blocks).filter(c => c.user_id === uid && !c.anon), [feed, blocks, uid]), real = guest ? [] : once(mine), dBeen = demoOn ? once(demo.checkins) : [], dClips = demoOn ? demo.mine : [], dSaved = demoOn && Object.keys(saves).some(k => saves[k] && isDemo(k))
  const held = guest ? guestSaves().length : 0, first = youTab || (dClips.length ? 'clips' : dBeen.length ? 'been' : dSaved || held ? 'saved' : null), [pick, setPick] = useState(null), t = pick || first || 'saved', four = guest ? [] : plateList(chosen, real.map(c => c.place_id))
  useBar(!guest && active && route.depth === 0 ? TONES[tone][0] : null)
  const gear = <IconButton label="Settings" onClick={() => nav('/settings')}><Icon.Gear size={24} /></IconButton>
  const tabs = <><div className="mt-5 sticky top-[calc(var(--barh)+env(safe-area-inset-top))] z-10 bg-bg pt-1 pb-1"><Seg tabs={[['saved', 'Saved'], ['been', 'Been'], ['clips', 'Clips']]} value={t} onChange={setPick} /></div>
    <div key={t} className="fade-up">{t === 'saved' ? <SavedList join={!guest} /> : t === 'been' ? <Been real={real} demo={dBeen} /> : <Clips real={clips} demo={dClips} been={real.length} />}</div></>
  if (guest) return (
    <Screen title="You" tab="you" testid="you" className="pb-10" right={gear} human={first ? 'So far, only on this phone' : 'Found something good?'} word="Keep it" food={{ id: 'st', px: 168, right: -48, top: 30 }} height={150}>
      {/* Nobody has to join to keep a place. What an account adds is said once, under it. */}
      {first ? tabs : <div data-testid="guest"><Start say="" /></div>}
      <section className="mx-5 mt-9 p-5 pb-3 rounded-lg bg-white shadow-float" data-testid="guest-join"><h2 className="display text-t3">{first ? 'Keep it for good' : 'Been somewhere?'}</h2><p className="mt-1.5 text-ui text-soft">{first ? 'An account keeps your places, lets you check in and post what you ate.' : 'With an account you check in, rate it and post what you ate.'}</p>
        <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-1"><Button size="md" onClick={() => nav('/join')}>Join, it is free</Button><Button variant="text" onClick={() => nav('/signin')}>I have an account</Button></div><TryLine className="mt-2 mb-2" /></section><InstallRow className="mt-8" /></Screen>)
  const photo = !!me?.photo_path, plated = four.length > 0
  return (
    <div style={wear(tone)}>
      <Screen title={me?.name || 'You'} tab="you" testid="you" className="pb-10" right={gear} name={me?.name} pad={photo ? 152 : 128} height={plated ? 232 : 186} sub={me && `@${me.username}`} food={photo ? undefined : { id: foodOfTone(tone), px: 146, top: 18, right: foodOfTone(tone) === 'icetea' ? 10 : -36 }}
        top={me && <>{photo && <button type="button" onClick={() => nav('/edit')} aria-label="Change your photo" className="absolute right-5 top-2 rounded-full ring-4 ring-white"><Face p={me} size={92} /></button>}<Button size="md" variant="outline" className="mt-3.5" onClick={() => nav('/edit')}>Edit profile</Button>{plated && <div className="h-[46px]" />}</>}>
        {!me ? (['error', 'ok'].includes(load.state) /* ok without you: the clips stayed, your page did not come */ ? <Failed text={load.msg || 'Your page could not load.'} onRetry={() => refresh()} /> : <div className="mt-4"><RowBones n={4} /></div>) : <>
          {plated && <Plates full className="px-5 -mt-11 relative z-10" list={four} covers={cov} onOpen={(p, el) => openPlace(p, cov[p.id] ? el : null)} />}
          {tester && <TesterCard className={`mx-5 ${plated ? 'mt-6' : 'mt-5'}`} />}
          <MyShops />
          <div style={wear('orange')}>{first || pick ? tabs : <Start />}{!tester && <InstallRow className="mt-8" />}</div>
        </>}
      </Screen>
    </div>)
}
