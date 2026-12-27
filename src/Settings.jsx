// Settings.jsx — /settings and its pages: eating, privacy, blocked, help, delete. And /edit. Every row says what it is set to, and a
// row is only there when it does something real. Same bones as the loud screens (quiet/parts.jsx).
import { useEffect, useRef, useState } from 'react'
import { useApp } from './store'
import * as db from './db'
import { downloadMyData, signOutEverywhere } from './db/account'
import { show, hide, wipe as wipeDemo } from './demo'
import { waiting, wipe } from './uploads'
import { usePrompt, canInstall } from './Install'
import { Icon, Bite, Button, Face, Field, Dots } from './ui'
import { Quiet, Card, Row, Toggle, Note } from './quiet/parts'
import { account, foodOfTone, useShare, useTone, wear } from './quiet/state'
import { pushReady } from './push'
import { useSellRow } from './sell/entry'
import Edit from './quiet/Edit'
import { TryLine, useReal } from './try/parts'

const T = { eat: { name: 'taco' }, go: { name: 'burger' }, sound: { name: 'pretzel' }, buzz: { name: 'wrap' }, privacy: { name: 'dumpling' }, help: { name: 'coffee' }, desk: { name: 'pancake' }, demo: { name: 'donut' }, look: { name: 'crepe' } } // the food on each row
export const SKIPS = { meat: 'meat', nothalal: 'what is not halal', notkosher: 'what is not kosher' }
/** "skipping meat", or '' */
export const skipWords = l => { const w = (l || []).map(s => SKIPS[s]).filter(Boolean); return w.length ? `skipping ${w.join(' and ')}` : '' }
const useWhere = () => { const { gps, phone } = useApp(); return gps ? 'Where you are' : phone.area }

