// OWNER MODE renderer: draws a restaurant page from its saved config (theme + ordered blocks + media).
// Customers see this; the owner editor shows the SAME component in a phone frame (preview = true).
// No saved config = template "classic" = the Comfort Food Light restaurant page (cover, logo, chips, Menu/Reviews/Info tabs).
import { useEffect, useState } from 'react'
import { ArrowLeft, Bookmark, Share2, Hand, Check, Plus, Clock, Pencil, Tag, MapPin, Navigation, Flame, Bike, UtensilsCrossed, Leaf } from 'lucide-react'
import DishArt from './DishArt'
import { useApp } from './store'
import { PEOPLE, TOP, MILES, ETA, dietOk, reviewsSync, dealFor, usePageConfig, ownsPlace, logPageEvent, openOwner, useOwnerState } from './api'
import { openState, hoursText, priceTag } from './hours'
import { Avatar, Rating } from './ui'
import { buzz } from './fx'
import { Reviews } from './Restaurant'
import { fontOf, onAccent, readable, toneOf } from './ownerConfig'

// Customer route wrapper: reads the saved config.
export default function RestaurantRoute({ r }) {
  const cfg = usePageConfig(r.id)
  useEffect(() => { if (!ownsPlace(r.id)) logPageEvent(r.id, 'views') }, [r.id]) // owners viewing their own page don't count
  return <RestaurantPage r={r} cfg={cfg} />
}

const dot = <span aria-hidden className="opacity-40">·</span>

export function RestaurantPage({ r, cfg, preview = false }) {
  const { s, set, back, setSwipe, setSheet, toggle: flip, say, now, heroFor, rating } = useApp()
  useOwnerState() // re-render when the menu changes
  const st = openState(r.id, now)
  const mine = s.picks[r.id] || []
  const toggle = id => set('picks', p => { const cur = p[r.id] || []; return { ...p, [r.id]: cur.includes(id) ? cur.filter(x => x !== id) : [...cur, id] } })
  const chosen = r.menu.filter(m => mine.includes(m.id) && !m.soldOut)
  const font = fontOf(cfg.theme.font), accent = cfg.theme.accent, ink = onAccent(accent), tone = toneOf(cfg.theme.hero)
  const atext = readable(accent, tone.bg)
  const vars = { '--color-accent': accent, '--on-accent': ink, '--accent-text': atext, '--color-bg': tone.bg, '--color-surface': tone.surface, '--color-raised': tone.raised, '--color-ink': tone.ink, '--color-muted': tone.muted, '--color-line': tone.line, '--pf': font.family, '--pfw': font.weight, '--pft': font.track, '--pfu': font.upper ? 'uppercase' : 'none', colorScheme: cfg.theme.hero === 'date' ? 'dark' : 'light' }
  const tabbed = cfg.theme.hero === 'classic'
  const [tab, setTab] = useState('menu')
  const pinned = r.menu.find(m => m.id === cfg.touches.pinned)
  const leadId = cfg.cover.dish || pinned?.id || heroFor(r.id)
  const lead = r.menu.find(m => m.id === leadId) || r.menu[0]
  const owner = !preview && ownsPlace(r.id)
  const ctx = { r, cfg, st, s, mine, toggle, lead, preview, accent, ink, atext, tone, owner, setSwipe, setSheet, flip, say, back, rating, savedPlace: !!s.savedPlaces[r.id] }
  const on = cfg.blocks.filter(b => b.on)
  const total = chosen.reduce((a, m) => a + m.price, 0)
  const label = cfg.touches.cta || `${r.cta} ${chosen.length} item${chosen.length > 1 ? 's' : ''}`
  const page = preview
    ? { className: 'relative h-full overflow-y-auto hide-scroll bg-bg text-ink', 'data-preview': r.id }
    : { 'data-page': `/r/${r.id}`, style: { viewTransitionName: `p-r-${r.id}`, viewTransitionClass: 'layer' }, className: 'layer z-30 text-ink' }
  // Classic (default) = the light app's layout: header, then Menu / Reviews / Info tabs. Owner blocks fill the tabs in order.
  const content = on.filter(b => b.id !== 'hero' && b.id !== 'reviews' && b.id !== 'hours')
  const tabs = [content.length && ['menu', 'Menu'], on.some(b => b.id === 'reviews') && ['reviews', 'Reviews'], ['info', 'Info']].filter(Boolean)
  const cur = tabs.some(t => t[0] === tab) ? tab : tabs[0][0]
  return (
    <div {...page} style={{ ...page.style, ...vars, containerType: 'size' }} data-template={cfg.template}>
      {tabbed ? <>
        <ClassicHero c={ctx} />
        <div className="sticky top-0 z-10 bg-bg pt-3 pb-2"><Tabs tabs={tabs} value={cur} onChange={setTab} c={ctx} /></div>
        <div className="mt-1">
          {cur === 'menu' && content.map(b => <Block key={b.id} id={b.id} c={ctx} />)}
          {cur === 'reviews' && <Block id="reviews" c={ctx} />}
          {cur === 'info' && <Info c={ctx} />}
        </div>
      </> : on.map(b => <Block key={b.id} id={b.id} c={ctx} />)}
      <div className="h-28" />
      {chosen.length > 0 && !preview && (
        <div className="sticky bottom-0 inset-x-0 px-4 pt-3 pb-[max(16px,env(safe-area-inset-bottom))] bg-bg border-t border-line fadein z-10">
          {st.open
            ? <button data-testid="order-cta" onClick={() => { logPageEvent(r.id, 'taps'); setSheet({ type: 'order', placeId: r.id, items: chosen, source: 'picks' }) }} className="btn btn-primary w-full !justify-between" style={{ color: ink }}>
                <span className="truncate">{label}{cfg.touches.cta ? ` · ${chosen.length}` : ''}</span><span className="tabular-nums">${total}</span></button>
            : <button onClick={() => say(`Your picks are saved. ${r.cta} after ${st.opens}`)} className="btn btn-secondary w-full !justify-between">
                <span className="inline-flex items-center gap-2"><Clock size={17} /> Opens {st.opens}</span><span className="text-cap text-muted">{chosen.length} saved · ${total}</span></button>}
        </div>)}
    </div>
  )
}

