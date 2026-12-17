// Feed.jsx — the Watch tab (owner: feed builder). Moved out of App.jsx; first port of C-Feed.
// Full-screen clips framed as a shop window; one place per slot, nearest first. Pull to refresh.
import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { VolumeX, Volume2, Utensils } from 'lucide-react'
import DishArt from './DishArt'
import { useApp, useAct } from './store'
import { byId, MILES, friendsWhoWent, daysAgoText } from './api'
import { CLIPS } from './videos'
import { PHOTO, placePhoto } from './photos'
import { buzz, heartAt, success } from './fx'
import { usePull, PullIndicator } from './pull'
import { pop, drop, useOnChange } from './motion'
import { Icon, Button, IconButton, StatusTag, OpenStatus, PlaceName, Signoff, DealLine, FriendLine } from './ui'

// Feed cards do not subscribe to the app context: they re-render only when their own props change
// (ver = every piece of app state a card shows, built by cardVer). Scrolling re-renders 2 cards, not all.
const Card = memo(CardBody, (a, b) => a.f === b.f && a.active === b.active && a.ver === b.ver)
function CardBody({ f, active }) {
  const A = useAct(), { s, dishesFor, visited } = A.get()
  const { toggle, say, setSheet, openPlace, nav } = A
  const r = byId[f.placeId]
  const it = dishesFor(f)[0]
  const vref = useRef(null), media = useRef(null), lastTap = useRef(null), down = useRef(null), heartIc = useRef(null), saveIc = useRef(null)
  const [muted, setMuted] = useState(true)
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
  return (
    <section className="reel" data-active={active || undefined} style={{ touchAction: 'pan-y' }} onPointerDown={onDown} onPointerUp={onUp} onPointerCancel={() => { down.current = null }}>
      {/* the clip, framed as a shop window */}
      <div ref={media} data-media className="absolute left-2 right-2 top-2 bottom-1 rounded-[18px] overflow-hidden bg-media">
        {vsrc
          ? <video ref={vref} src={vsrc} poster={PHOTO[it.id]} className="absolute inset-0 w-full h-full object-cover" loop muted playsInline preload={active ? 'auto' : 'metadata'} />
          : <DishArt iid={it.id} active={active} />}
        <div className="absolute inset-x-0 top-0 h-[120px] scrim-top" />
        <div className="absolute inset-x-0 bottom-0 h-[460px] max-h-[62%]" style={{ background: 'linear-gradient(180deg, rgba(18,17,16,0) 0%, rgba(18,17,16,.78) 26%, rgba(18,17,16,.9) 48%, rgba(18,17,16,.94) 100%)' }} />
        <div aria-hidden className="absolute inset-[6px] rounded-[13px] border-[1.5px] border-gold pointer-events-none" />
      </div>

      {/* right rail */}
      <div className="absolute right-[22px] z-10 w-[52px] flex flex-col items-center gap-3.5" style={{ bottom: 318 }}>
        <button onClick={() => openPlace(r.id, { dish: it.id, from: media.current })} aria-label={`Open ${r.name}`} className="w-[52px] h-[52px] rounded-full border-2 border-gold p-0.5">
          <img src={placePhoto(r.id, true)} alt="" className="w-full h-full rounded-full object-cover" />
        </button>
        <IconButton label="Like" pressed={liked} variant="dark" size={52} onClick={like}><span ref={heartIc} className={liked ? 'text-gold' : ''}><Icon.Heart on={liked} /></span></IconButton>
        <IconButton label="Share" variant="dark" size={52} onClick={() => setSheet({ type: 'share', text: `Send ${r.name} to a friend`, placeId: r.id, itemId: it.id })}><Icon.Share /></IconButton>
        {vsrc && hasAudio && <IconButton label={muted ? 'Unmute' : 'Mute'} variant="dark" size={52} onClick={() => setMuted(m => !m)}>{muted ? <VolumeX size={22} /> : <Volume2 size={22} />}</IconButton>}
      </div>

      {/* place block */}
      <div className="absolute left-[26px] right-[26px] bottom-[18px] z-10 flex flex-col">
        <div className="flex items-center gap-3 h-6"><StatusTag visited={been} /><OpenStatus placeId={r.id} className="text-[13px]" /></div>
        <button onClick={() => openPlace(r.id, { dish: it.id, from: media.current })} className="text-left mt-2.5 min-h-11 flex items-center"><PlaceName place={r} as="h2" tone="gold" /></button>
        <Signoff place={r} prefix="from " tone="cream" size={22} className="mt-0.5" />
        <div className="mt-2 text-ui font-semibold">{r.cuisine} · {MILES[r.id]} mi{r.familyRun ? ' · Family-run' : ''}</div>
        <div className="mt-1 text-cap font-medium text-soft">In the clip: {it.name}{f.caption ? ` · ${f.caption}` : ''}</div>
        <div className="mt-3.5 flex flex-col gap-2">
          {fr && <FriendLine who={fr.person} text={`checked in here · ${daysAgoText(fr.daysAgo)}`} />}
          {!been && <DealLine place={r} className="!text-[13px]" />}
        </div>
        <div className="mt-[18px] flex gap-2.5">
          <Button className="flex-1" icon={<Icon.Go size={20} />} onClick={() => nav(`/go/${r.id}`)}>Go there</Button>
          <IconButton label={saved ? `Unsave ${r.name}` : `Save ${r.name}`} pressed={saved} variant="gold" size={52} onClick={save}><span ref={saveIc}><Icon.Save on={saved} size={22} /></span></IconButton>
        </div>
      </div>
    </section>)
}

