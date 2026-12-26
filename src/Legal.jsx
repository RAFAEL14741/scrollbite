// Legal.jsx — the pages with rules, in words anybody can read: take it down, what we keep, the rules, about. All work signed out.
// Every sentence here says what the code and the server really do. Change one of those, change the sentence.
import { useMemo, useState } from 'react'
import { useApp } from './store'
import { askRemoval, REMOVAL_KINDS } from './db/truth'
import { visible, coverUrl } from './feed'
import { impact, success, tick } from './fx'
import { shake } from './motion'
import { Icon, Bite, Button, Field, FoodTile, useCopy, stamp } from './ui'
import { Quiet, Card, Row } from './quiet/parts'
import { useHide } from './quiet/state'
import { target, clearTarget, lastNumber, keepNumber, CONTACT } from './quiet/removal'

// ============================================================ take it down
const HELP = { child: <>If someone is in danger right now, call <a href="tel:911" className="q-inline">911</a> first. If you are under 18 and the picture is on other apps too, <a href="https://takeitdown.ncmec.org" target="_blank" rel="noreferrer" className="q-inline">takeitdown.ncmec.org</a> helps for free.</>, intimate: clip => <>{clip ? 'It is hidden for everyone the moment you send this.' : 'We have to find it first. Faster: open the clip, tap the three dots and ask for it to go from there.'} On other apps, <a href="https://takeitdown.ncmec.org" target="_blank" rel="noreferrer" className="q-inline">takeitdown.ncmec.org</a> helps people under 18 and <a href="https://stopncii.org" target="_blank" rel="noreferrer" className="q-inline">stopncii.org</a> helps adults, for free.</> }
const helpOf = (kind, clip) => (typeof HELP[kind] === 'function' ? HELP[kind](clip) : HELP[kind]) // only a clip we know is hidden at once
const SAY = { contact: 'We need a way to answer you: an email or a phone number.', slow: 'Too many of these today from this phone. Try again tomorrow, or ask somebody to send it for you.', network: 'No connection. Nothing was sent. Try again when you have signal.', kind: 'Pick what it is first.', true: 'Tick this so we can act on it.' }
export function Remove() {
  const { back, go } = useApp(), copy = useCopy(), hide = useHide(), [clip, setClip] = useState(target), [f, setF] = useState({ kind: '', contact: '', words: '', link: '', true: false }), [err, setErr] = useState({}), [busy, setBusy] = useState(false), [n, setN] = useState(null), [old] = useState(lastNumber)
  const up = (k, v) => { setF(o => ({ ...o, [k]: v })); setErr({}) }, bad = (k, m) => { setErr({ [k]: m }); impact(); setTimeout(() => { const el = document.querySelector(`[data-r="${k}"]`); el?.scrollIntoView({ block: 'center' }); shake(el) }, 0) }
  const send = async () => {
    if (busy) return; if (!f.kind) return bad('kind', SAY.kind); if (!clip && !f.link.trim() && !f.words.trim()) return bad('words', 'Tell us which picture or clip you mean.'); if (f.contact.trim().length < 5) return bad('contact', SAY.contact); if (!f.true) return bad('true', SAY.true)
    setBusy(true); const r = await askRemoval({ ...f, clip: clip?.id, words: f.words.trim(), link: f.link.trim() }); setBusy(false)
    if (!r.ok) return bad(SAY[r.reason] && ['contact', 'kind', 'true'].includes(r.reason) ? r.reason : 'all', SAY[r.reason] || `The form could not reach us. Nothing was sent.${CONTACT ? ` Write to ${CONTACT} instead.` : ' Try again in a few minutes.'}`)
    keepNumber(r.number); clearTarget(); if (clip) hide(clip.id); success(); setN({ n: r.number, hid: !!clip && ['intimate', 'child'].includes(f.kind) }); document.querySelector('[data-testid=remove]')?.closest('.layer')?.scrollTo(0, 0)
  }
  if (n) return (
    <Quiet testid="removed" tone="steak" human="Keep this number" title={String(n.n)} max={150} back={() => go('watch')}>
      <p className="mt-9 text-body font-semibold">We have it. {n.hid ? 'The clip is hidden for everyone already. ' : ''}We answer within 48 hours, at {f.contact.trim()}.</p>
      {f.kind === 'child' && <p className="mt-3 text-body">{HELP.child}</p>}
      <Bite className="mt-8" icon={<Icon.Check />} onClick={() => go('watch')}>Done</Bite><Button variant="text" className="mt-2" onClick={() => copy(`ScrollBite, take it down, number ${n.n}`, 'Copied')}>Copy the number</Button>
    </Quiet>)
  return (
    <Quiet testid="remove" tone="steak" human="You do not need an account" title={'Take it\ndown'} back={back}>
      <form noValidate onSubmit={e => { e.preventDefault(); send() }}>
        {old && <p className="mt-6 text-cap font-medium text-soft">Your last request, {stamp(old.at)}: number <b className="text-ink">{old.n}</b>.</p>}
        {clip && <div className="q-card mt-7 flex items-center gap-4 p-3 pr-4">{coverUrl(clip) ? <img src={coverUrl(clip)} alt="" className="w-[72px] h-24 object-cover rounded-md" /> : <FoodTile place={{ name: clip.dish }} size={72} />}<span className="flex-1 min-w-0"><span className="block text-t4 font-bold">This clip</span><span className="block mt-0.5 text-cap text-soft [overflow-wrap:anywhere]">{[clip.dish, clip.place].filter(Boolean).join(', ')}</span></span><Button variant="text" onClick={() => { clearTarget(); setClip(null) }}>Not this</Button></div>}
        <h2 className="display text-t3 mt-8" id="r-kind" data-r="kind">What is it?</h2>
        <div className="q-card mt-3" role="radiogroup" aria-labelledby="r-kind">{Object.entries(REMOVAL_KINDS).map(([k, t]) => <button key={k} type="button" role="radio" aria-checked={f.kind === k} onClick={() => { tick(); up('kind', k) }} className="q-row"><span className="q-dot" aria-hidden /><span className="flex-1 text-t4 font-semibold">{t}</span></button>)}</div>
        {err.kind && <p role="alert" className="mt-2 text-ui font-semibold text-danger">{err.kind}</p>}
        {HELP[f.kind] && <p className="mt-4 text-ui font-medium fade-up">{helpOf(f.kind, clip)}</p>}
        <div className="mt-8 space-y-4">
          {!clip && <Field label="A link to it, if you have one" type="url" inputMode="url" value={f.link} onChange={e => up('link', e.target.value)} maxLength={300} autoCapitalize="none" autoCorrect="off" enterKeyHint="next" />}
          <div data-r="words"><label className="eyebrow block" htmlFor="r-words">{clip ? 'Anything we should know' : 'Which one, and why'}</label><textarea id="r-words" value={f.words} onChange={e => up('words', e.target.value)} rows={3} maxLength={1000} aria-invalid={!!err.words || undefined} className="field block w-full mt-1.5 px-4 py-3.5 outline-none resize-none" />{err.words && <p role="alert" className="mt-1.5 text-ui font-semibold text-danger">{err.words}</p>}</div>
          <div data-r="contact"><Field label="Your email or phone" hint="Only to answer you." value={f.contact} onChange={e => up('contact', e.target.value)} error={err.contact} maxLength={120} autoCapitalize="none" autoCorrect="off" autoComplete="email" enterKeyHint="done" /></div>
          <div data-r="true"><button type="button" role="checkbox" aria-checked={f.true} aria-invalid={!!err.true || undefined} onClick={() => { tick(); up('true', !f.true) }} className="min-h-[52px] w-full flex items-center gap-3 text-left text-body font-semibold"><span className="tick">{f.true && <Icon.Check size={16} className="check-pop" />}</span>What I wrote is true</button>{err.true && <p role="alert" className="text-ui font-semibold text-danger">{err.true}</p>}</div>
        </div>
        {err.all && <p role="alert" data-r="all" className="mt-4 text-ui font-semibold text-danger">{err.all}</p>}
        <div className="q-foot"><Bite type="submit" busy={busy}>Send it</Bite></div>
        <p className="mt-2 text-cap text-soft">You get a number, and an answer within 48 hours.</p>
      </form>
    </Quiet>)
}