/** Notifications can work today: the switch is on and the server has its key. Else there is no row. */
function useBuzz() { const { uid, flags } = useApp(), [on, setOn] = useState(false); useEffect(() => { if (uid) pushReady().then(setOn) }, [uid, flags]); return on }
function Home() {
  const buzz = useBuzz(), sell = useSellRow()
  const { me, guest, tester, nav, phone, setP, setSheet, signOut, demo, say } = useApp(), { real, out: endTest } = useReal(), [tone] = useTone(), where = useWhere(), [share, , known] = useShare(), skip = skipWords(phone.skip), [out, setOut] = useState(false)
  const leave = async () => { setOut(true); if (await signOut()) say('Signed out'); else setOut(false) }
  return (
    <Quiet testid="settings" tone={guest ? 'butter' : tone} human="Just how you like it" title="Settings" food={foodOfTone(guest ? 'butter' : tone)} lap end="Made in Northeast Philadelphia">
      <Card className="q-lap">
        {guest ? <div className="p-[18px]"><p className="text-t4 font-bold">You are just looking around</p><p className="mt-1 text-cap font-medium text-soft">With an account you can check in, rate, post and add friends.</p><Bite className="mt-4" onClick={() => nav('/join')}>Join</Bite><div className="mt-1"><Button variant="text" onClick={() => nav('/signin')}>I have an account</Button></div><TryLine className="mt-2" /></div>
          : <button type="button" onClick={() => nav('/edit')} aria-label="Edit your profile" className="q-row !min-h-[92px]">{me ? <Face p={me} size={innerWidth < 360 ? 48 : 60} /> : <Dots />}<span className="flex-1 min-w-0"><span className={`block display name line-clamp-2 ${(me?.name || '').length > 14 ? 'text-[20px] leading-[23px] max-[359px]:text-[17px] max-[359px]:leading-[20px]' : 'text-t3'}`}>{me?.name}</span><span className="block mt-0.5 text-cap font-medium text-soft truncate">{me && `@${me.username}`}</span></span><span aria-hidden className="btn btn-ink" data-size="md">Edit</span></button>}
      </Card>
      {tester && <Card><Row food={T.demo} title="What to try" sub="Test account. Only this phone can open it. Others see what you post" onClick={() => nav('/try')} /><Row food={T.go} title="Make a real account" sub="You start fresh" onClick={real} /></Card>}
      {me?.is_admin && <Card><Row food={T.desk} title="Your desk" sub="Reports, people, places, invites" onClick={() => nav('/owner')} /></Card>}
      <Card>
        <Row food={T.eat} title="Eating" sub={[`Near ${where === 'Where you are' ? 'you' : where}`, skip, phone.localFirst && 'local places first'].filter(Boolean).join(', ')} onClick={() => nav('/settings/eating')} />
        {!guest && <Row food={T.go || T.eat} title="Check me in" sub={{ trip: 'By itself, where you are heading', any: 'By itself, every place you are in' }[phone.autoHere] || 'You tap I’m here yourself'} onClick={() => setSheet({ type: 'autohere' })} />}
        <Toggle food={T.sound} title="Clips with sound" on={phone.sound} onChange={v => setP('sound', v)} />
        {!guest && buzz && <Row food={T.buzz} title="Notifications" sub="What may buzz this phone" onClick={() => setSheet({ type: 'notify', prefs: true, why: 'all' })} />}
        {!guest && <Row food={T.privacy} title="Privacy" sub={known ? (share ? 'Friends can see where you went' : 'Only you see where you went') : 'Your data, and who you blocked'} onClick={() => nav('/settings/privacy')} />}
        {demo.on && <Toggle food={T.demo} title="Demo places" sub="Made up, to try things on" on={!demo.hidden} onChange={v => (v ? show() : hide())} />}
        <Row food={T.help} title="Help" sub={guest ? 'Take something down, our rules' : 'Tell Rafael what broke, our rules'} onClick={() => nav('/settings/help')} />
      </Card>
      {sell && !tester && <Card><Row food={{ name: 'hot dog' }} title="Sell your food here" sub="Trucks, pop-ups, caterers, rented kitchens" onClick={() => nav('/sell')} /></Card>}
      {tester && <Card><Row title="Sign out" sub="Deletes this test account and what you posted" plain onClick={endTest} /></Card>}
      {!guest && !tester && <Card><Row title={out ? 'Signing out' : 'Sign out'} plain onClick={() => setSheet({ type: 'sure', title: 'Sign out?', text: 'Your saves and check-ins stay in your account. You need your email and password to come back.', yes: 'Sign out', no: 'Stay', onYes: leave })} /><Row title="Delete account" danger onClick={() => nav('/settings/delete')} /></Card>}
    </Quiet>)
}

function Eating() {
  const { phone, setP, setSheet } = useApp(), where = useWhere(), n = (phone.skip || []).length
  return (
    <Quiet testid="settings-eating" tone="orange" human="On your plate" title="Eating" food="wrap" lap end="Nobody can pay to come first.">
      <Card className="q-lap"><Row title="Eating near" value={where} onClick={() => setSheet({ type: 'area' })} /><Row title="What I skip" value={n ? skipWords(phone.skip).slice(9).replace(/^w/, 'W').replace(/^m/, 'M') : 'Nothing'} onClick={() => setSheet({ type: 'skip' })} /></Card>
      <Card><Toggle title="Local places first" sub={phone.localFirst ? 'Big chains come after everybody else.' : 'Off: every place is treated the same.'} on={!!phone.localFirst} onChange={v => setP('localFirst', v)} /></Card>
      <Note>All of this stays on this phone.</Note>
    </Quiet>)
}

