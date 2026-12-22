// App.jsx — the shell: tabs that stay alive, a stack of pages over them, sheets, toast.
import { useEffect, useRef, useState } from 'react'
import Watch from './Watch'
import Discover from './Discover'
import MapScreen from './Map'
import Friends, { Person, waiting } from './Friends'
import You, { Saved } from './You'
import Place from './Place'
import Go from './Go'
import { CheckIn, CheckedIn } from './CheckIn'
import Create from './Create'
import Door, { Privacy, Reset } from './Auth'
import Owner from './Owner'
import NotFound from './NotFound'
import Sheets from './Sheets'
import EdgeBack from './Edge'
import Dock, { useDock } from './Dock'
import { canInstall, usePrompt } from './Install'
import { Provider, useApp } from './store'
import { byKey } from './places'
import { craveOf, foodOf, tone } from './crave'
import { trail, parse } from './router'
import { Logo, Toast, TabBar, NavRail, Failed, Bone, BackBtn } from './ui'
import { useLayout } from './layout'

const SCREENS = { watch: Watch, discover: Discover, map: MapScreen, friends: Friends, you: You, saved: Saved }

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
function page(path) {
  const r = parse(path)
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
    case 'join': case 'signin': return <Door key={r.page} start={r.page} />
    default: return <NotFound />
  }
}

function Shell() {
  const app = useApp(), { auth, tab, go, nav, back, route, sheet, setSheet, phone, setP, mine, load, food, crave } = app
  const layout = useLayout(), rail = layout !== 'phone', dock = useDock(), prompt = usePrompt(), covered = route.depth > 0
  const alive = useRef(new Set()); alive.current.add(tab)
  useEffect(() => { if (!covered || sheet) return undefined; const h = e => { if (e.key === 'Escape' && !e.defaultPrevented && !/^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName)) back() }; addEventListener('keydown', h); return () => removeEventListener('keydown', h) }, [covered, sheet]) // eslint-disable-line react-hooks/exhaustive-deps
  // The Home Screen guide opens by itself once: after your first check-in, or the second time you open the app.
  useEffect(() => { if (auth === 'loading' || load.state !== 'ok' || phone.install || covered || sheet || !canInstall(prompt)) return undefined; if (!mine.length && phone.opens < 2) return undefined; const t = setTimeout(() => { setP('install', 1); setSheet({ type: 'install' }) }, 1800); return () => clearTimeout(t) }, [auth, load.state, covered, !!sheet, prompt, mine.length]) // eslint-disable-line react-hooks/exhaustive-deps
  const frame = `relative h-full bg-bg ${rail ? 'flex' : 'mx-auto max-w-[480px] overflow-hidden'}`, off = v => (v ? true : undefined)
  // The whole frame wears one colour: the food on Watch, the craving on Discover, the place on its pages. Else warm orange.
  const at = route.key && byKey(route.key), wear = covered ? (at ? foodOf(at) : null) : craveOf(tab === 'watch' ? food : tab === 'discover' ? crave : null)
  const bar = covered ? (route.page === 'checkedin' ? '#15100C' : '#FFFBF2') : tab === 'watch' ? '#15100C' : (wear?.tone[0] || '#FFB81C')
  useEffect(() => { document.querySelector('meta[name=theme-color]')?.setAttribute('content', bar) }, [bar])
  if (auth === 'loading') return <div className={frame} data-layout={layout}><div className="w-full h-full grid place-items-center" data-testid="boot"><Logo size={72} /></div></div>
  const pages = trail(), room = dock.h ? { '--navfull': rail ? `${dock.h + 8}px` : `calc(var(--navh) + max(22px, env(safe-area-inset-bottom)) + ${dock.h}px)` } : undefined
  const bars = dock.h ? <div className="px-1"><Dock dock={dock} /></div> : null
  return (
    <div className={frame} data-layout={layout} data-tone style={{ ...tone(wear), ...room }}>
      {rail && <NavRail tab={tab} go={go} unread={waiting(app)} layout={layout} onCheckIn={() => nav('/checkin')} inert={off(sheet)} />}
      <div className="relative flex-1 min-w-0 h-full overflow-hidden" data-content>
        <div className="absolute inset-0" inert={off(sheet)}>
          {Object.entries(SCREENS).filter(([k]) => alive.current.has(k)).map(([k, C]) => { const on = k === tab; return (
            <div key={k} {...(on ? { 'data-page': k === 'watch' ? '/' : '/' + k, 'data-tab': k } : { 'data-idle': k })} style={{ height: 'calc(100% - var(--navfull))' }} className="absolute inset-x-0 top-0 bg-bg" inert={off(!on || covered)}><C active={on} /></div>) })}
          {!rail && <TabBar tab={tab} go={go} unread={waiting(app)} onCheckIn={() => nav('/checkin')} inert={off(covered)} trip={bars} />}
          {rail && bars && <div inert={off(covered)} className="absolute bottom-1 inset-x-3 flex justify-center"><div className="w-full max-w-[560px]">{bars}</div></div>}
          {pages.map((p, i) => <div key={i + p} data-page={p} inert={off(i < pages.length - 1)} className="layer" style={{ zIndex: 30 + i, paddingBottom: 'var(--kb, 0px)' }}>{page(p)}</div>)}
          {covered && layout !== 'wide' && <EdgeBack />}
        </div>
        <Sheets />
        <Toast top={(!!sheet || covered) && !rail} />
      </div>
    </div>)
}
export default function App() { return <Provider><Shell /></Provider> }
