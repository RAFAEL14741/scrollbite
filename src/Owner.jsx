// Owner.jsx — Rafael's desk (/owner), for a phone: what needs him first, then how the test is going, then the drawers. The server
// checks is_admin on every call; this screen only asks. Taking things down is final: the files go too.
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { useApp } from './store'
import * as db from './db'
import { flags, ownerFlag, ownerHealth, ownerBirthdayClear } from './db/account'
import { ownerRemovals, ownerRemovalDone, ownerCounts, ownerPlaceGone, REMOVAL_KINDS } from './db/truth'
import { inviteUrl, resetUrl } from './invite'
import { byDbId } from './places'
import { Icon, Bite, Button, Dots, Face, Failed, Field, FoodTile, RowBones, SearchField, Seg, useCopy, ago } from './ui'
import { Quiet, Card, Row, SignFirst, Toggle, Note } from './quiet/parts'
import { switches } from './quiet/state'
import { pushKey } from './db/push'
import { ownerClaims } from './db/desk'
import { ownerSellers } from './db/sellers'

const Shops = lazy(() => import('./quiet/DeskShops'))
const Sellers = lazy(() => import('./quiet/DeskSellers'))
// What has to be true before a switch may go on. [name, what it does when on, what must be true first]
const SWITCH = { push: ['Notifications', 'Phones that said yes can buzz.', 'First: the key is on the server, the sender runs, and your own phone got a test.'], ask: ['Questions to shops', 'Guests can ask shops whose phone passed the test.', 'First: notifications are on, and one shop has done its test.'], chat: ['Friends can write', 'Friends of 13 and older can write to each other.', 'First: a grown-up reads the reports every day. Not you alone.'], sellers: ['Small sellers', 'People without a restaurant can send their papers, and the ones you approved show up.', 'First: the database update has run, and an adult is behind the business.'] }

const None = ({ children }) => <p className="py-9 human text-say2 text-soft max-w-[330px]">{children}</p>
const day = t => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(t)
const hoursLeft = due => Math.round((Date.parse(due) - Date.now()) / 36e5)
const leftWords = h => (h <= 0 ? 'Too late: answer now' : h === 1 ? '1 hour left' : `${h} hours left`)
const TOLD = { gone: 'Closed for good', shut: 'Shut when they got there', wrong: 'Something on the map is wrong' }

// A link you can send: the phone's share sheet where there is one, else copy.
function LinkBox({ url, text }) {
  const copy = useCopy(), send = async () => { if (navigator.share) { try { await navigator.share({ text, url }); return } catch (e) { if (e.name === 'AbortError') return } } copy(url, 'Link copied') }
  return <div className="mt-3 flex items-center gap-3 fade-up"><p data-testid="link" className="flex-1 min-w-0 text-cap font-medium text-soft [overflow-wrap:anywhere] select-text">{url}</p><Button size="md" icon={<Icon.Share size={18} />} className="shrink-0" onClick={send}>Send</Button></div>
}
/** The clip somebody is worried about. Blurred until he wants to see it, plays with one tap, no browser buttons. */
function Look({ r }) {
  const [on, setOn] = useState(false), video = r.media === 'video' || /\.(mp4|mov|m4v)$/i.test(r.media_path || ''), pic = db.fileUrl('clips', r.poster_path || (video ? null : r.media_path))
  return (
    <div className="q-look">{pic && <img src={pic} alt="" data-veil={!on || undefined} />}{on && video && <video src={db.fileUrl('clips', r.media_path)} poster={pic || undefined} autoPlay loop playsInline muted onClick={() => setOn(false)} />}
      {!on && <button type="button" onClick={() => setOn(true)} aria-label={video ? 'Play the clip' : 'Show the picture'}><span>{video ? <Icon.Play size={22} /> : 'Show'}</span></button>}</div>)
}

