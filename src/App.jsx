import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Heart, Bookmark, Share2, MessageCircle, VolumeX, Volume2, MapPin, ChevronDown, Star, BadgeCheck, Utensils, Search, User, Clock, Tag, Store, ChevronsLeft, UtensilsCrossed, ShoppingBasket, ShoppingCart, SlidersHorizontal, Clapperboard, Compass, Bell, Play } from 'lucide-react'
import DishArt from './DishArt'
import Discover from './Discover'
import Friends from './Friends'
import Restaurant from './Restaurant'
import Swipe from './Swipe'
import Sheets from './Sheets'
import Create from './Create'
import Profile from './Profile'
import Saved from './Saved'
import Activity from './Activity'
import Onboarding from './Onboarding'
import { Provider, useApp } from './store'
import { byId } from './data'
import { ETA, MILES, dealFor } from './meta'
import { DemoNote, Logo } from './ui'
import { CLIPS } from './videos'
import { PHOTO } from './photos'
import { openState, priceTag } from './hours'
import { buzz, reduced } from './fx'
import { usePull, PullIndicator } from './pull'

const Icon = {
  heart: on => <Heart size={30} strokeWidth={2} fill={on ? '#ff3b5c' : 'none'} color={on ? '#ff3b5c' : '#fff'} />,
  save: on => <Bookmark size={30} strokeWidth={2} fill={on ? '#ffb627' : 'none'} color={on ? '#ffb627' : '#fff'} />,
  share: () => <Share2 size={28} strokeWidth={2} color="#fff" />,
  chat: () => <MessageCircle size={29} strokeWidth={2} color="#fff" />,
}

function Action({ children, label, onClick, pop, aria }) {
  return (
    <button onClick={onClick} aria-label={aria || (typeof label === 'string' ? label : undefined)} className="flex flex-col items-center gap-1 active:scale-90 transition">
      <span className={`grid place-items-center w-12 h-12 rounded-full bg-black/35 backdrop-blur ${pop ? 'pop' : ''}`}>{children}</span>
      <span className="text-[11px] font-semibold text-white/90">{label}</span>
    </button>
  )
}

function Chip({ children, cls = '' }) { return <span className={`feedchip inline-flex items-center gap-1 text-[13px] font-bold px-2.5 py-1 rounded-full backdrop-blur whitespace-nowrap ${cls}`}>{children}</span> }

