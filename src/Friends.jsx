import { Heart, UserPlus } from 'lucide-react'
import DishArt from './DishArt'
import { useApp } from './store'
import { byId, item, FRIENDS, SUGGESTED } from './data'

const Dish = ({ placeId, itemId, size = 'w-16 h-16' }) => { const r = byId[placeId], it = item(placeId, itemId); return <div className={`${size} rounded-xl overflow-hidden shrink-0`}><DishArt mini kind={it.kind} iid={it.id} colors={r.bg} /></div> }

export default function Friends() {
  const { s, toggle, set, say, setSheet, openRestaurant } = useApp()
  const mine = [...FRIENDS, ...SUGGESTED.filter(f => s.added[f.id])]
  const sugg = SUGGESTED.filter(f => !s.added[f.id])
  const board = {}
  mine.forEach(f => { board[f.most.placeId] = (board[f.most.placeId] || 0) + f.most.times })
  const top = Object.entries(board).sort((a, b) => b[1] - a[1])
  const addPick = (p, i) => { set('picks', o => ({ ...o, [p]: [...new Set([...(o[p] || []), i])] })); say('Added to your menu picks') }
  return (
    <div className="screen px-4 pt-[max(16px,env(safe-area-inset-top))] pb-8">
      <div className="flex items-start justify-between">
        <div><h1 className="display text-3xl font-extrabold">Friends</h1><p className="text-sm text-white/60">What your circle actually orders</p></div>
        <button onClick={() => setSheet({ type: 'invite' })} className="mt-1 px-4 py-2 rounded-full bg-[var(--hot)] text-sm font-bold"><UserPlus size={15} className="inline -mt-0.5" /> Invite</button>
      </div>

      {sugg.length > 0 && <>
        <h3 className="display text-lg font-extrabold mt-5 mb-2">People you may know</h3>
        <div className="flex gap-3 overflow-x-auto pb-1">
          {sugg.map(f => <div key={f.id} className="shrink-0 w-32 rounded-2xl bg-white/10 p-3 text-center">
            <span className="mx-auto w-12 h-12 rounded-full grid place-items-center font-extrabold text-lg" style={{ background: f.color }}>{f.name[0]}</span>
            <div className="mt-1 font-semibold">{f.name}</div><div className="text-[10px] text-white/50 truncate">loves {byId[f.most.placeId].name}</div>
            <button onClick={() => { toggle('added', f.id); say(`${f.name} added`) }} className="mt-2 w-full rounded-full bg-white text-black text-xs font-bold py-1.5">Add</button>
          </div>)}
        </div>
      </>}

      <h3 className="display text-lg font-extrabold mt-5 mb-2">Your circle's top spots</h3>
      <div className="flex gap-3 overflow-x-auto pb-1">
        {top.map(([id, n], i) => { const r = byId[id]; return (
          <button key={id} onClick={() => openRestaurant(id)} className="shrink-0 w-36 text-left">
            <div className="relative h-24 rounded-2xl overflow-hidden"><DishArt mini kind={r.menu[0].kind} iid={r.menu[0].id} colors={r.bg} /><span className="absolute top-2 left-2 text-xs font-extrabold bg-black/60 rounded-full px-2 py-0.5">#{i + 1}</span></div>
            <div className="mt-1 text-sm font-semibold truncate">{r.name}</div><div className="text-xs text-white/60">{n} orders from friends</div>
          </button>) })}
      </div>

      <div className="mt-6 space-y-4">
        {mine.map(f => { const g = item(f.goTo.placeId, f.goTo.itemId), gr = byId[f.goTo.placeId], mr = byId[f.most.placeId]; return (
          <div key={f.id} className="rounded-3xl bg-white/10 p-4">
            <div className="flex items-center gap-3">
              <span className="w-11 h-11 rounded-full grid place-items-center font-extrabold text-lg" style={{ background: f.color }}>{f.name[0]}</span>
              <div className="flex-1"><div className="font-bold">{f.name}</div><div className="text-xs text-white/60">orders most at {mr.name} · {f.most.times}×</div></div>
            </div>
            <div className="mt-3 flex items-center gap-3 bg-black/30 rounded-2xl p-2">
              <button onClick={() => openRestaurant(f.goTo.placeId)} className="flex items-center gap-3 flex-1 min-w-0 text-left">
                <Dish {...f.goTo} />
                <div className="min-w-0"><div className="text-[11px] uppercase tracking-wide text-[var(--gold)]">{f.name}'s go-to</div><div className="font-semibold leading-tight">{g.name}</div><div className="text-xs text-white/60">{gr.name} · ${g.price}</div></div>
              </button>
              <button onClick={() => addPick(f.goTo.placeId, f.goTo.itemId)} className="shrink-0 w-10 h-10 rounded-full bg-[var(--hot)] text-lg" aria-label="add to my picks"><Heart size={18} fill="currentColor" className="mx-auto" /></button>
            </div>
            <div className="mt-3 text-xs text-white/50">Recently</div>
            <div className="mt-1 flex gap-2 overflow-x-auto">
              {f.recent.map(([p, i, when], k) => <button key={k} onClick={() => openRestaurant(p)} className="shrink-0 flex items-center gap-2 bg-black/30 rounded-xl p-1.5 pr-3 text-left"><Dish placeId={p} itemId={i} size="w-10 h-10" /><div><div className="text-xs font-semibold leading-tight">{item(p, i).name}</div><div className="text-[10px] text-white/50">{when}</div></div></button>)}
            </div>
          </div>) })}
      </div>
    </div>
  )
}
