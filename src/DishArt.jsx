import { PHOTO, THUMB } from './photos'

// Dish photo. `mini` = fills its box (cards, rows). `thumb` = small 160px file for chips, circles and list rows.
// Full-bleed (feed) only runs the slow zoom while its card is the active one.
export default function DishArt({ iid, mini, thumb, active }) {
  const src = (thumb ? THUMB[iid] : PHOTO[iid]) || PHOTO[iid]
  if (mini || thumb) return <div className="relative w-full h-full overflow-hidden bg-[#2a231d]"><img src={src} alt="" loading="lazy" draggable={false} className="absolute inset-0 w-full h-full object-cover" /></div>
  return <div className="absolute inset-0 overflow-hidden bg-black"><img src={src} alt="" draggable={false} className={`absolute inset-0 w-full h-full object-cover ${active ? 'kenburns' : ''}`} /></div>
}
