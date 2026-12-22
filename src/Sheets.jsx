// Sheets.jsx — every bottom sheet. Open one with setSheet({ type, ...props }).
import { useEffect, useRef, useState } from 'react'
import { Camera, Star, Flag, Trash2, Ban, Link2 } from 'lucide-react'
import { useApp } from './store'
import * as db from './db'
import { AREAS, byDbId, put } from './places'
import { mediaUrl, coverUrl } from './feed'
import { photoBlob } from './media'
import { wipe } from './uploads'
import { buzz, success, tick } from './fx'
import { InstallSheet } from './Install'
import { Sheet, Button, Chip, Icon, Face, PlaceArt, Switch, Dots, Failed, RowBones, ago } from './ui'

const Row = ({ icon: Ic, children, onClick, danger, disabled }) => <button type="button" onClick={onClick} disabled={disabled} className={`row-press w-full min-h-[54px] -mx-1 px-1 rounded-md flex items-center gap-3.5 text-left text-ui font-semibold ${danger ? 'text-danger' : ''}`}><Ic size={21} className={danger ? '' : 'text-soft'} /><span className="flex-1">{children}</span></button>
// Two taps for things that cannot be undone: the first one changes the words.
export function useSure() { const [s, set] = useState(''), t = useRef(); useEffect(() => () => clearTimeout(t.current), []); return [s, (k, fn) => { if (s === k) { clearTimeout(t.current); set(''); fn() } else { set(k); clearTimeout(t.current); t.current = setTimeout(() => set(''), 4000) } }] }
const area = 'field w-full rounded-md px-4 py-3 outline-none resize-none'

function AreaSheet({ onClose }) {
  const { phone, setP, gps, findMe, gpsState, oops } = useApp()
  return (
    <Sheet title="Where do you start from?" onClose={onClose}>
      <Button full variant={gps ? 'outline' : 'primary'} disabled={gpsState === 'busy'} icon={<Icon.Locate size={19} />} onClick={() => findMe().then(onClose, e => oops(e, e.message))}>{gpsState === 'busy' ? 'Looking' : gps ? 'Using your location' : 'Use my location'}</Button>
      <p className="eyebrow mt-6">{gps ? 'Used when your location is off' : 'Or pick an area'}</p>
      <div className="mt-2.5 flex flex-wrap gap-2">{Object.keys(AREAS).map(a => <Chip key={a} on={phone.area === a} onClick={() => { tick(); setP('area', a); if (!gps) setTimeout(onClose, 160) }}>{a}</Chip>)}</div>
    </Sheet>)
}

