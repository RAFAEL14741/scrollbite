// MapSheets.jsx — sheets opened from the Map tab and the feed's area pill (owner: map builder).
//   setSheet({ type: 'area' })      neighborhood + distance picker ("Mayfair · within a mile")
//   setSheet({ type: 'filters' })   area + distance + diet filters
import { useApp } from './store'
import { HOODS, DIETS } from './api'
import { RADII as VALID } from './store'
import { Sheet, Button, Chip, Icon } from './ui'

const LABEL = { 0.5: 'Half a mile', 1: 'A mile', 2: '2 miles' }
export const RADII = VALID.map(r => [r, LABEL[r]])
export const radiusText = r => (r === 0.5 ? 'within half a mile' : r === 1 ? 'within a mile' : `within ${r} miles`)

function Distance() {
  const { s, set } = useApp()
  return (
    <>
      <div className="eyebrow mt-5 mb-2">How far</div>
      <div className="flex gap-2 flex-wrap" role="group" aria-label="How far">
        {RADII.map(([r, l]) => <Chip key={r} on={s.radius === r} onClick={() => set('radius', r)}>{l}</Chip>)}
      </div>
    </>)
}

function AreaSheet({ onClose }) {
  const { s, set, say, here, findMe, clearLocation } = useApp()
  return (
    <Sheet title="Where are you?" onClose={onClose}>
      <p className="text-ui text-soft mb-3">The feed, the map and every distance start from here.</p>
      <Button full variant="gold" icon={<Icon.Locate size={18} />} onClick={async () => { if (here) { clearLocation(); say(`Showing ${s.hood}`) } else if (await findMe()) onClose() }}>{here ? 'Stop using my location' : 'Use my location'}</Button>
      <div className="eyebrow mt-5 mb-2">Or pick a neighborhood</div>
      <div className="flex flex-wrap gap-2">
        {HOODS.map(h => <Chip key={h} on={!here && s.hood === h} onClick={() => { clearLocation(); set('hood', h); say(`Showing ${h}`) }}>{h}</Chip>)}
      </div>
      <Distance />
      <Button full className="mt-5" onClick={onClose}>Done</Button>
    </Sheet>)
}

function FiltersSheet({ onClose }) {
  const { s, set } = useApp()
  return (
    <Sheet title="Filters" onClose={onClose}>
      <div className="eyebrow mb-2">Where</div>
      <div className="flex gap-2 flex-wrap">{HOODS.map(h => <Chip key={h} on={s.hood === h} onClick={() => set('hood', h)}>{h}</Chip>)}</div>
      <Distance />
      <div className="eyebrow mt-5 mb-2">Diet</div>
      <div className="flex gap-2 flex-wrap">{DIETS.map(d => <Chip key={d.id} on={s.diet.includes(d.id)} onClick={() => set('diet', a => a.includes(d.id) ? a.filter(x => x !== d.id) : [...a, d.id])}>{d.label}</Chip>)}</div>
      <p className="text-cap text-muted mt-3">Diet tags are best guesses, not allergen info. Ask the place about serious allergies.</p>
      <Button full className="mt-4" onClick={onClose}>Done</Button>
    </Sheet>)
}

export const MAP_SHEETS = { area: AreaSheet, hood: AreaSheet, filters: FiltersSheet }
