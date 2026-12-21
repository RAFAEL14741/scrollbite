// Feed.jsx — the Watch tab (owner: feed builder). Moved out of App.jsx; first port of C-Feed.
// Full-screen clips framed as a shop window; one place per slot, nearest first. Pull to refresh.
import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { VolumeX, Volume2, Gem, CloudRain, MessageCircle, MapPin, Plus, Check } from 'lucide-react'
import DishArt from './DishArt'
import { useApp, useAct } from './store'
import { byId, MILES, friendsWhoWent, daysAgoText } from './api'
import { CLIPS } from './videos'
import { PHOTO, placePhoto } from './photos'
import { buzz, heartAt, success, reduced } from './fx'
import { usePull, PullIndicator } from './pull'
import { useLongPress } from './interact'
import { tock } from './sound'
import { pop, drop, useOnChange } from './motion'
import { useLayout } from './layout'
import { legOf } from './Trip'
import WatchPanel from './WatchPanel'
import { radiusText } from './MapSheets'
import { Icon, Button, IconButton, OpenStatus, DealLine, FriendLine, Empty, Avatar } from './ui'
import { person, commentsSync } from './api'
let KEEP = { key: null, i: 0 } // where you were in the feed, kept while Watch is closed

// Short phones (iPhone SE, 320x640): the like / share buttons move into the button row so nothing covers the text.
const compactQ = typeof matchMedia === 'function' ? matchMedia('(max-height: 719px)') : null
function useCompact() {
  const [c, setC] = useState(!!compactQ?.matches)
  useEffect(() => { if (!compactQ) return; const h = () => setC(compactQ.matches); compactQ.addEventListener('change', h); return () => compactQ.removeEventListener('change', h) }, [])
  return c
}

// TikTok-style numbers under the rail icons: 248, 1.2K.
const num = n => (n >= 10000 ? Math.round(n / 1000) + 'K' : n >= 1000 ? (n / 1000).toFixed(1).replace('.0', '') + 'K' : String(n))
const hashN = (k, lo, hi) => { let h = 7; for (const c of String(k)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return lo + (h % (hi - lo)) }

// Photo mode (TikTok): swipe sideways through the photos, they also move on by themselves every 3.5s while on screen.
function Photos({ ids, active }) {
  const box = useRef(null), [i, setI] = useState(0), touched = useRef(false)
  useEffect(() => {
    if (!active || reduced()) return
    const t = setInterval(() => { if (touched.current) return; const el = box.current; if (!el) return; const n = (Math.round(el.scrollLeft / el.clientWidth) + 1) % ids.length; el.scrollTo({ left: n * el.clientWidth, behavior: n ? 'smooth' : 'auto' }) }, 3500)
    return () => clearInterval(t)
  }, [active, ids.length])
  return (
    <div className="absolute inset-0" data-carousel>
      <div ref={box} onScroll={e => setI(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))} onPointerDown={() => { touched.current = true }}
        className="absolute inset-0 flex overflow-x-auto hide-scroll snap-x snap-mandatory overscroll-x-contain" style={{ touchAction: 'pan-x pan-y' }}>
        {ids.map((id, k) => <div key={id} className="relative shrink-0 w-full h-full snap-center"><DishArt iid={id} active={active && k === i} /></div>)}
      </div>
      <div className="absolute left-0 right-0 bottom-[6px] z-10 flex justify-center gap-1.5 pointer-events-none" aria-hidden>{ids.map((id, k) => <span key={id} className={`h-1.5 rounded-full transition-all ${k === i ? 'w-4 bg-ink' : 'w-1.5 bg-[rgb(243_239_230/.45)]'}`} />)}</div>
      <span className="absolute top-[58px] right-3 z-10 h-6 px-2 rounded-full bg-[rgb(18_17_16/.55)] text-mini font-bold tabular">{i + 1}/{ids.length}</span>
    </div>)
}

