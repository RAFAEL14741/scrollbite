import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Heart, Bookmark, Share2, MessageCircle, VolumeX, Volume2, MapPin, ChevronDown, BadgeCheck, Utensils, Search, User, Clock, Tag, UtensilsCrossed, ShoppingCart, SlidersHorizontal, Clapperboard, Compass, Bell, Play, Plus } from 'lucide-react'
import DishArt from './DishArt'
import Discover from './Discover'
import Restaurant from './RestaurantPage' // OWNER MODE: config-driven renderer (old look = default config)
import OwnerMode from './OwnerMode' // OWNER MODE
import Swipe from './Swipe'
import Sheets from './Sheets'
import Create from './Create'
import Profile from './Profile'
import Saved from './Saved'
import Activity, { useActivityFeed } from './Activity'
import Onboarding from './Onboarding'
import { Provider, useApp } from './store'
import { byId, MILES, dealFor } from './api'
import { Logo, Rating } from './ui'
import { CLIPS } from './videos'
import { PHOTO } from './photos'
import { openState, priceTag } from './hours'
import { buzz, reduced } from './fx'
import { usePull, PullIndicator } from './pull'

function Action({ children, label, onClick, pop, aria }) {
  return (
    <button onClick={onClick} aria-label={aria || (typeof label === 'string' ? label : undefined)} className="flex flex-col items-center gap-1 w-12">
      <span className={`grid place-items-center w-12 h-12 rounded-full bg-black/45 ${pop ? 'pop' : ''}`}>{children}</span>
      <span className="text-mini font-semibold text-white tabular-nums">{label}</span>
    </button>
  )
}

