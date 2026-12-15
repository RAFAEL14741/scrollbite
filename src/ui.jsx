import { useEffect, useRef, useState } from 'react'
import { User, Star } from 'lucide-react'
import DishArt from './DishArt'
import { byId, item } from './api'

export const Thumb = ({ placeId, itemId, cls = 'w-16 h-16', round = 'rounded-sm' }) => {
  const it = itemId ? item(placeId, itemId) : byId[placeId].menu[0]
  return <div className={`${cls} ${round} overflow-hidden shrink-0`}><DishArt thumb iid={it.id} /></div>
}
export const Avatar = ({ name, color, cls = 'w-10 h-10 text-[17px]' }) => name
  ? <span className={`${cls} rounded-full grid place-items-center display shrink-0 text-bg`} style={{ background: color }}>{name[0]}</span>
  : <span className={`${cls} rounded-full grid place-items-center shrink-0 bg-raised text-muted`}><User className="w-1/2 h-1/2" strokeWidth={1.8} /></span>
// Screen title: Bricolage 32, optional right slot.
export const Title = ({ children, sub, right }) => (
  <div className="px-4 pt-[max(20px,env(safe-area-inset-top))] pb-3 flex items-end justify-between gap-3">
    <div className="min-w-0"><h1 className="display text-t1">{children}</h1>{sub && <p className="text-cap text-muted mt-1">{sub}</p>}</div>{right}
  </div>)
// Segmented control: surface track, selected = ink fill with dark text.
// The underline is one bar that springs between the tabs (translate, tabs are equal width so no measuring).
export const Seg = ({ tabs, value, onChange }) => {
  const i = Math.max(0, tabs.findIndex(t => t[0] === value))
  return (
  <div className="relative flex border-b border-line mx-4" role="tablist">
    {tabs.map(([id, label]) => <button key={id} role="tab" aria-selected={value === id} onClick={() => onChange(id)} className={`flex-1 h-11 text-ui font-semibold -mb-px transition-colors ${value === id ? 'text-ink' : 'text-muted'}`}>{label}</button>)}
    <span aria-hidden data-testid="seg-ind" className="absolute left-0 -bottom-px h-0.5 bg-ink pointer-events-none" style={{ width: `${100 / tabs.length}%`, translate: `${i * 100}% 0`, transition: 'translate var(--dur-snap) var(--spring-snap)' }} />
  </div>)
}
export const Empty = ({ icon: Ic, title, text, action }) => (
  <div className="text-center px-8 py-12 empty-in" data-testid="empty"><span className="float-once block w-fit mx-auto"><Ic size={32} className="text-muted" strokeWidth={1.6} /></span><div className="display text-t3 mt-3">{title}</div><p className="text-cap text-muted mt-1">{text}</p>{action}</div>
)
// Section header used on every screen: Bricolage 20 + optional action.
export const Section = ({ title, action, sub, cls = '' }) => (
  <div className={`px-4 flex items-end justify-between gap-3 ${cls}`}><div className="min-w-0"><h2 className="display text-t3">{title}</h2>{sub && <p className="text-cap text-muted mt-0.5">{sub}</p>}</div>{action}</div>)
// "4.8" with a gold star. Gold is for ratings only.
export const Rating = ({ v, cls = '' }) => <span className={`inline-flex items-center gap-1 font-semibold ${cls}`}><Star size={12} className="text-gold" fill="currentColor" aria-hidden />{v.toFixed(1)}</span>
// Green dot only means open now.
export const OpenDot = ({ st }) => st.open ? <span className="inline-flex items-center gap-1.5 whitespace-nowrap"><span className="w-1.5 h-1.5 rounded-full bg-open" aria-hidden />{st.soon ? st.label : 'Open'}</span> : <span className="whitespace-nowrap text-muted">{`Opens ${st.opens}`}</span>

// Async data with a skeleton only when loading takes >150ms. Keeps the last data while it refreshes.
const cache = new Map()
export function useQuery(key, fn) {
  const k = JSON.stringify(key)
  const [st, setSt] = useState(() => ({ k, data: cache.get(k) }))
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    let live = true
    if (cache.has(k)) { setSt({ k, data: cache.get(k) }); return }
    const t = setTimeout(() => live && setSlow(true), 150)
    fn().then(d => { cache.set(k, d); if (live) { setSt({ k, data: d }); setSlow(false) } }).finally(() => clearTimeout(t))
    return () => { live = false; clearTimeout(t) }
  }, [k]) // eslint-disable-line react-hooks/exhaustive-deps
  return { data: st.data, loading: st.k !== k || st.data === undefined, slow }
}

// App mark: plate with a bite out of it and a play button (feed of dishes).
export function Logo({ size = 64 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <rect width="64" height="64" rx="16" fill="#D63E1E" />
      <mask id="sb-bite"><rect width="64" height="64" fill="#fff" /><circle cx="47" cy="17" r="6.5" fill="#000" /><circle cx="51.5" cy="25.5" r="5.5" fill="#000" /><circle cx="39.5" cy="12.5" r="5" fill="#000" /></mask>
      <circle cx="32" cy="33" r="19" fill="#fff" mask="url(#sb-bite)" />
      <path d="M28 25.5v15l12-7.5z" fill="#D63E1E" />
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
  const heart = burst > 0 && <span key={burst} className="bigheart absolute left-1/2 top-1/2 -ml-8 -mt-8 pointer-events-none"><svg viewBox="0 0 24 24" className="w-16 h-16" fill="#D63E1E"><path d="M12 21s-8-5.2-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.8-8 11-8 11z" /></svg></span>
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
export const Stars = ({ n, size = 12 }) => <span className="inline-flex gap-px" aria-label={`${n} out of 5 stars`} role="img">{[1, 2, 3, 4, 5].map(i => <svg key={i} viewBox="0 0 24 24" width={size} height={size} aria-hidden><path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z" fill={i <= n ? 'var(--color-gold)' : 'rgba(43,29,20,.16)'} /></svg>)}</span>
