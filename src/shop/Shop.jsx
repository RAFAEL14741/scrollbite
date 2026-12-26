// Shop.jsx — the owner's side, /shop/:key and its parts: tonight (first), menu, page, answers, month, team. One account: this is a door in You, not a second login.
// Every part gets the same props:
//   shop   { place_id, key, name, role: 'owner' | 'helper', live, tone }     place  the place as the app knows it (it has its id)
//   page   what guests see (db/shops.js getPage), null while there is none   owner  true for an owner and for Rafael
//   go(part)  opens another part: go('menu'), go('page'), go('')             reload()  asks the server again for page and team
import { useEffect, useState } from 'react'
import { useApp } from '../store'
import { isPractice } from '../demo'
import { byKey } from '../places'
import { TONES } from '../cuts'
import { flagsNow } from '../db/account'
import { getPage, myShops, useMyShops, useShopPage, useShopsFailed } from '../db/shops'
import { ems } from '../fit'
import { Icon, IconButton, Bite, Bone, Button, Failed, FoodTile, Logo, Sheet, useBar } from '../ui'
import { Quiet } from '../quiet/parts'
import { wear } from '../quiet/state'
import Pop from './Pop'
import { Moon, Phone, Plate } from './icons'
import { shopTone } from './Hero'
import { Strip, useOut } from './Practice'
import Tonight from './Tonight'
import Answers from './Answers'
import Month from './Month'
import Team from './Team'
import Page from './Page'
import Menu from './MenuEdit'
import '../shop.css'

const PARTS = { '': Tonight, tonight: Tonight, answers: Answers, menu: Menu, month: Month, team: Team, page: Page }
/** The shop this phone was in last, so a phone behind the counter opens on Tonight again. null = not in a shop. */
const LAST = 'sb-shop', stay = key => { try { if (key) localStorage.setItem(LAST, key); else localStorage.removeItem(LAST) } catch { /* it opens on Watch then */ } }

const Door = ({ label, sub, onClick }) => <button type="button" className="sh-door row-press" onClick={onClick}><span className="flex-1 min-w-0"><span className="block text-t4 font-bold">{label}</span><span className="block mt-0.5 text-cap font-medium text-soft">{sub}</span></span><Icon.ChevronRight size={18} className="text-muted" /></button>
/** Which shop, and what is behind it. Going somewhere replaces the sheet's own step in the history, so it is not closed first. */
function Doors({ shop, shops, owner, onClose, go, leave }) {
  const { nav } = useApp()
  return (
    <Sheet title={shops.length > 1 ? 'Your shops' : shop.name} onClose={onClose}>
      {shops.length > 1 && <ul className="-mx-5">{shops.map(s => <li key={s.key}><button type="button" aria-current={s.key === shop.key || undefined} onClick={() => (s.key === shop.key ? onClose() : nav(`/shop/${s.key}`, { replace: true }))} className="row-press w-full min-h-20 px-5 py-2 flex items-center gap-4 text-left"><span style={wear(shopTone(s, s))} className="sh-pip"><FoodTile place={s} size={56} /></span><span className="flex-1 min-w-0"><span className="block text-t4 font-bold [overflow-wrap:anywhere]">{s.name}</span><span className="block mt-0.5 text-cap font-medium text-soft">{s.role === 'owner' ? 'You run it' : 'You help here'}{s.live ? '' : ', not live yet'}</span></span>{s.key === shop.key && <Icon.Check size={20} />}</button></li>)}</ul>}
      <div className="sh-doors">
        {owner && <Door label="This month" sub="Who came because of ScrollBite" onClick={() => go('month')} />}
        <Door label="Your team" sub={owner ? 'Add someone, or take someone off' : 'Who works on this page'} onClick={() => go('team')} />
        <Door label="See your page as a guest" sub={shop.live || shop.practice ? 'What hungry people see' : 'Only your team can open it until it is live'} onClick={() => nav(`/place/${shop.key}`)} />
      </div>
      <Button variant="text" className="mt-3" onClick={leave}>{shop.practice ? 'Back to what to try' : 'Back to ScrollBite'}</Button>
    </Sheet>)
}