// ============================================================ reading pages
const P = ({ t, children }) => <section className="mt-8"><h2 className="display text-t3">{t}</h2><div className="q-text">{children}</div></section>
const Short = ({ list }) => <ul className="q-short">{list.map(([food, t]) => <li key={t}><FoodTile place={{ name: food }} size={48} /><span className="text-t4 font-bold">{t}</span></li>)}</ul>
const Foot = ({ not }) => { const { nav } = useApp(); return <Card className="!mt-10">{[['/help/remove', 'Take something down'], ['/privacy', 'What we keep, and why'], ['/terms', 'The rules'], ['/about', 'About ScrollBite']].filter(x => x[0] !== not).map(([p, t]) => <Row key={p} title={t} onClick={() => nav(p)} />)}</Card> }

export function Privacy() {
  const { flags } = useApp()
  return (
    <Quiet testid="privacy" tone="salmon" human="And why" title={'What we\nkeep'} food="dumplings">
      <Short list={[['bakery', 'No ads. Nothing is sold.'], ['coffee', 'Only friends can see where you check in.'], ['donut', 'You can take all of it with you, or delete it.']]} />
      <P t="Just looking"><p>You can look around without an account. Your settings, what you skip and what you saved stay on your phone. We count things like &#8220;the app was opened&#8221; as one number a day, with no name on it. A vote in a plan does leave your phone, see Plans.</p><p>GitHub hosts this page and Supabase holds the clips and the data. Both can log your internet address, like any website.</p></P>
      <P t="With an account"><p>We keep your email, name, username, photo, the color and plates on your page, the month and year you were born, and the day you joined. The clips, photos, comments, likes, ratings and notes you send. The places you save and check in at, with the time. What you say you paid there and what the place is good for: others see that added up, without your name. Who you follow, block or report.</p><p>We also keep a few taps, to see if the app gets people out to eat: opening the app, which clips you watched, Go there, opening Maps, leaving for a place, and I&#8217;m here. Which clips you watched is deleted after 30 days, the other taps after 180.</p></P>
      <P t="Plans and votes"><p>When friends pick a place together, we keep the plan, the first name you type, what you picked and whether you are out. Everybody with the link can see that. This is the same without an account.</p></P>
      {(flags.chat || flags.ask || flags.push) && <P t="Messages and notifications">{flags.chat && <p>We keep the messages you send, so the friend or the people in the plan can read them. If somebody reports a message, Rafael gets it and the ten before it.</p>}{flags.ask && <p>If you ask a shop something, we keep the question and the answer, and the shop sees what you asked.</p>}{flags.push && <p>If you turn on notifications, we keep an address for this phone, so we can reach it, and which kinds you want. Turning them off or signing out removes the address.</p>}</P>}
      <P t="Your birthday"><p>Only the month and year. No member can see it. We use it to keep people under 18 out of sight: people who are not their friends see &#8220;A member&#8221; on their clips, and cannot find where they went.</p></P>
      <P t="Your location"><p>Checking in sends your position once. The server measures how far you are from the place, keeps only a rough step like &#8220;within 100 meters&#8221;, and forgets the position.</p><p>When you press Start, we keep which place you are heading to, from which clip, and when, so you are not lost when you close the app. If you never answer &#8220;Did you make it?&#8221;, it is deleted within days.</p><p>If you turn on &#8220;Check me in&#8221;, opening ScrollBite at the place sends your position once, as if you had tapped. Nothing is sent while the app is closed.</p><p>A clip or a rating shows people you were at that place, and when. The hidden location inside a photo or video is taken out on your phone before it is sent.</p><p>To show places, maps and routes your phone asks map services directly: OpenFreeMap for the map, OpenStreetMap&#8217;s Overpass for places, and a routing service for the way there. They get a position rounded to about 100 meters, the words you search for, and your internet address. While ScrollBite leads you somewhere, the routing service gets it to about 10 meters, or the turns would be wrong.</p></P>
      <P t="Who sees what"><p><b>Everybody:</b> the clips and ratings you post, with the place. Without an account people see &#8220;A member&#8221; and the day.</p><p><b>Members:</b> your name, username, photo, color and plates, and your comments.</p><p><b>Friends</b> (you follow each other): where you checked in, three hours later at the earliest. You can turn that off in Settings, Privacy. Under 18 it starts off.</p><p><b>Only you:</b> what you saved.</p><p><b>Rafael</b>, who runs ScrollBite, sees names, usernames and emails, how many check-ins and clips somebody has, when they last opened the app, feedback, reports and take-down requests. He can take posts down, remove a person and make a new password link. He cannot see your password. People you report are not told who did it.</p></P>
      <P t="When something breaks"><p>The app tells us what broke, on which screen and in which kind of browser. We keep that for 30 days.</p></P>
      <P t="Take something down"><p>If you ask us to take something down we keep what you wrote and how to reach you, so we can answer and prove that we did. We also keep a scrambled code made from your internet address, to stop floods of fake requests.</p></P>
      <P t="Leaving"><p>You can delete any clip, comment or rating. In Settings you can download everything we have on you, or delete your account with everything you posted. A place you added stays on the map, without your name.</p></P>
      <P t="The demo"><p>Demo people and places are made up. What you do with them stays on your phone.</p></P>
      <P t="Questions"><p>{CONTACT ? <>Write to <a className="q-inline" href={`mailto:${CONTACT}`}>{CONTACT}</a>.</> : 'Use Tell Rafael in Settings, Help. Without an account, use the Take it down page and pick Something else.'}</p></P>
      <Foot not="/privacy" />
    </Quiet>)
}

