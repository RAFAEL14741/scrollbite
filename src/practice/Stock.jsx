// practice/Stock.jsx — stock pictures for the practice shop, in one row. Picked, one goes the same way as a photo from the camera.
import { useRef } from 'react'
import { useApp } from '../store'
import { STOCK } from './shop.js'
export default function Stock({ onFile }) {
  const { say } = useApp(), on = useRef(false)
  const take = async s => {
    if (on.current) return; on.current = true; let b = null
    try { const r = await fetch(s.url); if (r.ok) b = await r.blob() } catch { /* said below */ } finally { on.current = false }
    if (b) onFile(Object.assign(new File([b], s.k + '.webp', { type: 'image/webp' }), { stock: true })); else say('That picture did not load. Try again.')
  }
  return <div className="mt-4" data-testid="pshop-stock"><p className="text-cap font-semibold text-soft">No food at hand? Take one of ours.</p><ul className="pshop-stock hide-scroll">{STOCK.map(s => <li key={s.k}><button type="button" aria-label={`Our picture: ${s.name}`} onClick={() => take(s)}><img src={s.url} alt="" draggable={false} /></button></li>)}</ul></div>
}
