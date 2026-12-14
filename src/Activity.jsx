import { Star, ShoppingBag } from 'lucide-react'
import { useApp } from './store'
import { Thumb, Avatar, Title } from './ui'
import { ACTIVITY } from './meta'
import { byId, item, FRIENDS } from './data'

export default function Activity() {
  const { s, go, openRestaurant } = useApp()
  const mine = s.orders.slice(0, 3)
  const groups = [['Today', ACTIVITY.filter(a => a.when === 'Today')], ['Yesterday', ACTIVITY.filter(a => a.when === 'Yesterday')], ['Older', ACTIVITY.filter(a => !['Today', 'Yesterday'].includes(a.when))]]
  return (
    <div className="screen pb-6">
      <Title>Activity</Title>
      <div className="px-4 mt-1">
        <div className="rounded-3xl bg-white/10 p-4 flex items-center gap-3">
          <div className="flex-1 min-w-0"><div className="flex">{FRIENDS.slice(0, 3).map((f, k) => <span key={f.id} className="w-10 h-10 rounded-full grid place-items-center display font-extrabold keep-white ring-[3px] ring-white" style={{ background: f.color, marginLeft: k ? -10 : 0, zIndex: 3 - k }}>{f.name[0]}</span>)}</div>
          <div className="text-[15px] font-semibold leading-snug mt-2">3 people you know are on ScrollBite</div></div>
          <button onClick={() => go('friends')} className="rounded-full px-4 min-h-10 text-sm font-bold keep-white shrink-0" style={{ background: '#3a3330' }}>Find friends</button>
        </div>
      </div>
      {mine.length > 0 && <><h3 className="px-4 mt-5 mb-2 display text-lg font-extrabold">You</h3><div className="px-4 space-y-3">{mine.map(o => (
        <div key={o.id} className="rounded-3xl bg-white/10 p-4 flex items-center gap-3"><span className="w-11 h-11 rounded-full grid place-items-center bg-[var(--hot)] keep-white"><ShoppingBag size={20} /></span><div className="flex-1 min-w-0"><div className="text-[13px] text-white/60">You ordered from</div><div className="font-extrabold text-[17px] truncate">{byId[o.placeId].name}</div><div className="text-xs text-white/50 truncate">{o.items.join(', ')}</div></div><button onClick={() => openRestaurant(o.placeId)} className="rounded-full bg-[#efe8de] px-3.5 py-2 text-sm font-semibold">View menu</button></div>))}</div></>}
      {groups.map(([label, list]) => list.length > 0 && (
        <div key={label}><h3 className="px-4 mt-5 mb-2 display text-lg font-extrabold">{label}</h3>
          <div className="px-4 space-y-3">{list.map((a, i) => { const r = byId[a.placeId], it = a.itemId && item(a.placeId, a.itemId); return (
            <div key={i} className="rounded-3xl bg-white/10 p-4 flex items-center gap-3">
              <Avatar name={a.who} color={a.color} />
              <div className="flex-1 min-w-0">
                <div className="text-[13px] text-white/60">{a.who} {a.kind === 'ordered' ? 'ordered from' : a.kind === 'rated' ? 'rated' : <>saved <b className="text-[#2a221d]">{it.name}</b> from</>}</div>
                <div className={`font-extrabold text-[17px] ${a.kind === 'rated' ? '' : 'truncate'}`}>{r.name}{a.kind === 'rated' && <span className="ml-2 rounded-full bg-[#3a3330] keep-white text-sm px-2 py-0.5 whitespace-nowrap"><Star size={11} fill="var(--gold)" color="var(--gold)" className="inline -mt-0.5" /> {a.score.toFixed(1)}</span>}</div>
                {a.quote && <div className="text-xs text-white/60 italic line-clamp-2 mt-0.5">“{a.quote}”</div>}
                <div className="text-xs text-white/40 mt-0.5">{a.when}</div>
              </div>
              {a.kind === 'saved' ? <Thumb placeId={a.placeId} itemId={a.itemId} cls="w-16 h-16" /> : <button onClick={() => openRestaurant(a.placeId)} className="rounded-full bg-[#efe8de] px-3.5 py-2 text-sm font-semibold shrink-0">View menu</button>}
            </div>) })}</div></div>))}
      <p className="px-4 mt-6 text-[12px] text-white/60">Demo data: these friends are made up. Real friends need accounts, which come next.</p>
    </div>
  )
}
