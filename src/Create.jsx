import { useEffect, useRef, useState } from 'react'
import { Video, Upload, X, ArrowLeft } from 'lucide-react'
import DishArt from './DishArt'
import { useApp } from './store'
import { byId } from './api'
import { Button } from './ui'

// Create.jsx — /create and /create/:placeId: post a clip (owner: check-in builder). Only for places you checked in at.
// Ordering removed by foundation; not restyled yet.
export default function Create({ placeId: initial = null }) {
  const { s, set, say, go, back, nav, visited } = useApp()
  const been = [...new Set(s.checkins.map(c => c.placeId))].map(id => byId[id]).filter(Boolean)
  const [placeId, setPlace] = useState(initial && visited(initial) ? initial : null)
  const [itemId, setItem] = useState(null)
  const [video, setVideo] = useState(null)
  const [cap, setCap] = useState('')
  const posted = useRef(false), vid = useRef(null)
  useEffect(() => { vid.current = video }, [video])
  // Free the clip's memory if the user leaves without posting it.
  useEffect(() => () => { if (!posted.current && vid.current) URL.revokeObjectURL(vid.current) }, [])
  const r = placeId && byId[placeId]
  const drop = () => { if (video) URL.revokeObjectURL(video); setVideo(null) }
  const pick = e => { const f = e.target.files?.[0]; if (f) { drop(); setVideo(URL.createObjectURL(f)) } }
  const ready = placeId && itemId && video
  const post = () => {
    posted.current = true
    const f = { id: Date.now(), placeId, itemId, by: '@you', likes: 0, video, caption: cap.trim(), verified: true }
    set('posts', p => [f, ...p]); say('Posted to Watch'); go('watch')
  }
  const lbl = 'display text-t3 mt-7 mb-3 flex items-center gap-2'
  const num = n => <span className="w-6 h-6 rounded-full bg-raised text-cap font-sans font-bold grid place-items-center">{n}</span>
  return (
    <div className="px-4 pb-10">
      <div className="pt-[max(12px,env(safe-area-inset-top))] -mx-1"><button onClick={back} aria-label="Back" className="icon-btn-flat"><ArrowLeft size={20} /></button></div>
      <h1 className="display text-t2 mt-4">Post a clip</h1>
      <p className="text-ui text-muted mt-1">Show what you got. You can post for places you checked in at.</p>
      {been.length === 0 && <div className="mt-6 tile"><p className="text-ui">Check in at a place first, then post a clip from there.</p><Button className="mt-3" onClick={() => nav('/checkin')}>Check in</Button></div>}

      <h3 className={lbl}>{num(1)} Clip</h3>
      {video ? (
        <div className="relative rounded-md overflow-hidden bg-black"><video src={video} controls muted playsInline className="w-full max-h-72 object-contain" /><button onClick={drop} aria-label="remove video" className="absolute top-2 right-2 icon-btn"><X size={18} /></button></div>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <label className="h-24 rounded-md bg-gold text-on-gold grid place-items-center display text-[17px] cursor-pointer"><span className="inline-flex items-center gap-2"><Video size={20} /> Record</span><input type="file" accept="video/*" capture="environment" className="hidden" onChange={pick} /></label>
          <label className="h-24 rounded-md border border-line grid place-items-center display text-[17px] cursor-pointer"><span className="inline-flex items-center gap-2"><Upload size={20} /> Upload</span><input type="file" accept="video/*" className="hidden" onChange={pick} /></label>
        </div>
      )}

      <h3 className={lbl}>{num(2)} Where is it from?</h3>
      <div className="flex gap-2 overflow-x-auto hide-scroll -mx-4 px-4 py-1">{been.map(x => <button key={x.id} aria-pressed={placeId === x.id} onClick={() => { setPlace(x.id); setItem(null) }} className="chip">{x.name}</button>)}</div>

      <h3 className={lbl}>{num(3)} Which dish?</h3>
      {r ? <div className="grid grid-cols-3 gap-2 stagger" key={placeId}>{r.menu.map(m => <button key={m.id} onClick={() => setItem(m.id)} aria-pressed={itemId === m.id} className={`rounded-sm overflow-hidden text-left bg-raised ring-2 ${itemId === m.id ? 'ring-ink' : 'ring-transparent'}`}><div className="aspect-square"><DishArt mini iid={m.id} /></div><div className="text-cap font-semibold p-2 leading-tight">{m.name}</div></button>)}</div>
        : <p className="text-cap text-muted">Pick a place first.</p>}

      <h3 className={lbl}>{num(4)} Caption <span className="text-cap text-muted font-sans font-normal">(optional)</span></h3>
      <input value={cap} onChange={e => setCap(e.target.value)} maxLength={80} aria-label="caption" placeholder="Why should people try this?" className="w-full rounded-md bg-surface px-4 h-12 text-ui outline-none" />

      <button disabled={!ready} onClick={post} className="mt-7 w-full btn btn-primary">Post clip</button>
      {!ready && <p className="text-cap text-muted mt-2 text-center">Add a clip, a place and a dish to post</p>}
    </div>
  )
}
