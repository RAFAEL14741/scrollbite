import { useState } from 'react'
import { Bell, Trash2, Lock, Trophy, Receipt, Wallet, Video, Pencil, Settings as Gear, RotateCcw, ChevronRight, Share2 } from 'lucide-react'
import { useApp } from './store'
import { useActivityFeed } from './Activity'
import { Thumb, Seg, Avatar, when, Empty } from './ui'
import { byId, item, GIFT } from './api'
import { useLayoutEffect, useRef } from 'react'
import { Badge, Roll, wiggle } from './motion'

export default function Profile() {
  const { s, set, go, say, setSheet, reset, openRestaurant, removePost, reorder } = useApp()
  const { unread } = useActivityFeed()
  const [t, setT] = useState('court')
  const [sure, setSure] = useState(false)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const rated = Object.entries(s.ratings).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1])
  const following = Object.values(s.follows).filter(Boolean).length + Object.values(s.friends).filter(Boolean).length
  const name = s.name.trim(), handle = name ? '@' + name.toLowerCase().replace(/[^a-z0-9]+/g, '') : null
  const saveName = () => { set('name', draft.trim().slice(0, 30)); setEditing(false) }
  // The bell rings once when you land here with something unread.
  const bell = useRef(null)
  useLayoutEffect(() => { if (unread > 0) wiggle(bell.current) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const stat = (n, l) => <div><div className="display text-[22px] leading-none tabular-nums"><Roll v={n} /></div><div className="text-cap text-muted mt-1">{l}</div></div>
  return (
    <div className="screen pb-10">
      <div className="px-4 pt-[max(12px,env(safe-area-inset-top))] flex justify-between items-center"><span className="display text-t3">You</span><span className="flex gap-2"><button onClick={() => go('activity')} aria-label="notifications" className="icon-btn relative"><Bell ref={bell} size={20} style={{ transformOrigin: '50% 8%' }} />{unread > 0 && <Badge n={unread} cls="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-accent text-white text-[10px] font-bold grid place-items-center" />}</button><button onClick={() => setSheet({ type: 'settings' })} aria-label="settings" className="icon-btn-flat"><Gear size={19} /></button></span></div>
      <div className="mt-3 px-4 pt-6 pb-6 flex flex-col items-center text-center " data-testid="profile-hero">
        <span className="rounded-full ring-1 ring-line"><Avatar name={name} color="#D63E1E" cls="w-[84px] h-[84px] text-[34px]" /></span>
        <div className="mt-4 grid grid-cols-3 w-full max-w-[300px] text-center">{stat(0, 'Followers')}{stat(following, 'Following')}{stat(s.posts.length, 'Videos')}</div>
      </div>
      <div className="px-4">
        {editing ? (
          <form className="flex gap-2 mt-4" onSubmit={e => { e.preventDefault(); saveName() }}>
            <input autoFocus value={draft} onChange={e => setDraft(e.target.value)} maxLength={30} aria-label="your name" placeholder="Your name" className="flex-1 min-w-0 rounded-md bg-surface px-4 h-12 text-ui font-semibold outline-none" />
            <button className="btn btn-sm !h-12 !rounded-md bg-accent text-white">Save</button>
          </form>
        ) : (
          <button onClick={() => { setDraft(name); setEditing(true) }} className="mt-3 mx-auto flex items-center justify-center gap-2 min-h-10" aria-label="edit your name">
            {name ? <h1 className="display text-t1">{name}</h1> : <span className="chip !h-11 font-bold"><Pencil size={15} /> Add your name</span>}{name && <Pencil size={16} className="text-muted" />}
          </button>
        )}
        <div className="text-cap text-muted mt-1 text-center">{handle ? <><span className="text-ink font-semibold">{handle}</span> · Eating around Philly since Dec 2026</> : 'So friends can find you.'}</div>
        <div className="flex gap-2 mt-4"><button onClick={() => go('create')} aria-label="Post a video" className="btn btn-secondary flex-1"><Video size={17} /> Post</button><button onClick={() => setSheet({ type: 'share', text: 'Share your ScrollBite profile' })} data-fx="share" className="btn btn-secondary flex-1"><Share2 size={16} /> Share</button></div>
        {s.saving > 0 && <div className="mt-3 tile flex items-center justify-between"><span className="text-cap text-muted">Deals so far</span><span className="text-ui font-semibold">${s.saving.toFixed(2)} saved with deals</span></div>}
      </div>

      <div className="mt-6"><Seg tabs={[['court', 'Food Court'], ['wallet', 'Wallet']]} value={t} onChange={setT} /></div>
      <div className="mt-4">
        {t === 'court' && (<>
          <div className="px-4 flex items-end justify-between gap-3"><div><h2 className="display text-t3">My Food Court</h2><div className="text-cap text-muted">{rated.length} {rated.length === 1 ? 'place' : 'places'} scored</div></div><button onClick={() => setSheet({ type: 'rate' })} className="btn btn-sm border border-line">Score places</button></div>
          {rated.length < 3 ? (
            <div className="mx-4 mt-3 rounded-lg bg-raised card-shadow p-4" data-testid="court-progress">
              <div className="flex items-center gap-3"><span className="display text-[44px] leading-none tabular-nums text-accent">{rated.length}<span className="text-muted/50">/3</span></span><div className="text-ui font-bold leading-tight">Score 3 places to unlock your Food Court</div></div>
              <div className="mt-3 grid grid-cols-3 gap-2">{[0, 1, 2].map(i => <div key={i} className={`h-16 rounded-md grid place-items-center ${i < rated.length ? 'bg-leaf text-white' : 'border-2 border-dashed border-line text-muted'}`}>{i < rated.length ? <Trophy size={20} className="check-pop" /> : <Lock size={18} />}</div>)}</div>
              <div className="mt-3 h-2 rounded-full bg-surface overflow-hidden"><div className="grow-x h-full rounded-full bg-leaf" style={{ transform: `scaleX(${rated.length / 3})` }} /></div>
              <p className="text-cap text-muted mt-2">Your own 0 to 10 scores become your personal ranking.</p>
            </div>
          ) : (
            <ul className="mt-2 stagger">{rated.map(([id, v], i) => { const r = byId[id]; return (
              <li key={id}><button onClick={() => openRestaurant(id)} className="w-full text-left px-4 py-2.5 flex items-center gap-3"><span className="display text-t3 w-7 text-center text-muted">{i === 0 ? <Trophy size={20} className="mx-auto text-ink" /> : i + 1}</span><Thumb placeId={id} cls="w-14 h-14" /><span className="flex-1 min-w-0"><span className="block text-ui font-semibold truncate">{r.name}</span><span className="block text-cap text-muted">{r.cuisine} · {r.hood}</span></span><span className="text-right shrink-0"><span className="block display text-t3 tabular-nums">{v.toFixed(1)}</span><span className="block text-mini text-muted">your score</span></span></button></li>) })}</ul>)}
        </>)}
        {t === 'wallet' && (
          <div className="px-4 space-y-3 stagger">
            <div className="tile !p-4"><div className="flex items-center gap-2 text-muted text-cap"><Wallet size={15} /> Saved with deals</div><div className="display text-t1 mt-1">${s.saving.toFixed(2)}</div></div>
            <div className="tile !p-4"><div className="text-ui font-semibold">First-order offer</div><div className="text-cap text-muted mt-0.5">{s.gift ? `Claimed. $${GIFT.off} off your first order at ${byId[GIFT.placeId].name}.` : 'Not claimed yet. Find it on the Discover tab.'}</div></div>
            <div className="tile !p-4"><div className="text-ui font-semibold">Payment</div><div className="text-cap text-muted mt-0.5">You pay on each restaurant's own page. ScrollBite never holds your card.</div></div>
          </div>)}
      </div>

      <section className="mt-8 px-4">
        <h3 className="display text-t3 mb-2">Your videos</h3>
        {s.posts.length === 0 ? <p className="text-cap text-muted">Nothing posted yet.</p> : <ul className="divide-y divide-line">{s.posts.map(f => { const r = byId[f.placeId], it = item(f.placeId, f.itemId); return (
          <li key={f.id} className="py-2 flex items-center gap-3"><Thumb placeId={f.placeId} itemId={f.itemId} cls="w-12 h-14" /><div className="flex-1 min-w-0"><div className="text-ui font-semibold truncate">{it.name}</div><div className="text-cap text-muted truncate">{r.name}{f.lost ? ' · video was not kept after reload' : ''}</div></div><button aria-label="delete video" data-fx="trash" onClick={() => { removePost(f.id); say('Video deleted') }} className="w-10 h-10 grid place-items-center text-muted"><Trash2 size={17} /></button></li>) })}</ul>}
      </section>

      <div className="mt-10 px-4 flex items-center justify-between gap-3 border-t border-line pt-3">
        <span data-testid="sample-data" className="text-mini text-muted">Sample data · places, people and ratings are made up. Photos: Unsplash.</span>
        <button onClick={() => { if (sure) { reset(); setSure(false) } else { setSure(true); setTimeout(() => setSure(false), 3000) } }} className={`btn-tertiary shrink-0 ${sure ? '!text-accent' : 'text-muted'}`}>{sure ? 'Tap again to wipe everything' : 'Reset demo data'}</button>
      </div>
    </div>
  )
}
