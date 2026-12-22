// Watch.jsx — one screen is one PLACE, right now. Swipe up: the next place. Swipe sideways: more clips from this one.
// The place, whether it is open and when you could be there are the loud part; who filmed it and the hearts are quiet.
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { VolumeX, Volume2, Play } from 'lucide-react'
import { useApp } from './store'
import { legOf, byDbId } from './places'
import { useNear } from './near'
import { CRAVES, craveOrder, fits, foodOf, tone } from './crave'
import { visible, byPlace, mediaUrl, coverUrl } from './feed'
import { heartAt, buzz, reduced } from './fx'
import { usePull, PullIndicator } from './pull'
import { useLongPress } from './interact'
import { pop, drop, useOnChange } from './motion'
import { useLayout } from './layout'
import { Icon, Button, OpenStatus, PlaceName, Face, Empty, Failed, Bone, FaceStack, ago, dayWord } from './ui'

const num = n => (n >= 10000 ? Math.round(n / 1000) + 'K' : n >= 1000 ? (n / 1000).toFixed(1).replace('.0', '') + 'K' : String(n))
let KEEP = null // the place you were on, kept for this visit

// One clip. The video exists only when it is on screen or next in line.
const Slide = memo(function Slide({ c, mode, sound, fill, onEnd, loop }) { // mode: 'play' | 'ready' | 'off'
  const v = useRef(null), [bad, setBad] = useState(false), cover = coverUrl(c), [paused, setPaused] = useState(false)
  const play = () => { const el = v.current; if (!el) return; el.muted = !sound; el.play().catch(() => { el.muted = true; el.play().catch(() => {}) }) }
  useEffect(() => { const el = v.current; if (!el) return; if (mode === 'play') { setPaused(false); play() } else { el.pause(); if (mode === 'ready') el.currentTime = 0 } }, [mode, bad]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (v.current) v.current.muted = !sound }, [sound])
  // A photo stays 5 seconds, then moves on like a clip does.
  useEffect(() => { if (mode !== 'play' || c.kind !== 'image' || loop || reduced()) return undefined; if (fill.current) { fill.current.style.transition = 'none'; fill.current.style.transform = 'scaleX(0)'; fill.current.getBoundingClientRect(); fill.current.style.transition = 'transform 5s linear'; fill.current.style.transform = 'scaleX(1)' } const t = setTimeout(onEnd, 5000); return () => clearTimeout(t) }, [mode, c.kind, loop]) // eslint-disable-line react-hooks/exhaustive-deps
  const time = e => { const el = e.currentTarget, f = fill.current; if (mode === 'play' && f && el.duration) { f.style.transition = el.currentTime < 0.3 ? 'none' : 'transform .26s linear'; f.style.transform = `scaleX(${el.currentTime / el.duration})` } }
  return (
    <div data-slide data-clip={c.id} onClick={e => { if (e.detail === 0) return; const el = v.current; if (!el || bad) return; if (el.paused) { setPaused(false); play() } else { el.pause(); setPaused(true) } }}>
      {cover && <img src={cover} alt={c.dish || ''} draggable={false} decoding="async" className="absolute inset-0 w-full h-full object-cover" />}
      {c.kind === 'video' && !bad && mode !== 'off' && <video ref={v} src={mediaUrl(c)} poster={cover || undefined} muted playsInline loop={loop} preload={mode === 'play' ? 'auto' : 'metadata'} onEnded={onEnd} onTimeUpdate={time} onError={() => setBad(true)} onLoadedMetadata={e => { if (!e.currentTarget.videoWidth) setBad(true) }} className="absolute inset-0 w-full h-full object-cover" />}
      {bad && <p className="absolute inset-x-8 top-[34%] text-center text-ui font-semibold bg-[rgb(18_17_16/.78)] rounded-md px-4 py-3" data-testid="cant-play">This clip was filmed in a format this phone cannot play. The place is still real.</p>}
      {paused && mode === 'play' && !bad && <span aria-hidden className="absolute inset-0 grid place-items-center pointer-events-none"><Play size={64} fill="currentColor" strokeWidth={0} className="text-ink/80 dropin" /></span>}
    </div>)
})