function Privacy() {
  const { nav, blocks, uid, say, oops, setSheet, signOut, tester } = useApp(), a = account.use(uid), [share, setShare, known] = useShare(), [busy, setBusy] = useState(''), n = Object.values(blocks).filter(Boolean).length
  const flip = async v => { setBusy('share'); try { await setShare(v) } catch (e) { oops(e, 'That did not change.') } finally { setBusy('') } }
  const file = useRef(null), data = async () => { // the server takes a moment, and Safari opens its share sheet only right after a tap: then the file waits for the second one
    if (busy) return; setBusy('data')
    try {
      const { blob, name } = file.current ||= await downloadMyData(), f = new File([blob], name, { type: 'application/json' })
      if (navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f] }); else { const u = URL.createObjectURL(blob), l = document.createElement('a'); l.href = u; l.download = name; l.click(); setTimeout(() => URL.revokeObjectURL(u), 9000); say('Your data is in your downloads') }
      file.current = null
    } catch (e) { if (e.name === 'NotAllowedError') say('Your data is ready. Tap once more.'); else if (e.name !== 'AbortError') oops(e, e.code === 'off' ? 'Not possible yet. Ask Rafael and he sends it to you.' : 'Your data did not come through. Try again.') } finally { setBusy('') }
  }
  const still = () => { const w = waiting(uid); return w ? ` ${w === 1 ? 'One clip is' : `${w} clips are`} still being posted. Signing out deletes ${w === 1 ? 'it' : 'them'}.` : '' } // the yes covers it, signOut(true) does not ask again
  const everywhere = async () => { const r = await signOutEverywhere(); if (!r.ok) { say(r.reason === 'network' ? 'No connection. Nobody was signed out.' : 'That did not go through. Try again.'); return } if (await signOut(true)) say('Signed out everywhere') }
  return (
    <Quiet testid="settings-privacy" tone="salmon" human="Who sees what" title="Privacy" food="dumplings" lap>
      <Card className="q-lap">
        {known && <Toggle title="Friends can see where I went" sub={share ? 'The place, three hours later at the earliest.' : 'Only you can see it.'} on={share} busy={busy === 'share'} onChange={v => busy || flip(v)} />}
        <Row title="People you blocked" value={n || 'Nobody'} onClick={() => nav('/settings/blocked')} />
        {a && a.birthday === false && !tester && <Row title="Your birthday month" value="Not set" onClick={() => setSheet({ type: 'born' })} />}
      </Card>
      <Note>Clips and ratings you post can be seen by anyone who opens ScrollBite.</Note>
      <Card title="Your data">
        <Row title="What we keep, and why" onClick={() => nav('/privacy')} />
        {a && <Row title={busy === 'data' ? 'Packing it up' : 'Download my data'} plain onClick={data} />}
        <Row title="Take something down" onClick={() => nav('/help/remove')} />
      </Card>
      {!tester && <Card title="Your account">
        {a?.email && <div className="q-row q-line"><span className="flex-1 min-w-0"><span className="block text-cap font-medium text-soft">You sign in with</span><span className="block text-t4 font-bold [overflow-wrap:anywhere] select-text">{a.email}</span></span></div>}
        <Row title="Sign out everywhere" value={a?.devices > 1 ? `${a.devices} phones` : ''} plain onClick={() => setSheet({ type: 'sure', title: 'Sign out everywhere?', text: 'This phone and every other one. A phone that is open right now can keep going for up to an hour.' + still(), yes: 'Sign out', no: 'Stay', onYes: everywhere })} />
      </Card>}
    </Quiet>)
}

function Blocked() {
  const { blocks, people, setBlock, back } = useApp(), l = Object.keys(blocks).filter(b => blocks[b]).map(id => people[id] || { id, name: 'Someone' }), [busy, setBusy] = useState('')
  return (
    <Quiet testid="settings-blocked" tone="salmon" title="Blocked" human="Out of your way" food="dumplings" lap end="Eat in peace.">
      <Card className="q-lap">{l.length ? l.map(p => <div key={p.id} className="q-row"><Face p={p} size={44} /><span className="flex-1 min-w-0 text-t4 font-bold truncate">{p.name}</span><Button size="md" variant="outline" disabled={!!busy} onClick={async () => { setBusy(p.id); await setBlock(p, false); setBusy('') }}>{busy === p.id ? <Dots /> : 'Unblock'}</Button></div>)
        : <div className="p-[18px]"><p className="human text-say2">Nobody.</p><p className="mt-1.5 text-ui font-medium text-soft">You can block someone from their profile, behind the three dots. You stop seeing each other, and they are not told.</p><Button size="md" variant="outline" className="mt-4" onClick={back}>Good</Button></div>}</Card>
    </Quiet>)
}

