import { useEffect, useRef, useState } from 'react'
import { Heart, Bookmark, Share2, MessageCircle, VolumeX, Volume2, MapPin, ChevronDown, Star, BadgeCheck, Utensils, House, Search, Plus, Users, User } from 'lucide-react'
import DishArt from './DishArt'
import Explore from './Explore'
import Friends from './Friends'
import Restaurant from './Restaurant'
import Swipe from './Swipe'
import Sheets from './Sheets'
import Create from './Create'
import Me from './Me'
import { Provider, useApp } from './store'
import { CATEGORIES, byId, item } from './data'
import { PHOTO } from './photos'
const CHIP = { food: 's1', cafes: 'b1', bars: 'r2', salons: 'f1' }

const Icon = {
  heart: on => <Heart size={30} strokeWidth={2} fill={on ? '#ff3b5c' : 'none'} color={on ? '#ff3b5c' : '#fff'} />,
  save: on => <Bookmark size={30} strokeWidth={2} fill={on ? '#ffb627' : 'none'} color={on ? '#ffb627' : '#fff'} />,
  share: () => <Share2 size={28} strokeWidth={2} color="#fff" />,
  chat: () => <MessageCircle size={29} strokeWidth={2} color="#fff" />,
}

function Action({ children, label, onClick, pop }) {
  return (
    <button onClick={onClick} className="flex flex-col items-center gap-1 active:scale-90 transition">
      <span className={`grid place-items-center w-12 h-12 rounded-full bg-black/35 backdrop-blur ${pop ? 'pop' : ''}`}>{children}</span>
      <span className="text-[11px] font-semibold text-white/90">{label}</span>
    </button>
  )
}

