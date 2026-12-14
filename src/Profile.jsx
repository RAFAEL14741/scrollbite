import { useState } from 'react'
import { Trash2, Lock, Trophy, Receipt, Wallet, Video, Pencil, Settings as Gear, RotateCcw, ChevronRight, Share2 } from 'lucide-react'
import { useApp } from './store'
import { Thumb, Seg, Avatar, when, Empty } from './ui'
import { byId, item, GIFT } from './api'

export default function Profile() {
  const { s, set, go, say, setSheet, reset, openRestaurant, removePost, reorder } = useApp()
  const [t, setT] = useState('court')
  const [sure, setSure] = useState(false)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const rated = Object.entries(s.ratings).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1])
  const following = Object.values(s.follows).filter(Boolean).length + Object.values(s.friends).filter(Boolean).length
  const name = s.name.trim(), handle = name ? '@' + name.toLowerCase().replace(/[^a-z0-9]+/g, '') : null
  const saveName = () => { set('name', draft.trim().slice(0, 30)); setEditing(false) }
  const stat = (n, l) => <div><div className="display text-[28px] leading-none tabular-nums text-cream">{n}</div><div className="text-cap text-cream/70 mt-1">{l}</div></div>
  return (
    <div className="screen pb-10">
      <div className="px-4 pt-[max(12px,env(safe-area-inset-top))] flex justify-between items-center"><span className="display text-t3">Profile</span><button onClick={() => setSheet({ type: 'settings' })} aria-label="settings" className="icon-btn-flat"><Gear size={19} /></button></div>
      <div className="mt-3 px-4 pt-6 pb-6 flex flex-col items-center text-center bg-brown grain text-cream rounded-b-[28px]" data-testid="profile-hero">
        <span className="rounded-full ring-4 ring-accent card-shadow"><Avatar name={name} color="#D63E1E" cls="w-[92px] h-[92px] text-[38px]" /></span>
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
        <div className="flex gap-2 mt-4"><button onClick={() => go('create')} aria-label="Post a video" className="btn btn-secondary flex-1"><Video size={17} /> Post</button><button onClick={() => setSheet({ type: 'share', text: 'Share your ScrollBite profile' })} className="btn btn-secondary flex-1"><Share2 size={16} /> Share</button></div>
        {s.saving > 0 && <div className="mt-3 tile flex items-center justify-between"><span className="text-cap text-muted">Deals so far</span><span className="text-ui font-semibold">${s.saving.toFixed(2)} saved with deals</span></div>}
      </div>

      <div className="mt-6"><Seg tabs={[['court', 'Food Court'], ['wallet', 'Wallet'], ['orders', 'Orders']]} value={t} onChange={setT} /></div>
      <div className="mt-4">
        {t === 'court' && (<>
          <div className="px-4 flex items-end justify-between gap-3"><div><h2 className="display text-t3">My Food Court</h2><div className="text-cap text-muted">{rated.length} {rated.length === 1 ? 'place' : 'places'} scored</div></div><button onClick={() => setSheet({ type: 'rate' })} className="btn btn-sm border border-line">Score places</button></div>
          {rated.length < 3 ? (
            <div className="mx-4 mt-3 rounded-lg bg-raised card-shadow p-4" data-testid="court-progress">
              <div className="flex items-center gap-3"><span className="display text-[44px] leading-none tabular-nums text-accent">{rated.length}<span className="text-muted/50">/3</span></span><div className="text-ui font-bold leading-tight">Score 3 places to unlock your Food Court</div></div>
              <div className="mt-3 grid grid-cols-3 gap-2">{[0, 1, 2].map(i => <div key={i} className={`h-16 rounded-md grid place-items-center ${i < rated.length ? 'bg-leaf text-white' : 'border-2 border-dashed border-line text-muted'}`}>{i < rated.length ? <Trophy size={20} /> : <Lock size={18} />}</div>)}</div>
              <div className="mt-3 h-2 rounded-full bg-surface overflow-hidden"><div className="h-full rounded-full bg-leaf" style={{ width: `${(rated.length / 3) * 100}%` }} /></div>
              <p className="text-cap text-muted mt-2">Your own 0 to 10 scores become your personal ranking.</p>
            </div>
          ) : (
            <ul className="mt-2 stagger">{rated.map(([id, v], i) => { const r = byId[id]; return (
              <li key={id}><button onClick={() => openRestaurant(id)} className="w-full text-left px-4 py-2.5 flex items-center gap-3"><span className="display text-t3 w-7 text-center text-muted">{i === 0 ? <Trophy size={20} className="mx-auto text-ink" /> : i + 1}</span><Thumb placeId={id} cls="w-14 h-14" /><span className="flex-1 min-w-0"><span className="block text-ui font-semibold truncate">{r.name}</span><span className="block text-cap text-muted">{r.cuisine} · {r.hood}</span></span><span className="text-right shrink-0"><span className="block display text-t3 tabular-nums">{v.toFixed(1)}</span><span className="block text-mini text-muted">your score</span></span></button></li>) })}</ul>)}
        </>)}
        {t === 'wallet' && (
          <div className="px-4 space-y-3">
            <div className="tile !p-4"><div className="flex items-center gap-2 text-muted text-cap"><Wallet size={15} /> Saved with deals</div><div className="display text-t1 mt-1">${s.saving.toFixed(2)}</div></div>
            <div className="tile !p-4"><div className="text-ui font-semibold">First-order offer</div><div className="text-cap text-muted mt-0.5">{s.gift ? `Claimed. $${GIFT.off} off your first order at ${byId[GIFT.placeId].name}.` : 'Not claimed yet. Find it on the Discover tab.'}</div></div>
            <div className="tile !p-4"><div className="text-ui font-semibold">Payment</div><div className="text-cap text-muted mt-0.5">You pay on each restaurant's own page. ScrollBite never holds your card.</div></div>
          </div>)}
        {t === 'orders' && (s.orders.length === 0 ? <Empty icon={Receipt} title="No orders yet" text="Add dishes to your cart and check out." /> :
          <ul className="divide-y divide-line">{s.orders.map(o => { const r = byId[o.placeId], n = o.lines.reduce((x, l) => x + l.qty, 0) || o.items.length; return (
            <li key={o.id} className="px-4 py-3" data-testid="order">
              <button onClick={() => setSheet({ type: 'orderDetail', id: o.id })} className="w-full text-left" aria-label={`order from ${r.name}, details`}>
                <div className="flex items-center gap-3"><Thumb placeId={o.placeId} itemId={o.lines[0]?.id} cls="w-12 h-12" /><div className="flex-1 min-w-0"><div className="flex justify-between gap-2"><b className="text-ui font-semibold truncate">{r.name}</b><b className="text-ui font-semibold tabular-nums">${o.total}</b></div><div className="text-cap text-muted">{when(o.ts)} · {n} item{n === 1 ? '' : 's'} · {o.status === 'picked' ? 'Picked up' : 'Sent'}</div></div><ChevronRight size={17} className="text-muted shrink-0" /></div>
                <div className="text-cap text-muted mt-2 line-clamp-2">{o.items.join(', ')}</div>
                {o.off > 0 && <div className="text-cap text-accent font-semibold mt-1">Saved ${o.off} with a deal</div>}
              </button>
              {o.lines.length > 0 && <button onClick={() => reorder(o)} className="mt-2 btn btn-sm border border-line"><RotateCcw size={14} /> Reorder</button>}
            </li>) })}</ul>)}
      </div>

      <section className="mt-8 px-4">
        <h3 className="display text-t3 mb-2">Your videos</h3>
        {s.posts.length === 0 ? <p className="text-cap text-muted">Nothing posted yet.</p> : <ul className="divide-y divide-line">{s.posts.map(f => { const r = byId[f.placeId], it = item(f.placeId, f.itemId); return (
          <li key={f.id} className="py-2 flex items-center gap-3"><Thumb placeId={f.placeId} itemId={f.itemId} cls="w-12 h-14" /><div className="flex-1 min-w-0"><div className="text-ui font-semibold truncate">{it.name}</div><div className="text-cap text-muted truncate">{r.name}{f.lost ? ' · video was not kept after reload' : ''}</div></div><button aria-label="delete video" onClick={() => { removePost(f.id); say('Video deleted') }} className="w-10 h-10 grid place-items-center text-muted"><Trash2 size={17} /></button></li>) })}</ul>}
      </section>

      <div className="mt-10 px-4 flex items-center justify-between gap-3 border-t border-line pt-3">
        <span data-testid="sample-data" className="text-mini text-muted">Sample data · places, people and ratings are made up. Photos: Unsplash.</span>
        <button onClick={() => { if (sure) { reset(); setSure(false) } else { setSure(true); setTimeout(() => setSure(false), 3000) } }} className={`btn-tertiary shrink-0 ${sure ? '!text-accent' : 'text-muted'}`}>{sure ? 'Tap again to wipe everything' : 'Reset demo data'}</button>
      </div>
    </div>
  )
}
