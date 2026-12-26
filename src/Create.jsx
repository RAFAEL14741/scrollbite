// Create.jsx — /create(/:key): one photo or clip from a place you checked in at. First how to film it, in three pictures. Then the card itself, exactly
// as it will stand on Watch: you type on it. A real one goes to uploads.js and goes up by itself; at a demo place it stays on this phone.
import { useEffect, useRef, useState } from 'react'
import { useApp } from './store'
import { byKey, byDbId } from './places'
import { inApp, outside } from './inapp'
import { begin, warmUp } from './media'
import { useDishes, wanted } from './dishes'
import { CLIPS } from './demo/data'
import { MEDIA } from './demo/media'
import { isDemo } from './demo'
import { cutOf } from './cuts'
import { useFrame } from './fit'
import { run } from './motion'
import { impact, reduced, success } from './fx'
import { stampIn, rise } from './Burger'
import { TryDemo } from './Demo'
import { useTall } from './CheckIn'
import { Icon, Bite, Button, BigName, Food, FoodTile, DemoTag, TopBar, toneOfFood, useBar, dayWord } from './ui'
import './going.css'

// ---- how to film it: three pictures, three words each. The light, the angle, the moment.
const Guide = () => (
  <ul className="guide" aria-label="How to make food look good">
    <li style={{ '--g': '#E08A1E' }}><svg aria-hidden viewBox="0 0 110 150" preserveAspectRatio="none"><path d="M34 0H92L110 150H10z" fill="#FFE7AE" /><path d="M61 0h5l-2 150h-8zM28 52l74-4 1 5-76 4z" fill="#E08A1E" /></svg><Food id="pancakes" px={96} eager shadow className="guide-food" style={{ left: 11, top: 30 }} /><b>By the window</b></li>
    <li style={{ '--g': '#6E2C8F' }}><Food id="burger_2" px={176} eager className="guide-food" style={{ left: -34, top: 6 }} /><svg aria-hidden viewBox="0 0 110 150" fill="none" stroke="#FFFBF2" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"><path d="M10 30V18a8 8 0 0 1 8-8h12M80 10h12a8 8 0 0 1 8 8v12M100 76v12a8 8 0 0 1-8 8H80M30 96H18a8 8 0 0 1-8-8V76" /></svg><b>Low and close</b></li>
    <li style={{ '--g': '#A31D2D' }}><Food id="ramen" px={118} eager shadow className="guide-food" style={{ left: -4, top: 34 }} /><svg aria-hidden viewBox="0 0 110 150" fill="none" stroke="#FFFBF2" strokeWidth="6" strokeLinecap="round" className="steam"><path d="M34 40c-9-9 9-15 0-26" /><path d="M56 34c-9-9 9-15 0-26" /><path d="M78 40c-9-9 9-15 0-26" /></svg><b>Catch the steam</b></li>
  </ul>)

