// Notify.jsx — "Want to know when they answer?" Asked once, after a first plan or sent place. For a shop it is a test: a real notification that somebody
// taps, because questions from guests only open when a phone there hears them. On an iPhone the Home Screen comes first: two steps, shown, not explained.
import { useEffect, useRef, useState } from 'react'
import { useApp } from '../store'
import { pushSet } from '../db/push'
import { iPhone, noted, phoneState, status, testMe, turnOff, turnOn } from '../push'
import { success, tick } from '../fx'
import { Bite, Button, Dots, Icon, Logo, Sheet } from '../ui'
import { SafariSheet } from '../quiet/Outside'
import '../notify.css'

const ShareGlyph = p => <svg aria-hidden width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...p}><path d="M12 15V3M8 7l4-4 4 4M7 11H5v10h14V11h-2" /></svg>
/** The two steps on an iPhone, drawn as what they will see. */
export function HomeSteps({ shop }) {
  return (
    <ol className="nf-steps">
      <li><div className="nf-pic nf-share" aria-hidden><span className="nf-bar"><ShareGlyph /></span><span className="nf-menu"><span>Add to Home Screen</span><i><Icon.Plus size={15} /></i></span></div>
        <p><b className="display">1</b><span>In Safari tap <b>Share</b>, scroll down, tap <b>Add to Home Screen</b>.</span></p></li>
      <li><div className="nf-pic nf-home" aria-hidden>{[0, 1, 2, 3, 4, 5].map(i => (i === 4 ? <span key={i} className="nf-app"><Logo size={34} className="text-ink" /></span> : <span key={i} />))}</div>
        <p><b className="display">2</b><span>Open ScrollBite from <b>its new picture</b> and sign in there once. {shop ? 'Go to your shop and tap Questions again.' : 'Then it can tell you things.'}</span></p></li>
    </ol>)
}
const WHY = { plan: ['Tell you when they vote?', 'When dinner is settled, and news from friends and plans. Never ads.'], place: ['Tell you when they answer?', 'Their answer, and news from friends and plans. Never ads.'], ask: ['Buzz you when they answer?', 'Your answer, and news from friends and plans.'], all: ['May this phone buzz?', 'Friends, plans and answers from shops. Never ads.'] } // it turns on every kind, so it says so
const KINDS = [['friend', 'Friends', 'A message, or a place for you'], ['plan', 'Plans', 'Settled, moved, or off'], ['ask', 'Answers from a shop', 'When you asked them something'], ['trip', 'When you should be there', 'Once, 15 minutes after'], ['clip', 'Someone went after your clip', 'Once a week at most'], ['words', 'Show the words', 'Off: only that something came']]

