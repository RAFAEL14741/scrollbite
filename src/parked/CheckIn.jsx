// CheckIn.jsx — /checkin (Scanner) and /checkin/done/:placeId (CheckedIn). Owner: check-in builder.
// Flow: camera reads the shop's QR (jsqr, a few frames a second) -> api.placeByQr(code) -> location check (prototype:
// always passes, said out loud) -> store.checkIn(placeId) -> nav(`/checkin/done/${id}`, { replace: true }).
import { useEffect, useRef, useState } from 'react'
import jsQR from 'jsqr'
import { useApp } from './store'
import { RESTAURANTS, placeByQr, DEAL_MS, byId, TOP, friendsWhoWent } from './api'
import { PHOTO } from './photos'
import { reduced, impact } from './fx'
import { chime } from './sound'
import { Icon, Button, Avatar, DealTicket, useCountdown, Signoff, PlaceName, PlaceIcon, StatusTag, stamp, possessive } from './ui'

const dayText = ts => new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
const CODE_SHAPE = /SB-[A-Z]+-[A-Z0-9]{4}/i
const SCAN_MS = 200 // about 5 frames a second
const LOCATION_MS = 800 // how long the (prototype) location check shows

function CameraOff({ size = 28 }) {
  return <svg aria-hidden width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 3l18 18" /><path d="M9.5 5H14l1.5 2H19a2 2 0 0 1 2 2v7.2M17 19H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h.5" /><path d="M9.9 9.9A3 3 0 0 0 14.1 14.1" /></svg>
}

// ======================================================================= Scanner
export function Scanner() {
  const { back, checkIn, nav, lastVisit, visited, trip } = useApp()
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
  if (busy) line = { t: `Checking you are at ${busy.name}`, s: 'One second.', busy: true }
  else if (note?.kind === 'bad') line = { t: 'That is not a ScrollBite code', s: 'Look for the card with the ScrollBite name on the counter.', warn: true }
  else if (note?.kind === 'unknown') line = { t: 'We do not know this place yet', s: note.code ? `Code ${note.code} is not on ScrollBite yet.` : 'That code is not on ScrollBite yet.', warn: true }
  else if (cam === 'asking') line = { t: 'Asking to use your camera' }
  else if (cam === 'live') line = { t: 'Point at the QR code on the counter card' }

  return (
    <div className="min-h-full flex flex-col px-5 pb-[max(28px,env(safe-area-inset-bottom))] wide:min-h-0 wide:my-10 wide:rounded-xl wide:border wide:border-hair wide:bg-surface wide:px-8 wide:pb-8" data-testid="scanner">
      <div className="h-[60px] flex items-center -ml-3 shrink-0 wide:h-[68px]"><button onClick={back} aria-label="Close" className="w-11 h-11 grid place-items-center"><Icon.Close size={22} /></button></div>
      <h1 className="display text-t2">Check in</h1>
      <p className="text-ui text-soft mt-1">{trip ? `Scan the card on the counter at ${byId[trip.placeId].name}.` : 'Scan the QR code on the counter card.'}</p>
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
          <input value={code} onChange={e => setCode(e.target.value)} placeholder="Code on the card" aria-label="Counter code" autoCapitalize="characters" autoCorrect="off" spellCheck={false} className="field flex-1 min-w-0 h-11 rounded-md px-3.5 text-ui outline-none tracking-wide" />
          <Button size="md" type="submit">Check in</Button>
        </form>}
      </div>

      <div className="mt-7 eyebrow">Testing? Pick a place</div>
      <p className="text-cap text-muted mt-1">Until real shops have their cards, check in from this list.</p>
      <ul className="mt-1.5 divide-y divide-hair">{[...RESTAURANTS].sort((a, b) => (b.id === trip?.placeId) - (a.id === trip?.placeId)).map(p => (
        <li key={p.id}><button onClick={() => arrive.current(p)} className="w-full min-h-[56px] flex items-center gap-3 text-left">
          <span className="w-9 h-9 rounded-md bg-raised grid place-items-center text-soft shrink-0"><PlaceIcon kind={p.icon} size={20} /></span>
          <span className="flex-1 min-w-0"><span className="block text-ui font-semibold truncate">{p.name}</span><span className="block text-cap text-muted truncate">{p.id === trip?.placeId ? 'You are on your way here' : p.street}</span></span>
          <StatusTag visited={visited(p.id)} size="sm" />
        </button></li>))}</ul>
    </div>)
}

// ======================================================================= Checked in
// After the 15 minutes: one quiet line, never a card that says you missed out.
const DealEnded = ({ place }) => <p className="text-center text-cap text-muted" data-testid="deal-ended">Your first-visit deal here was: {place.firstVisit.text}</p>
function Deal({ place, endsAt }) {
  const { left } = useCountdown(endsAt)
  return left > 0 ? <DealTicket place={place} variant="live" endsAt={endsAt} className="w-full" /> : <DealEnded place={place} />
}
const nameSize = n => (n.length > 34 ? '!text-[20px] !leading-[25px]' : n.length > 20 ? '!text-[24px] !leading-[29px]' : '!text-[30px] !leading-[34px]')

