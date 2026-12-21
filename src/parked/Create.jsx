// Create.jsx — /create and /create/:placeId: post a clip (owner: check-in builder).
// Only for places you have checked in at. Pick or record a video or a photo, tag the dish, short caption, post.
import { useEffect, useRef, useState } from 'react'
import { useApp } from './store'
import { byId } from './api'
import { Icon, Button, Chip, Thumb, PlaceIcon, PlaceName, when, possessive } from './ui'

function Label({ children, hint }) {
  return <div className="mt-6 mb-2.5 flex items-baseline justify-between gap-3"><h2 className="eyebrow !text-soft">{children}</h2>{hint && <span className="text-mini text-muted">{hint}</span>}</div>
}

export default function Create({ placeId: initial = null }) {
  const { s, set, say, go, back, nav, visited, lastVisit } = useApp()
  const been = [...new Set(s.checkins.map(c => c.placeId))].map(id => byId[id]).filter(Boolean)
  const [skip, setSkip] = useState(false) // "post from a place you have been" after landing on one you have not
  const [placeId, setPlace] = useState(initial && visited(initial) ? initial : been.length === 1 ? been[0].id : null)
  const [itemId, setItem] = useState(null)
  const [media, setMedia] = useState(null) // { url, kind: 'video' | 'image' }
  const [cap, setCap] = useState('')
  const posted = useRef(false), vid = useRef(null)
  useEffect(() => { vid.current = media?.url || null }, [media])
  // Free the clip's memory if the user leaves without posting it.
  useEffect(() => () => { if (!posted.current && vid.current) URL.revokeObjectURL(vid.current) }, [])

  const header = (
    <div className="h-[60px] flex items-center -ml-3 shrink-0"><button onClick={back} aria-label="Back" className="w-11 h-11 grid place-items-center"><Icon.Back size={22} /></button></div>)

  // Not allowed: no check-in anywhere, or the place in the link has not been checked in at.
  const wanted = initial && byId[initial]
  if (been.length === 0 || (wanted && !visited(initial) && !skip)) {
    const name = wanted && !visited(initial) ? wanted.name : null
    return (
      <div className="min-h-full flex flex-col px-5 pb-8" data-testid="create-blocked">
        {header}
        <div className="flex-1 flex flex-col items-center justify-center text-center pb-16">
          <span aria-hidden className="w-14 h-14 rounded-full bg-surface border border-hair grid place-items-center text-soft"><Icon.Scan size={26} /></span>
          <h1 className="display text-t3 mt-4">{name ? `Check in at ${name} first` : 'Check in first'}</h1>
          <p className="text-ui text-soft mt-2 max-w-[290px]">Clips on ScrollBite come from people who were there. Scan the code at the counter, then you can post.</p>
          <Button className="mt-6 w-full max-w-[300px]" icon={<Icon.Scan size={20} />} onClick={() => nav('/checkin', { replace: true })}>Scan at the counter</Button>
          {name && been.length > 0 && <Button variant="ghost" size="md" className="mt-2" onClick={() => { setSkip(true); setPlace(been.length === 1 ? been[0].id : null) }}>Post from a place you have been</Button>}
        </div>
      </div>)
  }

  const r = placeId && byId[placeId]
  const drop = () => { if (media) URL.revokeObjectURL(media.url); setMedia(null) }
  const pick = e => {
    const f = e.target.files?.[0]; e.target.value = ''
    if (!f) return
    const kind = f.type.startsWith('video/') ? 'video' : f.type.startsWith('image/') ? 'image' : null
    if (!kind) { say('Pick a video or a photo'); return }
    drop(); setMedia({ url: URL.createObjectURL(f), kind })
  }
  const ready = !!(r && itemId && media)
  const post = () => {
    if (!ready) return
    posted.current = true
    set('posts', p => [{ id: Date.now(), placeId, itemId, by: '@you', likes: 0, video: media.kind === 'video' ? media.url : null, image: media.kind === 'image' ? media.url : null, caption: cap.trim(), verified: true }, ...p])
    say(`Posted. It is on Watch and ${possessive(r.name)} page.`); go('watch')
  }
  const need = !media ? 'Add a clip or photo' : !r ? 'Pick a place' : !itemId ? 'Pick the dish' : ''

  return (
    <div className="min-h-full flex flex-col px-5" data-testid="create">
      {header}
      <h1 className="display text-t2">Post a clip</h1>
      <p className="text-ui text-soft mt-1">Show what you had. Only people who were there can post.</p>

      <Label>Where</Label>
      {been.length === 1 || (initial && visited(initial) && !skip)
        ? <div className="rounded-lg bg-surface px-3.5 py-3 flex items-center gap-3">
            <span className="w-10 h-10 rounded-md bg-raised grid place-items-center text-soft shrink-0"><PlaceIcon kind={r.icon} size={22} /></span>
            <div className="min-w-0 flex-1"><PlaceName place={r} as="div" size="sm" className="truncate" /><div className="text-cap text-muted">Checked in {when(lastVisit(r.id))}</div></div>
            {been.length > 1 && <Button variant="ghost" size="md" className="!px-2 shrink-0" onClick={() => { setSkip(true); setPlace(null); setItem(null) }}>Change</Button>}
          </div>
        : <div className="flex gap-2 overflow-x-auto hide-scroll -mx-5 px-5 py-1" role="group" aria-label="Places you checked in at">
            {been.map(x => <Chip key={x.id} on={placeId === x.id} className="shrink-0 max-w-[75%]" onClick={() => { setPlace(x.id); setItem(null) }}><span className="truncate">{x.name}</span></Chip>)}
          </div>}

      <Label>Your clip or photo</Label>
      {media
        ? <div className="relative rounded-lg overflow-hidden bg-media">
            {media.kind === 'video'
              ? <video src={media.url} controls muted playsInline className="w-full max-h-[340px] object-contain bg-bg" />
              : <img src={media.url} alt="Your photo" className="w-full max-h-[340px] object-contain bg-bg" />}
            <button onClick={drop} aria-label="Remove clip or photo" className="absolute top-1.5 right-1.5 w-11 h-11 rounded-md bg-[rgb(18_17_16/.62)] grid place-items-center"><Icon.Close size={20} /></button>
          </div>
        : <div className="grid grid-cols-2 gap-2.5">
            <label className="h-[92px] rounded-lg bg-gold text-on-gold flex flex-col items-center justify-center gap-1.5 text-[16px] font-extrabold cursor-pointer focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-cream">
              <Icon.Video size={24} />Record<input type="file" accept="video/*,image/*" capture="environment" className="sr-only" onChange={pick} /></label>
            <label className="h-[92px] rounded-lg border-[1.5px] border-line flex flex-col items-center justify-center gap-1.5 text-[16px] font-bold cursor-pointer focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-cream">
              <svg aria-hidden width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 15V4M7.5 8.5L12 4l4.5 4.5M5 14v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4" /></svg>Choose from phone<input type="file" accept="video/*,image/*" className="sr-only" onChange={pick} /></label>
          </div>}

      <Label hint={r ? undefined : 'Pick a place first'}>Which dish</Label>
      {r
        ? <div className="grid grid-cols-3 gap-2 stagger" key={placeId} role="group" aria-label="Dish in the clip">{r.menu.map(m => {
            const on = itemId === m.id
            return <button key={m.id} onClick={() => setItem(m.id)} aria-pressed={on} className={`rounded-md overflow-hidden text-left bg-surface border-[1.5px] ${on ? 'border-gold' : 'border-transparent'}`}>
              <Thumb placeId={r.id} itemId={m.id} cls="w-full aspect-square" round="rounded-none" />
              <div className="text-cap font-semibold px-2 py-1.5 leading-[16px] min-h-[44px]">{m.name}</div></button>
          })}</div>
        : <p className="text-cap text-muted">The dish list shows up once you pick where you were.</p>}

      <Label hint={`${cap.length}/80`}>Say a little <span className="normal-case tracking-normal font-normal text-muted">(optional)</span></Label>
      <input value={cap} onChange={e => setCap(e.target.value)} maxLength={80} aria-label="Caption" placeholder="Why should people try this?" className="field w-full rounded-md px-3.5 h-12 text-ui outline-none" />

      <div className="mt-auto pt-6 sticky bottom-0 bg-bg pb-[max(24px,env(safe-area-inset-bottom))]">
        <Button full disabled={!ready} onClick={post}>Post clip</Button>
        <p className="text-cap text-muted mt-2 text-center min-h-[18px]">{need ? `${need} to post` : 'Goes on Watch and on the place page'}</p>
      </div>
    </div>)
}
