// DeskSellers.jsx — Rafael's desk, on top of the tab Shops: small sellers. He reads what they sent, opens each paper, ticks what he
// checked, and says yes, fix this, or no. One thumb. Papers are private: a link is asked for on a tap and dies after two minutes.
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useApp } from '../store'
import { CHECKS, KINDS, PAPERS, needs, ownerSeller, paperUrl } from '../db/sellers'
import { dateSay, spotOf, spotSay } from '../sellers'
import { Button, Dots, Icon, ago } from '../ui'

const CITY = 'https://www.phila.gov/departments/department-of-licenses-and-inspections/', LIVES = 110e3
const FIXES = ['The photo is too blurry to read.', 'The license has run out. Send the new one.', 'The name on the license does not match yours.', 'Send the whole page, with the dates on it.', 'I could not find the license number with the city. Please check it.']
const SAY = { network: 'No connection. Nothing changed.', signin: 'Sign in again. Nothing changed.', checks: 'Tick every line first.', note: 'Write a short note, 3 letters or more.', state: 'They changed in the meantime. Look again.', expired: 'Their license or insurance has run out.', gone: 'They are not in the list any more.', off: 'The database update has not run yet.' }
const DONE = { renew: 'New dates saved.', norenew: 'Sent back. They see your note.', approve: 'Approved. Their page is there.', fix: 'Sent back. They see your note.', refuse: 'You said no.', pause: 'Paused. They are off the map.', resume: 'Back on.' }
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' })
/** The day the first of their two papers ends, and how many days that is. */
const ends = s => { const d = [s.license_until, s.insured_until].filter(Boolean).sort()[0]; return d ? { d, n: Math.round((Date.parse(d) - Date.parse(today())) / 864e5) } : null }
const endsSay = e => (!e ? '' : e.n < 0 ? `Papers ran out ${dateSay(e.d)}` : e.n === 0 ? 'Papers end today' : `Papers end in ${e.n} ${e.n === 1 ? 'day' : 'days'}, ${dateSay(e.d)}`)
// Somebody who is approved and sent a newer license or insurance waits like a new one, until the new date is read.
export const renews = s => s.state === 'approved' && !!s.renew
export const waits = s => s.state === 'sent' || renews(s)
export const waitSince = s => Date.parse(renews(s) ? s.renew.at : s.sent_at)
const DATES = [['license_until', 'license', 'License ends', 'New license'], ['insured_until', 'insurance', 'Insured until', 'New insurance']]
const renewed = s => DATES.filter(([k]) => s.renew[k])
const renewSay = s => renewed(s).map(([k, , , word]) => `${word}, good until ${dateSay(s.renew[k])}`).join('. ')
const kindSay = k => KINDS.find(x => x.id === k)?.label || k