// Feed cards do not subscribe to the app context: they re-render only when their own props change
// (ver = every piece of app state a card shows, built by cardVer). Scrolling re-renders 2 cards, not all.
const Card = memo(CardBody, (a, b) => a.f === b.f && a.active === b.active && a.ver === b.ver && a.audible === b.audible)
function CardBody({ f, active, audible }) {
  const A = useAct(), { s, dishesFor, visited, lastVisit, isGem } = A.get()
  const { toggle, say, setSheet, openPlace } = A
  const r = byId[f.placeId]
  const it = dishesFor(f)[0]
  const vref = useRef(null), media = useRef(null), lastTap = useRef(null), down = useRef(null), heartIc = useRef(null), saveIc = useRef(null)
  const muted = !audible
  const compact = useCompact()
  const liked = !!s.liked[f.id], saved = !!s.savedPlaces[r.id], been = visited(r.id)
  const fr = friendsWhoWent(r.id, s.friends)[0]
  // A real clip for this dish (src/videos/<dishId>.mp4) wins; an uploaded post video plays first.
  const clip = CLIPS[it.id], vsrc = f.video || clip?.url || null, hasAudio = !!f.video || !!clip?.audio
  // iOS only autoplays inline video that is muted before play() is called. Only the on-screen card plays.
  useEffect(() => { const v = vref.current; if (!v) return; if (active) { v.muted = muted; v.play().catch(() => {}) } else v.pause() }, [active, vsrc]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (vref.current) vref.current.muted = muted }, [muted])
  const setMuted = () => { A.set('sound', !A.get().s.sound); buzz(5) }
  useOnChange(liked, (p, v) => pop(heartIc.current, v ? 1.25 : 0.85))
  useOnChange(saved, (p, v) => { if (v) drop(saveIc.current) })
  const leg = legOf(r.id, A.get().now)
  const like = () => { if (!liked) buzz(8); toggle('liked', f.id) }
  const onDown = e => { if (e.target.closest('button,a,input')) { down.current = null; return } down.current = [e.clientX, e.clientY, !!e.target.closest('[data-carousel]')] }
  const onUp = e => {
    const d = down.current; down.current = null; if (!d) return
    const dx = e.clientX - d[0], dy = e.clientY - d[1]
    // Swipe left = open the shop (TikTok's swipe to the profile).
    if (!d[2] && dx < -70 && Math.abs(dy) < 60) { buzz(6); openPlace(r.id, { dish: it.id, from: media.current }); return }
    if (Math.abs(dx) > 12 || Math.abs(dy) > 12) return
    // Double tap = like (timed by hand: dblclick is unreliable on iOS Safari).
    const t = performance.now(), prev = lastTap.current
    if (prev && t - prev.t < 300 && Math.hypot(e.clientX - prev.x, e.clientY - prev.y) < 30) { lastTap.current = null; heartAt(e.currentTarget, e.clientX, e.clientY); success(); if (!liked) toggle('liked', f.id) }
    else lastTap.current = { t, x: e.clientX, y: e.clientY }
  }
  const save = () => { toggle('savedPlaces', r.id); buzz(6); if (!saved) tock(); say(saved ? `${r.name} removed from Saved` : `${r.name} saved`) }
  // Press and hold on the clip = quick look at the place (no actions that add anything).
  const lp = useLongPress(() => { buzz(10); setSheet({ type: 'quicklook', f }) }, 450)
  const down2 = e => { onDown(e); if (!e.target.closest('button,a,input')) lp.onPointerDown(e) }
  const last = been ? lastVisit(r.id) : null
  const lastDays = last ? Math.max(0, Math.round((Date.now() - last) / 864e5)) : 0
  // TikTok layout: the clip fills the screen, actions stack on the right, small text bottom left.
  const rail = 'w-12 min-h-[52px] flex flex-col items-center justify-center gap-0.5 text-ink [filter:drop-shadow(0_1px_3px_rgb(0_0_0/.6))]'
  const cnt = 'text-[12px] leading-[14px] font-bold tabular'
  const poster = f.who ? person(f.who) : null
  const nComments = (s.comments[f.id] || []).length + commentsSync(f.itemId).length
  const reason = !been && fr ? <FriendLine who={fr.person} text={`checked in here · ${daysAgoText(fr.daysAgo)}`} />
    : !been ? <DealLine place={r} className="!text-[14px]" />
    : <div className="text-cap text-soft">You checked in {lastDays < 1 ? 'today' : lastDays === 1 ? 'yesterday' : `${lastDays} days ago`}</div>
  return (
    <section className="reel" data-active={active || undefined} style={{ touchAction: 'pan-y' }} onPointerDown={down2} onPointerUp={e => { lp.onPointerUp(e); onUp(e) }} onPointerMove={lp.onPointerMove} onPointerCancel={e => { lp.onPointerCancel(e); down.current = null }} onContextMenu={lp.onContextMenu} onClickCapture={lp.onClickCapture}>
      <div ref={media} data-media className="absolute inset-0 land:right-1/2 overflow-hidden bg-media">
        {f.photos
          ? <Photos ids={f.photos} active={active} />
          : f.image
          ? <img src={f.image} alt={`Photo of ${it.name}`} className="absolute inset-0 w-full h-full object-cover" />
          : vsrc
          ? <video ref={vref} src={vsrc} poster={clip?.poster || PHOTO[it.id]} className="absolute inset-0 w-full h-full object-cover" loop muted playsInline preload={active ? 'auto' : 'metadata'} />
          : <DishArt iid={it.id} active={active} />}
        <div className="absolute inset-x-0 top-0 h-[110px]" style={{ background: 'linear-gradient(180deg, rgba(0,0,0,.55), rgba(0,0,0,0))' }} />
        <div className="absolute inset-x-0 bottom-0 land:hidden" style={{ height: compact ? 230 : 260, background: 'linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,.35) 35%, rgba(0,0,0,.72) 100%)' }} />
      </div>

      {/* right rail, TikTok order: who posted (+ follow the shop), like, comments, save, share */}
      <div className="absolute right-1.5 bottom-3 z-10 flex flex-col items-center gap-1 land:right-[calc(50%+8px)]">
        <div className="relative mb-5">
          <button onClick={() => openPlace(r.id, { dish: it.id, from: media.current })} aria-label={`Open ${r.name}`} className="block w-12 h-12 rounded-full border-2 border-ink overflow-hidden">
            {poster ? <Avatar name={poster.name} color={poster.color} size={44} /> : <img src={placePhoto(r.id, true)} alt="" className="w-full h-full object-cover" />}
          </button>
          <button type="button" onClick={save} aria-label={saved ? `Unfollow ${r.name}` : `Follow ${r.name}`} aria-pressed={saved} className="absolute left-1/2 -translate-x-1/2 -bottom-[30px] w-11 h-11 grid place-items-start justify-items-center pt-1.5">
            <span className={`w-6 h-6 rounded-full grid place-items-center ${saved ? 'bg-ink text-bg' : 'bg-gold text-on-gold'}`}>{saved ? <Check size={14} strokeWidth={3} /> : <Plus size={15} strokeWidth={3} />}</span>
          </button>
        </div>
        <button type="button" aria-label={liked ? 'Unlike' : 'Like'} aria-pressed={liked} onClick={like} className={rail}><span ref={heartIc} className={liked ? 'text-gold' : ''}><Icon.Heart on={liked} size={30} /></span><span className={cnt}>{num(f.likes + (liked ? 1 : 0))}</span></button>
        <button type="button" aria-label="Comments" onClick={() => setSheet({ type: 'comments', f })} className={rail}><MessageCircle size={28} strokeWidth={2} fill="currentColor" className="[transform:scaleX(-1)]" /><span className={cnt}>{num(nComments)}</span></button>
        <button type="button" aria-label={saved ? `Unsave ${r.name}` : `Save ${r.name}`} aria-pressed={saved} onClick={save} className={rail}><span ref={saveIc} className={saved ? 'text-gold' : ''}><Icon.Save on size={28} /></span><span className={cnt}>{num(hashN('s' + f.id, 12, 90) + (saved ? 1 : 0))}</span></button>
        <button type="button" aria-label="Share" onClick={() => setSheet({ type: 'share', text: `Send ${r.name} to a friend`, placeId: r.id, itemId: it.id })} className={rail}><Icon.Share size={28} /><span className={cnt}>{num(hashN('h' + f.id, 4, 40))}</span></button>
        {vsrc && !f.image && !f.photos && hasAudio && <button type="button" aria-label={muted ? 'Unmute' : 'Mute'} onClick={setMuted} className={rail}>{muted ? <VolumeX size={26} /> : <Volume2 size={26} />}</button>}
      </div>

      {/* bottom left text, TikTok: @who, caption, then the place tag */}
      <div data-over className="absolute left-3 right-[72px] bottom-4 z-10 flex flex-col items-start min-w-0 land:left-[calc(50%+22px)] land:right-5 land:top-[58px] land:justify-center [text-shadow:0_1px_3px_rgb(0_0_0/.6)]">
        {isGem(r.id) && <span className="mb-1.5 h-6 px-2 rounded-full bg-[rgb(18_17_16/.6)] border border-gold text-gold text-mini font-bold inline-flex items-center gap-1 [text-shadow:none]" data-testid="gem"><Gem size={12} />Hidden gem</span>}
        <div className="text-[15px] font-bold text-ink">{f.by === '@you' ? 'You' : f.by}{f.photos && <span className="ml-2 text-mini font-semibold text-soft">Photos</span>}</div>
        {f.caption && <p className="mt-0.5 text-[14px] leading-[19px] text-ink line-clamp-2">{f.caption}</p>}
        <button onClick={() => openPlace(r.id, { dish: it.id, from: media.current })} className="mt-2 max-w-full min-h-11 -my-1 flex items-center" aria-label={`${r.name}, ${r.cuisine}, ${MILES[r.id]} miles`}>
          <span className="h-8 pl-2 pr-3 rounded-md bg-[rgb(18_17_16/.55)] backdrop-blur-sm inline-flex items-center gap-1.5 text-[13px] font-bold text-ink min-w-0 [text-shadow:none]"><MapPin size={14} className="text-gold shrink-0" /><span className="truncate" data-place-name>{r.name}</span><span className="text-soft font-semibold shrink-0">· {MILES[r.id]} mi</span><OpenStatus placeId={r.id} short className="!text-[12px] shrink-0" /></span>
        </button>
        <div className="mt-1.5 text-[13px]">{reason}</div>
        <button onClick={() => setSheet({ type: 'go', placeId: r.id })} className="mt-2.5 h-11 pl-3 pr-3.5 rounded-md bg-gold text-on-gold text-[14px] font-extrabold inline-flex items-center gap-1.5 [text-shadow:none]"><Icon.Go size={15} />Go there<span className="font-semibold opacity-75">{leg.text}</span></button>
      </div>
    </section>)
}

