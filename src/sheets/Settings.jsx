import { useState } from 'react'
import { useApp } from '../store'
import * as db from '../db'
import { show, hide, wipe as wipeDemo } from '../demo'
import { wipe } from '../uploads'
import { Sheet, Button, Icon, Face, Switch } from '../ui'
import { useSure } from './parts'

const Link = ({ children, onClick, note }) => <button type="button" onClick={onClick} className="row-press w-full min-h-14 flex items-center gap-3 text-left"><span className="flex-1 text-[16px] font-bold">{children}</span>{note && <span className="text-cap font-semibold text-muted">{note}</span>}<Icon.ChevronRight size={18} className="text-muted" /></button>
const Group = ({ t, children }) => <section className="mt-7 first:mt-1"><h4 className="text-cap font-semibold text-muted">{t}</h4><div className="mt-1 lines">{children}</div></section>
function SettingsSheet({ onClose }) {
  const { phone, setP, setSheet, nav, signOut, blocks, people, setBlock, oops, me, guest, demo, gps } = useApp(), [sure, ask] = useSure(), [busy, setBusy] = useState(''), list = Object.keys(blocks).filter(b => blocks[b])
  const kill = async () => { setBusy('kill'); try { await db.deleteAccount(); await wipe(); await wipeDemo(); await signOut(true) } catch (e) { oops(e, 'Your account was not deleted. Try again.'); setBusy('') } }
  return (
    <Sheet title="Settings" onClose={onClose}>
      {me?.is_admin && <Group t="Owner"><Link onClick={() => nav('/owner')}>Your desk</Link></Group>}
      <Group t="Account">{guest ? <><Link onClick={() => nav('/join')}>Join</Link><Link onClick={() => nav('/signin')}>I have an account</Link></> : <Link onClick={() => setSheet({ type: 'editprofile' })}>Edit profile</Link>}</Group>
      <Group t="This phone"><Link note={gps ? 'Your location' : phone.area} onClick={() => setSheet({ type: 'area' })}>Where you start from</Link><Switch label="App sounds" hint="The check-in chime and small taps" on={phone.fxSound} onChange={v => setP('fxSound', v)} />{demo.on && <Switch label="Show demo" hint="Made-up people and places to try things on" on={!demo.hidden} onChange={v => (v ? show() : hide())} />}</Group>
      <Group t="ScrollBite">{!guest && <Link onClick={() => setSheet({ type: 'feedback', screen: 'settings' })}>Send feedback</Link>}<Link onClick={() => nav('/privacy')}>What we keep, and why</Link></Group>
      {list.length > 0 && <Group t="Blocked">{list.map(id => people[id] && <div key={id} className="min-h-[64px] flex items-center gap-3"><Face p={people[id]} size={40} /><span className="flex-1 min-w-0 text-[16px] font-bold truncate">{people[id].name}</span><Button size="md" variant="outline" onClick={() => setBlock(people[id], false)}>Unblock</Button></div>)}</Group>}
      {me?.is_admin && <p className="mt-6 text-cap font-semibold text-muted">You are an admin: you can check in from anywhere, and those check-ins are marked as tests.</p>}
      {!guest && <><Button full variant="outline" className="mt-8" onClick={signOut}>Sign out</Button>
        <div className="mt-2 text-center"><Button variant="danger" busy={!!busy} onClick={() => busy || ask('kill', kill)}>{sure === 'kill' ? 'Tap again. This deletes everything you posted, for good.' : 'Delete my account'}</Button></div></>}
    </Sheet>)
}
export default SettingsSheet
