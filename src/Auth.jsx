// Auth.jsx — joining with an invite, signing in, and the privacy page. Nobody sees these until they want to do something.
import { useEffect, useRef, useState } from 'react'
import { useApp } from './store'
import * as db from './db'
import { cleanUser } from './Sheets'
import { savedInvite } from './invite'
import { Button, BackBtn, Dots, Icon } from './ui'

const F = ({ label, hint, ...p }) => <label className="block mt-4"><span className="eyebrow">{label}</span><input {...p} className="field mt-1.5 w-full h-[52px] rounded-md px-4 outline-none font-semibold" />{hint && <span className="block mt-1.5 text-cap text-muted">{hint}</span>}</label>
const SAY = {
  code: [0, 'That invite code does not work. Check it with whoever invited you.'], username_taken: [0, 'That username is taken. Try another one.'], username: [0, 'Usernames are 3 to 24 letters, numbers, dots or underscores.'], name: [0, 'Add your name, up to 30 letters.'],
  email: [1, 'That email does not look right.'], email_taken: [1, 'There is already an account with that email. Sign in instead.'], password: [1, 'Use at least 8 characters for the password.'], age: [1, 'You need to be 13 or older.'], server: [1, 'Something broke on our side. Nothing was created, so try again.'],
}
const Page = ({ onBack, title, children, foot }) => (
  <div className="h-full overflow-y-auto hide-scroll" style={{ paddingBottom: 'var(--kb, 0px)' }}><form className="min-h-full flex flex-col max-w-[480px] mx-auto" onSubmit={e => e.preventDefault()}>
    <div className="h-[calc(52px+env(safe-area-inset-top))] pt-[env(safe-area-inset-top)] px-1.5 flex items-center shrink-0"><BackBtn onClick={onBack} /></div>
    <div className="flex-1 px-5"><h1 className="display text-t1">{title}</h1>{children}</div><div className="sticky bottom-0 bg-bg px-5 pt-4 pb-[max(18px,env(safe-area-inset-bottom))]">{foot}</div></form></div>)