export default function Owner() {
  const { me, guest, back, oops, say, refresh, places, touch, demo, setSheet } = useApp(), [d, setD] = useState(null), [bad, setBad] = useState(false), [t, setT] = useState('home'), [busy, setBusy] = useState(''), [made, setMade] = useState({}), [label, setLabel] = useState(''), [stuck, setStuck] = useState(null), [q, setQ] = useState('')
  const [sellers, setSellers] = useState([])
  const [demoOn, setDemoOn] = useState(null), [rem, setRem] = useState([]), [num, setNum] = useState(null), [fit, setFit] = useState(null), [sw, setSw] = useState(null), [note, setNote] = useState({}), [who, setWho] = useState(''), [key, setKey] = useState(undefined), [asks, setAsks] = useState(null), [part, setPart] = useState(null) // part: did one of the three below fail? null = not known yet
  const more = useCallback(() => { Promise.all([ownerRemovals().then(setRem), ownerCounts().then(setNum), ownerClaims().then(setAsks), ownerSellers().then(l => setSellers(l || []))].map(p => p.then(() => false, e => e.code !== 'off'))).then(x => setPart(x.includes(true))); ownerHealth().then(setFit); pushKey().then(setKey); flags().then(x => { setSw(x); switches.set(x) }) }, [])
  const got = useRef(false) // a desk is here: what failed stays on screen until an answer came, or it would say 'All quiet' while it still asks
  const load = useCallback(() => { if (!got.current) setBad(false); more(); return db.ownerDesk().then(x => { got.current = true; setD(x); setBad(false) }, () => setBad(true)) }, [more])
  useEffect(() => { if (!me?.is_admin) return undefined; load(); db.demoOn().then(setDemoOn); const f = () => document.hidden || load(); document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f) }, [me?.is_admin, load])
  // again = what to do once more when a file is still on the server
  const run = async (key, f, done, again) => {
    setBusy(key); setStuck(null)
    try { const r = await f(); await load(); if (r && r.files === false) setStuck({ again: again ? () => run(key, again, done, again) : null }); else if (done) say(done); refresh(true); return true } catch (e) { oops(e, 'That did not go through. Nothing changed.'); return false } finally { setBusy('') }
  }
  const sure = (title, text, yes, onYes, no) => setSheet({ type: 'sure', danger: true, title, text, yes, no, onYes })
  const reset = async p => { setBusy('r' + p.id); try { const x = await db.resetLink(p.id); if (!x?.ok) throw new Error('no'); setMade(m => ({ ...m, [p.id]: resetUrl(x.token) })) } catch (e) { oops(e, 'No link was made. Try again.') } finally { setBusy('') } }
  const down = r => sure('Take it down?', r.kind === 'clip' ? 'Everybody stops seeing it and the file is deleted, for good.' : 'Everybody stops seeing it.', 'Take it down', () => run('hide' + r.id, () => db.ownerTakeDown(r), 'Taken down', () => db.ownerTakeDown(r)))
  const out = (id, name, o) => sure(`Remove @${name}?`, 'They cannot come in any more. Their clips, photos and profile picture are deleted, for good.', 'Remove them', () => run('b' + id, () => db.ownerRemovePerson(id, o), `@${name} is out`, () => db.ownerRemovePerson(id, o)))
  const flip = async v => { const old = demoOn; setDemoOn(v); try { await db.ownerDemo(v); say(v ? 'Demo is on for everyone' : 'Demo is off'); refresh(true) } catch (e) { setDemoOn(old); oops(e, 'The switch did not move. The database update may still have to be run.') } }
  const post = v => { const go = async () => { const old = sw; setSw({ ...sw, posting: v }); try { await ownerFlag('posting', v); switches.set({ ...sw, posting: v }); refresh(true); say(v ? 'Posting is open again' : 'Posting is paused for everyone') } catch (e) { setSw(old); oops(e, 'The switch did not move.') } }; if (v) go(); else sure('Stop all posting?', 'Nobody but you can post clips, comments or ratings until you turn it on again. Looking around keeps working.', 'Stop posting', go, 'Leave it on') }
  const turn = (k, v) => {
    const go = async () => { const old = sw; setSw({ ...sw, [k]: v }); try { await ownerFlag(k, v); switches.set({ ...sw, [k]: v }); refresh(true); say(`${SWITCH[k][0]}: ${v ? 'on' : 'off'} for everyone`) } catch (e) { setSw(old); oops(e, 'The switch did not move.') } }
    if (!v) { go(); return } if (k === 'push' && !key) { say('The server has no key yet. Nothing would leave.'); return } if (k === 'ask' && !sw.push) { say('Turn notifications on first. A shop has to hear it.'); return }
    setSheet({ type: 'sure', title: `Turn on ${SWITCH[k][0].toLowerCase()}?`, text: SWITCH[k][2] + ' Is that true today?', yes: 'Yes, turn it on', no: 'Not yet', onYes: go })
  }
  const gone = async (p, v) => { if (await run('x' + p.id, () => ownerPlaceGone(p, v), v ? `${p.name} is off the map` : `${p.name} is back`)) touch() }
  const answer = async r => { const w = (note[r.id] || '').trim(); if (w.length < 3) { say('Write what you did first'); return } await run('m' + r.id, () => ownerRemovalDone(r.id, w), `Number ${r.id} is done`) }
  const tab = t === 'removals' && !rem.length ? 'home' : t // the last one is closed: its tab is gone
  const s = d?.stats, B = p => <Button size="md" variant="outline" disabled={!!busy} {...p} />, known = [...places.values()].filter(p => p.id && !p.seller && p.name.toLowerCase().includes(q.trim().toLowerCase())).sort((a, b) => !!b.gone - !!a.gone || a.name.localeCompare(b.name))
  const told = num?.told || [], today = num?.days?.find(x => x.day === day(Date.now()))?.n || {}, sum = w => (num?.days || []).slice(0, 7).reduce((n, x) => n + (x.n[w] || 0), 0), urgent = rem[0] && hoursLeft(rem[0].due), shopN = (asks?.claims.length || 0) + (asks?.changes.length || 0), sent = sellers.filter(x => x.state === 'sent' || (x.state === 'approved' && x.renew)).sort((a, b) => Date.parse(a.renew?.at || a.sent_at) - Date.parse(b.renew?.at || b.sent_at)), wait = rem.length + (d?.reports.length || 0) + told.length + shopN + sent.length, lap = (rem.length > 0 && tab !== 'removals') || (tab === 'home' && wait > 0)
  const NUM = [['open', 'Opened the app'], ['pick_open', 'Asked Pick'], ['pick_go', 'Went with a pick'], ['go', 'Set off for a place'], ['went', 'Arrived and checked in'], ['join_open', 'Looked at Join']]
  if (guest) return <SignFirst back={back} text="This page is only for the owner." />
  if (me && !me.is_admin) return <Quiet title="Your desk" tone="orange" back={back} testid="owner"><None>This page is only for the owner.</None></Quiet>
  return (
    <Quiet title="Your desk" tone="orange" human={!d ? 'One moment' : rem.length ? `${rem.length === 1 ? 'Somebody waits' : `${rem.length} people wait`} for you` : wait ? `${wait} ${wait === 1 ? 'thing needs' : 'things need'} you` : part || bad ? 'Some of this did not load' : part === null ? 'One moment' : 'All quiet'} food="pancakes" lap={!!d && lap} back={back} testid="owner">
      {bad && !d ? <Failed className="!px-0 mt-6" text="Your desk could not load." onRetry={load} /> : !d ? <div className="mt-8 -mx-5"><RowBones n={4} /></div> : <>
        {rem.length > 0 && tab !== 'removals' && <button type="button" onClick={() => setT('removals')} className="q-alarm q-lap" data-testid="alarm"><span className="flex-1 min-w-0"><span className="block display text-t3">Take this down</span><span className="block mt-0.5 text-ui font-semibold">{leftWords(urgent)}{rem.length > 1 ? `, ${rem.length} in line` : ''}</span></span><Icon.Arrow size={24} /></button>}
        {tab === 'home' && wait > rem.length && <Card className={rem.length ? '!mt-3' : 'q-lap'}>{d.reports.length > 0 && <Row title={d.reports.length === 1 ? '1 report' : `${d.reports.length} reports`} sub={d.reports[0].reasons.join(', ')} onClick={() => setT('reports')} />}{told.length > 0 && <Row title={told.length === 1 ? '1 place may be wrong' : `${told.length} places may be wrong`} sub={`${told[0].name}: ${(TOLD[told[0].what] || '').toLowerCase()}`} onClick={() => setT('places')} />}{sent.length > 0 && <Row title={sent.length === 1 ? '1 seller waits' : `${sent.length} sellers wait`} sub={`${sent[0].name}, ${sent[0].renew ? 'new papers, ' : ''}sent ${ago(Date.parse(sent[0].renew?.at || sent[0].sent_at))}`} onClick={() => setT('shops')} />}{shopN > 0 && <Row title={asks.claims.length ? (asks.claims.length === 1 ? '1 shop wants its page' : `${asks.claims.length} shops want their page`) : shopN === 1 ? 'A shop changed something' : `Shops changed ${shopN} things`} sub={asks.claims.length ? asks.claims[0].place : `${asks.changes[0].place}, it waits for your yes`} onClick={() => setT('shops')} />}</Card>}
        {(part || bad) && <Failed className="!px-0 mt-6" text="Some of this did not load." onRetry={load} />}
        <div className={`-mx-5 ${lap ? 'mt-4' : 'mt-9'}`}><Seg tabs={[['home', 'Now'], ...(rem.length ? [['removals', `Take down ${rem.length}`]] : []), ['reports', d.reports.length ? `Reports ${d.reports.length}` : 'Reports'], ['places', told.length ? `Places ${told.length}` : 'Places'], ['shops', shopN + sent.length ? `Shops ${shopN + sent.length}` : 'Shops'], ['people', 'People'], ['invites', 'Invites']]} value={tab} onChange={setT} /></div>
        {stuck && <div role="alert" data-testid="files-left" className="q-card mt-4 p-[18px]"><p className="text-t4 font-bold">Hidden, but a file is still on the server</p><p className="mt-1 text-cap font-medium text-soft">Nobody finds it in the app. Someone who saved its direct link can still open it, until the file is deleted.</p>{stuck.again && <Button size="md" variant="outline" className="mt-3" disabled={!!busy} onClick={stuck.again}>Delete the file again</Button>}</div>}
        <div key={tab} className="fade-up">
          {tab === 'home' && <>
            <div className="mt-5" data-testid="went"><p className="display text-[124px] leading-[1]">{s.went}</p><p className="mt-1 text-body font-semibold">{s.went === 1 ? 'person went' : 'people went'} somewhere and checked in</p></div>
            <dl className="q-stats mt-6"><div><dt>people joined</dt><dd>{s.members}</dd></div><div><dt>opened it this week</dt><dd>{s.active7}</dd></div><div><dt>came back another day</dt><dd>{s.back}</dd></div><div><dt>check-ins</dt><dd>{s.checkins}</dd></div><div><dt>clips posted</dt><dd>{s.clips}</dd></div></dl>
            <p className="mt-2 text-cap font-medium text-muted">You are not counted.{s.testers > 0 ? ` ${s.testers} only ${s.testers === 1 ? 'tests' : 'test'} and ${s.testers === 1 ? 'is' : 'are'} not counted either.` : ''}</p>
            {num && <><h2 className="display text-t3 q-title">Everybody, guests too</h2><table className="q-table"><thead><tr><th scope="col"><span className="sr-only">What</span></th><th scope="col">Today</th><th scope="col">7 days</th></tr></thead><tbody>{NUM.map(([w, x]) => <tr key={w}><th scope="row">{x}</th><td>{today[w] || 0}</td><td>{sum(w)}</td></tr>)}</tbody></table></>}
            <Card title="Switches">
              {sw && <Toggle title="Posting" sub={sw.posting ? 'Everybody can post, comment and rate.' : 'Paused. Looking around still works.'} on={sw.posting} onChange={post} />}
              {sw && ['push', 'ask', 'chat', 'sellers'].map(k => <Toggle key={k} title={SWITCH[k][0]} sub={sw[k] ? SWITCH[k][1] : k === 'push' && key === null ? 'The server has no key yet.' : SWITCH[k][2]} on={!!sw[k]} onChange={v => turn(k, v)} />)}
              <Toggle title="Demo for new people" sub={demoOn === null ? 'Not answering yet. It needs the database update.' : 'Off takes it from every phone the next time the app opens.'} on={demoOn ?? demo.on} onChange={flip} /></Card>
            {fit && <><h2 className="display text-t3 q-title">What broke</h2>{fit.errors?.length ? <div className="q-card">{fit.errors.map(e => <div key={e.place + e.message + e.version} className="q-row"><span className="flex-1 min-w-0"><span className="block text-ui font-bold [overflow-wrap:anywhere]">{e.message}</span><span className="block mt-0.5 text-cap font-medium text-soft [overflow-wrap:anywhere]">{[e.place, e.n > 1 ? `${e.n} times` : 'once', ago(Date.parse(e.last))].join(', ')}</span></span></div>)}</div> : <p className="human text-say3 text-soft">Nothing, all week.</p>}
              <Note className="!px-1">{fit.files_mb} of 1,000 MB of files used{fit.files_mb > 700 ? '. Getting full: clear old clips before you film more.' : '.'} {fit.db_mb} of 500 MB in the database.{fit.push_waiting > 0 ? ` ${fit.push_waiting} ${fit.push_waiting === 1 ? 'notification waits' : 'notifications wait'} to go out. More than a few for more than a minute: the sender is down.` : ''}</Note></>}
            <h2 className="display text-t3 q-title">What they told you</h2>
            {d.feedback.length ? <ul className="q-card">{d.feedback.map(f => <li key={f.id} className="q-row"><span className="flex-1 min-w-0"><span className="block text-body [overflow-wrap:anywhere] whitespace-pre-wrap">{f.body}</span><span className="block mt-1 text-cap font-medium text-muted">@{f.username}, {ago(Date.parse(f.created_at))}</span></span></li>)}</ul> : <p className="human text-say3 text-soft">Nothing yet. It lands here from Tell Rafael.</p>}
          </>}
          {tab === 'removals' && <ul className="mt-5 space-y-5">{rem.map(r => { const h = hoursLeft(r.due), kid = r.kind === 'child'; return (
            <li key={r.id} className="q-card p-[18px]" data-testid="removal">
              <p className="flex items-baseline justify-between gap-3"><span className="display text-t2">{r.id}</span><span className="text-ui font-bold text-danger">{leftWords(h)}</span></p>
              <p className="mt-1 text-t4 font-bold">{REMOVAL_KINDS[r.kind]}</p>
              {kid && <p className="mt-3 rounded-md bg-[#B3231B] text-white p-3.5 text-ui font-semibold">Stop. Do not open it, do not delete it, do not send it to anyone. Get your parent now. An adult reports it at report.cybertip.org.</p>}
              {r.media_path && !kid && <div className="mt-3"><Look r={r} /></div>}
              {r.hidden && <p className="mt-3 text-ui font-semibold">Hidden for everyone already.</p>}
              {r.words && <p className="mt-3 text-body [overflow-wrap:anywhere] whitespace-pre-wrap">{r.words}</p>}{r.link && <p className="mt-2 text-cap font-medium text-soft select-text [overflow-wrap:anywhere]">{r.link}</p>}
              <p className="mt-3 text-ui">Answer: <b className="select-text [overflow-wrap:anywhere]">{r.contact}</b></p>
              {!kid && r.clip_id && r.media_path && <Button full variant="delete" className="mt-4" disabled={!!busy} onClick={() => down({ id: r.clip_id, kind: 'clip', media_path: r.media_path, poster_path: r.poster_path })}>Take the clip down</Button>}
              <Field className="mt-5" label="What you did" value={note[r.id] || ''} onChange={e => setNote(o => ({ ...o, [r.id]: e.target.value }))} placeholder="Took it down, wrote to them" maxLength={300} />
              <Button full size="md" className="mt-3" disabled={!!busy} onClick={() => answer(r)}>{busy === 'm' + r.id ? <Dots /> : 'Answered, close it'}</Button>
            </li>) })}</ul>}
          {tab === 'reports' && (d.reports.length ? <ul className="mt-5 space-y-5">{d.reports.map(r => (
            <li key={r.kind + r.id} className="q-card p-[18px]" data-testid="report">
              <div className="flex gap-4">{r.media_path && <Look r={r} />}<div className="min-w-0"><p className="text-t4 font-bold [overflow-wrap:anywhere]">{r.kind === 'person' ? `@${r.username}` : `A ${r.kind === 'review' ? 'rating' : r.kind} by @${r.username}`}</p>{r.body && <p className="mt-1 text-ui text-soft [overflow-wrap:anywhere]">{r.body}</p>}<p className="mt-2 text-ui font-bold text-danger">{r.reasons.join(', ')}</p><p className="mt-0.5 text-cap font-medium text-muted">{r.n === 1 ? '1 person' : `${r.n} people`}, {ago(Date.parse(r.last))}{r.hidden ? '. Hidden for now.' : ''}{r.gone ? '. They deleted it themselves.' : ''}</p></div></div>
              <div className="mt-4 flex flex-wrap gap-2.5">{r.kind !== 'person' && !r.gone && <Button size="md" variant="outline" className="!text-danger" disabled={!!busy} onClick={() => down(r)}>{busy === 'hide' + r.id ? <Dots /> : 'Take it down'}</Button>}<B onClick={() => run('keep' + r.id, () => db.ownerAct('keep', r.kind, r.id), 'Report closed')}>{r.kind === 'person' ? 'Do nothing' : r.gone ? 'Close it' : 'Keep it'}</B>
                {!r.by_owner && <button type="button" className="btn-danger" disabled={!!busy} onClick={() => out(r.author, r.username, { report: r })}>{busy === 'b' + r.author ? <Dots /> : 'Remove person'}</button>}</div>
            </li>))}</ul> : <None>No reports waiting. A clip, comment or rating hides by itself once two people report it.</None>)}
          {tab === 'shops' && <Suspense fallback={<div className="mt-4 -mx-5"><RowBones n={3} /></div>}>{sellers.length > 0 && <Sellers list={sellers} reload={more} />}<Shops /></Suspense>}
          {tab === 'people' && <ul className="mt-4 q-card">{d.people.map(p => (
            <li key={p.id} data-testid="member" className="q-row !flex-col !items-stretch !gap-0 !p-0"><button type="button" disabled={p.is_admin} aria-expanded={p.is_admin ? undefined : who === p.id} onClick={() => setWho(who === p.id ? '' : p.id)} className="w-full flex items-center gap-4 text-left min-h-[72px] px-[18px] py-3"><Face p={p} size={48} /><span className="min-w-0 flex-1"><span className="block text-t4 font-bold truncate">{p.name}{p.is_admin ? ' (owner)' : p.tester ? ' (only testing)' : ''}</span><span className="block mt-0.5 text-cap font-medium text-muted">@{p.username}{p.checkins ? `, ${p.checkins} check-ins` : ''}{p.clips ? `, ${p.clips} clips` : ''}{p.seen ? `, here ${ago(Date.parse(p.seen))}` : ''}{p.banned ? '. Removed' : ''}</span></span>{!p.is_admin && <Icon.ChevronDown size={18} className={`q-chev transition-transform ${who === p.id ? 'rotate-180' : ''}`} />}</button>
              {who === p.id && <div className="px-[18px] pb-4 fade-up"><div className="flex flex-wrap items-center gap-2.5">{p.banned ? <B onClick={() => run('u' + p.id, () => db.ownerAct('unban', 'person', p.id), 'They are back in')}>Let back in</B> : <>{!p.tester && <B onClick={() => reset(p)}>{busy === 'r' + p.id ? <Dots /> : 'New password link'}</B>}<B onClick={() => run('c' + p.id, () => ownerBirthdayClear(p.id), 'They can type their birthday month again')}>Wrong birthday</B><button type="button" className="btn-danger px-1" disabled={!!busy} onClick={() => out(p.id, p.username, { clips: p.clips, photo: p.photo_path })}>{busy === 'b' + p.id ? <Dots /> : 'Remove'}</button></>}</div>
              {made[p.id] && <div className="mt-3 w-full"><p className="text-cap font-medium text-soft">Send this only to {p.name}, and only if you know it is really them asking. Works once, for 24 hours.</p><LinkBox url={made[p.id]} text="Choose a new ScrollBite password" /></div>}</div>}
            </li>))}</ul>}
          {tab === 'places' && <>
            {told.length > 0 && <><h2 className="display text-t3 q-title !mt-5">People say</h2><ul className="q-card" data-testid="told">{told.map(x => { const p = byDbId(x.id) || { id: x.id, name: x.name }; return <li key={x.id + x.what} className="q-row"><FoodTile place={p} size={48} /><span className="flex-1 min-w-0"><span className="block text-t4 font-bold">{x.name}</span><span className="block mt-0.5 text-cap font-medium text-soft">{TOLD[x.what] || x.what}, {x.people === 1 ? '1 person' : `${x.people} people`}, {ago(Date.parse(x.last))}</span></span>{x.what === 'gone' && <B onClick={() => gone(p, true)}>{busy === 'x' + x.id ? <Dots /> : 'It is gone'}</B>}</li> })}</ul></>}
            <SearchField className="mt-6" value={q} onChange={setQ} label="Find a place" />
            {known.length ? <ul className="mt-4 q-card">{known.slice(0, 60).map(p => <li key={p.key} data-testid="owner-place" className="q-row"><FoodTile place={p} size={48} /><span className="min-w-0 flex-1"><span className="block text-t4 font-bold line-clamp-2">{p.name}</span><span className="block mt-0.5 text-cap font-medium text-soft">{p.gone ? 'Closed for good' : [p.street, !p.osm_id && 'added by a person'].filter(Boolean).join(', ') || p.cuisine}</span></span><B aria-label={p.gone ? `Put ${p.name} back` : `${p.name} closed for good`} onClick={() => (p.gone ? gone(p, false) : setSheet({ type: 'sure', title: `${p.name} closed for good?`, text: 'It leaves the map, the lists and Pick. What people did there stays, and you can put it back.', yes: 'It is gone', no: 'Leave it', onYes: () => gone(p, true) }))}>{busy === 'x' + p.id ? <Dots /> : p.gone ? 'Put back' : 'Closed'}</B></li>)}</ul> : <None>{q ? 'No place by that name.' : 'No place has been used yet.'}</None>}</>}
          {tab === 'invites' && <>
            <form className="mt-5" onSubmit={async e => { e.preventDefault(); if (await run('inv', () => db.ownerInvite(label), 'Link ready')) setLabel('') }}><Field label="Who is it for?" value={label} onChange={e => setLabel(e.target.value)} maxLength={40} placeholder="Gym, DECA class, cousins" /><Bite type="submit" className="mt-4" busy={busy === 'inv'} icon={<Icon.Plus />}>Make a link for 15 people</Bite></form>
            <ul className="mt-6 q-card">{d.invites.map(i => { const url = i.active && inviteUrl(i.code); return <li key={i.code} data-testid="invite" className="q-row !block !py-4"><p className="flex items-baseline justify-between gap-3"><span className="text-t4 font-bold min-w-0 truncate">{i.label || 'First testers'}</span><span className="text-cap font-medium text-muted shrink-0">{i.active ? `${i.uses} of ${i.max_uses} joined` : 'Turned off'}</span></p>{url && <LinkBox url={url} text="Try ScrollBite with me" />}{i.active && !url && <p className="mt-1 text-cap font-medium text-muted">This code is only for you. Do not send it.</p>}{i.active && <button type="button" className="btn-danger mt-1 !text-[15px]" disabled={!!busy} onClick={() => sure('Turn this link off?', 'Nobody new can join with it. People who joined already stay.', 'Turn it off', () => run(i.code, () => db.ownerInviteOff(i.code), 'Turned off'))}>Turn off</button>}</li> })}</ul>
          </>}
        </div>
      </>}
    </Quiet>)
}
