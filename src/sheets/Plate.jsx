import { useApp } from '../store'
import { byDbId } from '../places'
import { visible, covers } from '../feed'
import { dayWord, FoodTile, Icon, Sheet, Button } from '../ui'

// Which place goes on this plate? Only places you were at. onPick(place id), or null to take it off.
function PlateSheet({ sheet, onClose }) {
  const { feed, blocks, lastVisit } = useApp(), cov = covers(visible(feed, blocks)), l = sheet.visits.map(byDbId).filter(p => p && (sheet.now || !sheet.has.includes(p.id)))
  const pick = id => { sheet.onPick(id); onClose() }
  return (
    <Sheet title={`Plate ${sheet.at + 1}`} onClose={onClose}>
      <p className="human text-say3 text-soft">Places you were at.</p>
      <ul className="mt-3 -mx-5">{l.map(p => <li key={p.id}><button type="button" onClick={() => pick(p.id)} aria-pressed={p.id === sheet.now?.id} className="row-press w-full min-h-20 px-5 py-2 flex items-center gap-4 text-left"><FoodTile place={p} cover={cov[p.id]} size={60} className="!rounded-full" /><span className="flex-1 min-w-0"><span className="block text-t4 font-bold line-clamp-2 [overflow-wrap:anywhere]">{p.name}</span><span className="block mt-0.5 text-cap font-medium text-muted">{dayWord(lastVisit(p))}</span></span>{p.id === sheet.now?.id && <Icon.Check size={20} />}</button></li>)}</ul>
      {!l.length && <p className="mt-4 text-body">Every place you were at is on a plate already.</p>}
      {sheet.now && !sheet.only && <Button variant="text" className="mt-2" onClick={() => pick(null)}>Leave this plate empty</Button>}
    </Sheet>)
}
export default PlateSheet
