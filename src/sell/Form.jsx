// Form.jsx — the papers, one short step at a time. Every step is saved when you tap Next, so coming back lands where you stopped.
import { useEffect, useRef, useState } from 'react'
import { useApp } from '../store'
import { saveSeller, sendSeller, KINDS } from '../db/sellers.js'
import * as router from '../router'
import { tick, success } from '../fx'
import { Page, Bite, Field, Icon } from '../ui'
import { AREAS } from '../places'
import Paper from './Paper'
import { day, nice, kindOf, hasPaper, stepsFor, stepOf, stepInNote, wrong, say } from './words'

const KEYS = ['kind', 'name', 'food', 'area', 'legal_name', 'license_no', 'license_until', 'inspected_on', 'insured_until', 'kitchen_name', 'kitchen_phone', 'phone', 'instagram', 'allergens']
const PAPER_WORDS = { license: 'your license', inspection: 'the inspection', kitchen: 'the letter', insurance: 'your insurance' }

export default function Form({ seller, onLeave, onSent, reload }) {
  const { uid, setSheet } = useApp(), fix = seller?.state === 'fix'
  const [f, setF] = useState(() => Object.fromEntries(KEYS.map(k => [k, seller?.[k] || '']))), [papers, setPapers] = useState(seller?.papers || [])
  const list = stepsFor(f.kind), s = { papers }
  const first = () => stepsFor(seller?.kind).find(x => x.id !== 'send' && Object.keys(wrong(x, f, s)).length)?.id || 'send'
  const [at, setAt] = useState(() => (fix ? stepInNote(seller.note) : seller ? first() : 'who')), [back, setBack] = useState(false) // back = came here to change one thing: Next returns to the list
  const i = Math.max(0, list.findIndex(x => x.id === at)), step = list[i]
  const [err, setErr] = useState({}), [all, setAll] = useState(''), [busy, setBusy] = useState(false), [sending, setSending] = useState(false), [missing, setMissing] = useState([])
  const root = useRef(null), here = useRef(true), mounted = useRef(false)
  useEffect(() => { here.current = true; return () => { here.current = false } }, [])
  const goTo = (id, changing = false) => { setErr({}); setAll(''); setBack(changing); setAt(id) }
  // A new step starts at its top, and a screen reader hears its name.
  useEffect(() => { if (!mounted.current) { mounted.current = true; return } root.current?.closest('.layer')?.scrollTo(0, 0); const h = root.current?.querySelector('h1'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }) } }, [at])
  const previous = () => (back || (fix && at !== 'send') ? goTo('send') : i > 0 && !fix ? goTo(list[i - 1].id) : onLeave())
  // The phone's own Back button goes one step too, not out of the whole form.
  const inner = fix ? at !== 'send' : back || i > 0, prev = useRef(previous); prev.current = previous
  useEffect(() => { if (!inner) return undefined; router.pushLayer(); return router.onLayerBack(() => prev.current()) }, [inner, at])
  useEffect(() => { if (!inner) router.popLayer() }, [inner])

  const set = k => e => { const v = e?.target ? e.target.value : e; setF(o => ({ ...o, [k]: v })); setErr(o => ({ ...o, [k]: undefined })); setAll('') }
  const toFirstWrong = () => requestAnimationFrame(() => { const el = root.current?.querySelector('[aria-invalid=true]'); if (!el) return; el.scrollIntoView({ block: 'center' }); (el.matches('input,textarea,select') ? el : el.closest('.sell-paper, .sell-kinds')?.querySelector('button'))?.focus({ preventScroll: true }) })
  const failed = r => {
    if (r.reason === 'birthday') setSheet({ type: 'born' })
    if (r.reason === 'bad' && r.field && step.fields.includes(r.field)) { setErr({ [r.field]: 'Check this one.' }); toFirstWrong(); return }
    if (r.reason === 'locked') reload()
    setAll(say(r))
  }
  const next = async () => {
    if (busy || sending) return
    const w = wrong(step, f, s); setErr(w); setAll(''); if (Object.keys(w).length) { toFirstWrong(); return }
    setBusy(true)
    const r = await saveSeller(Object.fromEntries(step.fields.map(k => [k, String(f[k]).trim() || null])))
    if (!here.current) return; setBusy(false)
    if (!r.ok) { failed(r); return }
    tick(); setMissing(m => m.filter(k => !step.fields.includes(k) && step.paper !== k))
    // Changing the kind can add the kitchen step: then that comes first.
    const gap = step.id === 'who' && back && stepsFor(f.kind).find(x => x.id === 'kitchen' && Object.keys(wrong(x, f, s)).length)
    if (gap) goTo('kitchen', true); else if (back || fix) goTo('send'); else goTo(stepsFor(f.kind)[i + 1].id)
  }
  const send = async () => {
    if (busy) return
    const short = list.filter(x => x.id !== 'send' && Object.keys(wrong(x, f, s)).length)
    if (short.length) { setMissing(short.map(x => x.paper || x.fields[0])); setAll('Something is still missing. It is marked above.'); return }
    setBusy(true); setAll('')
    const r = await sendSeller()
    if (!here.current) return
    if (r.ok) { success(); await onSent(); return }
    setBusy(false)
    if (r.reason === 'missing' || r.reason === 'expired') { setMissing(r.missing || []); setAll(r.reason === 'expired' ? 'One of your dates has passed. It is marked above.' : 'Something is still missing. It is marked above.'); return }
    failed(r)
  }

  const field = (k, label, p) => <Field label={label} value={f[k]} onChange={set(k)} error={err[k]} enterKeyHint="next" {...p} />
  const date = (k, label, p) => <Field label={label} type="date" value={f[k]} onChange={set(k)} error={err[k]} {...p} />
  const paper = id => <Paper uid={uid} kind={id} label={PAPER_WORDS[id]} had={papers.find(p => p.kind === id)} error={err.paper}
    onBusy={v => here.current && setSending(v)} onDone={p => { if (!here.current) return; setPapers(l => [...l.filter(x => x.kind !== p.kind), p]); setErr(o => ({ ...o, paper: undefined })); setAll('') }} />

  const BODY = {
    who: () => <>
      <div className="sell-kinds" role="radiogroup" aria-label="What are you" aria-invalid={!!err.kind || undefined}>{KINDS.map(k => <button key={k.id} type="button" role="radio" aria-checked={f.kind === k.id} onClick={() => { tick(); set('kind')(k.id) }}><span>{k.label}</span>{f.kind === k.id && <Icon.Check size={18} />}</button>)}</div>
      {err.kind && <p role="alert" className="text-ui font-semibold text-danger -mt-2">{err.kind}</p>}
      {field('name', 'Business name', { maxLength: 80, autoCapitalize: 'words', autoComplete: 'organization' })}
      {field('food', 'What food', { maxLength: 60, placeholder: 'Tacos and aguas frescas', enterKeyHint: 'done' })}
      <div><label htmlFor="sell-where" className="eyebrow block">Where you usually are</label>
        <span className="relative block mt-1.5"><select id="sell-where" className="field sell-select w-full pl-4 pr-11 outline-none" value={f.area} onChange={set('area')} aria-invalid={!!err.area || undefined}><option value="">Pick a neighborhood</option>{[...new Set([...Object.keys(AREAS), 'All over Philly', ...(f.area ? [f.area] : [])])].map(a => <option key={a}>{a}</option>)}</select><span aria-hidden className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none"><Icon.ChevronDown size={20} /></span></span>
        {err.area && <p role="alert" className="mt-1.5 text-ui font-semibold text-danger">{err.area}</p>}</div>
    </>,
    license: () => <>
      {field('legal_name', 'Name on the license', { maxLength: 100, autoCapitalize: 'words' })}
      {field('license_no', 'License number', { maxLength: 40, autoCapitalize: 'characters', autoCorrect: 'off', spellCheck: false })}
      {date('license_until', 'Good until')}
      {paper('license')}
    </>,
    inspection: () => <>{date('inspected_on', 'Date of the latest health inspection', { max: day() })}{paper('inspection')}</>,
    kitchen: () => <>
      {field('kitchen_name', 'Kitchen name', { maxLength: 100, autoCapitalize: 'words' })}
      {field('kitchen_phone', 'Kitchen phone', { type: 'tel', autoComplete: 'off', maxLength: 30, hint: 'We call them to ask if you cook there.' })}
      {paper('kitchen')}
    </>,
    insurance: () => <>{date('insured_until', 'Insured until')}{paper('insurance')}</>,
    contact: () => <>
      {field('phone', 'Your phone', { type: 'tel', autoComplete: 'tel', maxLength: 30, hint: 'For us. It is not on your page.' })}
      {field('instagram', 'Instagram (optional)', { maxLength: 40, autoCapitalize: 'none', autoCorrect: 'off', spellCheck: false, placeholder: '@yourname' })}
      <div><label htmlFor="sell-allergens" className="eyebrow block">Allergens in your food</label>
        <textarea id="sell-allergens" rows={3} maxLength={400} className="field sell-area mt-1.5 w-full px-4 py-3 outline-none" value={f.allergens} onChange={set('allergens')} aria-invalid={!!err.allergens || undefined} aria-describedby="sell-allergens-n" placeholder="Milk, wheat, peanuts" />
        <p id="sell-allergens-n" role={err.allergens ? 'alert' : undefined} className={`mt-1.5 ${err.allergens ? 'text-ui font-semibold text-danger' : 'text-cap text-muted'}`}>{err.allergens || 'Nuts, milk, wheat, shellfish and so on. Write none if there are none.'}</p></div>
    </>,
    send: () => <>
      <p className="text-body font-medium">Tap anything to change it.</p>
      <ul className="sell-list">{list.filter(x => x.id !== 'send').map(x => {
        const bad = Object.keys(wrong(x, f, s)).length > 0 || missing.some(k => stepOf(k)?.id === x.id)
        const lines = { who: [f.name, [kindOf(f.kind)?.label, f.food].filter(Boolean).join(', '), f.area], license: [f.legal_name, f.license_no && `No. ${f.license_no}`, f.license_until && `Good until ${nice(f.license_until)}`], inspection: [f.inspected_on && `Inspected ${nice(f.inspected_on)}`], kitchen: [f.kitchen_name, f.kitchen_phone], insurance: [f.insured_until && `Insured until ${nice(f.insured_until)}`], contact: [f.phone, f.instagram, f.allergens && `Allergens: ${f.allergens}`] }[x.id].filter(Boolean)
        return <li key={x.id}><button type="button" onClick={() => goTo(x.id, true)} data-bad={bad || undefined}>
          <span className="min-w-0 flex-1"><span className="block text-t4 font-bold">{x.label}</span>{lines.map((l, n) => <span key={n} className="block text-cap font-medium text-soft [overflow-wrap:anywhere]">{l}</span>)}{x.paper && hasPaper(s, x.paper) && <span className="block text-cap font-medium text-soft">{/\.pdf$/.test(papers.find(p => p.kind === x.paper).path) ? 'PDF added' : 'Photo added'}</span>}{bad && <span className="block text-cap font-bold text-danger">Needs a look</span>}</span>
          <Icon.ChevronRight size={18} /></button></li>
      })}</ul>
      <p className="text-cap font-medium text-soft">Sending means these are yours and true. We check them by hand.</p>
    </>,
  }
  const sendStep = at === 'send'
  return (
    <div ref={root} className="h-full">
      <Page testid="sell-form" tone="burger_2" title={step.title} onBack={previous} foot={<div className="wide:mx-auto wide:w-full wide:max-w-[560px]">
        {all && <p role="alert" className="mb-2 text-ui font-semibold text-danger">{all}</p>}
        <Bite busy={busy} disabled={sending} icon={sendStep ? <Icon.Check /> : <Icon.Arrow />} onClick={sendStep ? send : next}>{sendStep ? (fix ? 'Send again' : 'Send') : 'Next'}</Bite></div>}>
        {fix && <div className="sell-note" data-testid="fix-note"><p className="text-cap font-bold">We wrote</p><p className="mt-0.5 text-t4 font-bold [overflow-wrap:anywhere]">{seller.note || 'Please look it over and send it again.'}</p></div>}
        <form className="px-5 pt-5 pb-6 space-y-5" data-step={at} noValidate onSubmit={e => { e.preventDefault(); if (!sendStep) next() }}>
          {BODY[at]()}
          <button type="submit" className="sr-only" tabIndex={-1} aria-hidden="true">Next</button>
        </form>
        {at === 'who' && !back && !seller && <p className="px-5 pb-4 text-cap font-medium text-soft">Saved each time you tap Next. You can stop and come back.</p>}
      </Page>
    </div>)
}
