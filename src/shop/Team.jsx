// Team.jsx — /shop/:key/team: who works on this page. The owner adds one more person with a link that works once, takes somebody off, or leaves.
import { useState } from 'react'
import { useApp } from '../store'
import { isPractice, SHOP } from '../demo'
import { ask, call } from '../db.js'
import { myShops, giveBack } from '../db/shops'
import { useEvery } from '../db/ask'
import { Bone, Button, Face, Failed, Icon, Segmented, Sheet, Bite } from '../ui'
import { PlaceLinkQR } from './HandoverQR'
import Pop from './Pop'
import '../month.css'

const SAY = { last_owner: 'You are the only owner. Add another owner first, or give the page back.', network: 'No connection. Nothing changed.' }
function Add({ place, owners, onClose }) {
  const [role, setRole] = useState('helper')
  return <Sheet title="Add someone" onClose={onClose}>{owners < 2 && <Segmented label="What may they do" options={[['helper', 'Helper'], ['owner', 'Owner']]} value={role} onChange={setRole} />}<p className="mt-4 mb-5 text-body">{role === 'helper' ? 'Answers guests, sets the special, sold out, closes early. Cannot change the page or see the month.' : 'Can do everything you can, also take you off. Two owners at most.'}</p><PlaceLinkQR key={role} place={place} role={role} label={role === 'helper' ? 'Make a link for a helper' : 'Make a link for an owner'} /><p className="mt-4 text-cap font-medium text-soft">They need to be 18 or older. Stars they gave this place before are taken away: nobody rates their own shop.</p></Sheet>
}
export default function Team({ shop, place, owner }) {
  const app = useApp(), { say, go: tab, setSheet } = app, play = isPractice(place), uid = play ? SHOP.id + '-you' : app.uid, [l, set] = useState(null), [bad, setBad] = useState(false), [add, setAdd] = useState(false), load = async () => { try { set(await call('shop_team', { p_place: place.id }) || []); setBad(false) } catch { setBad(true) } }
  useEvery(load, 0, place.id)
  const off = async p => { const mine = p.id === uid, r = await ask('team_remove', { p_place: place.id, p_user: p.id }); if (!r.ok) { say(SAY[r.reason] || 'That did not go through. Try again.'); return } say(mine ? `You left ${shop.name}` : `${p.name} is off the team`); if (mine) { try { localStorage.removeItem('sb-shop') } catch { /* fine */ } await myShops(uid, true); tab('you') } else load() }
  const sure = (title, text, yes, onYes) => setSheet({ type: 'sure', danger: true, title, text, yes, no: 'No, stay as it is', onYes })
  const owners = l?.filter(p => p.role === 'owner').length || 0, me = !play && l?.find(p => p.id === uid)
  return (
    <div className="px-5 pt-6" data-testid="team">
      <h1 className="display text-t1">Your team</h1><p className="mt-1 text-ui text-soft">Five people at most. Guests never see who answers.</p>
      {bad && !l ? <Failed className="!px-0" text="The team could not load." onRetry={load} /> : !l ? <Bone className="h-40 w-full mt-5" /> : <ul className="mt-4">{l.map(p => <li key={p.id} className="tm-row"><Face p={p} size={52} /><span className="flex-1 min-w-0"><span className="block text-t4 font-bold truncate">{p.name}{p.id === uid && !play ? ', you' : ''}</span><span className="block mt-0.5 text-cap font-medium text-soft">{p.role === 'owner' ? 'Owner' : 'Helper'}</span></span>{owner && p.id !== uid && <Button size="md" variant="outline" onClick={() => sure(`Take ${p.name} off?`, 'They cannot open this page any more, from this moment.', 'Take them off', () => off(p))}>Take off</Button>}</li>)}</ul>}
      {l && owner && l.length < 5 && <Bite className="mt-5" icon={<Icon.Plus />} onClick={() => setAdd(true)}>Add someone</Bite>}
      {me && <div className="mt-5"><Button variant="danger" onClick={() => (me.role === 'owner' && owners === 1 ? say(SAY.last_owner) : sure(`Leave ${shop.name}?`, 'You need a new link from an owner to come back.', 'Leave', () => off(me)))}>Leave this team</Button></div>}
      {me?.role === 'owner' && <div><Button variant="danger" onClick={() => sure('Give the page back?', 'Your page, menu, team and links go away, for good. What guests posted stays. The place looks like any other again.', 'Give it back', async () => { const r = await giveBack(place.id); if (!r.ok) { say(r.say); return } say('The page is given back'); await myShops(uid, true); tab('you') })}>Give the page back</Button></div>}
      {add && <Pop onClose={() => setAdd(false)}>{close => <Add place={place} owners={owners} onClose={() => { close(); load() }} />}</Pop>}
    </div>)
}
