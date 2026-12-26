// Auth.jsx — joining with an invite, signing in, a new password. Nobody sees these until they want to do something.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useApp } from './store'
import * as db from './db'
import { join, wasTooYoung, forgotPassword, resetWithCode, newPassword, resetting, codeTaken, endReset } from './db/account'
import { countIt } from './db/truth'
import { savedInvite, saveInvite, readInvite, joinDraft, saveDraft, clearDraft, usernameProblem } from './invite'
import { inApp } from './inapp'
import { impact, tick, reduced } from './fx'
import { useFrame } from './fit'
import { useLayout } from './layout'
import { run, shake } from './motion'
import { rise } from './Burger'
import { useTall } from './CheckIn'
import { Quiet } from './quiet/parts'
import { Bitten, Lockup } from './quiet/Lockup'
import { monthYear, switches } from './quiet/state'
import Outside from './quiet/Outside'
import { TryLine } from './try/parts'
import { Icon, IconButton, Bite, Button, BackBtn, Dots, Field, useBar } from './ui'
export { Privacy } from './Legal'

export const cleanUser = v => v.toLowerCase().replace(/[^a-z0-9._@]/g, '').slice(0, 40)
const Svg = ({ children }) => <svg aria-hidden width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">{children}</svg>
const Eye = ({ off }) => <Svg><path d="M2.5 12S6 5.800 12 5.800 21.500 12 21.500 12 18 18.200 12 18.200 2.500 12 2.500 12z" /><circle cx="12" cy="12" r="2.800" fill="currentColor" />{off && <path d="M4 20L20 4" />}</Svg>
/** A password field you can look at. */
function Password({ label = 'Password', ...p }) {
  const [show, set] = useState(false)
  return <Field label={label} type={show ? 'text' : 'password'} autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={72} end={<IconButton variant="plain" label={show ? 'Hide what you typed' : 'Show what you typed'} aria-pressed={show} onClick={() => set(s => !s)}><Eye off={show} /></IconButton>} {...p} />
}
const Err = ({ children }) => children ? <p role="alert" className="mt-5 text-ui font-semibold text-danger">{children}</p> : null
/** A quiet page with a form in it. The button stands right under the last field, and stays above the keyboard when there is no room. */
const Page = ({ onBack, title, human, food, tone, children, foot, under, onSubmit }) => (
  <Quiet back={onBack} title={title} human={human} food={food} tone={tone} max={84}>
    <form noValidate onSubmit={e => { e.preventDefault(); onSubmit?.() }}>{children}{foot && <div className="q-foot">{foot}</div>}{under}</form>
  </Quiet>)

/** Where a code goes in: "Paste my code" first looks at what you copied, then shows a field. onCode(code) with something that can be one. */
export function CodeEntry({ onCode, onPlate, label = 'Paste my code' }) {
  const [open, setOpen] = useState(false), [t, setT] = useState(''), [err, setErr] = useState('')
  const take = (v, quiet) => { const c = readInvite(v) || (/^owner-?[a-z0-9-]+$/i.test(v.trim()) ? v.trim().toUpperCase() : ''); if (!c || (quiet && !/\d|-/.test(c))) { if (!quiet) setErr('That is not an invite. Paste the whole link or just the code.'); return false } saveInvite(c); onCode(c); return true }
  const paste = async () => { let v = ''; try { v = await Promise.race([navigator.clipboard.readText(), new Promise((_, no) => setTimeout(no, 6000))]) } catch { /* not allowed: they type or paste it */ } if (v && take(v, true)) return; setOpen(true) }
  if (!open) return <Bite icon={<Icon.Arrow />} onClick={paste}>{label}</Bite>
  return (
    <form className="fade-up" onSubmit={e => { e.preventDefault(); take(t) }} noValidate>
      <label className="block"><span className="sr-only">Invite code</span><input value={t} onChange={e => { setT(e.target.value); setErr('') }} autoFocus placeholder="Invite link or code" autoCapitalize="characters" autoCorrect="off" spellCheck={false} autoComplete="off" enterKeyHint="go" aria-invalid={!!err || undefined} className={`field ${onPlate ? '' : 'field-float'} w-full px-4 outline-none`} /></label>
      {err && <p role="alert" className="mt-2 text-ui font-semibold">{err}</p>}
      <Bite type="submit" className="mt-3">Use this code</Bite>
    </form>)
}

