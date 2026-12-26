// Arrived.jsx — /checkin/done/:key: you walked in. First what to get, then film it when it lands, the stars only when you have eaten.
// Before the check-in the same page asks "Are you at...?" and already shows what is good here.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useApp } from './store'
import { isDemo } from './demo'
import { reduced, impact, tick } from './fx'
import { cutOf, cut } from './cuts'
import { ems, useFrame } from './fit'
import { run } from './motion'
import { visitFirst } from './db/visits'
import { useDishes, useDishesReady, wanted } from './dishes'
import { Burger, burgerH, drop, give, rise, stampIn } from './Burger'
import { DemoCheckIn } from './Demo'
import { CheckNote, sameDay, useCheck, useTall } from './CheckIn'
import { Extra } from './sheets/Review'
import { Icon, IconButton, Bite, Button, BigName, FoodTile, RatingInput, Face, Who, useBar, stamp, dayWord } from './ui'
import './going.css'

// Where the finger was last: the colour opens from there.
let tapAt = null
if (typeof addEventListener === 'function') addEventListener('pointerdown', e => { tapAt = [e.clientX, e.clientY] }, { capture: true, passive: true })
// Opens in the food's colour from the finger that pressed the button, over the screen it was pressed on. The page transition the app
// would play is ended at once: this is the transition.
function openFrom(el) {
  const page = el.closest('[data-page]'), box = page?.parentNode; if (!box || !document.documentElement.dataset.vt) return
  const old = [...box.children].find(n => n.inert && n.getAttribute('aria-hidden') === 'true' && n.style.zIndex === '45'), r = page.getBoundingClientRect(), [x, y] = tapAt ? [tapAt[0] - r.left, tapAt[1] - r.top] : [r.width / 2, r.height * 0.6]
  let copy = null; if (old) { copy = old.cloneNode(true); Object.assign(copy.style, { zIndex: page.style.zIndex, opacity: 1 }); box.insertBefore(copy, page); copy.scrollTop = old.scrollTop }
  ;[...box.children].forEach(n => n.getAnimations().forEach(a => { try { a.finish() } catch { /* already over */ } }))
  const R = Math.ceil(Math.hypot(Math.max(x, r.width - x), Math.max(y, r.height - y)))
  const a = page.animate([{ clipPath: `circle(26px at ${x}px ${y}px)` }, { clipPath: `circle(${R}px at ${x}px ${y}px)` }], { duration: 340, easing: 'cubic-bezier(.5,0,.2,1)', id: 'open' })
  a.finished.catch(() => {}).finally(() => copy?.remove())
}

export function CheckedIn({ p }) {
  const { lastVisit } = useApp(), at = lastVisit(p)
  if (at) return <Here key={p.key} p={p} at={at} />
  return isDemo(p) ? <DemoCheckIn p={p} /> : <Here key={'ask' + p.key} p={p} />
}

/** What to get here: real dishes, side by side. A tap says "I'm getting this": it is filled in for you when you post. */
export function Dishes({ p, list, className = '', title = 'What to get here' }) {
  const { stay, setStay } = useApp(), mine = stay[p.key]?.dish ?? null
  return (
    <div className={className} data-testid="dishes">
      <h2 className="human text-say2 px-5">{title}</h2>
      <ul className="dish-row hide-scroll">{list.map(d => { const on = mine === d.name; return (
        <li key={d.name}><button type="button" aria-pressed={on} aria-label={`${d.name}${on ? ', you are getting this' : ''}`} onClick={() => { tick(); setStay(p, { dish: on ? '' : d.name }) }} className="eat">
          <span className="eat-pic">{d.photo ? <img src={d.photo} alt="" loading="lazy" decoding="async" /> : <FoodTile place={p} className="absolute inset-0" />}</span>{on && <span aria-hidden className="eat-ok"><Icon.Check size={18} /></span>}
          <span className="eat-name">{d.name}</span></button></li>) })}</ul>
    </div>)
}

/** Five stars, one tap saves. Then one small question at most, then your words, whenever you like. */
function Rate({ p }) {
  const { rate, myRating, setSheet } = useApp(), mine = myRating(p), [now, setNow] = useState(null), [asked, setAsked] = useState(!!mine), stars = now ?? mine?.stars ?? 0
  const tap = async n => { tick(); setNow(n); await rate(p, n); setNow(null) }
  return (
    <div data-testid="rate" className="text-center px-5">
      <p className="human text-say2" aria-live="polite">{mine && !now ? `You gave it ${mine.stars} star${mine.stars > 1 ? 's' : ''}` : 'How was it?'}</p>
      <RatingInput value={stars} onChange={tap} size={42} className="mt-1" />
      {mine && !now && (asked || isDemo(p) ? <div className="min-h-11 fade-up">{mine.body && <p className="text-ui text-soft line-clamp-2 [overflow-wrap:anywhere]">{mine.body}</p>}<Button variant="text" onClick={() => setSheet({ type: 'review', place: p, mine })}>{mine.body ? 'Edit' : 'Add a few words'}</Button></div> : <Extra p={p} onDone={() => setAsked(true)} className="mt-3 text-left" />)}
    </div>)
}
/** The shop only learns "new" when somebody says so, once. */
function FirstTime({ p }) {
  const { setStay } = useApp(), say = v => { tick(); setStay(p, { fh: v ? 'yes' : 'no' }); visitFirst(p.id, v) }
  return <div className="px-5 flex items-center justify-between gap-3 min-h-11" data-testid="first-here"><span className="text-ui font-bold">First time here?</span><span className="flex gap-2"><button type="button" className="chip" onClick={() => say(true)}>Yes</button><button type="button" className="chip" onClick={() => say(false)}>No</button></span></div>
}

