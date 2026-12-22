// Watch.jsx — one screen is one PLACE, right now. Swipe up: the next place. Swipe sideways, or tap the edge: more clips from this one.
// Order: your practice clip, real places (open first), the labelled demo, a real place to go to, then foods you can get close by.
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useApp } from './store'
import { legOf, byDbId, nextOpen, openNear, sortOpen, craveNear } from './places'
import { openState } from './hours'
import { useNear } from './near'
import { CRAVES, craveOrder, foodOf, tone } from './crave'
import { watchRows, demoRows, mediaUrl, coverUrl, dayOnly } from './feed'
import { heartAt, buzz, reduced } from './fx'
import { usePull, PullIndicator } from './pull'
import { useLongPress } from './interact'
import { pop, drop, run, useOnChange, EASE } from './motion'
import { useLayout } from './layout'
import { ems, useFrame } from './fit'
import { RealNext } from './DemoGo'
import { Icon, Bite, OpenStatus, BigName, Face, Food, Who, Failed, Bone, FaceStack, ago, dayWord } from './ui'

const num = n => (n >= 10000 ? Math.round(n / 1000) + 'K' : n >= 1000 ? (n / 1000).toFixed(1).replace('.0', '') + 'K' : String(n))
const low = t => t.charAt(0).toLowerCase() + t.slice(1)
/** What to call saving a place that is shut now. */
export const saveFor = st => (/tomorrow|day$/.test(st.label || '') || st.open || st.label === 'Closed' ? 'Save for tomorrow' : 'Save for later')
let KEEP = null, FRESH = null // the place you were on, and the practice clip already shown first; both for this visit
const SEEN = new Set()

// One clip. The video exists only when it is on screen or next in line.
const Slide = memo(function Slide({ c, mode, show, sound, fill, onEnd, loop, onSide }) { // mode: 'play' | 'ready' | 'off'
  const v = useRef(null), [bad, setBad] = useState(false), cover = coverUrl(c), [paused, setPaused] = useState(false)
  const wait = on => fill.current?.parentElement?.toggleAttribute('data-wait', on)
  const play = () => { const el = v.current; if (!el) return; el.muted = !sound; el.play().catch(() => { el.muted = true; el.play().catch(() => {}) }) }
  useEffect(() => { const el = v.current; if (!el) return; if (mode === 'play') { setPaused(false); wait(el.readyState < 3); play() } else { el.pause(); if (mode === 'ready') el.currentTime = 0 } }, [mode, bad]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (v.current) v.current.muted = !sound }, [sound])
  // A photo stays 5 seconds, then moves on like a clip does.
  useEffect(() => { if (mode !== 'play' || c.kind !== 'image' || loop || reduced()) return undefined; if (fill.current) { fill.current.style.transition = 'none'; fill.current.style.transform = 'scaleX(0)'; fill.current.getBoundingClientRect(); fill.current.style.transition = 'transform 5s linear'; fill.current.style.transform = 'scaleX(1)' } const t = setTimeout(onEnd, 5000); return () => clearTimeout(t) }, [mode, c.kind, loop]) // eslint-disable-line react-hooks/exhaustive-deps
  const time = e => { const el = e.currentTarget, f = fill.current; if (mode === 'play' && f && el.duration) { wait(false); f.style.transition = el.currentTime < 0.3 ? 'none' : 'transform .26s linear'; f.style.transform = `scaleX(${el.currentTime / el.duration})` } }
  const tap = e => {
    if (e.detail === 0) return
    const r = e.currentTarget.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, side = loop ? 0 : x > 2 / 3 ? 1 : x < 1 / 3 ? -1 : 0
    if (side) { onSide(side); return }
    const el = v.current; if (!el || bad) return; if (el.paused) { setPaused(false); play() } else { el.pause(); setPaused(true) }
  }
  return (
    <div data-slide data-clip={c.id} onClick={tap}>
      {cover && show && <img src={cover} alt={c.dish || ''} draggable={false} decoding="async" fetchPriority={mode === 'play' ? 'high' : 'low'} className="absolute inset-0 w-full h-full object-cover" />}
      {c.kind === 'video' && !bad && mode !== 'off' && <video ref={v} src={mediaUrl(c)} muted playsInline loop={loop} preload={mode === 'play' ? 'auto' : 'metadata'} onEnded={onEnd} onTimeUpdate={time} onWaiting={() => mode === 'play' && wait(true)} onPlaying={() => wait(false)} onError={() => { wait(false); setBad(true) }} onLoadedMetadata={e => { if (!e.currentTarget.videoWidth) setBad(true) }} className="absolute inset-0 w-full h-full object-cover" />}
      {bad && <p className="absolute inset-x-8 top-[30%] text-center text-ui font-semibold bg-[rgb(34_19_12/.8)] rounded-md px-4 py-3" data-testid="cant-play">This clip was filmed in a format this phone cannot play. The place is still real.</p>}
      {paused && mode === 'play' && !bad && <span aria-hidden className="absolute inset-0 grid place-items-center pointer-events-none"><Icon.Play size={64} className="on-clip text-white dropin" /></span>}
    </div>)
})

