// DeskShops.jsx — Rafael's desk, the tab Shops: who wants a page, what waits for his yes, and every shop with its proven new guests. Text only: no payments here.
import { useState } from 'react'
import { useApp } from '../store'
import { fileUrl } from '../db'
import { useEvery } from '../db/ask'
import * as desk from '../db/desk'
import { addMonth, FREE, monthName, people } from '../db/month'
import { fieldWords } from './words'
import { byDbId, put } from '../places'
import { ago, Button, Dots, Failed, FoodTile, Icon, RowBones, SearchField } from '../ui'
import { PlaceLinkQR } from '../shop/HandoverQR'
import Paper from '../shop/Paper'
import Pop from '../shop/Pop'

const STATE = { free: 'Free', asked: 'You asked them', paid: 'Pays', stopped: 'Stopped' }, QUIET = { morning: 'in the morning', afternoon: 'from 2 to 5pm', late: 'after 9pm' }
const keyOf = s => (s.osm_id ? s.osm_id.replace('/', '-') : s.place_id), thisMonth = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' }).slice(0, 8) + '01'
/** "6 of 10 new, 4 this month". After ten there is no "of ten" any more. */
export const progress = s => (s.state === 'paid' ? `${s.new_month} new this month${s.new_month < 4 ? ', free so far' : ''}` : s.new_ever < FREE ? `${s.new_ever} of ${FREE} new, ${s.new_month} this month` : `${s.new_ever} new, ${s.new_month} this month${s.state === 'free' ? '. Ask them now' : ''}`)

