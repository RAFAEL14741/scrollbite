// menu.js — the dishes you can swipe through at a place, wherever they come from. One shape for all of them:
//   { kind: 'shop' | 'demo' | 'here', title, dishes: [{ id, name, cents, price_varies, words, section, photo, photo_path, cut, example, films, off }], pick_dish, pick_why, signed }
//   shop = the shop wrote it. demo = made up, wears the Demo tag. here = filmed by guests, or what the place is known for (from the facts file, when it has them).
// null = we know no dish here, and then nothing says "menu". Never invented for a real place.
import { useMemo } from 'react'
import { useApp } from './store'
import { isDemo, isPractice } from './demo'
import { coverUrl, visible } from './feed'
import { demoMenu } from './demo/menu.js'
import { dishesHere } from './plates.js'

/** Dishes from a real place's own menu, looked up by us: facts.dishes = [[name, dollars, 1 = "from"]], facts.checked = the day (facts.js). Also ["Tomato pie"] or [{ name, price, words, source, at }]. */
export const knownFor = p => ((import.meta.env?.MODE === 'fake' && globalThis.__known?.[p?.name]) || p?.facts?.dishes || []).map(x => (Array.isArray(x) ? { name: x[0], price: x[1], from: x[2], source: 'menu', at: p.facts?.checked } : x)) // __known: only in the test build
export function menuOf(place, page, clips = []) {
  if (page?.dishes?.length) return { ...page, kind: 'shop', title: 'Menu' }
  if (isPractice(place)) return null
  if (isDemo(place)) { const l = demoMenu(place), first = clips.map(c => l.find(d => d.name === c.dish)).find(Boolean); const all = first ? [first, ...l.filter(d => d !== first)] : l, parts = [...new Set(all.map(d => d.section))]; return l.length ? { kind: 'demo', title: 'Menu', dishes: parts.flatMap(s => all.filter(d => d.section === s)) } : null } // the dish you just saw on Watch comes first
  const l = dishesHere(clips, knownFor(place), coverUrl); return l.length ? { kind: 'here', title: l.every(d => d.known) ? 'On their menu' : 'What people get', dishes: l } : null
}
/** The clips you may see from a place, newest first. */
export const clipsAt = ({ feed, blocks, demo }, place) => (isDemo(place) ? [...demo.mine, ...demo.clips] : visible(feed, blocks)).filter(c => c.place_id === place.id)
export function useMenu(place, page) {
  const { feed, blocks, demo } = useApp()
  return useMemo(() => { const clips = clipsAt({ feed, blocks, demo }, place); return { clips, menu: menuOf(place, page, clips) } }, [feed, blocks, demo, place, page])
}
