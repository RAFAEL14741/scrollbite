// order.js — which card comes when on Watch. Plain functions, tested in test/look.test.mjs.
//   1. what you just filmed   2. a food with a real place that is open (or a real clip, once people here have filmed)
//   3. first visit only: the first "this or that" of Pick   4. four real cards in a row before any demo
//   5. then demo and real taking turns, never the same food twice in a row   6. after 12 cards one card that says enough
export const REAL_FIRST = 4, STOP_AT = 12

/** lead, rows = real clips [{ k, food }]; craves = stock clips that lead to real places [{ k, food }]; demos [{ k, food }]; all in their own best order.
 *  duel = show the first "this or that"; stop = show the card that ends the scroll; tail = cards for the very end. fresh = a first visit: a food comes before the clips. */
export function order({ lead = [], rows = [], craves = [], demos = [], tail = [], duel = false, stop = true, fresh = false }) {
  const out = [...lead], R = [...rows], C = [...craves], D = [...demos], last = () => out.at(-1)?.food
  // The next card of a pile whose food is not the one just shown; only a few cards deep, so the pile's own order still counts.
  const take = (pile, deep = 3) => { if (!pile.length) return false; const i = pile.slice(0, deep).findIndex(x => x.food !== last()); out.push(...pile.splice(Math.max(0, i), 1)); return true }
  let n = 0, since = 0
  // Real cards: two clips of real people, then one food. Without clips the foods carry it.
  const real = () => { const ok = R.length && since < 2 ? take(R, 1) && ++since : C.length ? take(C) && !(since = 0) : take(R, 1); if (ok) n++; return !!ok }
  if (fresh || !R.length) { if (take(C, 1)) n++ } else real()
  if (duel) out.push({ k: 'duel', food: null })
  while (n < REAL_FIRST && real()); // eslint-disable-line no-empty
  while (D.length) { take(D); take(D); real() }
  while (real()); // eslint-disable-line no-empty
  if (stop && out.length > STOP_AT + 1) out.splice(STOP_AT, 0, { k: 'stop', food: null })
  return [...out, ...tail]
}
/** The same list again after something changed (the map answered, a clip came in): what you have already passed, and the card you are on, stay where they are.
 *  Only a real clip that is gone (deleted, or somebody you blocked) leaves; a food, a demo or the stop card you passed stays, or everything after it would move up. */
export function keepSeen(was, i, now) {
  const has = new Map(now.map(x => [x.k, x])), seen = was.slice(0, i + 1).map(x => has.get(x.k) || (x.row && !x.row.demo ? null : x)).filter(Boolean), ks = new Set(seen.map(x => x.k))
  return [...seen, ...now.filter(x => !ks.has(x.k))]
}
/** After a restart, on card k: the cards in the order they had (ks). What is new (a clip you just posted) goes where it belongs, but not above the card
 *  you are on, nor right under it, and never behind the card that says it was the last. */
export function inOrder(ks, now, k) {
  const at = new Map(ks.map((x, i) => [x, i])), out = now.filter(x => at.has(x.k)).sort((a, b) => at.get(a.k) - at.get(b.k)), here = out.findIndex(x => x.k === k)
  let low = Math.min(out.length, here + 2)
  now.forEach((x, j) => { if (at.has(x.k)) return; const p = out.indexOf(now[j - 1]) + 1; if (here < 0) out.push(x); else if (p > low) out.splice(p, 0, x); else out.splice(low++, 0, x) })
  return out
}
/** "Hungry yet?", but nobody needs that question late at night. */
export const stopSays = mins => (mins >= 1260 || mins < 300 ? 'Still looking?' : 'Hungry yet?')
