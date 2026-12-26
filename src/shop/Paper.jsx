// Paper.jsx — the card for the table and the sticker for the door: a preview that is the real picture, print it or save it. Used by the shop (Month, Team) and by
// Rafael's desk. <Paper place page getCode={label => Promise<{ ok, value }>} onClose />
import { useEffect, useRef, useState } from 'react'
import { useApp } from '../store'
import { appBase } from '../router'
import { isPractice } from '../demo'
import { shopCard } from '../db/month'
import { Bite, Button, Dots, Segmented, Sheet } from '../ui'
import { drawCard, drawSticker, printPicture, savePicture } from './print'

export const cardUrl = code => `${location.origin}${appBase()}/at#${code}`
const KINDS = { card: { label: 'Table', draw: drawCard, mm: [105, 148], file: 'table-card', name: 'Table card' }, door: { label: 'Door', draw: drawSticker, mm: [100, 100], file: 'door-sticker', name: 'Door sticker' } }
export default function Paper({ place, page, onClose }) {
  const { say } = useApp(), c = useRef(null), [kind, setKind] = useState('card'), [st, setSt] = useState('busy'), [busy, setBusy] = useState(''), k = KINDS[kind], codes = useRef({})
  useEffect(() => { let on = true; setSt('busy'); (async () => { const r = codes.current[kind] ? { ok: true, value: codes.current[kind] } : await shopCard(place, k.label); if (!r.ok) { if (on) setSt(r.say); return } codes.current[kind] = r.value; const off = document.createElement('canvas'); await k.draw(off, { place, page, url: cardUrl(r.value), practice: isPractice(place) }); if (!on || !c.current) return; c.current.width = off.width; c.current.height = off.height; c.current.getContext('2d').drawImage(off, 0, 0); c.current.dataset.url = cardUrl(r.value); setSt('ok') })().catch(() => on && setSt('The picture could not be made. Try again.')); return () => { on = false } }, [kind]) // eslint-disable-line react-hooks/exhaustive-deps
  const go = async (w, f) => { setBusy(w); try { const r = await f(); if (r === 'saved') say('It is in your downloads') } catch { say('That did not work. Try the other button.') } finally { setBusy('') } }
  return (
    <Sheet title="For your table and door" onClose={onClose}>
      <Segmented label="Which one" options={Object.entries(KINDS).map(([id, x]) => [id, x.name])} value={kind} onChange={setKind} />
      <div className="pp-view" data-kind={kind} data-testid="paper" data-state={st}><canvas ref={c} role="img" aria-label={`${k.name} with a code for ${place.name}`} />{st !== 'ok' && <span className="absolute inset-0 grid place-items-center text-ui font-semibold text-center px-6">{st === 'busy' ? <Dots /> : st}</span>}</div>
      {isPractice(place) && <p className="mt-3 text-ui font-semibold">Practice. This shop is only on this phone, so the code shows nothing of it on another one.</p>}
      <p className="mt-3 text-ui text-soft">{kind === 'card' ? 'One page of A6, 105 by 148 mm. It opens your dishes, not an order.' : '100 by 100 mm. Put it at the height of the eyes.'} The code stays the same, so you can print it again.</p>
      <Bite className="mt-4" disabled={st !== 'ok'} busy={busy === 'print'} onClick={() => go('print', () => printPicture(c.current, k.mm))}>Print it</Bite>
      <Button full variant="outline" className="mt-3" disabled={st !== 'ok'} busy={busy === 'save'} onClick={() => go('save', () => savePicture(c.current, `scrollbite-${k.file}.png`))}>Save the picture</Button>
    </Sheet>)
}