export default function Shop({ k, part = '' }) {
  const { uid, me, guest, nav, go: tab, back, openKey, touch } = useApp(), own = useMyShops(uid), lost = useShopsFailed(uid), place = byKey(k), play = isPractice(place), shops = play ? undefined : own, out = useOut(), [fresh, setFresh] = useState(0), [bad, setBad] = useState(''), [doors, setDoors] = useState(false)
  const mine = shops?.find(s => s.key === k || s.place_id === k), admin = !!me?.is_admin, page = useShopPage(place), shop = play ? { place_id: place.id, key: k, name: place.name, cuisine: place.cuisine, kind: place.kind, role: 'owner', live: !!page?.live, tone: page?.tone, practice: true } : mine || (admin && place?.id ? { place_id: place.id, key: k, name: place.name, cuisine: place.cuisine, kind: place.kind, role: 'owner', live: !!page?.live, tone: page?.tone, rafael: true } : null)
  const load = () => { setBad(''); if (!place) openKey(k).then(p => { if (!p) setBad('none'); touch() }, () => setBad('net')); if (!play) myShops(uid, true) }
  useEffect(() => { if (!place) load() }, [k]) // eslint-disable-line react-hooks/exhaustive-deps
  const asked = play || !uid || own !== undefined; useEffect(() => { if (asked) return undefined; const f = () => document.hidden || myShops(uid, true); addEventListener('online', f); document.addEventListener('visibilitychange', f); return () => { removeEventListener('online', f); document.removeEventListener('visibilitychange', f) } }, [asked, uid])
  const onTeam = !!mine; useEffect(() => { if (onTeam) stay(k) }, [onTeam, k])
  const tone = shopTone(place || shop, page || shop); useBar(TONES[tone]?.[0])
  const go = p => p === part ? setDoors(false) : nav(`/shop/${k}${p ? '/' + p : ''}`, { replace: true }), leave = () => { if (play) { setDoors(false); out(); return } stay(''); setDoors(false); tab('you') }, reload = () => Promise.all([place?.id && getPage(place.id), myShops(uid, true)])
  if (guest && !play) return <Quiet title={'Sign in\nfirst'} tone="orange" food="burger_2" back={back} testid="shop-guest"><p className="mt-8 text-body font-semibold max-w-[320px]">This page is for the shop&#8217;s team.</p><Bite className="mt-6" onClick={() => nav('/signin')}>Sign in</Bite></Quiet>
  if (bad === 'none' || (shops && place && !shop)) return <Quiet title={'Kitchen\nonly'} tone="orange" food="pancakes" back={back} testid="shop-closed"><p className="mt-8 text-body font-semibold max-w-[320px]">This page is for the shop&#8217;s team. If you were on it, somebody took you off or the page was given back.</p><Bite className="mt-6" onClick={() => (place ? nav(`/place/${k}`, { replace: true }) : tab('watch'))}>{place ? 'See what guests see' : 'Back to ScrollBite'}</Bite></Quiet>
  if (!shop || !place) return <div className="min-h-full px-5 pt-[calc(env(safe-area-inset-top)+72px)]" aria-busy={!(bad === 'net' || lost)}>{bad === 'net' || (lost && !shop && !play) ? <><IconButton label="Back" className="-ml-2 mb-4" onClick={back}><Icon.Back size={22} /></IconButton><Failed className="!px-0" text="Your shop could not load." onRetry={load} /></> : <><Bone className="h-16 w-3/4" /><Bone className="h-52 w-full mt-6" /></>}</div>
  const owner = shop.role === 'owner', at = part.split('/')[0], C = (owner || !/^(page|month)$/.test(at)) && PARTS[at] || Tonight, props = { shop, place, page, owner, go, reload, part }, tall = Math.min(26, Math.floor(224 / Math.max(1, ems(shop.name))))
  if (C === Page) return <div style={wear(tone)} className="h-full"><Page {...props} /></div>
  const TABS = [['', 'Tonight', Moon], ...(play || flagsNow().ask ? [['answers', 'Answers', Icon.Chat]] : []), ['menu', 'Menu', Plate], ...(owner ? [['page', 'Page', Phone]] : [])], on = at === 'tonight' ? '' : at
  return (
    <div style={wear(tone)} className="sh" data-testid="shop">
      <header className="on-food sh-head">
        <button type="button" onClick={leave} aria-label={play ? 'Back to what to try' : 'Back to ScrollBite'} className="sh-out"><Icon.Back size={20} /><Logo size={28} className="text-current" /></button>
        <button type="button" onClick={() => setDoors(true)} aria-haspopup="dialog" aria-label={`${shop.name}: ${shops?.length > 1 ? 'switch shop, ' : ''}month and team`} className="sh-name"><span className="display truncate" style={{ fontSize: Math.max(18, tall) }}>{shop.name}</span><Icon.ChevronDown size={18} /></button>
        <IconButton label="See your page as a guest" onClick={() => nav(`/place/${k}`)}><Phone size={22} /></IconButton>
      </header>
      {play && <Strip onFresh={() => setFresh(n => n + 1)} />}
      <main className="sh-body"><C key={fresh} {...props} /></main>
      <nav className="sh-tabs" aria-label={shop.name}>{TABS.map(([id, label, Ic]) => <button key={id} type="button" aria-current={on === id ? 'page' : undefined} onClick={() => on !== id && go(id)}><Ic size={26} />{label}</button>)}</nav>
      {doors && <Pop onClose={() => setDoors(false)}>{close => <Doors {...{ shop, shops: shops || [], owner, go, leave }} onClose={close} />}</Pop>}
    </div>)
}
