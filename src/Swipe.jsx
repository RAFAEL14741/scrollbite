import { useEffect, useRef, useState } from 'react'
import { X, Heart, ArrowLeft, Flame } from 'lucide-react'
import DishArt from './DishArt'
import { useApp } from './store'

export default function Swipe({ r }) {
  const { s, set, setSwipe, setSheet } = useApp()
  const picks = s.picks, setPicks = v => set('picks', v), onClose = () => setSwipe(false)
  const cats = ['All', ...new Set(r.menu.map(m => m.cat))]
  const [cat, setCat] = useState('All')
  const items = r.menu.filter(m => cat === 'All' || m.cat === cat)
  const [i, setI] = useState(0)
  const [dx, setDx] = useState(0)
  const [fly, setFly] = useState(0)
  const start = useRef(null)
  useEffect(() => { setI(0); setDx(0) }, [cat])

  const done = i >= items.length
  const decide = dir => {
    if (fly || done) return
    setFly(dir)
    const it = items[i]
    setTimeout(() => {
      if (dir > 0) setPicks(p => ({ ...p, [r.id]: [...new Set([...(p[r.id] || []), it.id])] }))
      setI(n => n + 1); setFly(0); setDx(0)
    }, 230)
  }
  const down = e => { start.current = e.clientX; e.currentTarget.setPointerCapture?.(e.pointerId) }
  const move = e => { if (start.current != null) setDx(e.clientX - start.current) }
  const up = () => { if (start.current == null) return; const d = dx; start.current = null; Math.abs(d) > 90 ? decide(d > 0 ? 1 : -1) : setDx(0) }

  const mine = (picks[r.id] || []).map(id => r.menu.find(m => m.id === id)).filter(Boolean)
  const total = mine.reduce((s, m) => s + m.price, 0)

  return (
    <div className="absolute inset-0 z-40 bg-[#0d0b09] slideup flex flex-col">
      <div className="px-4 pt-[max(12px,env(safe-area-inset-top))] flex items-center justify-between">
        <button onClick={onClose} className="text-2xl w-10 h-10 grid place-items-center rounded-full bg-white/10"><ArrowLeft size={22} /></button>
        <div className="text-center"><div className="display font-extrabold">{r.name}</div><div className="text-[11px] text-white/60">swipe the menu</div></div>
        <div className={`w-10 h-10 grid place-items-center rounded-full ${mine.length ? 'bg-[var(--hot)]' : 'bg-white/10 text-white/50'} text-sm font-extrabold`}>{mine.length}</div>
      </div>
      <div className="flex gap-2 px-4 mt-3 overflow-x-auto">
        {cats.map(c => <button key={c} onClick={() => setCat(c)} className={`text-xs font-semibold px-3 py-1.5 rounded-full whitespace-nowrap ${cat === c ? 'bg-[var(--cream)] text-black' : 'bg-white/10 text-white/80'}`}>{c}</button>)}
      </div>

      {!done ? (
        <>
          <div className="relative flex-1 mx-5 my-4">
            {items[i + 1] && <div className="absolute inset-0 rounded-3xl overflow-hidden scale-[.94] opacity-70"><DishArt mini kind={items[i + 1].kind} iid={items[i + 1].id} colors={r.bg} /></div>}
            <div key={items[i].id} className="absolute inset-0 rounded-3xl overflow-hidden shadow-2xl bg-black select-none"
              style={{ touchAction: 'none', cursor: 'grab', transform: `translateX(${fly ? fly * 520 : dx}px) rotate(${(fly ? fly * 520 : dx) / 18}deg)`, transition: start.current != null ? 'none' : 'transform .23s ease-out' }}
              onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
              <DishArt mini kind={items[i].kind} iid={items[i].id} colors={r.bg} />
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-transparent" />
              <div className="absolute top-5 left-5 text-3xl display font-extrabold text-emerald-400 border-4 border-emerald-400 rounded-xl px-3 -rotate-12" style={{ opacity: Math.max(0, Math.min(1, dx / 90)) }}>YUM</div>
              <div className="absolute top-5 right-5 text-3xl display font-extrabold text-red-400 border-4 border-red-400 rounded-xl px-3 rotate-12" style={{ opacity: Math.max(0, Math.min(1, -dx / 90)) }}>NOPE</div>
              <div className="absolute bottom-0 inset-x-0 p-5">
                <div className="flex items-end justify-between gap-3">
                  <h3 className="display text-3xl font-extrabold leading-tight">{items[i].name}</h3>
                  <div className="display text-2xl font-extrabold text-[var(--gold)]">${items[i].price}</div>
                </div>
                <p className="text-sm text-white/75 mt-1">{items[i].desc}</p>
                <p className="text-xs text-white/60 mt-1"><Flame size={12} className="inline -mt-0.5 text-orange-400" /> {items[i].orders} {r.unit} · {items[i].cat}</p>
              </div>
            </div>
          </div>
          <div className="flex items-center justify-center gap-8 pb-[max(20px,env(safe-area-inset-bottom))]">
            <button onClick={() => decide(-1)} className="w-16 h-16 rounded-full bg-white/10 grid place-items-center text-red-400 active:scale-90 transition" aria-label="skip"><X size={30} /></button>
            <button onClick={() => decide(1)} className="w-20 h-20 rounded-full bg-[var(--hot)] grid place-items-center active:scale-90 transition shadow-lg" aria-label="yum"><Heart size={36} fill="currentColor" /></button>
            <div className="w-16 text-center text-xs text-white/50">{i + 1}/{items.length}</div>
          </div>
        </>
      ) : (
        <div className="flex-1 overflow-y-auto px-5 pt-5 pb-8">
          <h3 className="display text-2xl font-extrabold">Your picks</h3>
          {mine.length === 0 && <p className="text-white/60 mt-2">Nothing yum yet. Try another category.</p>}
          <div className="mt-3 space-y-2">
            {mine.map(m => (
              <div key={m.id} className="flex items-center gap-3 bg-white/8 rounded-2xl p-2 bg-white/10">
                <div className="w-14 h-14 rounded-xl overflow-hidden shrink-0"><DishArt mini kind={m.kind} iid={m.id} colors={r.bg} /></div>
                <div className="flex-1 min-w-0"><div className="font-semibold truncate">{m.name}</div><div className="text-xs text-white/60">{m.cat}</div></div>
                <div className="font-bold">${m.price}</div>
                <button onClick={() => setPicks(p => ({ ...p, [r.id]: p[r.id].filter(x => x !== m.id) }))} className="text-white/50 px-2"><X size={18} /></button>
              </div>
            ))}
          </div>
          <div className="mt-5 flex gap-3">
            <button onClick={() => { setI(0); setCat('All') }} className="flex-1 rounded-2xl py-3.5 bg-white/10 font-semibold">Swipe again</button>
            {mine.length > 0 && <button onClick={() => setSheet({ type: 'order', placeId: r.id, items: mine })} className="flex-[2] rounded-2xl py-3.5 text-center font-extrabold display text-lg" style={{ background: 'linear-gradient(90deg, var(--hot), #ff8a2c)' }}>{r.cta} · ${total} →</button>}
          </div>
          <p className="text-[11px] text-white/40 mt-3 text-center">You finish on {r.name}'s own page</p>
        </div>
      )}
    </div>
  )
}
