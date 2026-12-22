// Skip.jsx — "What do you skip?" It can say something about faith or health, so it stays on this phone and is never sent.
import { useApp } from '../store'
import { useNear } from '../near'
import { openKind } from '../hours'
import { passes } from '../pick'
import { tick } from '../fx'
import { Sheet, Bite, Icon } from '../ui'
import '../pick.css'

const LIST = [['meat', 'Meat', 'vegetarian or vegan'], ['nothalal', 'Anything not halal', 'halal'], ['notkosher', 'Anything not kosher', 'kosher']]
export default function SkipSheet({ onClose }) {
  const { phone, setP, now } = useApp(), near = useNear(2600, true, 1.6), skip = phone.skip || []
  const flip = id => { tick(); setP('skip', o => ((o || []).includes(id) ? o.filter(x => x !== id) : [...(o || []), id])) }
  const food = near.rows.filter(r => r.place.kind !== 'bars' && !r.place.gone), left = food.filter(r => passes(r.place, skip)), open = left.filter(r => openKind(r.place, now) === 'open').length, words = LIST.filter(x => skip.includes(x[0])).map(x => x[2]).join(' and ')
  return (
    <Sheet title="What do you skip?" onClose={onClose}>
      <ul className="-mx-5">{LIST.map(([id, label]) => { const on = skip.includes(id); return (
        <li key={id}><button type="button" role="checkbox" aria-checked={on} onClick={() => flip(id)} className="row-press w-full min-h-[60px] px-5 flex items-center gap-4 text-left text-[17px] leading-6 font-bold"><span className="flex-1 min-w-0">{label}</span><span aria-hidden className="skip-box" data-on={on || undefined}>{on && <Icon.Check size={18} className="check-pop" />}</span></button></li>) })}</ul>
      <p className="mt-3 text-ui font-semibold" role="status" data-testid="skip-count">{!skip.length ? 'Nothing skipped. Pick shows every place.' : near.state === 'busy' && !food.length ? 'Looking near you.' : left.length ? `${left.length < 6 ? 'Only ' : ''}${left.length} ${left.length === 1 ? 'place' : 'places'} near you ${left.length === 1 ? 'says' : 'say'} ${words}${open ? `, ${open} open now` : ''}.` : `No place near you says ${words}.`}</p>
      <p className="mt-1 text-ui text-soft">{skip.length ? 'We only count a place when its name or the map says so. Ask them before you order. ' : ''}Stays on this phone.</p>
      <Bite className="mt-5" icon={<Icon.Check />} onClick={onClose}>Done</Bite>
    </Sheet>)
}