function Reel({ row, i, on, near, sound }) {
  const app = useApp(), { likes, toggleLike, toggleSave, isSaved, openPlace, setSheet, nav, now, spot, friendsAt, log } = app
  const { place, clips } = row, [k, setK] = useState(0), box = useRef(null), fill = useRef(null), last = useRef(null), heart = useRef(null), mark = useRef(null)
  const c = clips[Math.min(k, clips.length - 1)], leg = legOf(place, spot, now), liked = !!likes[c.id], saved = isSaved(place), friends = friendsAt(place).filter(f => f.person.id !== c.user_id) // whoever filmed it is named below already
  useOnChange(liked, (p, v) => pop(heart.current, v ? 1.3 : 0.85)); useOnChange(saved, (p, v) => { if (v) drop(mark.current) })
  // A view counts after two seconds on screen, once per clip per visit.
  useEffect(() => { if (!on || SEEN.has(c.id)) return undefined; const t = setTimeout(() => { SEEN.add(c.id); log('clip_view', place, c) }, 2000); return () => clearTimeout(t) }, [on, c.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const next = () => { const el = box.current; if (!el || clips.length < 2) return; el.scrollTo({ left: ((k + 1) % clips.length) * el.clientWidth, behavior: reduced() || k + 1 === clips.length ? 'auto' : 'smooth' }) }
  const lp = useLongPress(() => { buzz(10); setSheet({ type: 'clip', clip: c, place }) }, 420)
  // Double tap = like. The first tap pauses, the second one plays again, so nothing is lost.
  const tap = e => { if (e.target.closest('button,a')) return; const t = performance.now(), p = last.current; if (p && t - p.t < 300 && Math.hypot(e.clientX - p.x, e.clientY - p.y) < 34) { last.current = null; heartAt(e.currentTarget, e.clientX, e.clientY); if (!liked) toggleLike(c) } else last.current = { t, x: e.clientX, y: e.clientY } }
  const quiet = 'h-[52px] min-w-11 px-1 flex flex-col items-center justify-center gap-0.5 text-[12px] leading-[14px] font-bold tabular'
  return (
    <section className="reel" data-i={i} data-place={place.key} aria-label={place.name} style={tone(foodOf(place), false)} onClick={tap} {...lp}>
      <div ref={box} className="clip-row" onScroll={e => { const n = Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)); if (n !== k) { setK(n); if (fill.current) fill.current.style.transform = 'scaleX(0)' } }}>
        {clips.map((x, n) => <Slide key={x.id} c={x} fill={fill} sound={sound} loop={clips.length === 1} onEnd={next} mode={on && n === k ? 'play' : (near && n === 0) || (on && n === k + 1) ? 'ready' : 'off'} />)}
      </div>
      <div aria-hidden className="absolute inset-x-0 top-0 h-28 pointer-events-none" style={{ background: 'linear-gradient(180deg, rgba(10,9,8,.6), rgba(10,9,8,0))' }} />
      <div aria-hidden className="absolute inset-x-0 bottom-0 h-[340px] max-h-[62%] pointer-events-none" style={{ background: 'linear-gradient(0deg, rgba(10,9,8,.94) 0, rgba(10,9,8,.74) 42%, rgba(10,9,8,0))' }} />
      {/* how far into this place you are: one bar per clip */}
      <div aria-hidden className="absolute left-4 right-4 top-[calc(env(safe-area-inset-top)+58px)] flex gap-1 pointer-events-none">{clips.map((x, n) => <span key={x.id} className="flex-1 h-[3px] rounded-full bg-[rgb(243_239_230/.3)] overflow-hidden"><span ref={n === k ? fill : undefined} className="block w-full h-full bg-ink origin-left" style={{ transform: n < k ? 'scaleX(1)' : n > k ? 'scaleX(0)' : undefined }} /></span>)}</div>

      <div data-over className="absolute inset-x-4 bottom-3.5 land:left-1/2 land:right-5">
        <button type="button" onClick={() => openPlace(place)} className="block max-w-full text-left" aria-label={`Open ${place.name}`}>
          <OpenStatus place={place} className="text-[14px] leading-5" />
          <span data-place-name className="block"><PlaceName place={place} as="h2" size="xl" className="line-clamp-2 mt-0.5 max-[359px]:!text-[27px] max-[359px]:!leading-[31px]" /></span>
          {friends.length > 0 && <span className="mt-1.5 flex items-center gap-2 text-cap text-ink"><FaceStack people={friends.map(f => f.person)} size={22} />{friends[0].person.name} was here {dayWord(friends[0].at)}</span>}
        </button>
        {(c.dish || c.caption) && <p className="mt-1.5 text-[15px] leading-5 text-ink line-clamp-2">{c.dish && <b className="font-bold">{c.dish}</b>}{c.dish && c.caption ? '. ' : ''}<span className="text-soft">{c.caption}</span></p>}
        <div className="flex items-center justify-between -mr-2">
          <button type="button" onClick={() => nav(`/u/${c.author.username}`)} className="h-11 min-w-0 flex items-center gap-2 text-cap text-soft font-semibold" aria-label={`Filmed by ${c.author.name}, open profile`}><Face p={c.author} size={22} /><span className="truncate">{c.author.name} · {ago(c.at)}</span></button>
          <button type="button" onClick={() => setSheet({ type: 'clip', clip: c, place })} aria-label="More about this clip" className="w-11 h-11 grid place-items-center text-soft"><Icon.More size={20} /></button>
        </div>
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => nav(`/go/${place.key}`)} className="flex-1 min-w-0 h-[56px] mr-1 px-4 rounded-md bg-gold text-on-gold flex items-center gap-3 text-left" aria-label={`Go there: ${place.name}`}>
            <Icon.Go size={20} className="shrink-0" /><span className="min-w-0"><span className="block text-[16px] leading-5 font-extrabold">Go there</span><span className="block text-cap leading-4 font-bold opacity-80 truncate">{leg.real ? `${leg.text}${leg.ok ? `, ${leg.at}` : ''}` : leg.dist}</span></span>
          </button>
          <button type="button" aria-label={liked ? 'Unlike' : 'Like'} aria-pressed={liked} onClick={() => toggleLike(c)} className={`${quiet} ${liked ? 'text-accent' : ''}`}><span ref={heart}><Icon.Heart on={liked} size={25} /></span>{c.likes > 0 && num(c.likes)}</button>
          <button type="button" aria-label={`Comments, ${c.comments}`} onClick={() => setSheet({ type: 'comments', clip: c })} className={quiet}><Icon.Chat size={24} />{c.comments > 0 && num(c.comments)}</button>
          <button type="button" aria-label={saved ? `Remove ${place.name} from Saved` : `Save ${place.name}`} aria-pressed={saved} onClick={() => toggleSave(place)} className={`${quiet} ${saved ? 'text-accent' : ''}`}><span ref={mark}><Icon.Save on={saved} size={24} /></span></button>
        </div>
      </div>
    </section>)
}
const SEEN = new Set()

