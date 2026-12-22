// plans.js — your plans, shared by Friends, the list of chats and a thread. Asked once a minute at most.
import { useEffect, useSyncExternalStore } from 'react'
import { useApp } from '../store'
import { myPlans } from '../db/plans'
import { whenLine } from '../plan/words'
let list = null, at = 0, who = null, busy = null; const ears = new Set(), put = l => { list = l; ears.forEach(f => f()) }
export const askPlans = () => (busy ||= myPlans().then(l => { if (l) { at = Date.now(); put(l) } }).finally(() => { busy = null }))
/** null while we do not know yet. on = false: do not ask. */
export function usePlans(on = true, every = 6e4) {
  const { uid } = useApp(), l = useSyncExternalStore(f => { ears.add(f); return () => ears.delete(f) }, () => list)
  useEffect(() => { if (uid !== who) { who = uid; at = 0; put(null) } if (!uid || !on) return undefined; const go = () => { if (!document.hidden && Date.now() - at > every - 500) askPlans() }; go(); const t = setInterval(go, every); document.addEventListener('visibilitychange', go); return () => { clearInterval(t); document.removeEventListener('visibilitychange', go) } }, [uid, on, every])
  return uid ? l : null
}
/** What a plan is called in a list: the place once it is settled, else the evening. */
export const planTitle = p => { const w = p?.options.find(o => o.place_id === p.winner); return w ? w.place.name : p ? whenLine(p.eat) : 'Eating together' }