/** Sent: the card is bitten, flies off, and the word under it is all there is to read. Then you are back on Watch, where the bar shows how far it is. */
function useSendOff(card, word) {
  const [on, setOn] = useState(false), end = useRef(null)
  const go = then => {
    if (reduced() || !card.current) { then(); return }
    setOn(true); const c = card.current, ease = 'cubic-bezier(.23,1,.32,1)'; let over = false; end.current = () => { if (!over) { over = true; then() } }
    run(c, [{ transform: 'none' }, { transform: 'scale(.82) translateY(-3%)' }], { duration: 300, easing: ease, fill: 'forwards', id: 'send-1' })
    const bites = c.querySelectorAll('[data-chomp]'); bites.forEach((b, i) => run(b, [{ transform: 'scale(0)', opacity: 1 }, { transform: 'scale(1.12)', offset: 0.6, opacity: 1 }, { transform: 'scale(1)', opacity: 1 }], { duration: 130, delay: 320 + i * 130, fill: 'both', easing: 'ease-out', id: 'chomp' }))
    setTimeout(() => impact(), 330); setTimeout(() => impact(), 460)
    run(c.parentNode, [{ transform: 'none', easing: 'cubic-bezier(.3,0,.6,0)' }, { transform: 'translateY(3%)', offset: 0.24, easing: 'cubic-bezier(.6,0,.9,.5)' }, { transform: 'translateY(-125%) rotate(-7deg)' }], { duration: 520, delay: 640, fill: 'forwards', id: 'send-2' })
    requestAnimationFrame(() => { const w = word.current; if (!w) return; stampIn(w.querySelector('.display'), { delay: 960 }); rise(w.querySelector('.human'), { delay: 1140 }); run(w.querySelector('.sent-food'), [{ transform: 'translateY(70%) rotate(16deg)' }, { transform: 'translateY(-3%) rotate(-2deg)', offset: 0.7 }, { transform: 'none' }], { duration: 460, delay: 900, easing: 'cubic-bezier(.23,1,.32,1)', fill: 'backwards', id: 'sent-food' }) })
    setTimeout(success, 1130); setTimeout(() => end.current(), 2250)
  }
  return [on, go, () => end.current?.()]
}

