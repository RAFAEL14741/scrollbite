// App.jsx — the shell: tabs that stay alive, a stack of pages over them, sheets, toast.
import { lazy, memo, Suspense, useDeferredValue, useEffect, useLayoutEffect, useRef, useState } from 'react'
import Watch from './Watch'
import { waiting } from './waiting'
import { later, laterFrom, laterPage, loadRest, restIn } from './later'
import Safe from './Safe'
import { flagsNow } from './db/flags'
import EdgeBack from './Edge'
import Dock, { useDock } from './Dock'
import { Provider, Still, useApp } from './store'
import { byKey } from './places'
import { foodById, foodOf, PAGE, tone } from './crave'
import { trail, parse } from './router'
import { Logo, setBar, Toast, TabBar, NavRail, Failed, Bone, BackBtn } from './kit'
import { useLayout } from './layout'
import { installText } from './fx'
installText()

// Every shared part and state on one page, for the people who build this. Only in the test build (npm run build:fake), at /parts.
const Parts = import.meta.env.MODE === 'fake' ? lazy(() => import('./Parts')) : null
const [Nudge, Discover, MapScreen, Friends, Person, You, Saved, Place, Go, CheckIn, CheckedIn, Create, Door, Privacy, Reset, NotFound, Sheets, Pick, Settings, EditMe, Remove, Terms, About, Chats, Chat, AskPage, TableCard, AskWatch, InboxWatch] = 'Nudge Discover MapScreen Friends Person You Saved Place Go CheckIn CheckedIn Create Door Privacy Reset NotFound Sheets Pick Settings EditMe Remove Terms About Chats Chat AskPage TableCard AskWatch InboxWatch'.split(' ').map(n => (/Nudge|Sheets|Discover|MapScreen|Friends|You|Saved|Pick/.test(n) ? later(n, undefined, /Nudge|Sheets/.test(n)) : /Watch$/.test(n) ? later(n, undefined, true) : laterPage(n)))
// The other screens: asked for the moment the first clip has its first picture (measured on a slow line: 1.2 s sooner than after it plays, and the clip is
// not a moment later; right after the first paint it would be 1.7 s later). A first touch asks at once (later.jsx).
const early = () => { removeEventListener('loadeddata', early, true); removeEventListener('error', early, true); loadRest().catch(() => {}) }
addEventListener('loadeddata', early, true); addEventListener('error', e => e.target?.matches?.('video,source') && early(), true)
setTimeout(() => loadRest().catch(() => {}), /\/t\/?$/.test(location.pathname) ? 20000 : 7000)
const Owner = laterFrom('desk', () => import('./Owner'), 'default')
const Plan = laterFrom('plan', () => import('./Plan'), 'default')
const Try = laterFrom('try', () => import('./try/Page'), 'default')
const [OrderPage, OrderStatus, StandinPay, ShopOrders] = ['OrderPage', 'OrderStatus', 'StandinPay', 'ShopOrders'].map(n => laterFrom('orders', () => import('./orders/Orders'), n)) // the demo shop only
// The first page, once per phone, over Watch while that loads. The same orange as the boot screen until its file is here; without it the app just opens.
const Boot = () => <div className="fixed inset-0 z-[45] grid place-items-center bg-[#FFB81C]"><Logo size={72} className="text-[#22130C]" /></div>
const Front = lazy(() => import('./try/Front').catch(() => ({ default: function Gone({ onDone }) { useEffect(onDone, []); return null } }))) // eslint-disable-line react-hooks/exhaustive-deps
const Sell = laterFrom('sell', () => import('./sell/Sell'), 'default')
const Shop = laterFrom('shop', () => import('./shop'), 'Shop'), Handover = laterFrom('shop', () => import('./shop'), 'Handover'), Menu = ({ p }) => <Place p={p} menu />
const SCREENS = { watch: memo(Watch), discover: memo(Discover), map: memo(MapScreen), friends: memo(Friends), you: memo(You), saved: memo(Saved) }

