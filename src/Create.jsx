// Create.jsx — /create(/:key): one clip or photo from a place you checked in at. Posting hands it to uploads.js and
// takes you straight back to Watch; the bar above the tabs shows the real progress.
import { useEffect, useRef, useState } from 'react'
import { useApp } from './store'
import { byKey, byDbId } from './places'
import { prepare, MAX_SECS } from './media'
import { enqueue } from './uploads'
import { Icon, Button, Dots, PlaceArt, dayWord } from './ui'

export default function Create({ start }) {
  const { uid, back, go, nav, mine, setSheet, sheet } = useApp()
  const been = [...new Set(mine.map(c => c.place_id))].map(byDbId).filter(Boolean)
  const [picked, setKey] = useState(null), key = picked || (start && been.some(p => p.key === start) ? start : been.length === 1 && !start ? been[0].key : null)
  const [m, setM] = useState(null), [state, setState] = useState(''), [err, setErr] = useState(''), [dish, setDish] = useState(''), [cap, setCap] = useState('')
  const cam = useRef(null), lib = useRef(null), url = useRef(null); url.current = m?.url
  useEffect(() => () => { if (url.current) URL.revokeObjectURL(url.current) }, [])
  useEffect(() => { const f = e => setKey(e.detail); addEventListener('sb:postplace', f); return () => removeEventListener('sb:postplace', f) }, [])
  const p = key && byKey(key), wanted = start && !been.some(x => x.key === start) ? byKey(start) : null
  if (!been.length || (wanted && !p)) return (
    <div className="min-h-full flex flex-col" data-testid="create-blocked"><div className="h-[calc(56px+env(safe-area-inset-top))] pt-[env(safe-area-inset-top)] px-2 flex items-center"><button type="button" onClick={back} aria-label="Close" className="w-11 h-11 grid place-items-center"><Icon.Close size={23} /></button></div>
      <div className="flex-1 grid place-items-center text-center px-8 pb-20"><div><h1 className="display text-t2">Check in first</h1><p className="mt-2 text-ui text-soft">Clips here only come from people who were really there{wanted ? `, so check in at ${wanted.name} and then post` : ''}.</p><Button className="mt-6" icon={<Icon.Here size={20} />} onClick={() => nav('/checkin', { replace: true })}>Check in</Button></div></div></div>)
  const pick = async e => {
    const f = e.target.files?.[0]; e.target.value = ''; if (!f) return
    setErr(''); setState('busy'); if (m) { URL.revokeObjectURL(m.url); setM(null) }
    try { setM(await prepare(f)) } catch (x) { setErr(x.message) } finally { setState('') }
  }
  const post = () => {
    if (!m || !p) return
    enqueue({ id: crypto.randomUUID(), me: uid, key: p.key, place: { ...p }, kind: m.kind, blob: m.blob, type: m.type, ext: m.ext, poster: m.poster, dish: dish.trim(), caption: cap.trim() }); go('watch')
  }
  const field = 'field w-full rounded-md px-4 outline-none'
  return (
    <div className="min-h-full flex flex-col" data-testid="create">
      <div className="h-[calc(56px+env(safe-area-inset-top))] pt-[env(safe-area-inset-top)] px-2 flex items-center justify-between"><button type="button" onClick={back} aria-label="Close" className="w-11 h-11 grid place-items-center"><Icon.Close size={23} /></button></div>
      <h1 className="px-5 display text-t1">Post a clip</h1>
      <button type="button" onClick={() => been.length > 1 && setSheet({ type: 'postplace', places: been, at: key })} className="row-press mt-3 px-5 py-2 min-h-[64px] w-full flex items-center gap-3.5 text-left" aria-label={p ? `From ${p.name}${been.length > 1 ? ', change' : ''}` : 'Pick the place'}>
        {p ? <PlaceArt place={p} className="w-12 h-12 rounded-md" /> : <span className="w-12 h-12 rounded-md bg-raised grid place-items-center text-accent"><Icon.Pin size={22} /></span>}
        <span className="flex-1 min-w-0"><span className="block text-[16px] font-extrabold semiwide truncate">{p ? p.name : 'Which place?'}</span><span className="block text-cap text-muted">{p ? `You were here ${dayWord(mine.find(c => c.place_id === p.id)?.at)}` : 'Pick one you checked in at'}</span></span>{been.length > 1 && <Icon.ChevronRight size={18} className="text-muted" />}
      </button>
      <div className="px-5 mt-2">
        {m ? <div className="relative mx-auto h-[min(46dvh,420px)] aspect-[9/14] rounded-lg overflow-hidden bg-raised" data-testid="preview">
          {m.kind === 'video' ? <video src={m.url} muted loop playsInline autoPlay className="absolute inset-0 w-full h-full object-cover" /> : <img src={m.url} alt="Your photo" className="absolute inset-0 w-full h-full object-cover" />}
          <button type="button" onClick={() => { URL.revokeObjectURL(m.url); setM(null) }} aria-label="Remove and pick another" className="icon-btn absolute top-2 right-2"><Icon.Close size={20} /></button></div>
          : <div className="h-[min(34dvh,280px)] min-h-[180px] rounded-lg bg-surface grid place-items-center text-center px-5">{state === 'busy' ? <div role="status"><Dots /><p className="mt-3 text-cap text-soft">Getting it ready</p></div>
            : <div className="w-full max-w-[300px]"><Button full icon={<Icon.Video size={21} />} onClick={() => cam.current.click()}>Record</Button><Button full variant="outline" className="mt-2.5" onClick={() => lib.current.click()}>Choose from your phone</Button><p className="mt-3 text-cap text-muted">Video up to {MAX_SECS} seconds, or a photo.</p></div>}</div>}
        {err && <p role="alert" data-testid="media-error" className="mt-3 text-ui font-semibold text-danger">{err}</p>}
        <input ref={cam} type="file" accept="video/*" capture="environment" className="hidden" onChange={pick} aria-label="Record a clip" /><input ref={lib} type="file" accept="video/mp4,video/quicktime,video/webm,image/*" className="hidden" onChange={pick} aria-label="Choose a clip" />
        <input value={dish} onChange={e => setDish(e.target.value)} maxLength={60} placeholder="What did you get?" aria-label="What did you get?" autoCapitalize="sentences" enterKeyHint="next" className={`${field} h-12 mt-4 font-semibold`} />
        <input value={cap} onChange={e => setCap(e.target.value)} maxLength={150} placeholder="Say something about it (optional)" aria-label="Caption" enterKeyHint="done" onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()} className={`${field} h-12 mt-2.5`} />
      </div>
      <div className="mt-auto sticky bottom-0 bg-bg px-5 pt-4 pb-[max(16px,env(safe-area-inset-bottom))]"><Button full disabled={!m || !p || !!sheet} onClick={post}>{!m ? 'Add a clip or photo' : !p ? 'Pick the place' : 'Post'}</Button><p className="mt-2 text-center text-mini text-muted">Anyone who opens ScrollBite can see it, with your name.</p></div>
    </div>)
}