const Act = ({ label, n, on, hold, children, ...p }) => <button type="button" aria-label={label} aria-pressed={on} className={`rail-act pointer-events-auto ${on ? '!text-[#FFB81C]' : ''}`} {...p}><span ref={hold}>{children}</span>{n > 0 && <span className="tabular">{num(n)}</span>}</button>

function Reel({ row, i, on, near, ready, sound, around, hint }) {
  const app = useApp(), { likes, toggleLike, toggleSave, isSaved, openPlace, setSheet, nav, now, spot, gps, whereLabel, friendsAt, log, go, setCrave } = app
  const { place, clips, demo } = row, [k, setK] = useState(0), box = useRef(null), fill = useRef(null), last = useRef(null), heart = useRef(null), mark = useRef(null), side = useRef(0)
  const W = Math.min(useFrame(), useLayout() === 'wide' ? 430 : 480), c = clips[Math.min(k, clips.length - 1)], leg = legOf(place, spot, now), st = openState(place, now), shut = !demo && !leg.ok
  const liked = !!likes[c.id], saved = isSaved(place), friends = friendsAt(place).filter(f => f.person.id !== c.user_id) // whoever filmed it is named already
  useOnChange(liked, (p, v) => pop(heart.current, v ? 1.3 : 0.85)); useOnChange(saved, (p, v) => { if (v) drop(mark.current) })
  // A view counts after two seconds on screen, once per clip per visit.
  useEffect(() => { if (!on || SEEN.has(c.id)) return undefined; const t = setTimeout(() => { SEEN.add(c.id); log('clip_view', place, c) }, 2000); return () => clearTimeout(t) }, [on, c.id]) // eslint-disable-line react-hooks/exhaustive-deps
  // You just posted here: a fresh row, so yours plays first. (Any other new clip: the browser stays on the one you watch.)
  const own0 = clips[0].mine && clips[0].fresh ? clips[0].id : 'row'
  useLayoutEffect(() => { setK(0) }, [own0])
  const step = d => { const el = box.current, to = k + d; if (!el || clips.length < 2 || to < 0) return; el.scrollTo({ left: (to % clips.length) * el.clientWidth, behavior: reduced() || to === clips.length ? 'auto' : 'smooth' }) }
  const stepNow = useRef(step); stepNow.current = step
  useEffect(() => { if (!on) return undefined; const h = e => { if (/^Arrow(Left|Right)$/.test(e.key)) stepNow.current(e.key === 'ArrowRight' ? 1 : -1) }; addEventListener('keydown', h); return () => { removeEventListener('keydown', h); clearTimeout(side.current) } }, [on])
  const lp = useLongPress(() => { buzz(10); setSheet({ type: 'clip', clip: c, place }) }, 420)
  // Double tap = like, anywhere. A tap at the edge waits that long before it moves on; a pause does not have to, the second tap plays again.
  const onSide = d => { clearTimeout(side.current); side.current = setTimeout(() => stepNow.current(d), 230) }
  const tap = e => { if (e.target.closest('button,a')) return; const t = performance.now(), p = last.current; if (p && t - p.t < 300 && Math.hypot(e.clientX - p.x, e.clientY - p.y) < 34) { last.current = null; clearTimeout(side.current); heartAt(e.currentTarget, e.clientX, e.clientY); if (!liked) toggleLike(c) } else last.current = { t, x: e.clientX, y: e.clientY } }
  const food = demo && CRAVES.find(x => x.id === foodOf(place).id), real = food && around.rows.filter(r => food.re.test(r.place.name) || food.re.test(r.place.cuisine || '')).length
  const other = shut ? nextOpen(place, spot, now) : null, own = demo && c.mine
  return (
    <section className="reel" data-i={i} data-place={place.key} aria-label={place.name} style={tone(foodOf(place), false)} onClick={tap} {...lp}>
      <div key={own0} ref={box} className="clip-row" onScroll={e => { const n = Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)); if (n !== k) { setK(n); if (fill.current) fill.current.style.transform = 'scaleX(0)' } }}>
        {clips.map((x, n) => <Slide key={x.id} c={x} fill={fill} sound={sound} loop={clips.length === 1} onEnd={() => step(1)} onSide={onSide} show={on ? n === k || (n === k + 1 && ready) : near && n === 0} mode={on && n === k ? 'play' : (near && ready && n === 0) || (on && ready && n === k + 1) ? 'ready' : 'off'} />)}
      </div>
      <div aria-hidden className="shade-top" /><div aria-hidden className="shade-foot" />
      {/* how far into this place you are: one bar per clip */}
      <div data-pass className="absolute left-4 right-4 top-[calc(env(safe-area-inset-top)+56px)] pointer-events-none">
        <div aria-hidden className="flex gap-1">{clips.map((x, n) => <span key={x.id} className="bar"><span ref={n === k ? fill : undefined} style={{ transform: n < k ? 'scaleX(1)' : n > k ? 'scaleX(0)' : undefined }} /></span>)}</div>
        <div className="on-clip mt-2 flex justify-between text-mini font-semibold">{clips.length > 1 ? <span className="tabular">{Math.min(k, clips.length - 1) + 1} of {clips.length}</span> : <span />}{hint && <span className="flex items-center gap-1">Swipe up for more<Icon.ChevronDown size={13} className="rotate-180" /></span>}</div>
      </div>

      <div data-over data-pass className="foot absolute inset-x-4 land:right-6 pointer-events-none [&_:is(button,a)]:pointer-events-auto">
        <div className="flex items-end justify-between gap-3 ">
          <div className="min-w-0 flex-1 [text-shadow:0_1px_3px_rgb(0_0_0/.4)]">
            <button type="button" onClick={() => openPlace(place)} className="block max-w-full text-left" aria-label={`Open ${place.name}`}>
              {demo ? <span className="block text-cap font-semibold">Made up place</span> : <OpenStatus place={place} className={`text-[14px] leading-5 ${st.open ? '' : '!text-white'}`} />}
              <span data-place-name className="block mt-1"><BigName as="h2" name={place.name} max={52} lines={2} width={W - 92} className="line-clamp-3" /></span>
            </button>
            {c.dish && <p className="human text-say2 mt-2 line-clamp-2">{c.dish}</p>}
            {c.caption && <p className="when-tall mt-1 text-ui line-clamp-2">{c.caption}</p>}
            {friends.length > 0 && <p className="when-tall mt-2 flex items-center gap-2 text-cap font-semibold"><FaceStack people={friends.map(f => f.person)} size={22} /><span className="truncate">{friends[0].person.name} was here{friends[0].demo ? '' : ' ' + dayWord(friends[0].at)}</span></p>}
            <div className="mt-2 text-cap font-semibold text-soft">{own ? <span>You, only on this phone</span> : demo ? <Who p={c.author} onDemo={() => setSheet({ type: 'demo' })} /> : c.anon ? <span>A member, {dayOnly(c.at)}</span> : <span className="block truncate">{c.author.name}, {ago(c.at)}{/\d[mhd]$/.test(ago(c.at)) ? ' ago' : ''}</span>}</div>
          </div>
          <div className="-mr-2 -mb-2 shrink-0 flex flex-col items-center land:absolute land:right-0 land:bottom-0 land:flex-row land:items-end land:gap-1">
            {!c.anon && !own && <button type="button" onClick={() => nav(`/u/${c.author.username}`)} className="when-tall mb-2 rounded-full" aria-label={`Filmed by ${c.author.name}, open profile`}><Face p={c.author} size={44} ring /></button>}
            <Act label={liked ? 'Unlike' : 'Like'} on={liked} n={c.likes} hold={heart} onClick={() => toggleLike(c)}><Icon.Heart solid size={29} /></Act>
            {c.comments > 0 && <Act label={`Comments, ${c.comments}`} n={c.comments} onClick={() => setSheet({ type: 'comments', clip: c })}><Icon.Chat size={27} /></Act>}
            <Act label={`Send ${place.name} to a friend`} onClick={() => setSheet({ type: 'share', place, clip: c })}><Icon.Share size={28} /></Act>
            {!shut && <Act label={saved ? `Remove ${place.name} from Saved` : `Save ${place.name}`} on={saved} hold={mark} onClick={() => toggleSave(place)}><Icon.Save solid size={27} /></Act>}
            <Act label="More about this clip" onClick={() => setSheet({ type: 'clip', clip: c, place })}><Icon.More size={25} /></Act>
          </div>
        </div>
        <div className="mt-4 land:max-w-[min(400px,100cqw-300px)]">
          {shut ? <Bite icon={<span ref={mark}><Icon.Save solid /></span>} done={saved} onClick={() => toggleSave(place)} aria-label={saved ? `Remove ${place.name} from Saved` : `Save ${place.name}`} sub={st.open ? 'Closes before you get there' : undefined}>{saved ? 'Saved' : saveFor(st)}</Bite>
            : <Bite mins={leg.real ? leg.mins : undefined} icon={<Icon.Go />} sub={demo ? 'Practice, no walking' : leg.real ? leg.arrive : leg.dist} onClick={() => nav(`/go/${place.key}`)} aria-label={`Go there: ${place.name}`}>Go there</Bite>}
        </div>
        {(shut || real > 0) && <div className="-mb-5 mt-1 flex gap-x-6 text-white [&>button]:decoration-white">
          {shut && <button type="button" className="btn-text" onClick={() => nav(`/go/${place.key}`)} aria-label={`Go there: ${place.name}`}>Go there</button>}
          {other && <button type="button" className="btn-text min-w-0" onClick={() => openPlace(other.place)}><span className="truncate">Open now: {other.place.name}{other.leg.real ? `, ${other.leg.mins} min` : ''}</span></button>}
          {real > 0 && <button type="button" className="btn-text" onClick={() => { setCrave(food.id); go('discover') }}>Real {low(food.many)} near {gps ? 'you' : whereLabel}: {real} place{real === 1 ? '' : 's'}</button>}
        </div>}
      </div>
    </section>)
}

