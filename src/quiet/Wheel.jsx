// Wheel.jsx — a month and a year, the way an iPhone asks: two drums you roll with a thumb, the line in the middle counts.
// Under them sit two real selects, for the keyboard and for VoiceOver. value = { month, year }, either one may be null.
import { useEffect, useLayoutEffect, useRef } from 'react'
import { reduced, tick } from '../fx'
import { MONTHS } from './state'
import '../quiet.css'

const H = 48
function Drum({ items, value, start, onChange, label, className = '' }) {
  const box = useRef(null), at = useRef(-1), quiet = useRef(0), i = items.findIndex(x => x[0] === value), first = i >= 0 ? i : start
  const mark = n => { if (n === at.current) return; box.current?.children[at.current + 1]?.removeAttribute('data-on'); box.current?.children[n + 1]?.setAttribute('data-on', ''); at.current = n }
  const to = (n, smooth) => box.current?.scrollTo({ top: n * H, behavior: smooth && !reduced() ? 'smooth' : 'instant' })
  useLayoutEffect(() => { quiet.current = performance.now() + 250; to(first); mark(first) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (i >= 0 && Math.round((box.current?.scrollTop || 0) / H) !== i) to(i, true) }, [i])
  const roll = () => {
    const n = Math.max(0, Math.min(items.length - 1, Math.round(box.current.scrollTop / H))); if (n === at.current) return
    mark(n); if (performance.now() < quiet.current) return; tick(); onChange(items[n][0])
  }
  return (
    <div className={`q-drum ${className}`} data-idle-drum={value === null || undefined}>
      <div ref={box} aria-hidden onScroll={roll} className="q-roll"><span className="q-pad" />{items.map(([v, t], n) => <span key={v ?? 'none'} className="q-item" data-none={v === null || undefined} onClick={() => { onChange(v); to(n, true) }}>{t}</span>)}<span className="q-pad" /></div>
      <select aria-label={label} value={value ?? ''} onChange={e => onChange(e.target.value ? +e.target.value : null)} className="q-select"><option value="">{label}</option>{items.filter(x => x[0] !== null).map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
    </div>)
}
const Y = new Date().getFullYear(), YEARS = Array.from({ length: Y - 1919 }, (_, i) => [Y - i, String(Y - i)]), MS = [[null, 'Month'], ...MONTHS.map((m, i) => [i + 1, m])]
// The year drum waits on 1999, in the middle of everybody, and counts only once it was rolled or tapped.
export default function Wheel({ value, onChange }) {
  return <div className="q-wheel"><span aria-hidden className="q-band" />
    <Drum items={MS} value={value.month} start={0} label="Birthday month" onChange={month => onChange({ month })} className="flex-[1.35]" />
    <Drum items={YEARS} value={value.year} start={Y - 1999} label="Birthday year" onChange={year => onChange({ year })} className="flex-1" /></div>
}
