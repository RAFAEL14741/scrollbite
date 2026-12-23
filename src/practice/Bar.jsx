// practice/Bar.jsx — the few things only the practice chat has: the bar under its header (ask everybody, start over) and the clips in its + sheet.
import { useApp } from '../store'
import { coverUrl } from '../feed'
import { byDbId } from '../places'
import { openPlan } from '../db/plans'
import { tick } from '../fx'
import { act } from './door'
import { Button, Icon } from '../ui'
import '../pchat.css'

const MORE = ['demo-tacos', 'demo-noodles', 'demo-burger']
/** plan = { token, state, name } or null. all = the messages, for the places you two talked about. onAgain = the thread forgets what it was showing. */
export function Bar({ plan, all, onAgain }) {
  const { nav, setSheet, say } = useApp()
  const ask = () => { if (plan) { openPlan(plan.token, nav); return } const l = [...new Set([...all.map(m => m.place_id).filter(Boolean).reverse().slice(0, 3), ...MORE])].slice(0, 3).map(byDbId).filter(Boolean); setSheet({ type: 'share', what: 'ask', practice: true, places: l }) }
  const again = async () => { tick(); onAgain(); const r = await act('startOver'); say(r.ok ? 'From the beginning' : 'That did not work. Try again.') }
  return (
    <div className="pchat-bar"><button type="button" className="pchat-ask" onClick={ask} data-testid="practice-plan"><span className="min-w-0"><span className="block text-mini font-bold">{!plan ? 'Ask all three' : plan.name ? 'It\u2019s settled' : plan.state === 'open' ? 'Still voting' : 'No place yet'}</span><span className="display name block truncate">{plan?.name || 'Where are we eating?'}</span></span><Icon.ChevronRight size={20} className="shrink-0" /></button>
      <Button variant="text" className="shrink-0" onClick={again}>Start over</Button></div>)
}
/** Demo clips side by side, one tap sends it. One for each place, so the row stays short. */
export function Clips({ clips, places, onPick }) {
  const one = [...new Map(clips.filter(c => coverUrl(c) && places[c.place_id]).map(c => [c.place_id, c]).reverse()).values()].reverse()
  return <><p className="human text-say3 mt-4">A clip</p><ul className="pchat-clips" aria-label="Demo clips">{one.map(c => <li key={c.id}><button type="button" onClick={() => onPick(c)} aria-label={`Send the clip ${c.dish}, ${places[c.place_id].name}`}><img src={coverUrl(c)} alt="" draggable={false} /><span className="block mt-1.5 text-mini font-bold line-clamp-2">{c.dish}</span></button></li>)}</ul><p className="human text-say3 mt-3">Or a place</p></>
}