function Help() {
  const { nav, setSheet, guest, tester } = useApp(), p = usePrompt()
  return (
    <Quiet testid="settings-help" tone="coffee" human="Rafael reads all of it" title="Help" food="c2" lap end="Made in Northeast Philadelphia">
      <Card className="q-lap">
        {!guest && <Row title="Tell Rafael what broke" sub="Or what you wish it did" onClick={() => setSheet({ type: 'feedback', screen: 'settings' })} />}
        {canInstall(p) && !tester && <Row title="Put it on your Home Screen" sub="Full screen, like your other apps" onClick={() => setSheet({ type: 'install' })} />}
        <Row title="Take something down" sub="A picture of you, or your work. No account needed" onClick={() => nav('/help/remove')} />
      </Card>
      <Card><Row title="What we keep, and why" onClick={() => nav('/privacy')} /><Row title="The rules" onClick={() => nav('/terms')} /><Row title="About ScrollBite" onClick={() => nav('/about')} /></Card>
    </Quiet>)
}

/** Leaving for good: what goes, in words and numbers, and your username typed by hand. */
function Leave() {
  const { me, uid, feed, mine, saves, ratings, back, signOut, say } = useApp(), [t, setT] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState('')
  const n = (k, one, many) => (k ? `${k} ${k === 1 ? one : many}` : null), ok = !!me && t.trim().toLowerCase().replace(/^@/, '') === me.username
  const goes = [n((feed || []).filter(c => c.user_id === uid).length, 'clip or photo', 'clips and photos'), n(mine.length, 'check-in', 'check-ins'), n(Object.values(ratings).filter(Boolean).length, 'rating', 'ratings'), n(Object.keys(saves).filter(k => saves[k] && !/^(new:|demo-)/.test(k)).length, 'saved place', 'saved places')].filter(Boolean)
  const kill = async () => {
    if (!ok || busy) return; setBusy(true); setErr('')
    try { await db.deleteAccount() } catch (e) { setErr(db.why(e, 'Your account was not deleted. Nothing changed. Try again.')); setBusy(false); return }
    await wipe().catch(() => {}); await wipeDemo().catch(() => {}); await signOut(true); say('Your account is gone. Take care.')
  }
  return (
    <Quiet testid="settings-delete" tone="red" human="This one is for good" title={'Delete\naccount?'} max={92}>
      <div style={wear('orange')}><h2 className="mt-7 text-t4 font-bold">What goes, right away</h2>
      <ul className="mt-3 q-goes">{goes.map(g => <li key={g}>{g}</li>)}<li>your comments, likes, notes and the people you follow</li><li>your name, photo, email and password</li></ul>
      <p className="mt-4 text-ui font-medium text-soft">Nobody can bring it back, not even Rafael. A place you added stays on the map, without your name.</p>
      <Bite className="mt-7" icon={<Icon.Check />} onClick={back}>Keep my account</Bite>
      <form className="mt-9 pt-7 border-t border-hair" onSubmit={e => { e.preventDefault(); kill() }} noValidate>
        <Field label={<>To delete it, type <b className="select-text">{me?.username}</b></>} value={t} onChange={e => { setT(e.target.value); setErr('') }} error={err} autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="off" enterKeyHint="done" />
        <button type="submit" disabled={!ok || busy} className="btn btn-delete w-full mt-3">{busy ? <Dots /> : 'Delete everything'}</button>
      </form></div>
    </Quiet>)
}

const PAGES = { '': Home, eating: Eating, privacy: Privacy, blocked: Blocked, help: Help, delete: Leave }, GUESTS = ['', 'eating', 'help']
export default function Settings({ sub }) {
  const { guest, uid, nav } = useApp(), known = PAGES[sub], C = known && (!guest || GUESTS.includes(sub)) ? known : Home
  useEffect(() => { if (C === Home && sub) nav('/settings', { replace: true }) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (uid) account.get(uid, true) }, [uid]) // birthday or devices may have changed since
  return <C />
}
export { Edit as EditMe }
