// PageTrays.jsx — what comes up from below when a part of the page is lifted: only what that part needs, and the page above it answers at once.
import { useLayoutEffect, useRef, useState } from 'react'
import { useApp } from '../store'
import { isPractice } from '../demo'
import { FOODS, wear } from '../quiet/state'
import { ems } from '../fit'
import { buzz, tick } from '../fx'
import { clock, parseHours } from '../hours'
import { dayKey, setDay, specialDays, withBreak } from '../db/shops'
import { Bite, Button, Chip, Field, Food, Icon } from '../ui'
import { cutOf } from '../cuts'
import { shopTone, ShopSign, SIGNS } from './Hero'
import { FACTS, pic, picSmall } from './PageParts'
import { Snap } from './crop'
import { Stock } from './Practice'
import { Pics } from './icons'

/** Letters left. Quiet until it matters. */
export const Left = ({ n, max }) => <span className={`tabular text-cap font-bold ${max - n < 6 ? 'text-accent' : 'text-muted'}`} aria-live={max - n < 6 ? 'polite' : 'off'}>{max - n} left</span>

// ---- the top: photo or dish
export function PhotoTray({ place, view, kind, setKind, photo, crop, onFile, onUse, onDrop, busy, err, cut, admin }) {
  const dish = kind === 'dish', eg = cutOf(place).id
  if (photo) return (
    <div data-testid="crop-tray"><p className="text-ui font-semibold">{photo.warn || (photo.see ? 'Nice, the background is gone already.' : 'Drag it until it looks right. Pinch to come closer.')}</p>
      {err && <p role="alert" className="mt-2 text-ui font-semibold text-danger">{err}</p>}
      <div className="mt-4 flex items-center gap-2">{!photo.see && <><button type="button" aria-label="Closer" className="icon-btn !bg-raised" onClick={() => crop.current.zoom(1.25)}><Icon.Plus size={20} /></button><button type="button" aria-label="Further away" className="icon-btn !bg-raised" onClick={() => crop.current.zoom(0.8)}><svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d="M5 12h14" /></svg></button></>}<Bite full={false} className="flex-1" busy={busy} icon={<Icon.Check />} onClick={onUse}>{photo.warn ? 'Use it anyway' : 'Use this one'}</Bite></div>
      <Button variant="text" className="mt-1" onClick={onDrop}>Try another photo</Button></div>)
  return (
    <div>
      <div className="grid grid-cols-2 gap-3" role="group" aria-label="How your page starts">{[['photo', 'Photo on top', <span key="a" className="mini-hero">{view.cover_path || view.dish_path ? <img alt="" src={pic(view.cover_path || view.dish_path)} /> : <Food id={eg} px={132} className="mini-eg" />}<i /></span>], ['dish', 'Dish on your colour', <span key="b" className="mini-hero is-dish"><b />{view.cut_path || view.dish_path || view.cover_path ? <img alt="" src={pic(view.cut_path || view.dish_path || view.cover_path)} /> : <Food id={eg} px={78} className="mini-eg" />}</span>]].map(([k, label, art]) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => { tick(); setKind(k) }} className="pickcard">{art}<span className="text-cap font-bold">{label}</span></button>)}</div>
      <p className="mt-4 text-ui font-medium text-soft">{dish ? 'The whole plate, straight from above, on a plain table. We lay it on your color.' : 'Come close to the food. Next to a window, no flash.'}</p>
      {dish && cut?.state === 'waiting' && view.dish_path && !view.cut_path && <p className="mt-2 text-ui font-semibold" data-testid="cut-waits">{isPractice(place) ? 'In a real shop Rafael cuts it out by hand.' : 'Rafael cuts it out by hand.'} Until then it lies on a white plate.</p>}
      {dish && cut?.state === 'no' && <p role="status" className="mt-2 text-ui font-semibold text-danger">That photo cannot be cut out: {(cut.why || 'part of the plate is missing').toLowerCase()}. Try another one.</p>}
      {dish && admin && <p className="mt-2 text-cap font-medium text-soft">Rafael: a photo without a background becomes the cut-out at once. On an iPhone, hold the dish in Photos, then Share.</p>}
      {err && <p role="alert" className="mt-2 text-ui font-semibold text-danger">{err}</p>}
      <Snap onFile={onFile} busy={busy}>{({ take, pick }) => <div className="mt-4 flex items-stretch gap-2"><Button variant="outline" size="xl" className="!px-4" onClick={pick}><Pics size={22} />Pick one</Button><Bite full={false} className="flex-1" icon={<Icon.Camera />} busy={busy} onClick={take}>Take a photo</Bite></div>}</Snap>
      <Stock place={place} onFile={onFile} />
    </div>)
}

