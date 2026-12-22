// Auth.jsx — joining with an invite, signing in, and the privacy page. Nobody sees these until they want to do something.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useApp } from './store'
import * as db from './db'
import { savedInvite, saveInvite, readInvite, joinDraft, saveDraft, usernameProblem } from './invite'
import { impact, reduced } from './fx'
import { useFrame } from './fit'
import { useLayout } from './layout'
import { run, shake } from './motion'
import { Burger, burgerH, rise } from './Burger'
import { useTall } from './CheckIn'
import { Icon, IconButton, Bite, Button, BigName, BackBtn, Dots, Field, Food, toneOfFood, useBar } from './ui'

export const cleanUser = v => v.toLowerCase().replace(/[^a-z0-9._@]/g, '').slice(0, 40)
const Svg = ({ children }) => <svg aria-hidden width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">{children}</svg>
const Eye = ({ off }) => <Svg><path d="M2.5 12S6 5.800 12 5.800 21.500 12 21.500 12 18 18.200 12 18.200 2.500 12 2.500 12z" /><circle cx="12" cy="12" r="2.800" fill="currentColor" />{off && <path d="M4 20L20 4" />}</Svg>
/** A password field you can look at. */
function Password({ label = 'Password', ...p }) {
  const [show, set] = useState(false)
  return <Field label={label} type={show ? 'text' : 'password'} autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={72} end={<IconButton variant="plain" label={show ? 'Hide what you typed' : 'Show what you typed'} aria-pressed={show} onClick={() => set(s => !s)}><Eye off={show} /></IconButton>} {...p} />
}
const Err = ({ children }) => children ? <p role="alert" className="mt-5 rounded-md bg-raised px-4 py-3 text-ui font-semibold">{children}</p> : null
/** One page with a form: title, a small piece of food beside it, the button always in reach. */
const Page = ({ onBack, title, cut, children, foot, onSubmit }) => {
  const tall = useTall()
  return (
    <form className="min-h-full flex flex-col max-w-[480px] mx-auto" noValidate onSubmit={e => { e.preventDefault(); onSubmit?.() }}>
      <div className="h-[calc(56px+env(safe-area-inset-top))] pt-[env(safe-area-inset-top)] px-2 flex items-center shrink-0"><BackBtn onClick={onBack} /></div>
      <div className="flex-1 px-5 relative"><BigName name={title} max={54} lines={2} pad={150} className="min-h-[96px]" />{cut && tall >= 640 && <span aria-hidden style={toneOfFood(cut)} className="absolute right-4 -top-3 w-[112px] h-[112px] rounded-full bg-gold grid place-items-center"><Food id={cut} px={118} eager shadow /></span>}{children}</div>
      <div className="sticky bottom-0 z-10 bg-bg px-5 pt-3 pb-[max(16px,env(safe-area-inset-bottom))]">{foot}</div>
    </form>)
}

/** Where a code goes in: "Paste my code" first looks at what you copied, then shows a field. onCode(code) with something that can be one. */
export function CodeEntry({ onCode, onPlate }) {
  const [open, setOpen] = useState(false), [t, setT] = useState(''), [err, setErr] = useState('')
  const take = (v, quiet) => { const c = readInvite(v) || (/^owner-?[a-z0-9-]+$/i.test(v.trim()) ? v.trim().toUpperCase() : ''); if (!c || (quiet && !/\d|-/.test(c))) { if (!quiet) setErr('That is not an invite. Paste the whole link or just the code.'); return false } saveInvite(c); onCode(c); return true }
  const paste = async () => { let v = ''; try { v = await Promise.race([navigator.clipboard.readText(), new Promise((_, no) => setTimeout(no, 6000))]) } catch { /* not allowed: they type or paste it */ } if (v && take(v, true)) return; setOpen(true) }
  if (!open) return <Bite icon={<Icon.Arrow />} onClick={paste}>Paste my code</Bite>
  return (
    <form className="fade-up" onSubmit={e => { e.preventDefault(); take(t) }} noValidate>
      <label className="block"><span className="sr-only">Invite code</span><input value={t} onChange={e => { setT(e.target.value); setErr('') }} autoFocus placeholder="Invite link or code" autoCapitalize="characters" autoCorrect="off" spellCheck={false} autoComplete="off" enterKeyHint="go" aria-invalid={!!err || undefined} className={`field ${onPlate ? '' : 'field-float'} w-full px-4 outline-none`} /></label>
      {err && <p role="alert" className="mt-2 text-ui font-semibold">{err}</p>}
      <Bite type="submit" className="mt-3">Use this code</Bite>
    </form>)
}

