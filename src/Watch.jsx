// Watch.jsx — one screen is one PLACE you could eat at right now. Swipe up: the next one. Swipe sideways: more clips from this one.
// Like TikTok and Reels, so nobody has to learn it: tap = pause and play, double tap = like, hold = more, slide along the bar at the top = look for a moment.
// The order of the cards is in order.js, the video elements and the sound are in sound.js.
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useApp, setSeen } from './store'
import { PLACES, miles, legOf, byDbId, nextOpen, openNear, sortOpen, craveNear } from './places'
import { openState } from './hours'
import { useNear } from './near'
import { CRAVES, MORE, craveOrder, foodOf, tone } from './crave'
import { watchRows, demoRows, mediaUrl, coverUrl, dayOnly } from './feed'
import { order, keepSeen, inOrder, stopSays } from './order'
import { kept, keep } from './kept'
import { claim, letGo, start, unlock, wake, hasSound, mix, players, isHeld } from './sound'
import { heartAt, buzz, reduced } from './fx'
import { usePull, PullIndicator } from './pull'
import { useLongPress } from './interact'
import { pop, popIn, drop, run, useOnChange, EASE } from './motion'
import { later } from './later'
import { useAge } from './quiet/state'
import { useLayout } from './layout'
import { ems, useFrame } from './fit'
import { Icon, Bite, Button, OpenStatus, BigName, Face, Food, Failed, Bone, FaceStack, ago, dayWord } from './kit'
import './watch.css'

/** After nine nobody is sent to a door we do not know to be open. The same clock as in Pick. */
const LATE = m => m >= 1260 || m < 300
const num = n => (n >= 10000 ? Math.round(n / 1000) + 'K' : n >= 1000 ? (n / 1000).toFixed(1).replace('.0', '') + 'K' : String(n))
const low = t => t.charAt(0).toLowerCase() + t.slice(1)
/** What to call saving a place that is shut now. */
export const saveFor = st => (/tomorrow|day$/.test(st.label || '') || st.open || st.label === 'Closed' ? 'Save for tomorrow' : 'Save for later')
// For this visit: the card you were on (and which clip of it), the practice clip already shown first, whether you chose a place (then nobody asks "Hungry yet?"), what you have seen.
// BACK = the page started again within half an hour: open on that card, not at the top.
const BACK = kept()
let KEEP = BACK?.k || null, CLIP = BACK?.clip || null, FRESH = null, CHOSE = !!BACK?.chose, NOW = null
const SEEN = new Set()

// ============================================================ one moving picture
/** The photo, and one of the three players over it. mode: play | hold (paused by you) | ready (next in line) | off. */
const Film = memo(function Film({ src, cover, alt = '', mode, loud, loop, show, fill, onEnd, onHeard, eager, real }) {
  const host = useRef(null), me = useRef(null), cb = useRef({}), [bad, setBad] = useState(false), [blocked, setBlocked] = useState(false)
  cb.current = { onEnd, onHeard, loud, mode, fill }
  const wait = on => cb.current.fill?.current?.parentElement?.toggleAttribute('data-wait', on)
  if (!me.current) me.current = {
    mode: 'off', playing: (_e, v) => { wait(false); setBlocked(false); cb.current.onHeard?.(hasSound(v)) }, waiting: () => cb.current.mode === 'play' && wait(true), ended: () => cb.current.onEnd?.(), bad: (_e, v) => { wait(false); setBad(b => (b === 'format' || !v.error || v.error.code === 3 ? 'format' : 'load')) }, // Safari gives code 4 for a lost signal too, so only what is certain is called a format
    time: (_e, v) => { const f = cb.current.fill?.current; if (cb.current.mode !== 'play' || !v.duration) return; wait(false); if (f) { f.style.transition = v.currentTime < 0.3 ? 'none' : 'transform .26s linear'; f.style.transform = `scaleX(${v.currentTime / v.duration})` } const h = hasSound(v); if (h !== null) cb.current.onHeard?.(h) },
  }
  // NOW is only ever the clip on the screen: a card without a video has none, so a tap there never starts one you cannot see.
  useLayoutEffect(() => {
    me.current.mode = mode === 'hold' ? 'play' : mode; me.current.held = mode === 'hold'
    if (!src || bad || mode === 'off') { const p = players().find(x => x.me === me.current); if (p) p.v.pause(); if (me.current.mode === 'play' || (p && NOW === p.v)) NOW = null; return }
    const v = claim(me.current, host.current, src); if (!v) return
    v.loop = !!loop
    if (mode === 'ready') { if (NOW === v) NOW = null; v.pause(); v.muted = true; if (v.currentTime) v.currentTime = 0; return }
    NOW = v
    if (mode === 'hold') { v.pause(); return }
    wait(v.readyState < 3); start(v, cb.current.loud).then(r => { if (cb.current.mode !== 'play') return; if (r === 'blocked') { wait(false); setBlocked(true) } else if (r === 'quiet' && cb.current.loud) cb.current.onHeard?.('refused') })
  }, [mode, src, bad, loop]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const p = players().find(x => x.me === me.current); if (p && mode === 'play') p.v.muted = !loud }, [loud]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const m = me.current; return () => { const p = players().find(x => x.me === m); if (p && NOW === p.v) NOW = null; letGo(m) } }, [])
  // It did not load: once more when you come to it, and when the signal is back. Never straight from the error, that would go round and round.
  const retry = () => { setBlocked(false); setBad(false) }
  useEffect(() => { if (mode === 'play' && bad === 'load') retry() }, [mode]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (bad !== 'load') return undefined; addEventListener('online', retry); return () => removeEventListener('online', retry) }, [bad])
  return <>
    {cover && show && <img src={cover} alt={alt} draggable={false} decoding="async" fetchPriority={eager ? 'high' : 'low'} className="absolute inset-0 w-full h-full object-cover" />}
    <span ref={host} aria-hidden className="absolute inset-0" />
    {bad && <p className="absolute inset-x-8 top-[30%] text-center text-ui font-semibold bg-[rgb(34_19_12/.8)] rounded-md px-4 py-3" data-testid="cant-play">{bad === 'load' ? 'This clip did not load.' : `This clip was filmed in a format this phone cannot play.${real ? ' The place is still real.' : ''}`}</p>}
    {((mode === 'hold') || (blocked && mode === 'play')) && !bad && <span aria-hidden className="absolute inset-0 grid place-items-center pointer-events-none"><Icon.Play size={72} className="on-clip text-white play-in" /></span>}
  </>
})

