// Special.jsx — today's special: one line or one photo, until when. It ends by itself. No countdown, no percent off.
import { useMemo, useRef, useState } from 'react'
import { useApp } from '../store'
import { setSpecial } from '../db/month'
import { savePhoto, shopFile } from '../db/shops'
import { success } from '../fx'
import { Bite, Button, Chip, Dots, Icon, Sheet } from '../ui'
import { at, halfHours, MIN, shrinkPhoto } from './parts'
import { Stock } from './Practice'

const cents = s => { const n = parseFloat(String(s).replace(',', '.').replace(/[^\d.]/g, '')); return Number.isFinite(n) && n > 0 && n <= 1000 ? Math.round(n * 100) : null }
export default function Special({ t, place, page, onClose, onDone }) {
  const { say } = useApp(), old = t.special, last = t.last_special, pick = useRef(null)
  const ends = useMemo(() => { const c = t.closes && Date.parse(t.closes) - Date.now() > 20 * MIN ? Date.parse(t.closes) : 0, l = halfHours(c || Date.now() + 5 * 60 * MIN, 50, 12).filter(x => new Date(x).getMinutes() === 0).slice(0, 4); return c ? [...l.filter(x => c - x > 20 * MIN), c] : l }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const [f, setF] = useState({ title: old?.title || '', price: old?.cents ? String(old.cents / 100) : '', photo: old?.photo_path || null, dish: old?.dish_id || null, ends: old ? Date.parse(old.ends_at) : ends.at(-1) }), [pic, setPic] = useState(null), [busy, setBusy] = useState(''), [bad, setBad] = useState('')
  const put = x => { setF(o => ({ ...o, ...x })); setBad('') }, closes = t.closes && Date.parse(t.closes), list = [...new Set([...ends, f.ends])].sort((a, b) => (b === closes) - (a === closes) || a - b)
  const again = s => put({ title: s.title, price: s.cents ? String(s.cents / 100) : '', photo: s.photo_path || null, dish: s.dish_id || null })
  const photo = async file => { if (!file) return; setBusy('photo'); try { const x = await shrinkPhoto(file); setPic({ ...x, url: URL.createObjectURL(x.big) }); setBad('') } catch { setBad('This phone cannot read that picture. Take a new one.') } finally { setBusy('') } }
  const save = async () => {
    if (busy) return; const title = f.title.trim() || (pic || f.photo ? 'Today\u2019s special' : ''); if (!title) { setBad('Write what it is, or take a photo.'); return }
    setBusy('save'); let path = f.photo; if (pic) { const r = await savePhoto(place.id, pic.big, pic.tiny); if (!r.ok) { setBad(r.say); setBusy(''); return } path = r.value }
    const r = await setSpecial(place, { title, ends: f.ends, cents: cents(f.price), photo: path, dish: f.dish }); if (!r.ok) { setBad(r.say); setBusy(''); return }
    await onDone(); success(); say(`Up until ${at(f.ends)}`); onClose()
  }
  const gone = async () => { setBusy('gone'); const r = await setSpecial(place, null); if (r.ok) { await onDone(); say('It is gone'); onClose() } else { setBad(r.say); setBusy('') } }
  const src = pic?.url || (f.photo && shopFile(f.photo)), dishes = (page?.dishes || []).filter(d => !d.off).slice(0, 12)
  return (
    <Sheet title="Today&#8217;s special" onClose={onClose}>
      <div className="flex gap-3 items-stretch">
        <label className="flex-1 min-w-0"><span className="sr-only">What is it?</span><textarea rows={2} value={f.title} maxLength={40} onChange={e => put({ title: e.target.value.replace(/\n/g, ' ') })} placeholder="Oxtail pizza" className="sp-what field display" /></label>
        <button type="button" className="spe-pic" onClick={() => pick.current.click()} aria-label={src ? 'Another photo' : 'Add a photo'}>{busy === 'photo' ? <Dots /> : src ? <img src={src} alt="" /> : <><Icon.Camera size={28} /><span>Photo</span></>}</button>
        <input ref={pick} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-hidden onChange={e => { const file = e.target.files?.[0]; e.target.value = ''; photo(file) }} />
      </div>
      {src && <Button variant="text" onClick={() => { setPic(null); put({ photo: null }) }}>Without a photo</Button>}
      {!src && <Stock place={place} onFile={photo} />}
      {!old && !f.title && (last || dishes.length > 0) && <div className="sp-chips">{last && <Chip onClick={() => again(last)}>Same as last time: {last.title}</Chip>}{dishes.filter(d => d.name !== last?.title).map(d => <Chip key={d.id} onClick={() => again({ title: d.name, cents: d.cents, photo_path: d.photo_path, dish_id: d.id })}>{d.name}</Chip>)}</div>}
      <p className="eyebrow mt-5">Until</p>
      <div className="sp-chips !mt-2">{list.map(x => <Chip key={x} on={x === f.ends} onClick={() => put({ ends: x })}>{x === closes ? `We close, ${at(x)}` : at(x)}</Chip>)}</div>
      <label className="mt-4 flex items-center gap-3"><span className="text-ui font-bold flex-1">Price, if you want</span><span className="field flex items-center w-[120px] px-4"><span className="font-bold mr-1">$</span><input value={f.price} inputMode="decimal" maxLength={7} aria-label="Price in dollars" onChange={e => put({ price: e.target.value })} className="w-full min-w-0 bg-transparent outline-none h-12" /></span></label>
      {bad && <p role="alert" className="mt-3 text-ui font-semibold text-danger">{bad}</p>}
      <Bite className="mt-5" busy={busy === 'save'} icon={<Icon.Check />} onClick={save}>{old ? 'Change it' : 'Put it up'}</Bite>
      {old ? <Button full variant="outline" className="mt-3" busy={busy === 'gone'} onClick={gone}>It is gone</Button> : <p className="mt-3 text-cap font-medium text-soft">On your page and as one line in the app. It does not move you up.</p>}
    </Sheet>)
}
