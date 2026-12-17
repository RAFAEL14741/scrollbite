// Discover.jsx — the old Explore screen folded into the Map tab (owner: map builder).
// Now just the full list / search results that MapScreen shows under "See all" or while searching.
// rows = api.nearby() rows. STUB: plain rows; the map builder styles it.
import { useApp } from './store'
import { StatusTag, OpenStatus, Thumb, Icon } from './ui'

export function PlaceList({ rows, empty = 'No places match.' }) {
  const { openPlace } = useApp()
  if (!rows.length) return <p className="px-5 py-8 text-center text-cap text-muted">{empty}</p>
  return (
    <ul className="divide-y divide-hair" data-testid="place-list">
      {rows.map(({ place: p, miles, visited }) => (
        <li key={p.id}><button onClick={() => openPlace(p.id)} className="w-full flex items-center gap-3 px-5 py-3 text-left">
          <Thumb placeId={p.id} cls="w-14 h-14" round="rounded-md" />
          <span className="flex-1 min-w-0">
            <span className="block display text-[15px] leading-5 truncate" style={{ fontStretch: '112%' }}>{p.name}</span>
            <span className="block text-cap text-faint truncate">{p.cuisine} · {miles} mi · <OpenStatus placeId={p.id} short /></span>
            <StatusTag visited={visited} size="sm" className="mt-1" />
          </span>
          <Icon.ChevronRight size={18} className="text-muted" />
        </button></li>))}
    </ul>)
}
export default PlaceList