/** Space pauses and plays, unless it belongs to the button or field that has the focus. */
const isSpace = e => e.key === ' ' && !e.target.closest?.('button,a,input,textarea,select,[contenteditable]')
/** Tap = pause or play. Two quick taps = like (onLike gets the spot), and the clip never stops for it. */
function useTaps(on, onLike) {
  const [held, setHeld] = useState(false), last = useRef(null), t = useRef(0)
  useEffect(() => { setHeld(false); clearTimeout(t.current); last.current = null; return () => clearTimeout(t.current) }, [on])
  const click = e => {
    if (e.target.closest('button,a')) return
    const now = performance.now(), p = last.current
    if (p && now - p.at < 300 && Math.hypot(e.clientX - p.x, e.clientY - p.y) < 40) { last.current = { ...p, at: now, liked: true }; clearTimeout(t.current); setHeld(false); if (onLike) onLike(e.currentTarget, e.clientX, e.clientY); return }
    last.current = { at: now, x: e.clientX, y: e.clientY }
    if (held) { setHeld(false); return } // going on is never late
    t.current = setTimeout(() => setHeld(true), onLike ? 210 : 0) // a pause waits for the second tap that may come
  }
  return [held, click, setHeld]
}
/** One bar per clip. Slide a finger along it: the clip follows. Only the bar of the clip you are on moves. */
function Bars({ n, k, fill }) {
  const box = useRef(null)
  // The bars you are not on: no fill left over from when you were.
  useLayoutEffect(() => { [...box.current.children].forEach((b, i) => { if (i === k) return; b.removeAttribute('data-wait'); const s = b.firstElementChild.style; s.transform = ''; s.transition = '' }) }, [k, n])
  const at = e => { const v = NOW, r = fill.current?.parentElement?.getBoundingClientRect(); if (!v?.duration || !r) return; const x = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)); v.currentTime = x * (v.duration - 0.05); fill.current.style.transition = 'none'; fill.current.style.transform = `scaleX(${x})` }
  const end = e => { if (!box.current?.hasAttribute('data-on')) return; box.current.removeAttribute('data-on'); e.stopPropagation(); if (box.current.dataset.run) NOW?.play().catch(() => {}) }
  return (
    <div ref={box} aria-hidden data-pass className="bars" onClick={e => e.stopPropagation()} onPointerDown={e => { e.stopPropagation(); if (!NOW?.duration) return; e.currentTarget.setPointerCapture?.(e.pointerId); box.current.dataset.run = NOW.paused ? '' : '1'; box.current.setAttribute('data-on', ''); NOW.pause(); at(e) }} onPointerMove={e => box.current.hasAttribute('data-on') && at(e)} onPointerUp={end} onPointerCancel={end}>
      {Array.from({ length: n }, (_, i) => <span key={i} className="bar" data-past={i < k || undefined}><span ref={i === k ? fill : undefined} /></span>)}
    </div>)
}
const Act = ({ label, n, on, hold, children, ...p }) => <button type="button" aria-label={label} aria-pressed={on} className="rail-act" {...p}><span ref={hold}>{children}</span>{n > 0 && <span className="tabular">{num(n)}</span>}</button>
/** Where it is, in words that mean something: the street. From your own position the button already says the minutes. */
const whereOf = (p, leg) => (leg.real ? leg.arrive || leg.dist : p.street || leg.dist)

