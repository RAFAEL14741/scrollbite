// Sheets.jsx — every bottom sheet. Open one with setSheet({ type, ...props }).
import { useEffect, useRef, useState } from 'react'
import { useApp } from './store'
import * as db from './db'
import { isDemo, from, onAnswer, show, hide, wipe as wipeDemo } from './demo'
import { savedInvite, shareUrl, usernameProblem } from './invite'
import { CodeEntry, cleanUser } from './Auth'
import { DemoSheet } from './Demo'
import { CheckNote, useCheck } from './CheckIn'
import { AREAS, byDbId, put } from './places'
import { mediaUrl, coverUrl } from './feed'
import { cutOf } from './cuts'
import { photoBlob } from './media'
import { wipe } from './uploads'
import { buzz, success, tick } from './fx'
import { InstallSheet, useInstallOnce } from './Install'
import { Sheet, Bite, Button, Field, RatingInput, Chip, Icon, IconButton, Face, FoodTile, DemoTag, Who, Switch, Dots, Failed, RowBones, ago } from './ui'

const G = d => function Glyph({ size = 24, className }) { return <svg aria-hidden width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className={className}>{d}</svg> }
const Flag = G(<><path d="M5 21V4" /><path d="M5 4.500c5-2.500 8 2.500 14 0v9.500c-6 2.500-9-2.500-14 0z" fill="currentColor" /></>), Bin = G(<><path d="M4 6.500h16M9 6V3.500h6V6" /><path d="M6 6.500l1 14h10l1-14z" fill="currentColor" /></>), Ban = G(<><circle cx="12" cy="12" r="8.800" /><path d="M5.800 5.800l12.400 12.400" /></>), Ask = G(<><circle cx="12" cy="12" r="9" /><path d="M9.300 9.300a2.800 2.800 0 1 1 3.900 2.700c-.9.400-1.200.9-1.200 1.900M12 17.200v.1" /></>), Chain = G(<path d="M10 14a4.500 4.500 0 0 0 6.400 0l3-3A4.500 4.500 0 0 0 13 4.600l-1 1M14 10a4.500 4.500 0 0 0-6.400 0l-3 3A4.500 4.500 0 0 0 11 19.400l1-1" />)
const Row = ({ icon: Ic, children, onClick, danger, disabled }) => <button type="button" onClick={onClick} disabled={disabled} className={`row-press w-full min-h-14 flex items-center gap-4 text-left text-[16px] leading-5 font-bold ${danger ? 'text-danger' : ''}`}><Ic size={23} className="shrink-0" /><span className="flex-1 min-w-0">{children}</span></button>
// Two taps for things that cannot be undone: the first one changes the words.
// Asks twice before something that cannot be undone. A second tap within 0.7 s is a double tap, not an answer.
export function useSure() { const [s, set] = useState(''), t = useRef(), at = useRef(0); useEffect(() => () => clearTimeout(t.current), []); return [s, (k, fn) => { if (s === k) { if (performance.now() - at.current < 700) return; clearTimeout(t.current); set(''); fn() } else { set(k); at.current = performance.now(); clearTimeout(t.current); t.current = setTimeout(() => set(''), 4000) } }] }
const area = 'field block w-full px-4 py-3.5 outline-none resize-none'

function AreaSheet({ onClose }) {
  const { phone, setP, gps, findMe, gpsState, oops } = useApp()
  return (
    <Sheet title="Where do you start from?" onClose={onClose}>
      {gps ? <Button full variant="outline" icon={<Icon.Locate size={20} />} onClick={() => findMe().then(onClose, e => oops(e, e.message))}>Using your location</Button> : <Bite busy={gpsState === 'busy'} icon={<Icon.Locate />} onClick={() => findMe().then(onClose, e => oops(e, e.message))}>Use my location</Bite>}
      <p className="eyebrow mt-6">{gps ? 'Used when your location is off' : 'Or pick an area'}</p>
      <div className="mt-2.5 flex flex-wrap gap-2">{Object.keys(AREAS).map(a => <Chip key={a} on={phone.area === a} onClick={() => { tick(); setP('area', a); if (!gps) setTimeout(onClose, 160) }}>{a}</Chip>)}</div>
    </Sheet>)
}

