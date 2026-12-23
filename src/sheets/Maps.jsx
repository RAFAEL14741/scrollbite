// sheets/Maps.jsx — "Open in Maps": the way there in another app. The one you took last time is the big button, the others are under it.
// Real links, not window.open: only a tapped link opens the app that is installed (else its web page).
import { useState } from 'react'
import { useApp } from '../store'
import { mapsApp, mapsUrl, onApple } from '../places'
import { Sheet, Bite, Button, Icon } from '../ui'

const NAMES = { google: 'Google Maps', apple: 'Apple Maps', waze: 'Waze' }
/** sheet = { place, mode, more: for the trip (leaveFor), onLeave: called when they go } */
export default function Maps({ sheet, onClose }) {
  const { leaveFor } = useApp(), { place: p, mode = 'walk', more, onLeave } = sheet, [first] = useState(() => mapsApp(mode)), rest = ['google', 'apple', 'waze'].filter(k => k !== first && (k !== 'apple' || onApple()))
  const link = k => { const by = k === 'waze' ? 'drive' : mode; return { href: mapsUrl(p, by, k), onClick: () => { mapsApp(by, k); leaveFor(p, { ...more, mode: by }); onLeave?.(); setTimeout(onClose, 250) } } }
  return (
    <Sheet title="Open in" onClose={onClose}>
      <p className="text-body">{p.name}, {mode === 'walk' ? 'on foot' : 'by car'}. It opens the app, or its web page if you don&#8217;t have it.</p>
      <Bite className="mt-5" icon={<Icon.External />} {...link(first)}>{NAMES[first]}</Bite>
      <div className="mt-2.5 flex flex-col gap-2.5">{rest.map(k => <Button key={k} full variant="outline" aria-label={k === 'waze' && mode === 'walk' ? 'Waze, by car only' : undefined} {...link(k)}>{NAMES[k]}{k === 'waze' && mode === 'walk' && <span className="font-medium text-soft">by car only</span>}</Button>)}</div>
      <p className="mt-4 text-cap font-medium text-soft">Come back here when you&#8217;re at the door, to check in.</p>
    </Sheet>)
}