// Pages about a place wait until the place is known (a shared link can point at one this phone has never seen).
function WithPlace({ k, C }) {
  const { openKey, back, load } = useApp(), [st, setSt] = useState('busy'), p = byKey(k), ready = load.state === 'ok' || load.state === 'error'
  const get = () => { setSt('busy'); openKey(k).then(x => setSt(x ? 'ok' : 'none'), () => setSt('error')) }
  useEffect(() => { if (!p && ready) get() }, [k, ready]) // eslint-disable-line react-hooks/exhaustive-deps
  if (p) return <C p={p} />
  if (st === 'none') return <NotFound what="place" />
  return <div className="pt-[env(safe-area-inset-top)]"><div className="h-14 px-1.5 flex items-center"><BackBtn onClick={back} /></div>{st === 'error' ? <Failed text="This place could not load." onRetry={get} /> : <div className="px-5"><Bone className="h-52 w-full" /><Bone className="h-8 w-2/3 mt-5" /><Bone className="h-4 w-1/2 mt-3" /></div>}</div>
}
// These need to know what you did before: opened cold, they wait for the first answer from the server.
function Ready({ children }) { const { feed, load, refresh, back } = useApp(); return feed ? children : <div className="pt-[env(safe-area-inset-top)]"><div className="h-14 px-1.5 flex items-center"><BackBtn onClick={back} /></div>{load.state === 'error' ? <Failed text={load.msg} onRetry={() => refresh()} /> : <div className="px-5"><Bone className="h-8 w-2/3" /><Bone className="h-52 w-full mt-5" /></div>}</div> }
const EditDoor = () => (useApp().guest ? <Door start="join" /> : <Ready><EditMe /></Ready>) // there is nothing to edit without an account: three dots for ever, once
function page(path) {
  const r = parse(path)
  if (Parts && path === '/parts') return <Suspense fallback={null}><Parts /></Suspense>
  switch (r.page) {
    case 'place': return <WithPlace k={r.key} C={Place} />
    case 'go': return <WithPlace k={r.key} C={Go} />
    case 'checkedin': return <Ready><WithPlace k={r.key} C={CheckedIn} /></Ready>
    case 'checkin': return <CheckIn />
    case 'create': return <Ready><Create start={r.key} /></Ready>
    case 'person': return <Person username={r.username} />
    case 'owner': return <Ready><Owner /></Ready>
    case 'reset': return <Reset key={r.key} token={r.key} />
    case 'privacy': return <Privacy />
    case 't': return <Plan />
    case 'run': return <Handover />
    case 'at': return <TableCard />
    case 'chats': return <Ready><Chats /></Ready>
    case 'chat': return r.id === 'practice' ? <Chat id={r.id} /> : <Ready><Chat id={r.id} /></Ready> // practice needs nothing from the server
    case 'ask': return <Ready><AskPage id={r.id} /></Ready>
    case 'shop': return r.key === 'practice' ? <Shop k={r.key} part={r.part} /> : <Ready><Shop k={r.key} part={r.part} /></Ready> // the practice shop needs nothing from the server
    case 'menu': return <WithPlace k={r.key} C={Menu} />
    case 'pick': return <Pick />
    case 'try': return <Try />
    case 'order': return r.id ? <OrderStatus key={r.id} k={r.key} id={r.id} /> : <OrderPage key={r.key} k={r.key} />
    case 'orderpay': return <StandinPay key={r.id} k={r.key} id={r.id} />
    case 'sell': return <Sell />
    case 'orders': return <ShopOrders key={r.key} k={r.key} />
    case 'settings': return <Settings sub={r.key} />
    case 'edit': return <EditDoor />
    case 'remove': return <Remove />
    case 'terms': return <Terms />
    case 'about': return <About />
    case 'join': case 'signin': return <Door key={r.page} start={r.page} />
    default: return <NotFound />
  }
}

// Every page tells the browser, the history list and a screen reader what it is: a title, and the focus on its own headline.
const TITLES = { watch: 'Watch', discover: 'Discover', map: 'Map', friends: 'Friends', you: 'You', saved: 'Saved', pick: 'Pick', checkin: 'Check in', create: 'Post', settings: 'Settings', edit: 'Edit your page', owner: 'Your desk', sell: 'Sell your food', privacy: 'What we keep', terms: 'Terms', about: 'About', remove: 'Take it down', join: 'Join', signin: 'Sign in', reset: 'New password', at: 'What to get', t: 'Where to eat', chats: 'Chats', chat: 'Chat', ask: 'Your question', shop: 'Your shop', run: 'Your shop', try: 'What to try', order: 'Order', orderpay: 'Test payment', orders: 'Orders' }
function usePageNews(route) {
  const prev = useRef(route.path), from = useRef([])
  const at = route.key && byKey(route.key), name = at ? (route.page === 'go' ? `Go to ${at.name}` : at.name) : route.username ? '@' + route.username : TITLES[route.page || route.tab] || 'Nothing here'
  useEffect(() => { document.title = route.path === '/' ? 'ScrollBite' : `${name}, ScrollBite` }, [name, route.path])
  useEffect(() => {
    const was = prev.current; prev.current = route.path; if (was === route.path) return undefined
    const depth = trail().length
    if (depth < from.current.length) { const el = from.current[depth]; from.current.length = depth; if (el?.isConnected && !el.closest('[inert]')) { el.focus({ preventScroll: true }); return undefined } }
    const go = () => { const top = [...document.querySelectorAll('[data-page]')].pop(), h = top?.querySelector('h1'); if (!h || top.contains(document.activeElement)) return !!h; if (!h.hasAttribute('tabindex')) h.tabIndex = -1; h.focus({ preventScroll: true }); return true }
    if (go()) return undefined
    const t = setTimeout(go, 600); return () => clearTimeout(t) // the page was still loading
  }, [route.path])
  // Remember what was pressed, so Back puts the focus there again.
  useEffect(() => { const f = e => { const b = e.target.closest?.('button,a'), d = trail().length; if (b) from.current = [...from.current.slice(0, d), b] }; addEventListener('click', f, true); return () => removeEventListener('click', f, true) }, [])
}

