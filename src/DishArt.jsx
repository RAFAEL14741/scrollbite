import { useState } from 'react'
import { PHOTO, THUMB } from './photos'

// Dish photo. `mini` = fills its box (cards, rows). `thumb` = small 160px file for chips, circles and list rows.
// Full-bleed (feed) only runs the slow zoom while its card is the active one.
// Plain surface until the photo decodes (shimmer only if that takes >150ms), then fades it in.
export default function DishArt({ iid, mini, thumb, active }) {
  const src = (thumb ? THUMB[iid] : PHOTO[iid]) || PHOTO[iid]
  const [loaded, setLoaded] = useState(null)
  const ok = loaded === src
  // Cached images can finish before React attaches onLoad, so also check on mount.
  const ref = el => { if (el && el.complete && el.naturalWidth && loaded !== src) setLoaded(src) }
  const img = cls => <img ref={ref} src={src} alt="" loading={mini || thumb ? 'lazy' : undefined} decoding="async" draggable={false} onLoad={() => setLoaded(src)} className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-300 ${ok ? 'opacity-100' : 'opacity-0'} ${cls}`} />
  if (mini || thumb) return <div className={`relative w-full h-full overflow-hidden ${ok ? 'bg-surface' : 'skel'}`}>{img('')}</div>
  return <div className={`absolute inset-0 overflow-hidden ${ok ? 'bg-bg' : 'skel'}`}>{img(active ? 'kenburns' : '')}</div>
}
