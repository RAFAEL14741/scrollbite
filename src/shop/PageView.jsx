// PageView.jsx — a shop's page as guests see it, and as its owner changes it (PageEdit.jsx draws the same thing with Editing around it).
// The order never changes and an empty part is not there: nothing on it can look unfinished.
import { useState } from 'react'
import { useApp } from '../store'
import { legOf, mapsUrl } from '../places'
import { clockAt } from '../hours'
import { useFrame } from '../fit'
import { useLayout } from '../layout'
import { priceOf, shopState, shopWeek, specialDays } from '../db/shops'
import { Icon } from '../ui'
import { FACTS, Part, picSmall } from './PageParts'
import { dishPad, heroOf, ShopHero, ShopSign } from './Hero'
import { MenuShelf } from './Menu'

export const Fact = ({ label, children, href, act, aria, onClick }) => (
  <div className="fact flex items-start gap-3 py-[17px] border-b border-hair first:border-t"><span className="w-[72px] shrink-0 text-cap font-semibold text-muted pt-px">{label}</span><span className="flex-1 min-w-0 text-[16px] leading-5 font-bold [overflow-wrap:anywhere]">{children}</span>
    {href && <a href={href} aria-label={aria} onClick={onClick} target={/^http/.test(href) ? '_blank' : undefined} rel="noreferrer" className="btn-text -my-3">{act}</a>}</div>)
const tidy = u => u.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '').slice(0, 40)

/** Open now, in one line: a green dot when the door is open. */
export const OpenLine = ({ st }) => (!st.known ? (st.holiday ? 'Holiday, call before you go' : null) : <span className="inline-flex items-center gap-2">{st.open && <span aria-hidden className="w-[9px] h-[9px] rounded-full bg-neon shrink-0" />}{st.label}</span>)

function Hours({ place, page, st, now }) {
  const [all, setAll] = useState(false), rows = shopWeek(place, page), days = specialDays(page); if (!rows && !days.length) return null
  const own = !!page.week, many = rows && rows.length > 2
  return (
    <Fact label="Open">
      {days.map(d => <span key={d.day} className="flex flex-wrap justify-between gap-x-4 mb-1.5"><span className="text-accent">{d.when}</span><span className="ml-auto text-right tabular text-accent">{d.text}</span></span>)}
      {rows && (many && !all ? <button type="button" onClick={() => setAll(true)} className="flex w-full items-center justify-between gap-3 text-left -my-3 min-h-11 font-bold">{st.known ? st.label : 'See the week'}<Icon.ChevronDown size={18} /></button>
        : rows.map(([d, t]) => <span key={d} className="flex flex-wrap justify-between gap-x-4 [&+&]:mt-1">{rows.length > 1 && <span className="font-medium text-soft">{d}</span>}<span className={`tabular ${rows.length > 1 ? 'ml-auto text-right' : ''}`}>{t}</span></span>))}
      {!st.known && now.holiday && <span className="block mt-0.5 text-cap font-semibold text-muted">Holiday today, hours may be different.</span>}
      {!own && rows && <span className="block mt-1 text-mini font-semibold text-muted">From the map</span>}
    </Fact>)
}

/** Today's special, on the shop's own sign. It goes away by itself. */
export function Special({ page }) {
  const s = page.special; if (!s) return null
  const left = Date.parse(s.ends_at); if (left <= Date.now()) return null
  const photo = s.photo_path || page.dishes?.find(d => d.id === s.dish_id)?.photo_path, end = clockAt(left)
  return (
    <section className="mt-7 flex items-end" data-testid="special"><ShopSign sign={page.sign} className="sp"><span className="block text-cap font-bold">Only today</span><span className="block mt-1 display name text-t2">{s.title}</span><span className="block mt-1.5 text-ui font-bold">{[s.cents != null && priceOf(s), `until ${end}`].filter(Boolean).join(', ')}</span></ShopSign>
      {photo && <img src={picSmall(photo)} alt="" className="sp-pic" />}</section>)
}

