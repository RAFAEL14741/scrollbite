// inbox.js — how many messages wait for you, and the list of threads. Asked every 45 seconds while the app is on the screen, more often
// while the list itself is. Small on purpose: the shell needs the number. Nothing is asked while the switch `chat` is off or nobody is signed in.
import { useEffect, useSyncExternalStore } from 'react'
import { myChats } from './db/chat'
import { flagsNow } from './db/flags'

let S = { uid: null, list: null, state: 'idle', n: 0 }, busy = null, last = 0, timer = null, users = 0
const ears = new Set(), snap = () => S, listen = f => { ears.add(f); return () => ears.delete(f) }
const put = x => { S = { ...S, ...x }; S.n = (S.list || []).reduce((n, c) => n + (c.muted ? 0 : c.unread), 0); ears.forEach(f => f()) }
export const chatOn = () => !!flagsNow().chat
/** Ask now. Quiet when it fails: the list you had stays. */
export function askInbox() {
  const uid = S.uid; if (!uid || !chatOn()) return Promise.resolve(null)
  return (busy ||= myChats().then(l => { if (S.uid === uid) { last = Date.now(); put({ list: l, state: 'ok' }) } return l }, () => { if (S.uid === uid) put({ state: S.list ? 'ok' : 'error' }); return null }).finally(() => { busy = null }))
}
/** Something changed here on the phone (read, muted, hidden): show it before the server is asked. */
export const patchChat = (id, x) => put({ list: x ? S.list?.map(c => (c.id === id ? { ...c, ...x } : c)) ?? null : S.list?.filter(c => c.id !== id) ?? null })
const loop = () => { clearTimeout(timer); if (!users) return; if (!document.hidden && Date.now() - last > 44000) askInbox(); timer = setTimeout(loop, 5000) }
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (!document.hidden && users && Date.now() - last > 4000) askInbox() })
/** { list, state, n }: n = unread, without the threads you muted. every = ms, for the page that shows the list. on = the switch (flags.chat of the store). */
export function useInbox(uid, on = chatOn(), every = 0) {
  const s = useSyncExternalStore(listen, snap)
  useEffect(() => { if (uid !== S.uid) { last = 0; put({ uid, list: null, state: 'idle' }) } if (!uid || !on) return undefined; users++; loop(); return () => { users-- } }, [uid, on])
  useEffect(() => { if (!every || !uid || !on) return undefined; askInbox(); const t = setInterval(() => { if (!document.hidden) askInbox() }, every); return () => clearInterval(t) }, [every, uid, on])
  return s.uid === uid && on ? s : { uid, list: null, state: 'idle', n: 0 }
}

/** Tells the shell how many lines you have not read. Draws nothing. */
export function InboxWatch({ uid, on, onCount }) { const n = useInbox(uid, on).n; useEffect(() => { onCount(n || 0) }, [n]); useEffect(() => () => onCount(0), []); return null } // eslint-disable-line react-hooks/exhaustive-deps
