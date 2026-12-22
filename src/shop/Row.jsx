// Row.jsx — on You: the shops somebody runs or helps in. Nothing at all for everybody else. Small, because everybody loads it.
import { useApp } from '../store'
import { useMyShops } from '../db/shops'
import { cutOf, TONES } from '../cuts'
import { wear } from '../quiet/state'
import { Food, Icon } from '../ui'

export default function MyShops({ className = 'px-5 mt-5' }) {
  const { uid, nav } = useApp(), l = useMyShops(uid); if (!l?.length) return null
  return <ul className={`${className} flex flex-col gap-2.5`} data-testid="my-shops">{l.map(s => { const food = cutOf(s), tone = TONES[s.tone] ? s.tone : Object.keys(TONES).find(k => TONES[k] === food.tone); return (
    <li key={s.place_id}><button type="button" onClick={() => nav(`/shop/${s.key}`)} style={wear(tone)} className="on-food relative w-full min-h-[84px] rounded-[22px] overflow-clip pl-5 pr-[118px] py-3 text-left">
      <span className="block text-cap font-bold">{s.role === 'owner' ? 'Your shop' : 'You help at'}</span><span className="block display name text-t3 line-clamp-2">{s.name}</span>{!s.live && <span className="block mt-0.5 text-cap font-semibold">Not live yet</span>}
      <Food id={food.id} px={104} shadow className="absolute right-10 top-1/2 -translate-y-1/2" /><Icon.ChevronRight size={20} className="absolute right-3 top-1/2 -translate-y-1/2" /></button></li>) })}</ul>
}
