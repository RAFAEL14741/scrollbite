import { hasOpts, money } from './options'
import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Star, Bike, Heart, Bookmark, Share2, MessageCircle, VolumeX, Volume2, MapPin, ChevronDown, BadgeCheck, Utensils, Search, User, Clock, Tag, UtensilsCrossed, ShoppingCart, SlidersHorizontal, Clapperboard, Compass, Bell, Play, Plus, ShoppingBag, ChevronRight, Store } from 'lucide-react'
import DishArt from './DishArt'
import Discover from './Discover'
import Restaurant from './Restaurant'
import Swipe from './Swipe'
import Sheets from './Sheets'
import Create from './Create'
import Profile from './Profile'
import Saved from './Saved'
import Activity, { useActivityFeed } from './Activity'
import Bag, { bagTotal, bagLines } from './Bag'
import { friendsAt, Stack } from './Friends'
import EdgeBack from './Edge'
import Onboarding from './Onboarding'
import { Provider, useApp, useAct } from './store'
import { byId, MILES, ETA, dealFor, reviewsSync } from './api'
import { Logo, Rating, Thumb } from './ui'
import { CLIPS } from './videos'
import { PHOTO } from './photos'
import { openState, priceTag } from './hours'
import { buzz, reduced, flyToBag, heartAt, floatUp, success, impact } from './fx'
import { QuickAddView, usePeek, useLongPress, Peek } from './interact'
import { REACTIONS } from './store'
import { friendReactions } from './Friends'
import { usePull, PullIndicator } from './pull'

function Action({ children, label, onClick, pop, aria }) {
  return (
    <button onClick={onClick} aria-label={aria} className="flex flex-col items-center gap-0.5 w-12 min-h-[48px] justify-center">
      <span className={`grid place-items-center w-9 h-9 [&_svg]:drop-shadow-[0_1px_3px_rgb(0_0_0/.55)] ${pop ? 'pop' : ''}`}>{children}</span>
      {label !== '' && <span className="text-mini font-bold text-white tabular-nums drop-shadow-[0_1px_3px_rgb(0_0_0/.85)]">{label}</span>}
    </button>
  )
}

const reviewCount = id => reviewsSync(id).length
const RNAME = { '🔥': 'fire', '😋': 'yum', '🤤': 'drool', '💯': '100' }

