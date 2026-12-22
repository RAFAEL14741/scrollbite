// people.js — who is who to you. One word for it everywhere: friends. Two rows in `follows` = friends, one = somebody asked.
import { useEffect, useState } from 'react'
import { useApp } from './store'
import { isDemo } from './demo'

/** Friends with names, in three lists, and whether we know them yet. state: 'busy' (still loading) | 'error' | 'ok'. A friend we have no name for
 *  yet counts as busy, so nobody ever reads "no friends" while they are on their way. again() asks once more. */
export function usePeople() {
  const { uid, follows, blocks, people, demo, demoFriends, isFriend, load, me, refresh, learnPeople } = useApp(), [tries, setTries] = useState(0), [failed, setFailed] = useState(false)
  const ids = uid ? [...new Set(follows.flatMap(f => [f.follower, f.followee]))].filter(id => id !== uid && !blocks[id]) : [], lost = ids.filter(id => !people[id]), k = lost.join()
  useEffect(() => { // store.jsx asks for the names once and is quiet when that fails: ask again here, say so when it really does not work. Somebody whose page is gone never comes back: then we go on without.
    if (!k || !me) return undefined; let on = true
    const t = setTimeout(() => learnPeople(k.split(',')).then(() => on && setTries(n => (n < 0 ? n : -1)), () => on && setFailed(true)), tries > 0 ? 0 : 700); return () => { on = false; clearTimeout(t) }
  }, [k, !!me, tries]) // eslint-disable-line react-hooks/exhaustive-deps
  const known = ids.filter(id => people[id]), mine = id => follows.some(f => f.follower === uid && f.followee === id), state = !uid ? 'ok' : !me ? (load.state === 'error' ? 'error' : 'busy') : lost.length && !known.length && tries >= 0 ? (failed ? 'error' : 'busy') : 'ok'
  return {
    state, friends: known.filter(isFriend).map(id => people[id]), asked: known.filter(id => mine(id) && !isFriend(id)).map(id => people[id]), asking: known.filter(id => !mine(id)).map(id => people[id]),
    practice: demoFriends ? Object.values(demo.people).filter(f => isDemo(f) && isFriend(f.id)) : [], again: () => { setFailed(false); setTries(n => Math.max(1, n + 1)); if (!me) refresh() },
  }
}
