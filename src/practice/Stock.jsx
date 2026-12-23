// practice/Stock.jsx — stock pictures for the practice shop, in one row. Picked, one goes the same way as a photo from the camera.
import { STOCK } from './shop.js'
export default function Stock({ onFile }) {
  const take = async s => { const b = await (await fetch(s.url)).blob(); onFile(Object.assign(new File([b], s.k + '.webp', { type: 'image/webp' }), { stock: true })) }
  return <div className="mt-4" data-testid="pshop-stock"><p className="text-cap font-semibold text-soft">No food at hand? Take one of ours.</p><ul className="pshop-stock hide-scroll">{STOCK.map(s => <li key={s.k}><button type="button" aria-label={`Our picture: ${s.name}`} onClick={() => take(s)}><img src={s.url} alt="" draggable={false} /></button></li>)}</ul></div>
}