export default function Feed() {
  const { s, set, feed, widerTo, refresh, say, setSheet, route, sheet, visited, cozy, weather, now } = useApp()
  // Sound turns on with your first tap (browsers block sound before that), and stays the way you set it.
  const [tapped, setTapped] = useState(false)
  const audible = s.sound && tapped
  const covered = route.depth > 0
  const cardVer = f => [(s.comments[f.id] || []).length, !!s.liked[f.id], !!s.savedPlaces[f.placeId], visited(f.placeId), Object.keys(s.friends).filter(k => s.friends[k]).join(), s.diet.join(), s.hood, s.openOnly, cozy, legOf(f.placeId, now).ok].join('|')
  const [idx, setIdx] = useState(0)
  const feedRef = useRef(null)
  const key = feed.map(f => f.id).join(',')
  const { pull, busy, drag } = usePull(feedRef, () => { refresh(); say('Feed refreshed') })
  useEffect(() => {
    const h = e => { if (covered || sheet) return; const el = feedRef.current; if (!el) return
      if (e.key === 'ArrowDown' || e.key === 'PageDown') { e.preventDefault(); el.scrollBy({ top: el.clientHeight, behavior: 'smooth' }) }
      if (e.key === 'ArrowUp' || e.key === 'PageUp') { e.preventDefault(); el.scrollBy({ top: -el.clientHeight, behavior: 'smooth' }) } }
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h)
  }, [covered, sheet])
  useLayoutEffect(() => {
    const el = feedRef.current; if (!el) return
    const io = new IntersectionObserver(es => es.forEach(e => e.isIntersecting && setIdx(+e.target.dataset.i)), { root: el, threshold: 0.6 })
    el.querySelectorAll('[data-i]').forEach(n => io.observe(n))
    return () => io.disconnect()
  }, [key])
  const mode = s.feedMode || 'foryou'
  const miles = s.radius
  // A different list starts at the top (the old scroll position would land on a random card). Coming back to Watch
  // from another tab lands on the clip you left, like TikTok (Watch unmounts while another tab is open).
  const listKey = `${mode}|${miles}|${s.hood}|${s.openOnly}`
  useLayoutEffect(() => {
    const el = feedRef.current; if (!el) return
    const i = KEEP.key === listKey ? Math.max(0, Math.min(KEEP.i, feed.length - 1)) : 0
    el.scrollTop = i * el.clientHeight; setIdx(i)
  }, [listKey]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { KEEP = { key: listKey, i: idx } }, [listKey, idx])
  const hasFriends = Object.values(s.friends).some(Boolean)
  const wide = useLayout() === 'wide'
  const cur = feed[Math.min(idx, feed.length - 1)]
  const step = d => feedRef.current?.scrollBy({ top: d * feedRef.current.clientHeight, behavior: reduced() ? 'auto' : 'smooth' })
  return (<div className="relative h-full wide:flex wide:justify-center wide:gap-4 wide:p-4">
    <div className="relative h-full wide:w-[420px] wide:shrink-0 wide:rounded-[24px] wide:overflow-hidden wide:border wide:border-hair">
    <div className="absolute top-3 left-0 right-1 min-[350px]:left-1 min-[350px]:right-2 land:left-[calc(50%+8px)] land:top-1 z-20 flex items-center justify-between pointer-events-none">
      <button onClick={() => setSheet({ type: 'area' })} aria-label={`Change area, now ${s.hood}, ${miles} mile${miles === 1 ? '' : 's'}`} className="pointer-events-auto w-11 h-11 grid place-items-center text-ink shrink-0 [filter:drop-shadow(0_1px_3px_rgb(0_0_0/.6))]"><Icon.Pin size={22} /></button>
      <div className="flex items-center pointer-events-auto [text-shadow:0_1px_3px_rgb(0_0_0/.6)]" role="group" aria-label="Feed">
        {[['following', 'Following'], ['friends', 'Friends'], ['foryou', 'For you']].map(([k, l]) => { const on = mode === k; return (
          <button key={k} onClick={() => { if (!on) { set('feedMode', k); buzz(5) } }} aria-pressed={on} className={`relative h-11 px-[5px] min-[350px]:px-[7px] min-[380px]:px-2.5 flex items-center justify-center text-[14px] min-[350px]:text-[15px] whitespace-nowrap ${on ? 'font-bold text-ink' : 'font-semibold text-[rgb(243_239_230/.66)]'}`}>
            {l}<span aria-hidden className={`absolute bottom-[7px] left-1/2 -translate-x-1/2 w-[18px] h-0.5 rounded-[1px] ${on ? 'bg-ink' : ''}`} /></button>) })}
      </div>
      <button onClick={() => { set('openOnly', !s.openOnly); buzz(5) }} aria-pressed={s.openOnly} aria-label="Open now only" className={`pointer-events-auto h-11 px-1.5 min-[350px]:px-2 shrink-0 inline-flex items-center gap-1.5 text-[14px] font-bold whitespace-nowrap ${s.openOnly ? 'text-neon' : 'text-ink'} [text-shadow:0_1px_3px_rgb(0_0_0/.6)]`}>
        <span aria-hidden className={`w-2 h-2 rounded-full ${s.openOnly ? 'bg-neon' : 'border-[1.5px] border-ink'}`} />Open</button>
    </div>
    {cozy && feed.length > 0 && <div className="absolute top-[58px] left-1/2 -translate-x-1/2 z-20 h-8 px-3 rounded-full bg-[rgb(18_17_16/.7)] text-cap font-semibold text-ink inline-flex items-center gap-1.5 whitespace-nowrap pointer-events-none land:left-[75%]" data-testid="cozy"><CloudRain size={14} />{weather.why || 'Bad weather'} · closest spots first</div>}
    <PullIndicator pull={pull} busy={busy} drag={drag} top={84} />
    {feed.length === 0 ? (
      <div className="h-full grid place-items-center text-center px-8 pt-16">
        <div className="max-w-[320px]">
          {widerTo
            ? <Empty icon={Icon.Pin} title={`Nothing ${radiusText(miles)}`} text={mode === 'friends' ? 'Your friends checked in a bit farther out.' : 'There are places a bit farther out.'} action={<Button className="mt-5" onClick={() => set('radius', widerTo)}>Look {radiusText(widerTo)}</Button>} />
            : mode === 'following'
            ? <Empty icon={Icon.Save} title="Nothing from places you saved" text={s.openOnly ? 'None of your saved places are open right now.' : 'Save a place and its clips show up here, like following someone.'} action={<Button className="mt-5" onClick={() => s.openOnly ? set('openOnly', false) : set('feedMode', 'foryou')}>{s.openOnly ? 'Show closed places too' : 'Show For you'}</Button>} />
            : s.openOnly
            ? <Empty icon={Icon.Pin} title="Nothing open nearby right now" text="Every place near you is closed at this hour." action={<Button className="mt-5" onClick={() => set('openOnly', false)}>Show closed places too</Button>} />
            : mode === 'friends'
            ? <Empty icon={Icon.Friends} title={hasFriends ? 'No friend check-ins yet' : 'Follow a few people first'} text={hasFriends ? 'When a friend checks in at a place near you, their spot shows up here. Until then, For you has the whole area.' : 'Friends show up here once you follow them in You. Until then, For you has the whole area.'} action={<Button className="mt-5" onClick={() => set('feedMode', 'foryou')}>Show For you</Button>} />
            : <Empty icon={Icon.Pin} title="Nothing matches right now" text={s.diet.length ? 'Your diet filters hide every place near you.' : 'No places to show for this area yet. Try a different area.'} action={<Button className="mt-5" onClick={() => s.diet.length ? set('diet', []) : setSheet({ type: 'area' })}>{s.diet.length ? 'Clear filters' : 'Change area'}</Button>} />}
        </div>
      </div>
    ) : (
      <main ref={feedRef} onPointerDown={() => tapped || setTapped(true)} className="feed wide:!h-full" style={{ transform: pull ? `translateY(${pull * 0.6}px)` : undefined, transition: drag ? 'none' : 'transform .3s var(--ease-out)' }}>
        {feed.map((f, i) => <div key={f.id} data-i={i}><Card f={f} ver={cardVer(f)} audible={audible} active={i === idx && !covered} /></div>)}
      </main>)}
    </div>
    {wide && feed.length > 0 && <>
      <div className="self-center flex flex-col gap-3" role="group" aria-label="Clips">
        <IconButton label="Previous clip" variant="plain" className="border border-line hover:bg-surface" disabled={idx <= 0} onClick={() => step(-1)}><Icon.ChevronDown size={22} className="rotate-180" /></IconButton>
        <IconButton label="Next clip" variant="plain" className="border border-line hover:bg-surface" disabled={idx >= feed.length - 1} onClick={() => step(1)}><Icon.ChevronDown size={22} /></IconButton>
      </div>
      <div className="min-w-0 flex-1 max-w-[300px] min-[1200px]:max-w-[420px] max-[1023px]:hidden">{cur && <WatchPanel place={byId[cur.placeId]} />}</div>
    </>}
  </div>)
}
