import { useState } from 'react'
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
  const r = placeId && byId[placeId]
  const pick = e => { const f = e.target.files?.[0]; if (f) setVideo(URL.createObjectURL(f)) }
  const ready = placeId && itemId && video
  const post = () => {
    const f = { id: Date.now(), placeId, itemId, by: '@you', video, caption: cap.trim(), verified: !!s.ordered[placeId] }
    set('posts', p => [f, ...p]); set('cat', r.category); set('hood', 'All'); say('Posted to the feed'); go('feed')
  }
  const lbl = 'display text-lg font-extrabold mt-5 mb-2'
  return (
    <div className="screen px-4 pt-[max(16px,env(safe-area-inset-top))] pb-10">
      <h1 className="display text-3xl font-extrabold">Post a video</h1>
      <p className="text-sm text-white/60">Show a dish and tag the place. This is how the feed fills up.</p>

      <h3 className={lbl}>1. Video</h3>
      {video ? (
        <div className="relative rounded-2xl overflow-hidden bg-black"><video src={video} controls muted playsInline className="w-full max-h-72 object-contain" /><button onClick={() => setVideo(null)} className="absolute top-2 right-2 w-8 h-8 rounded-full bg-black/60"><X size={16} className="mx-auto" /></button></div>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <label className="rounded-2xl bg-[var(--hot)] py-6 text-center font-extrabold display cursor-pointer"><Video size={22} className="inline -mt-1 mr-1" /> Record<input type="file" accept="video/*" capture="environment" className="hidden" onChange={pick} /></label>
          <label className="rounded-2xl bg-white/10 py-6 text-center font-extrabold display cursor-pointer"><Upload size={22} className="inline -mt-1 mr-1" /> Upload<input type="file" accept="video/*" className="hidden" onChange={pick} /></label>
        </div>
      )}

      <h3 className={lbl}>2. Where is it from?</h3>
      <div className="flex gap-2 overflow-x-auto">{RESTAURANTS.map(x => <button key={x.id} onClick={() => { setPlace(x.id); setItem(null) }} className={`shrink-0 px-3 py-2 rounded-full text-sm font-semibold ${placeId === x.id ? 'bg-[var(--cream)] text-black' : 'bg-white/10'}`}>{x.name}</button>)}</div>

      {r && <>
        <h3 className={lbl}>3. Which dish?</h3>
        <div className="grid grid-cols-3 gap-2">{r.menu.map(m => <button key={m.id} onClick={() => setItem(m.id)} className={`rounded-xl overflow-hidden text-left ring-2 ${itemId === m.id ? 'ring-[var(--hot)]' : 'ring-transparent'}`}><div className="aspect-square"><DishArt mini kind={m.kind} iid={m.id} colors={r.bg} /></div><div className="text-[11px] font-semibold p-1.5 leading-tight bg-white/10">{m.name}</div></button>)}</div>
      </>}

      <h3 className={lbl}>4. Caption <span className="text-white/40 text-sm font-normal">(optional)</span></h3>
      <input value={cap} onChange={e => setCap(e.target.value)} maxLength={80} placeholder="Why should people order this?" className="w-full rounded-xl bg-white/10 px-4 py-3 text-sm outline-none" />
      {placeId && <p className="text-[11px] mt-2 text-white/50">{s.ordered[placeId] ? '✓ Your post gets a Verified badge (you ordered here).' : `Order from ${r.name} first to get a ✓ Verified badge on this post.`}</p>}

      <button disabled={!ready} onClick={post} className={`mt-6 w-full rounded-2xl py-4 font-extrabold display text-lg ${ready ? '' : 'opacity-40'}`} style={{ background: 'linear-gradient(90deg, var(--hot), #ff8a2c)' }}>Post to feed</button>
      {!ready && <p className="text-[11px] text-white/40 mt-2 text-center">Add a video, a place and a dish to post</p>}
    </div>
  )
}