function Join({ onBack, onSignIn }) {
  const { nav } = useApp(), [typed, setTyped] = useState(!savedInvite()), [step, setStep] = useState(0), [f, setF] = useState({ code: savedInvite(), name: '', username: '', email: '', password: '' }), [age, setAge] = useState(false), [err, setErr] = useState(''), [busy, setBusy] = useState(false), up = (k, c = x => x) => e => { const v = c(e.target.value); setF(o => ({ ...o, [k]: v })); setErr('') }
  const one = f.code.trim() && f.name.trim() && f.username.length >= 3, two = /.+@.+\..+/.test(f.email) && f.password.length >= 8 && age
  const send = async () => {
    setBusy(true); setErr('')
    try {
      const body = { code: f.code.trim(), name: f.name.trim(), username: f.username, email: f.email.trim().toLowerCase(), password: f.password }, r = await db.join(body)
      if (!r?.ok) { const [s, m] = SAY[r?.reason] || SAY.server; if (r?.reason === 'code') setTyped(true); setStep(s); setErr(m); setBusy(false); return }
      try { await db.signIn(body.email, body.password) } catch { onSignIn(body.email, 'Your account is ready. Sign in to start.') }
    } catch (e) { setErr(db.why(e, 'That did not go through. Nothing was created, so try again.')); setBusy(false) }
  }
  const alert = err && <p role="alert" className="mt-4 text-ui font-semibold text-danger">{err}</p>
  return step === 0 ? (
    <Page key="1" title="Join ScrollBite" onBack={onBack} foot={<Button full type="submit" disabled={!one} onClick={() => setStep(1)}>Next</Button>}>
      {typed ? <F label="Invite code" value={f.code} onChange={up('code')} autoCapitalize="characters" autoCorrect="off" spellCheck={false} autoComplete="off" enterKeyHint="next" /> : <p className="mt-4 h-[52px] rounded-md bg-surface px-4 flex items-center gap-2.5 text-ui font-bold"><Icon.Check size={16} className="text-accent" />You are invited</p>}<F label="Your name" value={f.name} onChange={up('name')} maxLength={30} autoComplete="name" enterKeyHint="next" /><F label="Username" hint="Friends find you by this." value={f.username} onChange={up('username', cleanUser)} autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="username" enterKeyHint="next" />{alert}
    </Page>) : (
    <Page key="2" title="Almost in" onBack={() => { setStep(0); setErr('') }} foot={<Button full type="submit" disabled={!two || busy} onClick={send}>{busy ? <Dots /> : 'Join'}</Button>}>
      <F label="Email" type="email" inputMode="email" value={f.email} onChange={up('email')} autoCapitalize="none" autoCorrect="off" autoComplete="email" enterKeyHint="next" /><F label="Password" type="password" hint="8 characters or more." value={f.password} onChange={up('password')} autoComplete="new-password" enterKeyHint="done" />
      <button type="button" role="checkbox" aria-checked={age} onClick={() => setAge(a => !a)} className="mt-4 min-h-[52px] w-full flex items-center gap-3 text-left text-ui font-semibold"><span className={`w-7 h-7 rounded-[8px] grid place-items-center border-[1.5px] ${age ? 'bg-gold border-accent text-on-gold' : 'border-line'}`}>{age && <svg className="check-pop" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>}</span>I am 13 or older</button>
      <p className="mt-1 text-cap text-soft">We keep your account, what you post, your check-ins and taps like Go there. Your exact position is used to check you in and is not saved. <button type="button" onClick={() => nav('/privacy')} className="block underline underline-offset-2 font-semibold text-ink min-h-11">Read more</button></p>{alert}
    </Page>)
}
function SignIn({ onBack, email: start, note }) {
  const [email, setEmail] = useState(start || ''), [pw, setPw] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [lost, setLost] = useState(false)
  const go = async () => { setBusy(true); setErr(''); try { await db.signIn(email.trim().toLowerCase(), pw) } catch (e) { setErr(e.status === 400 ? 'That email and password do not match.' : db.why(e, 'Sign in did not go through. Try again.')); setBusy(false) } }
  return (
    <Page title="Welcome back" onBack={onBack} foot={<Button full type="submit" disabled={busy || !email || !pw} onClick={go}>{busy ? <Dots /> : 'Sign in'}</Button>}>
      {note && <p className="mt-2 text-ui text-soft">{note}</p>}
      <F label="Email" type="email" inputMode="email" value={email} onChange={e => setEmail(e.target.value)} autoCapitalize="none" autoCorrect="off" autoComplete="email" enterKeyHint="next" /><F label="Password" type="password" value={pw} onChange={e => setPw(e.target.value)} autoComplete="current-password" enterKeyHint="go" />
      {err && <p role="alert" className="mt-4 text-ui font-semibold text-danger">{err}</p>}
      <button type="button" onClick={() => setLost(true)} className="btn-tertiary !px-0 mt-2">Forgot your password?</button>{lost && <p className="text-ui text-soft fade-up" data-testid="lost">Ask Rafael, or whoever invited you, for a new password link. It works once, and you pick the new password yourself.</p>}
    </Page>)
}

