// Owner.jsx — Rafael's page (/owner): how the test is going, reports to decide on, feedback, people, invite links.
// The server checks is_admin on every call; this screen only asks.
import { useCallback, useEffect, useState } from 'react'
import { useApp } from './store'
import * as db from './db'
import { useSure } from './Sheets'
import { Button, BackBtn, Dots, Face, Failed, RowBones, Seg, useCopy, ago } from './ui'

const link = p => `${location.origin}${(import.meta.env.BASE_URL || '/').startsWith('.') ? (/\.github\.io$/.test(location.hostname) ? '/' + location.pathname.split('/')[1] + '/' : '/') : import.meta.env.BASE_URL}${p}`
const Num = ({ n, t }) => <div className="rounded-lg bg-surface p-4"><p className="display text-t1 tabular">{n}</p><p className="mt-1 text-cap text-soft">{t}</p></div>
const None = ({ children }) => <p className="px-5 py-6 text-ui text-soft">{children}</p>
const Card = ({ children, ...p }) => <li className="mx-5 mt-3 rounded-lg bg-surface p-4" {...p}>{children}</li>

// A link you can send: the phone's share sheet where there is one, else copy.
function LinkBox({ url, text }) {
  const copy = useCopy(), send = async () => { if (navigator.share) { try { await navigator.share({ text, url }); return } catch (e) { if (e.name === 'AbortError') return } } copy(url, 'Link copied') }
  return <div className="mt-3 fade-up"><p data-testid="link" className="rounded-md bg-bg p-3 text-cap font-semibold [overflow-wrap:anywhere] select-text">{url}</p><Button size="md" className="mt-2" onClick={send}>Send link</Button></div>
}

