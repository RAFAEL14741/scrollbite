// PageFind.jsx — where it is, when it is open, how to reach it. Said the way a sign on a door says it: the street big, the week as seven days you can tap, and buttons that do it.
// The same on a page from the map and on a page a shop made itself.
import { useState } from 'react'
import { clock } from '../hours'
import { Icon } from '../ui'
import { Part } from './PageParts'
import '../shop-page.css'

const DAY = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const tidy = u => u.replace(/^https?:\/\/(www\.)?/, '').replace(/\/.*$/, ''), S = p => <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="currentColor">{p.children}</svg>
export const PhoneGlyph = () => <S><path d="M6.700 2.600l2.500.2c.7.100 1.200.6 1.300 1.300l.5 3.300c.1.600-.1 1.100-.6 1.500L8.600 10.300a12.500 12.500 0 0 0 5.100 5.100l1.400-1.800c.4-.5.9-.7 1.500-.6l3.300.5c.7.100 1.200.6 1.300 1.300l.2 2.500a3.600 3.600 0 0 1-3.800 3.900C9.900 20.700 3.300 14.100 2.800 6.400a3.600 3.600 0 0 1 3.900-3.800z" /></S>
const said = l => (!l?.length ? 'closed' : l.map(([a, b]) => (b - a >= 1440 ? 'all day' : `${clock(a)} to ${clock(b)}`)).join(', '))

/** week = 7 lists of [open, close] minutes, Monday first. Today is picked; tap another day to read it. */
export function Week({ week, now, days = [], note }) {
  const [d, setD] = useState(now.day), here = d === now.day, special = here && days[0]?.when === 'Today' ? days[0] : null
  return (
    <div className="pt-6" data-testid="week">
      <div className="week" role="group" aria-label="Opening hours">{DAY.map((n, i) => <button key={n} type="button" aria-pressed={i === d} aria-label={`${n}, ${said(week[i])}`} data-shut={week[i].length ? undefined : ''} data-today={i === now.day || undefined} onClick={() => setD(i)}><span>{n.slice(0, i === 3 || i > 4 ? 2 : 1)}</span></button>)}</div>
      <p className="mt-2.5 text-t4 font-bold tabular">{here ? 'Today' : DAY[d]}, {special ? special.text.toLowerCase() : said(week[d])}</p>
      {days.filter(x => x !== special).map(x => <p key={x.day} className="mt-1 text-ui font-bold text-accent">{x.when}: {x.text.toLowerCase()}</p>)}
      {(note || now.holiday) && <p className="mt-0.5 text-cap font-medium text-muted">{now.holiday && !special ? 'Holiday today, hours may be different.' : note}</p>}
    </div>)
}
/** links = { phone, site, instagram, book }. Rows without anything are not there. */
export default function Find({ place, dist, map, onMap, week, days, now, note, links = {} }) {
  const street = [place.street, place.area].filter(Boolean).join(', '), { phone, site, instagram, book } = links, web = site && /^https?:\/\//.test(site), any = phone || web || instagram || book
  return (
    <section className="px-5 pt-9" data-testid="place-info">
      <a href={map} onClick={onMap} target="_blank" rel="noreferrer" aria-label={`${place.name} on the map${street ? `: ${street}` : ''}`} className="find-street">
        <span className="flex-1 min-w-0"><span className="block display name text-t2">{street || 'On the map'}</span><span className="block mt-1 text-ui font-medium text-soft">{dist}</span></span><span aria-hidden className="find-pin"><Icon.Pin size={26} /></span></a>
      <Part id="week" on={!!(week || days?.length)} empty={<p className="pt-6 text-ui font-semibold text-muted">Your week, day by day</p>}>{week ? <Week {...{ week, now, days, note }} /> : days?.map(x => <p key={x.day} className="mt-4 text-t4 font-bold">{x.when}: {x.text.toLowerCase()}</p>)}</Part>
      <Part id="links" on={!!any} empty={<p className="pt-6 text-ui font-semibold text-muted">Phone, website, Instagram</p>}><div className="pt-5 flex flex-wrap gap-2">
        {phone && <a className="btn btn-outline" data-size="md" href={`tel:${phone.replace(/[^+\d]/g, '')}`} aria-label={`Call ${place.name}`}><PhoneGlyph />{phone}</a>}
        {book && <a className="btn btn-outline" data-size="md" href={book} target="_blank" rel="noreferrer">Book a table</a>}
        {web && <a className="btn btn-outline" data-size="md" href={site} target="_blank" rel="noreferrer" aria-label={`${place.name} website`}><span className="truncate max-w-[230px]">{tidy(site)}</span><Icon.External size={16} /></a>}
        {instagram && <a className="btn btn-outline" data-size="md" href={`https://www.instagram.com/${instagram}/`} target="_blank" rel="noreferrer" aria-label={`${place.name} on Instagram`}>@{instagram}</a>}</div></Part>
    </section>)
}