function Skeleton() { return <div className="h-full flex flex-col justify-end px-4 pb-[calc(28px+var(--under))]" data-testid="watch-bones" aria-label="Loading" role="status"><Bone className="h-4 w-32 rounded-[8px]" /><Bone className="h-12 w-3/5 mt-2" /><Bone className="h-5 w-2/5 mt-3 rounded-[8px]" /><Bone className="h-[60px] w-full mt-6" /></div> }

// Food first, then where to get it. The clip is stock and says so; the places under it are real and close.
// These fill Watch until people have filmed, and follow the real clips after that.
function CraveReel({ c, i, on, near, around, rows, hint }) {
  const { spot, now, openPlace, nav, go, setCrave } = useApp(), v = useRef(null), land = useLayout() === 'land', W = Math.min(useFrame(), useLayout() === 'wide' ? 430 : 480)
  useEffect(() => { const el = v.current; if (!el) return; if (on) el.play().catch(() => {}); else el.pause() }, [on])
  const list = sortOpen(rows.map(r => r.place), spot, now), two = list.slice(0, 2), one = list.length < 3 && two[0]?.kind !== 'closed' ? two[0] : null, word = `${c.short}?`
  return (
    <section className="reel" data-i={i} data-crave={c.id} aria-label={c.title} style={tone(c, false)}>
      <img src={c.poster} alt="" draggable={false} className="absolute inset-0 w-full h-full object-cover" />
      {(on || near) && <video ref={v} src={c.video} poster={c.poster} muted loop playsInline preload={on ? 'auto' : 'metadata'} className="absolute inset-0 w-full h-full object-cover" />}
      <div aria-hidden className="shade-top" /><div aria-hidden className="shade-foot" style={{ opacity: .55 }} />
      {hint && <p className="on-clip absolute right-4 top-[calc(env(safe-area-inset-top)+60px)] flex items-center gap-1 text-mini font-semibold">Swipe up for more<Icon.ChevronDown size={13} className="rotate-180" /></p>}
      <div className="absolute inset-x-3 bottom-[calc(20px+var(--under))] land:left-auto land:right-6 land:w-[400px]">
        <h2 className="crave-word display" style={{ fontSize: Math.floor(Math.min(land ? 88 : 128, (W - 34) / ems(word))) }}>{word}</h2>
        <div className="day relative rounded-card bg-white p-4 pt-2.5">
          <Food id={c.cut} px={land ? 112 : two.length < 2 ? 128 : 150} eager={on} shadow className="absolute -right-[34px] -top-[62px] land:-top-[44px]" />
          <div className="divide-y divide-hair pr-[92px]">
            {two.map(({ place: p, leg }) => { const st = openState(p, now); return <button key={p.key} type="button" onClick={() => openPlace(p)} className="w-full min-h-[60px] py-2 text-left" aria-label={`Open ${p.name}`}><span className="block text-t4 font-bold line-clamp-2 [overflow-wrap:anywhere]">{p.name}</span><span className="block mt-0.5 text-cap font-semibold text-muted">{!leg.ok && st.known && !st.open ? st.label : leg.real ? `${leg.text}${leg.ok ? `, ${low(leg.arrive)}` : ', closes too soon'}` : leg.dist}</span></button> })}
            {!two.length && (around.state === 'error' ? <p className="py-4 text-ui">The map did not answer, so we cannot show places yet.</p> : <div className="py-3 min-h-[120px]"><Bone className="h-5 w-3/4 rounded-[8px]" /><Bone className="h-4 w-1/2 mt-2 rounded-[8px]" /></div>)}
          </div>
          {one ? <Bite className="mt-3" mins={one.leg.real ? one.leg.mins : undefined} icon={<Icon.Go />} onClick={() => nav(`/go/${one.place.key}`)} aria-label={`Go there: ${one.place.name}`}>Go there</Bite>
            : <Bite className="mt-3" onClick={() => { setCrave(list.length ? c.id : null); go('discover') }}>{list.length > 2 ? `See all ${list.length}` : 'See places'}</Bite>}
          <p className="mt-3 text-mini font-semibold text-muted" data-testid="stock">Example clip, not from these places.</p>
        </div>
      </div>
    </section>)
}