/** /reset/:token, the one-time link the owner sends someone who forgot their password. */
export function Reset({ token }) {
  const { nav, go: tab, say } = useApp(), [pw, setPw] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [dead, setDead] = useState(false)
  const go = async () => {
    setBusy(true); setErr('')
    try {
      const r = await db.setPassword(token, pw)
      if (!r?.ok) { setBusy(false); if (r?.reason === 'link') setDead(true); else setErr(r?.reason === 'password' ? 'Pick a longer or less common password, 8 characters or more.' : 'Something broke on our side. Your password did not change, so try again.'); return }
      try { await db.signIn(r.email, pw); say('New password saved'); tab('watch') } catch { nav('/signin') }
    } catch (e) { setErr(db.why(e, 'That did not go through. Try again.')); setBusy(false) }
  }
  if (dead) return <Page title="This link is used up" onBack={() => tab('watch')} foot={<Button full type="button" onClick={() => nav('/signin')}>Sign in</Button>}><p className="mt-2 text-ui text-soft">It works once and lasts 24 hours. Ask for a new one.</p></Page>
  return <Page title="Pick a new password" onBack={() => tab('watch')} foot={<Button full type="submit" disabled={busy || pw.length < 8} onClick={go}>{busy ? <Dots /> : 'Save and sign in'}</Button>}><F label="New password" type="password" hint="8 characters or more." value={pw} onChange={e => { setPw(e.target.value); setErr('') }} autoComplete="new-password" enterKeyHint="done" />{err && <p role="alert" className="mt-4 text-ui font-semibold text-danger">{err}</p>}</Page>
}

/** The join and sign-in pages. Opened from the "join to ..." sheet or from You; Back goes right back to looking around. */
export default function Door({ start }) {
  const { back, uid } = useApp(), [at, setAt] = useState({ k: start }), leave = () => (at.k === start ? back() : setAt({ k: start }))
  if (uid) return <div className="h-full grid place-items-center"><Dots /></div>
  return at.k === 'join' ? <Join onBack={leave} onSignIn={(email, note) => setAt({ k: 'signin', email, note })} /> : <SignIn onBack={leave} email={at.email} note={at.note} />
}

const P = ({ t, children }) => <section className="mt-6"><h2 className="text-t4 font-extrabold semiwide">{t}</h2><div className="mt-1 text-ui leading-[22px] text-soft space-y-2">{children}</div></section>
export function Privacy() {
  const { back } = useApp(), top = useRef(null); useEffect(() => { top.current?.scrollIntoView() }, [])
  return (
    <div className="min-h-full max-w-[640px] mx-auto pb-12" data-testid="privacy" ref={top}><div className="sticky top-0 bg-bg h-[calc(52px+env(safe-area-inset-top))] pt-[env(safe-area-inset-top)] px-1.5 flex items-center"><BackBtn onClick={back} /></div><div className="px-5">
      <h1 className="display text-t1">What we keep, and why</h1><p className="mt-2 text-ui text-soft">ScrollBite is a small test run by Rafael in Philadelphia. No ads, and nothing is sold.</p>
      <P t="Just looking"><p>You can look around without an account. We keep nothing about you then, only settings on your own phone.</p></P>
      <P t="What we keep"><p>Your email, name, username and photo. The clips, photos, comments, ratings and notes you send. Places you save and check in at, with the time. Who you follow, block or report.</p><p>A few taps, so we can tell if the app gets people out to eat: opening the app, watching a clip, Go there, Open in Maps, starting a trip, and I&#8217;m here.</p></P>
      <P t="Your location"><p>Checking in sends your exact position once. The server measures how far you are from the place and does not save the position.</p><p>To show places and routes, your phone asks map services directly: OpenStreetMap&#8217;s Overpass gets a rounded position (about 100 meters), the routing service gets your start and the place, and OpenFreeMap sends the map pictures. They see your internet address, like any website.</p></P>
      <P t="Who sees what"><p>Anyone who opens ScrollBite can watch your clips and read your ratings, with your name, username and photo. They do not need an account.</p><p>Only members see your profile page and your comments.</p><p>Rafael, who runs the test, can see your name, username, how many check-ins and clips you have, when you last opened the app, your feedback, and anything that was reported. He can take posts down and make you a new password link. He cannot see your password.</p><p>Only friends (you follow each other) see where you checked in. Only you see what you saved. People you report are not told.</p></P>
      <P t="Leaving"><p>You can delete any clip, comment or rating. You, Settings, Delete my account removes your account and everything you posted.</p></P>
      <P t="Age"><p>You need to be 13 or older.</p></P>
      <P t="Questions"><p>Use Send feedback in Settings, or ask Rafael.</p></P>
    </div></div>)
}