function CommentsSheet({ sheet, onClose }) {
  const { uid, me, people, learnPeople, blocks, patch, setSheet, nav, oops } = useApp(), c = sheet.clip
  const [st, setSt] = useState({ s: 'busy', list: [] }), [txt, setTxt] = useState(''), [mine, setMine] = useState([]), [sure, ask] = useSure()
  const get = async () => { try { const l = await db.getComments(c.id); await learnPeople(l.map(x => x.user_id)).catch(() => {}); setSt({ s: 'ok', list: l }); return true } catch { setSt(o => ({ s: o.list.length ? 'ok' : 'error', list: o.list })); return false } }
  useEffect(() => { get() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const bump = n => patch('feed', l => l && l.map(x => (x.id === c.id ? { ...x, comments: Math.max(0, x.comments + n) } : x)))
  const post = async (body, k) => {
    const v = (body ?? txt).trim(); if (!v) return; const id = k || Date.now(); buzz(6)
    if (!k) setTxt(''); setMine(l => (k ? l.map(x => (x.id === k ? { ...x, bad: false } : x)) : [...l, { id, body: v }]))
    try { await db.addComment(uid, c.id, v); bump(1); await get(); setMine(l => l.filter(x => x.id !== id)) } catch (e) { setMine(l => l.map(x => (x.id === id ? { ...x, bad: true } : x))); oops(e, 'Your comment did not go through.') }
  }
  const del = async id => { try { await db.deleteComment(id); bump(-1); get() } catch (e) { oops(e, 'Could not delete that comment.') } }
  const list = st.list.filter(x => !blocks[x.user_id])
  return (
    <Sheet title="Comments" onClose={onClose}>
      {st.s === 'busy' && <div className="-mx-5"><RowBones n={3} /></div>}{st.s === 'error' && <Failed className="!px-0" text="Comments could not load." onRetry={get} />}
      {st.s === 'ok' && !list.length && !mine.length && <p className="py-6 text-center text-ui text-soft">No comments yet.</p>}
      <ul className="space-y-4 pb-3" data-testid="comments">
        {list.map(x => { const w = people[x.user_id]; return <li key={x.id} className="flex gap-3"><button type="button" onClick={() => w && nav(`/u/${w.username}`)} aria-label={`Open ${w?.name || 'profile'}`} className="shrink-0 w-11 h-11 -m-1 grid place-items-center"><Face p={w} size={36} /></button><div className="flex-1 min-w-0"><p className="text-cap text-muted font-semibold">{x.user_id === uid ? 'You' : w?.name || 'Someone'} · {ago(Date.parse(x.created_at))}</p><p className="text-ui [overflow-wrap:anywhere]">{x.body}</p></div>
          {x.user_id === uid ? <button type="button" onClick={() => ask(x.id, () => del(x.id))} className="h-11 px-1 text-mini font-semibold text-muted shrink-0">{sure === x.id ? 'Tap again' : 'Delete'}</button> : <button type="button" aria-label="Report this comment" onClick={() => setSheet({ type: 'report', target: { comment_id: x.id }, what: 'comment' })} className="w-11 h-11 -mr-2 grid place-items-center text-muted shrink-0"><Icon.More size={18} /></button>}</li> })}
        {mine.map(x => <li key={x.id} className="flex gap-3 opacity-60"><Face p={me} size={36} /><div className="flex-1 min-w-0"><p className="text-ui [overflow-wrap:anywhere]">{x.body}</p>{x.bad && <button type="button" onClick={() => post(x.body, x.id)} className="h-11 text-cap font-bold text-accent">Not sent. Try again</button>}</div></li>)}
      </ul>
      <form className="sticky bottom-0 -mx-5 px-4 pt-2.5 pb-1 bg-surface border-t border-hair flex items-center gap-2.5" onSubmit={e => { e.preventDefault(); post() }}><Face p={me} size={34} />
        <label className="flex-1 min-w-0 h-11 rounded-full bg-bg flex items-center pl-4 pr-1"><input value={txt} onChange={e => setTxt(e.target.value)} maxLength={200} aria-label="Write a comment" placeholder="Say something" enterKeyHint="send" className="flex-1 min-w-0 bg-transparent outline-none" /></label>
        <button type="submit" disabled={!txt.trim()} aria-label="Post comment" className="w-11 h-11 rounded-full grid place-items-center bg-gold text-on-gold disabled:bg-raised disabled:text-muted"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 19V5M5 12l7-7 7 7" /></svg></button></form>
    </Sheet>)
}

// Hold a clip (or tap the three dots): what you can do with it. From a grid it also plays here.
function ClipSheet({ sheet, onClose }) {
  const { uid, feed, setSheet, nav, openPlace, removeClip, setBlock, likes, toggleLike } = useApp(), c = (feed || []).find(x => x.id === sheet.clip.id) || sheet.clip, p = sheet.place || byDbId(c.place_id), own = c.user_id === uid, [sure, ask] = useSure(), [bad, setBad] = useState(false)
  return (
    <Sheet title={p?.name || 'Clip'} onClose={onClose}>
      {sheet.play && <div className="relative mx-auto h-[min(52dvh,460px)] aspect-[9/14] max-w-full rounded-lg overflow-hidden bg-bg">{coverUrl(c) && <img src={coverUrl(c)} alt={c.dish || ''} className="absolute inset-0 w-full h-full object-cover" />}{c.kind === 'video' && !bad && <video src={mediaUrl(c)} poster={coverUrl(c) || undefined} autoPlay loop playsInline muted ref={el => { if (el) { el.muted = false; el.play().catch(() => { el.muted = true; el.play().catch(() => {}) }) } }} onError={() => setBad(true)} className="absolute inset-0 w-full h-full object-cover" />}{bad && <p className="absolute inset-x-4 bottom-4 text-center text-cap font-semibold bg-bg/80 rounded-md p-2.5">This phone cannot play this clip.</p>}</div>}
      {(c.dish || c.caption) && <p className="mt-2 text-ui">{c.dish && <b>{c.dish}</b>}{c.dish && c.caption ? '. ' : ''}<span className="text-soft">{c.caption}</span></p>}
      <div className="mt-2">
        <Row icon={x => <Icon.Heart {...x} on={!!likes[c.id]} />} onClick={() => toggleLike(c)}>{likes[c.id] ? 'Liked' : 'Like'}{c.likes > 0 ? ` · ${c.likes}` : ''}</Row>
        <Row icon={Icon.Chat} onClick={() => setSheet({ type: 'comments', clip: c })}>Comments{c.comments > 0 ? ` · ${c.comments}` : ''}</Row>
        {p && <Row icon={Icon.Share} onClick={() => setSheet({ type: 'share', place: p, clip: c })}>Send to a friend</Row>}
        {p && <Row icon={Icon.Pin} onClick={() => { onClose(); openPlace(p) }}>Open {p.name}</Row>}
        <Row icon={Icon.You} onClick={() => nav(`/u/${c.author.username}`)}>Filmed by {own ? 'you' : c.author.name}</Row>
        {own ? <Row icon={Trash2} danger onClick={() => ask('del', async () => { if (await removeClip(c)) onClose() })}>{sure === 'del' ? 'Tap again to delete it for everyone' : 'Delete clip'}</Row> : <>
          <Row icon={Flag} onClick={() => setSheet({ type: 'report', target: { clip_id: c.id }, what: 'clip' })}>Report clip</Row>
          <Row icon={Ban} danger onClick={() => ask('block', async () => { if (await setBlock(c.author, true)) onClose() })}>{sure === 'block' ? `Tap again to block ${c.author.name}` : `Block ${c.author.name}`}</Row></>}
      </div>
    </Sheet>)
}
function PersonSheet({ sheet, onClose }) {
  const { blocks, setBlock, setSheet } = useApp(), p = sheet.person, on = !!blocks[p.id], [sure, ask] = useSure()
  return <Sheet title={p.name} onClose={onClose}><Row icon={Flag} onClick={() => setSheet({ type: 'report', target: { reported_user: p.id }, what: 'person' })}>Report {p.name}</Row><Row icon={Ban} danger={!on} onClick={() => (on ? setBlock(p, false).then(onClose) : ask('b', async () => { if (await setBlock(p, true)) onClose() }))}>{on ? `Unblock ${p.name}` : sure === 'b' ? 'Tap again to block. You will not see each other.' : `Block ${p.name}`}</Row></Sheet>
}
const REASONS = ['Rude or hateful', 'Not from this place', 'Shows someone who did not agree', 'Sexual or violent', 'Spam', 'Someone could be in danger']
function ReportSheet({ sheet, onClose }) {
  const { uid, say, oops } = useApp(), [busy, setBusy] = useState('')
  const send = async r => { setBusy(r); try { await db.report({ user_id: uid, reason: r, ...sheet.target }); say('Thank you. We will look at it.'); onClose() } catch (e) { if (e.code === '23505') { say('You already reported this'); onClose() } else oops(e, 'Your report did not go through.') } finally { setBusy('') } }
  return <Sheet title={`Report this ${sheet.what}`} onClose={onClose}><p className="text-ui text-soft">They will not know it was you.</p><div className="mt-2">{REASONS.map(r => <button key={r} type="button" disabled={!!busy} onClick={() => send(r)} className="row-press w-full min-h-[52px] flex items-center justify-between text-left text-ui font-semibold border-b border-hair last:border-0">{r}{busy === r ? <Dots /> : <Icon.ChevronRight size={18} className="text-muted" />}</button>)}</div></Sheet>
}

const KINDS = [['food', 'Food'], ['cafes', 'Coffee or sweets'], ['bars', 'Bar']]
// A real place the map does not know yet. You are standing in it, so the phone's position is the place's position.
function AddPlaceSheet({ sheet, onClose }) {
  const { uid, findMe, touch, oops, say } = useApp(), [name, setName] = useState(''), [kind, setKind] = useState('food'), [street, setStreet] = useState(''), [busy, setBusy] = useState(false)
  const ok = name.trim().length > 1
  const add = async () => {
    if (!ok || busy) return
    setBusy(true)
    try {
      const g = await findMe({ fresh: true }).catch(() => null)
      if (!g || g.accuracy > 100) { say('Your phone is not sure where you are. Step outside or near a window and try again.'); return }
      const p = put(await db.addPlace(uid, { name: name.trim(), kind, cuisine: KINDS.find(k => k[0] === kind)[1], ...(street.trim() && { street: street.trim() }), lat: g.lat, lng: g.lng })); touch(); onClose(); sheet.onAdd(p)
    } catch (e) { oops(e, 'The place was not added.') } finally { setBusy(false) }
  }
  return (
    <Sheet title="Add this place" onClose={onClose}>
      <p className="text-ui text-soft">Only add it if you are there right now. We put it where you are standing.</p>
      <input value={name} onChange={e => setName(e.target.value)} maxLength={80} placeholder="Name on the sign" aria-label="Name on the sign" autoCapitalize="words" className="field mt-4 w-full h-12 rounded-md px-4 outline-none" />
      <input value={street} onChange={e => setStreet(e.target.value)} maxLength={80} placeholder="Street (optional)" aria-label="Street" autoCapitalize="words" className="field mt-2.5 w-full h-12 rounded-md px-4 outline-none" />
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="What kind of place">{KINDS.map(([k, t]) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} className={`h-11 px-4 rounded-full border-[1.5px] text-[14px] font-bold ${kind === k ? 'border-accent text-accent' : 'border-line text-soft'}`}>{t}</button>)}</div>
      <Button full className="mt-5" disabled={!ok || busy} onClick={add}>{busy ? <Dots /> : 'Add it and check in'}</Button>
    </Sheet>)
}

function ShareSheet({ sheet, onClose }) {
  const { uid, follows, people, isFriend, blocks, say, oops, go } = useApp(), p = sheet.place, [note, setNote] = useState(sheet.note || ''), [st, setSt] = useState({}), { ensure, refresh } = useApp()
  const friends = follows.filter(f => f.follower === uid && isFriend(f.followee) && !blocks[f.followee]).map(f => people[f.followee]).filter(Boolean)
  const send = async f => { if (st[f.id]) return; setSt(o => ({ ...o, [f.id]: 'busy' })); buzz(6); try { const id = await ensure(p); await db.send({ from_id: uid, to_id: f.id, place_id: id, ...(sheet.clip && { clip_id: sheet.clip.id }), ...(note.trim() && { note: note.trim() }) }); setSt(o => ({ ...o, [f.id]: 'ok' })); success(); refresh(true) } catch (e) { setSt(o => ({ ...o, [f.id]: null })); oops(e, `It did not reach ${f.name}.`) } }
  const link = async () => { const url = `${location.origin}${import.meta.env.BASE_URL.startsWith('/') ? import.meta.env.BASE_URL.replace(/\/$/, '') : ''}/place/${p.key}`; try { if (navigator.share) await navigator.share({ title: p.name, text: `${p.name}${p.street ? `, ${p.street}` : ''}`, url }); else { await navigator.clipboard.writeText(url); say('Link copied') } } catch { /* closed */ } }
  return (
    <Sheet title={`Send ${p.name}`} onClose={onClose}>
      {friends.length ? <><input value={note} onChange={e => setNote(e.target.value)} maxLength={100} placeholder="Add a note (optional)" aria-label="Add a note" className="field w-full h-12 rounded-md px-4 outline-none" />
        <ul className="mt-2">{friends.map(f => <li key={f.id} className="min-h-[62px] flex items-center gap-3"><Face p={f} size={42} /><span className="flex-1 min-w-0 text-ui font-bold truncate">{f.name}</span><Button size="md" variant={st[f.id] === 'ok' ? 'outline' : 'primary'} disabled={!!st[f.id]} onClick={() => send(f)} className="min-w-[84px]">{st[f.id] === 'busy' ? <Dots /> : st[f.id] === 'ok' ? 'Sent' : 'Send'}</Button></li>)}</ul></>
        : <div className="rounded-lg bg-bg p-4"><p className="text-ui text-soft">You can send places to friends: people you follow who follow you back.</p><Button size="md" className="mt-3" onClick={() => { onClose(); go('friends') }}>Find a friend</Button></div>}
      <div className="mt-2"><Row icon={Link2} onClick={link}>Share a link instead</Row></div>
    </Sheet>)
}

const WORDS = ['Tap to rate', 'Bad', 'Not great', 'Good', 'Great', 'Loved it']
function ReviewSheet({ sheet, onClose }) {
  const { uid, visited, nav, say, oops, ensure } = useApp(), p = sheet.place, [stars, setStars] = useState(sheet.mine?.stars || 0), [body, setBody] = useState(sheet.mine?.body || ''), [busy, setBusy] = useState(false)
  if (!visited(p)) return <Sheet title={`Rate ${p.name}`} onClose={onClose}><p className="text-ui text-soft">Ratings only come from people who were there. Check in at {p.name} first.</p><Button full className="mt-4" onClick={() => nav('/checkin')}>Check in</Button></Sheet>
  const post = async () => { setBusy(true); try { await db.addReview(uid, await ensure(p), stars, body.trim()); success(); say('Your rating is up'); dispatchEvent(new CustomEvent('sb:reviews', { detail: p.key })); onClose() } catch (e) { oops(e, 'Your rating did not go through.'); setBusy(false) } }
  return (
    <Sheet title={`Rate ${p.name}`} onClose={onClose}>
      <div role="radiogroup" aria-label="Your rating" className="flex items-center justify-between max-w-[320px] mx-auto">{[1, 2, 3, 4, 5].map(n => <button key={n} type="button" role="radio" aria-checked={stars === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} onClick={() => { setStars(n); tick() }} className="w-14 h-14 grid place-items-center"><Star size={38} strokeWidth={1.6} fill={n <= stars ? 'currentColor' : 'none'} className={n <= stars ? 'text-accent' : 'text-muted'} /></button>)}</div>
      <p className="mt-1 text-center text-ui font-semibold text-soft" aria-live="polite">{WORDS[stars]}</p>
      <textarea value={body} onChange={e => setBody(e.target.value)} maxLength={500} rows={3} aria-label="Your review" placeholder="What did you get, and how was it? (optional)" className={`${area} mt-4`} />
      <Button full className="mt-4" disabled={!stars || busy} onClick={post}>{busy ? <Dots /> : 'Post'}</Button>
    </Sheet>)
}

export const cleanUser = v => v.toLowerCase().replace(/[^a-z0-9._]/g, '').slice(0, 24)
function EditProfileSheet({ onClose }) {
  const { me, uid, patch, say, refresh } = useApp(), [name, setName] = useState(me?.name || ''), [user, setUser] = useState(me?.username || ''), [pic, setPic] = useState(null), [gone, setGone] = useState(false), [busy, setBusy] = useState(false), [err, setErr] = useState(''), file = useRef(null)
  useEffect(() => () => { if (pic) URL.revokeObjectURL(pic.url) }, [pic])
  if (!me) return null
  const pick = async e => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; try { const blob = await photoBlob(f, 480, true); setPic({ blob, url: URL.createObjectURL(blob) }); setGone(false); setErr('') } catch (x) { setErr(x.message) } }
  const save = async () => {
    setBusy(true); setErr('')
    try {
      const next = { name: name.trim(), username: user, photo_path: gone ? null : me.photo_path }
      if (pic) { next.photo_path = `${uid}/${crypto.randomUUID()}.jpg`; await db.uploadFile('avatars', next.photo_path, pic.blob, 'image/jpeg') }
      await db.updateMe(uid, next); if (me.photo_path && me.photo_path !== next.photo_path) db.removeFile('avatars', me.photo_path)
      patch('me', o => ({ ...o, ...next })); patch('people', o => ({ ...o, [uid]: { ...me, ...next } })); success(); say('Profile saved'); refresh(true); onClose()
    } catch (e) { setErr(e.code === '23505' ? `@${user} is taken. Try another one.` : db.why(e, 'Your profile was not saved.')); setBusy(false) }
  }
  const shown = pic ? null : gone ? { ...me, photo_path: null } : me
  return (
    <Sheet title="Edit profile" onClose={onClose}>
      <div className="flex flex-col items-center"><button type="button" onClick={() => file.current.click()} className="relative rounded-full" aria-label="Choose a photo">{pic ? <img src={pic.url} alt="" className="w-24 h-24 rounded-full object-cover" /> : <Face p={shown} size={96} />}<span className="absolute -bottom-0.5 -right-0.5 w-9 h-9 rounded-full bg-gold text-on-gold grid place-items-center ring-4 ring-surface"><Camera size={17} /></span></button><input ref={file} type="file" accept="image/*" className="hidden" onChange={pick} aria-label="Profile photo file" />{(pic || (me.photo_path && !gone)) && <button type="button" onClick={() => { setPic(null); setGone(true) }} className="btn-tertiary">Remove photo</button>}</div>
      <label className="block mt-4"><span className="eyebrow">Name</span><input value={name} onChange={e => setName(e.target.value)} maxLength={30} autoComplete="name" className="field mt-1.5 w-full h-12 rounded-md px-4 outline-none font-semibold" /></label>
      <label className="block mt-3.5"><span className="eyebrow">Username</span><input value={user} onChange={e => setUser(cleanUser(e.target.value))} autoCapitalize="none" autoCorrect="off" spellCheck={false} className="field mt-1.5 w-full h-12 rounded-md px-4 outline-none font-semibold" /></label>
      {err && <p role="alert" className="mt-3 text-ui font-semibold text-danger">{err}</p>}
      <Button full className="mt-5" disabled={busy || !name.trim() || user.length < 3} onClick={save}>{busy ? <Dots /> : 'Save'}</Button>
    </Sheet>)
}

