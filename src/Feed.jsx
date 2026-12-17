// Feed.jsx — the Watch tab (owner: feed builder). Moved out of App.jsx; first port of C-Feed.
// Full-screen clips framed as a shop window; one place per slot, nearest first. Pull to refresh.
import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { VolumeX, Volume2 } from 'lucide-react'
import DishArt from './DishArt'
import { useApp, useAct } from './store'
import { byId, MILES, friendsWhoWent, daysAgoText } from './api'
import { CLIPS } from './videos'
import { PHOTO, placePhoto } from './photos'
import { buzz, heartAt, success, reduced } from './fx'
import { usePull, PullIndicator } from './pull'
import { useLongPress } from './interact'
import { pop, drop, useOnChange } from './motion'
import { useLayout } from './layout'
import WatchPanel from './WatchPanel'
import { radiusText } from './MapSheets'
import { Icon, Button, IconButton, StatusTag, OpenStatus, PlaceName, Signoff, DealLine, FriendLine, Empty } from './ui'

// Short phones (iPhone SE, 320x640): the like / share buttons move into the button row so nothing covers the text.
const compactQ = typeof matchMedia === 'function' ? matchMedia('(max-height: 719px)') : null
function useCompact() {
  const [c, setC] = useState(!!compactQ?.matches)
  useEffect(() => { if (!compactQ) return; const h = () => setC(compactQ.matches); compactQ.addEventListener('change', h); return () => compactQ.removeEventListener('change', h) }, [])
  return c
}