function Skeleton() { return <div className="h-full flex flex-col justify-end p-4 pb-5" data-testid="watch-bones" aria-label="Loading" role="status"><Bone className="h-4 w-32" /><Bone className="h-9 w-3/4 mt-2" /><Bone className="h-4 w-1/2 mt-3" /><Bone className="h-14 w-full mt-6" /></div> }

// Food first, then where to get it. The clip is stock and says so; the places under it are real and close.
// These fill Watch until people have filmed, and follow the real clips after that.
function CraveReel({ c, i, on, near, around }) {
  const { spot, now, openPlace, go, setCrave, gps, gpsState, findMe, phone } = useApp(), v = useRef(null)
  useEffect(() => { const el = v.current; if (!el) return; if (on) el.play().catch(() => {}); else el.pause() }, [on])
  const list = around.rows.filter(r => fits(c, r.place)), two = list.slice(0, 2)
  return (
    <section className="reel" data-i={i} data-crave={c.id} aria-label={c.title} style={tone(c, false)}>
      <img src={c.poster} alt="" draggable={false} className="absolute inset-0 w-full h-full object-cover" />
      {(on || near) && <video ref={v} src={c.video} poster={c.poster} muted loop playsInline preload={on ? 'auto' : 'metadata'} className="absolute inset-0 w-full h-full object-cover" />}
      <div aria-hidden className="absolute inset-x-0 top-0 h-28 pointer-events-none" style={{ background: 'linear-gradient(180deg, rgba(10,9,8,.6), rgba(10,9,8,0))' }} />
      <div aria-hidden className="absolute inset-x-0 bottom-0 h-[400px] max-h-[70%] pointer-events-none" style={{ background: 'linear-gradient(0deg, rgba(10,9,8,.95) 0, rgba(10,9,8,.8) 50%, rgba(10,9,8,0))' }} />
      <div data-over className="absolute inset-x-4 bottom-3.5 land:left-1/2 land:right-5">
        <h2 className="display text-[44px] leading-[46px] max-[359px]:text-[32px] max-[359px]:leading-[35px]">{c.title}?</h2>
        <div className={`mt-2 ${around.state === 'busy' && !two.length ? 'min-h-[124px]' : ''}`}>
          {two.map(({ place: p }) => { const leg = legOf(p, spot, now); return <button key={p.key} type="button" onClick={() => openPlace(p)} className="w-full min-h-[60px] flex items-center gap-3 text-left border-t border-[rgb(243_239_230/.16)] first:border-0"><span className="flex-1 min-w-0"><span className="block text-[17px] leading-[21px] font-extrabold semiwide truncate">{p.name}</span><span className="block mt-0.5 text-cap text-soft truncate">{leg.real ? leg.text : leg.dist}{leg.real && leg.ok && leg.arrive ? `, ${leg.arrive.toLowerCase()}` : ''}</span></span><Icon.ChevronRight size={18} className="text-soft shrink-0" /></button> })}
          {!two.length && (around.state === 'busy' ? <><Bone className="h-5 w-1/2 mt-3" /><Bone className="h-4 w-1/3 mt-2" /></> : <p className="pt-3 text-ui text-soft">{around.state === 'error' ? 'The map did not answer, so we cannot show places yet.' : 'We do not know one close by yet.'}</p>)}
        </div>
        <div className="mt-2 flex gap-2.5">
          <Button className="flex-1 min-w-0" onClick={() => { setCrave(list.length ? c.id : null); go('discover') }}>{list.length > 2 ? `See all ${list.length}` : 'See places'}</Button>
          {!gps && <Button variant="outline" disabled={gpsState === 'busy'} onClick={() => findMe().catch(() => go('discover'))}>{gpsState === 'busy' ? 'Looking' : 'Near me'}</Button>}
        </div>
        <p className="mt-2.5 text-mini text-soft" data-testid="stock">Example clip, not from these places.{i === 0 && phone.opens < 3 ? ' Swipe up for more.' : ''}</p>
      </div>
    </section>)
}

