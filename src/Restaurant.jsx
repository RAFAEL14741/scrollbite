import { ArrowLeft, Bookmark, Share2, Star, Hand, Flame, Check, Plus } from 'lucide-react'
import DishArt from './DishArt'
import { useApp } from './store'
import { FRIENDS, SUGGESTED } from './data'

export default function Restaurant({ r }) {
  const { s, set, setRest, setSwipe, setSheet, toggle: flip, say } = useApp()
  const picks = s.picks, setPicks = v => set('picks', v), onClose = () => setRest(null), onSwipe = () => setSwipe(true)
  const cats = [...new Set(r.menu.map(m => m.cat))]
  const mine = picks[r.id] || []
  const friends = [...FRIENDS, ...SUGGESTED.filter(f => s.added[f.id])].filter(f => f.most.placeId === r.id || f.goTo.placeId === r.id)
  const toggle = id => setPicks(p => ({ ...p, [r.id]: mine.includes(id) ? mine.filter(x => x !== id) : [...mine, id] }))
  return (
    <div className="absolute inset-0 z-30 bg-[#0d0b09] screen !h-full slideup">
      <div className="relative h-56">
        <DishArt mini kind={r.menu[0].kind} iid={r.menu[0].id} colors={r.bg} />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0d0b09] via-black/10 to-black/40" />
        <button onClick={onClose} className="absolute top-[max(12px,env(safe-area-inset-top))] left-4 w-10 h-10 rounded-full bg-black/40 backdrop-blur grid place-items-center"><ArrowLeft size={22} /></button>
        <div className="absolute top-[max(12px,env(safe-area-inset-top))] right-4 flex gap-2">
          <button onClick={() => { flip('savedPlaces', r.id); say(s.savedPlaces[r.id] ? 'Removed from saved places' : 'Place saved') }} className="w-10 h-10 rounded-full bg-black/40 backdrop-blur grid place-items-center" aria-label="save place"><Bookmark size={20} fill={s.savedPlaces[r.id] ? '#ffb627' : 'none'} color={s.savedPlaces[r.id] ? '#ffb627' : '#fff'} /></button>
          <button onClick={() => setSheet({ type: 'share', text: `Share ${r.name} with a friend` })} className="w-10 h-10 rounded-full bg-black/40 backdrop-blur grid place-items-center" aria-label="share place"><Share2 size={19} /></button>
        </div>
      </div>
      <div className="px-4 -mt-10 relative">
        <h1 className="display text-4xl font-extrabold leading-none">{r.name}</h1>
        <div className="mt-2 text-sm text-white/75 flex flex-wrap gap-x-3"><span className="text-[var(--gold)]"><Star size={13} fill="currentColor" className="inline -mt-0.5" /> {r.rating}</span><span>{r.cuisine}</span><span>{r.hood}</span><span>{r.hours}</span></div>
        <div className="text-xs text-white/60 mt-1">{r.orders} verified {r.unit === 'booked' ? 'bookings' : 'orders'}</div>

        <button onClick={onSwipe} className="mt-4 w-full rounded-2xl py-4 display font-extrabold text-lg flex items-center justify-center gap-2 active:scale-[.98] transition" style={{ background: 'linear-gradient(90deg, var(--hot), #ff8a2c)' }}>
          <Hand size={20} /> Swipe the menu <span className="text-sm font-semibold opacity-80">({r.menu.length} items)</span>
        </button>

        {friends.length > 0 && (
          <div className="mt-4 p-3 rounded-2xl bg-white/8 bg-white/10">
            <div className="text-xs text-white/60 mb-2">Friends who love it here</div>
            <div className="flex gap-3">
              {friends.map(f => <div key={f.id} className="flex items-center gap-2"><span className="w-8 h-8 rounded-full grid place-items-center font-extrabold text-sm" style={{ background: f.color }}>{f.name[0]}</span><span className="text-sm">{f.name}</span></div>)}
            </div>
          </div>
        )}

        <div className="mt-6 pb-28">
          {cats.map(c => (
            <div key={c} className="mb-5">
              <h3 className="display text-xl font-extrabold mb-2">{c}</h3>
              <div className="space-y-2">
                {r.menu.filter(m => m.cat === c).map(m => (
                  <div key={m.id} className="flex items-center gap-3 bg-white/10 rounded-2xl p-2">
                    <div className="w-16 h-16 rounded-xl overflow-hidden shrink-0"><DishArt mini kind={m.kind} iid={m.id} colors={r.bg} /></div>
                    <div className="flex-1 min-w-0"><div className="font-semibold leading-tight">{m.name}</div><div className="text-xs text-white/60 truncate">{m.desc}</div><div className="text-xs text-white/50 mt-0.5"><Flame size={11} className="inline -mt-0.5 text-orange-400" /> {m.orders} {r.unit}</div></div>
                    <div className="text-right"><div className="font-bold">${m.price}</div>
                      <button onClick={() => toggle(m.id)} className={`mt-1 w-8 h-8 rounded-full grid place-items-center ${mine.includes(m.id) ? 'bg-[var(--hot)]' : 'bg-white/15'}`} aria-label="add item">{mine.includes(m.id) ? <Check size={16} /> : <Plus size={16} />}</button></div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
      {mine.length > 0 && (
        <div className="absolute bottom-0 inset-x-0 p-4 bg-gradient-to-t from-black to-transparent">
          <button onClick={() => setSheet({ type: 'order', placeId: r.id, items: r.menu.filter(m => mine.includes(m.id)) })} className="w-full flex justify-between rounded-2xl px-5 py-3.5 font-extrabold display text-lg" style={{ background: 'linear-gradient(90deg, var(--hot), #ff8a2c)' }}>
            <span>{r.cta} {mine.length} item{mine.length > 1 ? 's' : ''}</span><span>${r.menu.filter(m => mine.includes(m.id)).reduce((s, m) => s + m.price, 0)} →</span></button>
        </div>
      )}
    </div>
  )
}
