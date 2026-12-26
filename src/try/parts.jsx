// try/parts.jsx: the pieces of "Try it" that other screens show: the way in, the pill on Watch, and what a tester reads on You and in Settings.
import { useLayoutEffect, useRef, useState } from 'react'
import { useApp } from '../store'
import { savedInvite } from '../invite'
import { wasTooYoung } from '../db/account'
import { success } from '../fx'
import { Dots } from '../kit'
import { enter, leave } from './in'
import '../try.css'

export const WHY = { network: 'No connection. Try again.', slow: 'Too many tries from here. Wait a few minutes and try again.', server: 'That did not work. Try again.' }
/** Can this phone go in with one tap? Only then is it offered: a stranger without the link was promised "Try it" and got "You need the link" in seven places. */
export const useCan = () => { const { flags } = useApp(); return !!savedInvite() || !!flags.open_join }
/** go() makes them a tester and signs them in. It opens a sheet by itself when the link is missing.
 *  Inside Instagram too, in one tap: that browser forgets, but a test is thrown away anyway (friends got stuck at "open it in Safari", Dec 23 2026).
 *  done(name) runs once they are in; without it they stay where they are and what they tapped before goes on by itself. */
export function useTry({ done, young } = {}) {
  const { setSheet, sheet, nav, say, flags } = useApp(), [busy, setBusy] = useState(false), [err, setErr] = useState(''), open = useRef(sheet); open.current = sheet
  const go = async ({ code = savedInvite() } = {}) => {
    if (busy) return
    if (wasTooYoung()) { young?.(); nav('/join'); return } // the same answer as last time, from the page that says it
    if (!code && !flags.open_join) { setSheet({ type: 'try', link: true }); return }
    setBusy(true); setErr(''); const r = await enter(code || ''); setBusy(false)
    if (r.reason === 'code') { setSheet({ type: 'try', link: true, dead: !!code }); return }
    if (r.reason === 'age') { young?.(); nav('/join'); return }
    if (!r.ok) { const m = WHY[r.reason] || WHY.server; setErr(m); return }
    success(); if (/^(gate|try|safari)$/.test(open.current?.type)) setSheet(null)
    if (done) done(r.name); else say(`You\u2019re in, ${r.name}.`, () => nav('/try'), 'What to try')
  }
  return { go, busy, err }
}

/** "Just testing? No email needed." One tap and they are in. */
export function TryLine({ className = '' }) {
  const { go, busy, err } = useTry(), can = useCan()
  if (!can) return null
  return (
    <div className={className} data-testid="try-line">
      <button type="button" className="try-line" onClick={() => go()} aria-busy={busy || undefined}><span className="flex-1 min-w-0"><b>Just testing? No email needed.</b><span>One tap. I am 13 or older.</span></span><span className="try-go" aria-hidden>{busy ? <Dots /> : 'Try it'}</span></button>
      {err && <p role="alert" className="mt-2 text-ui font-semibold">{err}</p>}
    </div>)
}

/** On Watch, always there for guests and testers. In the row at the top when there is room, else right under it. */
export function TryPill({ word, light }) {
  const { guest, tester, setSheet, nav } = useApp(), me = useRef(null), [low, setLow] = useState(false), can = useCan(), show = tester || (guest && can)
  const fit = () => { const el = me.current, row = el?.parentElement; if (!row?.clientWidth || row.closest('[data-idle]')) return; const rest = [...row.children].filter(x => x !== el).reduce((n, x) => n + x.scrollWidth, 0); setLow(rest + el.offsetWidth + 14 > row.clientWidth - 16) }
  // Watched, not measured after every render: that made the phone lay the whole page out again with each swipe and each tab.
  useLayoutEffect(() => { const row = me.current?.parentElement; if (!row) return undefined; const o = new ResizeObserver(fit); [row, ...row.children].forEach(x => o.observe(x)); return () => o.disconnect() }, [show, guest, word, light])
  if (!show) return null
  return <button ref={me} type="button" className="try-pill" data-low={low || undefined} data-word={word || undefined} data-light={light || undefined} data-testid="try-pill" onClick={() => (guest ? setSheet({ type: 'try' }) : nav('/try'))}>{guest ? 'Try it' : 'What to try'}</button>
}

/** "Make a real account": says first that nothing moves along. */
export function useReal() {
  const app = useApp(), { setSheet, nav, say } = app
  return {
    real: () => setSheet({ type: 'sure', title: 'Make a real account?', text: 'You start fresh. This test account and what you posted with it are deleted. A real account has your own email and password, so you can get back in from any phone.', yes: 'Start fresh', no: 'Keep testing', onYes: async () => { if (await leave(app)) nav('/join') } }),
    out: () => setSheet({ type: 'sure', danger: true, title: 'End the test?', text: 'Signing out deletes this test account and everything you posted with it. You can start a new test any time.', yes: 'Sign out and delete it', no: 'Keep testing', onYes: async () => { if (await leave(app)) say('Your test is gone. Thank you.') } }),
  }
}
/** What a tester has to know, once, on You. */
export function TesterCard({ className = '' }) {
  const { nav } = useApp(), { real } = useReal()
  return (
    <section className={`try-card ${className}`} data-testid="tester">
      <p className="text-ui font-bold">Test account. Only this phone can open it. What you post at real places, others see.</p>
      <div className="flex flex-wrap gap-x-6"><button type="button" className="btn-text" onClick={() => nav('/try')}>What to try</button><button type="button" className="btn-text" onClick={real}>Make a real account</button></div>
    </section>)
}