// ============================================================ a place with clips
/** The words, the icons and the button. A part of its own: it does not change when the clip starts, stops or the next card comes. */
const Foot = memo(function Foot({ row, c }) {
  const { likes, toggleLike, toggleSave, isSaved, openPlace, setSheet, nav, now, spot, whereLabel, friendsAt, go, setCrave, log } = useApp(), { place, demo } = row, heart = useRef(null), mark = useRef(null), layout = useLayout()
  const W = Math.min(useFrame(), layout === 'wide' ? 430 : 480), leg = legOf(place, spot, now), st = openState(place, now), shut = !demo && !leg.ok
  const liked = !!likes[c.id], saved = isSaved(place), friends = friendsAt(place).filter(f => f.person.id !== c.user_id) // whoever filmed it is named already
  useOnChange(liked, (p, v) => { pop(heart.current, v ? 1.35 : 0.85) }); useOnChange(saved, (p, v) => { if (v) drop(mark.current) })
  const food = demo && CRAVES.find(x => x.id === foodOf(place).id), real = useMemo(() => !!food && [...PLACES.values()].some(p => miles(spot, p) <= 3 && (food.re.test(p.name) || food.re.test(p.cuisine || ''))), [food, spot, PLACES.size]) // eslint-disable-line react-hooks/exhaustive-deps
  const other = shut ? nextOpen(place, spot, now) : null, own = demo && c.mine, who = own ? 'You' : c.as_shop ? 'From the shop' : c.anon ? null : c.author.name, chose = () => { CHOSE = true }
  const when = own ? 'only on this phone' : demo ? '' : c.anon ? `${c.as_shop ? '' : 'Filmed '}${dayOnly(c.at)}` : `${ago(c.at)}${/\d[mhd]$/.test(ago(c.at)) ? ' ago' : ''}`
  return (
    <div data-over data-pass className="foot">
      <div className="foot-text">
        <div className="min-w-0">
          {!demo && <p><OpenStatus place={place} className="text-cap !text-white" /></p>}
          <h2 className="mt-1"><button type="button" onClick={() => { chose(); openPlace(place) }} className="block max-w-full text-left" aria-label={`Open ${place.name}`}><span data-place-name className="block"><BigName as="span" name={place.name} max={52} lines={2} width={W - 92} className="line-clamp-3 !block" /></span></button></h2>
          {c.dish && <p className="human text-say2 mt-2 line-clamp-2">{c.dish}</p>}
          {friends.length > 0 && <p className="when-tall mt-2 flex items-center gap-2 text-cap font-semibold"><FaceStack people={friends.map(f => f.person)} size={22} /><span className="truncate">{friends[0].person.name} was here{friends[0].demo ? '' : ' ' + dayWord(friends[0].at)}</span></p>}
          <p className="mt-1.5 text-cap font-medium line-clamp-2 [overflow-wrap:anywhere]">{who && <b className="font-bold">{who}{own ? ',' : ''} </b>}{c.caption && <span className="when-tall">{c.caption} </span>}{when && <span>{when}</span>}</p>
        </div>
        <div className="foot-rail land:!flex-row land:!items-end land:gap-1">
          {!c.anon && !own && <button type="button" onClick={() => nav(`/u/${c.author.username}`)} className="when-tall mb-2 rounded-full" aria-label={`Filmed by ${c.author.name}, open profile`}><Face p={c.author} size={44} ring /></button>}
          <Act label={liked ? 'Unlike' : 'Like'} on={liked} n={c.likes} hold={heart} onClick={() => toggleLike(c)}><Icon.Heart solid on={liked} size={30} /></Act>
          {(!demo || c.comments > 0) && <Act label={c.comments > 0 ? `Comments, ${c.comments}` : 'Comments'} n={c.comments} onClick={() => setSheet({ type: 'comments', clip: c })}><Icon.Chat size={27} /></Act>}
          <Act label={`Send ${place.name} to a friend`} onClick={() => setSheet({ type: 'share', place, clip: c })}><Icon.Share size={28} /></Act>
          {!shut && <Act label={saved ? `Remove ${place.name} from Saved` : `Save ${place.name}`} on={saved} hold={mark} onClick={() => toggleSave(place)}><Icon.Save solid size={27} /></Act>}
          <Act label="More about this clip" onClick={() => setSheet({ type: 'clip', clip: c, place })}><Icon.More size={25} /></Act>
        </div>
      </div>
      <div className="mt-3.5 land:max-w-[min(400px,100cqw-300px)]">
        {shut ? <Bite icon={<span ref={mark}><Icon.Save solid /></span>} done={saved} onClick={() => toggleSave(place)} aria-label={saved ? `Remove ${place.name} from Saved` : `Save ${place.name}`} sub={st.open ? 'Closes before you get there' : undefined}>{saved ? 'Saved' : saveFor(st)}</Bite>
          : <Bite mins={leg.real ? leg.mins : undefined} icon={<Icon.Go />} sub={demo ? 'Try it, no walking' : !st.known && LATE(now.mins) ? (st.holiday ? 'Holiday, call first' : 'Hours not listed, call first') : whereOf(place, leg)} onClick={() => { chose(); if (!demo) log('clip_go', place, c); nav(`/go/${place.key}`) }} aria-label={`Go there: ${place.name}`}>Go there</Bite>}
      </div>
      {((shut && !place.away) || other || real) && <div className="-mb-[22px] mt-0.5 flex gap-x-6 text-white [&>button]:decoration-white">
        {shut && !place.away && <button type="button" className="btn-text" onClick={() => nav(`/go/${place.key}`)} aria-label={`Go there: ${place.name}`}>Go there</button>}
        {other && <button type="button" className="btn-text min-w-0" onClick={() => { chose(); openPlace(other.place) }}><span className="truncate">Open now: {other.place.name}{other.leg.real ? `, ${other.leg.mins} min` : ''}</span></button>}
        {real && <button type="button" className="btn-text" onClick={() => { setCrave(food.id); go('discover') }}>Real {low(food.many)} near {spot.real ? 'you' : whereLabel}</button>}
      </div>}
    </div>)
})
const Reel = memo(function Reel({ row, i, on, near, ready, loud, onHeard, hint }) {
  const { likes, toggleLike, setSheet, log, guest } = useApp()
  const { place, clips, demo } = row, [k, setK] = useState(() => (row.k === KEEP && CLIP ? Math.max(0, clips.findIndex(x => x.id === CLIP)) : 0)), box = useRef(null), fill = useRef(null)
  const c = clips[Math.min(k, clips.length - 1)], liked = !!likes[c.id]
  // A view counts after two seconds on screen, once per clip per visit.
  useEffect(() => { if (!on || SEEN.has(c.id)) return undefined; const t = setTimeout(() => { SEEN.add(c.id); log('clip_view', place, c) }, 2000); return () => clearTimeout(t) }, [on, c.id]) // eslint-disable-line react-hooks/exhaustive-deps
  // You just posted here: a fresh row, so yours plays first. (Any other new clip: the browser stays on the one you watch.)
  const own0 = clips[0].mine && clips[0].fresh ? clips[0].id : 'row'
  const born = useRef(true), kNow = useRef(k); kNow.current = k
  useLayoutEffect(() => { if (born.current) { born.current = false; if (k && box.current) box.current.scrollLeft = k * box.current.clientWidth; return } setK(0) }, [own0]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (on) CLIP = c.id }, [on, c.id])
  // The phone turned: the same clip, not the one that happens to be at that distance now.
  useEffect(() => { const el = box.current; if (!el || clips.length < 2 || typeof ResizeObserver === 'undefined') return undefined; let w = el.clientWidth; const o = new ResizeObserver(() => { if (el.clientWidth && el.clientWidth !== w) { w = el.clientWidth; el.scrollLeft = kNow.current * w } }); o.observe(el); return () => o.disconnect() }, [own0, clips.length > 1]) // eslint-disable-line react-hooks/exhaustive-deps
  const step = d => { const el = box.current, to = k + d; if (!el || clips.length < 2 || to < 0) return; el.scrollTo({ left: (to % clips.length) * el.clientWidth, behavior: reduced() || to === clips.length ? 'auto' : 'smooth' }) }
  const [held, click, setHeld] = useTaps(on ? c.id : null, (el, x, y) => { buzz(10); heartAt(el, x, y); if (!liked) { if (guest && !demo) setTimeout(() => toggleLike(c), 700); else toggleLike(c) } }) // a guest sees the heart eaten before the app asks them to join
  const keys = useRef(null); keys.current = e => { if (/^Arrow(Left|Right)$/.test(e.key)) step(e.key === 'ArrowRight' ? 1 : -1); else if (isSpace(e)) { e.preventDefault(); if (!e.repeat) setHeld(h => !h) } else if (e.key === 'l' && !e.metaKey && !e.ctrlKey) toggleLike(c) }
  useEffect(() => { if (!on) return undefined; const h = e => { if (!/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) keys.current(e) }; addEventListener('keydown', h); return () => removeEventListener('keydown', h) }, [on])
  const lp = useLongPress(() => { buzz(10); setSheet({ type: 'clip', clip: c, place }) }, 450)
  return (
    <section className="reel" data-i={i} data-place={place.key} aria-label={place.name} style={tone(foodOf(place), false)} onClick={click} {...lp}>
      <div key={own0} ref={box} tabIndex={-1} className="clip-row" onScroll={e => { const n = Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)); if (n !== k) { setK(n); onHeard(null) } }}>
        {clips.map((x, n) => <div key={x.id} data-slide data-clip={x.id}><Film src={x.kind === 'video' ? mediaUrl(x) : null} cover={coverUrl(x)} alt={x.dish || ''} fill={n === k ? fill : undefined} loud={loud} onHeard={on && n === k ? onHeard : undefined} loop={clips.length === 1} onEnd={() => step(1)} eager={on && n === k}
          real={!demo} show={n === k ? on || !!near : on && (n === k - 1 || (n === k + 1 && ready))} mode={on && n === k ? (held ? 'hold' : 'play') : (near === 1 && ready && n === 0) || (on && ready && n === k + 1) ? 'ready' : 'off'} /></div>)}
      </div>
      {on && c.kind === 'image' && clips.length > 1 && !held && <Still5 key={c.id} fill={fill} onEnd={() => step(1)} />}
      <div aria-hidden className="shade-top" />
      <Bars n={clips.length} k={k} fill={fill} />
      {hint && <Hint />}
      <Foot row={row} c={c} />
    </section>)
})
/** A photo stays 5 seconds, then the next clip comes, as after a video. */
function Still5({ fill, onEnd }) {
  const end = useRef(onEnd); end.current = onEnd
  useEffect(() => { if (reduced()) return undefined; const f = fill.current; if (f) { f.style.transition = 'none'; f.style.transform = 'scaleX(0)'; f.getBoundingClientRect(); f.style.transition = 'transform 5s linear'; f.style.transform = 'scaleX(1)' } const t = setTimeout(() => end.current(), 5000); return () => { clearTimeout(t); if (f) { f.style.transition = 'none'; f.style.transform = '' } } }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}
/** Until the first swipe ever. */
const Hint = ({ className = 'absolute z-[2] right-4 bottom-[calc(9px+var(--under))]' }) => <p data-pass className={`on-clip flex items-center gap-1 text-cap font-bold text-white pointer-events-none ${className}`}><Icon.ChevronDown size={15} className="rotate-180" />Swipe up</p>

// ============================================================ a food, and where to get it
// The clip is an example and says so. The place under the word is real, open if any is, and close. These open the app until people here have filmed.
const CraveFoot = memo(function CraveFoot({ c, state, rows, hint, plain }) {
  const { spot, now, openPlace, nav, go, setCrave, setSheet, toggleSave, isSaved } = useApp(), layout = useLayout(), W = Math.min(useFrame(), layout === 'wide' ? 430 : 480), mark = useRef(null)
  const list = useMemo(() => sortOpen(rows.map(r => r.place), spot, now), [rows, spot, now]), best = list[0], p = best?.place, leg = best?.leg, st = p && openState(p, now), shut = best?.kind === 'closed' || (best?.kind === 'unknown' && LATE(now.mins)), more = list.length - 1, busy = !best && state === 'busy', saved = !!p && isSaved(p)
  useOnChange(saved, (_p, v) => { if (v) drop(mark.current) })
  const all = () => { setCrave(list.length || busy ? c.id : null); go('discover') }, line = p && (st.known ? st.label : st.holiday ? 'Holiday, call first' : LATE(now.mins) ? 'Hours not listed, call first' : 'Hours not listed')
  return (
    <div data-over={plain ? undefined : true} data-pass data-crave data-plain={plain} className="foot land:[&>*]:max-w-[440px]">
      <div className="foot-text">
        <div className="min-w-0 min-h-[78px] flex flex-col justify-end">
          {p ? <button type="button" onClick={() => { CHOSE = true; openPlace(p) }} className="block max-w-full text-left min-h-11" aria-label={`Open ${p.name}`}><BigName as="h3" name={p.name} max={innerHeight < 640 ? 32 : 44} lines={2} width={W - 92} className="!block line-clamp-2" /><span className="mt-1.5 flex items-center gap-1.5 text-cap font-semibold">{st.open && <span aria-hidden className="w-[7px] h-[7px] rounded-full bg-neon shrink-0" />}<span className="truncate">{line}</span></span></button>
            : busy ? <span aria-label="Looking for places near you" role="status"><Bone className="h-8 w-40 !bg-white/25 rounded-[10px]" /><Bone className="h-4 w-28 mt-2.5 !bg-white/25 rounded-[8px]" /></span>
            : <p className="text-body font-semibold">{state === 'error' ? 'The map did not answer, so no places yet.' : `No ${low(c.many)} close by.`}</p>}
        </div>
        {p && <div className="foot-rail"><Act label={`Send ${p.name} to a friend`} onClick={() => setSheet({ type: 'share', place: p })}><Icon.Share size={28} /></Act><Act label={saved ? `Remove ${p.name} from Saved` : `Save ${p.name}`} on={saved} hold={mark} onClick={() => toggleSave(p)}><Icon.Save solid size={27} /></Act></div>}
      </div>
      <div className="mt-3.5">{p && !shut ? <Bite mins={leg.real ? leg.mins : undefined} icon={<Icon.Go />} sub={whereOf(p, leg)} onClick={() => { CHOSE = true; nav(`/go/${p.key}`) }} aria-label={`Go there: ${p.name}`}>Go there</Bite> : <Bite onClick={all}>{busy || shut ? `See ${low(c.many.split(' and ')[0])}` : 'See what is open'}</Bite>}</div>
      <div className="-mb-[22px] mt-0.5 min-h-11 flex items-center justify-between gap-4"><span className="text-mini font-semibold" data-testid="stock">{plain ? 'Example picture' : 'Example clip, not filmed here'}</span>{hint ? <Hint className="" /> : more > 0 && <button type="button" className={`btn-text ${plain ? '' : 'decoration-white text-white'}`} onClick={all}>{more === 1 ? '1 more place' : `${more} more`}</button>}</div>
    </div>)
})
const CraveReel = memo(function CraveReel({ c, i, on, near, ready, state, rows, hint }) {
  const fill = useRef(null), [held, click, setHeld] = useTaps(on ? c.id : null), layout = useLayout(), W = Math.min(useFrame(), layout === 'wide' ? 430 : 480), word = `${c.short}?`
  useEffect(() => { if (!on) return undefined; const h = e => { if (isSpace(e)) { e.preventDefault(); if (!e.repeat) setHeld(x => !x) } }; addEventListener('keydown', h); return () => removeEventListener('keydown', h) }, [on]) // eslint-disable-line react-hooks/exhaustive-deps
  const size = Math.floor(Math.min(layout === 'land' ? 76 : innerHeight < 640 ? 96 : 140, (W - 34) / ems(word)))
  return (
    <section className="reel" data-i={i} data-crave={c.id} aria-label={c.title} style={tone(c, false)} onClick={click}>
      <Film src={c.video} cover={c.poster} show loop mode={on ? (held ? 'hold' : 'play') : near === 1 && ready ? 'ready' : 'off'} fill={fill} eager={on} />
      <div aria-hidden className="shade-top shade-word" />
      <Bars n={1} k={0} fill={fill} />
      <h2 data-pass data-over className="crave-word display" style={{ fontSize: size }}>{word}</h2>
      <CraveFoot c={c} state={state} rows={rows} hint={hint} />
    </section>)
})

/** The other foods, for somebody who saw every clip: a picture, and again a real place that has it now. */
const FoodCard = memo(function FoodCard({ c, rows }) {
  const layout = useLayout(), W = Math.min(useFrame(), layout === 'wide' ? 430 : 480), word = `${c.short}?`, small = innerHeight < 640
  return (
    <div className="day on-food relative h-full overflow-hidden" data-tone style={tone(c)} data-testid="food-card">
      <h2 className="crave-word display !text-current" style={{ fontSize: Math.floor(Math.min(layout === 'land' ? 76 : small ? 96 : 140, (W - 34) / ems(word))) }}>{word}</h2>
      <div aria-hidden className="absolute inset-x-0 grid place-items-center land:left-auto land:right-10 top-[calc(env(safe-area-inset-top)+190px)] bottom-[calc(250px+var(--under))] land:top-10 land:bottom-6"><Food id={c.cut} px={layout === 'land' ? 260 : small ? 170 : 310} shadow rotate={-6} /></div>
      <CraveFoot c={c} state="ok" rows={rows} plain />
    </div>)
})

// ============================================================ this or that, and enough for now
/** Until Pick is on the phone: a way in that needs nothing. */
const Later = () => { const { nav } = useApp(); return <button type="button" onClick={() => nav('/pick')} className="w-full h-full grid place-items-center text-body font-bold">What sounds good?</button> }
const Duel = later('Duel', Later)
function DuelCard({ near, on, onEmpty }) { return <div className="day h-full bg-bg" data-testid="duel-card">{near && <Duel compact on={near} shown={on} top={56} foot={48} onEmpty={onEmpty} />}</div> }
/** After twelve cards. No guilt, no trick: two foods to choose from, or go on. */
function StopCard({ near, onMore }) {
  const { now } = useApp(), late = stopSays(now.mins)
  return (
    <div className="day h-full bg-bg flex flex-col pt-[calc(env(safe-area-inset-top)+56px)] pb-[calc(12px+var(--under))]" data-testid="stop-card">
      <div className="px-5 pb-3"><h2 className="display text-[clamp(44px,15cqw,60px)] leading-none">{late}</h2></div>
      <div className="relative flex-1 min-h-0">{near && <Duel compact on={near} title="Start with one of these" />}</div>
      <div className="px-5 pt-1.5"><Button variant="text" onClick={onMore}>Keep watching</Button></div>
    </div>)
}
function Skeleton() { return <div className="h-full flex flex-col justify-end px-4 pb-[calc(36px+var(--under))]" data-testid="watch-bones" aria-label="Loading" role="status"><Bone className="h-4 w-32 rounded-[8px]" /><Bone className="h-12 w-3/5 mt-2" /><Bone className="h-5 w-2/5 mt-3 rounded-[8px]" /><Bone className="h-[60px] w-full mt-6" /></div> }

/** The honest end, once people here have filmed: you saw it all. One way on, and the way back up for who wants it. */
function EndCard({ onTop }) {
  const { nav, spot, whereLabel } = useApp(), layout = useLayout(), W = Math.min(useFrame(), layout === 'wide' ? 430 : 480), short = layout === 'phone' && innerHeight < 640
  return (
    <div className="day on-food relative h-full overflow-hidden" data-testid="end-card" style={tone(null)}>
      <Food id="burger_hero" px={short ? 170 : 330} shadow className={`absolute ${short ? '-right-[40px] bottom-[calc(108px+var(--under))]' : '-right-[74px] bottom-[calc(122px+var(--under))] land:bottom-4'}`} />
      <div className="relative h-full flex flex-col px-5 pt-[calc(env(safe-area-inset-top)+72px)] pb-[calc(36px+var(--under))] land:pt-14 land:max-w-[440px]">
        <BigName as="h2" name="You saw it all" max={short ? 52 : 64} lines={2} width={Math.min(W, 420) - 40} /><p className={`mt-3 font-semibold max-w-[300px] ${short ? 'text-ui' : 'text-body land:text-ui'}`}>That is everything near {spot.real ? 'you' : whereLabel} right now. Three quick taps and you know what to eat.</p>
        <div className="mt-auto"><Bite onClick={() => nav('/pick')}>Pick for me</Bite><div className="-mb-6 mt-1"><button type="button" className="btn-text" onClick={onTop}>Watch again from the top</button></div></div>
      </div>
    </div>)
}
// The end of the feed while nothing real is posted near you: the nearest real place nobody has filmed, and one button to go be the first.
function FirstClip({ active }) {
  const { gps, gpsState, findMe, mine, nav, go, spot, now, feed } = useApp(), { minor } = useAge(), near = useNear(1000, active && !!gps), layout = useLayout(), W = Math.min(useFrame(), layout === 'wide' ? 430 : 480), short = layout === 'phone' && innerHeight < 640
  const filmed = new Set((feed || []).map(c => c.place_id)) // also by somebody you blocked: "nobody has filmed it" has to be true
  const been = mine.map(c => byDbId(c.place_id)).find(Boolean), next = openNear(spot, now, 1, near.rows.map(r => r.place).filter(p => !filmed.has(p.id) && !(minor && p.kind === 'bars')))[0], look = <button type="button" className="btn-text" onClick={() => go('discover')}>See everything near you</button>
  const [text, main] = been ? [<>You have been to <b>{been.name}</b>. Show people what it is like.</>, <Bite key="a" icon={<Icon.Camera />} onClick={() => nav(`/create/${been.key}`)}>Post a photo or clip</Bite>]
    : gps && next ? [<><b>{next.place.name}</b> is a {next.leg.text} away and nobody has filmed it. Go, check in, and show people what you get.</>, <Bite key="b" mins={next.leg.mins} onClick={() => nav(`/go/${next.place.key}`)}>Go there</Bite>]
    : gps ? ['Go eat somewhere, check in, and film what you get.', <Bite key="c" onClick={() => go('discover')}>See places near you</Bite>]
    : [['denied', 'lost', 'none'].includes(gpsState) ? 'We could not see where you are, but you can still look around.' : 'Go eat somewhere, check in, and film what you get. We can show you what is close.', <Bite key="d" icon={<Icon.Locate />} busy={gpsState === 'busy'} onClick={() => findMe().catch(() => go('discover'))}>Use my location</Bite>]
  return (
    <div className="day on-food relative h-full overflow-hidden" data-testid="first-clip" style={tone(null)}>
      <Food id="burger_hero" px={short ? 170 : 330} eager shadow className={`absolute ${short ? '-right-[40px] bottom-[calc(108px+var(--under))]' : '-right-[74px] bottom-[calc(122px+var(--under))] land:bottom-4'}`} />
      <div className="relative h-full flex flex-col px-5 pt-[calc(env(safe-area-inset-top)+72px)] pb-[calc(36px+var(--under))] land:pt-14 land:max-w-[440px]">
        <BigName as="h2" name="Be the first near you" max={short ? 52 : 64} lines={2} width={Math.min(W, 420) - 40} /><p className={`mt-3 font-semibold max-w-[300px] ${short ? 'text-ui' : 'text-body land:text-ui'}`}>{text}</p>
        <div className="mt-auto">{main}{(been || next) && <div className="-mb-6 mt-1">{look}</div>}</div>
      </div>
    </div>)
}

export default function Watch({ active }) {
  const { minor } = useAge(), may = r => !(minor && r.place.kind === 'bars') // a bar is not for somebody under 18
  const app = useApp(), { feed, blocks, load, refresh, phone, setP, spot, now, gps, whereLabel, route, sheet, setSheet, isFriend, places, demo, demoOn, demoPlaces } = app
  const ref = useRef(null), hand = useRef(false), rolled = useRef(-1e9), anew = useRef(false), back = useRef(BACK && KEEP === BACK.k ? BACK.ks : null), dirty = useRef(false), [tick, flush] = useState(0), [gaveUp, setGaveUp] = useState(!back.current), [ready, setReady] = useState(false), [idx, setIdx] = useState(0), [mid, setMid] = useState(0), nowRef = useRef(now), wide = useLayout() === 'wide'; nowRef.current = now
  const on = active && !route.depth && !sheet
  // Friends: only when a friend, real or demo, has a clip that the list there will really show.
  const hasFriends = useMemo(() => watchRows(feed, blocks, spot, nowRef.current, isFriend).some(may) || (demoOn && demoRows(demo, demoPlaces, isFriend).some(may)), [feed, blocks, app.follows, places.size, demo, demoOn, demoPlaces, minor]) // eslint-disable-line react-hooks/exhaustive-deps
  const friends = phone.mode === 'friends' && hasFriends, who = friends ? isFriend : null
  // Open first, then the nearest half mile, then newest. The order changes only when the clips or your area do, or when you come back to Watch: never under your thumb.
  const ids = (feed || []).map(c => c.id).join() + Object.keys(blocks).filter(b => blocks[b]).join(), at = `${spot.lat.toFixed(2)},${spot.lng.toFixed(2)},${spot.real}`
  const sort = useMemo(() => watchRows(feed, blocks, spot, nowRef.current, who).filter(may).map(r => r.k), [ids, minor, at, friends, app.follows.length, places.size, active, Math.floor(now.mins / 60)]) // eslint-disable-line react-hooks/exhaustive-deps
  const rows = useMemo(() => { const m = new Map(watchRows(feed, blocks, spot, nowRef.current, who).map(r => [r.k, r])); return sort.map(k => m.get(k)).filter(Boolean) }, [feed, blocks, sort]) // eslint-disable-line react-hooks/exhaustive-deps
  const practice = useMemo(() => demoRows(demo, demoPlaces, who).filter(may), [minor, demo, demoPlaces, friends]) // eslint-disable-line react-hooks/exhaustive-deps
  // The first food does not wait for the server: it plays while the clips are asked for. Only someone who saw real clips here last time waits for those.
  const [first] = useState(() => !phone.duelled || !!BACK?.first), hold = !feed && !!phone.filmed && load.state !== 'error', want = !friends && !hold
  useEffect(() => { if (feed) setP('filmed', rows.length > 0) }, [!!feed, rows.length > 0]) // eslint-disable-line react-hooks/exhaustive-deps
  const around = useNear(2600, active && want, 3), part = Math.floor(now.mins / 360), far = around.rows.length + around.state
  const craves = useMemo(() => {
    if (!want) return []
    const l = craveNear(craveOrder(nowRef.current.mins), around.rows.filter(may), around.state, feed || []).filter(x => !x.empty), rank = x => { if (!x.n) return around.state === 'busy' ? 0 : 3; const k = sortOpen(x.rows.map(r => r.place), spot, nowRef.current)[0].kind; return k === 'open' ? 0 : k === 'closed' || LATE(nowRef.current.mins) ? 2 : 1 }
    return l.map(x => ({ ...x, rank: rank(x) })).sort((a, b) => a.rank - b.rank) // known to be open first, then hours not listed, then closed; the clock decides the rest
  }, [want, far, part, Math.floor(now.mins / 15), at, minor, !!feed]) // eslint-disable-line react-hooks/exhaustive-deps
  // The other foods, after the last clip: only those a place near here really has, and is open for.
  const others = useMemo(() => (want && around.state === 'ok' ? MORE.map(c => ({ c, rows: around.rows.filter(r => may(r) && (c.re.test(r.place.name) || c.re.test(r.place.cuisine || ''))) })).filter(x => x.rows.length && sortOpen(x.rows.map(r => r.place), spot, nowRef.current)[0].kind === 'open').slice(0, 5) : []), [want, far, at, minor, Math.floor(now.mins / 15)]) // eslint-disable-line react-hooks/exhaustive-deps
  const was = useRef([]), idxRef = useRef(0) // idxRef = the card you are on, known at once (idx follows with the next picture)
  // A finger on the feed, or the feed still rolling: then nothing in the list changes and nobody but you moves it. What came meanwhile is put in when it rests.
  const moving = () => hand.current || performance.now() - rolled.current < 140
  const [noDuel, setNoDuel] = useState(false)
  const items = useMemo(() => {
    const it = r => ({ k: r.k, row: r, food: foodOf(r.place).id }), lead = practice.filter(r => r.lead).map(it), demos = practice.filter(r => !r.lead).map(it)
    const all = order({ lead, rows: rows.map(it), demos, craves: craves.map(x => ({ k: 'crave-' + x.crave.id, crave: x.crave, food: x.crave.id })), duel: want && first && !noDuel, fresh: first, stop: want && !CHOSE,
      tail: want && feed ? [...others.map(x => ({ k: 'more-' + x.c.id, more: x.c })), { k: rows.length ? 'end' : 'first' }] : [] })
    const w = was.current, mine = lead.length > 0 && lead[0].row.clips[0].id !== FRESH // you just made one: it goes first, wherever you were
    if (w.length && !mine && (moving() || (!feed && !all.length))) { dirty.current = true; return w }
    if (back.current) return (was.current = inOrder(back.current, all, KEEP)) // the page started again: the same cards in the same order, while they come in
    // What you passed stays put, and so does the card you look at, unless you asked for new ones or the map says that nobody near here makes it.
    const stay = !mine && (idxRef.current > 0 || (!anew.current && all.some(x => x.k === w[0]?.k)))
    return (was.current = w.length && stay ? keepSeen(w, idxRef.current, all) : all)
  }, [rows, practice, want, craves, others, first, noDuel, active, tick]) // eslint-disable-line react-hooks/exhaustive-deps
  const list = items.map(r => r.k).join(), lead = practice.find(r => r.lead)?.clips[0].id || null
  const found = gaveUp || items.some(r => r.k === KEEP), down = !feed && load.state === 'error' && !idx && (navigator.onLine === false || !craves.some(x => x.n)), shown = !down && found && items.length > 0
  // Your card is not coming back (gone, or the server is slow): start at the top rather than wait.
  useEffect(() => { if (found && back.current === null) return undefined; const over = () => { if (!hand.current) { back.current = null; if (!items.some(r => r.k === KEEP)) KEEP = null } setGaveUp(true) }, t = setTimeout(over, load.state === 'ok' || load.state === 'error' ? (around.state === 'busy' ? 2500 : 400) : 4000); return () => clearTimeout(t) }, [found, load.state, around.state, list]) // eslint-disable-line react-hooks/exhaustive-deps
  // A refresh puts the newest first, for somebody who waits for it on the first card. Who swiped on meanwhile stays where they are.
  const again = async () => { anew.current = true; try { return await refresh() } finally { setTimeout(() => { anew.current = false }, 300) } }, { pull, busy, drag } = usePull(ref, again, shown)
  // The row at the top wears the colour of the card that is under it: during a swipe that is the card above for almost the whole way, not the one that fills the screen.
  const head = useRef(null), headY = useRef(28), [above, setAbove] = useState(false)
  const wear = (el, l, i) => { const h = high.current; setAbove(i > 0 && h > 0 && Math.floor((el.scrollTop + headY.current) / h) < i && (pale(l[i - 1]) || pale(l[i])) && l[i - 1].k !== l[i].k) }
  const pitch = el => el.firstElementChild?.getBoundingClientRect().height || 0, high = useRef(0) // the height of one card, also when it is not a whole number; 0 while Watch is hidden
  const place_ = (el, i) => { const h = pitch(el); if (!h) return; high.current = h; if (Math.round(el.scrollTop / h) !== i) { const t = performance.now(); aim.current = t - rolled.current < 400 ? { i, until: t + 700 } : null; el.sbPut = t; el.scrollTop = i * h } if (head.current) headY.current = head.current.offsetTop + 28; wear(el, items, i) }
  // Safari 27 lets a list that still rolls go on to where it was going, also after we put it somewhere else (WebKit 187449). aim = where we put it: it stays there until a finger comes.
  const aim = useRef(null)
  const wasOn = useRef(active)
  useLayoutEffect(() => {
    const left = wasOn.current && !active; wasOn.current = active; if (left) return // you go to another tab: measuring Watch now lays all of it out once more, in the middle of that tap
    const el = ref.current; if (!el || !shown || !pitch(el)) return
    if (lead && lead !== FRESH) { FRESH = lead; KEEP = null } // you just made one: it plays first
    if (anew.current && idxRef.current === 0) KEEP = null
    const at = items.findIndex(r => r.k === KEEP), i = at >= 0 ? at : KEEP ? Math.max(0, Math.min(idxRef.current, items.length - 1)) : 0
    place_(el, i); idxRef.current = i; setIdx(i); setMid(i)
  }, [list, lead, shown, active]) // eslint-disable-line react-hooks/exhaustive-deps
  // The finger, and the size: a turned phone or Safari's toolbar changes the height of every card, and you stay on yours.
  useEffect(() => {
    const el = ref.current; if (!el || !shown) return undefined
    const o = { passive: true }, touch = () => { hand.current = true; back.current = null; peek.current?.cancel() }, off = e => { if (!e.touches.length) { hand.current = false; still() } }
    el.addEventListener('touchstart', touch, o); el.addEventListener('touchend', off, o); el.addEventListener('touchcancel', off, o)
    const size = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => { const h = pitch(el); if (h && Math.abs(h - high.current) > 0.4) { high.current = h; el.scrollTop = idxRef.current * h } }); size?.observe(el)
    return () => { hand.current = false; size?.disconnect(); el.removeEventListener('touchstart', touch); el.removeEventListener('touchend', off); el.removeEventListener('touchcancel', off) }
  }, [shown]) // eslint-disable-line react-hooks/exhaustive-deps
  const itemsNow = useRef(items); itemsNow.current = items
  const note = () => { const l = itemsNow.current, r = l[idxRef.current]; if (r && !back.current) keep({ k: r.k, ks: l.map(x => x.k), clip: r.row ? CLIP : null, first, chose: CHOSE }) }
  useEffect(() => { const f = () => { if (document.hidden) note() }; document.addEventListener('visibilitychange', f); addEventListener('pagehide', note); return () => { document.removeEventListener('visibilitychange', f); removeEventListener('pagehide', note) } }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const step = d => { const el = ref.current; aim.current = null; if (d < -1) asked.current = performance.now(); if (el) el.scrollTo({ top: (idxRef.current + d) * pitch(el), behavior: reduced() ? 'auto' : 'smooth' }) }
  useEffect(() => { const f = e => { if (e.detail !== 'watch') return; aim.current = null; asked.current = performance.now(); ref.current?.scrollTo({ top: 0, behavior: reduced() ? 'auto' : 'smooth' }) }; addEventListener('sb:top', f); return () => removeEventListener('sb:top', f) }, [])
  // The rest of the app hears which food is on the screen once the card has settled, so a swipe itself does as little as possible.
  const cur = items[idx], rest = items[mid], food = rest ? rest.crave || (rest.row && foodOf(rest.row.place)) || null : null
  useEffect(() => { if (active) setSeen(food?.id || null) }, [food?.id, active])
  useEffect(() => { if (cur?.k === 'duel' && !phone.duelled) setP('duelled', true) }, [cur?.k]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!on) return undefined; const h = e => { if (/^Arrow(Down|Up)$/.test(e.key)) { e.preventDefault(); step(e.key === 'ArrowDown' ? 1 : -1) } }; addEventListener('keydown', h); return () => removeEventListener('keydown', h) }, [on])
  const settle = useRef(0), peek = useRef(null)
  // It rests: no finger, no movement. Now the pictures around it are made, what arrived meanwhile is put in, and your place is written down.
  const still = () => { clearTimeout(settle.current); settle.current = setTimeout(() => { setMid(idxRef.current); if (hand.current) return; if (moving()) { still(); return } note(); if (dirty.current) { dirty.current = false; flush(x => x + 1) } }, 110) }
  const lastY = useRef(0), asked = useRef(-1e9) // asked = when you wanted the top (the tab, "Watch again from the top")
  const scroll = e => {
    const el = e.currentTarget, h = pitch(el); if (!h) return
    const a = aim.current; if (a && (hand.current || performance.now() > a.until)) aim.current = null; else if (a && Math.round(el.scrollTop / h) !== a.i) { el.scrollTop = lastY.current = a.i * h; return }
    // From far down to the very top in one step: no finger can do that, one swipe is one card. The phone did it, so you go back to your card.
    const from = lastY.current; lastY.current = el.scrollTop
    if (el.scrollTop < 4 && from > h * 1.5 && idxRef.current > 1 && performance.now() - asked.current > 3000) { el.scrollTop = lastY.current = idxRef.current * h; return }
    if (Math.abs(h - high.current) > 0.4) { high.current = h; el.scrollTop = idxRef.current * h; return } // the size changed, not your place
    rolled.current = performance.now(); still(); const i = Math.max(0, Math.min(items.length - 1, Math.round(el.scrollTop / h))); wear(el, items, i); if (i === idxRef.current) return
    const f = document.activeElement; if (f && f !== el && el.contains(f) && !el.children[i]?.contains(f)) el.focus({ preventScroll: true }) // Safari 27.0 to 27.2 goes back to the card that holds the focus with every change in the list
    back.current = null; idxRef.current = i; KEEP = items[i].k; CLIP = null; setIdx(i); setHeard(null); if (!phone.swiped) setP('swiped', true)
  }
  // First visit: the next card looks round the corner once, so you know it is there.
  useEffect(() => {
    if (!on || phone.swiped || idx || items.length < 2 || reduced()) return undefined
    const t = setTimeout(() => { if (moving()) return; const up = 'translateY(calc(-28px - var(--under)))'; peek.current = run(ref.current?.querySelectorAll('.reel')[1], [{ transform: 'none', easing: EASE.out }, { transform: up, offset: 0.35 }, { transform: up, offset: 0.6, easing: EASE.drawer }, { transform: 'none' }], { duration: 1200, id: 'peek' }) }, 3200)
    return () => clearTimeout(t)
  }, [on, idx, items.length > 1, shown]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (ready) return undefined; const f = () => setReady(true), t = setTimeout(f, 6000); addEventListener('playing', f, true); return () => { clearTimeout(t); removeEventListener('playing', f, true) } }, [ready]) // the next clip waits until this one plays

  // ---- sound. It starts silent, always (phones allow nothing else). The button says what you hear, not what you wished for.
  const pressed = useRef(false) // you pressed the sound button this visit: then the phone's silent switch does not count. Not after the first tap, and not kept.
  const [loud, setLoud] = useState(false), [heard, setHeard] = useState(null) // heard: does this clip have sound at all? null = not known yet
  const onHeard = useCallback(h => { if (h === 'refused') setLoud(false); else setHeard(h) }, [])
  const sound = (v, kind) => { mix(v ? kind : 'ambient'); if (v) wake(NOW); setLoud(v); if (NOW) { NOW.muted = !v; if (v && NOW.paused && !isHeld(NOW)) NOW.play()?.catch(() => {}) } }
  // You had it on last time: the first tap of this visit brings it back, but then the phone's silent switch still counts.
  const tapped = useRef(false), touch = e => { if (tapped.current) return; tapped.current = true; unlock(); const asleep = NOW?.isConnected && NOW.paused && !NOW.ended && !isHeld(NOW) && !!e.target.closest('.reel')?.contains(NOW); if (asleep) { NOW.play().catch(() => {}); if (!e.target.closest('button,a')) e.stopPropagation() }
    if (phone.clipSound && !loud) { sound(true, 'ambient'); if (!e.target.closest('button,a') && !isHeld(NOW)) e.stopPropagation() } } // that tap did its work: it does not pause as well. A clip you paused yourself does get the tap, and goes on
  useEffect(() => { if (!loud) return undefined; if (!on) mix('ambient'); else if (pressed.current) mix('playback'); return () => mix('ambient') }, [on, loud]) // eslint-disable-line react-hooks/exhaustive-deps
  const press = () => { tapped.current = true; const v = !loud; pressed.current = v; sound(v, 'playback'); setP('clipSound', v); buzz(5); popIn(spk.current, { from: 0.7 }) }, spk = useRef(null)
  useEffect(() => { if (!on || !wide) return undefined; const h = e => { if (e.key === 'm' && !/^(INPUT|TEXTAREA)$/.test(e.target.tagName) && heard) press() }; addEventListener('keydown', h); return () => removeEventListener('keydown', h) }) // eslint-disable-line react-hooks/exhaustive-deps

  const area = () => setSheet({ type: 'area' })
  const tab = (v, l, click = () => { if ((friends ? 'friends' : 'near') === v) { step(-idxRef.current); return } setP('mode', v); KEEP = null; back.current = null; was.current = []; buzz(5) }, more) => <button type="button" key={v} onClick={click} aria-pressed={(friends ? 'friends' : 'near') === v} aria-label={more ? `${l}, change where you start from` : undefined} className="feed-tab">{l}{more && <Icon.ChevronDown size={15} />}</button>
  const topCard = above ? items[idx - 1] || cur : cur, light = down || pale(topCard), noName = topCard?.k === 'duel'
  useEffect(() => { if (feed || load.state !== 'error') return undefined; const f = () => refresh(); addEventListener('online', f); return () => removeEventListener('online', f) }, [!!feed, load.state]) // eslint-disable-line react-hooks/exhaustive-deps
  // The foods still play when the server does not answer, but nobody is left to think that this is all there is.
  const missing = !feed && load.state === 'error' && !down
  useEffect(() => { if (missing && active) app.say('Clips from people here did not load.', () => { app.setToast(null); refresh() }, 'Try again') }, [missing, active]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="night bg-bg relative h-full wide:flex wide:justify-center wide:py-4" data-testid="watch">
      <div className="relative h-full wide:w-[430px] wide:rounded-card wide:overflow-hidden">
        <div ref={head} className={`feed-top absolute inset-x-0 top-[env(safe-area-inset-top)] z-20 h-[var(--barh)] pt-1 px-2 flex items-center justify-between pointer-events-none [&>*]:pointer-events-auto ${light ? '' : 'on-clip'}`}>
          <div className={`flex gap-1 ${light ? '[&>button]:!text-ink day' : ''}`} style={noName ? { opacity: 0 } : undefined} inert={noName || undefined} role="group" aria-label="Which places">{tab('near', whereLabel, friends ? undefined : gps ? () => step(-idx) : area, !friends && !gps)}{hasFriends && tab('friends', 'Friends')}</div>
          <Pill word={!!topCard?.crave} light={light} />
          <span className="flex items-center"><button type="button" onClick={() => app.go('map')} aria-label="Show the map" data-testid="watch-map" className={`w-11 h-11 grid place-items-center ${light ? 'day !text-ink' : 'text-white'}`}><Icon.Map size={25} /></button>
          {heard && cur?.row && <button ref={spk} type="button" onClick={press} aria-label={loud ? 'Turn sound off' : 'Turn sound on'} aria-pressed={loud} className="w-11 h-11 mr-1 grid place-items-center text-white dropin">{loud ? <Icon.Sound size={26} /> : <Icon.Mute size={26} />}</button>}</span>
        </div>
        <h1 className="sr-only">Food near {spot.real ? 'you' : whereLabel}</h1>
        <PullIndicator pull={pull} busy={busy} drag={drag} top={70} />
        {down ? <div className="day h-full bg-bg grid place-items-center"><Failed text={load.msg} onRetry={() => refresh()} /></div> : !shown ? <Skeleton />
          : <main ref={ref} tabIndex={-1} onClickCapture={touch} onScroll={scroll} className="feed !h-full outline-none" style={{ transform: pull ? `translateY(${pull * 0.6}px)` : undefined, transition: drag ? 'none' : 'transform .3s var(--ease-out)' }}>
              {items.map((r, i) => { const o = on && i === idx, n = active ? (i === idx + 1 ? 1 : i === idx - 1 || i === idx ? -1 : 0) : 0, h = i === 0 && !phone.swiped && items.length > 1
                const far = Math.abs(i - mid) > 1 && i !== idx
                return <div key={r.k} className="cell">{far ? <section className="reel" data-k={r.k} data-place={r.row?.place.key} data-crave={r.crave?.id} />
                  : r.row ? <Reel row={r.row} i={i} on={o} near={n} ready={ready} loud={loud} onHeard={onHeard} hint={h} />
                  : r.crave ? <CraveReel c={r.crave} i={i} on={o} near={n} ready={ready} state={around.state} rows={craves.find(x => x.crave.id === r.crave.id)?.rows || NONE} hint={h} />
                  : <section className="reel" data-k={r.k}>{r.k === 'duel' ? <DuelCard near={!!n} on={o} onEmpty={() => { if (idxRef.current < i) setNoDuel(true) }} /> : r.k === 'stop' ? <StopCard near={!!n} onMore={() => step(1)} /> : r.more ? <FoodCard c={r.more} rows={others.find(x => x.c.id === r.more.id)?.rows || NONE} /> : r.k === 'end' ? <EndCard onTop={() => step(-idx)} /> : <FirstClip active={active} />}</section>}</div> })}
            </main>}
      </div>
      {wide && items.length > 1 && <div className="self-center ml-4 flex flex-col gap-3"><button type="button" aria-label="Previous place" disabled={idx <= 0} onClick={() => step(-1)} className="icon-btn !w-12 !h-12 disabled:opacity-40"><Icon.ChevronDown size={22} className="rotate-180" /></button><button type="button" aria-label="Next place" disabled={idx >= items.length - 1} onClick={() => step(1)} className="icon-btn !w-12 !h-12 disabled:opacity-40"><Icon.ChevronDown size={22} /></button></div>}
    </div>)
}
/** A colour page, not a video: dark words on it. */
const pale = r => !!r && !r.row && !r.crave
const NONE = [], Pill = later('TryPill', undefined, true) // "Try it", for guests and testers
