// CheckIn.jsx — /checkin (Scanner) and /checkin/done/:placeId (CheckedIn). Owner: check-in builder.
// Flow: camera reads the shop's QR (jsqr, a few frames a second) -> api.placeByQr(code) -> location check (prototype:
// always passes, said out loud) -> store.checkIn(placeId) -> nav(`/checkin/done/${id}`, { replace: true }).
import { useEffect, useRef, useState } from 'react'
import jsQR from 'jsqr'
import { useApp } from './store'
import { useLayout } from './layout'
import { RESTAURANTS, placeByQr, DEAL_MS } from './api'
import { THUMB, PHOTO } from './photos'
import { Icon, Button, ShopFront, DealTicket, useCountdown, Signoff, PlaceName, PlaceIcon, StatusTag, stamp, possessive } from './ui'

const dayText = ts => new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
const CODE_SHAPE = /SB-[A-Z]+-[A-Z0-9]{4}/i
const SCAN_MS = 200 // about 5 frames a second
const LOCATION_MS = 800 // how long the (prototype) location check shows

function CameraOff({ size = 28 }) {
  return <svg aria-hidden width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 3l18 18" /><path d="M9.5 5H14l1.5 2H19a2 2 0 0 1 2 2v7.2M17 19H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h.5" /><path d="M9.9 9.9A3 3 0 0 0 14.1 14.1" /></svg>
}

