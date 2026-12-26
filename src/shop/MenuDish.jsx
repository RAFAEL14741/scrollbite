// MenuDish.jsx — one dish, written on its own card: the photo, the name in the letters of the menu, the price. Shows on the page as soon as it is saved.
import { useRef, useState } from 'react'
import { useApp } from '../store'
import { orderDishes, saveDish, savePhoto, setDish } from '../db/shops'
import { fitName, useFrame } from '../fit'
import { success, tick } from '../fx'
import { Bite, Button, Chip, Icon, Sheet } from '../ui'
import { Bin } from '../sheets/parts'
import { wear } from '../quiet/state'
import { shopTone } from './Hero'
import Pop from './Pop'
import { Crop, openPhoto, Snap } from './crop'
import { Stock } from './Practice'
import { pic, sent } from './PageParts'
import { Left } from './PageTrays'
import { Pics } from './icons'
import { fromCents, noEmoji, toCents, wordProblem } from './words'

function Form({ place, page, dish, close, onSaved, quiet }) {
  const { say } = useApp(), [f, setF] = useState(() => ({ name: dish?.name || '', price: fromCents(dish?.cents), varies: !!dish?.price_varies, words: dish?.words || '', section: dish?.section || '' })), [photo, setPhoto] = useState(null), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [sec, setSec] = useState(false), crop = useRef(null), price = useRef(null), W = Math.min(useFrame(), 480)
  const up = p => { setF(o => ({ ...o, ...p })); setErr('') }, cents = toCents(f.price), sections = [...new Set((page.dishes || []).map(d => d.section).filter(Boolean))], path = dish?.photo_path, all = page.dishes || [], spot = dish ? Math.max(0, all.findIndex(d => d.id === dish.id)) : all.length
  // The page does not say where a dish stands: after saving one, the list is put back in the order it had, and a new one goes to the end.
  const stay = d => (dish.sort == null ? orderDishes(place.id, all.map(x => (x.id === dish.id ? d : x))) : null)
  const take = async file => { try { setPhoto(await openPhoto(file)); setErr('') } catch (e) { setErr(e.message) } }
  const save = async () => {
    if (busy) return; const wrong = !f.name.trim() ? 'What is it called?' : Number.isNaN(cents) ? 'Write the price like 14 or 14.50.' : wordProblem(f.name) || wordProblem(f.words) || wordProblem(f.section); if (wrong) { setErr(wrong); return }
    setBusy(true); setErr(''); let photo_path = path
    try {
      if (photo) { const b = await crop.current.blob(1080, 1350), r = await savePhoto(place.id, b.big, b.small); if (!r.ok) { setErr(r.say); return } sent.set(r.value, URL.createObjectURL(b.big)); photo_path = r.value }
      const d = { id: dish?.id, name: f.name.trim(), cents, price_varies: f.varies, words: f.words.trim(), section: f.section.trim(), photo_path, sort: dish?.sort ?? spot }, r = await saveDish(place.id, d); if (!r.ok) { setErr(/30 dishes/.test(r.say) ? 'Thirty dishes is the most. Take one off first.' : r.say); return }
      if (dish) await stay(d); else if (all.length && all[0].sort == null) await orderDishes(place.id, [...all, { ...d, id: r.value }], false); success(); await onSaved?.(); if (!quiet) say(dish ? 'Saved' : `${f.name.trim()} is on your menu`); close()
    } catch (e) { setErr(e.message || 'Not saved. Tap again.') } finally { setBusy(false) }
  }
  const off = async () => { const r = await setDish(dish.id, 'remove'); if (!r.ok) { setErr(r.say); return } await onSaved?.(); close(); say(`${dish.name} is off the menu`, async () => { const x = await saveDish(place.id, { ...dish, id: null, sort: dish.sort ?? spot }); if (x.ok) await stay({ ...dish, id: x.value }); await onSaved?.(); say(x.ok ? `${dish.name} is back` : x.say) }) }
  return (
    <Sheet title={dish ? 'Change it' : 'A new dish'} onClose={close}><div style={wear(shopTone(place, page))}>
      <Snap onFile={take} busy={busy}>{({ take: cam, pick }) => <>
        <div className="dcard on-food" data-testid="dish-form">
          <div className="dcard-pic">{photo ? <Crop ref={crop} photo={photo} /> : path ? <img src={pic(path)} alt="" /> : <button type="button" className="dcard-empty" onClick={cam}><Icon.Camera size={32} /><span>Take its photo</span></button>}</div>
          <div className="dcard-in">
            <textarea rows={1} aria-label="What is it called?" value={f.name} onChange={e => up({ name: noEmoji(e.target.value.replace(/\n/g, ' ')) })} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); price.current?.focus() } }} maxLength={40} placeholder="What is it called?" autoComplete="off" autoCapitalize="sentences" enterKeyHint="next" className="dcard-name display" style={{ '--n': `${Math.max(22, fitName(f.name || 'What is it called?', W - 40 - 178, 32, 3))}px` }} />
            <label className="dcard-price"><span aria-hidden>$</span><input ref={price} aria-label="How much?" inputMode="decimal" value={f.price} onChange={e => up({ price: e.target.value })} placeholder="0" maxLength={7} autoComplete="off" size={Math.max(2, f.price.length + 1)} /></label>
            <textarea rows={2} aria-label="A few words" value={f.words} onChange={e => up({ words: noEmoji(e.target.value.replace(/\n/g, ' ')) })} maxLength={80} placeholder="A few words, if it needs them" className="dcard-words" />
          </div>
        </div>
        <div className="dcard-tools">{(photo || path) && <button type="button" className="chip" onClick={cam}><Icon.Camera size={18} />Again</button>}<button type="button" className="chip" onClick={pick}><Pics size={18} />{photo || path ? 'Another one' : 'Pick a photo'}</button>{f.words.length > 60 && <span className="ml-auto self-center"><Left n={f.words.length} max={80} /></span>}</div></>}</Snap>
      <Stock place={place} onFile={take} />
      {photo?.warn && <p className="mt-3 text-ui font-semibold">{photo.warn}</p>}{photo && !photo.warn && <p className="mt-3 text-ui font-medium text-soft">Drag the photo to move it, pinch to come closer.</p>}
      {err && <p role="alert" className="mt-3 text-ui font-semibold text-danger">{err}</p>}
      <div className="mt-4 -mx-5 px-5 flex gap-2 overflow-x-auto hide-scroll"><Chip on={f.varies} onClick={() => { tick(); up({ varies: !f.varies }) }}>Price changes</Chip>{sections.map(s => <Chip key={s} on={f.section === s} onClick={() => { tick(); up({ section: f.section === s ? '' : s }) }}>{s}</Chip>)}{sections.length < 6 && !sec && <button type="button" className="chip" onClick={() => setSec(true)}><Icon.Plus size={14} />Group</button>}</div>
      {sec && <input autoFocus aria-label="Group on the menu" placeholder="Pies, soups, drinks" maxLength={18} value={f.section} onChange={e => up({ section: e.target.value })} className="field w-full px-4 mt-3 outline-none fade-up" />}
      <Bite className="mt-5" busy={busy} icon={<Icon.Check />} onClick={save}>{dish ? 'Save' : 'Add it'}</Bite>
      {dish && <div className="mt-2 flex flex-wrap justify-between gap-x-5"><Button variant="text" onClick={async () => { const r = await setDish(dish.id, dish.off ? 'on' : 'off'); if (!r.ok) { setErr(r.say); return } await onSaved?.(); say(dish.off ? `${dish.name} is on again` : `${dish.name} is sold out until tomorrow`); close() }}>{dish.off ? 'It\u2019s back' : 'Sold out today'}</Button><Button variant="danger" onClick={off}><Bin size={20} className="mr-2" />Take it off the menu</Button></div>}
    </div></Sheet>)
}
/** dish = null: a new one. quiet = no word when it worked, the page behind shows it. onSaved is waited for, so the page behind is right when the sheet goes. */
export const DishForm = ({ onClose, ...p }) => <Pop onClose={onClose}>{close => <Form {...p} close={close} />}</Pop>