function CommentsSheet({ sheet, onClose }) {
  const { uid, me, people, learnPeople, blocks, patch, setSheet, nav, oops } = useApp(), c = sheet.clip, demo = isDemo(c), src = from(c.id, db)
  const [st, setSt] = useState({ s: 'busy', list: [] }), [txt, setTxt] = useState(''), [mine, setMine] = useState([]), [sure, ask] = useSure(), end = useRef(null)
  const get = async () => { try { const l = await src.getComments(c.id); await learnPeople(l.map(x => x.user_id)).catch(() => {}); setSt({ s: 'ok', list: l }); return true } catch { setSt(o => ({ s: o.list.length ? 'ok' : 'error', list: o.list })); return false } }
  useEffect(() => { get(); return demo ? onAnswer(x => { if (x.clip_id === c.id) get().then(() => end.current?.scrollIntoView({ block: 'nearest' })) }) : undefined }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const bump = n => demo || patch('feed', l => l && l.map(x => (x.id === c.id ? { ...x, comments: Math.max(0, x.comments + n) } : x)))
  const post = async (body, k) => {
    const v = (body ?? txt).trim(); if (!v) return; const id = k || Date.now(); buzz(6)
    if (!k) setTxt(''); setMine(l => (k ? l.map(x => (x.id === k ? { ...x, bad: false } : x)) : [...l, { id, body: v }]))
    try { await src.addComment(uid, c.id, v); bump(1); await get(); setMine(l => l.filter(x => x.id !== id)); end.current?.scrollIntoView({ block: 'nearest' }) } catch (e) { setMine(l => l.map(x => (x.id === id ? { ...x, bad: true } : x))); oops(e, 'Your comment did not go through.') }
  }
  const del = async id => { try { await src.deleteComment(id); bump(-1); get() } catch (e) { oops(e, 'Could not delete that comment.') } }
  const list = st.list.filter(x => !blocks[x.user_id]), own = x => x.mine || (!!uid && x.user_id === uid)
  return (
    <Sheet title="Comments" onClose={onClose}>
      {st.s === 'busy' && <div className="-mx-5"><RowBones n={3} /></div>}{st.s === 'error' && <Failed className="!px-0" text="Comments could not load." onRetry={get} />}
      {st.s === 'ok' && !list.length && !mine.length && <p className="pt-3 pb-8 human text-say2 text-soft">Nobody has said anything yet.</p>}
      <ul className="space-y-5 pb-5" data-testid="comments">
        {list.map(x => { const w = people[x.user_id], mineToo = own(x), tag = isDemo(x) && <DemoTag onClick={() => setSheet({ type: 'demo' })} />; return <li key={x.id} className="flex gap-3">{mineToo ? <span className="shrink-0 w-11 h-11 -m-0.5 grid place-items-center"><Face p={me || { id: 'you', name: 'You' }} size={40} /></span> : <button type="button" onClick={() => w && nav(`/u/${w.username}`)} aria-label={`Open ${w?.name || 'profile'}`} className="shrink-0 w-11 h-11 -m-0.5 grid place-items-center"><Face p={w} size={40} /></button>}<div className="flex-1 min-w-0"><p className="flex items-center gap-2 text-cap font-bold">{mineToo ? 'You' : w?.name || 'Someone'}{tag || <span className="font-semibold text-muted">{ago(Date.parse(x.created_at))}</span>}</p><p className="mt-0.5 text-[16px] leading-[22px] [overflow-wrap:anywhere]">{x.body}</p></div>
          {mineToo ? <button type="button" onClick={() => ask(x.id, () => del(x.id))} className="h-11 min-w-11 px-1 text-cap font-semibold text-muted shrink-0">{sure === x.id ? 'Tap again' : 'Delete'}</button> : !isDemo(x) && <IconButton variant="plain" label="Report this comment" className="-mr-2 text-muted" onClick={() => setSheet({ type: 'report', target: { comment_id: x.id }, what: 'comment' })}><Icon.More size={18} /></IconButton>}</li> })}
        {mine.map(x => <li key={x.id} className="flex gap-3"><span className="w-10 shrink-0 opacity-50"><Face p={me || { id: 'you', name: 'You' }} size={40} /></span><div className="flex-1 min-w-0"><p className="text-[16px] leading-[22px] text-muted [overflow-wrap:anywhere]">{x.body}</p>{x.bad && <Button variant="text" onClick={() => post(x.body, x.id)}>Not sent. Try again</Button>}</div></li>)}
      </ul><span ref={end} />
      <form className="sticky bottom-0 -mx-5 px-5 pt-3 pb-1 bg-surface border-t border-hair flex items-center gap-2.5" onSubmit={e => { e.preventDefault(); post() }}>
        <input value={txt} onChange={e => setTxt(e.target.value)} maxLength={200} aria-label="Write a comment" placeholder="Say something" enterKeyHint="send" className="field flex-1 min-w-0 !min-h-[48px] px-4 outline-none" />
        <button type="submit" aria-disabled={!txt.trim()} aria-label="Post comment" className={`w-12 h-12 rounded-full grid place-items-center shrink-0 ${txt.trim() ? 'bg-ink text-white' : 'bg-raised text-muted'}`}><Icon.Arrow size={22} className="-rotate-90" /></button></form>
    </Sheet>)
}

// Hold a clip (or tap the three dots): what you can do with it. From a grid it also plays here.
function ClipSheet({ sheet, onClose }) {
  const { uid, feed, demo, setSheet, nav, openPlace, removeClip, setBlock, likes, toggleLike } = useApp(), made = isDemo(sheet.clip), c = (made ? [...demo.mine, ...demo.clips] : feed || []).find(x => x.id === sheet.clip.id) || sheet.clip, p = sheet.place || byDbId(c.place_id), own = made ? !!c.mine : !!uid && c.user_id === uid, [sure, ask] = useSure(), [bad, setBad] = useState(false)
  return (
    <Sheet title={p?.name || 'Clip'} onClose={onClose}>
      {sheet.play && <div className="relative mx-auto h-[min(50dvh,440px)] aspect-[9/14] max-w-full rounded-lg overflow-hidden bg-raised">{coverUrl(c) && <img src={coverUrl(c)} alt={c.dish || ''} className="absolute inset-0 w-full h-full object-cover" />}{c.kind === 'video' && !bad && <video src={mediaUrl(c)} poster={coverUrl(c) || undefined} autoPlay loop playsInline muted ref={el => { if (el) { el.muted = false; el.play().catch(() => { el.muted = true; el.play().catch(() => {}) }) } }} onError={() => setBad(true)} className="absolute inset-0 w-full h-full object-cover" />}{bad && <p className="absolute inset-x-3 bottom-3 text-center text-cap font-semibold bg-ink text-white rounded-md p-2.5">This phone cannot play this clip.</p>}</div>}
      {(c.dish || c.caption) && <div className={sheet.play ? 'mt-4' : ''}>{c.dish && <p className="human text-say2">{c.dish}</p>}{c.caption && <p className="mt-1 text-ui text-soft [overflow-wrap:anywhere]">{c.caption}</p>}</div>}
      <div className="mt-3 lines">
        <Row icon={x => <Icon.Heart {...x} on={!!likes[c.id]} />} onClick={() => toggleLike(c)}>{likes[c.id] ? 'Liked' : 'Like'}{c.likes > 0 ? `, ${c.likes}` : ''}</Row>
        <Row icon={Icon.Chat} onClick={() => setSheet({ type: 'comments', clip: c })}>Comments{c.comments > 0 ? `, ${c.comments}` : ''}</Row>
        {p && <Row icon={Icon.Share} onClick={() => setSheet({ type: 'share', place: p, clip: c })}>Send to a friend</Row>}
        {p && <Row icon={Icon.Pin} onClick={() => { onClose(); openPlace(p) }}>Open {p.name}</Row>}
        {!c.anon && !(made && own) && <Row icon={Icon.You} onClick={() => nav(`/u/${c.author.username}`)}>Filmed by {own ? 'you' : c.author.name}</Row>}
        {made && <Row icon={Ask} onClick={() => setSheet({ type: 'demo' })}>About this demo</Row>}
        {own ? <Row icon={Bin} danger onClick={() => ask('del', async () => { if (await removeClip(c)) onClose() })}>{sure === 'del' ? (made ? 'Tap again to delete it' : 'Tap again to delete it for everyone') : 'Delete clip'}</Row> : !made && <>
          <Row icon={Flag} onClick={() => setSheet({ type: 'report', target: { clip_id: c.id }, what: 'clip' })}>Report clip</Row>
          {!c.anon && <Row icon={Ban} danger onClick={() => ask('block', async () => { if (await setBlock(c.author, true)) onClose() })}>{sure === 'block' ? `Tap again to block ${c.author.name}` : `Block ${c.author.name}`}</Row>}</>}
      </div>
    </Sheet>)
}
function PersonSheet({ sheet, onClose }) {
  const { blocks, setBlock, setSheet } = useApp(), p = sheet.person, on = !!blocks[p.id], [sure, ask] = useSure()
  return <Sheet title={p.name} onClose={onClose}><div className="lines"><Row icon={Flag} onClick={() => setSheet({ type: 'report', target: { reported_user: p.id }, what: 'person' })}>Report {p.name}</Row><Row icon={Ban} danger={!on} onClick={() => (on ? setBlock(p, false).then(onClose) : ask('b', async () => { if (await setBlock(p, true)) onClose() }))}>{on ? `Unblock ${p.name}` : sure === 'b' ? 'Tap again to block. You will not see each other.' : `Block ${p.name}`}</Row></div></Sheet>
}
const REASONS = ['Rude or hateful', 'Not from this place', 'Shows someone who did not agree', 'Sexual or violent', 'Spam', 'Someone could be in danger']
function ReportSheet({ sheet, onClose }) {
  const { uid, say, oops } = useApp(), [busy, setBusy] = useState('')
  const send = async r => { setBusy(r); try { await db.report({ user_id: uid, reason: r, ...sheet.target }); say('Thank you. We will look at it.'); onClose() } catch (e) { if (e.code === '23505') { say('You already reported this'); onClose() } else oops(e, 'Your report did not go through.') } finally { setBusy('') } }
  return <Sheet title={`Report this ${sheet.what}`} onClose={onClose}><p className="text-ui text-soft">They will not know it was you.</p><div className="mt-2 lines">{REASONS.map(r => <button key={r} type="button" disabled={!!busy} onClick={() => send(r)} className="row-press w-full min-h-14 flex items-center justify-between text-left text-[16px] font-bold">{r}{busy === r ? <Dots /> : <Icon.ChevronRight size={18} className="text-muted" />}</button>)}</div></Sheet>
}

const KINDS = [['food', 'Food'], ['cafes', 'Coffee or sweets'], ['bars', 'Bar']]
// A real place the map does not know yet. You are standing in it, so the phone's position is the place's position.
function AddPlaceSheet({ sheet, onClose }) {
  const { uid, findMe, touch, oops } = useApp(), [name, setName] = useState(''), [kind, setKind] = useState('food'), [street, setStreet] = useState(''), [busy, setBusy] = useState(false)
  const [err, setErr] = useState({})
  const add = async () => {
    if (busy) return; if (name.trim().length < 2) { setErr({ name: 'Type the name on the sign.' }); return }
    setBusy(true); setErr({})
    try {
      const g = await findMe({ fresh: true }).catch(() => null)
      if (!g || g.accuracy > 100) { setErr({ all: 'Your phone is not sure where you are. Step outside or near a window and try again.' }); return }
      const p = put(await db.addPlace(uid, { name: name.trim(), kind, cuisine: KINDS.find(k => k[0] === kind)[1], ...(street.trim() && { street: street.trim() }), lat: g.lat, lng: g.lng })); touch(); onClose(); sheet.onAdd(p)
    } catch (e) { oops(e, 'The place was not added.') } finally { setBusy(false) }
  }
  return (
    <Sheet title="Add this place" cut="tomato" onClose={onClose}>
      <p className="text-ui text-soft">Only if you are there right now. We put it where you are standing.</p>
      <div className="mt-5 space-y-4"><Field label="Name on the sign" value={name} onChange={e => { setName(e.target.value); setErr({}) }} error={err.name} maxLength={80} autoCapitalize="words" /><Field label="Street (optional)" value={street} onChange={e => setStreet(e.target.value)} maxLength={80} autoCapitalize="words" /></div>
      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="What kind of place">{KINDS.map(([k, t]) => <Chip key={k} on={kind === k} onClick={() => { tick(); setKind(k) }}>{t}</Chip>)}</div>
      {err.all && <p role="alert" className="mt-4 rounded-md bg-raised px-4 py-3 text-ui font-semibold">{err.all}</p>}
      <Bite className="mt-6" busy={busy} icon={<Icon.Here />} onClick={add}>Add it and check in</Bite>
    </Sheet>)
}

function ShareSheet({ sheet, onClose }) {
  const { uid, follows, people, demo, demoFriends, isFriend, blocks, say, oops, go, ensure, refresh } = useApp(), p = sheet.place, made = isDemo(p), [note, setNote] = useState(sheet.note || ''), [st, setSt] = useState({}), url = shareUrl('/place/' + p.key)
  const friends = made ? (demoFriends ? Object.values(demo.people).filter(f => isFriend(f.id)) : []) : follows.filter(f => f.follower === uid && isFriend(f.followee) && !blocks[f.followee]).map(f => people[f.followee]).filter(Boolean)
  const send = async f => { if (st[f.id]) return; setSt(o => ({ ...o, [f.id]: 'busy' })); buzz(6); try { const id = made ? p.id : await ensure(p); await from(f.id, db).send({ from_id: uid, to_id: f.id, place_id: id, ...(sheet.clip && { clip_id: sheet.clip.id }), ...(note.trim() && { note: note.trim() }) }); setSt(o => ({ ...o, [f.id]: 'ok' })); success(); if (!made) refresh(true) } catch (e) { setSt(o => ({ ...o, [f.id]: null })); oops(e, `It did not reach ${f.name}.`) } }
  const link = async () => { try { if (navigator.share) await navigator.share({ title: p.name, text: `${p.name}${p.street ? `, ${p.street}` : ''}`, url }); else { await navigator.clipboard.writeText(url); say('Link copied') } } catch { /* closed */ } }
  return (
    <Sheet title={`Send ${p.name}`} cut={cutOf(p).id} onClose={onClose}>
      {friends.length ? <><Field label="Add a note" value={note} onChange={e => setNote(e.target.value)} maxLength={100} placeholder="Tonight?" autoCapitalize="sentences" />
        <ul className="mt-3 lines">{friends.map(f => <li key={f.id} className="min-h-[72px] flex items-center gap-4"><Face p={f} size={46} /><Who p={f} className="flex-1 text-t4 font-bold" /><Button size="md" variant={st[f.id] === 'ok' ? 'outline' : 'primary'} disabled={!!st[f.id]} onClick={() => send(f)} className="min-w-[84px]">{st[f.id] === 'busy' ? <Dots /> : st[f.id] === 'ok' ? 'Sent' : 'Send'}</Button></li>)}</ul></>
        : made ? <p className="text-ui text-soft">Follow Dev back on Friends, and you can practise sending him places.</p>
        : <><p className="text-ui text-soft">Friends are people you follow who follow you back. You have none here yet.</p><Button size="md" variant="outline" className="mt-4" onClick={() => { onClose(); go('friends') }}>Find a friend</Button></>}
      {url && (friends.length ? <div className="mt-1 border-t border-hair"><Row icon={Chain} onClick={link}>Share a link instead</Row></div> : <Bite className="mt-5" icon={<Chain size={24} />} onClick={link}>Share a link instead</Bite>)}
    </Sheet>)
}

const WORDS = ['Tap to rate', 'Bad', 'Not great', 'Good', 'Great', 'Loved it']
function ReviewSheet({ sheet, onClose }) {
  const { uid, visited, nav, say, rate, myRating, doCheckIn, clearCheck } = useApp(), p = sheet.place, old = myRating(p) || sheet.mine, [stars, setStars] = useState(old?.stars || 0), [body, setBody] = useState(old?.body || ''), [busy, setBusy] = useState(false), [miss, setMiss] = useState(false), c = useCheck(p)
  useEffect(() => clearCheck, []) // eslint-disable-line react-hooks/exhaustive-deps
  if (!visited(p)) return <Sheet title={`Rate ${p.name}`} cut={cutOf(p).id} onClose={onClose}><p className="text-body">Ratings only come from people who were there. Check in at {p.name} first.</p><CheckNote check={c.stop} onSignIn={() => nav('/signin')} className="mt-4" /><Bite className="mt-5" icon={<Icon.Here />} busy={c.busy} sub={c.say || undefined} onClick={() => doCheckIn(p)}>Check in</Bite></Sheet>
  const post = async () => { if (busy) return; if (!stars) { setMiss(true); return } setBusy(true); const r = await rate(p, stars, body); if (!r) { setBusy(false); return } success(); if (!old) say('Your rating is up'); onClose() }
  return (
    <Sheet title={`Rate ${p.name}`} cut={cutOf(p).id} onClose={onClose}>
      <RatingInput value={stars} onChange={n => { setStars(n); setMiss(false); tick() }} />
      <p className="mt-1 text-center human text-say2" aria-live="polite">{miss ? 'Tap a star first' : WORDS[stars]}</p>
      <textarea value={body} onChange={e => setBody(e.target.value)} maxLength={500} rows={3} aria-label="Your review" placeholder="What did you get, and how was it? (optional)" className={`${area} mt-4`} />
      <Bite className="mt-4" busy={busy} icon={<Icon.Check />} onClick={post}>{old ? 'Save' : 'Post'}</Bite>
      <p className="mt-2.5 text-mini font-semibold text-muted">{isDemo(p) || !uid ? 'Only you will see this. It stays on this phone.' : 'It shows people you were at this place, and when.'}</p>
    </Sheet>)
}

export { cleanUser }
function EditProfileSheet({ onClose }) {
  const { me, uid, patch, say, refresh } = useApp(), [name, setName] = useState(me?.name || ''), [user, setUser] = useState(me?.username || ''), [bad, setBad] = useState({}), [pic, setPic] = useState(null), [gone, setGone] = useState(false), [busy, setBusy] = useState(false), [err, setErr] = useState(''), file = useRef(null)
  useEffect(() => () => { if (pic) URL.revokeObjectURL(pic.url) }, [pic])
  if (!me) return null
  const pick = async e => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; try { const blob = await photoBlob(f, 480, true); setPic({ blob, url: URL.createObjectURL(blob) }); setGone(false); setErr('') } catch (x) { setErr(x.message) } }
  const save = async () => {
    if (busy) return; const u = user === me.username ? '' : usernameProblem(user); if (!name.trim() || u) { setBad({ name: !name.trim() && 'Add your name.', user: u }); return }
    setBusy(true); setErr('')
    try {
      const next = { name: name.trim(), username: user, photo_path: gone ? null : me.photo_path }
      if (pic) { next.photo_path = `${uid}/${crypto.randomUUID()}.jpg`; await db.uploadFile('avatars', next.photo_path, pic.blob, 'image/jpeg') }
      await db.updateMe(uid, next); if (me.photo_path && me.photo_path !== next.photo_path) db.removeFile('avatars', me.photo_path)
      patch('me', o => ({ ...o, ...next })); patch('people', o => ({ ...o, [uid]: { ...me, ...next } })); success(); say('Profile saved'); refresh(true); onClose()
    } catch (e) { if (e.code === '23505') setBad({ user: `@${user} is taken. Try another one.` }); else setErr(db.why(e, 'Your profile was not saved.')); setBusy(false) }
  }
  const shown = pic ? null : gone ? { ...me, photo_path: null } : me
  return (
    <Sheet title="Edit profile" onClose={onClose}>
      <div className="flex flex-col items-center"><button type="button" onClick={() => file.current.click()} className="relative rounded-full" aria-label="Choose a photo">{pic ? <img src={pic.url} alt="" className="w-24 h-24 rounded-full object-cover" /> : <Face p={shown} size={96} />}<span className="absolute -bottom-0.5 -right-0.5 w-9 h-9 rounded-full bg-ink text-white grid place-items-center ring-4 ring-surface"><Icon.Camera size={19} /></span></button><input ref={file} type="file" accept="image/*" className="hidden" onChange={pick} aria-label="Profile photo file" />{(pic || (me.photo_path && !gone)) && <button type="button" onClick={() => { setPic(null); setGone(true) }} className="btn-text mt-1">Remove photo</button>}</div>
      <div className="mt-5 space-y-4"><Field label="Name" value={name} onChange={e => { setName(e.target.value); setBad({}) }} error={bad.name} maxLength={30} autoComplete="name" /><Field label="Username" hint="Other members see this. Do not use your email." value={user} onChange={e => { setUser(cleanUser(e.target.value)); setBad({}) }} error={bad.user} autoCapitalize="none" autoCorrect="off" spellCheck={false} /></div>
      {err && <p role="alert" className="mt-4 text-ui font-semibold text-danger">{err}</p>}
      <Bite className="mt-6" busy={busy} icon={<Icon.Check />} onClick={save}>Save</Bite>
    </Sheet>)
}

