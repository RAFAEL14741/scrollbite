// practice/door.js — the way into the practice chat (/chat/practice): a made-up friend to write with, on this phone only. db/chat.js and db/plans.js ask
// isPractice() first; what is practice goes to practice/chat.js (a file of its own, loaded when somebody opens it) and never to the server.
import { useEffect, useState } from 'react'
import { people } from '../demo.js'

export const CHAT = 'practice', FRIEND = people['demo-u-maya']
/** The thread, its messages (practice-m-..), its plan (practice-p-..) and the secret of that plan (practice-..) all start the same. */
export const isPractice = id => /^practice/.test(id || '')
const load = () => import('./chat.js')
/** For the ones that may throw. */
export const read = (fn, ...a) => load().then(m => m[fn](...a))
/** For the ones that answer { ok }. The file not being here yet is the same as no signal. */
export const act = (fn, ...a) => read(fn, ...a).catch(() => ({ ok: false, reason: 'network' }))
/** f runs each time something happens in the practice: an answer landed, a vote came in. -> stop */
export const onPractice = f => { addEventListener('sb:practice', f); return () => removeEventListener('sb:practice', f) }

/** What Chat needs before anything is loaded: the thread as my_chats() describes one. */
export const THREAD = { id: CHAT, kind: 'friend', plan_id: null, last_at: null, muted: false, people: [FRIEND], last: null, unread: 0, text: null, can: true, ended: false }
/** { thread, plan: { token, state, name, eat } | null } and kept fresh. on = false: nothing is loaded. */
export function usePractice(on = true) {
  const [x, set] = useState({ thread: THREAD, plan: null })
  useEffect(() => { if (!on) return undefined; let live = true; const go = () => read('look').then(v => live && set(v), () => {}), stop = onPractice(go); go(); return () => { live = false; stop() } }, [on])
  return x
}