export default function Create({ start }) {
  const { back, go, nav, mine, setSheet, sheet, postClip, doCheckIn, visitsOf, lastVisit, stay, posting } = useApp()
  const been = [...new Set(mine.map(c => c.place_id))].map(byDbId).filter(Boolean), asked = start ? byKey(start) : null, demo = isDemo(start)
  const [picked, setKey] = useState(null), key = demo ? (asked && visitsOf(asked).length ? start : null) : picked || (start && been.some(p => p.key === start) ? start : been.length === 1 && !start ? been[0].key : null)
  const [m, setM] = useState(null), [work, setWork] = useState(null), [pct, setPct] = useState(null), [err, setErr] = useState(''), [dish, setDish] = useState(null), [cap, setCap] = useState(''), [typing, setTyping] = useState(false), [hint, setHint] = useState(false), [busy, setBusy] = useState(false)
  const photo = useRef(null), film = useRef(null), lib = useRef(null), url = useRef(null), card = useRef(null), word = useRef(null), f = useFrame(), tall = useTall(); url.current = m?.url
  const p = key && byKey(key), blocked = !p && (demo || !been.length || (start && asked && !been.some(x => x.key === start))), food = cutOf(p || asked || { name: '' }), known = useDishes(p || null)
  const said = dish ?? ((p && (stay[p.key]?.dish || wanted(p))) || ''), [gone, sendOff, skip] = useSendOff(card, word), fast = p ? Date.now() - (lastVisit(p) || 0) < 18e5 : false
  useEffect(() => { if (!blocked) warmUp() }, [blocked])
  const held = useRef(null) // the shrinking that still belongs to this screen: leaving stops it, posting hands it over
  useEffect(() => () => { held.current?.stop(); held.current = null; if (url.current?.startsWith('blob:')) URL.revokeObjectURL(url.current) }, [])
  const here = useRef(true), sending = useRef(false), words = useRef(null); useEffect(() => { here.current = true; return () => { here.current = false } }, [])
  useEffect(() => { const h = e => setKey(e.detail); addEventListener('sb:postplace', h); return () => removeEventListener('sb:postplace', h) }, [])
  useEffect(() => (work ? work.on(setPct) : undefined), [work])
  useEffect(() => { if (m) run(card.current, [{ transform: 'scale(.9)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 380, easing: 'cubic-bezier(.2,1,.3,1)', id: 'photo-in' }) }, [!!m])
  useBar(blocked ? '#7D4526' : m && !gone ? '#15100C' : food.tone[0])
  if (blocked) return (
    <div className="on-food min-h-full flex flex-col" style={toneOfFood('c2')} data-testid="create-blocked">
      <TopBar light onClose={back} />
      <div className="relative z-10 px-5 pt-1"><BigName name="Check in first" max={tall < 640 ? 56 : 76} lines={2} pad={90} /><p className="mt-3 text-body font-semibold max-w-[280px]">{asked ? `Then post what you got at ${asked.name}.` : 'Then post what you got.'}</p></div>
      <div aria-hidden className="relative flex-1 min-h-[180px] land:min-h-[80px] overflow-x-clip"><Food id="c2" px={tall < 460 ? 140 : tall < 640 ? 190 : 280} eager shadow className="absolute -left-10 top-1/2 -translate-y-1/2" /></div>
      <div className="relative px-5 pb-[max(14px,env(safe-area-inset-bottom))]"><Bite icon={<Icon.Here />} onClick={() => (asked ? doCheckIn(asked).then(r => !r.ok && !['guest', 'busy'].includes(r.state) && !r.demo && nav('/checkin', { replace: true })) : nav('/checkin', { replace: true }))}>Check in</Bite>{!demo && <div className="mt-1 flex justify-center"><TryDemo to="create" /></div>}</div>
    </div>)
  if (!posting && !demo) return (
    <div className="on-food min-h-full flex flex-col" style={toneOfFood(food.id)} data-testid="create-paused"><TopBar light onClose={back} /><div className="px-5 pt-1 flex-1"><BigName name="Posting is paused" max={72} lines={2} /><p className="mt-3 text-body font-semibold max-w-[300px]">For everybody, for a little while. Film it anyway: you can post it later today.</p></div><div className="px-5 pb-[max(18px,env(safe-area-inset-bottom))]"><Bite icon={<Icon.Check />} onClick={back}>OK</Bite></div></div>)

  const drop = () => { held.current?.stop(); held.current = null; if (url.current?.startsWith('blob:')) URL.revokeObjectURL(url.current); setWork(null); setPct(null); setM(null) }
  // The clip plays right away, as it was filmed. Making it small goes on behind it, while you say what it is.
  const pick = async e => {
    const x = e.target.files?.[0]; e.target.value = ''; if (!x) return
    setErr(''); setHint(false); drop(); const w = begin(x), video = !/^image\//.test(x.type) && !/\.(jpe?g|png|webp|heic)$/i.test(x.name), raw = URL.createObjectURL(x); held.current = w
    setWork(w); setM({ kind: video ? 'video' : 'image', url: raw, raw: x, work: w })
    try { const next = await w.done; if (held.current !== w) return; setM(o => ({ ...next, url: video ? o.url : next.url, cover: next.poster && URL.createObjectURL(next.poster) })); if (!video) URL.revokeObjectURL(raw); else URL.revokeObjectURL(next.url); setWork(null) } catch (z) { if (held.current !== w) return; drop(); if (z.code !== 'stopped') setErr(z.message) }
  }
  // Trying it inside Instagram has no wall in front of it, but the camera may not open there: ask for the normal picker and say what else works.
  const inside = demo && !!inApp(), lens = inside ? undefined : 'environment'
  const camera = r => { if (!demo && outside(setSheet, 'use the camera', `/create/${p?.key || ''}`)) return; if (inside && r !== lib) setHint(true); r.current.click() }
  words.current = { dish: said, caption: cap }
  const post = async () => {
    if (gone || sending.current) return; if (!p) { setSheet({ type: 'postplace', places: been, at: key }); return } document.activeElement?.blur?.(); sending.current = true; setBusy(true)
    try {
      let x = m; if (demo && m.work) { x = await m.work.done.catch(() => null); if (!x || held.current !== m.work) return } // a demo clip stays here, so it has to be ready first. When it cannot be, pick() says why
      if (await postClip(p, x, words.current) && here.current) { held.current = null; url.current = null; sendOff(() => go('watch')) }
    } finally { sending.current = false; setBusy(false) }
  }
  const sample = demo && (CLIPS.filter(c => c.kind === 'image').find(c => c.place_id === start) || CLIPS.find(c => c.id === 'demo-c-p2'))
  const change = been.length > 1 && !demo, choose = () => change && setSheet({ type: 'postplace', places: been, at: key })
  const inputs = <><input ref={photo} type="file" accept="image/*" capture={lens} className="hidden" onChange={pick} aria-label="Take a photo file" /><input ref={film} type="file" accept="video/*" capture={lens} className="hidden" onChange={pick} aria-label="Record a clip" /><input ref={lib} type="file" accept="image/*,video/mp4,video/quicktime" className="hidden" onChange={pick} aria-label="Choose a clip" /></>

  if (!m) return (
    <div className="min-h-full flex flex-col" data-testid="create" style={toneOfFood(food.id)}>{inputs}
      <div className="on-food relative shrink-0 pb-[96px]"><TopBar light onClose={back} /><div className="relative px-5 pt-1"><BigName name="Show what you got" max={68} lines={2} width={Math.min(f - 40, 330)} className="land:!text-[44px]" /></div></div>
      <div className="-mt-[78px] relative z-10 w-full max-w-[520px]"><Guide /></div>
      <button type="button" onClick={choose} disabled={!change} className={`${change ? 'row-press' : ''} w-full max-w-[520px] min-h-[72px] mt-3 px-5 py-2 flex items-center gap-4 text-left`} aria-label={p ? `From ${p.name}${change ? ', change' : ''}` : 'Pick the place'}>
        {p ? <FoodTile place={p} size={52} /> : <span className="w-[52px] h-[52px] rounded-md bg-raised grid place-items-center"><Icon.Pin size={24} /></span>}
        <span className="flex-1 min-w-0"><span className="text-t4 font-bold line-clamp-2 [overflow-wrap:anywhere]">{p ? p.name : 'Which place?'}</span><span className="block mt-0.5 text-cap font-semibold text-muted">{p ? `You were here ${dayWord(lastVisit(p))}` : 'Pick one you checked in at'}</span></span>{change && <span className="btn-text" aria-hidden>{p ? 'Change' : 'Pick'}</span>}</button>
      {err && <p role="alert" data-testid="media-error" className="mx-5 mt-2 max-w-[480px] rounded-md bg-raised px-4 py-3 text-ui font-semibold fade-up">{err}</p>}
      <div className="mt-auto px-5 pt-4 w-full max-w-[520px] pb-[max(12px,env(safe-area-inset-bottom))]">
        {hint && <p role="status" className="mb-2.5 text-ui font-semibold">No camera here? Pick from your phone{sample ? ' or use a sample photo' : ''}.</p>}
        <Bite icon={<Icon.Video />} sub="7 to 9 seconds, just the food" onClick={() => camera(film)}>Film it</Bite>
        <Button full variant="outline" className="mt-2.5" icon={<Icon.Camera size={22} />} onClick={() => camera(photo)}>Take a photo</Button>
        <div className="mt-1 flex flex-wrap justify-center gap-x-7"><Button variant="text" onClick={() => camera(lib)}>Pick from your phone</Button>{sample && <Button variant="text" onClick={() => { const x = MEDIA[sample.id]; setErr(''); setM({ sample: sample.id, kind: 'image', url: x.url }) }}>Use a sample photo</Button>}</div>
        {demo && <p className="text-center text-mini font-semibold text-muted">Only you will see this. It stays on this phone.</p>}
      </div>
    </div>)

  const like = said.trim().toLowerCase(), tips = known.filter(d => d.name.toLowerCase() !== like && (!typing || d.name.toLowerCase().includes(like))).slice(0, 6)
  return (
    <div className="on-food relative h-full min-h-[540px] overflow-clip" data-testid="create" style={toneOfFood(food.id)} onClick={gone ? skip : undefined}>{inputs}
      {gone && <div ref={word} className="absolute inset-0 grid content-start pt-[22vh] px-6 overflow-hidden" role="status" data-testid="sent"><p className="display origin-left text-[min(27cqw,128px)] leading-[.95]">{fast ? <>Now<br />eat.</> : <>On its<br />way.</>}</p><p className="human text-say mt-4 max-w-[300px]">{demo ? 'Only you can see this one.' : 'It goes up by itself. You can put the phone away.'}</p><Food id={food.id} px={Math.min(330, tall * 0.36)} eager shadow className="sent-food absolute -right-10 -bottom-6" /></div>}
      <div className="absolute inset-0" inert={gone || undefined}><div ref={card} className="new-card" data-sent={gone || undefined} data-over data-testid="preview">
        {m.kind === 'video' ? <video key={m.url} src={m.url} poster={m.cover} muted loop playsInline autoPlay className="absolute inset-0 w-full h-full object-cover" /> : <img src={m.url} alt="Your photo" className="absolute inset-0 w-full h-full object-cover" />}
        <div aria-hidden className="shade-top" />
        <TopBar float onClose={back} right={<Button variant="text" className="!text-white decoration-white" onClick={drop}>Another one</Button>} />
        {(work && m.kind === 'video') || m.note ? <div className="shrink-line" role="status" data-testid="shrink">{work ? <><span className="spin w-4 h-4 rounded-full border-2 border-white/40 border-t-white shrink-0" /><span className="tabular">Getting it ready{pct ? `, ${Math.round(pct * 100)}%` : ''}</span><button type="button" onClick={drop} className="ml-1">Stop</button></> : <span>{m.note}</span>}</div> : null}
        <div data-pass className="foot new-foot" style={{ bottom: 'max(14px, env(safe-area-inset-bottom))' }}>
          <div className="foot-text">
            <button type="button" onClick={choose} disabled={!change && !!p} className="block max-w-full text-left min-h-11" aria-label={p ? `From ${p.name}${change ? ', change the place' : ''}` : 'Pick the place'}><BigName as="span" name={p ? p.name : 'Which place?'} max={48} lines={2} width={Math.min(f, 480) - 100} className="!block line-clamp-2" /></button>
            <input value={said} onChange={e => setDish(e.target.value)} onFocus={() => setTyping(true)} onBlur={() => setTyping(false)} maxLength={60} aria-label="What did you get?" placeholder="What did you get?" autoCapitalize="sentences" autoCorrect="off" enterKeyHint="done" onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()} className="on-card human" />
            {tips.length > 0 && (typing || !like) && <div className="tips hide-scroll" role="group" aria-label="Known here">{tips.map(d => <button key={d.name} type="button" onPointerDown={e => e.preventDefault()} onClick={() => { setDish(d.name); document.activeElement?.blur?.() }}>{d.name}</button>)}</div>}
            <input value={cap} onChange={e => setCap(e.target.value)} maxLength={150} aria-label="Say something (optional)" placeholder="Ask for the green sauce" autoCapitalize="sentences" enterKeyHint="done" onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()} className="on-card on-card-2" />
            <div className="foot-rail" aria-hidden><span className="rail-act"><Icon.Heart solid size={30} /></span><span className="rail-act"><Icon.Share size={28} /></span><span className="rail-act"><Icon.Save solid size={27} /></span></div>
          </div>
          <Bite className="mt-3.5" busy={busy} disabled={!!sheet} icon={p ? <Icon.Go /> : <Icon.Pin />} onClick={post}>{p ? 'Post' : 'Pick the place'}</Bite>
          <p className="mt-2 text-mini font-semibold">{demo ? <>Only you will see this. It stays on this phone. <DemoTag on /></> : 'Everyone can see it, with the place and the day. Members also see your name.'}</p>
        </div>
        <i data-chomp /><i data-chomp /><i data-chomp />
      </div></div>
    </div>)
}