const SAY = {
  code: ['code', 'That invite code does not work. Check it with whoever invited you.'], username_taken: ['username', 'That username is taken. Try another one.'], username: ['username', 'Use 3 to 24 letters, numbers, dots or underscores.'], name: ['name', 'Add your name, up to 30 letters.'],
  email: ['email', 'That email does not look right.'], email_taken: ['email', 'There is already an account with that email. Sign in instead.'], password: ['password', 'Pick a longer or less common password.'], age: ['age', 'You need to be 13 or older.'], server: ['all', 'Something broke on our side. Nothing was created, so try again.'],
}
let shut = false // the burger closes once per visit
function Join({ onBack, onSignIn }) {
  const { nav, back } = useApp(), [code, setCode] = useState(savedInvite), [f, setF] = useState(() => ({ ...joinDraft(), password: '' })), [age, setAge] = useState(false), [err, setErr] = useState({}), [busy, setBusy] = useState(false), [badCode, setBadCode] = useState(false)
  const w = useFrame(), tall = useTall(), side = useLayout() === 'land', form = !!code, art = useRef(null), panel = useRef(null), low = useRef(null), say = useRef(null), was = useRef(null), root = useRef(null), [play] = useState(() => (shut ? null : 120)); useBar('#FFB81C')
  useEffect(() => { shut = true }, [])
  const full = Math.max(170, Math.min(w - 32, 380, side ? tall - 60 : (tall - 372) / 1.02)), W = Math.round(form ? Math.min(210, w * 0.54) : full)
  useLayoutEffect(() => { // the words and the button come in once the bun is down
    if (play === null) return
    if (form) rise(panel.current, { delay: 0, y: 60, ms: 420 }); else { rise(say.current, { delay: play + 720, y: 16 }); rise(low.current, { delay: play + 780, y: 26, ms: 380 }) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => { // from the poster to the form: the burger moves up and the form comes from below
    const b = art.current?.getBoundingClientRect(), a = was.current; was.current = b; if (!a || !b || Math.abs(a.width - b.width) < 8 || !form) return
    const e = 'cubic-bezier(.32,.72,0,1)'; root.current?.closest('.layer')?.scrollTo(0, 0)
    run(art.current, [{ transform: `translate(${a.left + a.width / 2 - b.left - b.width / 2}px,${a.top - b.top}px) scale(${a.width / b.width})` }, { transform: 'none' }], { duration: 460, easing: e, id: 'art' }); run(panel.current, [{ transform: `translateY(${innerHeight * 0.7}px)` }, { transform: 'none' }], { duration: 460, easing: e, id: 'panel' })
  }, [form])
  const up = (k, c = x => x) => e => { const v = c(e.target.value); setF(o => { const n = { ...o, [k]: v }; saveDraft(n); return n }); setErr(o => ({ ...o, [k]: '', all: '' })) }
  const point = k => { const el = root.current?.querySelector(`[data-f="${k}"]`); el?.scrollIntoView({ block: 'center', behavior: reduced() ? 'auto' : 'smooth' }); const i = el?.querySelector('input'); if (i) i.focus({ preventScroll: true }); else shake(el) }
  const send = async () => {
    if (busy) return
    const e = {}, left = 8 - f.password.length
    if (badCode && !readInvite(code) && !/^OWNER/i.test(code)) e.code = 'Paste the code you were given.'
    if (!f.name.trim()) e.name = 'Add your name.'
    const u = usernameProblem(f.username); if (u) e.username = f.username ? u : 'Pick a username.'
    if (!/^\S+@\S+\.\S{2,}$/.test(f.email.trim())) e.email = f.email.trim() ? 'That email does not look right.' : 'Add your email.'
    if (left > 0) e.password = f.password ? `${left} more ${left === 1 ? 'character' : 'characters'}.` : 'Pick a password, 8 characters or more.'
    if (!age) e.age = 'Tick this to join.'
    setErr(e); const first = ['code', 'name', 'username', 'email', 'password', 'age'].find(k => e[k]); if (first) { impact(); setTimeout(() => point(first), 0); return }
    setBusy(true)
    try {
      const body = { code: (readInvite(code) || code).trim(), name: f.name.trim(), username: f.username, email: f.email.trim().toLowerCase(), password: f.password }, r = await db.join(body)
      if (!r?.ok) { const [k, m] = SAY[r?.reason] || SAY.server; if (k === 'code') setBadCode(true); setErr({ [k]: m }); setBusy(false); if (k !== 'all') setTimeout(() => point(k), 30); return }
      saveInvite(body.code)
      try { await db.signIn(body.email, body.password) } catch { onSignIn(body.email, 'Your account is ready. Sign in to start.') }
    } catch (x) { setErr({ all: db.why(x, 'That did not go through. Nothing was created, so try again.') }); setBusy(false) }
  }
  const burger = <div ref={art} className="relative shrink-0"><Burger name="ScrollBite" width={W} max={form ? 54 : 96} play={was.current ? null : play} onShut={was.current || play === null ? undefined : impact} /></div>
  if (!form) return (
    <div ref={root} className="on-food min-h-full flex flex-col land:flex-row land:items-center overflow-x-clip" data-testid="join">
      <div className="flex-1 flex flex-col land:h-full"><div className="h-[calc(56px+env(safe-area-inset-top))] pt-[env(safe-area-inset-top)] px-4 flex items-center shrink-0 land:absolute"><BackBtn light onClick={onBack} /></div>
        <p ref={say} className="human text-[32px] leading-[34px] px-5 pt-1 land:hidden">See it on video.<br />Eat there tonight.</p>
        <div className="flex-1 grid place-items-center py-3 relative"><span aria-hidden className="absolute rounded-full bg-circle" style={{ width: full * 1.06, height: full * 1.06 }} />{burger}</div></div>
      <div ref={low} className="w-full max-w-[480px] mx-auto px-5 pb-[max(14px,env(safe-area-inset-bottom))] land:flex-1 land:pb-0">
        <p className="mb-4 text-body font-semibold max-w-[320px]">You need an invite to join. Looking around is free.</p>
        <CodeEntry onCode={setCode} />
        <div className="mt-1 flex flex-wrap justify-center gap-x-7"><Button variant="text" onClick={back}>Keep looking</Button><Button variant="text" onClick={onSignIn.bind(null, '', '')}>I have an account</Button></div>
      </div>
    </div>)
  return (
    <form ref={root} className="on-food min-h-full flex flex-col land:grid land:grid-cols-[minmax(220px,38%)_1fr]" noValidate onSubmit={e => { e.preventDefault(); send() }} data-testid="join">
      <div className="relative shrink-0 land:sticky land:top-0 land:h-dvh land:grid land:place-items-center"><div className="absolute z-10 left-2 top-[calc(6px+env(safe-area-inset-top))]"><BackBtn onClick={onBack} /></div>
        <div className="pt-[calc(12px+env(safe-area-inset-top))] pb-4 flex justify-center" style={{ minHeight: burgerH('ScrollBite', W, 54) + 28 }}>{burger}</div></div>
      <div ref={panel} data-plate className="flex-1 flex flex-col bg-bg text-ink rounded-t-xl land:rounded-t-none"><div className="w-full max-w-[480px] mx-auto flex-1 px-5 pt-6">
        <h1 className="display text-t1">{badCode ? 'Almost in' : 'You\u2019re invited'}</h1><p className="mt-0.5 text-ui text-soft">Free, about a minute.</p>
        <div className="mt-5 space-y-4">
          {badCode && <div data-f="code"><Field label="Invite code" value={code} onChange={e => { setCode(e.target.value || ' '); setErr({}) }} error={err.code} autoCapitalize="characters" autoCorrect="off" spellCheck={false} autoComplete="off" enterKeyHint="next" /></div>}
          <div data-f="name"><Field label="Your name" value={f.name} onChange={up('name')} error={err.name} maxLength={30} autoComplete="name" autoCapitalize="words" enterKeyHint="next" /></div>
          <div data-f="username"><Field label="Username" hint="Other members see this. Do not use your email." value={f.username} onChange={up('username', cleanUser)} error={err.username} autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="off" enterKeyHint="next" /></div>
          <div data-f="email"><Field label="Email" type="email" inputMode="email" hint="For signing in. Members never see it." value={f.email} onChange={up('email')} error={err.email} autoCapitalize="none" autoCorrect="off" autoComplete="email" enterKeyHint="next" /></div>
          <div data-f="password"><Password value={f.password} onChange={up('password')} hint="8 characters or more." error={err.password} autoComplete="new-password" enterKeyHint="done" /></div>
          <div data-f="age"><button type="button" role="checkbox" aria-checked={age} aria-invalid={!!err.age || undefined} onClick={() => { setAge(a => !a); setErr(o => ({ ...o, age: '' })) }} className="min-h-[52px] w-full flex items-center gap-3 text-left text-[16px] font-bold"><span className="tick">{age && <Icon.Check size={16} className="check-pop" />}</span>I am 13 or older</button>{err.age && <p role="alert" className="text-ui font-semibold text-danger">{err.age}</p>}</div>
        </div>
        <p className="mt-2 text-cap text-soft">Members see your name on what you post. Where you check in stays between friends. <button type="button" onClick={() => nav('/privacy')} className="btn-text !text-[14px] !min-h-11">What we keep, and why</button></p>
        <Err>{err.all}</Err>
      </div>
        <div className="sticky bottom-0 z-10 bg-bg"><div className="max-w-[480px] mx-auto px-5 pt-3 pb-[max(14px,env(safe-area-inset-bottom))]"><Bite type="submit" busy={busy}>Join</Bite></div></div>
      </div>
    </form>)
}
function SignIn({ onBack, email: start, note, onJoin }) {
  const [email, setEmail] = useState(start || ''), [pw, setPw] = useState(''), [err, setErr] = useState({}), [busy, setBusy] = useState(false), [lost, setLost] = useState(false)
  const go = async () => {
    if (busy) return
    const e = {}; if (!email.trim()) e.email = 'Add your email.'; if (!pw) e.pw = 'Add your password.'; setErr(e); if (e.email || e.pw) { impact(); return }
    setBusy(true); try { await db.signIn(email.trim().toLowerCase(), pw) } catch (x) { setErr({ all: x.status === 400 ? 'That email and password do not match.' : db.why(x, 'Sign in did not go through. Try again.') }); setBusy(false) }
  }
  return (
    <Page title="Welcome back" cut="c2" onBack={onBack} onSubmit={go} foot={<Bite type="submit" busy={busy}>Sign in</Bite>}>
      {note && <p className="mt-3 text-body font-semibold">{note}</p>}
      <div className="mt-6 space-y-4"><Field label="Email" type="email" inputMode="email" value={email} onChange={e => { setEmail(e.target.value); setErr({}) }} error={err.email} autoCapitalize="none" autoCorrect="off" autoComplete="email" enterKeyHint="next" /><Password value={pw} onChange={e => { setPw(e.target.value); setErr({}) }} error={err.pw} autoComplete="current-password" enterKeyHint="go" /></div>
      <Err>{err.all}</Err>
      <div className="mt-2 flex flex-wrap gap-x-7"><Button variant="text" onClick={() => setLost(true)}>Forgot your password?</Button>{onJoin && <Button variant="text" onClick={onJoin}>I am new here</Button>}</div>
      {lost && <p className="mt-2 text-ui text-soft fade-up" data-testid="lost">Ask Rafael, or whoever invited you, for a new password link. It works once, and you pick the new password yourself.</p>}
    </Page>)
}

/** The one-time link the owner sends someone who forgot their password (/#reset=TOKEN). */
export function Reset({ token }) {
  const { nav, go: tab, say } = useApp(), [pw, setPw] = useState(''), [err, setErr] = useState({}), [busy, setBusy] = useState(false), [dead, setDead] = useState(!token)
  const go = async () => {
    if (busy) return; if (pw.length < 8) { setErr({ pw: pw ? `${8 - pw.length} more ${pw.length === 7 ? 'character' : 'characters'}.` : 'Pick a password, 8 characters or more.' }); impact(); return }
    setBusy(true); setErr({})
    try {
      const r = await db.setPassword(token, pw)
      if (!r?.ok) { setBusy(false); if (r?.reason === 'link') setDead(true); else setErr(r?.reason === 'password' ? { pw: 'Pick a longer or less common password.' } : { all: 'Something broke on our side. Your password did not change, so try again.' }); return }
      try { await db.signIn(r.email, pw); say('New password saved'); tab('watch') } catch { nav('/signin') }
    } catch (e) { setErr({ all: db.why(e, 'That did not go through. Try again.') }); setBusy(false) }
  }
  if (dead) return <Page title="This link is used up" cut="croissant" onBack={() => tab('watch')} foot={<Bite onClick={() => nav('/signin')}>Sign in</Bite>}><p className="mt-5 text-body font-medium max-w-[320px]">It works once and lasts 24 hours. Ask for a new one.</p></Page>
  return <Page title="Pick a new password" cut="croissant" onBack={() => tab('watch')} onSubmit={go} foot={<Bite type="submit" busy={busy}>Save and sign in</Bite>}><div className="mt-6"><Password label="New password" hint="8 characters or more." value={pw} onChange={e => { setPw(e.target.value); setErr({}) }} error={err.pw} autoComplete="new-password" enterKeyHint="done" /></div><Err>{err.all}</Err></Page>
}

/** The join and sign-in pages. Opened from the "join to ..." sheet or from You; Back goes right back to looking around. */
export default function Door({ start }) {
  const { back, uid } = useApp(), [at, setAt] = useState({ k: start }), leave = () => (at.k === start ? back() : setAt({ k: start }))
  if (uid) return <div className="h-full grid place-items-center"><Dots /></div>
  return at.k === 'join' ? <Join onBack={leave} onSignIn={(email, note) => setAt({ k: 'signin', email, note })} /> : <SignIn onBack={leave} email={at.email} note={at.note} onJoin={() => (start === 'join' ? setAt({ k: 'join' }) : setAt({ k: 'join' }))} />
}

const P = ({ t, children }) => <section className="mt-8"><h2 className="display text-t3">{t}</h2><div className="mt-2 text-ui leading-[22px] text-soft space-y-2.5">{children}</div></section>
export function Privacy() {
  const { back } = useApp(), top = useRef(null); useEffect(() => { top.current?.scrollIntoView() }, [])
  return (
    <div className="min-h-full max-w-[640px] mx-auto pb-12" data-testid="privacy" ref={top}><div className="sticky top-0 bg-bg h-[calc(56px+env(safe-area-inset-top))] pt-[env(safe-area-inset-top)] px-2 flex items-center"><BackBtn onClick={back} /></div><div className="px-5">
      <BigName name="What we keep, and why" max={48} lines={2} /><p className="mt-3 human text-say2 max-w-[330px]">A small test run by Rafael in Philadelphia. No ads, and nothing is sold.</p>
      <P t="Just looking"><p>You can look around without an account. The app then keeps only settings on your own phone. The companies that host it, GitHub for the page and Supabase for clips and data, can log your internet address, like any website.</p></P>
      <P t="What we keep"><p>Your email, name, username, photo and the day you joined. The clips, photos, comments, likes, ratings and notes you send. Places you save and check in at, with the time. Who you follow, block or report.</p><p>A few taps, so we can tell if the app gets people out to eat: opening the app, watching a clip, Go there, opening Maps, starting a trip, and I&#8217;m here.</p></P>
      <P t="Your location"><p>Checking in sends your exact position once. The server measures how far you are from the place and does not save the position.</p><p>Posting a clip or rating shows people you were at that place, and when. The hidden location inside a photo or video is removed on your phone before it is sent.</p><p>To show places and routes, your phone asks map services directly: OpenStreetMap&#8217;s Overpass gets a rounded position (about 100 meters), the routing service gets your start and the place, and OpenFreeMap sends the map pictures. They see your internet address too.</p></P>
      <P t="Who sees what"><p>Anyone who opens ScrollBite can watch your clips and read your ratings, with the place and the time. Without an account they see &#8220;A member&#8221; and the day.</p><p>Members also see your name, username and photo, your profile page, your comments, what you liked and when you joined.</p><p>Friends (you follow each other) see where you checked in.</p><p>In the app only you see what you saved. Rafael runs the database and could look, and will not unless something is broken or unsafe.</p><p>On his page Rafael sees your name, username, email, how many check-ins and clips you have, when you last opened the app, your feedback, and anything that was reported. He can take posts down for good, remove a person, and make you a new password link. He cannot see your password. People you report are not told.</p></P>
      <P t="The demo"><p>Demo people and places are made up. What you do with them stays on your phone.</p></P>
      <P t="Leaving"><p>You can delete any clip, comment or rating. You, Settings, Delete my account removes your account and everything you posted. A place you added stays on the map, without your name.</p></P>
      <P t="Age"><p>You need to be 13 or older.</p></P>
      <P t="Questions"><p>Use Send feedback in Settings, or ask Rafael.</p></P>
    </div></div>)
}
