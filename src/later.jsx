// later.jsx — a screen that lives in rest.js. Once that file is here it draws at once (no Suspense, so page transitions can measure it).
// later('Duel', Other) shows Other until then, and also when rest.js has nothing by that name.
import { useEffect, useState } from 'react'
let got = null, going = null
export const loadRest = () => (going ||= import('./rest').then(m => (got = m), e => { going = null; throw e }))
export const later = (name, Other) => function Later(props) {
  const [, up] = useState(0), C = got?.[name] || Other
  useEffect(() => { if (got) return undefined; let on = true, t; const go = () => loadRest().then(() => on && up(n => n + 1), () => { t = setTimeout(go, 2000) }); go(); return () => { on = false; clearTimeout(t) } }, [])
  return C ? <C {...props} /> : null
}