// Feed cards do not subscribe to the app context: they re-render only when their own props change
// (ver = every piece of app state a card shows, built by cardVer). Scrolling re-renders 2 cards, not all.
const Card = memo(CardBody, (a, b) => a.f === b.f && a.active === b.active && a.ver === b.ver)
function CardBody({ f, active }) {
  const A = useAct(), { s, dishesFor, visited, lastVisit } = A.get()
  const { toggle, say, setSheet, openPlace, nav } = A
  const r = byId[f.placeId]
  const it = dishesFor(f)[0]
  const vref = useRef(null), media = useRef(null), lastTap = useRef(null), down = useRef(null), heartIc = useRef(null), saveIc = useRef(null)
  const [muted, setMuted] = useState(true)
  const compact = useCompact()
  const liked = !!s.liked[f.id], saved = !!s.savedPlaces[r.id], been = visited(r.id)
  const fr = friendsWhoWent(r.id, s.friends)[0]
  // A real clip for this dish (src/videos/<dishId>.mp4) wins; an uploaded post video plays first.
  const clip = CLIPS[it.id], vsrc = f.video || clip?.url || null, hasAudio = !!f.video || !!clip?.audio
  // iOS only autoplays inline video that is muted before play() is called. Only the on-screen card plays.
  useEffect(() => { const v = vref.current; if (!v) return; if (active) { v.muted = muted; v.play().catch(() => {}) } else v.pause() }, [active, vsrc]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (vref.current) vref.current.muted = muted }, [muted])
  useOnChange(liked, (p, v) => pop(heartIc.current, v ? 1.25 : 0.85))
  useOnChange(saved, (p, v) => { if (v) drop(saveIc.current) })
  const like = () => { if (!liked) buzz(8); toggle('liked', f.id) }
  const onDown = e => { if (e.target.closest('button,a,input')) { down.current = null; return } down.current = [e.clientX, e.clientY] }
  const onUp = e => {
    const d = down.current; down.current = null; if (!d) return
    if (Math.abs(e.clientX - d[0]) > 12 || Math.abs(e.clientY - d[1]) > 12) return
    // Double tap = like (timed by hand: dblclick is unreliable on iOS Safari).
    const t = performance.now(), prev = lastTap.current
    if (prev && t - prev.t < 300 && Math.hypot(e.clientX - prev.x, e.clientY - prev.y) < 30) { lastTap.current = null; heartAt(e.currentTarget, e.clientX, e.clientY); success(); if (!liked) toggle('liked', f.id) }
    else lastTap.current = { t, x: e.clientX, y: e.clientY }
  }
  const save = () => { toggle('savedPlaces', r.id); buzz(6); say(saved ? `${r.name} removed from Saved` : `${r.name} saved`) }
  // Press and hold on the clip = quick look at the place (no actions that add anything).
  const lp = useLongPress(() => { buzz(10); setSheet({ type: 'quicklook', f }) }, 450)
  const down2 = e => { onDown(e); if (!e.target.closest('button,a,input')) lp.onPointerDown(e) }
  const last = been ? lastVisit(r.id) : null
  const lastDays = last ? Math.max(0, Math.round((Date.now() - last) / 864e5)) : 0
  const likeBtn = <IconButton label={liked ? 'Unlike' : 'Like'} pressed={liked} variant="dark" className={compact ? 'border border-line' : ''} size={compact ? 44 : 52} onClick={like}><span ref={heartIc} className={liked ? 'text-gold' : ''}><Icon.Heart on={liked} /></span></IconButton>
  const shareBtn = <IconButton label="Share" variant="dark" className={compact ? 'border border-line' : ''} size={compact ? 44 : 52} onClick={() => setSheet({ type: 'share', text: `Send ${r.name} to a friend`, placeId: r.id, itemId: it.id })}><Icon.Share /></IconButton>
  const muteBtn = vsrc && !f.image && hasAudio && <IconButton label={muted ? 'Unmute' : 'Mute'} variant="dark" size={compact ? 44 : 52} onClick={() => setMuted(m => !m)}>{muted ? <VolumeX size={22} /> : <Volume2 size={22} />}</IconButton>
  return (
    <section className="reel" data-active={active || undefined} style={{ touchAction: 'pan-y' }} onPointerDown={down2} onPointerUp={e => { lp.onPointerUp(e); onUp(e) }} onPointerMove={lp.onPointerMove} onPointerCancel={e => { lp.onPointerCancel(e); down.current = null }} onContextMenu={lp.onContextMenu} onClickCapture={lp.onClickCapture}>
      {/* the clip, framed as a shop window */}
      <div ref={media} data-media className="absolute left-2 right-2 top-2 bottom-1 land:right-1/2 rounded-[18px] overflow-hidden bg-media">
        {f.image
          ? <img src={f.image} alt={`Photo of ${it.name}`} className="absolute inset-0 w-full h-full object-cover" />
          : vsrc
          ? <video ref={vref} src={vsrc} poster={PHOTO[it.id]} className="absolute inset-0 w-full h-full object-cover" loop muted playsInline preload={active ? 'auto' : 'metadata'} />
          : <DishArt iid={it.id} active={active} />}
        <div className="absolute inset-x-0 top-0 h-[120px]" style={{ background: 'linear-gradient(180deg, rgba(18,17,16,.84) 0%, rgba(18,17,16,.76) 36%, rgba(18,17,16,.36) 68%, rgba(18,17,16,0) 100%)' }} />
        {/* the food is the point: the fade only covers the text, with an eased ramp so it has no visible edge */}
        <div className="absolute inset-x-0 bottom-0 land:hidden" style={{ height: compact ? 340 : 410, background: 'linear-gradient(180deg, rgba(18,17,16,0) 0%, rgba(18,17,16,.2) 8%, rgba(18,17,16,.58) 18%, rgba(18,17,16,.8) 29%, rgba(18,17,16,.89) 46%, rgba(18,17,16,.94) 72%, rgba(18,17,16,.95) 100%)' }} />
        <div aria-hidden className="absolute inset-[6px] rounded-[13px] border-[1.5px] border-gold pointer-events-none" />
      </div>

      {/* right rail + place block share one bottom-anchored column, so a long name pushes the rail up instead of running under it */}
      <div data-over className="absolute left-[26px] right-[22px] bottom-[22px] z-10 flex flex-col max-[360px]:left-5 max-[360px]:right-4 land:left-[calc(50%+22px)] land:right-5 land:top-[58px] land:bottom-3 land:justify-center land:overflow-y-auto land:hide-scroll">
        {!compact && (
          <div className="self-end w-[52px] flex flex-col items-center gap-3.5 mb-3.5">
            <button onClick={() => openPlace(r.id, { dish: it.id, from: media.current })} aria-label={`Open ${r.name}`} className="w-[52px] h-[52px] rounded-full border-2 border-gold p-0.5 bg-bg">
              <img src={placePhoto(r.id, true)} alt="" className="w-full h-full rounded-full object-cover" />
            </button>
            {likeBtn}{shareBtn}{muteBtn}
          </div>)}
        <div className="flex flex-col pr-1 min-w-0">
          <div className="flex items-center gap-3 h-6 flex-wrap"><StatusTag visited={been} /><OpenStatus placeId={r.id} className="text-[13px] [&_*]:!text-soft !text-soft" /></div>
          <button onClick={() => openPlace(r.id, { dish: it.id, from: media.current })} className="text-left mt-2.5 min-h-11 flex items-center"><PlaceName place={r} as="h2" tone="gold" className="[overflow-wrap:anywhere]" /></button>
          <Signoff place={r} prefix="from " tone="cream" size={22} className="-mt-0.5 -mb-0.5" />
          <div className="mt-2.5 text-ui font-semibold">{r.cuisine} · {MILES[r.id]} mi{r.familyRun ? ' · Family-run' : ''}</div>
          <div className={`mt-1 text-cap font-medium text-soft ${compact && !f.caption ? 'hidden land:block' : ''}`}>In the clip: {it.name}{f.caption ? ` · ${f.caption}` : ''}</div>
          <div className="mt-3.5 flex flex-col gap-2.5 empty:hidden">
            {fr && <FriendLine who={fr.person} text={`checked in here · ${daysAgoText(fr.daysAgo)}`} />}
            {!been && !(compact && fr) && <DealLine place={r} className="!text-[13px]" />}
            {been && !(compact && fr) && <div className="text-cap text-soft">You checked in {lastDays < 1 ? 'today' : lastDays === 1 ? 'yesterday' : `${lastDays} days ago`}</div>}
          </div>
          <div className="mt-[18px] flex gap-2.5">
            <Button className="flex-1 min-w-0" icon={compact ? null : <Icon.Go size={20} />} onClick={() => nav(`/go/${r.id}`)}>Go there</Button>
            {compact && <>{likeBtn}{shareBtn}</>}
            <IconButton label={saved ? `Unsave ${r.name}` : `Save ${r.name}`} pressed={saved} variant="gold" className={saved ? '' : '!border-line !text-ink'} size={compact ? 44 : 52} onClick={save}><span ref={saveIc}><Icon.Save on={saved} size={22} /></span></IconButton>
          </div>
        </div>
      </div>
    </section>)
}

