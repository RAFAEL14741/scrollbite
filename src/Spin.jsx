// Spin.jsx — "Pick for me" (owner: you builder). One plain suggestion: places new to you first (open ones, nearest first), then the rest.
// No wheel, no game. "Another one" swaps the card. setSheet({ type: 'pick' }) (the old name 'spin' still works).
import { useState } from 'react'
import { useApp } from './store'
import { nearby, MILES } from './api'
import { Sheet, Button, StatusTag, OpenStatus, Thumb, PlaceName, DealLine, Icon } from './ui'

export function pickOrder(checkins, friends, radius) {
  const all = nearby({ checkins, friends, radius })
  return [...all.filter(x => !x.visited && x.open), ...all.filter(x => !x.visited && !x.open), ...all.filter(x => x.visited)]
}

function PickSheet({ onClose }) {
  const { s, nav, openPlace } = useApp()
  const [list] = useState(() => pickOrder(s.checkins, s.friends, s.radius))
  const [i, setI] = useState(0)
  if (!list.length) return <Sheet title="Pick for me" onClose={onClose}><p className="text-ui text-soft">No places near you yet. Try another area in Settings.</p></Sheet>
  const x = list[i % list.length], p = x.place
  return (
    <Sheet title="Pick for me" onClose={onClose}>
      <p className="text-ui text-soft">{i === 0 && !x.visited ? 'A place near you that is new to you.' : x.visited ? 'You have been here. Another one is one tap away.' : 'Another place near you that is new to you.'}</p>
      <div className="mt-3 rounded-lg bg-bg overflow-hidden fadein" data-testid="pick-result" key={p.id}>
        <div className="aspect-[16/9] relative"><Thumb placeId={p.id} cls="w-full h-full" round="" /><div className="absolute left-2.5 top-2.5"><StatusTag visited={x.visited} /></div></div>
        <div className="p-3.5">
          <PlaceName place={p} as="h3" size="md" className="line-clamp-2 !text-[22px] !leading-[28px]" />
          <div className="text-cap text-soft mt-1.5">{p.cuisine} · {MILES[p.id]} mi · <OpenStatus placeId={p.id} short /></div>
          {!x.visited && p.firstVisit && <DealLine place={p} className="mt-2.5 !text-[13px]" />}
        </div>
      </div>
      <div className="mt-3 flex gap-2.5">
        <Button className="flex-1" icon={<Icon.Go size={20} />} onClick={() => { onClose(); nav(`/go/${p.id}`) }}>Go there</Button>
        {list.length > 1 && <Button variant="outline" onClick={() => setI(n => n + 1)} data-testid="pick-again">Another one</Button>}
      </div>
      <button onClick={() => { onClose(); openPlace(p.id) }} className="btn-tertiary w-full mt-1">See the place page</button>
    </Sheet>)
}

export const PICK_SHEETS = { pick: PickSheet, spin: PickSheet }