// Display font from the config (title font only; body stays Inter).
const pf = { fontFamily: 'var(--pf)', fontWeight: 'var(--pfw)', letterSpacing: 'var(--pft)', textTransform: 'var(--pfu)' }

function Block({ id, c }) {
  switch (id) {
    case 'hero': return <><Hero c={c} /><Actions c={c} /><Highlights c={c} /></>
    case 'signature': return <Signature c={c} />
    case 'special': return <Special c={c} />
    case 'deals': return <Deals c={c} />
    case 'menu': return <Menu c={c} />
    case 'story': return <Story c={c} />
    case 'gallery': return <Gallery c={c} />
    case 'hours': return <HoursMap c={c} />
    case 'reviews': return c.preview ? <ReviewsPeek c={c} /> : <div className="px-4 mt-4"><Reviews r={c.r} /></div>
    default: return null
  }
}

// ---------- cover media: approved video > own photo > dish photo ----------
function Cover({ c, cls = 'absolute inset-0' }) {
  const { cfg, lead, preview, r } = c
  const v = cfg.cover.kind === 'video' && cfg.cover.status === 'live' && cfg.cover.src
  const ph = cfg.cover.kind === 'photo' && cfg.cover.src
  return (
    <div data-hero={preview ? undefined : r.id} className={`${cls} overflow-hidden bg-surface`}>
      {v ? <video src={v} className="absolute inset-0 w-full h-full object-cover" autoPlay muted loop playsInline />
        : ph ? <img src={ph} alt="" className="absolute inset-0 w-full h-full object-cover" />
          : <DishArt mini iid={lead.id} />}
    </div>)
}

function TopBar({ c }) {
  const { preview, back, savedPlace, flip, say, setSheet, r, owner } = c
  return (
    <div className={`absolute top-[max(12px,env(safe-area-inset-top))] inset-x-3 z-10 flex justify-between ${preview ? 'pointer-events-none' : ''}`}>
      <button onClick={back} aria-label="Back" tabIndex={preview ? -1 : undefined} className="icon-btn !text-[#2B1D14]"><ArrowLeft size={21} /></button>
      <div className="flex gap-2">
        {owner && <button onClick={() => openOwner(r.id)} className="icon-btn !text-[#2B1D14]" aria-label="edit your page" data-testid="edit-page"><Pencil size={17} /></button>}
        <button onClick={() => { flip('savedPlaces', r.id); buzz(6); say(savedPlace ? 'Removed from saved places' : 'Place saved') }} tabIndex={preview ? -1 : undefined} className="icon-btn !text-[#2B1D14]" aria-label="save place" aria-pressed={savedPlace}><Bookmark size={19} fill={savedPlace ? '#2B1D14' : 'none'} /></button>
        <button onClick={() => setSheet({ type: 'share', text: `Share ${r.name} with a friend` })} tabIndex={preview ? -1 : undefined} className="icon-btn !text-[#2B1D14]" aria-label="share place"><Share2 size={18} /></button>
      </div>
    </div>)
}