// Feed cards do not subscribe to the app context: they re-render only when their own props change
// (ver = every piece of app state a card shows, built in Shell by cardVer). Scrolling re-renders 2 cards, not all.
const Card = memo(CardBody, (a, b) => a.f === b.f && a.active === b.active && a.first === b.first && a.ver === b.ver)
function CardBody({ f, active, first }) {
  const A = useAct(), { s, dishesFor, now, rating } = A.get()
  const { set, toggle, say, setSheet, openRestaurant, addToCart } = A
  const r = byId[f.placeId]
  const dishes = dishesFor(f)
  const [di, setDi] = useState(0)
  const it = dishes[Math.min(di, dishes.length - 1)]
  const vref = useRef(null), media = useRef(null)
  const down = useRef(null), lastTap = useRef(null), heartBtn = useRef(null)
  const [bar, setBar] = useState(false)
  const [muted, setMuted] = useState(true)
  const liked = !!s.liked[f.id], saved = !!s.saved[f.id]
  const frs = friendsAt(s, r.id)
  const mine = s.reactions[f.id], theirs = friendReactions(frs, f.id)
  // A real clip for this dish (src/videos/<dishId>.mp4) wins; an uploaded post video plays on its first dish.
  const clip = CLIPS[it.id], upload = f.video && di === 0 ? f.video : null
  const vsrc = upload || clip?.url || null, hasAudio = !!upload || !!clip?.audio
  // iOS only autoplays inline video that is muted before play() is called. Only the active (on-screen) card plays.
  useEffect(() => { const v = vref.current; if (!v) return; if (active) { v.muted = muted; v.play().catch(() => {}) } else v.pause() }, [active, vsrc]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (vref.current) vref.current.muted = muted }, [muted])
  useEffect(() => { if (!(active && first && !s.coachSeen)) return; const t = setTimeout(() => set('coachSeen', true), 4200); return () => clearTimeout(t) }, [active, first, s.coachSeen]) // eslint-disable-line react-hooks/exhaustive-deps
  const like = () => { if (!liked) buzz(8); toggle('liked', f.id) }
  // Long-press the heart (350ms) = reaction bar. A plain tap still just likes.
  const lp = useLongPress(() => { setBar(true); impact() }, 350)
  const pickReaction = e => { const on = mine !== e; A.react(f.id, e); if (on) { floatUp(e, heartBtn.current, 4); success(); if (!liked) toggle('liked', f.id) } setBar(false) }
  const peekDish = usePeek(f.placeId, it.id)
  const inBag = A.get().qtyOf(f.placeId, it.id)
  const go = d => { const n = di + d; if (n < 0) return; if (n >= dishes.length) { say('That is the whole menu. Tap Menu to see it all'); return } setDi(n); set('coachSeen', true) }
  const onDown = e => { if (e.target.closest('button,a,input')) { down.current = null; return } down.current = [e.clientX, e.clientY] }
  const onUp = e => {
    const d = down.current; down.current = null; if (!d) return
    const dx = e.clientX - d[0], dy = e.clientY - d[1]
    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.4) { lastTap.current = null; go(dx < 0 ? 1 : -1); return }
    if (Math.abs(dx) > 12 || Math.abs(dy) > 12) return
    // Double tap = like (timed by hand: dblclick is unreliable on iOS Safari).
    const t = performance.now(), prev = lastTap.current
    if (prev && t - prev.t < 320 && Math.hypot(e.clientX - prev.x, e.clientY - prev.y) < 40) { lastTap.current = null; heartAt(e.currentTarget, e.clientX, e.clientY); success(); if (!liked) toggle('liked', f.id) }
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



      {active && first && !s.coachSeen && dishes.length > 1 && (
        <div style={{ bottom: 'calc(244px + var(--bar, 0px))' }} className="absolute left-4 z-10 chip-m pointer-events-none fadein"><span className="swipehand mr-1" aria-hidden>👈</span>Swipe for more dishes</div>)}

      <div style={{ bottom: 'calc(232px + var(--bar, 0px))' }} className="absolute right-3 z-10 flex flex-col items-center gap-3 [@media(max-height:700px)]:gap-0">
        <div className="relative">
          <button ref={heartBtn} {...lp} onClick={like} aria-label="like" aria-pressed={liked} aria-haspopup="true" data-testid="like" className="relative flex flex-col items-center gap-0.5 w-12 min-h-[48px] justify-center" style={{ WebkitTouchCallout: 'none' }}>
            <span key={mine || 'h'} className={`grid place-items-center w-9 h-9 [&_svg]:drop-shadow-[0_1px_3px_rgb(0_0_0/.55)] ${liked ? 'pop' : ''}`}>{mine ? <span className="text-[27px] leading-none">{mine}</span> : <Heart size={27} strokeWidth={2} fill={liked ? '#D92B17' : 'none'} color={liked ? '#D92B17' : '#fff'} />}</span>
            <span className="text-mini font-bold text-white tabular-nums drop-shadow-[0_1px_3px_rgb(0_0_0/.85)]">{(f.likes || 0) + (liked ? 1 : 0)}</span>
            {theirs.length > 0 && <span data-testid="react-stack" aria-label={theirs.map(x => `${x.p.name} reacted ${x.e}`).join(', ')} className="absolute -left-1.5 top-0 flex">{theirs.slice(0, 2).map((x, k) => <span key={x.p.id} className="w-[18px] h-[18px] rounded-full bg-white grid place-items-center text-[11px] leading-none" style={{ marginLeft: k ? -6 : 0 }}>{x.e}</span>)}</span>}
          </button>
          {bar && <>
            <div className="fixed inset-0 z-30" onPointerDown={e => { e.stopPropagation(); setBar(false) }} aria-hidden />
            <div role="group" aria-label="Reactions" data-testid="react-bar" className="absolute z-40 right-0 bottom-full mb-1 flex items-center gap-0.5 p-1 rounded-full bg-[#140D09]" onPointerDown={e => e.stopPropagation()}>
              {REACTIONS.map((e, i) => <button key={e} onClick={() => pickReaction(e)} aria-label={`React ${RNAME[e]}`} aria-pressed={mine === e} data-testid={`react-${RNAME[e]}`} className={`react-in w-11 h-11 rounded-full grid place-items-center text-[26px] leading-none ${mine === e ? 'bg-white/20' : ''}`} style={{ animationDelay: `${i * 35}ms` }}>{e}</button>)}
            </div>
          </>}
        </div>
        <Action label={reviewCount(r.id)} aria="reviews" onClick={() => setSheet({ type: 'comments', f })}><MessageCircle size={26} strokeWidth={2} color="#fff" /></Action>
        <Action label={saved ? 'Saved' : ''} aria="save video" onClick={() => { toggle('saved', f.id); buzz(6); say(saved ? 'Removed from saved' : 'Saved to your Saved tab') }} pop={saved}><Bookmark size={26} strokeWidth={2} fill={saved ? '#fff' : 'none'} color="#fff" /></Action>
        <Action label="" aria="share" onClick={() => setSheet({ type: 'share', text: `Send ${it.name} from ${r.name} to a friend`, placeId: f.placeId, itemId: it.id })}><Share2 size={25} strokeWidth={2} color="#fff" /></Action>
        {vsrc && hasAudio && <Action label="" aria={muted ? 'unmute' : 'mute'} onClick={() => setMuted(m => !m)}>{muted ? <VolumeX size={24} color="#fff" /> : <Volume2 size={24} color="#fff" />}</Action>}
      </div>

      <div className="absolute left-0 right-0 bottom-0 px-4 pointer-events-none [&_button]:pointer-events-auto bar-lift">
        {frs.length > 0 && (
          <button onClick={() => setSheet({ type: 'friend', id: frs[0].id })} aria-label={`${frs.map(x => x.name).join(' and ')} go here`} data-testid="friend-strip" className="mb-1 inline-flex items-center gap-2 h-8 pl-1 pr-3 rounded-full bg-black/45 text-cap font-semibold text-white">
            <Stack people={frs} size="w-6 h-6 text-[11px]" /><span className="truncate">{frs.length === 1 ? `${frs[0].name} goes here` : `${frs[0].name} + ${frs.length - 1} go here`}</span>
          </button>)}
        <button onClick={open} aria-label={`Open ${r.name}`} className="flex items-center gap-2 max-w-full text-ui text-white min-h-11 -my-1.5">
          <span className="w-7 h-7 rounded-full bg-white text-ink grid place-items-center display text-[14px] shrink-0">{r.name[0]}</span>
          <span className="font-semibold truncate">{r.name}</span>
          <span className="inline-flex items-center gap-1 font-bold shrink-0"><Star size={13} className="text-[#FFB627]" fill="currentColor" aria-hidden />{rating(r.id).toFixed(1)}</span>
        </button>
        <h2 key={it.id + 'n'} className="display text-[30px] leading-[1.05] dishin text-white line-clamp-2 pointer-events-none">{it.name}</h2>
        {f.caption && di === 0 && <p className="text-ui text-white/90 mt-0.5 line-clamp-1 pointer-events-none">{f.caption}</p>}
        <div className="mt-1.5 flex items-center text-cap font-semibold text-white/95 pointer-events-none overflow-hidden whitespace-nowrap [text-shadow:0_1px_3px_rgb(0_0_0/.7)] meta-line" data-testid="chips">
          {st.label && <span data-testid="open-state" className="inline-flex items-center gap-1.5">{st.open ? <><span className="w-2 h-2 rounded-full bg-[#4ADE80]" aria-hidden />{st.label.replace(/^Open until /, 'Open till ')}</> : <><Clock size={13} aria-hidden />Opens {st.opens}</>}</span>}
          {ETA[r.id] && <span className="inline-flex items-center gap-1 max-[340px]:hidden"><Store size={14} aria-hidden />Pickup {ETA[r.id]} min</span>}
          {deal && <span className="inline-flex items-center gap-1 min-w-0 font-bold"><Tag size={13} className="shrink-0" aria-hidden /><span className="truncate">{deal.short || deal.label}</span></span>}
        </div>
        <div className="mt-3 flex gap-2 items-center">
          {st.open
            ? <div className="tagin flex-1 min-w-0 flex items-center gap-2.5 rounded-full bg-white p-1.5 pr-1.5 card-shadow" data-testid="bite-tag">
                <button {...peekDish} onClick={() => hasOpts(it.id) ? setSheet({ type: 'options', placeId: f.placeId, itemId: it.id }) : open()} aria-label={hasOpts(it.id) ? `Customize ${it.name}` : `Open ${it.name}`} className="flex-1 min-w-0 flex items-center gap-2.5 text-left">
                  <span className={inBag ? 'max-[359px]:hidden' : ''}><Thumb placeId={f.placeId} itemId={it.id} cls="w-11 h-11" round="rounded-full" /></span>
                  <span className="min-w-0"><span className="block text-ui font-bold text-ink truncate leading-tight">{it.name}</span><span className="block text-cap text-muted leading-tight truncate"><b className="text-ink tabular-nums">${it.price}</b>{hasOpts(it.id) && !inBag ? ' · Customize' : ''}</span></span>
                </button>
                <QuickAddView placeId={f.placeId} it={it} n={inBag} tone="accent" label={`${book ? 'Add booking' : 'Add to cart'}, $${it.price}`} />
              </div>
            : <button onClick={saveForLater} aria-label={`Closed, opens ${st.opens}. Save for later`} className="btn btn-media flex-1 min-w-0 !justify-between">
                <span className="inline-flex items-center gap-2"><Bookmark size={17} fill={saved ? 'currentColor' : 'none'} /> {saved ? 'Saved for later' : 'Save for later'}</span><span className="text-cap text-muted">Opens {st.opens}</span>
              </button>}
          <button onClick={open} aria-label="Menu" className="btn btn-media h-14 w-14 shrink-0 !px-0"><UtensilsCrossed size={22} /></button>
        </div>
        <div className="mt-2.5 flex justify-center gap-1.5 pointer-events-none" data-testid="dish-dots" aria-hidden>{dishes.map((d, i) => <span key={d.id} className={`h-1 rounded-full transition-all ${i === di ? 'w-5 bg-white' : 'w-1.5 bg-white/45'}`} />)}</div>
      </div>
    </section>
  )
}

