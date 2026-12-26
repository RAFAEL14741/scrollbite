// Edit.jsx — /edit: you change the real thing. The block at the top is the top of your page: your colour, your name as the field,
// your photo. Pick a food and the block takes its colour. Under it the four plates everybody sees on your page.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useApp } from '../store'
import * as db from '../db'
import { setPlates } from '../db/quiet'
import { TONES } from '../cuts'
import { byDbId } from '../places'
import { visible, covers } from '../feed'
import { usernameProblem } from '../invite'
import { photoBlob } from '../media'
import { ems, useFrame } from '../fit'
import { success, tick, impact, reduced } from '../fx'
import { run, shake } from '../motion'
import { Icon, BackBtn, Button, Dots, Face, Food, FoodTile, useBar } from '../ui'
import { FOODS, foodOfTone, plates, useTone, wear } from './state'
import '../quiet.css'

const clean = v => v.toLowerCase().replace(/[^a-z0-9._@]/g, '').slice(0, 40)
/** Up to four places for someone's plates: the ones they chose, else their last visits, newest first. */
export function plateList(chosen, visits) { const l = [...new Set([...(chosen || []), ...(chosen?.length ? [] : visits)])].map(byDbId).filter(Boolean); return l.slice(0, 4) }

export default function Edit() {
  const { me, uid, mine, feed, blocks, patch, say, refresh, back, setSheet } = useApp(), [tone, setTone, canTone] = useTone(), chosen = plates.use(uid)
  const [name, setName] = useState(null), [user, setUser] = useState(null), [pick, setPick] = useState(null), [pic, setPic] = useState(null), [gone, setGone] = useState(false), [mineP, setMineP] = useState(null)
  const [bad, setBad] = useState({}), [busy, setBusy] = useState(false), file = useRef(null), top = useRef(null), was = useRef(null), f = useFrame()
  useEffect(() => () => { if (pic) URL.revokeObjectURL(pic.url) }, [pic])
  const N = name ?? me?.name ?? '', U = user ?? me?.username ?? '', now = pick || tone, visits = [...new Set(mine.map(c => c.place_id))], list = plateList(mineP ?? chosen, visits), cov = covers(visible(feed, blocks))
  const changed = !!me && (N.trim() !== me.name || U !== me.username || !!pic || gone || (pick && pick !== tone) || mineP !== null)
  useBar((TONES[now] || TONES.butter)[0])
  // The new colour opens from the food you tapped: the old one lies on top for a moment, and a disc of the new one grows over it.
  useLayoutEffect(() => {
    const w = was.current, el = top.current; was.current = null; if (!w || !el || reduced()) return
    const r = el.getBoundingClientRect(), x = w.x - r.left, y = Math.min(r.height, w.y - r.top), far = Math.hypot(Math.max(x, r.width - x), Math.max(y, r.height - y)) + 10
    const sheets = [w.old, w.new].map(t => { const d = document.createElement('span'); d.setAttribute('aria-hidden', 'true'); d.className = 'q-flood'; d.style.background = TONES[t][0]; return d }); el.prepend(...sheets)
    const a = run(sheets[1], [{ clipPath: `circle(0px at ${x}px ${y}px)` }, { clipPath: `circle(${far}px at ${x}px ${y}px)` }], { duration: 400, easing: 'cubic-bezier(.32,.72,0,1)' }), end = () => sheets.forEach(d => d.remove())
    if (a) a.onfinish = a.oncancel = end; else end()
  }, [now])
  if (!me) return <div className="h-full grid place-items-center"><Dots /></div> // a guest is sent to Join by App.jsx
  const colour = (t, e) => { if (t === now) return; const r = e.currentTarget.getBoundingClientRect(); was.current = { old: now, new: t, x: r.left + r.width / 2, y: r.top + r.height / 2 }; tick(); setPick(t) }
  const photo = async e => { const x = e.target.files?.[0]; e.target.value = ''; if (!x) return; try { const blob = await photoBlob(x, 480, true); setPic({ blob, url: URL.createObjectURL(blob) }); setGone(false); setBad({}) } catch (er) { setBad({ all: er.message + '.' }) } }
  const no = b => { setBad(b); impact(); shake(top.current?.querySelector(b.name ? '.q-name' : '.q-user')) }
  const save = async () => {
    if (busy) return; const u = U === me.username ? '' : usernameProblem(U); if (!N.trim()) return no({ name: 'Type a name.' }); if (u) return no({ user: u })
    setBusy(true); setBad({}); let kept = false
    try {
      const next = { name: N.trim(), username: U, photo_path: gone ? null : me.photo_path }
      if (pic) { next.photo_path = `${uid}/${crypto.randomUUID()}.jpg`; await db.uploadFile('avatars', next.photo_path, pic.blob, 'image/jpeg') }
      await db.updateMe(uid, next); kept = true; patch('me', o => ({ ...o, ...next })); patch('people', o => ({ ...o, [uid]: { ...me, ...next } })); setPic(null); setGone(false)
      if (me.photo_path && me.photo_path !== next.photo_path) db.removeFile('avatars', me.photo_path) // only now: nothing points at the old one any more
      if (pick && pick !== tone) await setTone(pick); if (mineP) { await setPlates(uid, mineP); plates.set(mineP) }
      success(); say('Your page is saved'); refresh(true); back()
    } catch (e) { if (!kept && e.code === '23505') no({ user: `Someone has @${U}. Try another.` }); else setBad({ all: kept ? 'Your flavor or plates were not saved. The rest was. Try again.' : db.why(e, 'Not saved. Try again.') }); setBusy(false) }
  }
  const px = Math.max(20, Math.min(72, Math.floor((f - 48) / ems(N || 'Your name')))), shown = gone ? { ...me, photo_path: null } : me
  const swap = (i, id) => { const l = list.map(p => p.id), j = l.indexOf(id); if (!id) l.splice(i, 1); else { if (j >= 0 && i < l.length) l[j] = l[i]; l[i] = id } setMineP(l.slice(0, 4)) }
  const plate = i => setSheet({ type: 'plate', at: i, now: list[i] || null, only: list.length === 1, has: list.map(p => p.id), visits, onPick: id => swap(i, id) })
  return (
    <div className="q-page" data-testid="edit" style={wear(now)}>
      <div className="q-top"><BackBtn light label="Back without saving" onClick={back} />{changed && <Button size="md" className="fade-up" busy={busy} onClick={save}>Save</Button>}</div>
      <header ref={top} className="on-food q-head q-mine"><div className="q-col relative z-[2]">
        <button type="button" onClick={() => file.current.click()} className="q-face" aria-label={me.photo_path || pic ? 'Change your photo' : 'Add your photo'}>{pic ? <img src={pic.url} alt="" className="w-[104px] h-[104px] rounded-full object-cover fade-up" /> : shown.photo_path ? <Face p={shown} size={104} /> : <span className="w-[104px] h-[104px] rounded-full grid place-items-center bg-circle overflow-hidden"><Food id={foodOfTone(now)} px={92} eager /></span>}<span className="q-cam"><Icon.Camera size={19} /></span></button>
        <input ref={file} type="file" accept="image/*" className="hidden" onChange={photo} aria-label="Profile photo file" />
        <label className="block q-name"><span className="sr-only">Name</span><input value={N} onChange={e => { setName(e.target.value); setBad({}) }} placeholder="Your name" maxLength={30} autoComplete="name" autoCapitalize="words" enterKeyHint="done" aria-invalid={!!bad.name || undefined} onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()} className="q-big display" style={{ '--px': `${px}px` }} /></label>
        <label className="q-user"><span className="sr-only">Username</span><span aria-hidden>@</span><input value={U} onChange={e => { setUser(clean(e.target.value)); setBad({}) }} autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="off" enterKeyHint="done" aria-invalid={!!bad.user || undefined} onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()} /></label>
        {(bad.name || bad.user) && <p role="alert" className="mt-2 text-ui font-bold">{bad.name || bad.user}</p>}
      </div></header>
      <div className="q-col">
        {bad.all && <p role="alert" className="mt-5 text-ui font-semibold text-danger">{bad.all}</p>}
        {(pic || (me.photo_path && !gone)) && <Button variant="text" className="mt-3" onClick={() => { setPic(null); setGone(true) }}>Take the photo off</Button>}
        {canTone && <section><h2 className="display text-t3 mt-8">Pick your flavor</h2><p className="mt-1 text-ui font-medium text-soft">Your page wears its color.</p>
          <div className="q-tones" role="radiogroup" aria-label="Your color">{FOODS.map(([t, food, say_]) => <button key={t} type="button" role="radio" aria-checked={now === t} aria-label={say_} onClick={e => colour(t, e)} className="q-tone" style={{ background: TONES[t][0] }}><Food id={food} px={78} eager />{now === t && <span className="q-pick"><Icon.Check size={14} /></span>}</button>)}</div></section>}
        <section><h2 className="display text-t3 mt-8">Your four plates</h2><p className="mt-1 text-ui font-medium text-soft">{chosen === null ? 'The last places you checked in at. They fill up by themselves.' : 'The first thing people see on your page. Tap one to change it.'}</p>
          <ul className="q-plates mt-5">{[0, 1, 2, 3].map(i => { const p = list[i], can = chosen !== null && visits.length > 0 && (p || i === list.length), In = p ? <><FoodTile place={p} cover={cov[p.id]} big className="q-plate" /><span className="block mt-2 text-mini font-bold line-clamp-2 [overflow-wrap:anywhere]">{p.name}</span></> : <span className="q-plate q-empty grid !place-items-center">{can && <Icon.Plus size={22} />}</span>; return <li key={p?.key || i}>{can ? <button type="button" aria-label={p ? `Plate ${i + 1}: ${p.name}. Change it` : `Plate ${i + 1}: choose a place`} onClick={() => plate(i)}>{In}</button> : <span className="block">{In}</span>}</li> })}</ul>
          {!visits.length && <p className="mt-4 human text-say3 text-soft">Check in somewhere and your first plate is full.</p>}</section>
        <p className="mt-9 text-cap font-medium text-soft">Members see your name, username, photo and plates. Do not use your email as a username.</p>
      </div>
    </div>)
}
