// Discover.jsx — the old Explore screen folded into the Map tab (owner: map builder).
// Now just the full list / search results that MapScreen shows under "See all" or while searching.
// rows = api.nearby() rows: [{ place, miles, visited, friends, open }]. Row tap = place page; the round button = Go there.
import { useApp } from './store'
import { StatusTag, OpenStatus, Thumb, Icon } from './ui'

const names = fr => {
  const n = fr.map(f => f.person?.name).filter(Boolean)
  return n.length === 0 ? '' : n.length === 1 ? `${n[0]} went` : n.length === 2 ? `${n[0]} and ${n[1]} went` : `${n[0]}, ${n[1]} and ${n.length - 2} more went`
}

export function PlaceList({ rows, empty = 'No places match.', activeId = null }) {
  const { openPlace, nav } = useApp()
  if (!rows.length) return typeof empty === 'string' ? <p className="px-5 py-8 text-center text-cap text-muted">{empty}</p> : empty
  return (
    <ul className="divide-y divide-hair stagger" data-testid="place-list">
      {rows.map(({ place: p, miles, visited, friends = [] }) => {
        const who = names(friends)
        return (
          <li key={p.id} className={`flex items-center pl-5 pr-2 hover:bg-surface/60 ${p.id === activeId ? 'bg-surface' : ''}`}>
            <button type="button" onClick={e => openPlace(p.id, { from: e.currentTarget.querySelector('img') })} className="flex-1 min-w-0 flex items-center gap-3 py-3 text-left">
              <Thumb placeId={p.id} cls="w-16 h-16 shrink-0" round="rounded-md" />
              <span className="flex-1 min-w-0">
                <span className="block text-[15px] leading-5 font-extrabold line-clamp-2" style={{ fontStretch: '112%' }}>{p.name}</span>
                <span className="mt-0.5 flex items-center gap-1.5 text-cap text-faint min-w-0"><span className="truncate shrink">{p.cuisine} · {miles} mi</span><span aria-hidden>·</span><OpenStatus placeId={p.id} short className="shrink-0 whitespace-nowrap" /></span>
                <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0"><StatusTag visited={visited} size="sm" className="shrink-0" />{who && <span className="text-mini text-soft truncate">{who}</span>}</span>
              </span>
            </button>
            <button type="button" onClick={() => nav(`/go/${p.id}`)} aria-label={`Go there: ${p.name}`} className="shrink-0 w-11 h-11 rounded-full border-[1.5px] border-gold text-gold grid place-items-center"><Icon.Go size={18} /></button>
          </li>)
      })}
    </ul>)
}
export default PlaceList