// ======================================================================= Scanner
export function Scanner() {
  const { back, checkIn, nav, lastVisit, visited } = useApp()
  const videoRef = useRef(null), canvasRef = useRef(null)
  const lock = useRef(false), noteTimer = useRef(0), arriveTimer = useRef(0)
  const [cam, setCam] = useState(() => (navigator.mediaDevices?.getUserMedia ? 'asking' : 'none')) // asking | live | denied | none
  const [tries, setTries] = useState(0)
  const [note, setNote] = useState(null) // { kind: 'bad' | 'unknown', code? } | { kind: 'today', place, at }
  const [busy, setBusy] = useState(null) // the place we are checking you in at
  const [typing, setTyping] = useState(false)
  const [code, setCode] = useState('')
  const arrive = useRef(null)

  const release = () => { lock.current = false; videoRef.current?.play?.().catch(() => {}) }
  // Go to the check-in for a place: location check (prototype), then the store.
  const arriveAt = place => {
    if (lock.current) return
    lock.current = true
    videoRef.current?.pause()
    const last = lastVisit(place.id)
    if (last && new Date(last).toDateString() === new Date().toDateString()) { setNote({ kind: 'today', place, at: last }); return } // already known: no need to check where you are
    setNote(null); setBusy(place)
    clearTimeout(arriveTimer.current)
    arriveTimer.current = setTimeout(async () => {
      const res = await checkIn(place.id)
      if (res.ok) { nav(`/checkin/done/${place.id}`, { replace: true }); return }
      setBusy(null)
      if (res.reason === 'today') setNote({ kind: 'today', place, at: lastVisit(place.id) })
      else { setNote({ kind: 'unknown' }); release() }
    }, LOCATION_MS)
  }
  useEffect(() => { arrive.current = arriveAt })
  const flag = n => { setNote(n); clearTimeout(noteTimer.current); noteTimer.current = setTimeout(() => setNote(x => (x && x.kind !== 'today' ? null : x)), 2200) }

  // Camera: ask for the rear camera, look at a small copy of the picture a few times a second, stop on leave.
  useEffect(() => {
    let stream = null, timer = 0, dead = false
    const video = videoRef.current
    const md = navigator.mediaDevices
    if (!md?.getUserMedia) return undefined
    const tick = () => {
      timer = setTimeout(tick, SCAN_MS)
      const v = videoRef.current, c = canvasRef.current
      if (!v || !c || lock.current || document.hidden || v.readyState < 2 || !v.videoWidth) return
      const k = Math.min(1, 640 / Math.max(v.videoWidth, v.videoHeight))
      const w = Math.round(v.videoWidth * k), h = Math.round(v.videoHeight * k)
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h }
      const g = c.getContext('2d', { willReadFrequently: true })
      g.drawImage(v, 0, 0, w, h)
      const hit = jsQR(g.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' })
      if (!hit?.data) return
      const place = placeByQr(hit.data)
      if (place) arrive.current(place)
      else flag(CODE_SHAPE.test(hit.data) ? { kind: 'unknown', code: CODE_SHAPE.exec(hit.data)[0].toUpperCase() } : { kind: 'bad' })
    }
    md.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false })
      .then(st => {
        if (dead) { st.getTracks().forEach(t => t.stop()); return undefined }
        stream = st
        const v = videoRef.current; v.srcObject = st
        return v.play().then(() => { if (dead) return; setCam('live'); timer = setTimeout(tick, SCAN_MS) })
      })
      .catch(e => { if (!dead) setCam(e?.name === 'NotAllowedError' || e?.name === 'SecurityError' ? 'denied' : 'none') })
    return () => {
      dead = true; clearTimeout(timer); clearTimeout(noteTimer.current); clearTimeout(arriveTimer.current)
      stream?.getTracks().forEach(t => t.stop())
      if (video) video.srcObject = null
    }
  }, [tries])

  // Typed code.
  const submit = e => {
    e.preventDefault()
    if (!CODE_SHAPE.test(code)) { flag({ kind: 'bad' }); return }
    const p = placeByQr(code)
    if (p) arrive.current(p); else flag({ kind: 'unknown', code: CODE_SHAPE.exec(code)[0].toUpperCase() })
  }
  const another = () => { setNote(null); setBusy(null); release() }

  const off = cam === 'denied' || cam === 'none'
  const showTyping = typing || off
  const frame = 'min(100%, 42dvh, 330px)'
  let line = null
  if (busy) line = { t: `Checking you are at ${busy.name}`, s: 'Prototype mode: your location is not checked yet, so this always passes.', busy: true }
  else if (note?.kind === 'bad') line = { t: 'That is not a ScrollBite code', s: 'Look for the card with the ScrollBite name on the counter.', warn: true }
  else if (note?.kind === 'unknown') line = { t: 'We do not know this place yet', s: note.code ? `Code ${note.code} is not on ScrollBite yet.` : 'That code is not on ScrollBite yet.', warn: true }
  else if (cam === 'asking') line = { t: 'Asking to use your camera' }
  else if (cam === 'live') line = { t: 'Point at the QR code on the counter card' }

  return (
    <div className="min-h-full flex flex-col px-5 pb-[max(28px,env(safe-area-inset-bottom))] wide:min-h-0 wide:my-10 wide:rounded-xl wide:border wide:border-hair wide:bg-surface wide:px-8 wide:pb-8" data-testid="scanner">
      <div className="h-[60px] flex items-center -ml-3 shrink-0 wide:h-[68px]"><button onClick={back} aria-label="Close" className="w-11 h-11 grid place-items-center"><Icon.Close size={22} /></button></div>
      <h1 className="display text-t2">Check in</h1>
      <p className="text-ui text-soft mt-1">Scan the QR code on the counter card.</p>
      <p className="hidden wide:block text-cap text-muted mt-1" data-testid="phone-note">Checking in is meant for your phone, at the shop.</p>

      <div className={`mt-4 mx-auto rounded-xl overflow-hidden relative bg-media ${off ? 'min-h-[212px]' : 'aspect-square'}`} style={{ width: frame }} data-testid="viewfinder" data-cam={cam}>
        <video ref={videoRef} muted playsInline autoPlay aria-label="Camera view" className={`absolute inset-0 w-full h-full object-cover ${cam === 'live' ? '' : 'invisible'}`} />
        <canvas ref={canvasRef} className="hidden" aria-hidden />
        {cam === 'live' && <>
          <div aria-hidden className="absolute inset-0 pointer-events-none" style={{ boxShadow: 'inset 0 0 0 1px rgba(243,239,230,.12), inset 0 0 60px rgba(18,17,16,.45)' }} />
          {[['top-5 left-5 border-t-[3px] border-l-[3px] rounded-tl-[14px]'], ['top-5 right-5 border-t-[3px] border-r-[3px] rounded-tr-[14px]'], ['bottom-5 left-5 border-b-[3px] border-l-[3px] rounded-bl-[14px]'], ['bottom-5 right-5 border-b-[3px] border-r-[3px] rounded-br-[14px]']].map(([c]) => (
            <span key={c} aria-hidden className={`absolute w-9 h-9 transition-opacity duration-150 ${c} ${busy ? 'border-gold' : 'border-cream/90'}`} style={busy ? { animation: 'dropin .6s var(--ease-out) both' } : undefined} />))}
        </>}
        {cam === 'asking' && <div className="absolute inset-0 grid place-items-center text-muted"><Icon.Scan size={34} /></div>}
        {off && (
          <div className="absolute inset-0 bg-surface grid place-items-center text-center px-5" data-testid={cam === 'denied' ? 'cam-denied' : 'cam-none'}>
            <div className="flex flex-col items-center">
              <span className="text-muted"><CameraOff /></span>
              <div className="display text-t4 mt-2.5">{cam === 'denied' ? 'Camera is off' : 'No camera found'}</div>
              <p className="text-cap text-soft mt-1.5 max-w-[250px]">{cam === 'denied'
                ? 'ScrollBite needs your camera to read the code. Allow it in your browser or phone settings, then try again.'
                : 'This device has no camera we can use here. Type the code below or pick a place.'}</p>
              {cam === 'denied' && <Button size="md" variant="outline" className="mt-3" onClick={() => { setCam('asking'); setTries(t => t + 1) }}>Try again</Button>}
            </div>
          </div>)}
      </div>

      <div className={`mt-3.5 text-center ${off ? '' : 'min-h-[44px]'}`} role="status" aria-live="polite" data-testid="scan-line">
        {line && <>
          <div className={`text-[15px] leading-5 font-semibold ${line.warn ? 'text-danger' : 'text-ink'}`}>{line.t}{line.busy && <span aria-hidden className="inline-block w-1.5 h-1.5 rounded-full bg-gold ml-2 align-middle" style={{ animation: 'dropin 1s ease-in-out infinite alternate both' }} />}</div>
          {line.s && <div className="text-cap text-muted mt-0.5">{line.s}</div>}
        </>}
        {note?.kind === 'today' && (
          <div className="rounded-lg bg-surface border border-hair px-4 py-3.5 text-left fade-up" data-testid="already-today">
            <div className="flex items-center gap-2.5"><span aria-hidden className="w-[18px] h-[18px] rounded-full bg-cream text-bg grid place-items-center shrink-0"><Icon.Check size={12} /></span><div className="text-[15px] leading-5 font-semibold">You already checked in at {note.place.name} today</div></div>
            <div className="text-cap text-muted mt-1 ml-[28px]">{note.at ? `Checked in at ${stamp(note.at).split(', ')[1]}. One check-in a day is plenty.` : 'One check-in a day is plenty.'}</div>
            <div className="mt-3 flex flex-wrap gap-2.5"><Button size="md" className="flex-1 basis-[150px]" onClick={() => nav(`/checkin/done/${note.place.id}`, { replace: true })}>See your check-in</Button><Button size="md" variant="outline" className="flex-1 basis-[120px]" onClick={another}>Scan another</Button></div>
          </div>)}
      </div>

      <div className="mt-2">
        {!off && <button type="button" onClick={() => setTyping(t => !t)} aria-expanded={typing} className="w-full min-h-[44px] flex items-center justify-between text-[15px] font-semibold text-soft border-t border-hair">
          Type the code instead<span className={`transition-transform duration-150 ${typing ? 'rotate-180' : ''}`}><Icon.ChevronDown size={20} /></span></button>}
        {showTyping && <form className="mt-2 flex gap-2 fade-up" onSubmit={submit}>
          <input value={code} onChange={e => setCode(e.target.value)} placeholder="SB-SLICE-7F3K" aria-label="Counter code" autoCapitalize="characters" autoCorrect="off" spellCheck={false} className="field flex-1 min-w-0 h-11 rounded-md px-3.5 text-ui outline-none tracking-wide" />
          <Button size="md" type="submit">Check in</Button>
        </form>}
      </div>

      <div className="mt-7 eyebrow">Prototype: pick a place</div>
      <p className="text-cap text-muted mt-1">No shop has a real code yet, so you can check in here to test.</p>
      <ul className="mt-1.5 divide-y divide-hair">{RESTAURANTS.map(p => (
        <li key={p.id}><button onClick={() => arrive.current(p)} className="w-full min-h-[56px] flex items-center gap-3 text-left">
          <span className="w-9 h-9 rounded-md bg-raised grid place-items-center text-soft shrink-0"><PlaceIcon kind={p.icon} size={20} /></span>
          <span className="flex-1 min-w-0"><span className="block text-ui font-semibold truncate">{p.name}</span><span className="block text-cap text-muted truncate">{p.street}</span></span>
          <StatusTag visited={visited(p.id)} size="sm" />
        </button></li>))}</ul>
    </div>)
}