// Always mounted so screen readers announce each message (aria-live needs a live region that already exists).
function Toast({ toast, lift, top }) {
  const { setToast } = useApp()
  return (
    <div aria-live="polite" role="status" className="absolute z-[60] inset-x-0 flex justify-center px-6 pointer-events-none" style={top ? { top: 'max(16px, env(safe-area-inset-top))' } : lift ? { top: 'calc(max(20px, env(safe-area-inset-top) + 12px) + 58px)' } : { bottom: 'calc(var(--navfull) + 14px)' }}>
      {toast && <div key={toast.k} className={`toast max-w-full flex items-center gap-3 rounded-full bg-ink text-bg text-cap font-semibold min-h-11 ${toast.undo ? 'pl-4 pr-1.5 py-1.5 pointer-events-auto' : 'px-5 py-2.5 text-center'}`}>
        <span>{toast.m}</span>
        {toast.undo && <button onClick={() => toast.undo()} className="shrink-0 h-9 px-4 rounded-full bg-bg text-ink font-bold">Undo</button>}
        {toast.undo && <button onClick={() => setToast(null)} aria-label="Dismiss" className="sr-only">Dismiss</button>}
      </div>}
    </div>)
}

const TABS = [['feed', 'Watch', Clapperboard], ['discover', 'Explore', Compass], ['bag', 'Bag', ShoppingBag], ['saved', 'List', Bookmark], ['profile', 'You', User]]