function One({ s, run, busy, reload }) {
  const { nav, setSheet, say } = useApp(), [give, setGive] = useState(false), [paper, setPaper] = useState(false), place = byDbId(s.place_id) || put({ id: s.place_id, osm_id: s.osm_id, name: s.name, cuisine: s.cuisine, kind: s.kind, street: s.street }), before = addMonth(thisMonth(), -1), bill = s.bills.find(b => b.month === before)
  const B = p => <Button size="md" variant="outline" disabled={!!busy} {...p} />, plan = (to, w) => run('p' + s.place_id, () => desk.ownerPlan(s.place_id, to), w)
  return (
    <div className="px-[18px] pb-5 fade-up">
      <dl className="q-stats"><div><dt>new people, ever</dt><dd>{s.new_ever}</dd></div><div><dt>new this month</dt><dd>{s.new_month}</dd></div><div><dt>came this month</dt><dd>{s.came_month}</dd></div>{s.taps > 0 && <div><dt>table card opened this month</dt><dd>{s.taps}</dd></div>}</dl>
      <p className="mt-3 text-ui font-semibold">{STATE[s.state]}{s.state === 'free' ? (s.new_ever >= FREE ? `. They have had their ${FREE}: ask them now.` : `. ${FREE - s.new_ever} more before you ask.`) : s.state === 'asked' && s.asked_at ? `, ${ago(Date.parse(s.asked_at))}.` : '.'}</p>
      <div className="mt-2 flex flex-wrap gap-2.5">{s.state !== 'paid' && s.new_ever >= FREE && s.state !== 'asked' && <B onClick={() => plan('asked', 'Noted: you asked')}>I asked them</B>}{s.state === 'asked' && <><B onClick={() => plan('paid', 'Noted: they pay from now on')}>They said yes</B><B onClick={() => plan('stopped', 'Noted: they stay free')}>They said no</B></>}{s.state === 'paid' && <B onClick={() => plan('stopped', 'Noted: stopped today')}>They stopped</B>}{s.state === 'stopped' && <B onClick={() => plan('asked', 'Noted: you asked again')}>I asked again</B>}
        {s.state === 'paid' && !bill && <B onClick={async () => { const r = await run('b' + s.place_id, () => desk.ownerBill(s.place_id, before)); if (r) say(r.waived ? `${monthName(before)}: ${r.new} new. Free.` : `${monthName(before)}: ${r.new} new. $${r.cents / 100}.`) }}>Work out {monthName(before)}</B>}</div>
      {s.bills.length > 0 && <ul className="mt-3 text-ui">{s.bills.map(b => <li key={b.month} className="py-1"><b>{monthName(b.month)}</b>: {b.new} new, {b.cents ? `$${b.cents / 100}` : 'free'}</li>)}</ul>}
      <p className="mt-4 text-ui"><b>Team</b> {s.team.length ? s.team.map(p => `${p.name} (${p.role})`).join(', ') : 'nobody yet'}</p>
      <p className="mt-1 text-ui"><b>Questions</b> {s.ask_on ? (s.hears ? 'on, a phone hears them' : 'on, but no phone passed the test') : 'off'}</p>
      {s.last && <div className="mt-1 flex items-center gap-3"><p className="flex-1 text-ui"><b>Last change</b> {fieldWords(s.last.fields, desk.FIELD)}, {s.last.who ? `${s.last.who}, ` : ''}{ago(Date.parse(s.last.at))}</p><B onClick={() => setSheet({ type: 'sure', title: 'Undo this change?', text: `${fieldWords(s.last.fields, desk.FIELD)} goes back to how it was before. They see it at once.`, yes: 'Undo it', no: 'Leave it', onYes: () => run('u' + s.place_id, async () => { const r = await desk.ownerUndo(s.last.id); if (!r.ok) throw new Error('old') }, 'Undone') })}>{busy === 'u' + s.place_id ? <Dots /> : 'Undo'}</B></div>}
      <div className="mt-4 flex flex-wrap gap-2.5"><B onClick={() => nav(`/shop/${keyOf(s)}`)}>See what they see</B><B onClick={() => setPaper(true)}>Print cards</B><B onClick={() => setGive(!give)}>{give ? 'Close the link' : 'New link for an owner'}</B></div>
      {give && <PlaceLinkQR place={place} className="mt-5" />}
      <button type="button" className="btn-danger mt-3" disabled={!!busy} onClick={() => setSheet({ type: 'sure', danger: true, title: `Take ${s.name} back?`, text: 'Their page, menu, team and links go away, for good. What guests posted stays.', yes: 'Take it back', no: 'Leave it', onYes: () => run('t' + s.place_id, () => desk.ownerTakeBack(s.place_id), 'Taken back') })}>Take the page back</button>
      {paper && <Pop onClose={() => { setPaper(false); reload() }}>{close => <Paper place={place} page={null} onClose={close} />}</Pop>}
    </div>)
}
export default function DeskShops() {
  const { say, oops, places, spot } = useApp(), [l, set] = useState(null), [c, setC] = useState({ claims: [], changes: [], cuts: [] }), [bad, setBad] = useState(''), [open, setOpen] = useState(''), [busy, setBusy] = useState(''), [code, setCode] = useState({}), [q, setQ] = useState(''), [give, setGive] = useState(null)
  const load = async () => { try { const [a, b] = await Promise.all([desk.ownerShops(), desk.ownerClaims()]); set(a); setC(b); setBad('') } catch (e) { setBad(e.code === 'off' ? 'The server does not have the shops yet.' : 'The shops could not load.') } }
  useEvery(load, 0, 'desk')
  const run = async (k, f, done) => { setBusy(k); try { const r = await f(); await load(); if (done) say(done); return r || true } catch (e) { oops(e, 'That did not go through. Nothing changed.'); return null } finally { setBusy('') } }
  if (!l) return bad ? <Failed className="!px-0 mt-6" text={bad} onRetry={load} /> : <div className="mt-4 -mx-5"><RowBones n={3} /></div>
  const B = p => <Button size="md" variant="outline" disabled={!!busy} {...p} />, w = q.trim().toLowerCase(), has = new Set(l.map(s => s.place_id)), found = w.length < 2 ? [] : [...places.values()].filter(p => !p.gone && !has.has(p.id) && p.name.toLowerCase().includes(w)).sort((a, b) => Math.hypot(a.lat - spot.lat, a.lng - spot.lng) - Math.hypot(b.lat - spot.lat, b.lng - spot.lng)).slice(0, 8)
  return (
    <div data-testid="desk-shops">
      {c.claims.length > 0 && <><h2 className="display text-t3 q-title !mt-5">They want their page</h2><ul className="space-y-4">{c.claims.map(x => <li key={x.id} className="q-card p-[18px]" data-testid="claim">
        <p className="text-t4 font-bold">{x.place}</p><p className="mt-0.5 text-cap font-medium text-soft">{x.street ? `${x.street}. ` : ''}{x.who} (@{x.username}) says: {x.job}. {x.quiet ? `Call ${QUIET[x.quiet]}. ` : ''}{ago(Date.parse(x.at))}</p>
        {x.state === 'dispute' ? <p className="mt-2 text-ui font-semibold text-danger">Somebody else runs this page already. Questions are off. Call the shop&#8217;s public number: whoever holds that phone wins.</p> : <p className="mt-2 text-ui">Look the number up yourself: their sign, their site, or Google. Never one that somebody sent you.</p>}
        {code[x.id] && <div className="mt-3 rounded-md bg-raised p-4"><p className="display text-[44px] leading-none tracking-[.04em] select-text" data-testid="code">{code[x.id].replace(/(\d{3})/, '$1 ')}</p><p className="mt-2 text-ui">Read it out: &#8220;This is Rafael from ScrollBite. If you asked to run your page, this is your code. If not, tell me and I stop it. I will never ask you for a code, a password or money.&#8221;</p><p className="mt-1 text-cap font-medium text-soft">Works for 72 hours. You see it only now.</p></div>}
        <div className="mt-3 flex flex-wrap gap-2.5">{x.state !== 'dispute' && <Button size="md" disabled={!!busy} onClick={async () => { const k = await run('c' + x.id, () => desk.ownerClaim(x.id, true)); if (typeof k === 'string') setCode(o => ({ ...o, [x.id]: k })) }}>{code[x.id] || x.state === 'called' ? 'Make a new code' : 'I have them on the phone'}</Button>}<B onClick={() => run('n' + x.id, () => desk.ownerClaim(x.id, false), 'Said no')}>Say no</B></div></li>)}</ul></>}
      {c.changes.length > 0 && <><h2 className="display text-t3 q-title !mt-6">Waits for your yes</h2><ul className="q-card">{c.changes.map(x => <li key={x.id} className="q-row !block !py-4" data-testid="change"><p className="text-t4 font-bold">{x.place}</p><p className="mt-1 text-ui">{desk.FIELD[x.field] || x.field}: <b className="select-text [overflow-wrap:anywhere]">{x.new ?? 'nothing'}</b></p>{x.old && <p className="text-cap font-medium text-soft [overflow-wrap:anywhere]">Now: {x.old}</p>}<div className="mt-3 flex gap-2.5"><Button size="md" disabled={!!busy} onClick={() => run('y' + x.id, () => desk.ownerChange(x.id, true), 'It is on their page')}>Let it in</Button><B onClick={() => run('n' + x.id, () => desk.ownerChange(x.id, false), 'It stays out')}>No</B></div></li>)}</ul></>}
      {c.cuts.length > 0 && <><h2 className="display text-t3 q-title !mt-6">Dishes to cut out</h2><ul className="q-card">{c.cuts.map(x => <li key={x.place_id} className="q-row"><img src={fileUrl('shops', x.dish_path)} alt="" className="w-16 h-16 rounded-md object-cover shrink-0" /><span className="flex-1 min-w-0"><span className="block text-t4 font-bold">{x.place}</span><a className="q-inline text-ui" href={fileUrl('shops', x.dish_path)} target="_blank" rel="noreferrer">Open the photo</a></span><B onClick={() => run('k' + x.place_id, () => desk.ownerCutNo(x.place_id, 'Try one with the whole plate on a plain table'), 'They can try another photo')}>Not this one</B></li>)}</ul></>}
      <h2 className="display text-t3 q-title !mt-6">{l.length === 1 ? '1 shop' : `${l.length} shops`}</h2>
      {l.length ? <ul className="q-card">{l.map(s => { const on = open === s.place_id; return <li key={s.place_id} className="q-row !flex-col !items-stretch !gap-0 !p-0" data-testid="desk-shop"><button type="button" aria-expanded={on} onClick={() => setOpen(on ? '' : s.place_id)} className="w-full flex items-center gap-4 text-left min-h-[80px] px-[18px] py-3"><FoodTile place={s} size={52} /><span className="flex-1 min-w-0"><span className="block text-t4 font-bold line-clamp-2">{s.name}</span><span className="block mt-0.5 text-cap font-medium text-soft">{progress(s)}{s.live ? '' : '. Not live yet'}</span></span><Icon.ChevronDown size={18} className={`q-chev transition-transform ${on ? 'rotate-180' : ''}`} /></button>{on && <One s={s} run={run} busy={busy} reload={load} />}</li> })}</ul> : <p className="human text-say3 text-soft">None yet. Walk in, film one dish, hand them the page.</p>}
      <h2 className="display text-t3 q-title !mt-7">Hand a page over</h2>
      <SearchField value={q} onChange={v => { setQ(v); setGive(null) }} label="Which place?" />
      {give ? <PlaceLinkQR key={give.key} place={give} className="mt-5" /> : found.length > 0 ? <ul className="mt-3 q-card">{found.map(p => <li key={p.key}><button type="button" className="q-row" onClick={() => setGive(p)}><FoodTile place={p} size={48} /><span className="flex-1 min-w-0"><span className="block text-t4 font-bold">{p.name}</span>{p.street && <span className="block mt-0.5 text-cap font-medium text-soft">{p.street}</span>}</span><Icon.ChevronRight size={18} className="q-chev" /></button></li>)}</ul> : w.length > 1 && <p className="mt-3 text-ui text-soft">Not on your map right now. Open Discover near it first, or its page if it has one.</p>}
      <p className="mt-3 text-cap font-medium text-soft">{people(5)} at most on a team, all 18 or older. A page never moves a shop up.</p>
    </div>)
}