function Card({ f, active, first }) {
  const { s, set, toggle, say, setSheet, openRestaurant, dishesFor, addToCart, now, rating } = useApp()
  const r = byId[f.placeId]
  const dishes = dishesFor(f)
  const [di, setDi] = useState(0)
  const it = dishes[Math.min(di, dishes.length - 1)]
  const vref = useRef(null), media = useRef(null)
  const down = useRef(null), lastTap = useRef(null)
  const [burst, setBurst] = useState(0)
  const [muted, setMuted] = useState(true)
  const liked = !!s.liked[f.id], saved = !!s.saved[f.id]
  // A real clip for this dish (src/videos/<dishId>.mp4) wins; an uploaded post video plays on its first dish.
  const clip = CLIPS[it.id], upload = f.video && di === 0 ? f.video : null
  const vsrc = upload || clip?.url || null, hasAudio = !!upload || !!clip?.audio
  // iOS only autoplays inline video that is muted before play() is called. Only the active (on-screen) card plays.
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
  const mi = MILES[r.id]
  const deal = dealFor(r.id, s)
  const st = openState(r.id, now)
  const open = () => openRestaurant(f.placeId, { dish: it.id, from: media.current })
  const saveForLater = () => { if (!saved) toggle('saved', f.id); buzz(6); say(`Closed now. Saved, ${book ? 'book' : 'order'} after ${st.opens}`) }

  return (
    <section className="reel" data-active={active || undefined} style={{ touchAction: 'pan-y' }} onPointerDown={onDown} onPointerUp={onUp} onPointerCancel={() => { down.current = null }}>
      <div ref={media} data-media className="absolute inset-0 overflow-hidden">
        <div key={it.id} className="absolute inset-0 dishin">
          {vsrc
            ? <video ref={vref} src={vsrc} poster={PHOTO[it.id]} className="absolute inset-0 w-full h-full object-cover bg-black" loop muted playsInline preload={active ? 'auto' : 'metadata'} />
            : <DishArt iid={it.id} active={active} />}
        </div>
      </div>
      <div className="absolute inset-0 scrim" />
      {clip && <span className="absolute right-3 top-[72px] z-10 inline-flex items-center gap-1 rounded-full bg-black/45 px-2.5 h-6 text-mini font-bold tracking-wide pointer-events-none"><Play size={10} fill="currentColor" /> VIDEO</span>}
      {f.lost && di === 0 && <div className="absolute left-4 right-4 top-[72px] z-10 rounded-md bg-black/70 px-4 py-3 text-cap leading-snug pointer-events-none"><b className="block">Video not saved</b><span className="text-white/75">Uploads only last until the page reloads. Showing the dish photo instead.</span></div>}
      {burst > 0 && <div key={burst} className="bigheart absolute left-1/2 top-1/2 -ml-14 -mt-14 pointer-events-none"><svg viewBox="0 0 24 24" className="w-28 h-28" fill="#FF5A2C"><path d="M12 21s-8-5.2-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.8-8 11-8 11z" /></svg></div>}

      {active && first && !s.coachSeen && dishes.length > 1 && (
        <div className="absolute left-1/2 top-[36%] -translate-x-1/2 z-10 w-56 rounded-md bg-black/70 px-4 py-4 text-center pointer-events-none fadein">
          <div className="flex justify-center gap-1.5 mb-2" aria-hidden>{dishes.slice(0, 4).map((d, k) => <span key={d.id} className={`h-1 rounded-full ${k === 0 ? 'w-5 bg-white' : 'w-2 bg-white/40'}`} />)}</div>
          <p className="text-ui font-semibold leading-snug">Swipe left to see more dishes from this place</p>
        </div>)}

      <div className="absolute right-3 bottom-[188px] flex flex-col gap-3">
        <Action label={(f.likes || 0) + (liked ? 1 : 0)} aria="like" onClick={like} pop={liked}><Heart size={26} strokeWidth={2} fill={liked ? '#FF5A2C' : 'none'} color={liked ? '#FF5A2C' : '#fff'} /></Action>
        <Action label="Reviews" aria="reviews" onClick={() => setSheet({ type: 'comments', f })}><MessageCircle size={25} strokeWidth={2} color="#fff" /></Action>
        <Action label={saved ? 'Saved' : 'Save'} aria="save video" onClick={() => { toggle('saved', f.id); buzz(6); say(saved ? 'Removed from saved' : 'Saved to your Saved tab') }} pop={saved}><Bookmark size={25} strokeWidth={2} fill={saved ? '#F6ECDC' : 'none'} color={saved ? '#F6ECDC' : '#fff'} /></Action>
        <Action label="Share" aria="share" onClick={() => setSheet({ type: 'share', text: `Send ${it.name} from ${r.name} to a friend` })}><Share2 size={24} strokeWidth={2} color="#fff" /></Action>
      </div>

      <div className="absolute left-0 right-0 bottom-0 px-4 pb-3 pointer-events-none [&_button]:pointer-events-auto">
        <div className="pr-16">
          <div className="text-cap text-white/80 flex items-center gap-2 h-6">
            <span className="font-semibold">{f.by}</span>
            {f.by !== '@you' && <button onClick={() => { toggle('follows', f.by); say(s.follows[f.by] ? 'Unfollowed' : `Following ${f.by}`) }} className="h-10 -my-2 px-1 font-semibold text-white underline underline-offset-4 decoration-white/30">{s.follows[f.by] ? 'Following' : 'Follow'}</button>}
            {f.verified && <span className="text-mini font-semibold text-white/70 inline-flex items-center gap-1"><BadgeCheck size={12} /> Ordered here</span>}
          </div>
          <h2 key={it.id + 'n'} className="display text-t1 dishin mt-0.5">{it.name}</h2>
          <p className="text-ui text-white/80 mt-1 line-clamp-1">{f.caption && di === 0 ? f.caption : it.desc}</p>
          <div className="mt-2 flex items-center gap-2 text-cap text-white/85 whitespace-nowrap">
            <Rating v={rating(r.id)} />
            <span aria-hidden className="text-white/40">·</span>
            <button onClick={open} className="font-semibold text-white min-h-10 -my-3 truncate">{r.name}</button>
            <span aria-hidden className="text-white/40">·</span>
            <span>{priceTag(r.id)}{mi ? ` · ${mi} mi` : ''}</span>
          </div>
        </div>
        <div className="mt-2.5 flex items-center gap-3 min-h-8 text-cap text-white/85">
          {st.label && <span data-testid="open-state" className="inline-flex items-center gap-1.5 whitespace-nowrap">{st.open && <span className="w-1.5 h-1.5 rounded-full bg-open" aria-hidden />}{st.open ? st.label : 'Closed now'}</span>}
          {deal && <span className="feedchip chip !bg-black/45 !text-white"><Tag size={13} className="text-accent" /> {deal.label}</span>}
          {vsrc && hasAudio && <button aria-label={muted ? 'unmute' : 'mute'} onClick={() => setMuted(m => !m)} className="ml-auto icon-btn">{muted ? <VolumeX size={18} /> : <Volume2 size={18} />}</button>}
        </div>
        <div className="mt-2 flex gap-2">
          <button onClick={open} className="btn btn-secondary !border-white/25 bg-black/45 text-white shrink-0"><UtensilsCrossed size={18} /> Menu</button>
          {st.open
            ? <button onClick={e => { fly(e.currentTarget); addToCart(f.placeId, it) }} className="btn btn-primary flex-1 !justify-between">
                <span className="inline-flex items-center gap-2"><Plus size={19} strokeWidth={2.6} /> {book ? 'Add booking' : 'Add to cart'}</span><span className="tabular-nums">${it.price}</span>
              </button>
            : <button onClick={saveForLater} aria-label={`Closed, opens ${st.opens}. Save for later`} className="btn btn-secondary flex-1 min-w-0 !justify-between !border-white/25 bg-black/45 text-white">
                <span className="inline-flex items-center gap-2"><Clock size={17} /> Opens {st.opens}</span><span className="inline-flex items-center gap-1.5 text-cap text-white/80"><Bookmark size={15} fill={saved ? 'currentColor' : 'none'} />{saved ? 'Saved' : 'Save'}</span>
              </button>}
        </div>
        <div className="mt-3 flex gap-1 h-[3px] pointer-events-none" data-testid="dish-dots" aria-hidden>{dishes.map((d, i) => <span key={d.id} className={`flex-1 rounded-full transition-opacity ${i === di ? 'bg-white' : 'bg-white/25'}`} />)}</div>
      </div>
    </section>
  )
}

