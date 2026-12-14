import { useState } from 'react'
import { Plus, Trash2, Lock, Trophy, Receipt, Wallet, Video } from 'lucide-react'
import { useApp } from './store'
import { Thumb, Seg, Avatar } from './ui'
import { byId, item } from './data'

export default function Profile() {
  const { s, set, go, say, setSheet, reset, openRestaurant, feedAll } = useApp()
  const [t, setT] = useState('court')
  const [sure, setSure] = useState(false)
  const rated = Object.entries(s.ratings).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1])
  const following = Object.values(s.follows).filter(Boolean).length + Object.values(s.added).filter(Boolean).length
  return (
    <div className="screen pb-8">
      <div className="px-4 pt-[max(16px,env(safe-area-inset-top))]">
        <div className="rounded-[32px] bg-white/10 overflow-hidden">
          <div className="p-5">
            <div className="flex items-center gap-5">
              <Avatar name="You" color="#ff7a2f" cls="w-20 h-20 text-3xl" />
              <div className="flex gap-7 text-center"><div><div className="display text-2xl font-extrabold">0</div><div className="text-sm text-white/60">Followers</div></div><div><div className="display text-2xl font-extrabold">{following}</div><div className="text-sm text-white/60">Following</div></div><div><div className="display text-2xl font-extrabold">{s.posts.length}</div><div className="text-sm text-white/60">Videos</div></div></div>
            </div>
            <h1 className="display text-[28px] font-extrabold mt-4 leading-none">You</h1>
            <div className="text-[var(--hot)] font-bold">@you</div>
            <div className="text-sm text-white/50 mt-1">Eating around Philly since Dec 2026</div>
            <div className="flex gap-2.5 mt-4"><button onClick={() => go('create')} className="flex-1 rounded-2xl border-2 border-[#3a3330] py-2.5 font-bold flex items-center justify-center gap-1.5"><Video size={17} /> Post a video</button><button onClick={() => setSheet({ type: 'share', text: 'Share your ScrollBite profile' })} className="flex-1 rounded-2xl border-2 border-[#3a3330] py-2.5 font-bold">Share profile</button></div>
          </div>
          <div className="px-5 py-3 text-center font-bold keep-white" style={{ background: 'linear-gradient(90deg,#ffb627,var(--hot))' }}>${s.saving.toFixed(2)} saved with deals</div>
        </div>
        <button onClick={() => go('friends')} className="mt-3 w-full rounded-3xl bg-white/10 p-4 text-left flex items-center justify-between"><span className="display text-lg font-extrabold leading-tight">Better with friends</span><span className="rounded-full px-4 py-2 font-bold keep-white whitespace-nowrap" style={{ background: '#3a3330' }}>Find friends</span></button>
      </div>

      <div className="mt-5"><Seg tabs={[['court', 'Food Court'], ['wallet', 'Wallet'], ['orders', 'Orders']]} value={t} onChange={setT} /></div>
      <div className="px-4 mt-4">
        {t === 'court' && (<>
          <div className="flex items-center justify-between"><div><h2 className="display text-2xl font-extrabold">My Food Court</h2><div className="text-sm text-white/60">{rated.length} {rated.length === 1 ? 'place' : 'places'} rated</div></div><button onClick={() => setSheet({ type: 'rate' })} className="rounded-2xl border-2 border-[#3a3330] px-4 py-2.5 font-bold">Rate places</button></div>
          {rated.length < 3 ? (
            <div className="text-center py-10"><Lock size={40} className="mx-auto text-white/40" /><div className="display text-xl font-extrabold mt-3">Rate at least 3 places to unlock your Food Court</div><p className="text-sm text-white/60 mt-1">{3 - rated.length} to go. It becomes your personal ranking, and friends can see it.</p></div>
          ) : (
            <div className="mt-3 space-y-3">{rated.map(([id, v], i) => { const r = byId[id]; return (
              <button key={id} onClick={() => openRestaurant(id)} className="w-full text-left rounded-3xl bg-white/10 p-3 flex items-center gap-3"><span className="display text-2xl font-extrabold w-8 text-center">{i === 0 ? <Trophy size={24} className="mx-auto text-[#d89b00]" /> : i + 1}</span><Thumb placeId={id} cls="w-14 h-14" /><div className="flex-1 min-w-0"><div className="font-extrabold truncate">{r.name}</div><div className="text-sm text-white/60">{r.cuisine} · {r.hood}</div></div><span className="rounded-full bg-emerald-500 keep-white text-white font-extrabold px-3 py-1">{v.toFixed(1)}</span></button>) })}</div>)}
        </>)}
        {t === 'wallet' && (
          <div className="space-y-3">
            <div className="rounded-3xl bg-white/10 p-5"><div className="flex items-center gap-2 text-white/60 text-sm"><Wallet size={16} /> Saved with deals</div><div className="display text-4xl font-extrabold mt-1">${s.saving.toFixed(2)}</div></div>
            <div className="rounded-3xl bg-white/10 p-5"><div className="font-extrabold">Welcome gift</div><div className="text-sm text-white/60 mt-0.5">{s.gift ? 'Claimed. Deal tags show on dishes.' : 'Not claimed yet. Claim it on the Discover tab.'}</div></div>
            <div className="rounded-3xl bg-white/10 p-5"><div className="font-extrabold">Payment</div><div className="text-sm text-white/60 mt-0.5">You pay on each restaurant's own page. ScrollBite never holds your card.</div></div>
          </div>)}
        {t === 'orders' && (s.orders.length === 0 ? <div className="text-center py-10"><Receipt size={40} className="mx-auto text-white/40" /><div className="display text-xl font-extrabold mt-3">No orders yet</div><p className="text-sm text-white/60 mt-1">Add dishes to your cart and check out.</p></div> :
          <div className="space-y-3">{s.orders.map(o => <button key={o.id} onClick={() => openRestaurant(o.placeId)} className="w-full text-left rounded-3xl bg-white/10 p-4"><div className="flex justify-between"><b className="text-[17px]">{byId[o.placeId].name}</b><b>${o.total}</b></div><div className="text-sm text-white/60 mt-0.5">{o.items.join(', ')}</div>{o.off > 0 && <div className="text-xs text-emerald-600 font-bold mt-1">Saved ${o.off} with a deal</div>}</button>)}</div>)}
      </div>

      <div className="px-4 mt-6">
        <h3 className="display text-lg font-extrabold mb-2">Your videos</h3>
        {s.posts.length === 0 ? <p className="text-sm text-white/50">Nothing posted yet.</p> : s.posts.map(f => { const r = byId[f.placeId], it = item(f.placeId, f.itemId); return (
          <div key={f.id} className="rounded-3xl bg-white/10 p-3 flex items-center gap-3 mb-2"><Thumb placeId={f.placeId} itemId={f.itemId} cls="w-14 h-14" /><div className="flex-1 min-w-0"><div className="font-bold truncate">{it.name}</div><div className="text-xs text-white/60 truncate">{r.name}</div></div><button aria-label="delete video" onClick={() => { set('posts', p => p.filter(x => x.id !== f.id)); say('Video deleted') }} className="p-2 text-white/40"><Trash2 size={18} /></button></div>) })}
        <p className="mt-6 text-[11px] text-white/40 leading-relaxed">Food, drink and barber photos are from Unsplash and are free to use under the Unsplash license. Real restaurant photos replace them once places join.</p>
        <button onClick={() => { if (sure) { reset(); setSure(false) } else { setSure(true); setTimeout(() => setSure(false), 3000) } }} className={`mt-4 w-full rounded-2xl py-3 text-sm font-semibold ${sure ? 'bg-red-600 !text-white' : 'bg-[#e9e1d6] text-[#6b625a]'}`}>{sure ? 'Tap again to wipe everything' : 'Reset demo data'}</button>
      </div>
    </div>
  )
}