// ======================================================================= Checked in
function DealEnded({ place }) {
  const fv = place.firstVisit
  return (
    <div className="w-full rounded-lg bg-surface border border-hair p-4 flex items-center gap-3.5" data-testid="deal-ended">
      <img src={THUMB[fv.itemId] || PHOTO[fv.itemId]} alt="" className="w-14 h-14 rounded-sm object-cover shrink-0 opacity-50" />
      <div className="min-w-0">
        <div className="eyebrow">First-visit deal</div>
        <div className="mt-0.5 text-[17px] leading-[22px] font-bold">Deal time ended</div>
        <div className="text-cap text-muted mt-0.5">The 15 minutes after your first check-in are over.</div>
      </div>
    </div>)
}
function Deal({ place, endsAt }) {
  const { left } = useCountdown(endsAt)
  return left > 0 ? <DealTicket place={place} variant="live" endsAt={endsAt} className="w-full" /> : <DealEnded place={place} />
}
// Short window = small phones and landscape: draw the shop smaller so the actions stay in reach.
function useShort() {
  const q = '(max-height: 720px)'
  const [m, setM] = useState(() => matchMedia(q).matches)
  useEffect(() => { const l = matchMedia(q), f = () => setM(l.matches); l.addEventListener('change', f); return () => l.removeEventListener('change', f) }, [])
  return m
}
const nameSize = n => (n.length > 34 ? '!text-[20px] !leading-[25px]' : n.length > 20 ? '!text-[24px] !leading-[29px]' : '!text-[30px] !leading-[34px]')