// ---- colour and sign
export function LookTray({ place, view, set, near }) {
  const tone = shopTone(place, view), short = place.name.split(/\s+/)[0].slice(0, 9)
  return (
    <div>
      <div className="tones" role="radiogroup" aria-label="Your color">{FOODS.map(([t, food, label]) => <button key={t} type="button" role="radio" aria-checked={tone === t} aria-label={`${label} ${t === near ? ', close to your photo' : ''}`} onClick={() => { buzz(6); set({ tone: t }) }} style={wear(t)}><span className="tone-disc"><Food id={food} px={42} eager /></span>{t === near && <span className="tone-near">Match</span>}</button>)}</div>
      <div className="mt-5 signs" role="radiogroup" aria-label="Your sign" style={wear(tone)}>{SIGNS.map(([k, label]) => <button key={k} type="button" role="radio" aria-checked={(view.sign || 'slab') === k} aria-label={label} onClick={() => { buzz(6); set({ sign: k }) }}><span className="sign-mini"><ShopSign sign={k}><span className="display" style={{ fontSize: Math.min(30, 92 / ems(short)), lineHeight: 1.1 }}>{short}</span></ShopSign></span><span className="text-cap font-bold">{label}</span></button>)}</div>
    </div>)
}

// ---- words
const STARTS = ['Since ', 'My mother ', 'We make ', 'Ask for ', 'Come early, ']
export function WordsTray({ id, view, set, problem, signRef }) {
  const v = view[id] || ''
  if (id === 'known') { const dishes = (view.dishes || []).slice(0, 5).map(d => d.name.toLowerCase()).filter(n => n.length <= 24); return (
    <div><div className="flex justify-between gap-4"><p className="text-ui font-semibold">What do people come back for?</p><Left n={v.length} max={28} /></div>{problem && <p role="alert" className="mt-2 text-ui font-semibold text-danger">{problem}</p>}
      {dishes.length > 0 ? <div className="mt-3 flex flex-wrap gap-2">{dishes.map(n => <button key={n} type="button" className="chip" onPointerDown={e => e.preventDefault()} onClick={() => set({ known: `the ${n}`.slice(0, 28) })}>the {n}</button>)}</div> : !v && <p className="mt-2 text-ui text-soft">Like: the tomato pie, soup at 2am, the green sauce.</p>}</div>) }
  return (
    <div><div className="flex justify-between gap-4"><p className="text-ui font-semibold">Say it like you say it at the counter.</p><Left n={v.length} max={80} /></div>{problem && <p role="alert" className="mt-2 text-ui font-semibold text-danger">{problem}</p>}
      {!v && <div className="mt-3 -mx-5 px-5 flex gap-2 overflow-x-auto hide-scroll">{STARTS.map(s => <button key={s} type="button" className="chip" onPointerDown={e => e.preventDefault()} onClick={() => set({ line: s })}>{s.trim()}...</button>)}</div>}
      <div ref={signRef}><Field className="mt-3" label="Signed by" placeholder="Rosa" maxLength={20} value={view.signed || ''} onChange={e => set({ signed: e.target.value }, false)} autoComplete="off" /></div></div>)
}

