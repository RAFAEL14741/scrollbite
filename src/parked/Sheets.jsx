// Sheets.jsx — the thin sheets host (FOUNDATION-OWNED). Maps setSheet({ type }) to the feature file that owns it.
// Add a new sheet type: export it from YOUR feature file's *_SHEETS map; if the name is new, ask foundation to add
// the map here (build/requests/<name>.md). Every sheet component gets { sheet, onClose } and renders <Sheet> from ui.jsx.
import { useApp } from './store'
import { FEED_SHEETS } from './FeedSheets'
import { PLACE_SHEETS } from './PlaceSheets'
import { MAP_SHEETS } from './MapSheets'
import { YOU_SHEETS } from './YouSheets'
import { FRIEND_SHEETS } from './Friends'
import { POLL_SHEETS } from './Polls'
import { PICK_SHEETS } from './Spin'
import { TRIP_SHEETS } from './TripSheets'
import { FRIENDS_TAB_SHEETS } from './FriendsScreen'

const REGISTRY = { ...FEED_SHEETS, ...PLACE_SHEETS, ...MAP_SHEETS, ...YOU_SHEETS, ...FRIEND_SHEETS, ...POLL_SHEETS, ...PICK_SHEETS, ...TRIP_SHEETS, ...FRIENDS_TAB_SHEETS }
export const SHEET_TYPES = Object.keys(REGISTRY)

export default function Sheets() {
  const { sheet, setSheet } = useApp()
  if (!sheet) return null
  const C = REGISTRY[sheet.type]
  if (!C) { console.warn('No sheet named', sheet.type); return null }
  return <C key={sheet.type + (sheet.id || sheet.placeId || '')} sheet={sheet} onClose={() => setSheet(null)} />
}
