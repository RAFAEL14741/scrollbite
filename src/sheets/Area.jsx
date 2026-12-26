import { useEffect, useRef } from 'react'
import { useApp } from '../store'
import { AREAS } from '../places'
import { tick } from '../fx'
import { outside } from '../inapp'
import { Sheet, Bite, Icon } from '../ui'

// Where you eat: your location, or a neighborhood. By part of the city, so a name is found without reading all of them.
const PARTS = [['Northeast', ['Mayfair', 'Tacony', 'Holmesburg', 'Rhawnhurst', 'Lawncrest', 'Frankford']], ['Along the river and downtown', ['Fishtown', 'Northern Liberties', 'Center City', 'South Philly', 'University City']], ['Northwest', ['Germantown', 'Manayunk']]]
const known = new Set(PARTS.flatMap(p => p[1])), rest = Object.keys(AREAS).filter(a => !known.has(a)), ALL = [...PARTS.map(([t, l]) => [t, l.filter(a => AREAS[a])]), ...(rest.length ? [['More', rest]] : [])]
function AreaSheet({ onClose }) {
  const { phone, setP, spot, findMe, gpsState, oops, setSheet } = useApp(), alive = useRef(false), timer = useRef(0)
  useEffect(() => { alive.current = true; return () => { alive.current = false; clearTimeout(timer.current) } }, []) // a slow fix never closes the sheet you opened after this one
  const locate = () => { if (!outside(setSheet, 'use your location')) findMe().then(() => { if (alive.current) onClose() }, e => oops(e, e.message)) }
  return (
    <Sheet title="Where are you eating?" onClose={onClose}>
      {spot.real ? <p className="flex items-center gap-3 text-t4 font-bold"><span aria-hidden className="w-11 h-11 rounded-full bg-[#2F6BFF] text-white grid place-items-center shrink-0"><Icon.Locate size={22} /></span>Using where you are</p> : <Bite busy={gpsState === 'busy'} icon={<Icon.Locate />} onClick={locate}>Use my location</Bite>}
      <p className="mt-6 human text-say3 text-soft">{spot.real ? 'When your location is off:' : 'Or start from a neighborhood:'}</p>
      {ALL.map(([t, l]) => <section key={t} className="mt-4"><h4 className="text-cap font-semibold text-muted">{t}</h4><div className="q-areas" role="group" aria-label={t}>{l.map(a => <button key={a} type="button" aria-pressed={phone.area === a} onClick={() => { tick(); setP('area', a); if (!spot.real) { clearTimeout(timer.current); timer.current = setTimeout(onClose, 160) } }}><span>{a}</span>{phone.area === a && <Icon.Check size={16} />}</button>)}</div></section>)}
    </Sheet>)
}
export default AreaSheet
