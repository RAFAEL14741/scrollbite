// Chats.jsx — your chats (/chat): friends and plans in one list, newest first. Everybody you can write to is one tap away at the top.
import { useApp } from './store'
import { ago, Bite, DemoTag, Empty, Face, Failed, Icon, IconButton, Page, RowBones, FoodTile } from './ui'
import { SignFirst } from './quiet/parts'
import { byDbId } from './places'
import { openChat } from './chat/open'
import { useInbox, askInbox } from './inbox'
import { usePlans, planTitle } from './chat/plans'
import { Faces, useHold } from './chat/parts'
import { usePeople } from './people'
import { first, list as names, timeOf } from './plan/words'
import { Off } from './Chat'
import { usePractice } from './practice/door'
import './chat.css'
import './pchat.css'
import './friends.css'

function Item({ c, plan, uid, made }) {
  const { nav, setSheet, people } = useApp(), hold = useHold(() => !made && setSheet({ type: 'share', what: 'thread', chat: c, plan })), l = c.last, k = c.people, w = plan?.options.find(o => o.place_id === plan.winner)
  const from = !l ? '' : l.from_id === uid ? 'You: ' : c.kind === 'plan' ? `${first(k.find(p => p.id === l.from_id)?.name || people[l.from_id]?.name || '')}: ` : '', place = l?.place_id && byDbId(l.place_id)?.name
  const says = !l && made ? 'Practice here. Write, send a place, vote.' : !l ? (c.kind === 'plan' ? `${k.length ? `${names(k.map(p => first(p.name)))}. ` : ''}${plan?.state === 'open' ? `Vote by ${timeOf(plan.closes)}` : ''}` : 'Say hi with a place') : `${from.replace(/^: /, '')}${l.kind === 'place' ? `${place || 'a place'}${l.body ? `. ${l.body}` : ''}` : String(l.body).replace(/'/g, '\u2019')}`, title = c.kind === 'plan' ? planTitle(plan) : k[0]?.name || 'Somebody'
  return (
    <li><button type="button" className="ch-item row-press" onClick={() => nav(`/chat/${c.id}`)} {...hold} data-testid="chat-row">
      {w ? <span className="relative shrink-0"><FoodTile place={w.place} size={58} className="!rounded-full" /></span> : k.length ? <Faces people={k} size={58} /> : <span className="shrink-0 w-[58px] h-[58px] rounded-full bg-raised grid place-items-center"><Icon.FriendsTab size={26} /></span>}
      <span className="flex-1 min-w-0"><span className="flex items-center gap-2"><span className="text-t4 font-bold truncate">{title}</span>{made && <DemoTag />}{c.muted && <Icon.Mute size={15} className="text-muted shrink-0" />}</span><span className={`block mt-0.5 text-ui line-clamp-2 [overflow-wrap:anywhere] ${c.unread ? 'font-bold' : 'text-muted font-medium'}`}>{says}</span></span>
      <span className="shrink-0 self-start pt-1.5 grid justify-items-end gap-1.5"><span className={`text-mini ${c.unread ? 'font-bold' : 'font-medium text-muted'}`}>{(l || c.last_at) && ago(Date.parse(l?.at || c.last_at))}</span>{c.unread > 0 && (c.muted ? <span className="w-2.5 h-2.5 rounded-full bg-line" role="img" aria-label="unread" /> : <span className="ch-n" aria-label={`${c.unread} unread`}>{c.unread}</span>)}</span></button></li>)
}
/** The demo friend, as one row: last in the list, and gone when the demo is off or hidden. */
function Practice({ uid, ask }) { const { demoOn } = useApp(), { thread } = usePractice(demoOn); return demoOn ? <>{ask && <p className="human text-say2 px-5 mt-4">Want to try one first?</p>}<ul className="pchat-try" data-testid="practice-row"><Item c={thread} uid={uid} made /></ul></> : null }
export default function Chats() {
  const app = useApp(), { uid, flags, nav, back, setSheet, guest } = app, box = useInbox(uid, flags.chat, 15000), plans = usePlans(!!flags.chat), { friends, state, again } = usePeople()
  if (guest && flags.chat) return <SignFirst back={back} text="Here you write with your friends."><div className="-mx-5 mt-4"><Practice uid={uid} ask /></div></SignFirst>
  if (!flags.chat) return <Off back={back} nav={nav}><Practice uid={uid} ask /></Off>
  const list = box.list?.filter(c => c.kind === 'plan' || c.last), have = new Set((list || []).filter(c => c.kind === 'friend').map(c => c.people[0]?.id)), rest = friends.filter(f => !have.has(f.id))
  return (
    <Page title="Chats" human="Who’s hungry?" food={{ id: 'tacos', px: 128 }} tone="dumplings" onBack={back} testid="chats" right={friends.length > 0 && <IconButton label="Ask friends where to eat" onClick={() => setSheet({ type: 'share', what: 'ask', places: [] })}><Icon.Plus size={24} /></IconButton>}>
      {rest.length > 0 && <ul className="pp-row !mx-0 !mt-4" aria-label="Start a chat">{rest.map(f => <li key={f.id}><button type="button" onClick={() => openChat(app, f)} aria-label={`Write to ${f.name}`}><span className="pp-face"><Face p={f} size={62} /></span><span className="block mt-1.5 text-mini font-bold truncate">{first(f.name)}</span></button></li>)}</ul>}
      {box.state === 'error' || (state === 'error' && !list) ? <Failed text="Your chats could not load." onRetry={() => { askInbox(); again() }} /> : !list ? <div className="mt-4"><RowBones n={4} /></div>
        : list.length ? <ul className="mt-2">{list.map(c => <Item key={c.id} c={c} uid={uid} plan={plans?.find(p => p.chat === c.id)} />)}</ul>
          : friends.length ? <Empty cut="wrap" title="Nothing here yet" text="Tap a face, or send a place from anywhere. It lands here." />
            : state === 'busy' ? <RowBones n={3} /> : <Empty cut="wrap" title="Add a friend first" text="You can only write with friends. Nobody else can write to you." action={<Bite onClick={() => setSheet({ type: 'share', what: 'add' })}>Add a friend</Bite>} />}
      {box.state !== 'error' && list && <Practice uid={uid} />}
      {list?.length > 0 && <p className="px-5 mt-4 text-cap text-muted">Hold a chat to mute it or put it away.</p>}
    </Page>)
}