export default function Feed() {
  const { s, set, feed, refresh, say, setSheet, route, sheet, visited } = useApp()
  const covered = route.depth > 0
  const cardVer = f => [!!s.liked[f.id], !!s.savedPlaces[f.placeId], visited(f.placeId), Object.keys(s.friends).filter(k => s.friends[k]).join(), s.diet.join()].join('|')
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
  return (<>
    <div className="absolute top-6 left-5 right-5 z-20 flex items-center justify-between pointer-events-none">
      <button onClick={() => setSheet({ type: 'area' })} aria-label="change area" className="pointer-events-auto h-11 flex items-center gap-1.5 px-1 text-ui font-bold text-ink">
        <Icon.Pin size={20} /><span>{s.hood} · 1 mi</span><Icon.ChevronDown size={16} />
      </button>
      <div className="flex items-center gap-1 pointer-events-auto" role="group" aria-label="feed">
        {[['foryou', 'For you'], ['friends', 'Friends']].map(([k, l]) => { const on = mode === k; return (
          <button key={k} onClick={() => { if (!on) { set('feedMode', k); buzz(5) } }} aria-pressed={on} className={`h-11 px-2.5 flex flex-col items-center justify-center gap-1 text-ui ${on ? 'font-bold text-ink' : 'font-medium text-soft'}`}>
            {l}<span aria-hidden className={`w-[18px] h-0.5 rounded-[1px] ${on ? 'bg-gold' : ''}`} /></button>) })}
      </div>
    </div>
    <PullIndicator pull={pull} busy={busy} drag={drag} top={84} />
    {feed.length === 0 ? (
      <div className="h-full grid place-items-center text-center px-10">
        <div className="empty-in"><Utensils size={28} className="mx-auto text-muted" /><div className="display text-t4 mt-3">{mode === 'friends' ? 'No friend check-ins yet' : 'Nothing here yet'}</div><p className="text-cap text-muted mt-1">{mode === 'friends' ? 'When friends check in somewhere, it shows up here.' : 'No places match your diet filters.'}</p>
          <Button className="mt-5" onClick={() => mode === 'friends' ? set('feedMode', 'foryou') : set('diet', [])}>{mode === 'friends' ? 'Show For you' : 'Clear filters'}</Button></div>
      </div>
    ) : (
      <main ref={feedRef} className="feed" style={{ transform: pull ? `translateY(${pull * 0.6}px)` : undefined, transition: drag ? 'none' : 'transform .3s var(--ease-out)' }}>
        {feed.map((f, i) => <div key={f.id} data-i={i}><Card f={f} ver={cardVer(f)} active={i === idx && !covered} /></div>)}
      </main>)}
  </>)
}
