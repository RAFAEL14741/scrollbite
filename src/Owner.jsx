// Owner.jsx — Rafael's page (/owner): how the test is going, reports to decide on, feedback, people, places, invite links, the demo.
// The server checks is_admin on every call; this screen only asks. Taking things down is final: the files go too.
import { useCallback, useEffect, useState } from 'react'
import { useApp } from './store'
import * as db from './db'
import { inviteUrl, resetUrl } from './invite'
import { useSure } from './sheets/parts'
import { Icon, BackBtn, BigName, Bite, Button, Dots, Face, Failed, Field, FoodTile, RowBones, SearchField, Seg, Switch, useCopy, ago } from './ui'

const Num = ({ n, t }) => <div className="flex items-center gap-4 py-3"><span className="display text-[44px] leading-[46px] tabular w-[84px] shrink-0">{n}</span><span className="text-[16px] font-bold">{t}</span></div>
const None = ({ children }) => <p className="px-5 py-8 human text-say2 text-soft max-w-[360px]">{children}</p>
const Item = ({ children, ...p }) => <li className="mx-5 py-5" {...p}>{children}</li>

// A link you can send: the phone's share sheet where there is one, else copy.
function LinkBox({ url, text }) {
  const copy = useCopy(), send = async () => { if (navigator.share) { try { await navigator.share({ text, url }); return } catch (e) { if (e.name === 'AbortError') return } } copy(url, 'Link copied') }
  return <div className="mt-2 flex items-center gap-3 fade-up"><p data-testid="link" className="flex-1 min-w-0 text-cap font-semibold text-soft [overflow-wrap:anywhere] select-text">{url}</p><Button size="md" icon={<Icon.Share size={18} />} className="shrink-0" onClick={send}>Send</Button></div>
}

