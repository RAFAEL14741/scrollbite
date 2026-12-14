import { useState } from 'react'
import { Trash2, Lock, Trophy, Receipt, Wallet, Video, Pencil, Settings as Gear, RotateCcw, ChevronRight } from 'lucide-react'
import { useApp } from './store'
import { Thumb, Seg, Avatar, when } from './ui'
import { byId, item } from './data'
import { GIFT } from './meta'

export default function Profile() {
  const { s, set, go, say, setSheet, reset, openRestaurant, removePost, reorder } = useApp()
  const [t, setT] = useState('court')
  const [sure, setSure] = useState(false)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const rated = Object.entries(s.ratings).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1])
  const following = Object.values(s.follows).filter(Boolean).length + Object.values(s.added).filter(Boolean).length
  const name = s.name.trim(), handle = name ? '@' + name.toLowerCase().replace(/[^a-z0-9]+/g, '') : null
  const saveName = () => { set('name', draft.trim().slice(0, 30)); setEditing(false) }
  return (
    <div className="screen pb-8">
      <div className="px-4 pt-[max(10px,env(safe-area-inset-top))]">
        <div className="flex items-center justify-between mb-2"><span className="display text-[22px] font-extrabold">Profile</span><button onClick={() => setSheet({ type: 'settings' })} aria-label="settings" className="w-11 h-11 -mr-1.5 rounded-full grid place-items-center"><Gear size={23} /></button></div>
        <div className="relative rounded-3xl bg-white/10 overflow-hidden">
          <div className="p-5">
            <div className="flex items-center gap-5">
              <Avatar name={name} color="#3a3330" cls="w-20 h-20 text-3xl" />
              <div className="flex gap-7 text-center"><div><div className="display text-2xl font-extrabold">0</div><div className="text-sm text-white/60">Followers</div></div><div><div className="display text-2xl font-extrabold">{following}</div><div className="text-sm text-white/60">Following</div></div><div><div className="display text-2xl font-extrabold">{s.posts.length}</div><div className="text-sm text-white/60">Videos</div></div></div>
            </div>
            {editing ? (
              <form className="flex gap-2 mt-4" onSubmit={e => { e.preventDefault(); saveName() }}>
                <input autoFocus value={draft} onChange={e => setDraft(e.target.value)} maxLength={30} aria-label="your name" placeholder="Your name" className="flex-1 min-w-0 rounded-xl bg-[#f5f1ea] px-3 h-11 font-bold outline-none" />
                <button className="rounded-xl px-4 h-11 font-bold bg-[#3a3330] keep-white">Save</button>
              </form>
            ) : (
              <button onClick={() => { setDraft(name); setEditing(true) }} className="mt-4 flex items-center gap-2 text-left min-h-10" aria-label="edit your name">
                <h1 className={`display text-[28px] font-extrabold leading-none ${name ? '' : 'text-white/40'}`}>{name || 'Your name'}</h1><Pencil size={17} className="text-white/60" />
              </button>
            )}
            <div className="text-sm text-white/60 mt-1">{handle ? <><span className="font-bold text-[#b5401b]">{handle}</span> · Eating around Philly since Dec 2026</> : 'Tap your name to add it, so friends can find you.'}</div>
            <div className="flex gap-2.5 mt-4"><button onClick={() => go('create')} className="flex-1 rounded-2xl border-2 border-[#3a3330] py-2.5 font-bold flex items-center justify-center gap-1.5"><Video size={17} /> Post a video</button><button onClick={() => setSheet({ type: 'share', text: 'Share your ScrollBite profile' })} className="flex-1 rounded-2xl border-2 border-[#3a3330] py-2.5 font-bold">Share profile</button></div>
          </div>
          {s.saving > 0 && <div className="px-5 py-3 text-center font-bold border-t border-black/5 text-[#047857]">${s.saving.toFixed(2)} saved with deals</div>}
        </div>
      </div>

      <div className="mt-5"><Seg tabs={[['court', 'Food Court'], ['wallet', 'Wallet'], ['orders', 'Orders']]} value={t} onChange={setT} /></div>
      <div className="px-4 mt-4">
        {t === 'court' && (<>
          <div className="flex items-center justify-between"><div><h2 className="display text-2xl font-extrabold">My Food Court</h2><div className="text-sm text-white/60">{rated.length} {rated.length === 1 ? 'place' : 'places'} scored</div></div><button onClick={() => setSheet({ type: 'rate' })} className="shrink-0 whitespace-nowrap rounded-2xl border-2 border-[#3a3330] px-4 py-2.5 font-bold">Score places</button></div>
          {rated.length < 3 ? (
            <div className="text-center py-10"><Lock size={40} className="mx-auto text-white/40" /><div className="display text-xl font-extrabold mt-3">Score 3 places to unlock your Food Court</div><p className="text-sm text-white/60 mt-1">{3 - rated.length} to go. Your own 0 to 10 scores become your personal ranking.</p></div>
          ) : (
            <div className="mt-3 space-y-3">{rated.map(([id, v], i) => { const r = byId[id]; return (
              <button key={id} onClick={() => openRestaurant(id)} className="w-full text-left rounded-3xl bg-white/10 p-3 flex items-center gap-3"><span className="display text-2xl font-extrabold w-8 text-center">{i === 0 ? <Trophy size={24} className="mx-auto text-[#d89b00]" /> : i + 1}</span><Thumb placeId={id} cls="w-14 h-14" /><div className="flex-1 min-w-0"><div className="font-extrabold truncate">{r.name}</div><div className="text-sm text-white/60">{r.cuisine} · {r.hood}</div></div><span className="text-right shrink-0"><span className="block rounded-full bg-[#047857] keep-white font-extrabold px-3 py-1">{v.toFixed(1)}</span><span className="block text-[11px] text-white/60 mt-0.5">your score</span></span></button>) })}</div>)}
        </>)}
        {t === 'wallet' && (
          <div className="space-y-3">
            <div className="rounded-3xl bg-white/10 p-5"><div className="flex items-center gap-2 text-white/60 text-sm"><Wallet size={16} /> Saved with deals</div><div className="display text-4xl font-extrabold mt-1">${s.saving.toFixed(2)}</div></div>
            <div className="rounded-3xl bg-white/10 p-5"><div className="font-extrabold">First-order offer</div><div className="text-sm text-white/60 mt-0.5">{s.gift ? `Claimed. $${GIFT.off} off your first order at ${byId[GIFT.placeId].name}.` : 'Not claimed yet. Find it on the Discover tab.'}</div></div>
            <div className="rounded-3xl bg-white/10 p-5"><div className="font-extrabold">Payment</div><div className="text-sm text-white/60 mt-0.5">You pay on each restaurant's own page. ScrollBite never holds your card.</div></div>
          </div>)}
        {t === 'orders' && (s.orders.length === 0 ? <div className="text-center py-10"><Receipt size={40} className="mx-auto text-white/40" /><div className="display text-xl font-extrabold mt-3">No orders yet</div><p className="text-sm text-white/60 mt-1">Add dishes to your cart and check out.</p></div> :
          <div className="space-y-3">{s.orders.map(o => { const r = byId[o.placeId], n = o.lines.reduce((x, l) => x + l.qty, 0) || o.items.length; return (
            <div key={o.id} className="rounded-3xl bg-white/10 p-4" data-testid="order">
              <button onClick={() => setSheet({ type: 'orderDetail', id: o.id })} className="w-full text-left" aria-label={`order from ${r.name}, details`}>
                <div className="flex items-center gap-3"><Thumb placeId={o.placeId} itemId={o.lines[0]?.id} cls="w-12 h-12" /><div className="flex-1 min-w-0"><div className="flex justify-between gap-2"><b className="text-[17px] truncate">{r.name}</b><b className="tabular-nums">${o.total}</b></div><div className="text-xs text-white/60">{when(o.ts)} · {n} item{n === 1 ? '' : 's'}</div></div><ChevronRight size={18} className="text-white/40 shrink-0" /></div>
                <div className="text-sm text-white/60 mt-2 line-clamp-2">{o.items.join(', ')}</div>
                {o.off > 0 && <div className="text-xs text-[#047857] font-bold mt-1">Saved ${o.off} with a deal</div>}
              </button>
              {o.lines.length > 0 && <button onClick={() => reorder(o)} className="mt-3 w-full rounded-full bg-[#3a3330] keep-white min-h-10 font-bold text-sm inline-flex items-center justify-center gap-1.5"><RotateCcw size={15} /> Reorder</button>}
            </div>) })}</div>)}
      </div>

      <div className="px-4 mt-6">
        <h3 className="display text-lg font-extrabold mb-2">Your videos</h3>
        {s.posts.length === 0 ? <p className="text-sm text-white/50">Nothing posted yet.</p> : s.posts.map(f => { const r = byId[f.placeId], it = item(f.placeId, f.itemId); return (
          <div key={f.id} className="rounded-3xl bg-white/10 p-3 flex items-center gap-3 mb-2"><Thumb placeId={f.placeId} itemId={f.itemId} cls="w-14 h-14" /><div className="flex-1 min-w-0"><div className="font-bold truncate">{it.name}</div><div className="text-xs text-white/60 truncate">{r.name}{f.lost ? ' · video not saved in demo' : ''}</div></div><button aria-label="delete video" onClick={() => { removePost(f.id); say('Video deleted') }} className="w-10 h-10 grid place-items-center text-white/60"><Trash2 size={18} /></button></div>) })}
        <p className="mt-6 text-[12px] text-white/60 leading-relaxed">Demo data: every place, person, rating and deal here is made up. Photos are from Unsplash (free to use). Real photos replace them once places join.</p>
        <button onClick={() => { if (sure) { reset(); setSure(false) } else { setSure(true); setTimeout(() => setSure(false), 3000) } }} className={`mt-4 w-full rounded-2xl py-3 text-sm font-semibold ${sure ? 'bg-red-600 !text-white' : 'bg-[#e9e1d6] text-[#6b625a]'}`}>{sure ? 'Tap again to wipe everything' : 'Reset demo data'}</button>
      </div>
    </div>
  )
}