// Nothing posted near you yet: the nearest real place nobody has filmed, and one button to go be the first.
function FirstClip({ active }) {
  const { gps, gpsState, findMe, mine, nav, go, spot, now } = useApp(), near = useNear(1000, active && !!gps)
  const been = mine.map(c => byDbId(c.place_id)).find(Boolean), next = near.rows.map(r => ({ p: r.place, leg: legOf(r.place, spot, now) })).find(x => x.leg.ok), look = <button type="button" className="btn-tertiary" onClick={() => go('discover')}>See everything near you</button>
  const [text, main] = been ? [<>You have been to <b className="text-ink">{been.name}</b>. Show people what it is like.</>, <Button key="a" full icon={<Icon.Video size={20} />} onClick={() => nav(`/create/${been.key}`)}>Post a clip</Button>]
    : gps && next ? [<><b className="text-ink">{next.p.name}</b> is a {next.leg.text} away and nobody has filmed it. Go, check in, and show people what you get.</>, <Button key="b" full icon={<Icon.Go size={19} />} onClick={() => nav(`/go/${next.p.key}`)}>Go there</Button>]
    : gps ? ['Go eat somewhere, check in, and film what you get.', <Button key="c" full onClick={() => go('discover')}>See places near you</Button>]
    : [['denied', 'lost', 'none'].includes(gpsState) ? 'We could not see where you are, but you can still look around.' : 'Go eat somewhere, check in, and film what you get. We can show you what is close.', <Button key="d" full disabled={gpsState === 'busy'} onClick={() => findMe().catch(() => go('discover'))}>{gpsState === 'busy' ? 'Looking' : 'Find places near me'}</Button>]
  return <div className="h-full flex flex-col justify-end px-6 pb-5 pt-16 overflow-y-auto hide-scroll" data-testid="first-clip"><div className="fade-up"><h2 className="display text-[40px] leading-[43px] max-[359px]:text-[31px] max-[359px]:leading-[34px]">Be the first clip near you.</h2><p className="mt-3 text-body text-soft">{text}</p><div className="mt-6 flex flex-col items-center gap-1">{main}{(been || next) && look}</div></div></div>
}