export function CheckedIn({ place: p }) {
  const { s, go, nav, openPlace, lastVisit } = useApp()
  const short = useShort(), wide = useLayout() === 'wide', k = short ? 0.56 : wide ? 1 : 0.88
  const at = lastVisit(p.id)
  if (!at) return (
    <div className="min-h-full grid place-items-center text-center px-8"><div>
      <h1 className="display text-t3">Not checked in yet</h1><p className="text-ui text-soft mt-2">Scan the code at {possessive(p.name)} counter to check in.</p>
      <Button className="mt-5" icon={<Icon.Scan size={20} />} onClick={() => nav('/checkin', { replace: true })}>Check in</Button></div></div>)
  const here = s.checkins.filter(c => c.placeId === p.id)
  const repeat = here.length > 1, prev = here[1]?.at
  const started = s.deals[p.id]?.startedAt
  const hasDeal = !repeat && !!p.firstVisit && !!started
  // Staggered entrance: lights first, then text, then the deal and buttons. A repeat visit is the short version.
  const d = repeat ? [60, 120, 180, 240] : [480, 600, 700, 780]
  const delay = ms => ({ animationDelay: `${ms}ms` })
  return (
    <div className={`min-h-full flex flex-col items-center px-5 pb-[max(24px,env(safe-area-inset-bottom))] ${repeat ? 'ci-repeat' : ''}`} data-testid="checked-in" data-repeat={repeat ? 'yes' : 'no'}>
      <style>{`.ci-repeat .win-in{animation-duration:180ms}.ci-repeat .light-rise{animation-duration:240ms;animation-delay:30ms}.ci-repeat .win-inside{animation-delay:160ms}
.ci-glow{animation:fadein 500ms var(--ease-out) 260ms both}.ci-repeat .ci-glow{animation-delay:60ms;animation-duration:260ms}
@media (prefers-reduced-motion: reduce){.ci-glow{animation:none!important}}`}</style>
      <div className={`h-[60px] flex items-center shrink-0 ${short ? 'absolute left-2 top-0 z-10' : 'self-start -ml-3'}`}><button onClick={() => go('watch')} aria-label="Close" className="w-11 h-11 grid place-items-center"><Icon.Close size={22} /></button></div>
      <div className={`relative ${short ? 'mt-3' : ''}`}>
        <div aria-hidden className="ci-glow absolute -inset-x-12 -inset-y-6 pointer-events-none" style={{ background: 'radial-gradient(closest-side, rgba(243,239,230,.09), rgba(243,239,230,0))' }} />
        <ShopFront place={p} lit animate width={Math.round(290 * k)} />
      </div>
      <div className="mt-4 flex items-center gap-2 text-[14px] font-semibold text-soft fade-up" style={delay(d[0])}><span aria-hidden className="w-[18px] h-[18px] rounded-full bg-gold grid place-items-center text-on-gold"><Icon.Check size={12} /></span>You&#8217;re checked in</div>
      <div className="mt-2.5 max-w-full fade-up" style={delay(d[0] + 40)}><PlaceName place={p} size="md" className={`text-center [overflow-wrap:anywhere] ${nameSize(p.name)}`} /></div>
      <div className="mt-1.5 text-[14px] leading-5 text-muted text-center fade-up" style={delay(d[0] + 80)}>{stamp(at)} · {p.street}</div>
      <div className="mt-2 fade-up" style={delay(d[0] + 120)}><Signoff place={p} text={p.welcome} size={24} className="text-center" /></div>
      <div className={`${short ? 'mt-3.5' : 'mt-5'} w-full fade-up`} style={delay(d[1])}>
        {hasDeal && <Deal place={p} endsAt={started + DEAL_MS} />}
        {repeat && (
          <div className="w-full rounded-lg border border-hair px-4 py-3.5 flex items-center gap-3" data-testid="repeat-note">
            <span aria-hidden className="w-[18px] h-[18px] rounded-full bg-cream text-bg grid place-items-center shrink-0"><Icon.Check size={12} /></span>
            <div className="text-[14px] leading-5"><span className="font-semibold">Welcome back.</span> <span className="text-muted">You were last here on {dayText(prev)}.</span></div>
          </div>)}
      </div>
      <div className={`mt-auto ${short ? 'pt-3' : 'pt-6'} w-full fade-up sticky bottom-0 bg-bg`} style={delay(d[3])}>
        <div className="text-center text-cap text-muted">Your clip shows up on {possessive(p.name)} page</div>
        <div className="mt-3 flex gap-2.5">
          <Button className="flex-1" icon={<Icon.Video size={22} />} onClick={() => nav(`/create/${p.id}`)}>Post a clip</Button>
          <Button variant="outline" className="w-28" onClick={() => openPlace(p.id)}>Done</Button>
        </div>
      </div>
    </div>)
}