const Link = ({ children, onClick }) => <button type="button" onClick={onClick} className="row-press w-full min-h-[54px] px-4 flex items-center justify-between text-left text-ui font-semibold">{children}<Icon.ChevronRight size={18} className="text-muted" /></button>
function SettingsSheet({ onClose }) {
  const { phone, setP, setSheet, nav, signOut, blocks, people, setBlock, oops, me } = useApp(), [sure, ask] = useSure(), [busy, setBusy] = useState(''), list = Object.keys(blocks).filter(b => blocks[b])
  const kill = async () => { setBusy('kill'); try { await db.deleteAccount(); await wipe(); await signOut() } catch (e) { oops(e, 'Your account was not deleted. Try again.'); setBusy('') } }
  const box = 'rounded-lg bg-bg divide-y divide-hair overflow-hidden'
  return (
    <Sheet title="Settings" onClose={onClose}>
      <div className={box}>{me?.is_admin && <Link onClick={() => nav('/owner')}>Your desk</Link>}<Link onClick={() => setSheet({ type: 'editprofile' })}>Edit profile</Link><Link onClick={() => setSheet({ type: 'feedback', screen: 'settings' })}>Send feedback</Link><Link onClick={() => nav('/privacy')}>What we keep, and why</Link></div>
      <div className={`${box} mt-4`}><Switch label="App sounds" hint="The check-in chime and small taps" on={phone.fxSound} onChange={v => setP('fxSound', v)} /><Link onClick={() => setSheet({ type: 'area' })}>Where you start from</Link></div>
      {list.length > 0 && <div className="mt-5"><p className="eyebrow">Blocked</p>{list.map(id => people[id] && <div key={id} className="min-h-[56px] flex items-center gap-3"><Face p={people[id]} size={36} /><span className="flex-1 min-w-0 text-ui truncate">{people[id].name}</span><Button size="md" variant="outline" onClick={() => setBlock(people[id], false)}>Unblock</Button></div>)}</div>}
      <p className="mt-5 text-cap text-muted">Motion follows your phone&#8217;s Reduce Motion setting.{me?.is_admin ? ' You are an admin: you can check in from anywhere, and those check-ins are marked as tests.' : ''}</p>
      <Button full variant="outline" className="mt-4" onClick={signOut}>Sign out</Button>
      <button type="button" disabled={!!busy} onClick={() => ask('kill', kill)} className="mt-1 w-full min-h-[48px] text-ui font-semibold text-danger">{busy ? <Dots /> : sure === 'kill' ? 'Tap again. This deletes everything you posted, for good.' : 'Delete my account'}</button>
    </Sheet>)
}
function FeedbackSheet({ sheet, onClose }) {
  const { uid, route, say, oops } = useApp(), [t, setT] = useState(sheet.start || ''), [busy, setBusy] = useState(false)
  const send = async () => { setBusy(true); try { await db.feedback(uid, t.trim(), sheet.screen || route.path); success(); say('Sent. Thank you.'); onClose() } catch (e) { oops(e, 'Your message did not go through.'); setBusy(false) } }
  return <Sheet title="Send feedback" onClose={onClose}><p className="text-ui text-soft">What broke, what felt slow, what you wish it did. Rafael reads all of it.</p><textarea value={t} onChange={e => setT(e.target.value)} rows={5} maxLength={1000} aria-label="Your feedback" className={`${area} mt-3`} /><Button full className="mt-4" disabled={busy || t.trim().length < 3} onClick={send}>{busy ? <Dots /> : 'Send'}</Button></Sheet>
}
const PostPlaceSheet = ({ sheet, onClose }) => <Sheet title="Which place?" onClose={onClose}>{sheet.places.map(p => <button key={p.key} type="button" onClick={() => { dispatchEvent(new CustomEvent('sb:postplace', { detail: p.key })); onClose() }} className="row-press w-full min-h-[64px] flex items-center gap-3.5 text-left"><PlaceArt place={p} className="w-11 h-11 rounded-md" glyph={20} /><span className="flex-1 min-w-0 text-ui font-bold truncate">{p.name}</span>{sheet.at === p.key && <Icon.Check size={18} className="text-accent" />}</button>)}</Sheet>

