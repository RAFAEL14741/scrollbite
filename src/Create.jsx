// Create.jsx — /create(/:key): one photo or clip from a place you checked in at. Take it or film it, then say what it is.
// A real one goes to uploads.js and you are back on Watch, where the bar shows the real progress. At a demo place it stays on this phone.
import { useEffect, useRef, useState } from 'react'
import { useApp } from './store'
import { byKey, byDbId } from './places'
import { prepare, MAX_SECS } from './media'
import { CLIPS } from './demo/data'
import { MEDIA } from './demo/media'
import { isDemo } from './demo'
import { cutOf } from './cuts'
import { useFrame } from './fit'
import { run } from './motion'
import { TryDemo } from './Demo'
import { useTall } from './CheckIn'
import { Icon, IconButton, CloseBtn, Bite, Button, BigChoice, BigName, Dots, Field, Food, FoodTile, DemoTag, toneOfFood, useBar, dayWord } from './ui'

export default function Create({ start }) {
  const { back, go, nav, mine, setSheet, sheet, postClip, doCheckIn, visitsOf, lastVisit } = useApp()
  const been = [...new Set(mine.map(c => c.place_id))].map(byDbId).filter(Boolean), asked = start ? byKey(start) : null, demo = isDemo(start)
  const [picked, setKey] = useState(null), key = demo ? (asked && visitsOf(asked).length ? start : null) : picked || (start && been.some(p => p.key === start) ? start : been.length === 1 && !start ? been[0].key : null)
  const [m, setM] = useState(null), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [dish, setDish] = useState(''), [cap, setCap] = useState('')
  const photo = useRef(null), film = useRef(null), lib = useRef(null), url = useRef(null), frame = useRef(null), f = useFrame(), tall = useTall(); url.current = m?.url
  const p = key && byKey(key), blocked = !p && (demo || (start ? asked && !been.some(x => x.key === start) : !been.length)), food = cutOf(p || asked || { name: '' })
  useEffect(() => () => { if (url.current?.startsWith('blob:')) URL.revokeObjectURL(url.current) }, [])
  useEffect(() => { const h = e => setKey(e.detail); addEventListener('sb:postplace', h); return () => removeEventListener('sb:postplace', h) }, [])
  useEffect(() => { if (m) run(frame.current, [{ transform: 'scale(.86) rotate(-3deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(.2,1,.3,1)', id: 'photo-in' }) }, [m])
  useBar(blocked ? '#7D4526' : food.tone[0])
  if (blocked) return (
    <div className="on-food min-h-full flex flex-col" style={toneOfFood('c2')} data-testid="create-blocked">
      <div className="pt-[max(14px,env(safe-area-inset-top))] px-4"><CloseBtn light onClick={back} /></div>
      <div className="relative z-10 px-5 pt-5"><BigName name="Check in first" max={tall < 640 ? 56 : 76} lines={2} pad={90} /><p className="mt-3 text-body font-semibold max-w-[280px]">{asked ? `Then post what you got at ${asked.name}.` : 'Then post what you got.'}</p></div>
      <div aria-hidden className="relative flex-1 min-h-[180px] land:min-h-[80px] overflow-x-clip"><span className="absolute rounded-full bg-circle w-[330px] h-[330px] max-[340px]:w-[250px] max-[340px]:h-[250px] land:w-[200px] land:h-[200px] -left-[80px] top-1/2 -translate-y-1/2" /><Food id="c2" px={tall < 460 ? 140 : tall < 640 ? 190 : 280} eager shadow className="absolute -left-10 top-1/2 -translate-y-1/2" /></div>
      <div className="relative px-5 pb-[max(14px,env(safe-area-inset-bottom))]"><Bite icon={<Icon.Here />} onClick={() => (asked ? doCheckIn(asked).then(r => !r.ok && r.state !== 'guest' && !r.demo && nav('/checkin', { replace: true })) : nav('/checkin', { replace: true }))}>Check in</Bite>{!demo && <div className="mt-1 flex justify-center"><TryDemo to="create" /></div>}</div>
    </div>)
  const pick = async e => {
    const x = e.target.files?.[0]; e.target.value = ''; if (!x) return
    setErr(''); setBusy(true)
    try { const next = await prepare(x); if (url.current?.startsWith('blob:')) URL.revokeObjectURL(url.current); setM(next) } catch (z) { setErr(z.message) } finally { setBusy(false) }
  }
  const clear = () => { if (m.url.startsWith('blob:')) URL.revokeObjectURL(m.url); setM(null) }
  const post = async () => { if (!p) { setSheet({ type: 'postplace', places: been, at: key }); return } if (await postClip(p, m, { dish, caption: cap })) go('watch') }
  const sample = demo && CLIPS.filter(c => c.kind === 'image').find(c => c.place_id === start) || (demo && CLIPS.find(c => c.id === 'demo-c-p2'))
  const change = been.length > 1 && !demo, choose = () => change && setSheet({ type: 'postplace', places: been, at: key })
  const where = art => (
    <button type="button" onClick={choose} disabled={!change} className={`${change ? 'row-press' : ''} w-full min-h-[72px] px-5 py-2 flex items-center gap-4 text-left`} aria-label={p ? `From ${p.name}${change ? ', change' : ''}` : 'Pick the place'}>
      {!art ? null : p ? <FoodTile place={p} size={52} /> : <span className="w-[52px] h-[52px] rounded-md bg-raised grid place-items-center"><Icon.Pin size={24} /></span>}
      <span className="flex-1 min-w-0"><span className="text-t4 font-bold line-clamp-2 [overflow-wrap:anywhere]">{p ? p.name : 'Which place?'}</span><span className="block mt-0.5 text-cap font-semibold text-muted">{p ? `You were here ${dayWord(lastVisit(p))}` : 'Pick one you checked in at'}</span></span>{change && <span className="btn-text" aria-hidden>{p ? 'Change' : 'Pick'}</span>}
    </button>)
  return (
    <div className="min-h-full flex flex-col" data-testid="create" style={toneOfFood(food.id)}>
      <input ref={photo} type="file" accept="image/*" capture="environment" className="hidden" onChange={pick} aria-label="Take a photo file" /><input ref={film} type="file" accept="video/*" capture="environment" className="hidden" onChange={pick} aria-label="Record a clip" /><input ref={lib} type="file" accept="image/*,video/mp4,video/quicktime" className="hidden" onChange={pick} aria-label="Choose a clip" />
      {!m ? <>
        <div className="on-food relative shrink-0 min-h-[232px] land:min-h-[150px] pb-6">
          <div className="absolute inset-0 overflow-clip" aria-hidden><span className="absolute rounded-full bg-circle w-[250px] h-[250px] -right-14 bottom-[-46px]" /></div>
          <div className="pt-[max(14px,env(safe-area-inset-top))] px-4"><CloseBtn light onClick={back} /></div>
          <div className="relative px-5 pt-3"><BigName name="Show what you got" max={64} lines={2} width={Math.min(f - 40, 300)} className="land:!text-[44px]" /></div>
          <div aria-hidden className="absolute inset-x-0 top-0 -bottom-12 overflow-x-clip pointer-events-none"><Food id={food.id} px={f < 360 ? 130 : 176} eager shadow rotate={8} className="absolute -right-9 bottom-0" /></div>
        </div>
        <div className="mt-7 pr-[120px] land:pr-0">{where(false)}</div>
        <div className="px-5 mt-5 w-full max-w-[520px]">
          {busy ? <div className="min-h-[124px] grid place-items-center" role="status"><div className="text-center"><Dots /><p className="mt-3 human text-say2">Getting it ready</p></div></div>
            : <BigChoice options={[{ label: 'Take a photo', icon: <Icon.Camera size={28} />, onClick: () => photo.current.click() }, { label: 'Film it', icon: <Icon.Video size={28} />, onClick: () => film.current.click() }]} />}
          {err && <p role="alert" data-testid="media-error" className="mt-4 rounded-md bg-raised px-4 py-3 text-ui font-semibold fade-up">{err}</p>}
          <div className="mt-4 flex flex-wrap gap-x-7"><Button variant="text" onClick={() => lib.current.click()}>Pick from your phone</Button>{sample && <Button variant="text" onClick={() => { const x = MEDIA[sample.id]; setErr(''); setM({ sample: sample.id, kind: 'image', url: x.url }) }}>Use a sample photo</Button>}</div>
          <p className="mt-2 pb-6 text-cap font-semibold text-muted">{demo ? 'Only you will see this. It stays on this phone.' : `Clips can be up to ${MAX_SECS} seconds.`}</p>
        </div></> : <>
        <div className="relative on-food shrink-0 pt-[max(14px,env(safe-area-inset-top))] pb-6 px-4 land:pb-4"><CloseBtn light onClick={back} />
          <div ref={frame} className="relative mx-auto -mt-11 h-[min(44dvh,400px)] land:h-[62dvh] aspect-[9/14] rounded-lg overflow-hidden bg-raised shadow-float" data-testid="preview">
            {m.kind === 'video' ? <video src={m.url} muted loop playsInline autoPlay className="absolute inset-0 w-full h-full object-cover" /> : <img src={m.url} alt="Your photo" className="absolute inset-0 w-full h-full object-cover" />}
            <IconButton label="Remove and pick another" onClick={clear} className="absolute top-2 right-2"><Icon.Close size={20} /></IconButton>{demo && <span className="absolute left-2.5 bottom-2.5"><DemoTag on /></span>}</div></div>
        <div className="mt-2">{where(true)}</div>
        <div className="px-5 mt-2 space-y-4 w-full max-w-[520px] pb-5"><Field label="What did you get?" value={dish} onChange={e => setDish(e.target.value)} maxLength={60} autoCapitalize="sentences" enterKeyHint="next" /><Field label="Say something (optional)" value={cap} onChange={e => setCap(e.target.value)} maxLength={150} autoCapitalize="sentences" enterKeyHint="done" onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()} /></div>
        <div className="mt-auto sticky bottom-0 z-10 bg-bg px-5 pt-3 pb-[max(14px,env(safe-area-inset-bottom))]"><Bite disabled={!!sheet} icon={p ? undefined : <Icon.Pin />} onClick={post}>{p ? 'Post' : 'Pick the place'}</Bite><p className="mt-2 text-mini font-semibold text-muted">{demo ? 'Only you will see this. It stays on this phone.' : 'Everyone can see it, with the place and the day. Members also see your name.'}</p></div></>}
    </div>)
}