export default function Owner() {
  const { me, back, oops, say, refresh } = useApp(), [d, setD] = useState(null), [bad, setBad] = useState(false), [t, setT] = useState('home'), [busy, setBusy] = useState(''), [sure, ask] = useSure(), [made, setMade] = useState({}), [label, setLabel] = useState('')
  const load = useCallback(() => { setBad(false); return db.ownerDesk().then(setD, () => setBad(true)) }, []); useEffect(() => { if (me?.is_admin) load() }, [me?.is_admin, load])
  const run = async (key, f, done) => { setBusy(key); try { await f(); await load(); if (done) say(done); refresh() } catch (e) { oops(e, 'That did not go through. Nothing changed.') } finally { setBusy('') } }
  const act = (what, r, done) => run(what + r.id, () => db.ownerAct(what, r.kind, r.id), done)
  const reset = async p => { setBusy('r' + p.id); try { const x = await db.resetLink(p.id); if (!x?.ok) throw new Error('no'); setMade(m => ({ ...m, [p.id]: link('reset/' + x.token) })) } catch (e) { oops(e, 'No link was made. Try again.') } finally { setBusy('') } }
  const s = d?.stats
  return (
    <div className="min-h-full max-w-[640px] mx-auto pb-14" data-testid="owner">
      <div className="sticky top-0 z-10 bg-bg h-[calc(52px+env(safe-area-inset-top))] pt-[env(safe-area-inset-top)] px-1.5 flex items-center"><BackBtn onClick={back} /></div>
      <h1 className="display text-t1 px-5">Your desk</h1>
      {me && !me.is_admin ? <None>This page is only for the owner.</None> : bad ? <Failed text="Your desk could not load." onRetry={load} /> : !d ? <div className="mt-5"><RowBones n={4} /></div> : <>
        <div className="mt-4"><Seg tabs={[['home', 'Test'], ['reports', d.reports.length ? `Reports ${d.reports.length}` : 'Reports'], ['people', 'People'], ['invites', 'Invites']]} value={t} onChange={setT} /></div>
        <div key={t} className="fade-up">
          {t === 'home' && <>
            <div className="px-5 mt-4 grid grid-cols-2 gap-3"><Num n={s.members} t="people joined" /><Num n={s.active7} t="opened it this week" /><Num n={s.back} t="came back another day" /><Num n={s.went} t="went to a place and checked in" /><Num n={s.checkins} t="check-ins" /><Num n={s.clips} t="clips posted" /></div>
            <p className="px-5 mt-3 text-cap text-muted">You are not counted. People who only look around without joining are not counted either.</p>
            <h2 className="px-5 mt-7 text-t4 font-extrabold semiwide">What they told you</h2>
            {d.feedback.length ? <ul>{d.feedback.map(f => <Card key={f.id}><p className="text-ui [overflow-wrap:anywhere] whitespace-pre-wrap">{f.body}</p><p className="mt-1.5 text-cap text-muted">@{f.username}, {ago(Date.parse(f.created_at))}</p></Card>)}</ul> : <None>Nothing yet. It lands here when someone uses Send feedback in Settings.</None>}
          </>}
          {t === 'reports' && (d.reports.length ? <ul>{d.reports.map(r => (
            <Card key={r.kind + r.id} data-testid="report">
              <div className="flex gap-3">{r.media_path && (r.media === 'video' ? <video src={db.fileUrl('clips', r.media_path)} poster={db.fileUrl('clips', r.poster_path) || undefined} controls playsInline preload="none" className="w-28 aspect-[3/4] object-cover rounded-md shrink-0" /> : <img src={db.fileUrl('clips', r.media_path)} alt="" className="w-28 aspect-[3/4] object-cover rounded-md shrink-0" />)}
                <div className="min-w-0"><p className="text-ui font-bold">{r.kind === 'person' ? `@${r.username}` : `A ${r.kind === 'review' ? 'rating' : r.kind} by @${r.username}`}</p>{r.body && <p className="mt-1 text-ui text-soft [overflow-wrap:anywhere]">{r.body}</p>}<p className="mt-1.5 text-cap font-semibold text-danger">{r.reasons.join(', ')}</p><p className="mt-1 text-cap text-muted">{r.n === 1 ? '1 person' : `${r.n} people`}, {ago(Date.parse(r.last))}{r.hidden ? '. Hidden for now.' : ''}</p></div></div>
              <div className="mt-3 flex flex-wrap gap-2">{r.kind !== 'person' && <Button size="md" disabled={!!busy} onClick={() => act('hide', r, 'Taken down')}>{busy === 'hide' + r.id ? <Dots /> : 'Take it down'}</Button>}<Button size="md" variant="outline" disabled={!!busy} onClick={() => act('keep', r, 'Report closed')}>{r.kind === 'person' ? 'Do nothing' : 'Keep it'}</Button>
                {!r.by_owner && <Button size="md" variant="outline" disabled={!!busy} onClick={() => ask('b' + r.id, () => run('b' + r.id, async () => { if (r.kind !== 'person') await db.ownerAct('hide', r.kind, r.id); await db.ownerAct('ban', 'person', r.author) }, `@${r.username} is out`))}>{sure === 'b' + r.id ? 'Tap again to remove them' : 'Remove person'}</Button>}</div>
            </Card>))}</ul> : <None>No reports waiting. A clip, comment or rating hides by itself once two people report it.</None>)}
          {t === 'people' && <ul>{d.people.map(p => (
            <Card key={p.id} data-testid="member"><div className="flex items-center gap-3"><Face p={p} size={44} /><div className="min-w-0 flex-1"><p className="text-ui font-bold truncate">{p.name}{p.is_admin ? ' (owner)' : ''}</p><p className="text-cap text-muted">@{p.username}. {p.checkins} check-ins, {p.clips} clips{p.seen ? `. Here ${ago(Date.parse(p.seen))}` : ''}{p.banned ? '. Removed' : ''}</p></div></div>
              {!p.is_admin && <div className="mt-3 flex flex-wrap gap-2"><Button size="md" variant="outline" disabled={!!busy} onClick={() => reset(p)}>{busy === 'r' + p.id ? <Dots /> : 'New password link'}</Button><Button size="md" variant="outline" disabled={!!busy} onClick={() => (p.banned ? run('u' + p.id, () => db.ownerAct('unban', 'person', p.id), 'They are back in') : ask('p' + p.id, () => run('p' + p.id, () => db.ownerAct('ban', 'person', p.id), 'Removed')))}>{p.banned ? 'Let back in' : sure === 'p' + p.id ? 'Tap again to remove' : 'Remove'}</Button></div>}
              {made[p.id] && <><p className="mt-3 text-cap text-soft">Send this only to {p.name}, and only if you know it is really them asking. Works once, for 24 hours.</p><LinkBox url={made[p.id]} text="Choose a new ScrollBite password" /></>}
            </Card>))}</ul>}
          {t === 'invites' && <>
            <form className="px-5 mt-4" onSubmit={e => { e.preventDefault(); run('inv', () => db.ownerInvite(label, 50), 'Link ready'); setLabel('') }}><label className="block"><span className="eyebrow">Who is it for?</span><input value={label} onChange={e => setLabel(e.target.value)} maxLength={40} placeholder="Gym, DECA class, cousins" className="field mt-1.5 w-full h-[52px] rounded-md px-4 outline-none font-semibold" /></label><Button full type="submit" className="mt-3" disabled={!!busy}>{busy === 'inv' ? <Dots /> : 'Make a link for 50 people'}</Button></form>
            <ul>{d.invites.map(i => <Card key={i.code} data-testid="invite"><p className="text-ui font-bold">{i.label || 'First testers'}</p><p className="text-cap text-muted">{i.uses} of {i.max_uses} joined{i.active ? '' : '. Turned off'}</p>{i.active && <><LinkBox url={link(`?invite=${i.code}`)} text="Try ScrollBite with me" /><button type="button" className="btn-tertiary !px-0 mt-1" disabled={!!busy} onClick={() => ask(i.code, () => run(i.code, () => db.ownerInviteOff(i.code), 'Turned off'))}>{sure === i.code ? 'Tap again to turn it off' : 'Turn off'}</button></>}</Card>)}</ul>
          </>}
        </div>
      </>}
    </div>)
}