const Link = ({ children, onClick, note }) => <button type="button" onClick={onClick} className="row-press w-full min-h-14 flex items-center gap-3 text-left"><span className="flex-1 text-[16px] font-bold">{children}</span>{note && <span className="text-cap font-semibold text-muted">{note}</span>}<Icon.ChevronRight size={18} className="text-muted" /></button>
const Group = ({ t, children }) => <section className="mt-7 first:mt-1"><h4 className="text-cap font-semibold text-muted">{t}</h4><div className="mt-1 lines">{children}</div></section>
function SettingsSheet({ onClose }) {
  const { phone, setP, setSheet, nav, signOut, blocks, people, setBlock, oops, me, guest, demo, gps } = useApp(), [sure, ask] = useSure(), [busy, setBusy] = useState(''), list = Object.keys(blocks).filter(b => blocks[b])
  const kill = async () => { setBusy('kill'); try { await db.deleteAccount(); await wipe(); await wipeDemo(); await signOut(true) } catch (e) { oops(e, 'Your account was not deleted. Try again.'); setBusy('') } }
  return (
    <Sheet title="Settings" onClose={onClose}>
      {me?.is_admin && <Group t="Owner"><Link onClick={() => nav('/owner')}>Your desk</Link></Group>}
      <Group t="Account">{guest ? <><Link onClick={() => nav('/join')}>Join</Link><Link onClick={() => nav('/signin')}>I have an account</Link></> : <Link onClick={() => setSheet({ type: 'editprofile' })}>Edit profile</Link>}</Group>
      <Group t="This phone"><Link note={gps ? 'Your location' : phone.area} onClick={() => setSheet({ type: 'area' })}>Where you start from</Link><Switch label="App sounds" hint="The check-in chime and small taps" on={phone.fxSound} onChange={v => setP('fxSound', v)} />{demo.on && <Switch label="Show demo" hint="Made-up people and places to try things on" on={!demo.hidden} onChange={v => (v ? show() : hide())} />}</Group>
      <Group t="ScrollBite">{!guest && <Link onClick={() => setSheet({ type: 'feedback', screen: 'settings' })}>Send feedback</Link>}<Link onClick={() => nav('/privacy')}>What we keep, and why</Link></Group>
      {list.length > 0 && <Group t="Blocked">{list.map(id => people[id] && <div key={id} className="min-h-[64px] flex items-center gap-3"><Face p={people[id]} size={40} /><span className="flex-1 min-w-0 text-[16px] font-bold truncate">{people[id].name}</span><Button size="md" variant="outline" onClick={() => setBlock(people[id], false)}>Unblock</Button></div>)}</Group>}
      {me?.is_admin && <p className="mt-6 text-cap font-semibold text-muted">You are an admin: you can check in from anywhere, and those check-ins are marked as tests.</p>}
      {!guest && <><Button full variant="outline" className="mt-8" onClick={signOut}>Sign out</Button>
        <div className="mt-2 text-center"><Button variant="danger" busy={!!busy} onClick={() => busy || ask('kill', kill)}>{sure === 'kill' ? 'Tap again. This deletes everything you posted, for good.' : 'Delete my account'}</Button></div></>}
    </Sheet>)
}
function FeedbackSheet({ sheet, onClose }) {
  const { uid, route, say, oops } = useApp(), [t, setT] = useState(sheet.start || ''), [busy, setBusy] = useState(false), [miss, setMiss] = useState(false)
  const send = async () => { if (busy) return; if (t.trim().length < 3) { setMiss(true); return } setBusy(true); try { await db.feedback(uid, t.trim(), sheet.screen || route.path); success(); say('Sent. Thank you.'); onClose() } catch (e) { oops(e, 'Your message did not go through.'); setBusy(false) } }
  return <Sheet title="Send feedback" onClose={onClose}><p className="text-ui text-soft">What broke, what felt slow, what you wish it did. Rafael reads all of it.</p><textarea value={t} onChange={e => { setT(e.target.value); setMiss(false) }} rows={5} maxLength={1000} aria-label="Your feedback" aria-invalid={miss || undefined} className={`${area} mt-4`} />{miss && <p role="alert" className="mt-2 text-ui font-semibold text-danger">Write a few words first.</p>}<Bite className="mt-4" busy={busy} onClick={send}>Send</Bite></Sheet>
}
const PostPlaceSheet = ({ sheet, onClose }) => <Sheet title="Which place?" onClose={onClose}><div className="lines">{sheet.places.map(p => <button key={p.key} type="button" onClick={() => { dispatchEvent(new CustomEvent('sb:postplace', { detail: p.key })); onClose() }} className="row-press w-full min-h-[72px] flex items-center gap-4 text-left"><FoodTile place={p} size={48} /><span className="flex-1 min-w-0 text-t4 font-bold line-clamp-2">{p.name}</span>{sheet.at === p.key && <Icon.Check size={20} />}</button>)}</div></Sheet>