// ---- hours: a week you can read, times from the phone's own wheel
const DAY = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], hm = m => `${String(Math.floor((m % 1440) / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`, mm = t => { const [a, b] = t.split(':').map(Number); return a * 60 + b }
const Time = ({ value, onChange, label }) => <label data-press className="time"><span aria-hidden>{clock(value)}</span><input type="time" aria-label={label} value={hm(value)} step={900} onChange={e => e.target.value && onChange(mm(e.target.value))} /></label>
const Ranges = ({ day, list, onChange }) => <span className="flex flex-col items-end gap-1.5">{list.map(([a, b], i) => <span key={i} className="flex items-center gap-1.5"><Time label={`${day} opens`} value={a} onChange={v => onChange(list.map((r, k) => (k === i ? [v, b <= v ? b + 1440 : b - 1440 > v ? b - 1440 : b] : r)))} /><span className="text-cap text-muted">to</span><Time label={`${day} closes`} value={b} onChange={v => onChange(list.map((r, k) => (k === i ? [a, v <= a ? v + 1440 : v] : r)))} /></span>)}</span>
export const weekOf = (place, view) => view.week || parseHours(place.hours) || null
export function HoursTray({ place, view, set, fresh }) {
  const { say } = useApp(), week = weekOf(place, view) || DAY.map(() => []), [more, setMore] = useState(false), [d, setD] = useState(''), days = specialDays(view, 120)
  const put = (i, l) => set({ week: week.map((x, k) => (k === i ? l : x)) }), last = week.findLast?.(x => x.length) || [[660, 1260]], all = i => { tick(); set({ week: week.map(x => (x.length ? week[i] : x)) }) }
  const special = async (day, closed, ranges) => { const r = await setDay(place.id, day, closed, ranges); if (r.ok) { setD(''); fresh() } else say(r.say) }
  return (
    <div>
      {!view.week && weekOf(place, view) && <div className="mb-3 flex items-center justify-between gap-3"><p className="text-ui font-semibold">This is what the map says. Right?</p><Button size="md" onClick={() => set({ week })}>Yes</Button></div>}
      {!week.some(x => x.length) && <div className="mb-3"><p className="text-ui font-semibold">Which days are you open?</p><div className="mt-2.5 flex flex-wrap gap-2">{[['Every day', 0, 6], ['Mon to Sat', 0, 5], ['Mon to Fri', 0, 4], ['Tue to Sun', 1, 6]].map(([w, a, b]) => <button key={w} type="button" className="chip" onClick={() => { tick(); set({ week: DAY.map((_, i) => (i >= a && i <= b ? [[660, 1260]] : [])) }) }}>{w}</button>)}</div></div>}
      <ul className="-mx-5">{DAY.map((n, i) => { const on = week[i].length > 0, one = on && week.filter((x, k) => k !== i && x.length && JSON.stringify(x) !== JSON.stringify(week[i])).length > 1; return (
        <li key={n} className="wk-day"><label data-press className="flex items-center gap-3 min-h-11 flex-1 min-w-0"><span className="sw" data-on={on || undefined} aria-hidden><i /></span><input type="checkbox" role="switch" className="sr-only" aria-label={`${n} open`} checked={on} onChange={e => { tick(); put(i, e.target.checked ? last.map(r => [...r]) : []) }} /><span className={`text-body font-bold ${on ? '' : 'text-muted'}`}>{n}</span></label>
          {on ? <Ranges day={n} list={week[i]} onChange={l => put(i, l)} /> : <span className="text-ui font-semibold text-muted">Closed</span>}
          {on && <span className="basis-full flex justify-end gap-4 -mt-1">{i === week.findIndex(x => x.length) && one && <button type="button" className="btn-text !text-cap" onClick={() => all(i)}>Same on every open day</button>}{week[i].length < 2 ? more && withBreak(week[i][0]) && <button type="button" className="btn-text !text-cap" onClick={() => put(i, withBreak(week[i][0]))}>Break in the day</button> : <button type="button" className="btn-text !text-cap" onClick={() => put(i, [[week[i][0][0], week[i][1][1]]])}>No break</button>}</span>}</li>) })}</ul>
      {!more && <Button variant="text" onClick={() => setMore(true)}>We close in between</Button>}
      <h3 className="mt-5 display text-t3">One day is different</h3><p className="mt-1 text-ui text-soft">A holiday, a wedding, a broken oven. This shows right away.</p>
      {days.map(x => <div key={x.day} className="mt-2 min-h-11 flex items-center justify-between gap-3"><span className="text-body font-bold">{x.when}</span><span className="ml-auto text-ui font-semibold">{x.text}</span><button type="button" className="btn-text !text-cap" onClick={() => special(x.day, null)}>Undo</button></div>)}
      <div className="mt-3 flex flex-wrap items-center gap-2"><label data-press className="time !min-w-[150px]"><span aria-hidden>{d ? new Date(d + 'T12:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) : 'Pick the day'}</span><input type="date" aria-label="Which day" min={dayKey()} max={dayKey(120)} value={d} onChange={e => setD(e.target.value)} /></label>{d && <><Button size="md" onClick={() => special(d, true)}>Closed</Button><Button size="md" variant="outline" onClick={() => special(d, false, [[600, 900]])}>10am to 3pm</Button></>}</div>
    </div>)
}

// ---- good to know, links, menu
export const FactsTray = ({ view, set }) => <div><p className="text-ui font-semibold">Tap what is true.</p><div className="mt-3 flex flex-wrap gap-2">{FACTS.map(([k, w]) => <Chip key={k} on={!!view.facts?.[k]} onClick={() => { tick(); set({ facts: { ...view.facts, [k]: !view.facts?.[k] } }) }}>{w}</Chip>)}</div></div>
const LINK = [['phone', 'Phone', '(215) 555-0100', 'tel'], ['website', 'Website', 'https://', 'url'], ['instagram', 'Instagram', 'yourshop', 'text'], ['book_url', 'Book a table', 'https://', 'url']]
/** What the server takes for each link, and what is wrong with it otherwise. */
export const linkProblem = (k, v) => (!v ? '' : k === 'phone' ? (/^[+0-9() .-]{7,24}$/.test(v) ? '' : 'That does not look like a phone number.') : k === 'instagram' ? (/^[A-Za-z0-9_.]{1,30}$/.test(v) ? '' : 'Only the name, without the @.') : /^https:\/\/[^\s]{4,250}$/.test(v) ? '' : 'Start it with https://')
export function LinksTray({ place, view, set, waiting }) {
  return (
    <div><p className="text-ui font-medium text-soft">Rafael checks these first, so nobody can send your guests somewhere else. The old one stays until then.</p>
      {LINK.map(([k, label, ph, type]) => { const w = waiting.find(x => x.field === k), v = view[k] ?? ''; return <Field key={k} className="mt-4" label={label} type={type} inputMode={type} placeholder={(k === 'phone' && place.phone) || (k === 'website' && place.website) || ph} value={v} autoCapitalize="none" autoComplete="off" onChange={e => set({ [k]: k === 'instagram' ? e.target.value.replace(/^@|^https?:\/\/(www\.)?instagram\.com\//, '').replace(/\/$/, '') : e.target.value.trim() && e.target.value }, false)} error={linkProblem(k, v)} hint={w ? `Rafael is checking ${typeof w.new === 'string' ? w.new : 'this'}` : undefined} /> })}</div>)
}
export function MenuTray({ view, set, onDish, go, problem }) {
  const l = view.dishes || [], pick = l.find(d => d.id === view.pick_dish)
  return (
    <div>
      <p className="text-ui font-semibold">{l.length === 0 ? 'Start with the three you sell most.' : l.length < 3 ? `${3 - l.length} more and it looks like a menu.` : 'Tap a dish to change it.'}</p>
      <ul className="mt-3 -mx-5 px-5 flex gap-2.5 overflow-x-auto hide-scroll"><li><button type="button" className="tile-add" onClick={() => onDish(null)}><Icon.Plus size={26} /><span>Add a dish</span></button></li>{l.map(d => <li key={d.id}><button type="button" className="tile" onClick={() => onDish(d)} aria-label={`Change ${d.name}`}>{d.photo_path ? <img src={picSmall(d.photo_path)} alt="" /> : <span className="display">{d.name.slice(0, 1)}</span>}<span className="tile-name">{d.name}</span></button></li>)}</ul>
      {l.length > 1 && <><h3 className="mt-5 text-ui font-bold">Your pick, the one you would order</h3><div className="mt-2 -mx-5 px-5 flex gap-2 overflow-x-auto hide-scroll">{l.map(d => <Chip key={d.id} on={view.pick_dish === d.id} onClick={() => { tick(); set(view.pick_dish === d.id ? { pick_dish: null, pick_why: null } : { pick_dish: d.id }) }}>{d.name}</Chip>)}</div>
        {pick && <Field className="mt-3" label="Why this one?" maxLength={80} placeholder="It is my mom's sauce" value={view.pick_why || ''} onChange={e => set({ pick_why: e.target.value }, false)} autoComplete="off" error={problem} />}</>}
      {l.length > 2 && <Button variant="text" className="mt-2" onClick={() => go('menu')}>Order, prices, sold out</Button>}
    </div>)
}

/** Words typed where they stand: the same letters, the same size, the cursor in the middle of the page. */
export function InPlace({ value, onChange, max, text, label, placeholder, onDone }) {
  const area = useRef(null), before = useRef(null), [pad, setPad] = useState(0)
  useLayoutEffect(() => { setPad(before.current?.offsetWidth || 0); const a = area.current; a.focus({ preventScroll: true }); a.setSelectionRange(a.value.length, a.value.length) }, [])
  const cls = text.cls, show = (value || placeholder) + ' '
  return (
    <div className={`inplace ${cls}`}>{text.before && <span ref={before} className="inplace-before" aria-hidden>{text.before.replace(/ $/, '\u00a0')}</span>}
      <span aria-hidden className="inplace-ghost" style={{ textIndent: pad }}>{show}</span>
      <textarea ref={area} rows={1} value={value} aria-label={label} placeholder={placeholder} maxLength={max} enterKeyHint="done" autoComplete="off" autoCapitalize={text.before ? 'none' : 'sentences'} style={{ textIndent: pad }} onChange={e => onChange(e.target.value.replace(/\n/g, ' '))} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); onDone() } }} /></div>)
}
