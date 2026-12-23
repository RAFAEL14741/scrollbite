// later.jsx — a screen that lives in rest.js. Once that file is here it draws at once (no Suspense, so page transitions can measure it).
// later('Duel', Other) shows Other until then, and also when rest.js has nothing by that name.
import { useEffect, useState } from 'react'
let got = null, going = null, tell
// A file that will not come twice in a row: this copy of the app is probably older than what is on the server. Start over, once per visit.
let missed = 0
const miss = () => { if (++missed < 2 || navigator.onLine === false) return; try { if (sessionStorage['sb-again']) return; sessionStorage['sb-again'] = '1' } catch { return } location.reload() }
// What a page looks like until its file is here: never a blank screen.
const Soon = () => <div aria-busy="true" className="px-5 pt-[calc(env(safe-area-inset-top)+72px)]"><div className="sk rounded-md h-16 w-3/4" /><div className="sk rounded-md h-52 w-full mt-6" /><div className="sk rounded-md h-5 w-1/2 mt-6" /></div>
export const laterPage = name => later(name, Soon)
const extra = {} // files of their own: { shop: { got, going } }
/** Comes true when that file is here. Does not ask for it. */
export const restIn = new Promise(r => { tell = r })
export const loadRest = () => (going ||= import('./rest').then(m => { got = m; tell(); return m }, e => { going = null; miss(); throw e }))
/** quiet = this part is always on the page but has nothing to show yet: it waits for the file, it does not ask for it (unless `now`). */
export const later = (name, Other, quiet) => function Later(props) {
  const [, up] = useState(0), C = got?.[name] || Other
  useEffect(() => { if (got) return undefined; let on = true, t; if (quiet && !props.now) { restIn.then(() => on && up(n => n + 1)); return () => { on = false } } const go = () => loadRest().then(() => on && up(n => n + 1), () => { t = setTimeout(go, 2000) }); go(); return () => { on = false; clearTimeout(t) } }, [props.now]) // eslint-disable-line react-hooks/exhaustive-deps
  return C ? <C {...props} /> : null
}
/** The same for a screen that has its own file: laterFrom('shop', () => import('./shop'), 'Shop'). Loaded when it is opened. */
export const laterFrom = (file, load, name) => function LaterFrom(props) {
  const x = (extra[file] ||= {}), [, up] = useState(0), C = x.got?.[name]
  useEffect(() => { let on = true, t; const go = () => x.got || (x.going ||= load().then(m => (x.got = m), e => { x.going = null; miss(); throw e })).then(() => on && up(n => n + 1), () => { t = setTimeout(go, 2000) }); go(); return () => { on = false; clearTimeout(t) } }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return C ? <C {...props} /> : <Soon />
}
