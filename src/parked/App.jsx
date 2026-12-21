// App.jsx — the SHELL only (FOUNDATION-OWNED): routing -> screens, tab bar, pages, sheets host, toast, splash.
// Screens live in their own files; nothing screen-specific belongs here.
//
// Layouts (layout.js): phone column (max 480px) with a bottom tab bar · land (phone sideways): slim left rail ·
// wide (768px up): left navigation rail, the screens in the content area next to it. The shell sets data-layout on its
// root and screens adapt with the `wide:` / `land:` variants. Pages (place, go there, check in) cover the content area.
import { useEffect, useState } from 'react'
import Feed from './Feed'
import MapScreen from './MapScreen'
import DiscoverScreen from './DiscoverScreen'
import FriendsScreen from './FriendsScreen'
import GoThere from './GoThere'
import Restaurant from './Restaurant'
import Swipe from './Swipe'
import { Scanner, CheckedIn } from './CheckIn'
import Counter from './Counter'
import Create from './Create'
import NotFound from './NotFound'
import Saved from './Saved'
import Profile from './Profile'
import Activity, { useActivityFeed } from './Activity'
import Onboarding from './Onboarding'
import Sheets from './Sheets'
import EdgeBack from './Edge'
import { Provider, useApp } from './store'
import { byId } from './api'
import { Logo, Toast, TabBar, NavRail } from './ui'
import { TripBar, TRIP_H } from './Trip'
import { useLayout } from './layout'
import { reduced } from './fx'

function Splash() {
  const [phase, setPhase] = useState(() => (reduced() ? 'gone' : 'in'))
  useEffect(() => {
    if (phase === 'gone') return
    const a = setTimeout(() => setPhase('out'), 450), b = setTimeout(() => setPhase('gone'), 600)
    return () => { clearTimeout(a); clearTimeout(b) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  if (phase === 'gone') return null
  return (
    <div data-testid="splash" aria-hidden className={`fixed inset-0 z-[100] bg-bg grid place-items-center transition-opacity duration-150 ${phase === 'out' ? 'opacity-0 pointer-events-none' : ''}`}>
      <div className="flex flex-col items-center gap-4 splash-in"><Logo size={64} /><span className="display text-t2">ScrollBite</span></div>
      <span className="absolute bottom-[max(28px,env(safe-area-inset-bottom))] text-cap text-muted">Family-run places near you</span>
    </div>)
}

// A pushed page: full-screen scroll layer over the tabs. data-page = its path (page transitions + edge-swipe use it).
// Narrow pages (check in, counter card, post a clip...) sit in a centred column on tablet / desktop: --col is its width.
const COLS = { checkin: 560, checkedin: 520, counter: 600, create: 640, plate: 560, notfound: 520 }
const PageLayer = ({ path, page, z = 30, under, children }) => <div data-page={path} inert={under || undefined} data-col={COLS[page] ? '' : undefined} className="layer" style={{ zIndex: z, '--col': COLS[page] + 'px' }}>{children}</div>

// Which page components a route shows (a plate sits on top of its place page).
function pagesFor(route) {
  const { page, placeId, path } = route
  if (!page) return []
  const needsPlace = ['place', 'plate', 'go', 'checkedin', 'counter'].includes(page)
  if (needsPlace && !byId[placeId]) return [[path, <NotFound key="nf" what="place" />]]
  const p = byId[placeId]
  switch (page) {
    case 'place': return [[path, <Restaurant key={placeId} r={p} />]]
    case 'plate': return [[`/place/${placeId}`, <Restaurant key={placeId} r={p} />], [path, <Swipe key="plate" r={p} />]]
    case 'go': return [[path, <GoThere key={placeId} place={p} />]]
    case 'checkin': return [[path, <Scanner key="scan" />]]
    case 'checkedin': return [[path, <CheckedIn key={placeId} place={p} />]]
    case 'counter': return [[path, <Counter key={placeId} place={p} />]]
    case 'create': return [[path, <Create key="create" placeId={placeId && byId[placeId] ? placeId : null} />]]
    default: return [[path, <NotFound key="nf" />]]
  }
}

function Shell() {
  const { s, tab, go, nav, back, route, sheet, trip } = useApp()
  const { unread } = useActivityFeed()
  const layout = useLayout(), rail = layout !== 'phone'
  const pages = pagesFor(route)
  const covered = pages.length > 0
  // Keyboard: Escape closes the page on top (sheets handle their own Escape first and stop it).
  useEffect(() => {
    if (!covered || sheet) return
    const h = e => { if (e.key === 'Escape' && !e.defaultPrevented && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) back() }
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h)
  }, [covered, sheet]) // eslint-disable-line react-hooks/exhaustive-deps
  const frame = `relative h-full bg-bg ${rail ? 'flex' : 'mx-auto max-w-[480px] overflow-hidden'}`
  const room = trip ? { '--navfull': rail ? `${TRIP_H + 8}px` : `calc(var(--navh) + max(22px, env(safe-area-inset-bottom)) + ${TRIP_H}px)` } : undefined
  if (!s.onboarded) return <div className={frame} data-layout={layout}><div className="relative flex-1 min-w-0 h-full overflow-hidden wide:max-w-[540px] wide:w-full wide:mx-auto wide:self-center wide:h-[min(720px,calc(100%-48px))] wide:rounded-2xl wide:border wide:border-hair wide:bg-surface"><div className="h-full" inert={sheet ? true : undefined}><Onboarding /></div><Sheets /><Toast /></div></div>
  return (
    <div className={frame} data-layout={layout} style={room}>
      {rail && <NavRail tab={tab} go={go} unread={unread} layout={layout} onCheckIn={() => nav('/checkin')} inert={sheet ? true : undefined} />}
      <div className="relative flex-1 min-w-0 h-full overflow-hidden" data-content>
        {/* everything behind an open sheet is inert (focus + taps stay in the sheet) */}
        <div className="absolute inset-0" inert={sheet ? true : undefined}>
          <div data-page={tab === 'watch' ? '/' : '/' + tab} data-tab={tab} style={{ height: 'calc(100% - var(--navfull))' }} className="absolute inset-x-0 top-0 bg-bg" inert={covered || undefined}>
            {tab === 'watch' && <Feed />}
            {tab === 'discover' && <DiscoverScreen />}
            {tab === 'map' && <MapScreen />}
            {tab === 'friends' && <FriendsScreen />}
            {tab === 'saved' && <Saved />}
            {tab === 'you' && <Profile />}
            {tab === 'activity' && <Activity />}
          </div>
          {!rail && <TabBar tab={tab} go={go} unread={unread} onCheckIn={() => nav('/checkin')} inert={covered || undefined} trip={trip && <TripBar className="mx-1" />} />}
          {rail && trip && <div inert={covered || undefined} className="absolute bottom-2 inset-x-3 flex justify-center"><TripBar className="w-full max-w-[560px]" /></div>}
          {pages.map(([p, el], i) => <PageLayer key={p} path={p} page={i === pages.length - 1 ? route.page : 'place'} z={30 + i * 10} under={i < pages.length - 1}>{el}</PageLayer>)}
          {covered && layout !== 'wide' && <EdgeBack />}
        </div>
        <Sheets />
        <Toast top={!!sheet && !rail} />
      </div>
    </div>)
}

export default function App() { return <Provider><Shell /><Splash /></Provider> }
