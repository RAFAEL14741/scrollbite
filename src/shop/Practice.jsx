// Practice.jsx — what the real shop screens add when the shop is the practice shop (demo.js SHOP, practice/shop.js): the strip that says so, and pictures to play with.
import { lazy, Suspense } from 'react'
import { useApp } from '../store'
import { isPractice, SHOP } from '../demo'
import { getPage } from '../db/shops'
import { parse, previous } from '../router'
import { tick } from '../fx'
import '../pshop.css'

/** Back to the page that lists everything to try. */
export function useOut() { const { nav, back, go } = useApp(); return () => (parse('/try').page !== 'try' ? go('watch') : previous() === '/try' ? back() : nav('/try', { replace: true })) }
/** Under the shop's name on every part of it. onFresh = the screens start again too. */
export function Strip({ onFresh }) {
  const { say } = useApp(), put = async words => { await getPage(SHOP.id); onFresh(); say(...words) }
  const over = async () => { tick(); const { startOver } = await import('../practice/shop.js'), undo = startOver(); put(['Everything is new again', () => { undo(); put(['Back to how it was']) }]) }
  return <div className="pshop-strip" data-testid="practice"><p><b>Practice.</b> Only on this phone.</p><button type="button" onClick={over}>Start over</button></div>
}
const Row = lazy(() => import('../practice/Stock'))
/** Pictures for somebody who has no pizza at hand. Nothing at all in a real shop. onFile gets a file, like the camera gives one. */
export const Stock = ({ place, onFile }) => (isPractice(place) ? <Suspense fallback={<div className="h-[104px]" />}><Row onFile={onFile} /></Suspense> : null)