const ALL = { area: AreaSheet, comments: CommentsSheet, clip: ClipSheet, person: PersonSheet, report: ReportSheet, share: ShareSheet, review: ReviewSheet, editprofile: EditProfileSheet, settings: SettingsSheet, feedback: FeedbackSheet, addplace: AddPlaceSheet, postplace: PostPlaceSheet, install: InstallSheet, gate: GateSheet }
// Shown when a guest taps something that needs an account. Says exactly what for, and what it takes.
function GateSheet({ sheet, onClose }) {
  const { nav } = useApp()
  return (
    <Sheet title={`Join to ${sheet.why}`} onClose={onClose}>
      <p className="text-ui text-soft">Free, about a minute. You can keep looking around without it.</p>
      <Button full className="mt-5" onClick={() => nav('/join')}>Join</Button><Button full variant="outline" className="mt-2.5" onClick={() => nav('/signin')}>I have an account</Button>
      <button type="button" className="btn-tertiary mt-1 w-full" onClick={onClose}>Keep looking</button>
    </Sheet>)
}
export default function Sheets() {
  const { sheet, setSheet } = useApp(); if (!sheet) return null; const C = ALL[sheet.type]
  return C ? <C key={sheet.type} sheet={sheet} onClose={() => setSheet(null)} /> : null
}
