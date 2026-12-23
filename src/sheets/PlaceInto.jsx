import { useMemo, useState } from 'react'
import { useApp } from '../store'
import { findPlaces, openNear, PLACES, rowOf } from '../places'
import { openState } from '../hours'
import { useNear } from '../near'
import { covers, visible } from '../feed'
import { isPractice } from '../practice/door'
import { Clips } from '../practice/Bar'
import { Sheet, FoodTile, SearchField, Icon } from '../ui'

// The + of a chat: which place? Saved ones first, then what is open around you. One tap sends it.
export default function PlaceInto({ sheet, onClose }) {
  const { spot, now, saves, feed, blocks, ensure, say, trip, demo } = useApp(), made = isPractice(sheet.chat?.id), [q, setQ] = useState(''), [busy, setBusy] = useState(''), near = useNear(1000, made ? null : true), cov = useMemo(() => covers(made ? demo.clips : visible(feed, blocks)), [feed, blocks]) // eslint-disable-line react-hooks/exhaustive-deps
  const rows = useMemo(() => { if (made) return Object.values(demo.places).filter(p => `${p.name} ${p.cuisine}`.toLowerCase().includes(q.trim().toLowerCase())).map(p => rowOf(p, spot, now)); if (q.trim()) return findPlaces(q, spot, now, visible(feed, blocks), { max: 12 }).hits; const l = [trip?.place, ...[...PLACES.values()].filter(p => !p.gone && p.id && saves[p.id])].filter(Boolean).map(p => rowOf(p, spot, now)).sort((a, b) => a.rank - b.rank), have = new Set(l.map(r => r.place.key)); return [...l, ...openNear(spot, now, 14).filter(r => !have.has(r.place.key))].slice(0, 16) }, [q, near.rows, saves, spot, now, feed]) // eslint-disable-line react-hooks/exhaustive-deps
  const send = async p => { if (busy) return; setBusy(p.key); try { const id = made ? p.id : await ensure(p); onClose(); sheet.onPick({ ...p, id }) } catch { say('No connection. Nothing was sent.'); setBusy('') } }
  return (
    <Sheet title="Send a place" onClose={onClose}><SearchField value={q} onChange={setQ} label="A place or a food" />
      {made && !q && <Clips clips={demo.clips} places={demo.places} onPick={c => { onClose(); sheet.onPick(demo.places[c.place_id], c.id) }} />}
      <ul className="mt-2 -mx-5 min-h-[260px]">{rows.map(({ place: p, leg }) => { const st = openState(p, now); return <li key={p.key}><button type="button" disabled={!!busy} onClick={() => send(p)} className="row-press w-full min-h-20 px-5 py-2 flex items-center gap-4 text-left"><FoodTile place={p} cover={cov[p.id]} size={60} /><span className="flex-1 min-w-0"><span className="block text-t4 font-bold line-clamp-2 [overflow-wrap:anywhere]">{p.name}</span><span className="block mt-0.5 text-cap font-semibold text-muted truncate">{[p.id && saves[p.id] ? 'Saved' : '', made ? `${p.cuisine}, made up place` : st.known ? st.label : 'Hours not listed', leg.real ? leg.text : ''].filter(Boolean).join(', ')}</span></span><span className="shrink-0 w-11 h-11 rounded-full bg-ink text-bg grid place-items-center" aria-hidden><Icon.Arrow size={18} className="-rotate-90" /></span></button></li> })}</ul>
      {!rows.length && <p className="-mt-60 text-body text-soft">{q ? `Nothing close by for \u201c${q.trim()}\u201d.` : near.state === 'busy' ? 'Looking around you.' : 'Nothing open close by.'}</p>}
    </Sheet>)
}