const SAY = {
  code: ['code', 'That invite code does not work. Check it with whoever invited you.'], username_taken: ['username', 'That username is taken. Try another one.'], username: ['username', 'Use 3 to 24 letters, numbers, dots or underscores.'], name: ['name', 'Add your name, up to 30 letters.'],
  email: ['email', 'That email does not look right.'], email_taken: ['email', 'There is already an account with that email. Sign in instead.'], password: ['password', 'Pick a longer or less common password.'], date: ['born', 'That month is not here yet.'], slow: ['all', 'Too many tries. Wait a few minutes and try again.'], network: ['all', 'The connection dropped. Try again.'], server: ['all', 'Something broke on our side. Try again.'],
}
let seen = false // the name bites its burger once per visit
const Stop = ({ onBack }) => {
  const { go } = useApp()
  return <Quiet back={onBack} tone="butter" human="Not yet, but soon" title={'See you\nlater'} food="pancakes" max={92} testid="too-young"><p className="mt-10 text-body font-semibold max-w-[320px]">ScrollBite accounts are for people who are 13 or older.</p><p className="mt-3 text-body text-soft max-w-[320px]">Nothing you typed was kept or sent. You can still look around and find something to eat.</p><Bite className="mt-8" onClick={() => go('watch')}>Keep looking</Bite></Quiet>
}
function Join({ onBack, onSignIn }) {
  const { nav, back, setSheet } = useApp(), [code, setCode] = useState(savedInvite), [shop, setShop] = useState(() => { try { return sessionStorage.getItem('sb-run') || '' } catch { return '' } }), [f, setF] = useState(() => ({ ...joinDraft(), password: '', born: null })), [err, setErr] = useState({}), [busy, setBusy] = useState(false), [badCode, setBadCode] = useState(false), [young, setYoung] = useState(wasTooYoung)
  const w = useFrame(), tall = useTall(), side = useLayout() === 'land', form = !!code || !!shop, art = useRef(null), panel = useRef(null), low = useRef(null), say = useRef(null), was = useRef(null), root = useRef(null), lost = useRef(false), [play] = useState(() => (seen ? null : 200)); useBar('#FFB81C')
  useEffect(() => { seen = true; countIt('join_open') }, [])
  // The poster: letters as wide as the page, the burger takes the room that is left under them.
  const s = Math.round(Math.min((w - 40) / 2.67, side ? (tall - 60) / 3.3 : Math.max(72, (tall - 412) / 3.1))), big = Math.round(Math.min(w * 0.94, side ? 999 : Math.max(96, (tall - 406 - s * 1.3) / 0.772 + 20), side ? s * 1.75 : 999)), small = Math.round(Math.min(w * 0.46, 196))
  useLayoutEffect(() => { // everything you can press is there at once; the name takes its bite meanwhile
    if (play === null) return
    if (form) rise(panel.current, { delay: 0, y: 60, ms: 420 }); else { rise(say.current, { delay: 0, y: 12 }); rise(low.current, { delay: 80, y: 20, ms: 300 }) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => { // from the poster to the form: the burger moves to its corner and the form comes from below
    const b = art.current?.getBoundingClientRect(), a = was.current; was.current = b; if (!a || !b || Math.abs(a.width - b.width) < 8 || !form) return
    const e = 'cubic-bezier(.32,.72,0,1)'; root.current?.closest('.layer')?.scrollTo(0, 0)
    run(art.current, [{ transform: `translate(${a.left + a.width / 2 - b.left - b.width / 2}px,${a.top + a.height / 2 - b.top - b.height / 2}px) scale(${a.width / b.width})` }, { transform: 'none' }], { duration: 460, easing: e, id: 'art' }); run(panel.current, [{ transform: `translateY(${innerHeight * 0.7}px)` }, { transform: 'none' }], { duration: 460, easing: e, id: 'panel' })
  }, [form])
  const up = (k, c = x => x) => e => { const v = c(e.target.value); setF(o => { const n = { ...o, [k]: v }; saveDraft(n); return n }); setErr(o => ({ ...o, [k]: '', all: '' })) }
  const point = k => { const el = root.current?.querySelector(`[data-f="${k}"]`); el?.scrollIntoView({ block: 'center', behavior: reduced() ? 'auto' : 'smooth' }); const i = el?.querySelector('input'); if (i) i.focus({ preventScroll: true }); else shake(el) }
  const send = async () => {
    if (busy) return
    const e = {}, left = 8 - f.password.length
    if (badCode && !readInvite(code) && !/^OWNER/i.test(code)) e.code = 'Paste the code you were given.'
    if (!f.name.trim()) e.name = 'Add your name.'
    const u = usernameProblem(f.username); if (u) e.username = f.username ? u : 'Pick a username.'
    if (!f.born) e.born = 'Pick your month and year.'
    if (!/^\S+@\S+\.\S{2,}$/.test(f.email.trim())) e.email = f.email.trim() ? 'That email does not look right.' : 'Add your email.'
    if (left > 0) e.password = f.password ? `${left} more ${left === 1 ? 'character' : 'characters'}.` : 'Pick a password, 8 characters or more.'
    setErr(e); const first = ['code', 'name', 'username', 'born', 'email', 'password'].find(k => e[k]); if (first) { impact(); setTimeout(() => point(first), 0); return }
    setBusy(true)
    try {
      const body = { code: (readInvite(code) || code).trim(), name: f.name.trim(), username: f.username, email: f.email.trim().toLowerCase(), password: f.password, year: f.born.year, month: f.born.month, ...(shop && { shop, code: '' }) }, r = await join(body)
      if (r?.reason === 'age') { clearDraft(); setF({ name: '', username: '', email: '', password: '', born: null }); setBusy(false); setYoung(true); return }
      if (r?.reason === 'network') lost.current = true // the account may be there and only the answer got lost
      else if (!r?.ok && lost.current && ['email_taken', 'username_taken', 'code'].includes(r?.reason)) try { await db.signIn(body.email, body.password); return } catch (x) {
        if (x.status !== 400) { setErr({ all: (x.status === 429 ? SAY.slow : x.status >= 500 ? SAY.server : SAY.network)[1] }); setBusy(false); return } // nobody said no: the next press tries the sign-in again
      } // 400 = not theirs: say what the server said
      if (shop && ['code', 'link'].includes(r?.reason)) { // the shop's key is used up: from here on the code they type is sent
        try { sessionStorage.removeItem('sb-run') } catch { /* blocked */ }
        setShop(''); setCode(c => c || ' '); setBadCode(true); setErr({ code: 'That shop link does not work anymore. Add an invite code to join.' }); setBusy(false); setTimeout(() => point('code'), 30); return
      }
      if (!r?.ok) { const [k, m] = SAY[r?.reason] || SAY.server; if (k === 'code') setBadCode(true); setErr({ [k]: m }); setBusy(false); if (k !== 'all') setTimeout(() => point(k), 30); return }
      if (body.code) saveInvite(body.code)
      try { await db.signIn(body.email, body.password) } catch { onSignIn(body.email, 'Your account is ready. Sign in to start.') }
    } catch (x) { setErr({ all: db.why(x, 'That did not go through. Try again.') }); setBusy(false) }
  }
  if (young) return <Stop onBack={onBack} />
  if (!form) return (
    <div ref={root} className="on-food min-h-full flex flex-col land:flex-row land:items-center overflow-clip" data-testid="join">
      <div className="q-top"><BackBtn light onClick={onBack} /></div>
      <div className="flex-1 flex flex-col pt-[calc(60px+env(safe-area-inset-top))] land:pt-4 land:pl-16 w-full max-w-[480px] mx-auto px-5">
        <p ref={say} className="human text-say text-balance land:hidden">See it on video. Eat there tonight.</p>
        <div className="mt-3 land:mt-0"><div ref={art}><Lockup s={s} burger={big} play={play} onBite={i => (i ? tick() : impact())} /></div></div></div>
      <div ref={low} className="relative z-10 w-full max-w-[480px] mx-auto px-5 pt-4 pb-[max(14px,env(safe-area-inset-bottom))] land:flex-1 land:pb-0">
        <p className="mb-3.5 text-body font-semibold max-w-[320px]">You need an invite to join. Looking around is free.</p>
        <CodeEntry onCode={setCode} />
        <TryLine className="mt-2.5" />
        <div className="mt-1 flex flex-wrap justify-between gap-x-7"><Button variant="text" onClick={back}>Keep looking</Button><Button variant="text" onClick={onSignIn.bind(null, '', '')}>I have an account</Button></div>
      </div>
    </div>)
  return (
    <form ref={root} className="q-page" noValidate onSubmit={e => { e.preventDefault(); send() }} data-testid="join">
      <div className="q-top"><BackBtn light onClick={onBack} /></div>
      <header className="on-food q-head overflow-x-clip"><div className="q-col relative"><p className="human text-say">{badCode ? 'One more look at the code' : 'Free, about a minute'}</p><h1 className="display whitespace-pre" style={{ fontSize: Math.min(76, w * 0.195), lineHeight: 1.03 }}>{badCode ? 'Almost\nin' : 'You\u2019re\ninvited'}</h1><span ref={art} className="q-food"><Bitten px={small} /></span></div></header>
      <div ref={panel} className="q-col bg-bg">
        {!shop && <TryLine className="pt-9 -mb-3" />}{/* never while a shop is being handed over: that needs a real person */}
        <div className="mt-9 space-y-4">
          {badCode && <div data-f="code"><Field label="Invite code" value={code} onChange={e => { setCode(e.target.value || ' '); setErr({}) }} error={err.code} autoCapitalize="characters" autoCorrect="off" spellCheck={false} autoComplete="off" enterKeyHint="next" /></div>}
          <div data-f="name"><Field label="Your name" name="name" value={f.name} onChange={up('name')} error={err.name} maxLength={30} autoComplete="name" autoCapitalize="words" autoCorrect="off" enterKeyHint="next" /></div>
          <div data-f="username"><Field label="Username" hint="Other members see this. Do not use your email." name="handle" value={f.username} onChange={up('username', cleanUser)} error={err.username} autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="off" enterKeyHint="next" /></div>
          <div data-f="born"><p className="eyebrow" id="born-l">When were you born?</p><button type="button" aria-labelledby="born-l born-v" aria-describedby="born-n" aria-invalid={!!err.born || undefined} onClick={() => setSheet({ type: 'born', value: f.born, onPick: b => { setF(o => ({ ...o, born: b })); setErr(o => ({ ...o, born: '' })) } })} className="field mt-1.5 w-full px-4 flex items-center justify-between text-left !text-[16px]"><span id="born-v" className={f.born ? '' : 'text-muted'}>{f.born ? monthYear(f.born) : 'Month and year'}</span><Icon.ChevronDown size={20} /></button><p id="born-n" role={err.born ? 'alert' : undefined} className={`mt-1.5 ${err.born ? 'text-ui font-semibold text-danger' : 'text-cap text-muted'}`}>{err.born || 'So we can hide teens from strangers. Nobody sees it.'}</p></div>
          <div data-f="email"><Field label="Email" type="email" inputMode="email" name="email" hint="For signing in. Members never see it." value={f.email} onChange={up('email')} error={err.email} autoCapitalize="none" autoCorrect="off" autoComplete="email" enterKeyHint="next" /></div>
          <div data-f="password"><Password name="password" value={f.password} onChange={up('password')} hint="8 characters or more." error={err.password} autoComplete="new-password" enterKeyHint="go" /></div>
        </div>
        <p className="mt-5 text-cap text-soft">Everybody can see the clips and ratings you post. Where you check in stays between you and your friends. By joining you say yes to <button type="button" onClick={() => nav('/terms')} className="q-inline">the rules</button> and to <button type="button" onClick={() => nav('/privacy')} className="q-inline">what we keep</button>.</p>
        <Err>{err.all}</Err>
        <div className="q-foot"><Bite type="submit" busy={busy}>Join</Bite></div>
        <Button variant="text" className="mt-2" onClick={() => onSignIn(f.email.trim(), '')}>I have an account</Button>
        <p className="mt-3 text-cap text-soft">Is there a picture of you here that should not be? <button type="button" onClick={() => nav('/help/remove')} className="q-inline">Take it down</button>, no account needed.</p>
      </div>
    </form>)
}

const WHY = { network: 'No connection. Try again.', slow: 'Too many tries. Wait a minute and try again.', code: 'That code does not work. Check the newest email.', password: 'Pick a longer or less common password.', same: 'That is your old password. Pick a new one.', server: 'That did not go through. Try again.' }
/** Forgot it, once the app can send emails: a code, and a new password with it. */
function Forgot({ email: start, onBack, onDone }) {
  const { say } = useApp(), gone = useRef(false), at = useRef(false) // at = a request is under way
  const [email, setEmail] = useState(start || ''), [sent, setSent] = useState(false), [code, setCode] = useState(''), [pw, setPw] = useState(''), [err, setErr] = useState({}), [busy, setBusy] = useState(false)
  const half = codeTaken(), quit = () => { endReset(); say('You are signed in, but your new password was not saved.') } // half = the code was right and signed them in, the password is still to come
  useEffect(() => { gone.current = false; return () => { gone.current = true; if (codeTaken() && !at.current) quit() } }, []) // eslint-disable-line react-hooks/exhaustive-deps -- left with the phone's Back button
  const ask = async () => { if (busy) return; if (!/^\S+@\S+\.\S{2,}$/.test(email.trim())) { setErr({ email: 'Type the email you signed up with.' }); impact(); return } setBusy(true); const r = await forgotPassword(email); setBusy(false); if (r.ok) { setSent(true); setErr({}) } else setErr({ all: WHY[r.reason] || WHY.server }) }
  const save = async () => {
    if (busy) return; const e = {}; if (!half && code.replace(/\D/g, '').length < 6) e.code = 'Type the 6 digits from the email.'; if (pw.length < 8) e.pw = '8 characters or more.'; setErr(e); if (e.code || e.pw) { impact(); return }
    setBusy(true); at.current = true; const r = await (half ? newPassword(pw) : resetWithCode(email, code, pw)); at.current = false
    if (r.ok) { endReset(); onDone?.(); return } if (gone.current) { if (codeTaken()) quit(); return }
    setBusy(false); setErr(r.reason === 'code' && !codeTaken() ? { code: WHY.code } : ['password', 'same'].includes(r.reason) ? { pw: WHY[r.reason] } : { all: (r.reason !== 'code' && WHY[r.reason]) || WHY.server })
  }
  if (!sent) return <Page onBack={onBack} tone="coffee" food="croissant" human="It happens" title={'New\npassword'} onSubmit={ask} foot={<Bite type="submit" busy={busy}>Send me a code</Bite>}><div className="mt-9"><Field label="Email" type="email" inputMode="email" name="email" value={email} onChange={e => { setEmail(e.target.value); setErr({}) }} error={err.email} autoCapitalize="none" autoCorrect="off" autoComplete="email" enterKeyHint="go" /></div><Err>{err.all}</Err></Page>
  return (
    <Page onBack={() => { if (busy) return; if (half) { quit(); onDone?.() } else setSent(false) }} tone="coffee" food="croissant" human={half ? 'The code worked' : 'It may sit in spam'} title={half ? 'New\npassword' : 'Check your\nemail'} onSubmit={save} foot={<Bite type="submit" busy={busy}>Save and sign in</Bite>}>
      <p className="mt-9 text-body">{half ? 'You are signed in. Your new password is not saved yet.' : <>If we know <b>{email.trim()}</b>, a code is on its way.</>}</p>
      <div className="mt-5 space-y-4">{!half && <Field label="The 6 digits" value={code} onChange={e => { setCode(e.target.value.replace(/\D/g, '').slice(0, 6)); setErr({}) }} error={err.code} inputMode="numeric" autoComplete="one-time-code" enterKeyHint="next" />}<Password label="New password" hint="8 characters or more." name="password" value={pw} onChange={e => { setPw(e.target.value); setErr({}) }} error={err.pw} autoComplete="new-password" enterKeyHint="go" /></div><Err>{err.all}</Err>
    </Page>)
}

function SignIn({ onBack, email: start, note, onJoin, onDone }) {
  const [email, setEmail] = useState(start || ''), [pw, setPw] = useState(''), [err, setErr] = useState({}), [busy, setBusy] = useState(false), [lost, setLost] = useState(false), mail = switches.use('app')?.email
  const go = async () => {
    if (busy) return
    const e = {}; if (!email.trim()) e.email = 'Add your email.'; if (!pw) e.pw = 'Add your password.'; setErr(e); if (e.email || e.pw) { impact(); return }
    setBusy(true); try { await db.signIn(email.trim().toLowerCase(), pw) } catch (x) { setErr(x.status === 400 ? { pw: 'That email and password do not match.' } : { all: db.why(x, 'Sign in did not go through. Try again.') }); setBusy(false) }
  }
  if (lost && mail) return <Forgot email={email} onBack={() => setLost(false)} onDone={onDone} />
  return (
    <Page tone="coffee" food="c2" human="Your usual?" title={'Welcome\nback'} onBack={onBack} onSubmit={go} foot={<Bite type="submit" busy={busy}>Sign in</Bite>} under={<>
      <div className="mt-2 flex flex-wrap justify-between gap-x-7"><Button variant="text" onClick={() => setLost(true)}>Forgot your password?</Button>{onJoin && <Button variant="text" onClick={onJoin}>I am new here</Button>}</div>
      {lost && !mail && <p className="mt-2 text-ui text-soft fade-up" data-testid="lost">Ask Rafael, or whoever invited you, for a new password link. It works once, and you pick the new password yourself.</p>}</>}>
      {note && <p className="mt-9 -mb-3 text-body font-semibold">{note}</p>}
      <div className="mt-9 space-y-4"><Field label="Email" type="email" inputMode="email" name="email" value={email} onChange={e => { setEmail(e.target.value); setErr({}) }} error={err.email} autoCapitalize="none" autoCorrect="off" autoComplete="username" enterKeyHint="next" /><Password name="password" value={pw} onChange={e => { setPw(e.target.value); setErr({}) }} error={err.pw} autoComplete="current-password" enterKeyHint="go" /></div>
      <Err>{err.all}</Err>
    </Page>)
}

/** The one-time link the owner sends someone who forgot their password (/#reset=TOKEN). */
export function Reset({ token }) {
  const { nav, go: tab, say } = useApp(), [pw, setPw] = useState(''), [err, setErr] = useState({}), [busy, setBusy] = useState(false), [dead, setDead] = useState(!token), lost = useRef(false)
  const go = async () => {
    if (busy) return; if (pw.length < 8) { setErr({ pw: pw ? `${8 - pw.length} more ${pw.length === 7 ? 'character' : 'characters'}.` : 'Pick a password, 8 characters or more.' }); impact(); return }
    setBusy(true); setErr({})
    try {
      const r = await db.setPassword(token, pw)
      if (!r?.ok) { setBusy(false); if (r?.reason === 'link') setDead(true); else setErr(r?.reason === 'password' ? { pw: 'Pick a longer or less common password.' } : { all: 'Something broke on our side. Your password did not change, so try again.' }); return }
      try { await db.signIn(r.email, pw); say('New password saved'); tab('watch') } catch { nav('/signin') }
    } catch { lost.current = true; setErr({ all: 'The connection dropped. Try again.' }); setBusy(false) } // it may be saved and only the answer got lost
  }
  if (dead) return <Page tone="coffee" food="croissant" human="Somebody ate it" title={'This link is\nused up'} onBack={() => tab('watch')}><p className="mt-10 text-body font-medium max-w-[320px]">{lost.current ? 'Your new password may be saved already. Try signing in with it.' : 'It works once and lasts 24 hours. Ask for a new one.'}</p><Bite className="mt-6" onClick={() => nav('/signin')}>Sign in</Bite></Page>
  return <Page tone="coffee" food="croissant" human="A fresh start" title={'New\npassword'} onBack={() => tab('watch')} onSubmit={go} foot={<Bite type="submit" busy={busy}>Save and sign in</Bite>}><div className="mt-9"><Password label="New password" hint="8 characters or more." name="password" value={pw} onChange={e => { setPw(e.target.value); setErr({}) }} error={err.pw} autoComplete="new-password" enterKeyHint="go" /></div><Err>{err.all}</Err></Page>
}

/** The join and sign-in pages. Opened from the "join to ..." sheet or from You; Back goes right back to looking around. */
export default function Door({ start }) {
  const { back, uid, go: tab } = useApp(), [at, setAt] = useState({ k: start }), leave = () => (at.k === start ? back() : setAt({ k: start })), [, again] = useState(0), in_ = !!uid && !resetting() // a new password that is not saved yet keeps its form
  useEffect(() => { if (!in_) return undefined; const t = setTimeout(() => tab('watch'), 900); return () => clearTimeout(t) }, [in_]) // eslint-disable-line react-hooks/exhaustive-deps -- signed in already (the page was opened again from a link or a reload): there is nothing to do here
  if (in_) return <div className="h-full grid place-items-center"><Dots /></div>
  if (inApp()) return <Outside why={at.k === 'join' ? 'join' : 'sign in'} onBack={back} />
  return at.k === 'join' ? <Join onBack={leave} onSignIn={(email, note) => setAt({ k: 'signin', email, note })} /> : <SignIn onBack={leave} email={at.email} note={at.note} onJoin={() => setAt({ k: 'join' })} onDone={() => again(n => n + 1)} />
}
