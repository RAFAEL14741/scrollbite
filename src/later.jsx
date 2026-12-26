// later.jsx — a screen that lives in rest.js. Once that file is here it draws at once (no Suspense, so page transitions can measure it).
// later('Duel', Other) shows Other until then, and also when rest.js has nothing by that name.
import { useEffect, useState } from 'react'
import { useApp } from './store'
import { BackBtn, Bone, Button } from './kit'
import { appBase } from './router'
let got = null, going = null, tell
// A file that will not come twice in a row: this copy of the app is probably older than what is on the server. Start over, once per visit. (Watch opens on
// the same card again, see kept.js.) Only for somebody who tapped and waits for it; else when they leave the app, never under a finger.
let missed = 0, looking = false
// First look if the app can be had at all: on a dead line a reload would put Safari's error page in the place of an app that works.
const over = async () => {
  try { if (looking || sessionStorage['sb-again']) return } catch { return }
  looking = true; const base = import.meta.env.BASE_URL, there = await Promise.race([fetch((base.startsWith('.') ? appBase() + '/' : base) + 'index.html', { cache: 'no-store' }).then(r => r.ok, () => false), new Promise(ok => setTimeout(() => ok(false), 4000))]); looking = false
  if (!there || missed < 2) return // no answer, or the file came meanwhile
  try { sessionStorage['sb-again'] = '1' } catch { return } location.reload()
}
const miss = wanted => { if (++missed < 2 || navigator.onLine === false) return; if (wanted || document.hidden) over(); else document.addEventListener('visibilitychange', () => document.hidden && !got && over(), { once: true }) }
const Again = ({ className = '' }) => <div className={className} role="alert"><p className="text-body font-semibold">This part did not load.</p><Button size="md" className="mt-3" onClick={() => location.reload()}>Try again</Button></div>
// What a page looks like until its file is here: never a blank screen, never a dead end.
const Soon = ({ bad, page }) => { const { back } = useApp(); return <div aria-busy={!bad} data-testid="soon" className="pt-[env(safe-area-inset-top)]">{page && <div className="h-14 px-1.5 flex items-center"><BackBtn onClick={back} /></div>}<div className="px-5 pt-4">{bad ? <Again /> : <><Bone className="h-16 w-3/4" /><Bone className="h-52 w-full mt-6" /><Bone className="h-5 w-1/2 mt-6" /></>}</div></div> }
/** You tapped something that opens from below and its file is still on the way. Something has to come up at once, and it can be closed: the app under it does not listen while a sheet is open. */
function SoonSheet({ bad }) {
  const { setSheet } = useApp(), close = () => setSheet(null)
  useEffect(() => { const f = e => e.key === 'Escape' && close(); addEventListener('keydown', f); return () => removeEventListener('keydown', f) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="absolute inset-0 z-50 flex items-end justify-center" data-testid="soon-sheet"><button type="button" aria-label="Close" onClick={close} className="absolute inset-0" style={{ background: 'rgb(34 19 12 / .45)' }} />
      <div role="dialog" aria-modal="true" aria-label={bad ? 'This part did not load' : 'Loading'} aria-busy={!bad} className="sheet-up relative w-full max-w-[520px] rounded-t-xl bg-surface px-5 pt-2 pb-[max(28px,env(safe-area-inset-bottom))]"><div aria-hidden className="mx-auto h-[5px] w-10 rounded-full bg-hair" />
        {bad ? <Again className="pt-6" /> : <><Bone className="h-9 w-3/5 mt-6" /><Bone className="h-5 w-4/5 mt-4" /><Bone className="h-[60px] w-full mt-6" /></>}<div className="mt-1"><Button variant="text" onClick={close}>Close</Button></div></div>
    </div>)
}
export const laterPage = name => later(name, Page)
const Page = p => <Soon {...p} page />
const extra = {} // files of their own: { shop: { got, going } }
/** Comes true when that file is here. Does not ask for it. */
export const restIn = new Promise(r => { tell = r })
// Safari remembers a file that failed and never asks for it again (Chrome does; measured by SMOOTH in WebKit). So the second time the same file is asked for under another address.
let tries = 0
export const again = load => load().catch(e => {
  const f = /import\(\s*[`"']([^`"']+\.js)[`"']/.exec(String(load))?.[1]; if (!f || navigator.onLine === false) throw e
  document.querySelectorAll('link[rel=stylesheet]').forEach(l => { if (!l.sheet) { const n = l.cloneNode(); n.href = l.href.split('?')[0] + '?again=' + ++tries; l.replaceWith(n) } })
  return import(/* @vite-ignore */ new URL(f, import.meta.url).href + '?again=' + ++tries)
})
const ask = wanted => (going ||= again(() => import('./rest')).then(m => { got = m; missed = 0; tell(); return m }, e => { going = null; miss(wanted); throw e }))
export const loadRest = () => ask(false)
// The first touch means that a tap on something else may come next: do not wait for the clip.
if (typeof addEventListener === 'function') addEventListener('pointerdown', () => { if (!got) loadRest().catch(() => {}) }, { capture: true, once: true, passive: true })
/** Other = what shows meanwhile (nothing given: the bones of a page). quiet = this part is always on the page but has nothing to show yet: it waits for the
 *  file, it does not ask for it (unless `now`: then somebody tapped, and a waiting sheet comes up at once). */
export const later = (name, Other = null, quiet) => function Later(props) {
  const [, up] = useState(0), [bad, setBad] = useState(false), C = got?.[name], asks = !quiet || props.now
  useEffect(() => { if (got) { if (!C) up(n => n + 1); return undefined } let on = true, t; if (!asks) { restIn.then(() => on && up(n => n + 1)); return () => { on = false } } const go = () => ask(!Other || Other === Page || !!props.now).then(() => on && up(n => n + 1), () => { if (!on) return; setBad(true); t = setTimeout(go, 2000) }); go(); return () => { on = false; clearTimeout(t) } }, [props.now]) // eslint-disable-line react-hooks/exhaustive-deps
  if (C) return <C {...props} />
  if (quiet) return props.now && !got ? <SoonSheet bad={bad} /> : null
  const W = got && !Other ? null : Other || Soon; return W && <W {...props} bad={bad} />
}
/** The same for a screen that has its own file: laterFrom('shop', () => import('./shop'), 'Shop'). Loaded when it is opened. */
export const laterFrom = (file, load, name) => function LaterFrom(props) {
  const x = (extra[file] ||= {}), [, up] = useState(0), [bad, setBad] = useState(false), C = x.got?.[name]
  useEffect(() => { let on = true, t; const go = () => { if (x.got) { if (!C) up(n => n + 1); return } (x.going ||= again(load).then(m => { missed = 0; return (x.got = m) }, e => { x.going = null; miss(true); throw e })).then(() => on && up(n => n + 1), () => { if (!on) return; setBad(true); t = setTimeout(go, 2000) }) }; go(); return () => { on = false; clearTimeout(t) } }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return C ? <C {...props} /> : <Page bad={bad} />
}