/** A photo over everything, as large as the phone. Tap it to go closer, drag to move. */
function Zoom({ url, label, onClose, onBad }) {
  const [big, setBig] = useState(false), shut = useRef(null)
  useEffect(() => { shut.current?.focus(); const f = e => e.key === 'Escape' && (e.preventDefault(), onClose()); addEventListener('keydown', f, true); return () => removeEventListener('keydown', f, true) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={label} data-testid="zoom" className="fixed inset-0 z-[90] bg-[#15100C] flex flex-col">
      <div className="flex items-center justify-between gap-3 px-4 pt-[max(12px,env(safe-area-inset-top))] pb-3 text-white"><p className="text-ui font-bold min-w-0 truncate">{label}</p><button ref={shut} type="button" onClick={onClose} className="min-h-11 px-4 rounded-full bg-white text-[#22130C] text-ui font-bold shrink-0">Close</button></div>
      <div className="flex-1 min-h-0 overflow-auto overscroll-contain" style={{ touchAction: 'pan-x pan-y pinch-zoom' }}>
        <button type="button" className="block min-h-full !scale-100" style={{ width: big ? '260%' : '100%' }} aria-label={big ? 'Show the whole page' : 'Go closer'} aria-pressed={big} onClick={() => setBig(b => !b)}><img src={url} alt={label} onError={onBad} className="block w-full h-auto" /></button></div>
      <p className="px-4 py-3 pb-[max(12px,env(safe-area-inset-bottom))] text-cap font-semibold text-white text-center">{big ? 'Tap to see it all' : 'Tap to read it closer'}</p>
    </div>, document.body)
}
function Papers({ s, only }) {
  const [at, setAt] = useState({}), [zoom, setZoom] = useState(null)
  const set = (k, v) => setAt(o => ({ ...o, [k]: v }))
  const open = async (kind, p) => {
    set(kind, { busy: true })
    try { const url = await paperUrl(p.path); if (/\.pdf$/i.test(p.path)) { set(kind, { url }); setTimeout(() => setAt(o => (o[kind]?.url === url ? { ...o, [kind]: undefined } : o)), LIVES) } else { set(kind, undefined); setZoom({ kind, url }) } } catch { set(kind, { bad: true }) }
  }
  const list = PAPERS.filter(x => (only ? only.includes(x.id) : needs(x, s.kind) || s.papers.some(p => p.kind === x.id)))
  return <>
    <ul className="space-y-2.5" data-testid="papers">{list.map(x => { const p = s.papers.find(y => y.kind === x.id), v = at[x.id]; return (
      <li key={x.id}>
        <div className="flex items-center gap-3 min-h-12"><span className="flex-1 min-w-0"><span className="block text-ui font-bold">{x.label}</span><span className="block text-cap font-medium text-soft">{p ? `${/\.pdf$/i.test(p.path) ? 'PDF' : 'Photo'}, sent ${ago(Date.parse(p.at))}` : 'Not sent'}</span></span>
          {p && (v?.url ? <a href={v.url} target="_blank" rel="noreferrer" className="btn btn-ink shrink-0" data-size="md">Open the PDF</a> : <Button size="md" variant="outline" className="shrink-0" disabled={v?.busy} aria-label={`Open: ${x.label}`} onClick={() => open(x.id, p)}>{v?.busy ? <Dots /> : v?.bad ? 'Try again' : 'Open'}</Button>)}</div>
        {v?.bad && <p role="alert" className="mt-1 text-cap font-bold text-danger">That paper did not open. Try again.</p>}
      </li>) })}</ul>
    {zoom && <Zoom url={zoom.url} label={PAPERS.find(x => x.id === zoom.kind)?.label} onClose={() => setZoom(null)} onBad={() => { set(zoom.kind, { bad: true }); setZoom(null) }} />}</>
}
const Line = ({ k, children }) => (children ? <div className="flex items-baseline gap-3 py-1.5 border-b border-hair last:border-0"><dt className="w-[112px] shrink-0 text-cap font-semibold text-soft">{k}</dt><dd className="flex-1 min-w-0 text-ui font-semibold [overflow-wrap:anywhere] select-text">{children}</dd></div> : null)
const Tel = ({ n }) => (n ? <a href={`tel:${n.replace(/[^\d+]/g, '')}`} className="inline-flex items-center min-h-11 underline underline-offset-4">{n}</a> : null)

function One({ s, reload }) {
  const { say, setSheet, nav, touch } = useApp(), [ticks, setTicks] = useState({}), [form, setForm] = useState(''), [note, setNote] = useState(''), [busy, setBusy] = useState(''), [bad, setBad] = useState('')
  const checks = CHECKS.filter(c => c[2] !== 'cook' || s.kind === 'kitchen'), all = checks.every(c => ticks[c[0]]), can = s.state === 'sent'
  const act = async (what, words = null) => {
    setBusy(what); setBad('')
    const r = await ownerSeller(s.id, what, words, what === 'approve' ? Object.fromEntries(checks.map(c => [c[0], true])) : null)
    if (r.ok) { say(DONE[what]); setForm(''); setNote(''); await reload(); dispatchEvent(new Event('sb:sellers')); touch() } else { setBad(SAY[r.reason] || 'That did not go through. Nothing changed.'); if (r.reason === 'state' || r.reason === 'gone') reload() }
    setBusy('')
  }
  const sure = (title, text, yes, f, danger) => setSheet({ type: 'sure', danger, title, text, yes, no: 'Not yet', onYes: f })
  const send = () => { const w = note.trim(); if (w.length < 3) { setBad(SAY.note); return } if (form === 'fix') act(renews(s) ? 'norenew' : 'fix', w); else if (form === 'refuse') sure(`Say no to ${s.name}?`, `They read: "${w}"`, 'Say no', () => act('refuse', w), true); else sure(`Pause ${s.name}?`, 'They leave the map at once. They read your note.', 'Pause them', () => act('pause', w), true) }
  const ask = f => { setForm(x => (x === f ? '' : f)); setNote(''); setBad('') }
  const noteForm = form && <div className="mt-4 fade-up" data-testid="seller-note">
        {form === 'fix' && <div className="flex flex-col gap-2 mb-3">{FIXES.map(x => <button key={x} type="button" aria-pressed={note === x} onClick={() => { setNote(x); setBad('') }} className={`min-h-11 px-3.5 py-2 rounded-md text-left text-ui font-semibold ${note === x ? 'bg-ink text-bg' : 'bg-raised'}`}>{x}</button>)}</div>}
        <label className="block"><span className="eyebrow block">What they read</span><textarea value={note} onChange={e => { setNote(e.target.value); setBad('') }} maxLength={500} rows={3} className="field w-full mt-1.5 px-4 py-3 outline-none resize-none" placeholder="One plain line" /></label>
        <Button full size="md" variant={form === 'fix' ? undefined : 'outline'} className={`mt-2 ${form === 'refuse' ? '!text-danger' : ''}`} disabled={!!busy} onClick={send}>{busy ? <Dots /> : form === 'fix' ? 'Send it back' : form === 'refuse' ? 'Say no' : 'Pause them'}</Button></div>
  const failed = bad && <p role="alert" className="mt-3 text-ui font-bold text-danger">{bad}</p>
  if (renews(s)) return (
    <div className="px-[18px] pb-5 fade-up" data-testid="seller-open">
      <dl data-testid="renew-dates">
        <Line k="From">{s.who} (@{s.username})</Line><Line k="Legal name">{s.legal_name}</Line><Line k="License no.">{s.license_no}</Line>
        {renewed(s).map(([k, , label]) => <Line key={k} k={label}><span className="block text-soft">Was {dateSay(s[k])}</span><span className="block font-bold">Now {dateSay(s.renew[k])}</span></Line>)}
        <Line k="Phone">{s.phone && <Tel n={s.phone} />}</Line>
      </dl>
      <h3 className="display text-t3 mt-6 mb-2">{renewed(s).length > 1 ? 'New papers' : 'New paper'}</h3>
      <Papers s={s} only={renewed(s).map(x => x[1])} />
      <label className="mt-3 flex items-center gap-3.5 min-h-14 py-2 text-ui font-semibold" data-testid="renew-read"><input type="checkbox" checked={!!ticks.read} onChange={e => setTicks({ read: e.target.checked })} className="w-7 h-7 shrink-0 accent-[#22130C]" style={{ appearance: 'auto', WebkitAppearance: 'auto' }} />{renewed(s).length > 1 ? 'I read the dates on the new papers' : 'I read the date on the new paper'}</label>
      <Button full className="mt-2" disabled={!ticks.read || !!busy} onClick={() => act('renew')}>{busy === 'renew' ? <Dots /> : 'New dates are right'}</Button>
      <div className="mt-3"><Button size="md" variant="outline" disabled={!!busy} aria-expanded={form === 'fix'} onClick={() => ask('fix')}>Fix this</Button></div>
      {noteForm}{failed}
    </div>)
  return (
    <div className="px-[18px] pb-5 fade-up" data-testid="seller-open">
      <dl>
        <Line k="From">{s.who} (@{s.username})</Line><Line k="They are">{kindSay(s.kind)}</Line><Line k="They sell">{s.food}</Line><Line k="Legal name">{s.legal_name}</Line><Line k="License no.">{s.license_no}</Line>
        <Line k="License ends">{dateSay(s.license_until)}</Line><Line k="Insured until">{dateSay(s.insured_until)}</Line><Line k="Inspected">{dateSay(s.inspected_on)}</Line>
        <Line k="Phone">{s.phone && <Tel n={s.phone} />}</Line><Line k="Instagram">{s.instagram && <a href={`https://instagram.com/${encodeURIComponent(s.instagram)}`} target="_blank" rel="noreferrer" className="inline-flex items-center min-h-11 underline underline-offset-4">@{s.instagram}</a>}</Line>
        <Line k="Kitchen">{s.kitchen_name}</Line><Line k="Kitchen phone">{s.kitchen_phone && <Tel n={s.kitchen_phone} />}</Line><Line k="Allergens">{s.allergens}</Line><Line k="Area">{s.area}</Line>
      </dl>
      {s.note && !can && <p className="mt-3 rounded-md bg-raised p-3.5 text-ui"><b>Your note</b> {s.note}</p>}
      <h3 className="display text-t3 mt-6 mb-2">Papers</h3>
      <Papers s={s} />
      <a href={CITY} target="_blank" rel="noreferrer" className="mt-4 min-h-11 flex items-center gap-2 text-ui font-bold underline underline-offset-4">Look it up with the city<Icon.Arrow size={16} /></a>
      {s.kind === 'kitchen' && s.kitchen_phone && <a href={`tel:${s.kitchen_phone.replace(/[^\d+]/g, '')}`} className="btn btn-outline mt-2 w-full" data-size="md">Call the kitchen</a>}
      {can && <><h3 className="display text-t3 mt-6">What I checked</h3><ul data-testid="checks">{checks.map(([id, label]) => <li key={id} className="border-b border-hair last:border-0"><label className="flex items-center gap-3.5 min-h-14 py-2 text-ui font-semibold"><input type="checkbox" checked={!!ticks[id]} onChange={e => setTicks(t => ({ ...t, [id]: e.target.checked }))} className="w-7 h-7 shrink-0 accent-[#22130C]" style={{ appearance: 'auto', WebkitAppearance: 'auto' }} />{label}</label></li>)}</ul>
        <Button full className="mt-4" disabled={!all || !!busy} onClick={() => sure(`Approve ${s.name}?`, 'They get a page, and can say where they are. Buyers see "License checked" with today’s date.', 'Yes, approve', () => act('approve'))}>{busy === 'approve' ? <Dots /> : 'Approve'}</Button>
        {!all && <p className="mt-2 text-cap font-semibold text-soft text-center">Tick every line to approve.</p>}</>}
      <div className="mt-3 flex flex-wrap gap-2.5">
        {['sent', 'approved', 'paused'].includes(s.state) && <Button size="md" variant="outline" disabled={!!busy} aria-expanded={form === 'fix'} onClick={() => ask('fix')}>Fix this</Button>}
        {['sent', 'fix', 'approved', 'paused'].includes(s.state) && <Button size="md" variant="outline" className="!text-danger" disabled={!!busy} aria-expanded={form === 'refuse'} onClick={() => ask('refuse')}>No</Button>}
        {s.state === 'approved' && <Button size="md" variant="outline" disabled={!!busy} aria-expanded={form === 'pause'} onClick={() => ask('pause')}>Pause</Button>}
        {s.state === 'paused' && <Button size="md" variant="outline" disabled={!!busy} onClick={() => sure(`Resume ${s.name}?`, 'They can say where they are again.', 'Resume', () => act('resume'))}>Resume</Button>}
        {s.place_id && s.state === 'approved' && <Button size="md" variant="outline" onClick={() => nav(`/place/${s.place_id}`)}>See their page</Button>}
      </div>
      {noteForm}{failed}
    </div>)
}

const GROUPS = [['sent', 'Waiting for you'], ['approved', 'Approved'], ['paused', 'Paused'], ['fix', 'Sent back to fix'], ['refused', 'You said no']]
export default function DeskSellers({ list, reload }) {
  const [open, setOpen] = useState('')
  const sub = s => { if (renews(s)) return renewSay(s); if (s.state === 'sent') return `${kindSay(s.kind)}, sent ${ago(Date.parse(s.sent_at))}`; if (s.state === 'approved') { const x = s.spot && spotOf({ spot: s.spot }); return [endsSay(ends(s)), x?.live || x?.next ? spotSay(x) : ''].filter(Boolean).join('. ') } return s.note || kindSay(s.kind) }
  return (
    <section data-testid="desk-sellers">
      {GROUPS.map(([state, title]) => { const l = list.filter(s => (state === 'sent' ? waits(s) : s.state === state && !renews(s))).sort((a, b) => (state === 'approved' ? (ends(a)?.n ?? 1e6) - (ends(b)?.n ?? 1e6) : waitSince(a) - waitSince(b))); return l.length > 0 && (
        <div key={state} data-testid={`sellers-${state}`}><h2 className="display text-t3 q-title !mt-6">{title}</h2>
          <ul className="q-card">{l.map(s => { const on = open === s.id, e = state === 'approved' && ends(s); return (
            <li key={s.id} className="q-row !flex-col !items-stretch !gap-0 !p-0" data-testid="desk-seller"><button type="button" aria-expanded={on} onClick={() => setOpen(on ? '' : s.id)} className="w-full flex items-center gap-3 text-left min-h-[76px] px-[18px] py-3"><span className="flex-1 min-w-0"><span className="block text-t4 font-bold [overflow-wrap:anywhere]">{s.name}</span><span className={`block mt-0.5 text-cap font-medium ${e && e.n <= 30 ? 'text-danger !font-bold' : 'text-soft'}`}>{sub(s)}</span></span><Icon.ChevronDown size={18} className={`q-chev transition-transform ${on ? 'rotate-180' : ''}`} /></button>{on && <One s={s} reload={reload} />}</li>) })}</ul></div>) })}
    </section>)
}