export default function Notify({ sheet, onClose }) {
  const { say } = useApp(), shop = sheet.shop, [st, setSt] = useState(phoneState), [step, setStep] = useState(''), [busy, setBusy] = useState(false), [info, setInfo] = useState(null), [failed, setFailed] = useState(false), done = useRef(false), [left, setLeft] = useState(60)
  const load = () => { setFailed(false); status().then(x => (x ? setInfo(x) : setFailed(true))) }
  useEffect(() => { noted(); if (sheet.prefs) load() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // ---- the test of a shop's phone: a real notification, and somebody taps it
  const good = () => { if (done.current) return; done.current = true; success(); setStep('good'); sheet.onDone?.() }
  const hears = step === 'wait' || step === 'late' // a tap after the minute counts too
  useEffect(() => { if (!hears) return undefined; const ear = () => good(); addEventListener('sb:heard', ear); return () => removeEventListener('sb:heard', ear) }, [hears]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (step !== 'wait') return undefined; const from = Date.now()
    const look = setInterval(async () => { const s = Math.max(0, 60 - Math.round((Date.now() - from) / 1000)); setLeft(s); if (s % 4 === 0) { const x = await status(); if (x?.tested && Date.parse(x.tested) > from - 3000) good() } if (!s && !done.current) setStep('late') }, 1000)
    return () => clearInterval(look)
  }, [step]) // eslint-disable-line react-hooks/exhaustive-deps
  const test = async () => { setBusy(true); const ok = await testMe(); setBusy(false); if (!ok) { say('Wait a few minutes, then try again.'); return } done.current = false; setLeft(60); setStep('wait') }
  const yes = async () => {
    if (busy) return; setBusy(true); const r = await turnOn(shop?.id || null); setBusy(false); if (r === 'again') { say('That did not go through. Try again.'); return } setSt(phoneState())
    if (r === 'later') return; if (r === 'no') { setSt('no'); return } if (r !== 'ok') return
    if (shop) { await test(); return } success(); say('This phone will tell you'); sheet.onDone?.(); onClose()
  }
  if (st === 'inapp') return <SafariSheet sheet={{ why: 'get notifications', path: shop ? `/shop/${shop.id}` : '/' }} onClose={onClose} />
  if (step === 'wait') return <Sheet key="w" title="Now tap it" onClose={onClose}><div className="nf-ring" role="timer" aria-label={`${left} seconds left`}><svg viewBox="0 0 120 120" aria-hidden><circle cx="60" cy="60" r="54" /><circle cx="60" cy="60" r="54" pathLength="60" style={{ strokeDashoffset: 60 - left }} /></svg><Logo size={64} className="text-ink" /></div><p className="mt-5 text-center text-body font-semibold">We sent a real notification to this phone.<br />Tap it when it comes.</p><p className="mt-2 text-center text-ui text-soft">You can lock the phone first. That is how it is in a kitchen.</p></Sheet>
  if (step === 'late') return <Sheet key="l" title="Nothing came?" onClose={onClose}><ul className="nf-fix"><li>Turn off <b>Focus</b> or <b>Do Not Disturb</b>.</li><li>{iPhone ? <>Open Settings, <b>Notifications</b>, <b>ScrollBite</b>. Turn on Sounds and Lock Screen.</> : <>Hold our icon, tap <b>App info</b>, then <b>Notifications</b>. Turn them on, with sound.</>}</li><li>Turn the volume up.</li></ul><Bite className="mt-6" busy={busy} onClick={test}>Send it again</Bite><p className="mt-3 text-cap font-medium text-soft">Guests cannot ask until one phone here has heard it.</p></Sheet>
  if (step === 'good') return <Sheet key="g" title="This phone hears you" onClose={onClose}><p className="text-body font-semibold">When a guest asks, it buzzes. Tap, answer, done.</p><p className="mt-2 text-ui text-soft">After two quiet weeks you test it once more. Nobody can write to you after hours: when you are closed, the button is gone.</p><Bite className="mt-6" icon={<Icon.Check />} onClick={onClose}>Good</Bite></Sheet>
  if (st === 'install') return <Sheet key="i" title={shop ? 'Two steps first' : 'Two steps on an iPhone'} onClose={onClose}><p className="text-body font-semibold">{shop ? 'So this phone buzzes when a guest asks, ScrollBite has to be on its Home Screen. That is Apple\u2019s rule.' : 'An iPhone only lets apps on its Home Screen tell you things.'}</p><HomeSteps shop={shop} /><Bite className="mt-5" icon={<Icon.Check />} onClick={onClose}>Got it</Bite></Sheet>
  if (st === 'blocked') return <Sheet key="b" title="They are turned off" onClose={onClose}><p className="text-body font-semibold">This phone said no to us once, so we cannot ask again. You can:</p><ul className="nf-fix">{iPhone ? <><li>Open <b>Settings</b>, then <b>Notifications</b>.</li><li>Tap <b>ScrollBite</b> and turn on <b>Allow Notifications</b>.</li></> : <><li>Tap the sign left of the address, then <b>Permissions</b>.</li><li>Turn on <b>Notifications</b>.</li></>}<li>Come back and tap here again.</li></ul><Bite className="mt-6" icon={<Icon.Check />} onClick={() => { const x = phoneState(); setSt(x); if (x === 'blocked') say('Still turned off') }}>I turned them on</Bite></Sheet>
  if (st === 'no') return <Sheet key="n" title="Not on this phone" onClose={onClose}><p className="text-body">This browser cannot get notifications from us right now.{shop ? ' Use another phone of the team, or keep Tonight open on a tablet: questions show up there too.' : ''}</p><Bite className="mt-6" icon={<Icon.Check />} onClick={onClose}>OK</Bite></Sheet>
  if (sheet.prefs && st === 'ok') return (
    <Sheet key="p" title="Notifications" onClose={onClose}>
      {failed ? <><p role="alert" className="text-body">That did not load.</p><Bite className="mt-6" onClick={load}>Try again</Bite></> : !info ? <div className="py-8 grid place-items-center"><Dots /></div> : !info.here ? <><p className="text-body">This phone is quiet.</p><Bite className="mt-6" busy={busy} onClick={yes}>Turn them on</Bite></> : <>
        <ul className="-mx-5 nf-kinds">{KINDS.map(([k, w, sub]) => { const on = info.prefs?.[k] !== false; return <li key={k}><label data-press className="nf-row"><span className="flex-1 min-w-0"><span className="block text-t4 font-bold">{w}</span><span className="block mt-0.5 text-cap font-medium text-soft">{sub}</span></span><span className="q-switch" data-is={on || undefined} aria-hidden><span className="q-knob">{on && <Icon.Check size={13} />}</span></span><input type="checkbox" role="switch" switch="" className="real-switch" checked={on} aria-label={w} onChange={async e => { const v = e.target.checked, old = info; tick(); setInfo({ ...info, prefs: { ...info.prefs, [k]: v } }); const r = await pushSet({ [k]: v }); if (!r.ok) { setInfo(old); say('That did not change.') } }} /></label></li> })}</ul>
        <p className="mt-4 text-cap font-medium text-soft">Quiet from 10 at night to 9 in the morning. Only a plan that settles and an answer you wait for still come.</p>
        <div className="mt-2"><Button variant="danger" onClick={async () => { await turnOff(); say('This phone is quiet now'); onClose() }}>Turn all of them off</Button></div></>}
    </Sheet>)
  const [t, sub] = shop ? ['Will this phone hear it?', 'When a guest asks, this phone has to buzz, or they wait for nothing. We send one real notification now. Tap it, and questions are on.'] : WHY[sheet.why] || WHY.place
  return <Sheet key="q" title={t} onClose={onClose}><p className="text-body font-semibold">{sub}</p>{!shop && <p className="mt-2 text-ui text-soft">Quiet from 10 at night to 9 in the morning. You can turn each kind off in Settings.</p>}<Bite className="mt-6" busy={busy} onClick={st === 'ok' && sheet.again ? async () => { const s = await status(); if (s?.here) test(); else yes() } : yes}>{shop ? 'Send a test' : 'Tell me'}</Bite><div className="mt-1 flex justify-center"><Button variant="text" onClick={onClose}>{shop ? 'Not now' : 'No thanks'}</Button></div></Sheet>
}
