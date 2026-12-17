// Spin.jsx — "Pick for me" (owner: you builder). One plain suggestion, places new to you first, nearest first.
// No wheel, no game. setSheet({ type: 'pick' }) (old name 'spin' still works).
import { useState } from 'react'
import { useApp } from './store'
import { nearby, MILES } from './api'
import { Sheet, Button, StatusTag, OpenStatus, Thumb, Icon } from './ui'

export function pickOrder(checkins, friends) {
  const all = nearby({ checkins, friends })
  return [...all.filter(x => !x.visited && x.open), ...all.filter(x => !x.visited && !x.open), ...all.filter(x => x.visited)]
}

function PickSheet({ onClose }) {
  const { s, nav, openPlace } = useApp()
  const [list] = useState(() => pickOrder(s.checkins, s.friends))
  const [i, setI] = useState(0)
  const x = list[i % list.length], p = x.place
  return (
    <Sheet title="Pick for me" onClose={onClose}>
      <div className="rounded-lg bg-bg p-3 flex items-center gap-3" data-testid="pick-result" key={p.id}>
        <Thumb placeId={p.id} cls="w-16 h-16" round="rounded-md" />
        <div className="flex-1 min-w-0 fadein">
          <StatusTag visited={x.visited} size="sm" />
          <div className="display text-t4 mt-1 truncate" style={{ fontStretch: '112%' }}>{p.name}</div>
          <div className="text-cap text-soft">{p.cuisine} · {MILES[p.id]} mi · <OpenStatus placeId={p.id} short /></div>
        </div>
      </div>
      <div className="mt-3 flex gap-2">
        <Button className="flex-1" icon={<Icon.Go size={20} />} onClick={() => { onClose(); nav(`/go/${p.id}`) }}>Go there</Button>
        <Button variant="outline" onClick={() => setI(n => n + 1)} data-testid="pick-again">Another</Button>
      </div>
      <button onClick={() => { onClose(); openPlace(p.id) }} className="btn-tertiary w-full mt-1">See {p.name}</button>
    </Sheet>)
}

export const PICK_SHEETS = { pick: PickSheet, spin: PickSheet }