export default function Feed() {
  const { s, set, feed, widerTo, refresh, say, setSheet, route, sheet, visited } = useApp()
  const covered = route.depth > 0
  const cardVer = f => [!!s.liked[f.id], !!s.savedPlaces[f.placeId], visited(f.placeId), Object.keys(s.friends).filter(k => s.friends[k]).join(), s.diet.join(), s.hood].join('|')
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
  // A different list starts at the top (the old scroll position would land on a random card).
  useLayoutEffect(() => { if (feedRef.current) feedRef.current.scrollTop = 0; setIdx(0) }, [mode, miles, s.hood])
  const hasFriends = Object.values(s.friends).some(Boolean)
  const wide = useLayout() === 'wide'
  const cur = feed[Math.min(idx, feed.length - 1)]
  const step = d => feedRef.current?.scrollBy({ top: d * feedRef.current.clientHeight, behavior: reduced() ? 'auto' : 'smooth' })
  return (<div className="relative h-full wide:flex wide:justify-center wide:gap-4 wide:p-4">
    <div className="relative h-full wide:w-[420px] wide:shrink-0 wide:rounded-[24px] wide:overflow-hidden wide:border wide:border-hair">
    <div className="absolute top-6 left-5 right-3 max-[360px]:left-6 land:left-[calc(50%+16px)] land:top-2 z-20 flex items-center justify-between pointer-events-none">
      <button onClick={() => setSheet({ type: 'area' })} aria-label={`Change area, now ${s.hood}`} className="pointer-events-auto h-11 flex items-center gap-1.5 px-1 text-ui font-bold text-ink whitespace-nowrap min-w-0">
        <Icon.Pin size={20} className="max-[340px]:hidden" /><span className="truncate max-w-[34vw] min-[400px]:max-w-[44vw] -mr-1">{s.hood}</span><span>· {miles} mi</span><Icon.ChevronDown size={16} />
      </button>
      <div className="flex items-center pointer-events-auto" role="group" aria-label="Feed">
        {[['foryou', 'For you'], ['friends', 'Friends']].map(([k, l]) => { const on = mode === k; return (
          <button key={k} onClick={() => { if (!on) { set('feedMode', k); buzz(5) } }} aria-pressed={on} className={`relative h-11 px-2.5 max-[360px]:px-2 flex items-center justify-center text-ui whitespace-nowrap ${on ? 'font-bold text-ink' : 'font-medium text-ink'}`}>
            {l}<span aria-hidden className={`absolute bottom-[7px] left-1/2 -translate-x-1/2 w-[18px] h-0.5 rounded-[1px] ${on ? 'bg-gold' : ''}`} /></button>) })}
      </div>
    </div>
    <PullIndicator pull={pull} busy={busy} drag={drag} top={84} />
    {feed.length === 0 ? (
      <div className="h-full grid place-items-center text-center px-8 pt-16">
        <div className="max-w-[320px]">
          {widerTo
            ? <Empty icon={Icon.Pin} title={`Nothing ${radiusText(miles)}`} text={mode === 'friends' ? 'Your friends checked in a bit farther out.' : 'There are places a bit farther out.'} action={<Button className="mt-5" onClick={() => set('radius', widerTo)}>Look {radiusText(widerTo)}</Button>} />
            : mode === 'friends'
            ? <Empty icon={Icon.Friends} title={hasFriends ? 'No friend check-ins yet' : 'Follow a few people first'} text={hasFriends ? 'When a friend checks in at a place near you, their spot shows up here. Until then, For you has the whole area.' : 'Friends show up here once you follow them in You. Until then, For you has the whole area.'} action={<Button className="mt-5" onClick={() => set('feedMode', 'foryou')}>Show For you</Button>} />
            : <Empty icon={Icon.Pin} title="Nothing matches right now" text={s.diet.length ? 'Your diet filters hide every place near you.' : 'No places to show for this area yet. Try a different area.'} action={<Button className="mt-5" onClick={() => s.diet.length ? set('diet', []) : setSheet({ type: 'area' })}>{s.diet.length ? 'Clear filters' : 'Change area'}</Button>} />}
        </div>
      </div>
    ) : (
      <main ref={feedRef} className="feed wide:!h-full" style={{ transform: pull ? `translateY(${pull * 0.6}px)` : undefined, transition: drag ? 'none' : 'transform .3s var(--ease-out)' }}>
        {feed.map((f, i) => <div key={f.id} data-i={i}><Card f={f} ver={cardVer(f)} active={i === idx && !covered} /></div>)}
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
