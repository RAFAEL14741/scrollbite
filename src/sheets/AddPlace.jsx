import { useEffect, useRef, useState } from 'react'
import { useApp } from '../store'
import * as db from '../db'
import { metersTo, put } from '../places'
import { tick } from '../fx'
import { Sheet, Bite, Field, Chip, Icon } from '../ui'

const KINDS = [['food', 'Food'], ['cafes', 'Coffee or sweets'], ['bars', 'Bar']]
// A real place the map does not know yet. You are standing in it, so the phone's position is the place's position.
function AddPlaceSheet({ sheet, onClose }) {
  const { uid, findMe, touch, oops } = useApp(), [name, setName] = useState(''), [kind, setKind] = useState('food'), [street, setStreet] = useState(''), [busy, setBusy] = useState(false)
  const [err, setErr] = useState({}), here = useRef(true), tried = useRef(null) // tried = where a try that got no answer put it
  useEffect(() => { here.current = true; return () => { here.current = false } }, []) // closed: it stops
  const add = async () => {
    if (busy) return; if (name.trim().length < 2) { setErr({ name: 'Type the name on the sign.' }); return }
    setBusy(true); setErr({})
    try {
      const g = await findMe({ fresh: true }).catch(() => null)
      if (!here.current) return
      if (!g || g.accuracy > 100) { setErr({ all: 'Your phone is not sure where you are. Step outside or near a window and try again.' }); return }
      // The last try may have arrived although its answer got lost: then that row is the place, never a second one.
      const same = tried.current && (await db.getPlaces()).find(x => x.name.trim().toLowerCase() === name.trim().toLowerCase() && [g, tried.current].some(s => metersTo(s, x) < 50))
      if (!here.current) return; if (!same) tried.current = { lat: g.lat, lng: g.lng }
      const p = put(same || await db.addPlace(uid, { name: name.trim(), kind, cuisine: KINDS.find(k => k[0] === kind)[1], ...(street.trim() && { street: street.trim() }), lat: g.lat, lng: g.lng })); touch(); if (!here.current) return; onClose(); sheet.onAdd(p)
    } catch (e) { oops(e, 'The place was not added.') } finally { setBusy(false) }
  }
  return (
    <Sheet title="Add this place" cut="tomato" onClose={onClose}>
      <p className="human text-say3 text-soft">Only if you are standing in it.</p>
      <div className="mt-5 space-y-4"><Field label="Name on the sign" value={name} onChange={e => { setName(e.target.value); setErr({}) }} error={err.name} maxLength={80} autoCapitalize="words" /><Field label="Street (optional)" value={street} onChange={e => setStreet(e.target.value)} maxLength={80} autoCapitalize="words" /></div>
      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="What kind of place">{KINDS.map(([k, t]) => <Chip key={k} on={kind === k} onClick={() => { tick(); setKind(k) }}>{t}</Chip>)}</div>
      {err.all && <p role="alert" className="mt-4 text-ui font-semibold text-danger">{err.all}</p>}
      <Bite className="mt-6" busy={busy} icon={<Icon.Here />} onClick={add}>Add it and check in</Bite>
    </Sheet>)
}
export default AddPlaceSheet
