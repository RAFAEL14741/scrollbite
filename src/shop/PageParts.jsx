// PageParts.jsx — the public page and the editor are the same page. A <Part> is one thing a shop can change: for guests it is only what is inside it,
// in the editor (PageEdit.jsx gives the context) it can be tapped, lifted and changed on the spot. empty = what the owner sees where nothing is yet; guests see nothing.
import { createContext, useContext } from 'react'
import { shopFile, small } from '../db/shops'

export const Editing = createContext(null)
export function Part({ id, empty, on = true, children, ...p }) {
  const E = useContext(Editing)
  if (!E) return on ? children : null
  return <E.Wrap id={id} filled={on} {...p}>{on ? children : empty}</E.Wrap>
}
/** A photo that is still on this phone (blob:) or one of the shop's files. */
export const pic = path => (!path ? null : /^(blob:|data:|https?:|\/)/.test(path) ? path : shopFile(path))
export const picSmall = path => (!path ? null : /^(blob:|data:|https?:|\/)/.test(path) ? path : small(path))
/** The still of a cover clip lies beside it: x.mp4 has x-s.jpg. */
export const stillOf = path => (/\.(mp4|mov)$/.test(path || '') ? shopFile(path.replace(/\.(mp4|mov)$/, '-s.jpg')) : pic(path))
export const FACTS = [['step_free', 'Step-free door'], ['high_chairs', 'High chairs'], ['parking', 'Parking'], ['outside', 'Tables outside'], ['vegetarian', 'Vegetarian dishes'], ['halal', 'Halal'], ['byob', 'Bring your own drinks'], ['cash_only', 'Cash only']]
