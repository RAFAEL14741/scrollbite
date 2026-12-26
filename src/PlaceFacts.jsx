// PlaceFacts.jsx — <PlaceFacts place={p} /> : street, open or not, phone, website, menu. For every real place without its own shop page.
// Rule: what we do not know is not there. One quiet line says so, with a call when there is a phone.
import { useState } from 'react'
import { useApp } from './store'
import { isDemo } from './demo'
import { openState, weekOf, dayAfter, bigDay, clock } from './hours'
import { Icon, Button, H2, useCopy } from './ui'
import { tick } from './fx'
import './facts.css'

const DAY = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const web = u => /^https?:\/\//.test(u || ''), tel = t => (t || '').split(/[;,]/)[0].trim(), dial = t => `tel:${t.replace(/[^+\d]/g, '')}`
/** "+12156248886", "215-624-8886" -> "(215) 624-8886". Anything else stays as it is. */
const nice = t => { const m = /^\+?1?(\d{3})(\d{3})(\d{4})$/.exec(t.replace(/[^+\d]/g, '')); return m ? `(${m[1]}) ${m[2]}-${m[3]}` : t }
const said = l => (!l ? 'Not known' : !l.length ? 'Closed' : l.map(([a, b]) => (b - a >= 1440 ? 'All day' : `${clock(a)} to ${clock(b)}`)).join(', '))
const cash = n => `$${n % 1 ? n.toFixed(2) : n}`, date = ymd => new Date(ymd + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
/** "hours, phone or menu" of what is missing. */
const list = (l, word = 'or') => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} ${word} ${l.at(-1)}`)
/** "Checked Dec 23" when we looked up all that stands here, else what we did: "Address and phone checked Dec 23". '' = nothing of it. */
function checkedSay(f, shown) { const l = shown.filter(x => f?.ours?.includes(x[0])).map(x => x[1]), t = list(l, 'and'); return !l.length ? '' : l.length === shown.length ? `Checked ${date(f.checked)}` : `${t[0].toUpperCase() + t.slice(1)} checked ${date(f.checked)}` }
const Phone = () => <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M6.700 2.600l2.500.2c.7.100 1.200.6 1.300 1.300l.5 3.300c.1.600-.1 1.100-.6 1.500L8.600 10.300a12.500 12.500 0 0 0 5.100 5.100l1.400-1.800c.4-.5.900-.7 1.500-.6l3.300.5c.7.100 1.200.6 1.300 1.300l.2 2.500a3.600 3.600 0 0 1-3.800 3.900C9.900 20.700 3.300 14.100 2.800 6.400a3.600 3.600 0 0 1 3.900-3.800z" /></svg>
const Copy = () => <svg aria-hidden width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round"><rect x="8.500" y="8.500" width="12" height="12" rx="3" /><path d="M15.500 5.500a2 2 0 0 0-2-2h-8a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2" /></svg>

/** The seven days from today on: { name, today, text, special }. A day a source named (Dec 24) stands in its place. */
function daysOf(place, week, now) {
  const f = place.facts, own = f?.of && f.of === place.hours ? f.days : []
  return DAY.map((_, i) => { const d = (now.day + i) % 7, ymd = now.ymd && dayAfter(now.ymd, i), s = ymd && own.find(x => x.day === ymd); return { name: i ? DAY[d] : 'Today', today: !i, special: s || (ymd && bigDay(ymd)) ? date(ymd) : null, text: !s && ymd && bigDay(ymd) ? 'Holiday, call first' : said(s ? s.ranges : week?.[d]) } })
}
// The way to a shop's own order page. Off until Rafael has decided how ordering works (asked Dec 23 2026).
const ORDERS = false
export default function PlaceFacts({ place: p }) {
  const { now, setSheet } = useApp(), copy = useCopy(), [all, setAll] = useState(false); if (isDemo(p)) return null
  const f = p.facts, phone = tel(p.phone), week = p.gone ? null : weekOf(p.hours), st = openState(p, now), site = web(p.website) ? p.website : null, menu = web(f?.menu) ? f.menu : null, order = ORDERS && web(f?.order) ? f.order : null, dishes = f?.dishes || []
  const where = p.street && [p.street, 'Philadelphia, PA', f?.zip].filter(Boolean).join(', ').replace(/PA, (\d)/, 'PA $1'), priced = dishes.some(d => d[1] != null)
  const head = st.known ? st.label : week ? (st.holiday ? 'Holiday, call first' : 'Not sure about today') : null, missing = p.gone ? [] : [!week && 'hours', !p.street && 'address', !phone && 'phone', !menu && !site && 'menu'].filter(Boolean)
  const out = { target: '_blank', rel: 'noreferrer' }, nothing = missing.length === 4, checked = checkedSay(f, [p.street && ['street', 'address'], phone && ['phone', 'phone'], site && ['website', 'website'], week && ['hours', 'hours']].filter(Boolean))
  return (
    <section className="px-5 pt-9" data-testid="place-facts">
      {where && <div className="flex items-center gap-4"><p className="flex-1 min-w-0"><span className="block display name text-t2 [overflow-wrap:anywhere]">{p.street}</span><span className="block mt-1 text-ui font-medium text-soft">{where.slice(p.street.length + 2)}</span></p>
        <button type="button" className="fact-disc" aria-label={`Copy the address of ${p.name}`} onClick={() => copy(where, 'Address copied')}><Copy /></button></div>}
      {week && <div className={where ? 'mt-6' : ''}>
        <button type="button" className="fact-today" aria-expanded={all} onClick={() => { tick(); setAll(x => !x) }}><span className="flex-1 min-w-0"><span className="block text-t4 font-bold" data-testid="fact-open">{head}</span><span className="block mt-0.5 text-ui font-medium text-soft">{all ? 'The next seven days' : 'See the week'}</span></span><Icon.ChevronDown size={22} className={`transition-transform ${all ? 'rotate-180' : ''}`} /></button>
        {all && <dl className="fact-week fade-up" data-testid="fact-week">{daysOf(p, week, now).map(d => <div key={d.name} data-today={d.today || undefined}><dt>{d.name}{d.special && <span className="text-soft font-medium">, {d.special}</span>}</dt><dd>{d.text}</dd></div>)}</dl>}</div>}
      {(phone || site || menu || order) && <div className={`${where || week ? 'mt-5' : ''} flex flex-wrap gap-2.5`} data-testid="fact-links">
        {phone && <Button size="md" variant="outline" icon={<Phone />} href={dial(phone)} aria-label={`Call ${p.name}`}>{nice(phone)}</Button>}
        {menu && <Button size="md" variant="outline" href={menu} {...out} aria-label={`Menu of ${p.name}`}>{order === menu ? 'Menu and order' : 'Menu'}</Button>}
        {site && <Button size="md" variant="outline" href={site} {...out} aria-label={`Website of ${p.name}`}>Website</Button>}
        {order && order !== menu && <Button size="md" variant="outline" href={order} {...out} aria-label={`Order from ${p.name}`}>Order on their page</Button>}</div>}
      {dishes.length > 0 && <div className="mt-8" data-testid="fact-dishes"><div className="-mx-5"><H2>On their menu</H2></div>
        <ul className="mt-2">{dishes.map(([n, price, from]) => <li key={n} className="fact-dish"><span className="min-w-0 [overflow-wrap:anywhere]">{n}</span>{price != null && <span className="tabular shrink-0">{from ? 'from ' : ''}{cash(price)}</span>}</li>)}</ul>
        {priced && <p className="mt-2 text-cap font-medium text-muted">Prices from their own menu. They can change.</p>}</div>}
      {missing.length > 0 && <div className={`${nothing ? '' : 'mt-5'} flex items-center gap-4`} data-testid="fact-missing"><p className="flex-1 min-w-0 text-ui font-medium text-soft">{nothing ? 'We know the name and the spot, not more yet.' : `We do not know the ${list(missing)} yet.`}</p>{phone && !week && <a className="btn-text shrink-0" href={dial(phone)}>Call to ask</a>}</div>}
      <p className="mt-4 flex items-center flex-wrap gap-x-4 text-cap font-medium text-muted">{checked && <span data-testid="fact-checked">{checked}</span>}{!nothing && <button type="button" className="btn-text !text-cap" onClick={() => setSheet({ type: 'feedback', start: `${p.name}, this is wrong: `, screen: `/place/${p.key}` })}>This is wrong</button>}</p>
    </section>)
}