export function Terms() {
  return (
    <Quiet testid="terms" tone="butter" human="All of them, on one page" title={'The\nrules'} food="pretzel">
      <Short list={[['pancake', 'You need to be 13 or older.'], ['burger', 'Your clips stay yours.'], ['hot dog', 'Be kind. Film the food.']]} />
      <P t="Who can join"><p>People who are 13 or older. One account each, with your own birthday month. If you are under 18, show this page to a parent.</p></P>
      <P t="What you post"><p>It stays yours. By posting it you let us show it in ScrollBite to anyone who opens it. Delete it and it is gone from the app; copies on the way can take a day to clear.</p><p>Post only what you filmed yourself, at that place. Ask people before you film their face.</p></P>
      <P t="What we take down"><p>Nudity, violence, hate, bullying, anything that puts someone in danger, somebody else&#8217;s work, adverts, and clips that are not from that place. Two reports hide something until we looked at it. Who keeps doing it loses the account.</p></P>
      <P t="Places and ratings"><p>We are not the restaurant. Places and hours come from OpenStreetMap and can be wrong, so call first if it matters. If you have an allergy, always ask the kitchen.</p><p>Only people who checked in can rate, once per place. Nobody can pay to come first, or to get a rating removed.</p></P>
      <P t="The small print"><p>ScrollBite is free and it is a test. It can break, change or stop, and you use it at your own risk. Look up when you walk.</p></P>
      <Foot not="/terms" />
    </Quiet>)
}

