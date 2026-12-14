import { User } from 'lucide-react'
import DishArt from './DishArt'
import { byId, item } from './data'

export const Thumb = ({ placeId, itemId, cls = 'w-16 h-16' }) => {
  const it = itemId ? item(placeId, itemId) : byId[placeId].menu[0]
  return <div className={`${cls} rounded-[14px] overflow-hidden shrink-0`}><DishArt thumb iid={it.id} /></div>
}
export const Avatar = ({ name, color, cls = 'w-11 h-11 text-lg' }) => name
  ? <span className={`${cls} rounded-full grid place-items-center display font-extrabold shrink-0 keep-white`} style={{ background: color }}>{name[0]}</span>
  : <span className={`${cls} rounded-full grid place-items-center shrink-0 bg-[#e9e1d6] text-[#7a6f66]`}><User className="w-1/2 h-1/2" strokeWidth={1.8} /></span>
export const Title = ({ children, sub }) => <div className="px-4 pt-[max(18px,env(safe-area-inset-top))] pb-2"><h1 className="display text-[34px] leading-none font-extrabold">{children}</h1>{sub && <p className="text-sm text-white/60 mt-1">{sub}</p>}</div>
export const Seg = ({ tabs, value, onChange }) => (
  <div className="flex rounded-full bg-[#e9e1d6] p-1 mx-4">
    {tabs.map(([id, label]) => <button key={id} onClick={() => onChange(id)} className={`flex-1 rounded-full py-2.5 text-[14px] font-bold transition ${value === id ? 'bg-[#3a3330] !text-white' : 'text-[#5f564e]'}`}>{label}</button>)}
  </div>
)
export const Empty = ({ icon: Ic, title, text, action }) => (
  <div className="text-center px-8 py-12"><Ic size={44} className="mx-auto text-white/40" /><div className="display text-xl font-extrabold mt-3">{title}</div><p className="text-sm text-white/60 mt-1">{text}</p>{action}</div>
)
export const DemoNote = ({ children = 'Demo data', cls = '' }) => <span className={`text-[11px] font-semibold text-white/60 ${cls}`}>{children}</span>