// Always mounted so screen readers announce each message (aria-live needs a live region that already exists).
function Toast({ toast }) {
  const { setToast } = useApp()
  return (
    <div aria-live="polite" role="status" className="absolute z-[60] inset-x-0 top-[68px] flex justify-center px-6 pointer-events-none">
      {toast && <div key={toast.k} className={`toast max-w-full flex items-center gap-3 rounded-full bg-ink text-bg text-cap font-semibold ${toast.undo ? 'pl-4 pr-1.5 py-1.5 pointer-events-auto' : 'px-4 py-2.5 text-center'}`}>
        <span>{toast.m}</span>
        {toast.undo && <button onClick={() => toast.undo()} className="shrink-0 h-9 px-4 rounded-full bg-bg text-ink font-bold">Undo</button>}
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
    <div data-testid="splash" aria-hidden className={`fixed inset-0 z-[100] bg-bg grid place-items-center transition-opacity duration-200 ${phase === 'out' ? 'opacity-0 pointer-events-none' : ''}`}>
      <div className="flex flex-col items-center gap-4 splash-in"><Logo size={72} /><span className="display text-t1">ScrollBite</span></div>
      <span className="absolute bottom-[max(28px,env(safe-area-inset-bottom))] text-cap text-muted">Food videos from Philly</span>
    </div>)
}

function Nav({ tab, go }) {
  const { unread } = useActivityFeed()
  return (
    <nav style={{ viewTransitionName: 'nav', viewTransitionClass: 'layer', height: 'var(--navfull)' }} className="absolute bottom-0 inset-x-0 z-20 grid grid-cols-5 bg-bg border-t border-line pb-[env(safe-area-inset-bottom)]">
      {TABS.map(([id, label, Ic]) => {
        const on = tab === id
        return <button key={id} onClick={() => go(id)} aria-label={label} aria-current={on ? 'page' : undefined} className={`relative flex flex-col items-center justify-center gap-1 h-full text-mini font-semibold ${on ? 'text-ink' : 'text-muted'}`}>
          {on && <span data-testid="navdot" style={{ viewTransitionName: 'navdot', viewTransitionClass: 'layer' }} className="absolute top-[7px] w-1 h-1 rounded-full bg-accent" />}
          <Ic size={22} strokeWidth={on ? 2.2 : 1.8} />{label}
          {id === 'activity' && unread > 0 && !on && <span className="absolute top-3 left-1/2 ml-2 w-2 h-2 rounded-full bg-accent" aria-label={`${unread} new`} />}
        </button>
      })}
    </nav>)
}

function Shell() {
  const { s, set, tab, go, rest, swipe, creating, feed, setSheet, toast, say, cartCount, refresh } = useApp()
  const [idx, setIdx] = useState(0)
  const feedRef = useRef(null), tabRef = useRef(null)
  const scrolls = useRef({}), lastKey = useRef('')
  const covered = !!(rest || creating)
  useEffect(() => {
    const h = e => { if (tab !== 'feed' || covered) return; const el = feedRef.current; if (!el) return
      if (e.key === 'ArrowDown' || e.key === 'PageDown') { e.preventDefault(); el.scrollBy({ top: el.clientHeight, behavior: 'smooth' }) }
      if (e.key === 'ArrowUp' || e.key === 'PageUp') { e.preventDefault(); el.scrollBy({ top: -el.clientHeight, behavior: 'smooth' }) } }
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h)
  }, [tab, covered])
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
  // Each tab keeps its own scroll position.
  useLayoutEffect(() => { const sc = tabRef.current?.querySelector('.screen'); if (sc) sc.scrollTop = scrolls.current[tab] || 0 }, [tab])
  const remember = t => e => { if (e.target === feedRef.current || e.target.classList?.contains('screen')) scrolls.current[t] = e.target.scrollTop }

  if (!s.onboarded) return <div className="relative mx-auto max-w-[480px] h-full overflow-hidden bg-bg"><Onboarding /><Sheets /><Toast toast={toast} /></div>

  const filtersOn = s.diet.length > 0 || s.cat !== 'food'
  return (
    <div className="relative mx-auto max-w-[480px] h-full overflow-hidden bg-bg">
      <div ref={tabRef} data-page={'/' + tab} data-tab={tab} style={{ viewTransitionName: 'tab', viewTransitionClass: 'layer', height: 'calc(100% - var(--navfull))' }} className="absolute inset-x-0 top-0 bg-bg" onScrollCapture={remember(tab)} inert={covered || undefined}>
        {tab === 'feed' && (<>
          <div className="absolute top-0 inset-x-0 z-20 px-3 pt-[max(12px,env(safe-area-inset-top))] flex items-center justify-between pointer-events-none">
            <button onClick={() => setSheet({ type: 'hood' })} aria-label="change area" className="pointer-events-auto h-10 pl-3 pr-3.5 rounded-full bg-black/45 flex items-center gap-1.5 text-ui font-semibold text-white">
              <MapPin size={16} />{s.hood === 'All' ? 'All Philly' : s.hood}<ChevronDown size={15} className="text-white/70" />
            </button>
            <div className="flex items-center gap-2 pointer-events-auto">
              <button onClick={() => setSheet({ type: 'filters' })} aria-label="filters" className="icon-btn relative"><SlidersHorizontal size={19} />{filtersOn && <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-accent" />}</button>
              <button onClick={() => go('discover')} aria-label="search" className="icon-btn"><Search size={19} /></button>
              <button onClick={() => setSheet({ type: 'cart' })} aria-label="cart" className="icon-btn relative"><ShoppingCart size={19} />{cartCount > 0 && <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-accent text-bg text-mini font-extrabold grid place-items-center">{cartCount}</span>}</button>
            </div>
          </div>
          <PullIndicator pull={pull} busy={busy} drag={drag} top="calc(max(12px, env(safe-area-inset-top)) + 52px)" />
          {feed.length === 0 ? (
            <div className="h-full grid place-items-center text-center px-10">
              <div><span className="mx-auto w-14 h-14 rounded-full bg-surface grid place-items-center"><Utensils size={24} className="text-muted" /></span><div className="display text-t3 mt-3">Nothing here yet</div><p className="text-cap text-muted mt-1">No {s.cat} videos match your area or diet filters.</p>
                <button onClick={() => { set('hood', 'All'); set('diet', []) }} className="btn btn-primary mt-5">Clear filters</button></div>
            </div>
          ) : (<>
            <div className="absolute right-1 top-1/2 -translate-y-1/2 z-20 flex flex-col gap-1.5 pointer-events-none" aria-hidden>
              {feed.map((d, i) => <span key={d.id} className={`w-[3px] rounded-full ${i === idx ? 'h-4 bg-white' : 'h-1.5 bg-white/35'}`} />)}
            </div>
            {feed.length > 1 && idx < feed.length - 1 && !covered && <button aria-label="next video" onClick={() => feedRef.current?.scrollBy({ top: feedRef.current.clientHeight, behavior: 'smooth' })} className="absolute left-3 top-[42%] z-30 icon-btn"><ChevronDown size={20} /></button>}
            <main ref={feedRef} className="feed" style={{ transform: pull ? `translateY(${pull * 0.6}px)` : undefined, transition: drag ? 'none' : 'transform .36s var(--ease-app)' }}>
              {feed.map((f, i) => <div key={f.id} data-i={i}><Card f={f} first={i === 0} active={i === idx && !covered && tab === 'feed'} /></div>)}
            </main>
          </>)}
        </>)}
        {tab === 'discover' && <Discover />}
        {tab === 'saved' && <Saved />}
        {tab === 'activity' && <Activity />}
        {tab === 'profile' && <Profile />}
      </div>

      <Nav tab={tab} go={go} />

      {rest && <Restaurant r={byId[rest]} />}
      {rest && swipe && <Swipe r={byId[rest]} />}
      {creating && <Create />}
      <OwnerMode />{/* OWNER MODE */}
      <Sheets />
      <Toast toast={toast} />
    </div>
  )
}

function fly(btn) {
  try {
    if (reduced()) return
    const c = document.querySelector('[aria-label=cart]'); if (!btn || !c) return
    const b = btn.getBoundingClientRect(), t = c.getBoundingClientRect()
    const d = document.createElement('div')
    d.style.cssText = `position:fixed;z-index:90;left:${b.left + b.width / 2 - 8}px;top:${b.top + b.height / 2 - 8}px;width:16px;height:16px;border-radius:50%;background:#FF5A2C;pointer-events:none`
    document.body.appendChild(d)
    const dx = t.left + t.width / 2 - (b.left + b.width / 2), dy = t.top + t.height / 2 - (b.top + b.height / 2)
    const an = d.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `translate(${dx * .5}px,${dy * .5 - 50}px) scale(1.1)`, opacity: 1, offset: .45 }, { transform: `translate(${dx}px,${dy}px) scale(.35)`, opacity: .3 }], { duration: 560, easing: 'cubic-bezier(.5,0,.3,1)' })
    an.onfinish = () => d.remove()
  } catch { /* no-op */ }
}
export default function App() { return <Provider><Shell /><Splash /></Provider> }