function Splash() {
  const [phase, setPhase] = useState(() => (reduced() ? 'gone' : 'in'))
  useEffect(() => {
    if (phase === 'gone') return
    const a = setTimeout(() => setPhase('out'), 550), b = setTimeout(() => setPhase('gone'), 760)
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
  const { cartCount } = useApp()
  const dark = tab === 'feed'
  return (
    <div data-navbar style={{ height: 'var(--navfull)' }} className={`absolute bottom-0 inset-x-0 z-20 pb-[env(safe-area-inset-bottom)] border-t ${dark ? 'bg-[#140D09] border-white/10' : 'bg-bg border-line'}`}>
      <nav className="w-full h-[60px] flex items-stretch">
        {TABS.map(([id, label, Ic]) => {
          const on = tab === id
          return <button key={id} onClick={() => go(id)} aria-label={label} aria-current={on ? 'page' : undefined} className={`relative flex-1 flex flex-col items-center justify-center gap-0.5 ${on ? (dark ? 'text-white' : 'text-ink') : (dark ? 'text-white/55' : 'text-muted')}`}>
            <span className="relative" data-fly={id === 'bag' ? '' : undefined}><Ic size={24} strokeWidth={on ? 2.4 : 1.6} />
              {id === 'bag' && cartCount > 0 && <span className="absolute -top-1.5 -right-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-accent text-white text-[11px] font-bold grid place-items-center tabular-nums" aria-label={`${cartCount} in bag`}>{cartCount}</span>}
              {id === 'profile' && unread > 0 && !on && tab !== 'activity' && <span className="absolute -top-0.5 -right-1 w-2.5 h-2.5 rounded-full bg-accent border-2 border-white" aria-label={`${unread} new`} />}
            </span>
            <span className="text-[11px] font-semibold leading-none">{label}</span>
          </button>
        })}
      </nav>
    </div>)
}

function Shell() {
  const { s, set, tab, go, rest, swipe, creating, feed, sheet: sheetOpen, setSheet, toast, say, cartCount, refresh, now } = useApp()
  const fk = Object.keys(s.friends).filter(k => s.friends[k]).join()
  const cardVer = f => [!!s.liked[f.id], !!s.saved[f.id], s.reactions[f.id] || '', s.cart.filter(c => c.placeId === f.placeId).map(c => c.itemId + c.qty).join(), s.coachSeen, s.diet.join(), now, (s.reviews[f.placeId] || []).length, fk, s.gift, !!s.ordered[f.placeId]].join('|')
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
    <div className="relative mx-auto max-w-[480px] h-full overflow-hidden bg-bg" style={{ '--bar': cartCount > 0 && !covered && !sheetOpen && tab === 'feed' ? '62px' : '0px', '--bar2': cartCount > 0 && tab !== 'bag' && tab !== 'activity' ? '70px' : '0px' }}>
      <div ref={tabRef} data-page={'/' + tab} data-tab={tab} style={{ height: 'calc(100% - var(--navfull))' }} className="absolute inset-x-0 top-0 bg-bg" onScrollCapture={remember(tab)} inert={covered || undefined}>
        {tab === 'feed' && (<>
          <div className="absolute top-0 inset-x-0 z-20 px-3 pt-[max(20px,calc(env(safe-area-inset-top)+12px))] flex items-center justify-between pointer-events-none">
            <button onClick={() => setSheet({ type: 'filters' })} aria-label="change area and filters" className="pointer-events-auto h-11 pl-3.5 pr-3 rounded-full bg-white/95 flex items-center gap-1.5 text-ui font-bold text-ink relative" style={{ background: 'rgb(255 255 255 / .92)' }}>
              <MapPin size={16} />{s.hood === 'All' ? 'All Philly' : s.hood}<ChevronDown size={15} className="text-muted" />{filtersOn && <span className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-accent border-2 border-white" />}
            </button>
            <div className="flex items-center gap-2 pointer-events-auto">
              <button onClick={() => go('discover')} aria-label="search" className="icon-btn"><Search size={20} /></button>
              <button onClick={() => setSheet({ type: 'cart' })} aria-label="cart" data-fly className="icon-btn relative"><ShoppingCart size={20} />{cartCount > 0 && <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-accent text-white text-mini font-extrabold grid place-items-center">{cartCount}</span>}</button>
            </div>
          </div>
          <div className="absolute inset-x-0 z-20 flex justify-center gap-6 pointer-events-none" style={{ top: 'calc(max(20px, calc(env(safe-area-inset-top) + 12px)) + 52px)' }} role="group" aria-label="feed">
            {[['friends', 'Friends'], ['foryou', 'For you']].map(([k, l]) => { const on = (s.feedMode || 'foryou') === k; return (
              <button key={k} onClick={() => { if (!on) { set('feedMode', k); buzz(5) } }} aria-pressed={on} className="pointer-events-auto min-h-9 px-1 text-[16px] font-bold text-white [text-shadow:0_1px_4px_rgb(0_0_0/.6)] relative" style={{ opacity: on ? 1 : .6 }}>
                {l}<span className="absolute left-1/2 -translate-x-1/2 bottom-0 h-[3px] w-6 rounded-full bg-white transition-transform" style={{ transform: `translateX(-50%) scaleX(${on ? 1 : 0})` }} />
              </button>) })}
          </div>
          <PullIndicator pull={pull} busy={busy} drag={drag} top="calc(max(12px, env(safe-area-inset-top)) + 52px)" />
          {feed.length === 0 ? (
            <div className="h-full grid place-items-center text-center px-10">
              <div><span className="mx-auto w-14 h-14 rounded-full bg-surface grid place-items-center"><Utensils size={24} className="text-muted" /></span><div className="display text-t3 mt-3">{s.feedMode === 'friends' ? 'No friend picks yet' : 'Nothing here yet'}</div><p className="text-cap text-muted mt-1">{s.feedMode === 'friends' ? 'Follow friends and the dishes they love show up here.' : `No ${s.cat} videos match your area or diet filters.`}</p>
                {s.feedMode === 'friends' && <button onClick={() => go('activity')} className="btn btn-primary mt-5">Find friends</button>}
                {s.feedMode !== 'friends' && <button onClick={() => { set('hood', 'All'); set('diet', []) }} className="btn btn-primary mt-5">Clear filters</button>}</div>
            </div>
          ) : (<>
            <main ref={feedRef} className="feed" style={{ transform: pull ? `translateY(${pull * 0.6}px)` : undefined, transition: drag ? 'none' : 'transform .36s var(--ease-app)' }}>
              {feed.map((f, i) => <div key={f.id} data-i={i}><Card f={f} first={i === 0} ver={cardVer(f)} active={i === idx && !covered && tab === 'feed'} /></div>)}
            </main>
          </>)}
        </>)}
        {tab === 'discover' && <Discover />}
        {tab === 'saved' && <Saved />}
        {tab === 'bag' && <Bag />}
        {tab === 'activity' && <Activity />}
        {tab === 'profile' && <Profile />}
      </div>

      {cartCount > 0 && !covered && tab !== 'bag' && tab !== 'activity' && !sheetOpen && (
        <button onClick={() => setSheet({ type: 'cart' })} aria-label={`Bite bar, ${cartCount} in bag`} data-testid="bite-bar" className="tagin absolute z-[19] left-3 right-3 h-14 rounded-full bg-brown text-cream grain card-shadow flex items-center gap-3 pl-2 pr-4" style={{ bottom: 'calc(var(--navfull) + 4px)' }}>
          <span className="flex -space-x-3">{s.cart.slice(-3).map(c => <span key={(c.key || c.itemId)} className="rounded-full ring-2 ring-brown"><Thumb placeId={c.placeId} itemId={c.itemId} cls="w-10 h-10" round="rounded-full" /></span>)}</span>
          <span className="flex-1 text-left text-ui font-bold">{cartCount} in your bag</span>
          <span className="display text-[17px] tabular-nums">{money(bagTotal(s))}</span>
          <ChevronRight size={18} />
        </button>)}

      <Nav tab={tab} go={go} />

      {rest && <Restaurant r={byId[rest]} />}
      {rest && swipe && <Swipe r={byId[rest]} />}
      {rest && <EdgeBack />}
      {creating && <Create />}
      <Peek />
      <Sheets />
      <Toast toast={toast} lift={tab === "feed" && !covered} top={!!sheetOpen} />
    </div>
  )
}

export default function App() { return <Provider><Shell /><Splash /></Provider> }
