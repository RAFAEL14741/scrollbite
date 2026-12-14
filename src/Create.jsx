import { useEffect, useRef, useState } from 'react'
import { Video, Upload, X } from 'lucide-react'
import DishArt from './DishArt'
import { useApp } from './store'
import { RESTAURANTS, byId } from './data'

export default function Create() {
  const { s, set, say, go } = useApp()
  const [placeId, setPlace] = useState(null)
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
    const f = { id: Date.now(), placeId, itemId, by: '@you', likes: 0, video, caption: cap.trim(), verified: !!s.ordered[placeId] }
    set('posts', p => [f, ...p]); set('cat', r.category); set('hood', 'All'); say('Posted to the feed'); go('feed')
  }
  const lbl = 'display text-lg font-extrabold mt-5 mb-2'
  return (
    <div className="screen px-4 pt-[max(16px,env(safe-area-inset-top))] pb-10">
      <h1 className="display text-3xl font-extrabold">Post a video</h1>
      <p className="text-sm text-white/60">Show a dish and tag the place. This is how the feed fills up.</p>

      <h3 className={lbl}>1. Video</h3>
      {video ? (
        <div className="relative rounded-2xl overflow-hidden bg-black"><video src={video} controls muted playsInline className="w-full max-h-72 object-contain" /><button onClick={drop} aria-label="remove video" className="absolute top-2 right-2 w-10 h-10 rounded-full bg-black/60 grid place-items-center keep-white"><X size={18} /></button></div>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <label className="rounded-2xl bg-[var(--hot)] keep-white py-6 text-center font-extrabold display cursor-pointer"><Video size={22} className="inline -mt-1 mr-1" /> Record<input type="file" accept="video/*" capture="environment" className="hidden" onChange={pick} /></label>
          <label className="rounded-2xl bg-white/10 py-6 text-center font-extrabold display cursor-pointer"><Upload size={22} className="inline -mt-1 mr-1" /> Upload<input type="file" accept="video/*" className="hidden" onChange={pick} /></label>
        </div>
      )}

      <h3 className={lbl}>2. Where is it from?</h3>
      <div className="flex gap-2 overflow-x-auto hide-scroll -mx-4 px-4">{RESTAURANTS.map(x => <button key={x.id} onClick={() => { setPlace(x.id); setItem(null) }} className={`shrink-0 px-4 min-h-10 rounded-full text-sm font-semibold ${placeId === x.id ? 'bg-[#3a3330] !text-white' : 'bg-white/10'}`}>{x.name}</button>)}</div>

      <h3 className={lbl}>3. Which dish?</h3>
      {r ? <div className="grid grid-cols-3 gap-2">{r.menu.map(m => <button key={m.id} onClick={() => setItem(m.id)} aria-pressed={itemId === m.id} className={`rounded-xl overflow-hidden text-left ring-2 ${itemId === m.id ? 'ring-[var(--hot)]' : 'ring-transparent'}`}><div className="aspect-square"><DishArt mini iid={m.id} /></div><div className="text-[12px] font-semibold p-1.5 leading-tight bg-white/10">{m.name}</div></button>)}</div>
        : <p className="text-sm text-white/60">Pick a place first.</p>}

      <h3 className={lbl}>4. Caption <span className="text-white/60 text-sm font-normal">(optional)</span></h3>
      <input value={cap} onChange={e => setCap(e.target.value)} maxLength={80} aria-label="caption" placeholder="Why should people order this?" className="w-full rounded-xl bg-white/10 px-4 py-3 text-sm outline-none" />
      {placeId && <p className="text-[12px] mt-2 text-white/60">{s.ordered[placeId] ? 'You ordered here, so your post shows Ordered here.' : `Order from ${r.name} first and your post shows Ordered here.`}</p>}

      <button disabled={!ready} onClick={post} className={`mt-6 w-full rounded-2xl py-4 font-extrabold display text-lg bg-[var(--hot)] ${ready ? '' : 'opacity-40'}`}>Post to feed</button>
      {!ready && <p className="text-[12px] text-white/60 mt-2 text-center">Add a video, a place and a dish to post</p>}
    </div>
  )
}