export function About() {
  const { flags, feed, blocks, guest, nav } = useApp(), l = useMemo(() => visible(feed, blocks), [feed, blocks]), at = new Set(l.map(c => c.place_id)).size
  return (
    <Quiet testid="about" tone="orange" human="See it on video." title={'Eat there\ntonight'} food="burger_2">
      <p className="mt-10 text-body font-medium">ScrollBite shows you food near you on short video. You pick a place, you go there, and your phone&#8217;s location shows that you came. Then you can rate it and film it for the next person.</p>
      <p className="mt-3 text-body font-medium">ScrollBite does not deliver. Ordering is only a test, at one made-up demo shop, and no money moves. Nobody can pay to come first.</p>
      {l.length > 0 && <dl className="mt-8 grid grid-cols-2 gap-3" data-testid="numbers"><div className="q-num"><dd className="display">{l.length}</dd><dt>{l.length === 1 ? 'clip' : 'clips'} from people who were there</dt></div><div className="q-num"><dd className="display">{at}</dd><dt>{at === 1 ? 'place' : 'places'} you can go and eat at</dt></div></dl>}
      <P t="Who made it"><p>Rafael, in Northeast Philadelphia. He starts with the streets around him, Mayfair first, and wants every neighborhood to have its own table here. It is a test, and it is small.</p></P>
      <P t="For parents"><p><b>Who can see my child?</b> Everybody can see the clips they post. Under 18, only friends see their name on them, and nobody sees where they checked in unless they turn that on.</p><p><b>Who can write to them?</b> {flags.chat ? 'Friends, meaning both follow each other, and people in the same plan can write to each other. Every message can be reported.' : 'There is no open chat. Friends, meaning both follow each other, can send a place with a short note.'} Under 18, only friends can comment on their clips.</p><p><b>How does it go away?</b> Settings, Delete account. It takes their clips, ratings and check-ins with it, right away.</p><p><b>Something is wrong?</b> Every clip has a report button, and the Take it down page works without an account. We answer within 48 hours. If someone is in danger, call 911.</p></P>
      <P t="Talk to us"><p>{CONTACT ? <>Write to <a className="q-inline" href={`mailto:${CONTACT}`}>{CONTACT}</a>.</> : 'Members can use Tell Rafael in Settings, Help. Everybody else can use the Take it down page and pick Something else.'}</p></P>
      {guest && <Bite className="mt-9" onClick={() => nav('/join')}>Join</Bite>}
      <Foot not="/about" />
    </Quiet>)
}