// Is a sheet really on the screen? The app under it only stops listening then: one that was asked for and draws nothing (its file is not here, its
// name is unknown) must not take the taps away. Seen before the next frame.
function useDrawn() {
  const slot = useRef(null), [n, setN] = useState(false)
  useLayoutEffect(() => { const el = slot.current; if (!el) return undefined; const f = () => setN(el.childElementCount > 0), o = new MutationObserver(f); f(); o.observe(el, { childList: true }); return () => o.disconnect() })
  return [slot, n]
}
// In a quiet moment: the pictures at the top of Discover (a tab nobody sees loads none by itself), and the map's file, so neither comes in late.
let touched = 0; addEventListener('pointerdown', () => { touched = performance.now() }, { capture: true, passive: true })
const quietly = f => { const wait = 1200 - (performance.now() - touched); if (touched && wait > 0) setTimeout(() => quietly(f), wait); else if (window.requestIdleCallback) requestIdleCallback(f, { timeout: 3000 }); else setTimeout(f, 60) } // never in the second after a tap
const ahead = () => { if (navigator.connection?.saveData) return; quietly(() => { [...document.querySelectorAll('[data-idle=discover] img')].slice(0, 9).forEach(e => { const x = new Image(); x.src = e.currentSrc || e.src; x.decode?.().catch(() => {}) }); quietly(() => import('./LiveMap').catch(() => {})) }) }
const SHOWN = { discover: 'burger', friends: 'dumplings', you: 'steak', saved: 'croissant' } // the food at the top of each tab
function Shell() {
  const app = useApp(), { auth, tab, go, nav, back, route, sheet, crave } = app, [slot, drawn] = useDrawn()
  const layout = useLayout(), rail = layout !== 'phone' && !(route.page === 't' && app.guest), dock = useDock(), [unread, setUnread] = useState(0), chatting = !!app.uid && !!flagsNow().chat, covered = route.depth > 0
  // A tap on a tab shows that tab at once, as you left it; what changed meanwhile is worked out right after, in small steps (late). Discover is
  // made ready in a quiet moment, so the first tap on it is not the slow one.
  // Only for somebody new who opened the plain address or an invite link. A shared place, a vote or a table card is what they came for.
  const [plain] = useState(() => route.path === '/'), shown = useRef(false), front = plain && app.phone.front === 'new' && (app.guest || shown.current); if (front) shown.current = true
  useEffect(() => { if (app.uid && !shown.current && app.phone.front === 'new') app.setP('front', 'seen') }, [app.uid]) // eslint-disable-line react-hooks/exhaustive-deps
  const late = useDeferredValue(tab), alive = useRef(new Set()), [, warm] = useState(0); usePageNews(route)
  const cold = useRef(route.page === 't'); if (route.page !== 't') cold.current = false; if (!cold.current) alive.current.add(tab) // somebody who opens a plan link does not load Watch under it
  useEffect(() => { let t, on = true; restIn.then(() => { t = setTimeout(() => { const go = () => { if (on && !alive.current.has('discover')) { alive.current.add('discover'); warm(1); setTimeout(ahead, 600) } }; if (window.requestIdleCallback) requestIdleCallback(go, { timeout: 4000 }); else go() }, 2500) }); return () => { on = false; clearTimeout(t) } }, [])
  useEffect(() => { if (!covered || sheet) return undefined; const h = e => { if (e.key === 'Escape' && !e.defaultPrevented && !/^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName)) back() }; addEventListener('keydown', h); return () => removeEventListener('keydown', h) }, [covered, sheet]) // eslint-disable-line react-hooks/exhaustive-deps
  const frame = `relative h-full bg-bg ${rail ? 'flex' : 'mx-auto max-w-[480px] overflow-clip'}`, off = v => (v ? true : undefined)
  // The whole frame wears one colour: the food on Watch, the craving on Discover, the place on its pages, a tab's own colour. Else warm orange.
  const at = route.key && byKey(route.key), wear = covered ? (at ? foodOf(at) : null) : foodById(tab === 'discover' ? crave : null) || PAGE[tab]
  const bar = covered ? (at && route.page !== 'go' && route.page !== 'create' ? wear.tone[0] : '#FFFBF2') : tab === 'watch' ? '#15100C' : tab === 'map' ? '#FFFBF2' : (wear?.tone[0] || '#FFB81C')
  useLayoutEffect(() => { if (auth !== 'loading') setBar(bar) }, [bar, auth]) // with the page, not a frame later
  // The middle button: PICK, or I'M HERE while you are on your way or at the door of a place (hereNow in store.jsx).
  const here = app.hereNow, pick = { here, seen: (tab === 'discover' && crave) || SHOWN[tab], // never the same food twice on one screen
    mins: app.now.mins, onPick: () => (here ? app.imHere() : nav('/pick')) }
  if (auth === 'loading') return <div className={`${frame} !bg-[#FFB81C]`} data-layout={layout}><div className="w-full h-full grid place-items-center" data-testid="boot"><Logo size={72} className="text-[#22130C]" /></div></div>
  // Watch and the Map run on 48px behind the tab bar, so you see them through its bite (--under in index.css).
  const pages = trail(), under = k => !rail && !dock.h && (k === 'watch' || k === 'map'), room = dock.h ? { '--navfull': rail ? `${dock.h + 8}px` : `calc(var(--navh) + max(22px, env(safe-area-inset-bottom)) + ${dock.h}px)` } : undefined
  const bars = dock.h ? <div className="px-1"><Dock dock={dock} /></div> : null
  return (
    <div className={frame} data-layout={layout} data-tone style={{ ...tone(!covered && tab === 'watch' ? null : wear), ...room }}>
      {rail && route.page !== 'shop' && route.page !== 'orders' && <NavRail {...pick} tab={tab} go={go} unread={waiting(app) + unread} layout={layout} onCheckIn={() => nav('/checkin')} inert={off(drawn || front)} />}
      <div className="relative flex-1 min-w-0 h-full overflow-clip" data-content>
        <div className="absolute inset-0" inert={off(drawn || front)}>
          {Object.entries(SCREENS).filter(([k]) => alive.current.has(k)).map(([k, C]) => { const on = k === tab; return (
            <div key={k} {...(on ? { 'data-page': k === 'watch' ? '/' : '/' + k, 'data-tab': k } : { 'data-idle': k })} style={under(k) ? { height: 'calc(100% - var(--navfull) + 48px)', '--under': '48px' } : { height: 'calc(100% - var(--navfull))' }} className="absolute inset-x-0 top-0 bg-bg" inert={off(!on || covered)}><Safe where={k}><Still on={on && late === k && !covered}><C active={on && late === k} /></Still></Safe></div>) })}
          {!rail && <TabBar {...pick} tab={tab} go={go} unread={waiting(app) + unread} inert={off(covered)} trip={bars} />}
          {rail && bars && <div inert={off(covered)} className="absolute bottom-1 inset-x-3 flex justify-center"><div className="w-full max-w-[560px]">{bars}</div></div>}
          <div className="absolute inset-x-0 z-[25] flex justify-center pointer-events-none" style={{ bottom: rail ? 14 : 'calc(var(--navfull) + 34px)' }} inert={off(covered)}><Safe where="nudge"><Nudge quiet={covered || !!sheet} /></Safe></div>
          {pages.map((p, i) => <div key={i + p} data-page={p} inert={off(i < pages.length - 1)} className="layer" style={{ zIndex: 30 + i, paddingBottom: 'var(--kb, 0px)' }}><Safe where={p.split('/')[1]}>{page(p)}</Safe></div>)}
          {covered && layout !== 'wide' && <EdgeBack />}
        </div>
        {chatting && <InboxWatch uid={app.uid} on={chatting} onCount={setUnread} />}
        {app.uid && flagsNow().ask && <AskWatch onAsk={dock.setAsk} />}
        {front && <div inert={off(drawn)}><Suspense fallback={<Boot />}><Front onDone={() => app.setP('front', 'seen')} /></Suspense></div>}
        <div ref={slot} className="contents"><Safe where="sheet" again={sheet} onBad={() => { app.setSheet(null); app.say('That did not open. Try again.') }}><Sheets now={!!sheet} /></Safe></div>
        <Toast top={!!sheet && !rail} over={covered ? 'page' : tab} />
      </div>
    </div>)
}
export default function App() { return <Safe where="app"><Provider><Shell /></Provider></Safe> }