/** slots: top (round buttons), notes (friends, been), clips, ask, reviews, foot. All of them are drawn by Place.jsx. */
export default function PageView({ place, page, cover, rating, top, notes, clips, ask, reviews, foot, crop, onAllergy }) {
  const { spot, now, leaveFor } = useApp(), W = Math.min(useFrame(), 480), land = useLayout() === 'land', leg = legOf(place, spot, now), st = shopState(place, page, now), kind = heroOf(page), photo = kind === 'photo' || (kind === 'example' && !!cover), food = (place.cuisine || '').split(',')[0], E = !!page.editing
  const facts = FACTS.filter(([k]) => page.facts?.[k]), phone = page.phone || place.phone?.split(/[;,]/)[0], site = page.website || place.website, away = leg.real ? `${leg.mins} minute${leg.mins === 1 ? '' : 's'} away` : ''
  return (
    <div className="shop-page" data-sign={page.sign || 'slab'}>
      <ShopHero place={place} page={page} top={top} crop={crop} cover={cover} />
      <div className={`px-5 ${photo ? 'mt-[62px]' : 'mt-7'}`} style={photo || land ? undefined : { minHeight: W < 360 ? 74 : 104, paddingRight: dishPad(W) }}>
        {photo && <Part id="known" text={{ cls: 'human text-say', before: 'Known for ' }} on={!!page.known} empty={<span className="human text-say2 text-muted">Known for...</span>}><p className="human text-say text-balance mb-3">Known for {page.known}</p></Part>}
        <Part id="hours" className="!w-fit"><p className="text-body font-bold"><OpenLine st={st} />{!st.known && !st.holiday && (E ? 'Add your hours' : food || 'Food')}</p></Part>
        <p className="mt-0.5 text-ui font-medium text-soft">{[rating, food, away || null].filter(Boolean).join(', ')}</p>
        {kind === 'example' && !cover && <p data-testid="example" className="mt-2 text-mini font-semibold text-muted">Example dish</p>}
        {notes}
      </div>
      <div className="px-5"><Part id="line" text={{ cls: 'line-say pt-6', quote: true }} on={!!page.line} empty={<p className="line-say text-muted pt-6">One line, in your own words</p>}><figure className="pt-6"><blockquote className="line-say">&ldquo;{page.line}&rdquo;</blockquote>{page.signed && <figcaption className="line-by">{page.signed}</figcaption>}</figure></Part></div>
      <Special page={page} />
      <Part id="menu" on={!!page.dishes?.length} empty={<div className="px-5 pt-9"><h2 className="display name text-t1 text-muted">Menu</h2><p className="mt-1 text-ui text-muted">Your dishes stand here, with your prices</p></div>}><MenuShelf place={place} page={page} onAllergy={onAllergy} /></Part>
      {clips}
      <section className="px-5 mt-9" data-testid="place-info">
        <Fact label={place.street || place.area ? 'Address' : 'Distance'} act="Map" href={mapsUrl(place)} aria={`${place.name} on the map`} onClick={() => leaveFor(place)}>{[place.street, place.area].filter(Boolean).join(', ') || leg.dist}{place.street && <span className="block mt-0.5 text-cap font-semibold text-muted">{leg.dist}</span>}</Fact>
        <Part id="week" on={!!(shopWeek(place, page) || page.days?.length)} empty={<p className="py-4 text-ui font-semibold text-muted">Your week</p>}><Hours {...{ place, page, st, now }} /></Part>
        <Part id="links" on={!!(phone || site || page.instagram || page.book_url)} empty={<p className="py-4 text-ui font-semibold text-muted">Phone, website, Instagram</p>}><div>
          {phone && <Fact label="Phone" act="Call" href={`tel:${phone.replace(/[^+\d]/g, '')}`} aria={`Call ${place.name}`}>{phone}</Fact>}
          {page.book_url && <Fact label="Table" act="Book" href={page.book_url} aria={`Book a table at ${place.name}`}>{tidy(page.book_url).split('/')[0]}</Fact>}
          {site && /^https?:\/\//.test(site) && <Fact label="Website" act="Open" href={site} aria={`${place.name} website`}>{tidy(site)}</Fact>}
          {page.instagram && <Fact label="Instagram" act="Open" href={`https://www.instagram.com/${page.instagram}/`} aria={`${place.name} on Instagram`}>@{page.instagram}</Fact>}</div></Part>
      </section>
      <Part id="facts" on={facts.length > 0} empty={<p className="px-5 pt-8 text-ui font-semibold text-muted">Good to know: parking, high chairs, halal</p>}><section className="pt-8 px-5" data-testid="facts"><h2 className="display text-t3">Good to know</h2><ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2.5">{facts.map(([k, w]) => <li key={k} className="flex items-center gap-2 text-ui font-semibold"><span aria-hidden className="w-6 h-6 rounded-full bg-gold text-on-gold grid place-items-center"><Icon.Check size={13} /></span>{w}</li>)}</ul></section></Part>
      {ask}{reviews}{foot}
    </div>)
}