const Logo = ({ c, size = 56, cls = '' }) => c.cfg.logo
  ? <img src={c.cfg.logo} alt={`${c.r.name} logo`} className={`rounded-full object-cover shrink-0 ${cls}`} style={{ width: size, height: size }} />
  : <span aria-hidden className={`rounded-full grid place-items-center shrink-0 ${cls}`} style={{ width: size, height: size, background: c.accent, color: c.ink, ...pf, fontSize: size * 0.44, lineHeight: 1 }}>{c.r.name[0]}</span>

function Meta({ c, center, light = true }) {
  const { r, st, rating } = c
  return (
    <div className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-cap ${light ? 'text-white/90' : 'text-muted'} ${center ? 'justify-center' : ''}`}>
      <Rating v={rating(r.id)} />{dot}<span>{r.cuisine}</span>{dot}
      <span aria-label={`price level ${priceTag(r.id).length} of 3`}>{priceTag(r.id)}</span>{dot}
      <span>{MILES[r.id] ? `${MILES[r.id]} mi` : r.hood}</span>{dot}
      <span data-testid="rest-open" className="inline-flex items-center gap-1.5">{st.open && <span className="w-1.5 h-1.5 rounded-full bg-open" />}{st.open ? st.label : `Closed, opens ${st.opens}`}</span>
    </div>)
}

function Hero({ c }) {
  const { r, cfg, lead } = c, t = cfg.touches, kind = cfg.theme.hero
  const badges = t.badges
  if (kind === 'diner') return (
    <header className="relative">
      <div className="relative h-[280px]"><Cover c={c} cls="absolute inset-0 rounded-b-[32px]" /><TopBar c={c} /></div>
      <div className="relative -mt-12 flex flex-col items-center text-center px-5">
        <Logo c={c} size={96} cls="ring-[5px] ring-bg" />
        <h1 className="mt-3 text-[34px] leading-[1.02]" style={pf}>{r.name}</h1>
        {t.tagline && <p className="mt-1.5 text-ui text-muted max-w-[300px]">{t.tagline}</p>}
        {badges.length > 0 && <div className="mt-3 flex flex-wrap justify-center gap-2">{badges.map(b => <span key={b} className="h-7 px-3 rounded-full border-2 text-mini font-extrabold uppercase tracking-wider inline-flex items-center" style={{ borderColor: c.atext, color: c.atext }}>{b}</span>)}</div>}
        <div className="mt-3"><Meta c={c} center light={false} /></div>
      </div>
    </header>)
  if (kind === 'street') return (
    <header className="relative h-[62cqh] min-h-[400px] max-h-[560px]">
      <Cover c={c} /><div className="absolute inset-0 scrim" /><TopBar c={c} />
      {badges[0] && <span className="absolute right-4 top-[72px] w-[86px] h-[86px] rounded-full grid place-items-center text-center text-mini font-extrabold uppercase leading-tight px-2 rotate-[10deg]" style={{ background: c.accent, color: c.ink }}>{badges[0]}</span>}
      <div className="absolute inset-x-0 bottom-0 px-4 pb-4">
        {cfg.logo && <Logo c={c} size={44} cls="mb-2" />}
        <h1 className="text-[clamp(44px,15vw,64px)] leading-[0.92] text-white" style={pf}>{r.name}</h1>
        {t.tagline && <div className="mt-2.5 inline-block -rotate-[1.5deg] px-3 py-1.5 text-ui font-extrabold uppercase tracking-wide" style={{ background: c.accent, color: c.ink }}>{t.tagline}</div>}
        <div className="mt-3"><Meta c={c} /></div>
      </div>
    </header>)
  if (kind === 'bakery') return (
    <header className="relative pt-[max(64px,calc(env(safe-area-inset-top)+56px))] px-5 text-center">
      <TopBar c={c} />
      <div className="relative mx-auto w-[74%] max-w-[300px] aspect-[4/5]"><Cover c={c} cls="absolute inset-0 rounded-t-full rounded-b-[20px]" />
        <span className="absolute -bottom-6 left-1/2 -translate-x-1/2"><Logo c={c} size={56} cls="ring-4 ring-bg" /></span></div>
      <h1 className="mt-9 text-[36px] leading-[1.02]" style={pf}>{r.name}</h1>
      {t.tagline && <p className="mt-1.5 text-body italic text-muted" style={{ fontFamily: 'var(--pf)' }}>{t.tagline}</p>}
      {badges.length > 0 && <div className="mt-2.5 text-mini font-bold uppercase tracking-[.14em]" style={{ color: c.atext }}>{badges.join('  ·  ')}</div>}
      <div className="mt-3"><Meta c={c} center light={false} /></div>
    </header>)
  if (kind === 'date') return (
    <header className="relative h-[72cqh] min-h-[440px] max-h-[620px]">
      <Cover c={c} /><div className="absolute inset-0 bg-black/30" /><div className="absolute inset-0 scrim" /><TopBar c={c} />
      <div className="absolute inset-x-0 bottom-0 px-6 pb-6 text-center">
        {badges.length > 0 && <div className="text-mini font-semibold uppercase tracking-[.22em] text-white/80">{badges.join('  /  ')}</div>}
        <h1 className="mt-2 text-[40px] leading-[1] italic text-white" style={pf}>{r.name}</h1>
        <div className="mx-auto mt-3 h-px w-12" style={{ background: c.accent }} />
        {t.tagline && <p className="mt-3 text-ui text-white/85">{t.tagline}</p>}
        <div className="mt-3"><Meta c={c} center /></div>
      </div>
    </header>)
  return <ClassicHero c={c} />
}

// Classic = the Comfort Food Light header: short cover, logo coin over its edge, name, info chips, one big action.
const logoBg = id => ['#D63E1E', '#B5532A', '#15803D', '#7A3E1D', '#C77B00'][[...id].reduce((a, ch) => a + ch.charCodeAt(0), 0) % 5]
function ClassicHero({ c }) {
  const { r, cfg, st, rating, setSwipe, preview } = c, t = cfg.touches
  const nRev = reviewsSync(r.id).length + (c.s.reviews[r.id] || []).length
  const friends = PEOPLE.filter(f => c.s.friends[f.id] && (f.most.placeId === r.id || f.goTo.placeId === r.id))
  return (
    <header>
      <div className="relative h-[230px]"><Cover c={c} /><div className="absolute inset-x-0 bottom-0 h-24 pointer-events-none" style={{ background: 'linear-gradient(to top, rgb(43 29 20 / .45), transparent)' }} /><TopBar c={c} /></div>
      <div className="px-4 relative">
        {cfg.logo ? <Logo c={c} size={80} cls="-mt-10 relative z-[1] border-4 border-bg card-shadow" />
          : <span className="-mt-10 relative z-[1] w-20 h-20 rounded-full grid place-items-center text-[36px] border-4 border-bg card-shadow" style={{ ...pf, background: cfg.updated ? c.accent : logoBg(r.id), color: cfg.updated ? c.ink : '#fff' }} aria-hidden>{r.name[0]}</span>}
        <h1 className="text-t1 mt-2" style={pf}>{r.name}</h1>
        {t.tagline && <p className="text-ui text-muted mt-1">{t.tagline}</p>}
        {t.badges.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{t.badges.map(b => <span key={b} className="h-7 px-3 rounded-full text-mini font-bold inline-flex items-center" style={{ background: c.accent, color: c.ink }}>{b}</span>)}</div>}
        <div className="mt-3 flex items-center gap-2 overflow-x-auto hide-scroll -mx-4 px-4" data-testid="rest-chips">
          <span className="chip !h-9"><Rating v={rating(r.id)} cls="text-[17px] !gap-1.5" /><span className="text-muted font-medium">({nRev})</span></span>
          <span className="chip !h-9">{r.cuisine}</span>
          <span className="chip !h-9" aria-label={`price level ${priceTag(r.id).length} of 3`}>{priceTag(r.id)}</span>
          {ETA[r.id] && <span className="chip !h-9"><Bike size={15} aria-hidden />{ETA[r.id]} min</span>}
          <span data-testid="rest-open" className="chip !h-9">{st.open && <span className="w-2 h-2 rounded-full bg-open" />}{st.open ? st.label : `Opens ${st.opens}`}</span>
        </div>
        <button onClick={() => setSwipe(true)} tabIndex={preview ? -1 : undefined} className={`btn btn-primary w-full mt-4 ${preview ? 'pointer-events-none' : ''}`} style={{ color: c.ink }}><Hand size={19} /> Swipe the menu</button>
        {!st.open && <div className="mt-3 rounded-md bg-surface px-4 py-3 text-cap flex gap-2.5"><Clock size={17} className="shrink-0 mt-px text-muted" /><span>Closed right now. You can still swipe the menu and pick dishes, then {r.cta === 'Book' ? 'book' : 'order'} after {st.opens}.</span></div>}
        {friends.length > 0 && (
          <div className="mt-4 flex items-center gap-3" data-testid="friends-here">
            <span className="flex">{friends.slice(0, 3).map((f, k) => <span key={f.id} style={{ marginLeft: k ? -8 : 0 }}><Avatar name={f.name} color={f.color} cls="w-8 h-8 text-[14px] ring-2 ring-bg" /></span>)}</span>
            <span className="text-cap text-muted">{friends.map(f => f.name).join(', ')} go{friends.length === 1 ? 'es' : ''} here a lot</span>
          </div>)}
      </div>
      <Highlights c={c} />
    </header>)
}
// Segmented tabs (same look as ui.jsx Seg) in the page's own accent.
const Tabs = ({ tabs, value, onChange, c }) => (
  <div className={`flex rounded-full bg-raised card-shadow p-1 mx-4 ${c.preview ? 'pointer-events-none' : ''}`} role="tablist">
    {tabs.map(([id, label]) => <button key={id} role="tab" aria-selected={value === id} tabIndex={c.preview ? -1 : undefined} onClick={() => onChange(id)} className={`flex-1 rounded-full h-10 text-cap font-semibold ${value === id ? '' : 'text-muted'}`} style={value === id ? { background: c.accent, color: c.ink } : undefined}>{label}</button>)}
  </div>)
function Info({ c }) {
  const { r, cfg } = c
  return (
    <div className="px-4 pt-2">
      <ul className="space-y-2" data-testid="info-tab">
        <li className="tile flex items-center gap-3"><MapPin size={20} className="text-muted shrink-0" /><span className="text-ui font-semibold">{r.hood}{MILES[r.id] ? ` · ${MILES[r.id]} mi away` : ''}</span></li>
        <li className="tile flex items-center gap-3"><Clock size={20} className="text-muted shrink-0" /><span className="text-ui font-semibold">{hoursText(r.id)}</span></li>
        <li className="tile flex items-center gap-3"><UtensilsCrossed size={20} className="text-muted shrink-0" /><span className="text-ui font-semibold">{r.menu.length} {r.unit === 'booked' ? 'services' : 'dishes'}</span></li>
      </ul>
      {cfg.blocks.some(b => b.id === 'hours' && b.on) && <div className="-mx-4"><HoursMap c={c} /></div>}
    </div>)
}

function Actions({ c }) {
  const { r, st, setSwipe, preview, ink } = c
  const friends = PEOPLE.filter(f => c.s.friends[f.id] && (f.most.placeId === r.id || f.goTo.placeId === r.id))
  return (
    <div className="px-4 pt-4">
      <div className={`flex gap-2 ${preview ? 'pointer-events-none' : ''}`}>
        <button onClick={() => setSwipe(true)} tabIndex={preview ? -1 : undefined} className="btn btn-primary flex-1 min-w-0 !px-3" style={{ color: ink }}><Hand size={19} /> Swipe the menu</button>
        <button onClick={() => document.getElementById('reviews')?.scrollIntoView({ behavior: 'smooth', block: 'start' })} tabIndex={preview ? -1 : undefined} className="btn btn-secondary !px-4 shrink-0">Reviews</button>
      </div>
      <div className="mt-3 text-cap text-muted">{r.hood} · {hoursText(r.id)} · {r.menu.length} {r.unit === 'booked' ? 'services' : 'dishes'}</div>
      {!st.open && <div className="mt-3 rounded-md bg-surface px-4 py-3 text-cap flex gap-2.5"><Clock size={17} className="shrink-0 mt-px text-muted" /><span>Closed right now. You can still swipe the menu and pick dishes, then {r.cta === 'Book' ? 'book' : 'order'} after {st.opens}.</span></div>}
      {friends.length > 0 && (
        <div className="mt-4 flex items-center gap-3" data-testid="friends-here">
          <span className="flex">{friends.slice(0, 3).map((f, k) => <span key={f.id} style={{ marginLeft: k ? -8 : 0 }}><Avatar name={f.name} color={f.color} cls="w-8 h-8 text-[14px] ring-2 ring-bg" /></span>)}</span>
          <span className="text-cap text-muted">{friends.map(f => f.name).join(', ')} go{friends.length === 1 ? 'es' : ''} here a lot</span>
        </div>)}
    </div>)
}

function Highlights({ c }) {
  const hl = c.cfg.touches.highlights.filter(h => c.r.menu.some(m => m.id === h.dish))
  if (!hl.length) return null
  return (
    <div className="mt-5 flex gap-4 px-4 overflow-x-auto hide-scroll" data-testid="highlights">
      {hl.map(h => (
        <div key={h.dish + h.label} className="flex flex-col items-center gap-1.5 w-[68px] shrink-0">
          <span className="w-[64px] h-[64px] rounded-full p-[3px]" style={{ boxShadow: `inset 0 0 0 2px ${c.accent}` }}><span className="block w-full h-full rounded-full overflow-hidden"><DishArt thumb iid={h.dish} /></span></span>
          <span className="text-mini font-semibold truncate max-w-full">{h.label || 'New'}</span>
        </div>))}
    </div>)
}

const AddBtn = ({ m, c, cls = '' }) => {
  const on = c.mine.includes(m.id)
  if (m.soldOut) return <span className={`h-8 px-3 rounded-full bg-surface text-mini font-bold uppercase tracking-wide text-muted inline-flex items-center shrink-0 ${cls}`}>Sold out</span>
  return <button onClick={() => { c.toggle(m.id); buzz(5) }} tabIndex={c.preview ? -1 : undefined} className={`w-10 h-10 rounded-full grid place-items-center shrink-0 ${on ? '' : 'bg-surface text-ink'} ${cls}`} style={on ? { background: c.accent, color: c.ink } : undefined} aria-label={on ? `remove ${m.name}` : 'add item'} aria-pressed={on}>{on ? <Check size={18} strokeWidth={2.6} /> : <Plus size={18} />}</button>
}
const H3 = ({ children, eyebrow, c }) => (
  <div className="mb-3">{eyebrow && <div className="text-mini font-extrabold uppercase tracking-[.12em] mb-1" style={{ color: c.atext }}>{eyebrow}</div>}<h3 className="text-[22px] leading-[1.1]" style={pf}>{children}</h3></div>)

function Signature({ c }) {
  const m = c.r.menu.find(x => x.id === c.cfg.touches.pinned) || c.r.menu.find(x => x.id === TOP[c.r.id]) || c.r.menu[0]
  return (
    <section className="px-4 mt-7" data-block="signature">
      <H3 c={c} eyebrow="Signature">{m.name}</H3>
      <div className="relative rounded-lg overflow-hidden aspect-[4/3]"><div className="absolute inset-0"><DishArt mini iid={m.id} /></div></div>
      <div className="mt-3 flex items-center gap-3"><p className="flex-1 min-w-0 text-ui text-muted">{m.desc}</p><span className="text-body font-bold tabular-nums">${m.price}</span><AddBtn m={m} c={c} /></div>
    </section>)
}

function Special({ c }) {
  const m = c.r.menu.find(x => x.id === c.cfg.special.itemId)
  if (!m) return c.preview ? <Hint text="Today's special: pick a dish in Menu" /> : null
  return (
    <section className="px-4 mt-6" data-block="special">
      <div className="rounded-lg bg-raised card-shadow p-3 flex items-center gap-3" style={{ boxShadow: `inset 4px 0 0 ${c.accent}, 0 2px 4px #2B1D1408, 0 12px 32px #2B1D1415` }}>
        <div className="w-[72px] h-[72px] rounded-md overflow-hidden shrink-0"><DishArt thumb iid={m.id} /></div>
        <div className="flex-1 min-w-0">
          <div className="text-mini font-extrabold uppercase tracking-[.12em] inline-flex items-center gap-1" style={{ color: c.atext }}><Flame size={12} /> Today only</div>
          <div className="text-body font-bold leading-tight truncate" style={pf}>{m.name}</div>
          <div className="text-cap text-muted truncate">{c.cfg.special.note || m.desc}</div>
        </div>
        <div className="flex flex-col items-end gap-1"><span className="text-ui font-bold tabular-nums">${m.price}</span><AddBtn m={m} c={c} /></div>
      </div>
    </section>)
}

