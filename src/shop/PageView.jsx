// PageView.jsx — a shop's page as guests see it, and as its owner changes it (PageEdit.jsx draws the same thing with Editing around it).
// The order never changes and an empty part is not there: nothing on it can look unfinished.
import { useApp } from '../store'
import { isPractice } from '../demo'
import { legOf, mapsUrl } from '../places'
import { clockAt, parseHours } from '../hours'
import { useFrame } from '../fit'
import { useLayout } from '../layout'
import { priceOf, shopState, specialDays } from '../db/shops'
import { Icon } from '../ui'
import { FACTS, Part, picSmall } from './PageParts'
import { dishPad, heroOf, ShopHero, ShopSign } from './Hero'
import { MenuShelf } from './Menu'
import Find from './PageFind'

/** Open now, in one line: a green dot when the door is open. */
export const OpenLine = ({ st }) => (!st.known ? (st.holiday ? 'Holiday, call before you go' : null) : <span className="inline-flex items-center gap-2">{st.open && <span aria-hidden className="w-[9px] h-[9px] rounded-full bg-neon shrink-0" />}{st.label}</span>)

/** Today's special, on the shop's own sign. It goes away by itself. */
export function Special({ page }) {
  const s = page.special; if (!s) return null
  const left = Date.parse(s.ends_at); if (left <= Date.now()) return null
  const photo = s.photo_path || page.dishes?.find(d => d.id === s.dish_id)?.photo_path, end = clockAt(left)
  return (
    <section className="mt-7 flex items-end" data-testid="special"><ShopSign sign={page.sign} className="sp"><span className="block text-cap font-bold">Only today</span><span className="block mt-1 display name text-t2">{s.title}</span><span className="block mt-1.5 text-ui font-bold">{[s.cents != null && priceOf(s), `until ${end}`].filter(Boolean).join(', ')}</span></ShopSign>
      {photo && <img src={picSmall(photo)} alt="" className="sp-pic" />}</section>)
}

/** slots: top (round buttons), notes (friends, been), seller (full width, under the picture), clips, ask, reviews, foot. All of them are drawn by Place.jsx. */
export default function PageView({ place, page, cover, rating, top, notes, seller, clips, ask, reviews, foot, crop, onAllergy }) {
  const { spot, now, nav, say } = useApp(), W = Math.min(useFrame(), 480), land = useLayout() === 'land', leg = legOf(place, spot, now), st = shopState(place, page, now), kind = heroOf(page), photo = kind === 'photo' || (kind === 'example' && !!cover), food = (place.cuisine || '').split(',')[0], E = !!page.editing
  const facts = FACTS.filter(([k]) => page.facts?.[k]), phone = page.phone || place.phone?.split(/[;,]/)[0], site = page.website || place.website, away = leg.real ? `${leg.mins} minute${leg.mins === 1 ? '' : 's'} away` : ''
  return (
    <div className="shop-page" data-sign={page.sign || 'slab'}>
      <ShopHero place={place} page={page} top={top} crop={crop} cover={cover} />
      <div className={`px-5 ${photo ? 'mt-[62px]' : 'mt-7'}`} style={photo || land ? undefined : { minHeight: W < 360 ? 74 : 88, paddingRight: dishPad(W) }}>
        {photo && <Part id="known" text={{ cls: 'human text-say', before: 'Known for ' }} on={!!page.known} empty={<span className="human text-say2 text-muted">Known for...</span>}><p className="human text-say text-balance mb-3">Known for {page.known}</p></Part>}
        {!place.gone && !place.seller && <Part id="hours" className="!w-fit"><p className="text-body font-bold"><OpenLine st={st} />{!st.known && !st.holiday && (E ? 'Add your hours' : food || 'Food')}</p></Part>}
        <p className="mt-0.5 text-ui font-medium text-soft">{[rating, food, away || null].filter(Boolean).join(', ')}</p>
        {kind === 'example' && !cover && <p data-testid="example" className="mt-2 text-mini font-semibold text-muted">Example dish</p>}
        {notes}
      </div>
      {seller && <div className="px-5 mt-4">{seller}</div>}
      <div className="px-5"><Part id="line" text={{ cls: 'line-say pt-6', quote: true }} on={!!page.line} empty={<p className="line-say text-muted pt-6">One line, in your own words</p>}><figure className="pt-6"><blockquote className="line-say">&ldquo;{page.line}&rdquo;</blockquote>{page.signed && <figcaption className="line-by">{page.signed}</figcaption>}</figure></Part></div>
      <Special page={page} />
      <Part id="menu" on={!!page.dishes?.length} empty={<div className="px-5 pt-9"><h2 className="display name text-t1 text-muted">Menu</h2><p className="mt-1 text-ui text-muted">Your dishes stand here, with your prices</p></div>}><MenuShelf place={place} page={page} onAllergy={onAllergy} /></Part>
      {clips}
      {!place.away && <Find place={place} dist={isPractice(place) ? 'A made-up street' : away || leg.dist} map={mapsUrl(place)} onMap={e => { if (isPractice(place)) { say('This street is made up'); return } e.preventDefault(); nav(`/go/${place.key}`) }} week={place.seller ? null : page.week || parseHours(place.hours)} days={place.seller ? [] : specialDays(page)} now={now} note={page.week || place.seller ? '' : 'From the map'} links={{ phone, site, instagram: page.instagram, book: page.book_url }} />}
      <Part id="facts" on={facts.length > 0} empty={<p className="px-5 pt-8 text-ui font-semibold text-muted">Good to know: parking, high chairs, halal</p>}><section className="pt-8 px-5" data-testid="facts"><h2 className="display text-t3">Good to know</h2><ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2.5">{facts.map(([k, w]) => <li key={k} className="flex items-center gap-2 text-ui font-semibold"><span aria-hidden className="w-6 h-6 rounded-full bg-gold text-on-gold grid place-items-center"><Icon.Check size={13} /></span>{w}</li>)}</ul></section></Part>
      {ask}{reviews}{foot}
    </div>)
}
