import { useEffect, useRef, useState } from 'react'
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

// App mark: plate with a bite out of it and a play button (feed of dishes).
export function Logo({ size = 64 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <rect width="64" height="64" rx="16" fill="#ff5a2c" />
      <mask id="sb-bite"><rect width="64" height="64" fill="#fff" /><circle cx="47" cy="17" r="6.5" fill="#000" /><circle cx="51.5" cy="25.5" r="5.5" fill="#000" /><circle cx="39.5" cy="12.5" r="5" fill="#000" /></mask>
      <circle cx="32" cy="33" r="19" fill="#fff" mask="url(#sb-bite)" />
      <path d="M28 25.5v15l12-7.5z" fill="#ff5a2c" />
    </svg>
  )
}

// Tap vs double-tap on a card. Single tap waits a beat only when it lands on the photo ([data-photo]),
// so double-tapping a photo can save the dish without opening it. Keyboard activation is instant.
export function useTaps(onTap, onDouble) {
  const last = useRef(0), t = useRef()
  const [burst, setBurst] = useState(0)
  useEffect(() => () => clearTimeout(t.current), [])
  const onClick = e => {
    const photo = e.detail > 0 && e.target.closest?.('[data-photo]')
    if (!photo) { onTap(); return }
    const n = performance.now()
    if (n - last.current < 300) { clearTimeout(t.current); last.current = 0; setBurst(b => b + 1); onDouble(); return }
    last.current = n; clearTimeout(t.current); t.current = setTimeout(() => { last.current = 0; onTap() }, 260)
  }
  const heart = burst > 0 && <span key={burst} className="bigheart absolute left-1/2 top-1/2 -ml-8 -mt-8 pointer-events-none"><svg viewBox="0 0 24 24" className="w-16 h-16 drop-shadow-lg" fill="#ff3b5c"><path d="M12 21s-8-5.2-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.8-8 11-8 11z" /></svg></span>
  return { onClick, heart }
}

// "Today, 2:05 PM" / "Yesterday, 7:40 PM" / "Dec 3, 1:15 PM" (local time).
export function when(ts) {
  const d = new Date(ts), now = new Date(), day = 864e5
  const t = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  if (ts >= startToday) return `Today, ${t}`
  if (ts >= startToday - day) return `Yesterday, ${t}`
  return `${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}, ${t}`
}
// Days ago, short: "Today", "2d ago", "3w ago".
export const ago = days => days < 1 ? 'Today' : days < 7 ? `${days}d ago` : `${Math.floor(days / 7)}w ago`
// Row of 5 small stars for a 1..5 rating.
export const Stars = ({ n, size = 12 }) => <span className="inline-flex gap-px" aria-label={`${n} out of 5 stars`} role="img">{[1, 2, 3, 4, 5].map(i => <svg key={i} viewBox="0 0 24 24" width={size} height={size} aria-hidden><path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z" fill={i <= n ? 'var(--gold)' : 'rgba(255,255,255,.22)'} /></svg>)}</span>
