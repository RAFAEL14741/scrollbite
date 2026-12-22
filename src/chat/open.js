// open.js — into the one thread with a friend, from wherever their face is.
import { chatOpen } from '../db/chat'
import { askInbox } from '../inbox'
let busy = false
/** app = useApp(). Says one line when it does not work. */
export async function openChat(app, friend) {
  if (busy) return; busy = true
  try { const r = await chatOpen(friend.id); if (r.ok) { askInbox(); app.nav(`/chat/${r.chat}`) } else app.say(r.reason === 'friends' ? 'You can only write with friends.' : r.reason === 'network' ? 'No connection. Try again.' : 'That did not work. Try again.') } finally { busy = false }
}