function Deals({ c }) {
  const d = dealFor(c.r.id, c.s)
  if (!d) return c.preview ? <Hint text="Deals: none running right now" /> : null
  return (
    <section className="px-4 mt-6" data-block="deals">
      <div className="rounded-lg p-4 flex items-center gap-4" style={{ background: c.accent, color: c.ink }}>
        <Tag size={26} className="shrink-0" />
        <div className="min-w-0"><div className="text-[26px] leading-none" style={pf}>{d.label}</div><div className="text-cap font-semibold mt-1 opacity-80">Taken off at checkout</div></div>
      </div>
    </section>)
}

function Menu({ c }) {
  const { r, cfg } = c
  const cats = [...new Set(r.menu.map(m => m.cat))]
  const grid = cfg.theme.menuStyle === 'grid', cards = !grid && cfg.theme.hero === 'classic'
  const popular = [...r.menu].filter(m => !m.soldOut).sort((a, b) => b.orders - a.orders).slice(0, 3)
  const tags = m => (m.tags?.length > 0 || cfg.special.itemId === m.id || TOP[r.id] === m.id) && (
    <div className="flex flex-wrap gap-1 mt-1">
      {cfg.special.itemId === m.id && <span className="text-mini font-bold uppercase tracking-wide" style={{ color: c.atext }}>Today</span>}
      {TOP[r.id] === m.id && <span className="text-mini font-bold uppercase tracking-wide" style={{ color: c.atext }}>Most ordered</span>}
      {(m.tags || []).map(t => <span key={t} className="text-mini font-semibold text-muted">{t}</span>)}
    </div>)
  return (
    <div className={`px-4 ${cards ? 'mt-3' : 'mt-7'}`} data-block="menu">
      {cards && popular.length > 1 && (
        <section className="mb-6" data-testid="popular-strip">
          <h3 className="text-t3 mb-2" style={pf}>Popular</h3>
          <div className="flex gap-3 overflow-x-auto hide-scroll -mx-4 px-4 scroll-px-4 snap-x">{popular.map(m => { const on = c.mine.includes(m.id); return (
            <button key={m.id} onClick={() => { c.toggle(m.id); buzz(5) }} tabIndex={c.preview ? -1 : undefined} aria-pressed={on} aria-label={`${m.name}, $${m.price}`} className="relative snap-start shrink-0 w-[140px] h-[176px] rounded-md overflow-hidden text-left">
              <DishArt mini iid={m.id} /><span className="absolute inset-0 scrim-soft" />
              <span className="absolute left-2.5 bottom-2.5 right-2.5 text-white"><span className="block text-cap font-bold leading-tight line-clamp-2">{m.name}</span><span className="block display text-[20px]">${m.price}</span></span>
              {on && <span className="absolute top-2 right-2 w-7 h-7 rounded-full grid place-items-center" style={{ background: c.accent, color: c.ink }}><Check size={15} strokeWidth={3} /></span>}
            </button>) })}</div>
        </section>)}
      {cats.map(cat => (
        <section key={cat} className="mb-6">
          <h3 className={cards ? 'text-t3 mb-2' : 'text-[22px] leading-[1.1] mb-2'} style={pf}>{cat}</h3>
          {cards ? (
            <ul className="space-y-3">
              {r.menu.filter(m => m.cat === cat).map(m => (
                <li key={m.id} className={`flex items-center gap-3 p-2.5 rounded-md bg-raised card-shadow ${m.soldOut ? 'opacity-60' : ''}`} data-item={m.id}>
                  <div className="relative w-24 h-24 rounded-sm overflow-hidden shrink-0"><DishArt thumb iid={m.id} />{(TOP[r.id] === m.id || cfg.special.itemId === m.id) && <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-1 h-6 px-2 rounded-full text-mini font-bold" style={{ background: c.accent, color: c.ink }}><Flame size={11} aria-hidden />{cfg.special.itemId === m.id ? 'Today' : 'Top'}</span>}</div>
                  <div className="flex-1 min-w-0">
                    <div className="text-body font-semibold leading-tight line-clamp-2">{m.name}</div>
                    <div className="text-cap text-muted truncate mt-0.5">{m.desc}</div>
                    <div className="mt-1.5 flex items-center gap-2 min-w-0"><span className="display text-[20px] tabular-nums">${m.price}</span>{r.category === 'food' && !m.added && dietOk(m.id, ['vegetarian']) && <Leaf size={15} className="text-muted shrink-0" aria-label="vegetarian" />}{m.tags?.length > 0 && <span className="text-mini font-semibold text-muted truncate">{m.tags.join(' · ')}</span>}</div>
                  </div>
                  <AddBtn m={m} c={c} cls={m.soldOut ? '' : '!w-11 !h-11'} />
                </li>))}
            </ul>
          ) : grid ? (
            <ul className="grid grid-cols-2 gap-3">
              {r.menu.filter(m => m.cat === cat).map(m => (
                <li key={m.id} className={m.soldOut ? 'opacity-55' : ''} data-item={m.id}>
                  <div className="relative aspect-square rounded-md overflow-hidden"><div className="absolute inset-0"><DishArt mini iid={m.id} /></div><span className="absolute right-2 bottom-2"><AddBtn m={m} c={c} /></span></div>
                  <div className="mt-1.5 text-ui font-semibold leading-tight line-clamp-2">{m.name}</div>
                  <div className="text-cap font-semibold tabular-nums">${m.price}</div>{tags(m)}
                </li>))}
            </ul>
          ) : (
            <ul className="divide-y divide-line">
              {r.menu.filter(m => m.cat === cat).map(m => (
                <li key={m.id} className={`flex items-center gap-3 py-3 ${m.soldOut ? 'opacity-55' : ''}`} data-item={m.id}>
                  <div className="w-16 h-16 rounded-sm overflow-hidden shrink-0"><DishArt thumb iid={m.id} /></div>
                  <div className="flex-1 min-w-0">
                    <div className="text-ui font-semibold leading-tight">{m.name}</div>
                    <div className="text-cap text-muted truncate mt-0.5">{m.desc}</div>
                    <div className="text-cap mt-1 flex items-center gap-2"><span className="font-semibold tabular-nums">${m.price}</span></div>{tags(m)}
                  </div>
                  <AddBtn m={m} c={c} />
                </li>))}
            </ul>)}
        </section>))}
    </div>)
}

function Story({ c }) {
  const { cfg, r } = c, st = cfg.story
  if (!st.text) return c.preview ? <Hint text="Our story: add it in Page" /> : null
  return (
    <section className="px-4 mt-7" data-block="story">
      <H3 c={c} eyebrow="Our story">{st.title || `The people behind ${r.name}`}</H3>
      <div className="flex gap-4 items-start">
        <div className="w-[104px] h-[128px] rounded-md overflow-hidden shrink-0 bg-surface">{st.photo ? <img src={st.photo} alt={st.by || 'Owner'} className="w-full h-full object-cover" /> : <div className="w-full h-full grid place-items-center"><Logo c={c} size={64} /></div>}</div>
        <div className="min-w-0"><p className="text-ui leading-relaxed text-ink/90">{st.text}</p>{st.by && <p className="mt-2 text-cap font-semibold" style={{ color: c.atext }}>{st.by}</p>}</div>
      </div>
    </section>)
}

function Gallery({ c }) {
  const list = c.r.menu.filter(m => !m.soldOut).slice(0, 8)
  return (
    <section className="mt-7" data-block="gallery">
      <div className="px-4"><H3 c={c}>From the kitchen</H3></div>
      <div className="flex gap-2 overflow-x-auto hide-scroll px-4 snap-x">
        {list.map((m, i) => <div key={m.id} className={`relative shrink-0 snap-start rounded-md overflow-hidden ${i % 3 === 0 ? 'w-[180px] h-[220px]' : 'w-[132px] h-[220px]'}`}><div className="absolute inset-0"><DishArt mini iid={m.id} /></div></div>)}
      </div>
    </section>)
}

function HoursMap({ c }) {
  const { r, st } = c
  const q = encodeURIComponent(`${r.name} ${r.hood} Philadelphia`)
  return (
    <section className="px-4 mt-7" data-block="hours">
      <H3 c={c}>Hours & map</H3>
      <div className="rounded-lg overflow-hidden bg-raised card-shadow">
        <svg viewBox="0 0 360 140" className="block w-full h-[140px]" aria-hidden>
          <rect width="360" height="140" style={{ fill: c.tone.surface }} />
          {[18, 64, 112].map(y => <rect key={y} x="0" y={y} width="360" height="7" style={{ fill: c.tone.raised }} />)}
          {[40, 130, 238, 320].map(x => <rect key={x} x={x} y="0" width="7" height="140" style={{ fill: c.tone.raised }} />)}
          <rect x="146" y="76" width="76" height="30" rx="4" style={{ fill: c.tone.bg }} />
          <path d="M0 140 L120 40 L150 0" style={{ stroke: c.tone.raised }} strokeWidth="12" fill="none" />
          <circle cx="184" cy="60" r="20" fill={c.accent} opacity=".22" />
          <path d="M184 34c-9 0-16 7-16 16 0 12 16 26 16 26s16-14 16-26c0-9-7-16-16-16z" fill={c.accent} /><circle cx="184" cy="50" r="5.5" fill={c.ink} />
        </svg>
        <div className="p-3 flex items-center gap-3">
          <div className="flex-1 min-w-0">
            <div className="text-ui font-semibold inline-flex items-center gap-1.5"><MapPin size={14} /> {r.hood}, Philadelphia</div>
            <div className="text-cap text-muted mt-0.5 inline-flex items-center gap-1.5">{st.open && <span className="w-1.5 h-1.5 rounded-full bg-open" />}{hoursText(r.id)} · {st.open ? 'Open now' : 'Closed now'}</div>
          </div>
          <a href={`https://www.google.com/maps/search/?api=1&query=${q}`} target="_blank" rel="noreferrer" tabIndex={c.preview ? -1 : undefined} className="btn btn-sm border border-line shrink-0"><Navigation size={14} /> Directions</a>
        </div>
      </div>
    </section>)
}

// The real reviews block is long; the phone preview shows its head so the order of blocks reads clearly.
function ReviewsPeek({ c }) {
  return <section className="px-4 mt-7"><H3 c={c}>Reviews</H3><div className="tile !p-4 flex items-center gap-3"><span className="display text-[34px] leading-none">{c.rating(c.r.id).toFixed(1)}</span><span className="text-cap text-muted">Ratings and written reviews from customers</span></div></section>
}
const Hint = ({ text }) => <div className="mx-4 mt-6 rounded-md border border-dashed border-line px-4 py-3 text-cap text-muted">{text}</div>