// Nothing posted near you yet: the nearest real place nobody has filmed, and one button to go be the first.
function FirstClip({ active }) {
  const { gps, gpsState, findMe, mine, nav, go, spot, now } = useApp(), near = useNear(1000, active && !!gps), layout = useLayout(), W = Math.min(useFrame(), layout === 'wide' ? 430 : 480), short = layout === 'phone' && innerHeight < 640
  const been = mine.map(c => byDbId(c.place_id)).find(Boolean), next = openNear(spot, now, 1, near.rows.map(r => r.place))[0], look = <button type="button" className="btn-text" onClick={() => go('discover')}>See everything near you</button>
  const [text, main] = been ? [<>You have been to <b>{been.name}</b>. Show people what it is like.</>, <Bite key="a" icon={<Icon.Camera />} onClick={() => nav(`/create/${been.key}`)}>Post a photo or clip</Bite>]
    : gps && next ? [<><b>{next.place.name}</b> is a {next.leg.text} away and nobody has filmed it. Go, check in, and show people what you get.</>, <Bite key="b" mins={next.leg.mins} onClick={() => nav(`/go/${next.place.key}`)}>Go there</Bite>]
    : gps ? ['Go eat somewhere, check in, and film what you get.', <Bite key="c" onClick={() => go('discover')}>See places near you</Bite>]
    : [['denied', 'lost', 'none'].includes(gpsState) ? 'We could not see where you are, but you can still look around.' : 'Go eat somewhere, check in, and film what you get. We can show you what is close.', <Bite key="d" icon={<Icon.Locate />} busy={gpsState === 'busy'} onClick={() => findMe().catch(() => go('discover'))}>Use my location</Bite>]
  return (
    <div className="day on-food relative h-full overflow-hidden" data-testid="first-clip" style={tone(null)}>
      <span aria-hidden className="absolute rounded-full bg-circle w-[360px] h-[360px] -right-[110px] bottom-[120px] land:bottom-0" />
      <Food id="burger_hero" px={short ? 170 : 300} eager shadow className={`absolute ${short ? '-right-[40px] bottom-[calc(100px+var(--under))]' : '-right-[64px] bottom-[calc(118px+var(--under))] land:bottom-4'}`} />
      <div className="relative h-full flex flex-col px-5 pt-[calc(env(safe-area-inset-top)+72px)] pb-[calc(28px+var(--under))] land:pt-14 land:max-w-[440px]">
        <BigName as="h2" name="Be the first near you" max={short ? 52 : 64} lines={2} width={Math.min(W, 420) - 40} /><p className={`mt-3 font-semibold max-w-[300px] ${short ? 'text-ui' : 'text-body land:text-ui'}`}>{text}</p>
        <div className="mt-auto">{main}{(been || next) && <div className="-mb-5 mt-1">{look}</div>}</div>
      </div>
    </div>)
}