// Shown when a guest taps something that needs an account. Says exactly what for, and what it takes.
function GateSheet({ sheet, onClose }) {
  const { nav } = useApp(), [code] = useState(savedInvite)
  return (
    <Sheet title={`Join to ${sheet.why}`} cut="sushi" onClose={onClose}>
      <p className="text-body mb-5">{code ? 'Free, about a minute. You can keep looking around without it.' : 'You need an invite to join. Looking around is free.'}</p>
      {code ? <Bite onClick={() => nav('/join')}>Join</Bite> : <CodeEntry onPlate onCode={() => nav('/join')} />}
      <div className="mt-2 flex flex-wrap justify-center gap-x-7"><Button variant="text" onClick={onClose}>Keep looking</Button><Button variant="text" onClick={() => nav('/signin')}>I have an account</Button></div>
    </Sheet>)
}
const ALL = { area: AreaSheet, comments: CommentsSheet, clip: ClipSheet, person: PersonSheet, report: ReportSheet, share: ShareSheet, review: ReviewSheet, editprofile: EditProfileSheet, settings: SettingsSheet, feedback: FeedbackSheet, addplace: AddPlaceSheet, postplace: PostPlaceSheet, install: InstallSheet, gate: GateSheet, demo: DemoSheet }
export default function Sheets() {
  const { sheet, setSheet } = useApp(); useInstallOnce(); if (!sheet) return null; const C = ALL[sheet.type]
  return C ? <C key={sheet.type} sheet={sheet} onClose={() => setSheet(null)} /> : null
}
