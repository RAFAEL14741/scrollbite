import { useState } from 'react'
import { useApp } from '../store'
import { chatSet } from '../db/chat'
import { openPlan } from '../db/plans'
import { askInbox, patchChat } from '../inbox'
import { planTitle } from '../chat/plans'
import { Sheet, Icon } from '../ui'
import { Row, Question, Toggle } from '../quiet/parts'
import { Ban, Flag, Nope } from './parts'

// The three dots of a chat: mute, put away, and for a friend report and block, for a plan leave.
export default function ThreadMenu({ sheet, onClose }) {
  const { setSheet, setBlock, nav, say } = useApp(), c = sheet.chat, f = c.kind === 'friend' ? c.people[0] : null, [muted, setMuted] = useState(c.muted), [ask, setAsk] = useState(''), [busy, setBusy] = useState(false)
  const mute = async v => { setMuted(v); patchChat(c.id, { muted: v }); const r = await chatSet(c.id, { muted: v }); if (r.ok === false) { setMuted(!v); patchChat(c.id, { muted: !v }); say('That did not go through.') } }
  const gone = () => { if (sheet.onGone) sheet.onGone(); else onClose(); askInbox() } // going back takes the sheet with it. Closing it first would go back twice
  const away = async (what, done) => { if (busy) return; setBusy(true); const r = await chatSet(c.id, what); setBusy(false); if (r.ok === false) { say('That did not go through.'); return } patchChat(c.id, null); say(done); gone() }
  if (ask === 'block') return <Sheet title={`Block ${f.name}?`} onClose={onClose}><Question text="This chat goes away for both of you, and you will not see each other any more. They are not told." yes={`Block ${f.name}`} no="Never mind" busy={busy} onNo={() => setAsk('')} onYes={async () => { if (busy) return; setBusy(true); const ok = await setBlock(f, true); setBusy(false); if (ok) { patchChat(c.id, null); gone() } }} /></Sheet>
  if (ask === 'leave') return <Sheet title="Leave this chat?" onClose={onClose}><Question text="Your vote stays. You will not get messages from this plan any more." yes="Leave" no="Stay" busy={busy} onNo={() => setAsk('')} onYes={() => away({ leave: true }, 'You left the chat')} /></Sheet>
  return (
    <Sheet title={f?.name || planTitle(sheet.plan)} onClose={onClose}><div className="-mx-[18px]">
      <Toggle icon={Icon.Mute} title="Mute" sub="It still arrives, it just does not count" on={muted} onChange={mute} />
      {f?.username && <Row icon={Icon.You} title="Open their page" onClick={() => nav(`/u/${f.username}`)} />}
      {sheet.plan && <Row icon={Icon.Friends} title="Open the plan" onClick={() => openPlan(sheet.plan.token, nav)} />}
      <Row icon={Nope} title="Put it away" sub="It comes back with the next message" plain onClick={() => away({ hide: true }, 'Put away')} />
      {f ? <><Row icon={Flag} title={`Report ${f.name}`} sub="They will not know it was you" onClick={() => setSheet({ type: 'report', target: { reported_user: f.id }, what: 'person' })} /><Row icon={Ban} title={`Block ${f.name}`} danger plain onClick={() => setAsk('block')} /></>
        : !sheet.plan?.yours && <Row icon={Ban} title="Leave this chat" danger plain onClick={() => setAsk('leave')} />}
    </div></Sheet>)
}
