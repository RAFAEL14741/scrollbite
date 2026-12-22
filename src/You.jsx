// You.jsx — the You tab (profile, saved places, places you have been, your clips) and the Saved screen.
import { useMemo, useState } from 'react'
import { useApp } from './store'
import { byDbId, legOf } from './places'
import { visible, covers } from './feed'
import { PlaceRow, ClipGrid, GuestPanel } from './rows'
import { InstallRow } from './Install'
import { Icon, IconButton, Button, Screen, BackBtn, Face, PlaceArt, Failed, RowBones, Seg, dayWord } from './ui'

const Nudge = ({ text, label, onClick }) => <div className="mx-5 mt-4 rounded-lg bg-surface p-4"><p className="text-ui text-soft">{text}</p><Button size="md" className="mt-3" onClick={onClick}>{label}</Button></div>

export function SavedList() {
  const { saves, feed, blocks, spot, now, go } = useApp(), cov = useMemo(() => covers(visible(feed, blocks)), [feed, blocks])
  const all = Object.keys(saves).filter(k => saves[k]).map(byDbId).filter(Boolean).map(p => ({ p, leg: legOf(p, spot, now) })).sort((a, b) => a.leg.mi - b.leg.mi), yes = all.filter(x => x.leg.ok), no = all.filter(x => !x.leg.ok)
  if (!all.length) return <Nudge text="Places you save wait here, with the ones you can still make tonight on top." label="Find a place" onClick={() => go('discover')} />
  return <div data-testid="saved-list">{[['You could go now', yes], ['Closed or too late right now', no]].map(([h, l]) => l.length > 0 && <section key={h} className="mt-4"><h2 className="px-5 text-cap font-bold text-soft">{h}</h2><ul className="mt-1">{l.map(({ p }) => <PlaceRow key={p.key} place={p} cover={cov[p.id]} />)}</ul></section>)}</div>
}
export function Saved() { const { go } = useApp(); return <Screen title="Saved" food={{ id: 'croissant' }} tab="saved" className="pb-10" testid="saved" left={<BackBtn onClick={() => go('you')} label="Back to You" />}><SavedList /></Screen> }

export default function You() {
  const { guest } = useApp(); return guest ? <GuestYou /> : <MyYou />
}
function GuestYou() {
  const { nav, setSheet } = useApp()
  return <Screen title="You" tab="you" testid="you" hero={false}><GuestPanel title="Keep the places you find" text="Save spots for later, check in when you get there, and post what you ate." cut="st"><Button variant="text" onClick={() => setSheet({ type: 'area' })}>Change area</Button><Button variant="text" onClick={() => nav('/privacy')}>Privacy</Button></GuestPanel><InstallRow className="mx-5 my-4" /></Screen>
}
function MyYou() {
  const { me, uid, feed, blocks, mine, load, refresh, setSheet, nav, openPlace } = useApp(), [t, setT] = useState('saved')
  const clips = useMemo(() => visible(feed, blocks), [feed, blocks]), own = clips.filter(c => c.user_id === uid), cov = useMemo(() => covers(clips), [clips])
  const been = [...new Map(mine.filter(c => byDbId(c.place_id)).map(c => [c.place_id, c])).values()]
  const gear = <IconButton label="Settings" onClick={() => setSheet({ type: 'settings' })}><Icon.Gear size={24} /></IconButton>
  return (
    <Screen title={me?.name || 'You'} tab="you" testid="you" className="pb-10" right={gear} name={me?.name} height={142} sub={me && `@${me.username}`} end={me && <button type="button" onClick={() => setSheet({ type: 'editprofile' })} aria-label={me.photo_path ? 'Change your photo' : 'Add your photo'} className="relative block rounded-full"><Face p={me} size={96} />{!me.photo_path && <span className="absolute bottom-0 right-0 w-8 h-8 rounded-full bg-ink text-white grid place-items-center"><Icon.Plus size={18} /></span>}</button>}>
      {!me ? (load.state === 'error' ? <Failed text={load.msg} onRetry={() => refresh()} /> : <div className="mt-4"><RowBones n={4} /></div>) : <>
        <div className="px-5 mt-3"><Button variant="text" onClick={() => setSheet({ type: 'editprofile' })}>Edit profile</Button></div>
        <InstallRow className="mx-5 mt-5" />
        <div className="mt-5 sticky top-[calc(48px+env(safe-area-inset-top))] z-10 bg-bg pt-1 pb-1"><Seg tabs={[['saved', 'Saved'], ['been', 'Been'], ['clips', 'Clips']]} value={t} onChange={setT} /></div>
        <div key={t} className="fade-up">
          {t === 'saved' && <SavedList />}
          {t === 'been' && (been.length ? <ul className="mt-4 mx-5 grid grid-cols-2 min-[640px]:grid-cols-3 gap-3" data-testid="been-list">{been.map(c => { const p = byDbId(c.place_id); return <li key={c.place_id}><button type="button" onClick={e => openPlace(p, cov[p.id] ? e.currentTarget.firstElementChild : null)} className="block w-full text-left"><PlaceArt place={p} cover={cov[p.id]} className="!block aspect-[4/5] rounded-lg [&>svg]:absolute [&>svg]:inset-0 [&>svg]:m-auto" glyph={44} /><span className="block mt-2 text-[14px] leading-[18px] font-extrabold truncate">{p.name}</span><span className="block text-cap text-muted">{dayWord(c.at)}</span></button></li> })}</ul>
            : <Nudge text="Places you check in at show up here." label="Check in" onClick={() => nav('/checkin')} />)}
          {t === 'clips' && <div className="mt-3">{own.length > 0 && <ClipGrid clips={own} />}{own.length === 0 && <Nudge text={been.length ? 'You have not posted yet.' : 'Check in somewhere and you can post a clip from it.'} label={been.length ? 'Post a clip' : 'Check in'} onClick={() => nav(been.length ? '/create' : '/checkin')} />}{own.length > 0 && <div className="px-5 mt-4"><Button full variant="outline" icon={<Icon.Video size={19} />} onClick={() => nav('/create')}>Post a clip</Button></div>}</div>}
        </div>
      </>}
    </Screen>)
}