export function CheckedIn({ place: p }) {
  const { s, go, nav, openPlace, lastVisit, sendTo } = useApp()
  const at = lastVisit(p.id)
  // The lights only come on when you have just walked in, not when you come back to this screen later.
  const [fresh] = useState(() => !!at && Date.now() - at < 6000)
  const [told, setTold] = useState(false)
  const hour = Date.now() - (at || 0) < DEAL_MS
  useEffect(() => { if (!fresh) return undefined; const t = setTimeout(chime, reduced() ? 0 : 430), u = setTimeout(impact, reduced() ? 0 : 1320); return () => { clearTimeout(t); clearTimeout(u) } }, []) // eslint-disable-line react-hooks/exhaustive-deps
  if (!at) return (
    <div className="min-h-full grid place-items-center text-center px-8"><div>
      <h1 className="display text-t3">Not checked in yet</h1><p className="text-ui text-soft mt-2">Scan the code at {possessive(p.name)} counter to check in.</p>
      <Button className="mt-5" icon={<Icon.Scan size={20} />} onClick={() => nav('/checkin', { replace: true })}>Check in</Button></div></div>)
  const here = s.checkins.filter(c => c.placeId === p.id)
  const repeat = here.length > 1, prev = here[1]?.at
  const started = s.deals[p.id]?.startedAt
  const hasDeal = !repeat && !!p.firstVisit && !!started
  const top = TOP[p.id], src = PHOTO[top]
  const friend = hour ? friendsWhoWent(p.id, s.friends)[0]?.person : null
  return (
    <div className={`relative min-h-full flex flex-col ${fresh ? 'lo' : ''}`} data-testid="checked-in" data-repeat={repeat ? 'yes' : 'no'}>
      <div className={`relative ${hasDeal && hour ? 'h-[50dvh]' : 'h-[60dvh]'} min-h-[210px] max-h-[560px] shrink-0 overflow-hidden bg-media wide:rounded-xl wide:mt-6`}>
        <img src={src} alt={p.name} className="lo-photo absolute inset-0 w-full h-full object-cover" />
        <span aria-hidden className="lo-glow absolute inset-x-0 -bottom-[45%] h-[145%] pointer-events-none" style={{ background: 'radial-gradient(90% 60% at 50% 100%, rgba(255,214,130,.6), rgba(255,214,130,0))' }} />
        <span aria-hidden className="lo-dark absolute inset-0 pointer-events-none bg-[#0A0908]" />
        <span aria-hidden className="absolute inset-x-0 bottom-0 h-[62%] pointer-events-none" style={{ background: 'linear-gradient(180deg, rgba(18,17,16,0), rgba(18,17,16,.72) 58%, #121110)' }} />
        <button onClick={() => go('watch')} aria-label="Close" className="icon-btn absolute left-4 top-[max(16px,env(safe-area-inset-top))]"><Icon.Close size={22} /></button>
        <div className="absolute inset-x-0 bottom-0 px-5 pb-1 text-center">
          <div className="lo-late flex items-center justify-center gap-2 text-[14px] font-semibold text-ink"><span aria-hidden className="w-[18px] h-[18px] rounded-full bg-gold grid place-items-center text-on-gold"><Icon.Check size={12} /></span>You&#8217;re checked in</div>
          <div className="lo-name mt-2"><PlaceName place={p} size="md" className={`[overflow-wrap:anywhere] ${nameSize(p.name)}`} /></div>
        </div>
      </div>
      <div className="lo-late relative z-10 px-5 pt-1.5 pb-2 text-center bg-bg">
        <Signoff place={p} text={p.welcome} tone="cream" className="!not-italic !text-[16px] !text-ink" />
        <div className="mt-1 text-cap text-muted">{stamp(at)} · {p.street}</div>
      </div>
      <div className="px-5 mt-3">
        {hasDeal && <div className="lo-ticket relative overflow-hidden rounded-lg p-[2px]"><Deal place={p} endsAt={started + DEAL_MS} /><span aria-hidden className="lo-shine absolute inset-y-0 left-0 w-1/4 pointer-events-none" style={{ background: 'linear-gradient(90deg, rgba(243,239,230,0), rgba(243,239,230,.16), rgba(243,239,230,0))' }} /></div>}
        {repeat && (
          <div className="lo-ticket text-center text-ui text-soft" data-testid="repeat-note">
            <span className="font-semibold text-ink">Welcome back.</span> You were last here on {dayText(prev)}.</div>)}
        {friend && <button type="button" disabled={told} onClick={() => { setTold(true); sendTo(friend.id, { placeId: p.id, itemId: top, note: 'I made it here' }) }} data-testid="tell-friend" className="lo-end mt-3 w-full min-h-[56px] rounded-lg bg-surface px-3.5 flex items-center gap-3 text-left">
          <Avatar name={friend.name} color={friend.color} size={34} /><span className="flex-1 min-w-0 text-[14px] leading-5">{told ? <>Sent to <b className="font-bold">{friend.name}</b></> : <><b className="font-bold">{friend.name}</b> has been here too</>}</span><span className="text-[14px] font-bold text-gold shrink-0">{told ? <Icon.Check size={18} className="check-pop" /> : `Tell ${friend.name}`}</span></button>}
      </div>
      <div className="lo-end mt-auto pt-5 px-5 pb-[max(24px,env(safe-area-inset-bottom))] w-full sticky bottom-0 bg-bg flex gap-2.5">
        <Button className="flex-1" icon={<Icon.Video size={22} />} onClick={() => nav(`/create/${p.id}`)}>Post a clip</Button>
        <Button variant="outline" className="w-28" onClick={() => openPlace(p.id)}>Done</Button>
      </div>
    </div>)
}