function Card({ f, active }) {
  const { s, toggle, say, setSheet, openRestaurant } = useApp()
  const r = byId[f.placeId], it = item(f.placeId, f.itemId)
  const vref = useRef(null)
  const [burst, setBurst] = useState(0)
  const [muted, setMuted] = useState(true)
  const liked = !!s.liked[f.id], saved = !!s.saved[f.id]
  useEffect(() => { const v = vref.current; if (!v) return; active ? v.play().catch(() => {}) : v.pause() }, [active])
  const like = () => { if (!liked) setBurst(b => b + 1); toggle('liked', f.id) }
  const nComments = (s.comments[f.id] || []).length + 3
  const verb = r.unit === 'booked' ? 'bookings' : 'orders'

  return (
    <section className="card" onDoubleClick={() => { if (!liked) like() }}>
      {f.video
        ? <video ref={vref} src={f.video} className="absolute inset-0 w-full h-full object-cover" loop muted={muted} playsInline />
        : <DishArt kind={it.kind} iid={it.id} colors={r.bg} />}
      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-black/35 pointer-events-none" />
      {burst > 0 && <div key={burst} className="bigheart absolute left-1/2 top-1/2 -ml-14 -mt-14 pointer-events-none"><svg viewBox="0 0 24 24" className="w-28 h-28" fill="#ff3b5c"><path d="M12 21s-8-5.2-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.8-8 11-8 11z" /></svg></div>}
      {f.video && <button onClick={() => setMuted(m => !m)} className="absolute left-4 top-32 w-10 h-10 rounded-full bg-black/40 backdrop-blur">{muted ? <VolumeX size={20} className="mx-auto" /> : <Volume2 size={20} className="mx-auto" />}</button>}

      <div className="absolute right-3 bottom-[190px] flex flex-col gap-4">
        <Action label={it.orders + (liked ? 1 : 0)} onClick={like} pop={liked}>{Icon.heart(liked)}</Action>
        <Action label={nComments} onClick={() => setSheet({ type: 'comments', f })}>{Icon.chat()}</Action>
        <Action label={saved ? 'Saved' : 'Save'} onClick={() => { toggle('saved', f.id); say(saved ? 'Removed from saved' : 'Saved to Me') }} pop={saved}>{Icon.save(saved)}</Action>
        <Action label="Share" onClick={() => setSheet({ type: 'share', text: `Send ${it.name} from ${r.name} to a friend` })}>{Icon.share()}</Action>
      </div>

      <div className="absolute left-0 right-16 bottom-0 px-4 pb-4">
        <div className="text-sm text-white/80 mb-1 flex items-center gap-2">
          <span>{f.by} · {r.hood}</span>
          {f.by !== '@you' && <button onClick={() => { toggle('follows', f.by); say(s.follows[f.by] ? 'Unfollowed' : `Following ${f.by}`) }} className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${s.follows[f.by] ? 'bg-white/20' : 'bg-white text-black'}`}>{s.follows[f.by] ? 'Following' : '+ Follow'}</button>}
          {f.verified && <span className="text-[10px] font-bold text-emerald-400"><BadgeCheck size={12} className="inline -mt-0.5" /> VERIFIED</span>}
        </div>
        <h2 className="display text-[30px] leading-[1.05] font-extrabold">{it.name}</h2>
        {f.caption && <p className="text-sm text-white/85 mt-1">{f.caption}</p>}
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 text-sm">
          <button onClick={() => openRestaurant(f.placeId)} className="font-semibold whitespace-nowrap underline decoration-white/40 underline-offset-2">{r.name} ›</button>
          <span className="text-[var(--gold)]"><Star size={13} fill="currentColor" className="inline -mt-0.5" /> {r.rating}</span>
          <span className="text-white/70 whitespace-nowrap">· {it.orders} verified {verb}</span>
        </div>
        <div className="mt-2 flex gap-1.5">{r.tags.map(t => <span key={t} className="text-[11px] px-2 py-0.5 rounded-full bg-white/15 backdrop-blur">{t}</span>)}</div>
        <button onClick={() => setSheet({ type: 'order', placeId: f.placeId, items: [it] })}
          className="mt-3 flex items-center justify-between w-full rounded-2xl px-5 py-3.5 font-extrabold display text-lg text-white shadow-lg active:scale-[.98] transition"
          style={{ background: 'linear-gradient(90deg, var(--hot), #ff8a2c)' }}>
          <span className="whitespace-nowrap">{r.cta} now</span><span className="whitespace-nowrap">${it.price} →</span>
        </button>
      </div>
    </section>
  )
}

const TABS = [['home', 'Home', House], ['explore', 'Explore', Search], ['create', '', Plus], ['friends', 'Friends', Users], ['me', 'Me', User]]

function Shell() {
  const { s, set, tab, go, rest, swipe, feed, setSheet, toast } = useApp()
  const [idx, setIdx] = useState(0)
  const feedRef = useRef(null)
  const key = feed.map(f => f.id).join(',')

  useEffect(() => {
    const el = feedRef.current
    if (!el) return
    const io = new IntersectionObserver(es => es.forEach(e => e.isIntersecting && setIdx(+e.target.dataset.i)), { root: el, threshold: 0.6 })
    el.querySelectorAll('[data-i]').forEach(n => io.observe(n))
    el.scrollTo({ top: 0 }); setIdx(0)
    return () => io.disconnect()
  }, [tab, key])

  return (
    <div className="relative mx-auto max-w-[480px] h-full bg-black overflow-hidden">
      {tab === 'home' && (<>
        <div className="absolute top-0 inset-x-0 z-20 px-4 pt-[max(12px,env(safe-area-inset-top))] pb-6 bg-gradient-to-b from-black/60 to-transparent pointer-events-none">
          <div className="flex items-center justify-between pointer-events-auto">
            <div className="display text-2xl font-extrabold">Scroll<span className="text-[var(--hot)]">Bite</span></div>
            <button onClick={() => setSheet({ type: 'hood' })} className="text-xs px-3 py-1.5 rounded-full bg-white/15 backdrop-blur"><MapPin size={13} className="inline -mt-0.5" /> {s.hood === 'All' ? 'All Philly' : s.hood} <ChevronDown size={13} className="inline -mt-0.5" /></button>
          </div>
          <div className="flex gap-2 mt-3 pointer-events-auto overflow-x-auto">
            {CATEGORIES.map(c => (
              <button key={c.id} onClick={() => set('cat', c.id)} className={`shrink-0 flex items-center gap-1.5 text-xs font-semibold pl-1 pr-3 py-1 rounded-full transition backdrop-blur ${s.cat === c.id ? 'bg-[var(--cream)] text-black' : 'bg-black/40 text-white/90'}`}><img src={PHOTO[CHIP[c.id]]} alt="" className="w-6 h-6 rounded-full object-cover" />{c.label}</button>
            ))}
          </div>
        </div>
        {feed.length === 0 ? (
          <div className="h-full grid place-items-center text-center px-10">
            <div><Utensils size={48} className="mx-auto mb-3 text-white/70" /><div className="display text-xl font-extrabold">Nothing in {s.hood} yet</div><p className="text-sm text-white/60 mt-1">No {s.cat} videos for this neighborhood.</p>
              <button onClick={() => set('hood', 'All')} className="mt-4 px-5 py-2.5 rounded-full bg-[var(--hot)] font-bold">Show all of Philly</button></div>
          </div>
        ) : (<>
          <div className="absolute right-2 top-1/2 -translate-y-1/2 z-20 flex flex-col gap-1.5 pointer-events-none">
            {feed.map((d, i) => <span key={d.id} className={`w-1 rounded-full transition-all ${i === idx ? 'h-5 bg-white' : 'h-1.5 bg-white/40'}`} />)}
          </div>
          <main ref={feedRef} className="feed">
            {feed.map((f, i) => <div key={f.id} data-i={i}><Card f={f} active={i === idx && !rest && tab === 'home'} /></div>)}
          </main>
        </>)}
      </>)}
      {tab === 'explore' && <Explore />}
      {tab === 'create' && <Create />}
      {tab === 'friends' && <Friends />}
      {tab === 'me' && <Me />}

      <nav className="absolute bottom-0 inset-x-0 z-20 grid grid-cols-5 items-center bg-black/95 border-t border-white/10 pb-[env(safe-area-inset-bottom)]" style={{ height: 'var(--navh)' }}>
        {TABS.map(([id, label, Ic]) => id === 'create' ? (
          <button key={id} onClick={() => go('create')} aria-label="post a video" className="mx-auto w-12 h-9 rounded-xl grid place-items-center text-2xl font-extrabold" style={{ background: tab === 'create' ? 'var(--cream)' : 'linear-gradient(90deg, #ff5a2c, #ffb627)', color: tab === 'create' ? '#000' : '#fff' }}><Ic size={26} strokeWidth={3} /></button>
        ) : (
          <button key={id} onClick={() => go(id)} className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold h-full ${tab === id ? 'text-white' : 'text-white/45'}`}><Ic size={22} strokeWidth={tab === id ? 2.6 : 2} />{label}</button>
        ))}
      </nav>

      {rest && <Restaurant r={byId[rest]} />}
      {rest && swipe && <Swipe r={byId[rest]} />}
      <Sheets />
      {toast && <div className="absolute z-[60] left-1/2 -translate-x-1/2 top-24 px-4 py-2 rounded-full bg-white text-black text-sm font-semibold shadow-xl slideup max-w-[90%] text-center">{toast}</div>}
    </div>
  )
}

export default function App() { return <Provider><Shell /></Provider> }