function Here({ p, at = null }) {
  const { uid, feed, blocks, demo, go, back, nav, visitsOf, friendsAt, setSheet, clearCheck, stay, myRating, doCheckIn, undoCheckIn, phone, setP } = useApp(), made = isDemo(p), my = stay[p.key] || {}
  const [fresh] = useState(() => !!at && Date.now() - at < 6000 && !reduced()) // the entrance plays only when you have just walked in
  const f = useFrame(), tall = useTall(), c = cutOf(p), page = useRef(null), dish = useRef(null), name = useRef(null), hi = useRef(null), when = useRef(null), table = useRef(null), { busy, say, stop } = useCheck(p)
  const list = useDishes(p), ready = useDishesReady(p), posted = (made ? demo.mine : feed || []).some(x => x.place_id === p.id && (made || (x.user_id === uid && !blocks[x.user_id] && x.at > (at || 0)))), rated = !!myRating(p)
  const [ate, setAte] = useState(() => !!at && (posted || rated || Date.now() - at > 18e5)) // half an hour later the food has come
  const prev = at && visitsOf(p)[1]?.at, friend = friendsAt(p)[0]?.person, side = f >= 480 && tall < 500, getting = my.dish || '', auto = !!my.auto && at && Date.now() - at < 15 * 6e4
  const askFirst = !!at && !made && my.first && !my.fh && !ate, askAuto = !!at && !made && phone.autoHere === null && !my.auto && Date.now() - at < 36e5
  useEffect(() => { if (my.dish === undefined || my.dish === null) { const w = wanted(p); if (w && list.some(d => d.name === w)) setTimeout(() => nudgeDish(w)) } }, [list.length]) // eslint-disable-line react-hooks/exhaustive-deps
  const { setStay } = useApp(), nudgeDish = w => setStay(p, { dish: w })
  // A burger place gets its name inside the burger, when it fits on one line and there is room for it.
  const room = tall - (ate ? 330 : list.length ? 440 : 300), w = Math.min(f - 48, 300, room / 1.02), stack = c.id === 'burger_2' && !side && w > 190 && w / ems(p.name) >= 34
  useBar(c.tone[0])
  useLayoutEffect(() => {
    if (!fresh) return undefined
    queueMicrotask(() => page.current && openFrom(page.current))
    // The name comes down, the table comes up, the food lands on the table and the table feels it. All of it inside a second.
    rise(hi.current, { delay: stack ? 700 : 170 }); stampIn(name.current, { delay: 130 }); rise(when.current, { delay: stack ? 780 : 420, y: 8 })
    run(table.current, [{ transform: 'translateY(105%)' }, { transform: 'none' }], { duration: 380, delay: 90, easing: 'cubic-bezier(.32,.72,0,1)', fill: 'backwards', id: 'table' })
    const hit = 560; drop(dish.current, { delay: 250, hit: hit - 250, tilt: -13 })
    if (!stack) { run(table.current, [{ translate: '0 0', easing: 'cubic-bezier(.2,.8,.3,1)' }, { translate: '0 9px', offset: 0.3, easing: 'cubic-bezier(.4,0,.4,1)' }, { translate: '0 -2px', offset: 0.68 }, { translate: '0 0' }], { duration: 300, delay: hit, id: 'thud' }); give(name.current, { delay: hit, k: 0.97 }) }
    ;[...(table.current?.querySelectorAll('.dish, [data-late]') || [])].slice(0, 6).forEach((s, i) => rise(s, { delay: 230 + i * 50, y: 22, ms: 320 }))
    const t = stack ? 0 : setTimeout(() => { impact() }, hit); return () => clearTimeout(t)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => clearCheck, []) // eslint-disable-line react-hooks/exhaustive-deps
  const time = !at ? null : auto ? <div ref={when} className="mt-1 flex items-center justify-center gap-3 text-cap font-semibold"><span>Checked in by itself</span><Button variant="text" onClick={async () => { if (await undoCheckIn(p)) go('watch') }}>Not here?</Button></div>
    : <p ref={when} className="mt-1.5 text-cap font-semibold">{stamp(at)}{prev ? `. Last time was ${dayWord(prev)}.` : p.street ? `, ${p.street}` : ''}</p>
  const film = () => nav(`/create/${p.key}`), close = () => (at ? go('watch') : back())
  return (
    <div ref={page} className="on-food relative min-h-full flex flex-col land:grid land:grid-cols-2 overflow-x-clip" data-testid={at ? 'checked-in' : 'not-yet'}>
      <div className="relative flex-1 flex flex-col min-h-0">
        <div className="absolute z-20 left-4 top-[calc(env(safe-area-inset-top)+8px)]"><IconButton label="Close" onClick={close} data-fx="x"><Icon.Close size={22} /></IconButton></div>
        <div className="relative z-10 px-5 pt-[calc(env(safe-area-inset-top)+14px)] text-center flex flex-col items-center"><p ref={hi} className="human text-t1 px-12">{!at ? 'Are you at' : sameDay(at) ? <>You&#8217;re here.</> : 'You were here.'}</p>
          {stack ? time : <><div ref={name} className="mt-2.5 max-[359px]:mt-2"><BigName name={p.name} max={tall < 640 ? 44 : 72} lines={2} className="!ml-0" /></div>{time}</>}</div>
        {stack ? <div className="relative z-10 flex-1 grid place-items-center pt-2 pb-4" style={{ minHeight: burgerH(p.name, w, 92) }}><Burger name={p.name} width={w} max={92} play={fresh ? 60 : null} onShut={fresh ? () => { impact() } : undefined} /></div>
          : <div aria-hidden className="relative z-10 flex-1 min-h-[120px]"><div ref={dish} className="absolute inset-x-0 top-2 -bottom-6 land:bottom-3 flex items-end justify-center pointer-events-none" style={{ transformOrigin: '50% 100%' }}><img src={cut(c.id, 'm')} alt="" className="food-shadow h-full max-h-[290px] w-[min(300px,80vw)] object-contain object-bottom" /></div></div>}
      </div>
      <div ref={table} className="relative bg-white text-ink rounded-t-xl land:rounded-t-none land:self-stretch land:flex land:flex-col land:justify-center pt-8 wide:pb-4 wide:[&>*]:w-full wide:[&>*]:max-w-[560px] wide:[&>*]:mx-auto [--color-soft:#57433A] [--color-muted:#75604F]" data-plate>
        {ate ? <Rate p={p} />
          : list.length > 0 ? <Dishes p={p} list={list} /> : ready && <p data-late className="human text-say2 px-5 max-w-[330px]">{at ? 'Nobody has filmed a dish here yet. Yours is the first.' : 'Nobody has filmed a dish here yet.'}</p>}
        <div data-late className="mt-2">
          {askFirst ? <FirstTime p={p} /> : askAuto ? <div className="px-5 flex items-center gap-3 min-h-11 text-ui font-bold" data-testid="ask-auto"><span className="flex-1 min-w-0 leading-5">Next time, check you in when you open this there?</span><Button size="md" onClick={() => { tick(); setP('autoHere', 'trip') }}>Yes</Button><button type="button" className="chip" onClick={() => setP('autoHere', false)}>No</button></div> : friend && !ate && at ? <div className="mx-5 min-h-11 flex items-center gap-3"><Face p={friend} size={32} /><span className="flex-1 min-w-0 text-ui flex items-center gap-1.5 flex-wrap"><b><Who p={friend} onDemo={() => setSheet({ type: 'demo' })} /></b> was here too</span><Button variant="text" onClick={() => setSheet({ type: 'share', place: p, note: 'I made it here' })}>Tell {friend.name.split(' ')[0]}</Button></div> : null}</div>
        <div data-late className="here-foot">
          {!at ? <><CheckNote check={stop} onSignIn={() => nav('/signin')} className="mb-3" /><Bite icon={<Icon.Here />} busy={busy} sub={say || undefined} onClick={() => doCheckIn(p)}>I&#8217;m here</Bite><div className="mt-1 flex justify-center"><Button variant="text" onClick={back}>No, not yet</Button></div></>
            : ate ? <>{posted ? <Bite icon={<Icon.Check />} onClick={close}>Done</Bite> : <><Bite icon={<Icon.Camera />} onClick={film}>Post a photo or clip</Bite><div className="mt-1 flex justify-center"><Button variant="text" className="px-4" onClick={close}>Done</Button></div></>}</>
            : <><Bite icon={<Icon.Camera />} sub={getting ? `${getting}, before the first bite` : 'Before the first bite'} onClick={film}>Film it when it lands</Bite>
              <div className="mt-1 flex justify-center gap-x-8"><Button variant="text" onClick={() => setAte(true)}>Already ate? Rate it</Button><Button variant="text" onClick={close}>Done</Button></div></>}
        </div>
      </div>
    </div>)
}