export default function Watch({ active }) {
  const app = useApp(), { feed, blocks, load, refresh, phone, setP, spot, now, gps, whereLabel, route, sheet, setSheet, isFriend, places, setFood, demo, demoOn, demoPlaces, guest } = app
  const ref = useRef(null), [ready, setReady] = useState(false), [idx, setIdx] = useState(0), [tapped, setTapped] = useState(false), nowRef = useRef(now); nowRef.current = now
  const on = active && !route.depth && !sheet, sound = phone.sound && tapped, wide = useLayout() === 'wide'
  // Friends: only when a friend, real or demo, has a clip there.
  const hasFriends = (feed || []).some(c => !blocks[c.user_id] && isFriend(c.user_id)) || (demoOn && demoPlaces.length > 0 && demo.clips.some(c => demo.isFriend(c.user_id) && demoPlaces.some(p => p.id === c.place_id)))
  const friends = phone.mode === 'friends' && hasFriends, who = friends ? isFriend : null
  // Open first, then the nearest half mile, then newest. The order changes only when the clips or your area do, or when you come back to Watch: never under your thumb.
  const ids = (feed || []).map(c => c.id).join() + Object.keys(blocks).filter(b => blocks[b]).join(), at = `${spot.lat.toFixed(2)},${spot.lng.toFixed(2)},${spot.real}`
  const order = useMemo(() => watchRows(feed, blocks, spot, nowRef.current, who).map(r => r.k), [ids, at, friends, app.follows.length, places.size, active, Math.floor(now.mins / 60)]) // eslint-disable-line react-hooks/exhaustive-deps
  const rows = useMemo(() => { const m = new Map(watchRows(feed, blocks, spot, nowRef.current, who).map(r => [r.k, r])); return order.map(k => m.get(k)).filter(Boolean) }, [feed, blocks, order]) // eslint-disable-line react-hooks/exhaustive-deps
  const practice = useMemo(() => demoRows(demo, demoPlaces, who), [demo, demoPlaces, friends]) // eslint-disable-line react-hooks/exhaustive-deps
  const want = !friends && !!feed, around = useNear(2600, active && want, 3), part = Math.floor(now.mins / 360)
  const craves = want ? craveNear(craveOrder(now.mins), around.rows, around.state, feed || []).filter(x => !x.empty && !practice.some(r => r.clips.some(c => c.url === x.crave.video))) : []
  const two = want && practice.length ? openNear(spot, now, 2, around.rows.map(r => r.place), 3) : [], next = two.length > 0
  const sorted = [...craves].sort((a, b) => !!b.n - !!a.n), foods = sorted.map(x => x.crave.id + !!x.n).join() // foods you can really get close by come first
  const items = useMemo(() => {
    const lead = practice.filter(r => r.lead), rest = practice.filter(r => !r.lead), item = r => ({ k: r.k, row: r }), real = next ? [{ k: 'real-next', next: true }] : []
    const demos = rest.map(item), early = demo.done && !rows.length // the practice is over: the real one moves up
    const first = [...lead.map(item), ...rows.map(item)]
    const l = early ? [...first, ...(first.length ? [] : demos.splice(0, 1)), ...real, ...demos] : [...first, ...demos, ...real]
    return want ? [...l, ...sorted.map(x => ({ k: 'crave-' + x.crave.id, crave: x.crave })), ...(rows.length || practice.length ? [] : [{ k: 'first' }])] : l
  }, [rows, practice, want, part, foods, next, demo.done]) // eslint-disable-line react-hooks/exhaustive-deps
  const list = items.map(r => r.k).join(), { pull, busy, drag } = usePull(ref, refresh, items.length > 0), lead = practice.find(r => r.lead)?.clips[0].id || null
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return
    if (lead && lead !== FRESH) { FRESH = lead; KEEP = null } // you just made one: it plays first
    const at = items.findIndex(r => r.k === KEEP), i = at >= 0 ? at : KEEP ? Math.min(idx, items.length - 1) : 0; el.scrollTop = i * el.clientHeight; setIdx(i)
  }, [list, lead]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const f = e => { if (e.detail === 'watch') ref.current?.scrollTo({ top: 0, behavior: reduced() ? 'auto' : 'smooth' }) }; addEventListener('sb:top', f); return () => removeEventListener('sb:top', f) }, [])
  const cur = items[idx], food = active && cur ? cur.crave || (cur.row && foodOf(cur.row.place)) || (cur.next && two[0] && foodOf(two[0].place)) || null : null
  useEffect(() => { if (active) setFood(food?.id || null) }, [food?.id, active]) // eslint-disable-line react-hooks/exhaustive-deps
  const step = d => { const el = ref.current; el?.scrollTo({ top: (Math.round(el.scrollTop / el.clientHeight) + d) * el.clientHeight, behavior: reduced() ? 'auto' : 'smooth' }) }
  useEffect(() => { if (!on) return undefined; const h = e => { if (/^Arrow(Down|Up)$/.test(e.key)) { e.preventDefault(); step(e.key === 'ArrowDown' ? 1 : -1) } }; addEventListener('keydown', h); return () => removeEventListener('keydown', h) }, [on])
  // First visit: the next place looks round the corner once, so you know it is there.
  useEffect(() => {
    if (!on || phone.peeked || idx || items.length < 2 || reduced()) return undefined
    const t = setTimeout(() => { const up = 'translateY(calc(-28px - var(--under)))'; run(ref.current?.querySelectorAll('.reel')[1], [{ transform: 'none', easing: EASE.out }, { transform: up, offset: 0.35 }, { transform: up, offset: 0.6, easing: EASE.drawer }, { transform: 'none' }], { duration: 1200, id: 'peek' }); setP('peeked', true) }, 2400)
    return () => clearTimeout(t)
  }, [on, idx, items.length > 1]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (ready) return undefined; const el = ref.current, f = () => setReady(true), t = setTimeout(f, 6000); el?.addEventListener('playing', f, true); return () => { clearTimeout(t); el?.removeEventListener('playing', f, true) } }, [ready, !!feed]) // the next clip waits until this one plays
  const hint = i => i === 0 && phone.opens <= 3 && items.length > 1, area = () => setSheet({ type: 'area' })
  const tab = (v, l, click = () => { setP('mode', v); KEEP = null; buzz(5) }, more) => <button type="button" key={v} onClick={click} aria-pressed={(friends ? 'friends' : 'near') === v} aria-label={more ? `${l}, change where you start from` : undefined} className={`h-11 px-2 flex items-center gap-1 text-[17px] font-bold ${(friends ? 'friends' : 'near') === v ? 'text-white' : 'text-white/75'}`}>{l}{more && <Icon.ChevronDown size={15} />}</button>
  const light = cur && !cur.row && !cur.crave // a colour page, not a video
  return (
    <div className="night bg-bg relative h-full wide:flex wide:justify-center wide:py-4" data-testid="watch">
      <div className="relative h-full wide:w-[430px] wide:rounded-card wide:overflow-hidden">
        <div className={`absolute inset-x-0 top-[env(safe-area-inset-top)] z-20 h-14 px-2 flex items-center justify-between pointer-events-none [&>*]:pointer-events-auto ${light ? '[&_button]:!text-current' : 'on-clip'}`} style={light ? { color: cur.next && food ? food.tone[1] : '#22130C' } : undefined}>
          <div className="flex gap-1" role="group" aria-label="Which places">{tab('near', whereLabel, friends ? undefined : gps ? () => step(-idx) : area, !friends && !gps)}{hasFriends && tab('friends', 'Friends')}</div>
          {cur?.row?.clips.some(c => c.kind === 'video') && <button type="button" onClick={() => { setTapped(true); setP('sound', tapped ? !phone.sound : true); buzz(5) }} aria-label={sound ? 'Turn sound off' : 'Turn sound on'} className="w-11 h-11 grid place-items-center text-white">{sound ? <Icon.Sound size={25} /> : <Icon.Mute size={25} />}</button>}
        </div>
        <PullIndicator pull={pull} busy={busy} drag={drag} top={70} />
        {!feed ? (load.state === 'error' ? <div className="day h-full bg-bg grid place-items-center"><Failed text={load.msg} onRetry={() => refresh()} /></div> : <Skeleton />)
          : <main ref={ref} onClickCapture={() => tapped || setTapped(true)} onScroll={e => { const el = e.currentTarget, i = Math.max(0, Math.min(items.length - 1, Math.round(el.scrollTop / Math.max(1, el.clientHeight)))); if (i !== idx) { setIdx(i); KEEP = items[i].k; if (!phone.peeked) setP('peeked', true) } }}
              className="feed !h-full" style={{ transform: pull ? `translateY(${pull * 0.6}px)` : undefined, transition: drag ? 'none' : 'transform .3s var(--ease-out)' }}>
              {items.map((r, i) => { const o = on && i === idx, n = active && Math.abs(i - idx) === 1
                return Math.abs(i - idx) > 1 ? <section key={r.k} className="reel" data-k={r.k} data-place={r.row?.place.key} data-crave={r.crave?.id} /> : r.row ? <Reel key={r.k} row={r.row} i={i} on={o} near={n} ready={ready} sound={sound} around={around} hint={hint(i)} /> : r.crave ? <CraveReel key={r.k} c={r.crave} i={i} on={o} near={n} around={around} rows={craves.find(x => x.crave.id === r.crave.id)?.rows || []} hint={hint(i)} />
                  : <section key={r.k} className="reel" data-k={r.k}>{r.next ? <RealNext two={two} guest={guest} /> : <FirstClip active={active} />}</section> })}
            </main>}
      </div>
      {wide && items.length > 1 && <div className="self-center ml-4 flex flex-col gap-3"><button type="button" aria-label="Previous place" disabled={idx <= 0} onClick={() => step(-1)} className="icon-btn !w-12 !h-12 disabled:opacity-40"><Icon.ChevronDown size={22} className="rotate-180" /></button><button type="button" aria-label="Next place" disabled={idx >= items.length - 1} onClick={() => step(1)} className="icon-btn !w-12 !h-12 disabled:opacity-40"><Icon.ChevronDown size={22} /></button></div>}
    </div>)
}