export default function Owner() {
  const { me, back, oops, say, refresh, places, touch, demo } = useApp(), [d, setD] = useState(null), [bad, setBad] = useState(false), [t, setT] = useState('home'), [busy, setBusy] = useState(''), [sure, ask] = useSure(), [made, setMade] = useState({}), [label, setLabel] = useState(''), [stuck, setStuck] = useState(null), [q, setQ] = useState(''), [demoOn, setDemoOn] = useState(null)
  const load = useCallback(() => { setBad(false); return db.ownerDesk().then(setD, () => setBad(true)) }, [])
  useEffect(() => { if (me?.is_admin) { load(); db.demoOn().then(setDemoOn) } }, [me?.is_admin, load])
  // again = what to do once more when a file is still on the server
  const run = async (key, f, done, again) => {
    setBusy(key); setStuck(null)
    try { const r = await f(); await load(); if (r && r.files === false) setStuck({ again: again ? () => run(key, again, done, again) : null }); else if (done) say(done); refresh(true); return true } catch (e) { oops(e, 'That did not go through. Nothing changed.'); return false } finally { setBusy('') }
  }
  const reset = async p => { setBusy('r' + p.id); try { const x = await db.resetLink(p.id); if (!x?.ok) throw new Error('no'); setMade(m => ({ ...m, [p.id]: resetUrl(x.token) })) } catch (e) { oops(e, 'No link was made. Try again.') } finally { setBusy('') } }
  const down = r => run('hide' + r.id, () => db.ownerTakeDown(r), 'Taken down', () => db.ownerTakeDown(r)), out = (id, name, o) => run('b' + id, () => db.ownerRemovePerson(id, o), `@${name} is out`, () => db.ownerRemovePerson(id, o))
  const flip = async v => { const old = demoOn; setDemoOn(v); try { await db.ownerDemo(v); say(v ? 'Demo is on for everyone' : 'Demo is off'); refresh(true) } catch (e) { setDemoOn(old); oops(e, 'The switch did not move. The database update may still have to be run.') } }
  const offPlace = async p => { if (await run('x' + p.id, () => db.ownerPlaceOff(p.id), `${p.name} is gone`)) { places.delete(p.key); touch() } }
  const s = d?.stats, B = p => <Button size="md" variant="outline" disabled={!!busy} {...p} />, known = [...places.values()].filter(p => p.id && p.name.toLowerCase().includes(q.trim().toLowerCase())).sort((a, b) => a.name.localeCompare(b.name))
  return (
    <div className="min-h-full max-w-[640px] mx-auto pb-14" data-testid="owner">
      <div className="h-[calc(56px+env(safe-area-inset-top))] pt-[env(safe-area-inset-top)] px-2 flex items-center"><BackBtn onClick={back} /></div>
      <div className="px-5"><BigName name="Your desk" max={54} lines={1} /></div>
      {me && !me.is_admin ? <None>This page is only for the owner.</None> : bad ? <Failed text="Your desk could not load." onRetry={load} /> : !d ? <div className="mt-5"><RowBones n={4} /></div> : <>
        <div className="mt-3 sticky top-0 z-10 bg-bg pt-[env(safe-area-inset-top)] pb-1"><Seg tabs={[['home', 'Test'], ['reports', d.reports.length ? `Reports ${d.reports.length}` : 'Reports'], ['people', 'People'], ['invites', 'Invites'], ['places', 'Places']]} value={t} onChange={setT} /></div>
        {stuck && <div role="alert" data-testid="files-left" className="mx-5 mt-4 rounded-md bg-raised px-4 py-3.5"><p className="text-ui font-bold">Hidden, but a file is still on the server</p><p className="mt-0.5 text-cap font-semibold text-soft">Nobody finds it in the app. Someone who saved its direct link can still open it, until the file is deleted.</p>{stuck.again && <Button size="md" variant="outline" className="mt-3" disabled={!!busy} onClick={stuck.again}>Delete the file again</Button>}</div>}
        <div key={t} className="fade-up">
          {t === 'home' && <>
            <div className="mx-5 mt-3 lines"><Num n={s.went} t="went to a place and checked in" /><Num n={s.back} t="came back another day" /><Num n={s.members} t="people joined" /><Num n={s.active7} t="opened it this week" /><Num n={s.checkins} t="check-ins" /><Num n={s.clips} t="clips posted" /></div>
            <p className="px-5 mt-2 text-cap font-semibold text-muted">You are not counted. People who look around without joining are not counted either.</p>
            <div className="mx-5 mt-8 border-y border-hair py-1.5"><Switch label="Demo for new people" hint={demoOn === null ? 'Not answering yet. It needs the database update.' : 'Off removes it from every phone the next time the app opens.'} on={demoOn ?? demo.on} onChange={flip} /></div>
            <h2 className="px-5 mt-9 display text-t3">What they told you</h2>
            {d.feedback.length ? <ul className="lines">{d.feedback.map(f => <Item key={f.id}><p className="text-[16px] leading-6 [overflow-wrap:anywhere] whitespace-pre-wrap">{f.body}</p><p className="mt-1 text-cap font-semibold text-muted">@{f.username}, {ago(Date.parse(f.created_at))}</p></Item>)}</ul> : <None>Nothing yet. It lands here from Send feedback in Settings.</None>}
          </>}
          {t === 'reports' && (d.reports.length ? <ul className="lines">{d.reports.map(r => (
            <Item key={r.kind + r.id} data-testid="report">
              <div className="flex gap-4">{r.media_path && (r.media === 'video' ? <video src={db.fileUrl('clips', r.media_path)} poster={db.fileUrl('clips', r.poster_path) || undefined} controls playsInline preload="none" className="w-28 aspect-[3/4] object-cover rounded-lg shrink-0" /> : <img src={db.fileUrl('clips', r.media_path)} alt="" className="w-28 aspect-[3/4] object-cover rounded-lg shrink-0" />)}
                <div className="min-w-0"><p className="text-t4 font-bold">{r.kind === 'person' ? `@${r.username}` : `A ${r.kind === 'review' ? 'rating' : r.kind} by @${r.username}`}</p>{r.body && <p className="mt-1 text-ui text-soft [overflow-wrap:anywhere]">{r.body}</p>}<p className="mt-2 text-ui font-bold text-danger">{r.reasons.join(', ')}</p><p className="mt-0.5 text-cap font-semibold text-muted">{r.n === 1 ? '1 person' : `${r.n} people`}, {ago(Date.parse(r.last))}{r.hidden ? '. Hidden for now.' : ''}</p></div></div>
              <div className="mt-4 flex flex-wrap gap-2">{r.kind !== 'person' && <Button size="md" disabled={!!busy} onClick={() => ask('d' + r.id, () => down(r))}>{busy === 'hide' + r.id ? <Dots /> : sure === 'd' + r.id ? 'Tap again, this is final' : 'Take it down'}</Button>}<B onClick={() => run('keep' + r.id, () => db.ownerAct('keep', r.kind, r.id), 'Report closed')}>{r.kind === 'person' ? 'Do nothing' : 'Keep it'}</B>
                {!r.by_owner && <B onClick={() => ask('b' + r.id, () => out(r.author, r.username, { report: r }))}>{busy === 'b' + r.author ? <Dots /> : sure === 'b' + r.id ? 'Tap again to remove them for good' : 'Remove person'}</B>}</div>
              {(r.kind === 'clip' || !r.by_owner) && <p className="mt-2.5 text-cap font-semibold text-muted">{[r.kind === 'clip' && 'Taking it down deletes the file, for good.', !r.by_owner && `Removing @${r.username} deletes their clips and photos.`].filter(Boolean).join(' ')}</p>}
            </Item>))}</ul> : <None>No reports waiting. A clip, comment or rating hides by itself once two people report it.</None>)}
          {t === 'people' && <ul className="lines">{d.people.map(p => (
            <Item key={p.id} data-testid="member"><div className="flex items-center gap-4"><Face p={p} size={48} /><div className="min-w-0 flex-1"><p className="text-t4 font-bold truncate">{p.name}{p.is_admin ? ' (owner)' : ''}</p><p className="mt-0.5 text-cap font-semibold text-muted">@{p.username}. {p.checkins} check-ins, {p.clips} clips{p.seen ? `. Here ${ago(Date.parse(p.seen))}` : ''}{p.banned ? '. Removed' : ''}</p></div></div>
              {!p.is_admin && <div className="mt-3 flex flex-wrap gap-2">{!p.banned && <B onClick={() => reset(p)}>{busy === 'r' + p.id ? <Dots /> : 'New password link'}</B>}{p.banned ? <B onClick={() => run('u' + p.id, () => db.ownerAct('unban', 'person', p.id), 'They are back in')}>Let back in</B> : <B onClick={() => ask('p' + p.id, () => out(p.id, p.username, { clips: p.clips, photo: p.photo_path }))}>{busy === 'b' + p.id ? <Dots /> : sure === 'p' + p.id ? 'Tap again. Their clips and photos are deleted for good' : 'Remove'}</B>}</div>}
              {made[p.id] && <div className="mt-3"><p className="text-cap font-semibold text-soft">Send this only to {p.name}, and only if you know it is really them asking. Works once, for 24 hours.</p><LinkBox url={made[p.id]} text="Choose a new ScrollBite password" /></div>}
            </Item>))}</ul>}
          {t === 'places' && <><SearchField className="mx-5 mt-4" value={q} onChange={setQ} label="Find a place" />
            {known.length ? <ul className="mt-2 lines">{known.slice(0, 60).map(p => <Item key={p.key} data-testid="owner-place"><div className="flex items-center gap-4"><FoodTile place={p} size={52} /><div className="min-w-0 flex-1"><p className="text-t4 font-bold line-clamp-2">{p.name}</p><p className="mt-0.5 text-cap font-semibold text-muted truncate">{[p.street, p.osm_id ? 'From the map' : 'Added by a person'].filter(Boolean).join('. ')}</p></div></div><div className="mt-3"><B onClick={() => ask('x' + p.id, () => offPlace(p))}>{busy === 'x' + p.id ? <Dots /> : sure === 'x' + p.id ? 'Tap again. Clips, ratings and check-ins there go too' : 'Remove place'}</B></div></Item>)}</ul> : <None>{q ? 'No place by that name.' : 'No place has been used yet.'}</None>}</>}
          {t === 'invites' && <>
            <form className="px-5 mt-5" onSubmit={async e => { e.preventDefault(); if (await run('inv', () => db.ownerInvite(label), 'Link ready')) setLabel('') }}><Field label="Who is it for?" value={label} onChange={e => setLabel(e.target.value)} maxLength={40} placeholder="Gym, DECA class, cousins" /><Bite type="submit" className="mt-4" busy={busy === 'inv'} icon={<Icon.Plus />}>Make a link for 15 people</Bite></form>
            <ul className="mt-4 lines">{d.invites.map(i => { const url = i.active && inviteUrl(i.code); return <Item key={i.code} data-testid="invite"><p className="flex items-baseline justify-between gap-3"><span className="text-t4 font-bold min-w-0 truncate">{i.label || 'First testers'}</span><span className="text-cap font-semibold text-muted shrink-0">{i.active ? `${i.uses} of ${i.max_uses} joined` : 'Turned off'}</span></p>{url && <LinkBox url={url} text="Try ScrollBite with me" />}{i.active && !url && <p className="mt-1 text-cap font-semibold text-muted">This code is only for you. Do not send it.</p>}{i.active && <Button variant="text" className="mt-1" disabled={!!busy} onClick={() => ask(i.code, () => run(i.code, () => db.ownerInviteOff(i.code), 'Turned off'))}>{sure === i.code ? 'Tap again to turn it off' : 'Turn off'}</Button>}</Item> })}</ul>
          </>}
        </div>
      </>}
    </div>)
}
