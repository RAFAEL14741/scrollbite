// You.jsx — the You tab (profile, saved places, places you have been, your clips) and the Saved screen.
import { useMemo, useState } from 'react'
import { Settings as Gear } from 'lucide-react'
import { useApp } from './store'
import { byDbId, legOf } from './places'
import { visible, covers } from './feed'
import { PlaceRow } from './Discover'
import { ClipGrid } from './Place'
import { InstallRow } from './Install'
import { craveOf } from './crave'
import { Icon, Button, Screen, BackBtn, Face, PlaceArt, Failed, RowBones, Seg, dayWord } from './ui'

const Nudge = ({ text, label, onClick }) => <div className="mx-5 mt-4 rounded-lg bg-surface p-4"><p className="text-ui text-soft">{text}</p><Button size="md" className="mt-3" onClick={onClick}>{label}</Button></div>

export function SavedList() {
  const { saves, feed, blocks, spot, now, go } = useApp(), cov = useMemo(() => covers(visible(feed, blocks)), [feed, blocks])
  const all = Object.keys(saves).filter(k => saves[k]).map(byDbId).filter(Boolean).map(p => ({ p, leg: legOf(p, spot, now) })).sort((a, b) => a.leg.mi - b.leg.mi), yes = all.filter(x => x.leg.ok), no = all.filter(x => !x.leg.ok)
  if (!all.length) return <Nudge text="Places you save wait here, with the ones you can still make tonight on top." label="Find a place" onClick={() => go('discover')} />
  return <div data-testid="saved-list">{[['You could go now', yes], ['Closed or too late right now', no]].map(([h, l]) => l.length > 0 && <section key={h} className="mt-4"><h2 className="px-5 text-cap font-bold text-soft">{h}</h2><ul className="mt-1">{l.map(({ p }) => <PlaceRow key={p.key} place={p} cover={cov[p.id]} />)}</ul></section>)}</div>
}
export function Saved() { const { go } = useApp(); return <Screen title="Saved" tab="saved" className="pb-10" testid="saved" left={<BackBtn onClick={() => go('you')} label="Back to You" />}><SavedList /></Screen> }

// Signed out: what an account is for, in pictures of food and three short lines. No wall.
export function GuestPanel({ title, text, img }) {
  const { nav } = useApp()
  return (
    <div className="px-5 mt-3" data-testid="guest">
      <div className="relative h-[min(40dvh,330px)] min-h-[210px] rounded-xl overflow-hidden bg-raised"><img src={img} alt="" className="absolute inset-0 w-full h-full object-cover" /><span aria-hidden className="absolute inset-0" style={{ background: 'linear-gradient(0deg, rgb(12 11 10 / .92), rgb(12 11 10 / .1) 70%)' }} /><h2 data-over className="absolute left-5 right-5 bottom-4 display text-t2">{title}</h2></div>
      <p className="mt-4 text-body text-soft">{text}</p>
      <Button full className="mt-5" onClick={() => nav('/join')}>Join</Button><Button full variant="outline" className="mt-2.5" onClick={() => nav('/signin')}>I have an account</Button>
    </div>)
}
export default function You() {
  const { guest } = useApp(); return guest ? <GuestYou /> : <MyYou />
}
function GuestYou() {
  const { nav, setSheet } = useApp()
  return <Screen title="You" tab="you" testid="you" className="pb-10"><GuestPanel title="Keep the places you find" text="Save spots for later, check in when you get there, and post what you ate." img={craveOf('steak').poster} /><InstallRow className="mx-5 mt-5" /><div className="mt-3 flex justify-center gap-6"><button type="button" className="btn-tertiary" onClick={() => setSheet({ type: 'area' })}>Change area</button><button type="button" className="btn-tertiary" onClick={() => nav('/privacy')}>Privacy</button></div></Screen>
}
function MyYou() {
  const { me, uid, feed, blocks, mine, load, refresh, setSheet, nav, openPlace } = useApp(), [t, setT] = useState('saved')
  const clips = useMemo(() => visible(feed, blocks), [feed, blocks]), own = clips.filter(c => c.user_id === uid), cov = useMemo(() => covers(clips), [clips])
  const been = [...new Map(mine.filter(c => byDbId(c.place_id)).map(c => [c.place_id, c])).values()]
  const gear = <button type="button" onClick={() => setSheet({ type: 'settings' })} aria-label="Settings" className="w-11 h-11 grid place-items-center"><Gear size={23} /></button>
  return (
    <Screen title={me?.name || 'You'} tab="you" testid="you" className="pb-10" right={gear}>
      {!me ? (load.state === 'error' ? <Failed text={load.msg} onRetry={() => refresh()} /> : <div className="mt-4"><RowBones n={4} /></div>) : <>
        <div className="px-5 mt-3 flex items-center gap-4"><button type="button" onClick={() => setSheet({ type: 'editprofile' })} aria-label={me.photo_path ? 'Change your photo' : 'Add your photo'} className="relative rounded-full"><Face p={me} size={72} />{!me.photo_path && <span className="absolute -bottom-0.5 -right-0.5 w-7 h-7 rounded-full bg-gold text-on-gold grid place-items-center ring-[3px] ring-bg text-[18px] font-bold leading-none">+</span>}</button><div className="min-w-0 flex-1"><p className="text-ui text-soft truncate">@{me.username}</p><Button size="md" variant="outline" className="mt-2" onClick={() => setSheet({ type: 'editprofile' })}>Edit profile</Button></div></div>
        <InstallRow className="mx-5 mt-5" />
        <div className="mt-5 sticky top-[calc(48px+env(safe-area-inset-top))] z-10 bg-bg pt-1"><Seg tabs={[['saved', 'Saved'], ['been', 'Been'], ['clips', 'Clips']]} value={t} onChange={setT} /></div>
        <div key={t} className="fade-up">
          {t === 'saved' && <SavedList />}
          {t === 'been' && (been.length ? <ul className="mt-4 mx-5 grid grid-cols-2 min-[640px]:grid-cols-3 gap-3" data-testid="been-list">{been.map(c => { const p = byDbId(c.place_id); return <li key={c.place_id}><button type="button" onClick={e => openPlace(p, cov[p.id] ? e.currentTarget.firstElementChild : null)} className="block w-full text-left"><PlaceArt place={p} cover={cov[p.id]} className="!block aspect-[4/5] rounded-lg [&>svg]:absolute [&>svg]:inset-0 [&>svg]:m-auto" glyph={44} /><span className="block mt-2 text-[14px] leading-[18px] font-extrabold semiwide truncate">{p.name}</span><span className="block text-cap text-muted">{dayWord(c.at)}</span></button></li> })}</ul>
            : <Nudge text="Places you check in at show up here." label="Check in" onClick={() => nav('/checkin')} />)}
          {t === 'clips' && <div className="mt-3">{own.length > 0 && <ClipGrid clips={own} />}{own.length === 0 && <Nudge text={been.length ? 'You have not posted yet.' : 'Check in somewhere and you can post a clip from it.'} label={been.length ? 'Post a clip' : 'Check in'} onClick={() => nav(been.length ? '/create' : '/checkin')} />}{own.length > 0 && <div className="px-5 mt-4"><Button full variant="outline" icon={<Icon.Video size={19} />} onClick={() => nav('/create')}>Post a clip</Button></div>}</div>}
        </div>
      </>}
    </Screen>)
}