function Card({ f, active, first }) {
  const { s, set, toggle, say, setSheet, openRestaurant, dishesFor, addToCart, now, rating } = useApp()
  const r = byId[f.placeId]
  const dishes = dishesFor(f)
  const [di, setDi] = useState(0)
  const it = dishes[Math.min(di, dishes.length - 1)]
  const vref = useRef(null)
  const down = useRef(null), lastTap = useRef(null)
  const [burst, setBurst] = useState(0)
  const [muted, setMuted] = useState(true)
  const liked = !!s.liked[f.id], saved = !!s.saved[f.id]
  // A real clip for this dish (src/videos/<dishId>.mp4) wins; an uploaded post video plays on its first dish.
  const clip = CLIPS[it.id], upload = f.video && di === 0 ? f.video : null
  const vsrc = upload || clip?.url || null, hasAudio = !!upload || !!clip?.audio
  // iOS only autoplays inline video that is muted before play() is called. Only the active card plays.
  useEffect(() => { const v = vref.current; if (!v) return; if (active) { v.muted = muted; v.play().catch(() => {}) } else v.pause() }, [active, vsrc]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (vref.current) vref.current.muted = muted }, [muted])
  useEffect(() => { if (!(active && first && !s.coachSeen)) return; const t = setTimeout(() => set('coachSeen', true), 4200); return () => clearTimeout(t) }, [active, first, s.coachSeen]) // eslint-disable-line react-hooks/exhaustive-deps
  const like = () => { if (!liked) { setBurst(b => b + 1); buzz(8) } toggle('liked', f.id) }
  const go = d => { const n = di + d; if (n < 0) return; if (n >= dishes.length) { say('That is the whole menu. Tap Menu to see it all'); return } setDi(n); set('coachSeen', true) }
  const onDown = e => { if (e.target.closest('button,a,input')) { down.current = null; return } down.current = [e.clientX, e.clientY] }
  const onUp = e => {
    const d = down.current; down.current = null; if (!d) return
    const dx = e.clientX - d[0], dy = e.clientY - d[1]
    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.4) { lastTap.current = null; go(dx < 0 ? 1 : -1); return }
    if (Math.abs(dx) > 12 || Math.abs(dy) > 12) return
    // Double tap = like (timed by hand: dblclick is unreliable on iOS Safari).
    const t = performance.now(), prev = lastTap.current
    if (prev && t - prev.t < 320 && Math.hypot(e.clientX - prev.x, e.clientY - prev.y) < 40) { lastTap.current = null; if (liked) { setBurst(b => b + 1); buzz(6) } else like() }
    else lastTap.current = { t, x: e.clientX, y: e.clientY }
  }
  const book = r.cta === 'Book'
  const eta = ETA[r.id], mi = MILES[r.id]
  const deal = dealFor(r.id, s)
  const st = openState(r.id, now)
  const saveForLater = () => { if (!saved) toggle('saved', f.id); buzz(6); say(`Closed now. Saved, ${book ? 'book' : 'order'} after ${st.opens}`) }

  return (
    <section className="card" style={{ touchAction: 'pan-y' }} onPointerDown={onDown} onPointerUp={onUp} onPointerCancel={() => { down.current = null }}>
      <div key={it.id} className="absolute inset-0 dishin">
        {vsrc
          ? <video ref={vref} src={vsrc} poster={PHOTO[it.id]} className="absolute inset-0 w-full h-full object-cover bg-black" loop muted playsInline preload={active ? 'auto' : 'metadata'} />
          : <DishArt iid={it.id} active={active} />}
      </div>
      <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/35 to-black/55 pointer-events-none" />
      {clip && <span className="absolute right-3 top-[76px] z-10 inline-flex items-center gap-1 rounded-full bg-black/55 backdrop-blur px-2.5 py-1 text-[11px] font-bold tracking-wide pointer-events-none"><Play size={10} fill="currentColor" /> VIDEO</span>}
      {f.lost && di === 0 && <div className="absolute left-4 right-4 top-[96px] z-10 rounded-[14px] bg-black/70 backdrop-blur px-4 py-3 text-[13px] leading-snug pointer-events-none"><b className="block">Video not saved in this demo</b><span className="text-white/75">Uploads only last until the page reloads. Showing the dish photo instead.</span></div>}
      {burst > 0 && <div key={burst} className="bigheart absolute left-1/2 top-1/2 -ml-14 -mt-14 pointer-events-none"><svg viewBox="0 0 24 24" className="w-28 h-28" fill="#ff3b5c"><path d="M12 21s-8-5.2-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.8-8 11-8 11z" /></svg></div>}

      {active && first && !s.coachSeen && dishes.length > 1 && (
        <div className="absolute left-1/2 top-[38%] -translate-x-1/2 z-10 w-60 rounded-[20px] bg-black/55 backdrop-blur-md px-5 py-5 text-center pointer-events-none fadein">
          <ChevronsLeft size={44} className="mx-auto text-white/90" /><p className="mt-2 font-semibold leading-snug">Swipe left to see more dishes from this place</p>
        </div>)}

      <div className="absolute right-3 bottom-[200px] flex flex-col gap-3.5">
        <Action label={(f.likes || 0) + (liked ? 1 : 0)} aria="like" onClick={like} pop={liked}>{Icon.heart(liked)}</Action>
        <Action label="Reviews" aria="reviews" onClick={() => setSheet({ type: 'comments', f })}>{Icon.chat()}</Action>
        <Action label={saved ? 'Saved' : 'Save'} aria="save video" onClick={() => { toggle('saved', f.id); buzz(6); say(saved ? 'Removed from saved' : 'Saved to your Saved tab') }} pop={saved}>{Icon.save(saved)}</Action>
        <Action label="Share" aria="share" onClick={() => setSheet({ type: 'share', text: `Send ${it.name} from ${r.name} to a friend` })}>{Icon.share()}</Action>
      </div>

      <div className="absolute left-0 right-16 bottom-0 px-4 pb-3">
        <div className="text-[13px] text-white/80 mb-1 flex items-center gap-2 h-6">
          <span>{f.by}</span>
          {f.by !== '@you' && <button onClick={() => { toggle('follows', f.by); say(s.follows[f.by] ? 'Unfollowed' : `Following ${f.by}`) }} className="h-10 -my-2 px-1 flex items-center"><span className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${s.follows[f.by] ? 'bg-white/20' : 'bg-white text-black'}`}>{s.follows[f.by] ? 'Following' : '+ Follow'}</span></button>}
          {f.verified && <span className="text-[10px] font-bold text-emerald-400"><BadgeCheck size={12} className="inline -mt-0.5" /> ORDERED HERE</span>}
        </div>
        <h2 key={it.id + 'n'} className="display text-[32px] leading-[1.04] font-extrabold dishin">{it.name}</h2>
        <p className="text-[14px] text-white/85 mt-1 line-clamp-2">{f.caption && di === 0 ? f.caption : it.desc}</p>
        <div className="mt-2 flex items-center gap-1.5 flex-wrap text-[14px]">
          <button onClick={() => openRestaurant(f.placeId)} className="inline-flex items-center gap-1.5 font-semibold min-h-10 -my-2"><Store size={16} />{r.name}</button>
          <span className="text-white/75">· {priceTag(r.id)}{mi ? ` · ${mi} mi` : ''}</span>
          <DemoNote cls="!text-white/60 ml-1">· Demo data</DemoNote>
        </div>
        <div className="mt-2 flex items-center gap-2 min-w-0">
          <Chip cls="bg-white/15"><Star size={12} fill="var(--gold)" color="var(--gold)" /> {rating(r.id).toFixed(1)}</Chip>
          {deal ? <Chip cls="bg-emerald-600"><Tag size={12} /> {deal.label}</Chip> : eta ? <Chip cls="bg-white/15"><Clock size={12} /> {eta} min</Chip> : null}
          {st.label && <span data-testid="open-state" className={`inline-flex items-center gap-1.5 text-[13px] font-semibold whitespace-nowrap truncate ${st.open ? (st.soon ? 'text-amber-300' : 'text-white/85') : 'text-white/70'}`}><span className={`w-2 h-2 rounded-full shrink-0 ${st.open ? (st.soon ? 'bg-amber-400' : 'bg-emerald-400') : 'bg-red-400'}`} />{st.open ? st.label : 'Closed now'}</span>}
          {vsrc && hasAudio && <button aria-label={muted ? 'unmute' : 'mute'} onClick={() => setMuted(m => !m)} className="ml-auto shrink-0 w-10 h-10 rounded-full bg-black/40 grid place-items-center">{muted ? <VolumeX size={18} /> : <Volume2 size={18} />}</button>}
        </div>
        <div className="mt-3 flex gap-2">
          <button onClick={() => openRestaurant(f.placeId)} className="shrink-0 flex items-center gap-2 rounded-[14px] px-4 py-3.5 font-bold border border-white/40 bg-black/25 backdrop-blur"><UtensilsCrossed size={18} /> Menu</button>
          {st.open
            ? <button onClick={e => { fly(e.currentTarget); addToCart(f.placeId, it) }} className="flex-1 flex items-center justify-between gap-3 rounded-[14px] pl-4 pr-5 py-3.5 font-extrabold display text-[17px] text-white bg-[var(--hot)]">
                <span className="inline-flex items-center gap-2 whitespace-nowrap"><ShoppingBasket size={19} /> {book ? 'Add booking' : 'Add to cart'}</span><span className="whitespace-nowrap">${it.price}</span>
              </button>
            : <button onClick={saveForLater} aria-label={`Closed, opens ${st.opens}. Save for later`} className="flex-1 min-w-0 flex items-center justify-between gap-1.5 rounded-[14px] pl-3 pr-2.5 py-3.5 font-extrabold display text-[16px] text-white/80 bg-white/[.12] border border-white/15 backdrop-blur">
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap"><Clock size={17} /> Opens {st.opens}</span><span className={`shrink-0 w-8 h-8 -my-1 rounded-full grid place-items-center ${saved ? 'bg-[#ffb627] text-black' : 'bg-white/15'}`}><Bookmark size={15} fill={saved ? 'currentColor' : 'none'} /></span>
              </button>}
        </div>
        <div className="mt-3 flex gap-1 h-1 pointer-events-none" aria-hidden>{dishes.map((d, i) => <span key={d.id} className={`flex-1 rounded-full ${i === di ? 'bg-white' : i < di ? 'bg-white/70' : 'bg-white/30'}`} />)}</div>
      </div>
    </section>
  )
}

// Always mounted so screen readers announce each message (aria-live needs a live region that already exists).
function Toast({ toast }) {
  const { setToast } = useApp()
  return (
    <div aria-live="polite" role="status" className="absolute z-[60] inset-x-0 top-24 flex justify-center px-6 pointer-events-none">
      {toast && <div key={toast.k} className={`toast max-w-full flex items-center gap-3 rounded-full bg-white text-black text-sm font-semibold shadow-xl ${toast.undo ? 'pl-4 pr-1.5 py-1.5 pointer-events-auto' : 'px-4 py-2 text-center'}`}>
        <span>{toast.m}</span>
        {toast.undo && <button onClick={() => toast.undo()} className="shrink-0 min-h-10 px-4 rounded-full bg-[#2a221d] text-white font-bold">Undo</button>}
        {toast.undo && <button onClick={() => setToast(null)} aria-label="Dismiss" className="sr-only">Dismiss</button>}
      </div>}
    </div>)
}

const TABS = [['feed', 'Feed', Clapperboard], ['saved', 'Saved', Bookmark], ['discover', 'Discover', Compass], ['activity', 'Activity', Bell], ['profile', 'Profile', User]]

function Splash() {
  const [phase, setPhase] = useState(() => (reduced() ? 'gone' : 'in'))
  useEffect(() => {
    if (phase === 'gone') return
    const a = setTimeout(() => setPhase('out'), 900), b = setTimeout(() => setPhase('gone'), 1150)
    return () => { clearTimeout(a); clearTimeout(b) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  if (phase === 'gone') return null
  return (
    <div data-testid="splash" aria-hidden className={`fixed inset-0 z-[100] bg-[#0d0b09] grid place-items-center transition-opacity duration-200 ${phase === 'out' ? 'opacity-0 pointer-events-none' : ''}`}>
      <div className="flex flex-col items-center gap-4 splash-in"><Logo size={76} /><span className="display text-[30px] font-extrabold text-[var(--cream)] tracking-tight">ScrollBite</span></div>
      <span className="absolute bottom-[max(28px,env(safe-area-inset-bottom))] text-[12px] text-white/40">Demo app · Philadelphia</span>
    </div>)
}

function Shell() {
  const { s, set, tab, go, rest, swipe, feed, setSheet, toast, say, cartCount, refresh } = useApp()
  const [idx, setIdx] = useState(0)
  const feedRef = useRef(null), liteRef = useRef(null)
  const scrolls = useRef({}), lastKey = useRef('')
  useEffect(() => {
    const h = e => { if (tab !== 'feed' || rest) return; const el = feedRef.current; if (!el) return
      if (e.key === 'ArrowDown' || e.key === 'PageDown') { e.preventDefault(); el.scrollBy({ top: el.clientHeight, behavior: 'smooth' }) }
      if (e.key === 'ArrowUp' || e.key === 'PageUp') { e.preventDefault(); el.scrollBy({ top: -el.clientHeight, behavior: 'smooth' }) } }
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h)
  }, [tab, rest])
  const key = feed.map(f => f.id).join(',')
  const { pull, busy, drag } = usePull(feedRef, () => { refresh(); say('Feed refreshed') }, tab === 'feed' && s.onboarded)

  useEffect(() => {
    const el = feedRef.current
    if (!el) return
    const io = new IntersectionObserver(es => es.forEach(e => e.isIntersecting && setIdx(+e.target.dataset.i)), { root: el, threshold: 0.6 })
    el.querySelectorAll('[data-i]').forEach(n => io.observe(n))
    // Coming back to the feed: same spot. New content (filters, refresh): back to the top.
    const top = lastKey.current === key ? scrolls.current.feed || 0 : 0
    lastKey.current = key
    el.scrollTo({ top }); setIdx(Math.round(top / (el.clientHeight || 1)))
    return () => io.disconnect()
  }, [tab, key, s.onboarded])
  // Each light tab keeps its own scroll position.
  useLayoutEffect(() => { const sc = liteRef.current?.querySelector('.screen'); if (sc) sc.scrollTop = scrolls.current[tab] || 0 }, [tab])
  const remember = t => e => { if (e.target === feedRef.current || e.target.classList?.contains('screen')) scrolls.current[t] = e.target.scrollTop }

  if (!s.onboarded) return <div className="relative mx-auto max-w-[480px] h-full lite overflow-hidden"><Onboarding /><Sheets /><Toast toast={toast} /></div>

  const light = tab !== 'feed'
  const filtersOn = s.diet.length > 0
  return (
    <div className={`relative mx-auto max-w-[480px] h-full overflow-hidden ${light ? 'bg-[#f5f1ea]' : 'bg-black'}`}>
      {tab === 'feed' && (<>
        <div className="absolute top-0 inset-x-0 z-20 px-4 pt-[max(12px,env(safe-area-inset-top))] pb-8 bg-gradient-to-b from-black/65 to-transparent pointer-events-none">
          <div className="flex items-center justify-between pointer-events-auto">
            <button onClick={() => setSheet({ type: 'hood' })} aria-label="change area" className="flex items-center gap-2 text-left">
              <MapPin size={24} strokeWidth={1.8} />
              <span><span className="block text-[12px] text-white/70 leading-none">Delivering to</span><span className="block font-bold text-[17px] leading-tight">{s.hood === 'All' ? 'All Philly' : s.hood} <ChevronDown size={14} className="inline -mt-0.5" /></span></span>
            </button>
            <div className="flex items-center gap-1.5">
              <button onClick={() => setSheet({ type: 'filters' })} aria-label="filters" className="relative w-10 h-10 grid place-items-center"><SlidersHorizontal size={24} />{filtersOn && <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-[var(--hot)]" />}</button>
              <button onClick={() => go('discover')} aria-label="search" className="w-10 h-10 grid place-items-center"><Search size={25} /></button>
              <button onClick={() => setSheet({ type: 'cart' })} aria-label="cart" className="relative w-10 h-10 grid place-items-center"><ShoppingCart size={24} />{cartCount > 0 && <span key={cartCount} className="bump absolute top-0 right-0 min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--hot)] text-[11px] font-extrabold grid place-items-center">{cartCount}</span>}</button>
            </div>
          </div>
        </div>
        <PullIndicator pull={pull} busy={busy} drag={drag} top="calc(max(12px, env(safe-area-inset-top)) + 56px)" />
        {feed.length === 0 ? (
          <div className="h-full grid place-items-center text-center px-10">
            <div><Utensils size={48} className="mx-auto mb-3 text-white/70" /><div className="display text-xl font-extrabold">Nothing here yet</div><p className="text-sm text-white/60 mt-1">No {s.cat} videos match your area or diet filters.</p>
              <button onClick={() => { set('hood', 'All'); set('diet', []) }} className="mt-4 px-5 py-2.5 rounded-full bg-[var(--hot)] font-bold">Clear filters</button></div>
          </div>
        ) : (<>
          <div className="absolute right-1.5 top-1/2 -translate-y-1/2 z-20 flex flex-col gap-1.5 pointer-events-none">
            {feed.map((d, i) => <span key={d.id} className={`w-1 rounded-full transition-all ${i === idx ? 'h-5 bg-white' : 'h-1.5 bg-white/40'}`} />)}
          </div>
          {feed.length > 1 && idx < feed.length - 1 && tab === 'feed' && !rest && <button aria-label="next video" onClick={() => feedRef.current?.scrollBy({ top: feedRef.current.clientHeight, behavior: 'smooth' })} className="absolute left-3 top-[42%] z-30 w-9 h-9 rounded-full bg-black/45 backdrop-blur grid place-items-center text-white"><ChevronDown size={20} /></button>}
          <main ref={feedRef} className="feed" onScroll={remember('feed')} style={{ transform: pull ? `translateY(${pull * 0.6}px)` : undefined, transition: drag ? 'none' : 'transform .35s cubic-bezier(.2,.9,.25,1)' }}>
            {feed.map((f, i) => <div key={f.id} data-i={i}><Card f={f} first={i === 0} active={i === idx && !rest && tab === 'feed'} /></div>)}
          </main>
        </>)}
      </>)}
      {light && <div ref={liteRef} className="lite absolute inset-0" onScrollCapture={remember(tab)}>
        {tab === 'discover' && <Discover />}
        {tab === 'saved' && <Saved />}
        {tab === 'activity' && <Activity />}
        {tab === 'profile' && <Profile />}
        {tab === 'create' && <Create />}
        {tab === 'friends' && <Friends />}
      </div>}

      <nav className={`absolute bottom-0 inset-x-0 z-20 grid grid-cols-5 items-center border-t pb-[env(safe-area-inset-bottom)] ${light ? 'bg-white border-black/5 shadow-[0_-6px_20px_rgba(60,40,20,.06)]' : 'bg-black/95 border-white/10'}`} style={{ height: 'calc(var(--navh) + env(safe-area-inset-bottom))' }}>
        {TABS.map(([id, label, Ic]) => {
          const on = tab === id || (id === 'profile' && (tab === 'create')) || (id === 'activity' && tab === 'friends')
          return <button key={id} onClick={() => go(id)} aria-label={label} aria-current={on ? 'page' : undefined} className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold h-full ${on ? 'text-[var(--hot)]' : light ? 'text-[#8a7f75]' : 'text-white/55'}`}><Ic size={23} strokeWidth={on ? 2.4 : 1.9} className={on ? 'tabon' : ''} />{label}</button>
        })}
      </nav>

      {rest && <Restaurant r={byId[rest]} />}
      {rest && swipe && <Swipe r={byId[rest]} />}
      <Sheets />
      <Toast toast={toast} />
    </div>
  )
}

function fly(btn) {
  try {
    const c = document.querySelector('[aria-label=cart]'); if (!btn || !c) return
    const b = btn.getBoundingClientRect(), t = c.getBoundingClientRect()
    const d = document.createElement('div')
    d.style.cssText = `position:fixed;z-index:90;left:${b.left + b.width / 2 - 9}px;top:${b.top + b.height / 2 - 9}px;width:18px;height:18px;border-radius:50%;background:#ff6a1f;box-shadow:0 0 14px #ff6a1f;pointer-events:none`
    document.body.appendChild(d)
    const dx = t.left + t.width / 2 - 9 - (b.left + b.width / 2 - 9), dy = t.top + t.height / 2 - 9 - (b.top + b.height / 2 - 9)
    const an = d.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `translate(${dx * .5}px,${dy * .5 - 60}px) scale(1.3)`, opacity: 1, offset: .45 }, { transform: `translate(${dx}px,${dy}px) scale(.3)`, opacity: .2 }], { duration: 650, easing: 'cubic-bezier(.5,0,.3,1)' })
    an.onfinish = () => d.remove()
  } catch {}
}
export default function App() { return <Provider><Shell /><Splash /></Provider> }
