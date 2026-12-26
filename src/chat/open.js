// open.js — into the one thread with a friend, from wherever their face is.
import { chatOpen } from '../db/chat'
let busy = false
/** app = useApp(). Says one line when it does not work. The page itself asks for the list the new thread is in. */
export async function openChat(app, friend) {
  if (busy) return; busy = true
  try { const r = await chatOpen(friend.id); if (r.ok) app.nav(`/chat/${r.chat}`); else app.say(r.reason === 'friends' ? 'You can only write with friends.' : r.reason === 'network' ? 'No connection. Try again.' : 'That did not work. Try again.') } finally { busy = false }
}