export default function Watch({ active }) {
  const app = useApp(), { feed, blocks, load, refresh, phone, setP, spot, route, sheet, isFriend, go, places, setFood } = app
  const ref = useRef(null), [idx, setIdx] = useState(0), [tapped, setTapped] = useState(false)
  const on = active && !route.depth && !sheet, sound = phone.sound && tapped, wide = useLayout() === 'wide'
  const friends = phone.mode === 'friends'
  // Nearest half mile first, newest first inside it. The order only changes when the clips or your area change.
  const ids = (feed || []).map(c => c.id).join() + Object.keys(blocks).filter(b => blocks[b]).join(), at = `${spot.lat.toFixed(2)},${spot.lng.toFixed(2)},${spot.real}`
  const orderKeys = useMemo(() => byPlace(visible(feed, blocks).filter(c => !friends || isFriend(c.user_id))).map(r => ({ k: r.place.key, ring: Math.min(20, Math.ceil(legOf(r.place, spot, app.now).mi / 0.5)), at: r.clips[0].at })).sort((a, b) => a.ring - b.ring || b.at - a.at).map(x => x.k), [ids, at, friends, app.follows.length, places.size]) // eslint-disable-line react-hooks/exhaustive-deps
  const rows = useMemo(() => { const m = new Map(byPlace(visible(feed, blocks).filter(c => !friends || isFriend(c.user_id))).map(r => [r.place.key, r])); return orderKeys.map(k => m.get(k)).filter(Boolean) }, [feed, blocks, orderKeys]) // eslint-disable-line react-hooks/exhaustive-deps
  const want = !friends && !!feed, around = useNear(2600, active && want, 3), part = Math.floor(app.now.mins / 360)
  const hits = around.state === 'ok' ? CRAVES.filter(c => around.rows.some(r => fits(c, r.place))).map(c => c.id).join() : '' // foods you can really get close by come first
  const items = useMemo(() => [...rows.map(r => ({ k: r.place.key, row: r })), ...(want ? [...craveOrder(app.now.mins).sort((a, b) => hits.includes(b.id) - hits.includes(a.id)).map(c => ({ k: 'crave-' + c.id, crave: c })), ...(rows.length ? [] : [{ k: 'first' }])] : [])], [rows, want, part, hits]) // eslint-disable-line react-hooks/exhaustive-deps
  const list = items.map(r => r.k).join(), { pull, busy, drag } = usePull(ref, refresh, items.length > 0)
  useLayoutEffect(() => { const el = ref.current; if (!el) return; const i = Math.max(0, items.findIndex(r => r.k === KEEP)); el.scrollTop = i * el.clientHeight; setIdx(i) }, [list]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const f = e => { if (e.detail === 'watch') ref.current?.scrollTo({ top: 0, behavior: reduced() ? 'auto' : 'smooth' }) }; addEventListener('sb:top', f); return () => removeEventListener('sb:top', f) }, [])
  const cur = items[idx], food = active && cur ? cur.crave || (cur.row && foodOf(cur.row.place)) || null : null
  useEffect(() => { if (active) setFood(food?.id || null) }, [food?.id, active]) // eslint-disable-line react-hooks/exhaustive-deps
  const step = d => { const el = ref.current; el?.scrollTo({ top: (Math.round(el.scrollTop / el.clientHeight) + d) * el.clientHeight, behavior: reduced() ? 'auto' : 'smooth' }) }
  useEffect(() => { if (!on) return undefined; const h = e => { if (/^Arrow(Down|Up)$/.test(e.key)) { e.preventDefault(); step(e.key === 'ArrowDown' ? 1 : -1) } }; addEventListener('keydown', h); return () => removeEventListener('keydown', h) }, [on])
  const mode = (v, l) => <button type="button" key={v} onClick={() => { setP('mode', v); KEEP = null; buzz(5) }} aria-pressed={phone.mode === v} className={`h-11 px-2.5 text-[16px] ${phone.mode === v ? 'font-extrabold text-ink' : 'font-semibold text-ink/60'}`}>{l}</button>
  return (
    <div className="night bg-bg relative h-full wide:flex wide:justify-center wide:py-4" data-testid="watch">
      <div className="relative h-full wide:w-[430px] wide:rounded-[24px] wide:overflow-hidden wide:border wide:border-hair">
        <div className="absolute inset-x-0 top-[env(safe-area-inset-top)] z-20 h-14 px-2 flex items-center justify-between pointer-events-none [&>*]:pointer-events-auto [text-shadow:0_1px_4px_rgb(0_0_0/.5)]">
          <div className="flex" role="group" aria-label="Which places">{mode('near', 'Near you')}{mode('friends', 'Friends')}</div>
          {items[idx]?.row && <button type="button" onClick={() => { setTapped(true); setP('sound', tapped ? !phone.sound : true); buzz(5) }} aria-label={sound ? 'Turn sound off' : 'Turn sound on'} className="w-11 h-11 grid place-items-center">{sound ? <Volume2 size={22} /> : <VolumeX size={22} />}</button>}
        </div>
        <PullIndicator pull={pull} busy={busy} drag={drag} top={70} />
        {!feed ? (load.state === 'error' ? <div className="h-full grid place-items-center"><Failed text={load.msg} onRetry={() => refresh()} className="text-center" /></div> : <Skeleton />)
          : items.length === 0 ? <div className="h-full grid place-items-center overflow-y-auto pt-14"><Empty icon={Icon.Friends} title="Nothing from friends yet" text="When you and a friend follow each other, their clips show here." action={<><Button onClick={() => go('friends')}>Find your friends</Button><button type="button" className="btn-tertiary" onClick={() => setP('mode', 'near')}>Back to Near you</button></>} /></div>
          : <main ref={ref} onClickCapture={() => tapped || setTapped(true)} onScroll={e => { const el = e.currentTarget, i = Math.max(0, Math.min(items.length - 1, Math.round(el.scrollTop / Math.max(1, el.clientHeight)))); if (i !== idx) { setIdx(i); KEEP = items[i].k } }}
              className="feed !h-full" style={{ transform: pull ? `translateY(${pull * 0.6}px)` : undefined, transition: drag ? 'none' : 'transform .3s var(--ease-out)' }}>
              {items.map((r, i) => { const o = on && i === idx, n = active && Math.abs(i - idx) === 1
                return Math.abs(i - idx) > 3 ? <section key={r.k} className="reel" data-k={r.k} /> : r.row ? <Reel key={r.k} row={r.row} i={i} on={o} near={n} sound={sound} /> : r.crave ? <CraveReel key={r.k} c={r.crave} i={i} on={o} near={n} around={around} /> : <section key={r.k} className="reel"><FirstClip active={active} /></section> })}
            </main>}
      </div>
      {wide && items.length > 1 && <div className="self-center ml-4 flex flex-col gap-3"><button type="button" aria-label="Previous place" disabled={idx <= 0} onClick={() => step(-1)} className="w-12 h-12 rounded-md border border-line grid place-items-center disabled:opacity-40"><Icon.ChevronDown size={22} className="rotate-180" /></button><button type="button" aria-label="Next place" disabled={idx >= items.length - 1} onClick={() => step(1)} className="w-12 h-12 rounded-md border border-line grid place-items-center disabled:opacity-40"><Icon.ChevronDown size={22} /></button></div>}
    </div>)
}
