import { useRef, useState } from 'react'
import { Check, Minus, Plus } from 'lucide-react'
import { useApp } from './store'
import { item, byId } from './api'
import { Sheet } from './Sheets'
import { Thumb } from './ui'
import { buzz } from './fx'
import { Roll } from './motion'
import { optsFor, defaultSel, missingGroup, unitPrice, keyOf, money } from './options'

// Bottom sheet for a dish's choices. Live price on the button; a required group with nothing picked blocks it.
export default function OptionsSheet({ sheet, onClose }) {
  const { s, addToCart } = useApp()
  const it = item(sheet.placeId, sheet.itemId), r = byId[sheet.placeId]
  const edit = sheet.editKey ? s.cart.find(c => c.placeId === sheet.placeId && (c.key || c.itemId) === sheet.editKey) : null
  const [sel, setSel] = useState(edit?.sel || defaultSel(it.id))
  const [qty, setQty] = useState(edit?.qty || 1)
  const [note, setNote] = useState(edit?.note || '')
  const [shake, setShake] = useState('')
  const refs = useRef({})
  const groups = optsFor(it.id)
  const miss = missingGroup(it.id, sel)
  const total = unitPrice(it.id, it.price, sel) * qty

  const pick = (g, ch) => setSel(o => {
    const cur = o[g.id] || []
    if (g.type === 'single') return { ...o, [g.id]: cur[0] === ch.id && g.min === 0 ? [] : [ch.id] }
    if (cur.includes(ch.id)) return { ...o, [g.id]: cur.filter(x => x !== ch.id) }
    if (cur.length >= g.max) return o
    return { ...o, [g.id]: [...cur, ch.id] }
  })
  const add = () => {
    if (miss) { refs.current[miss.id]?.scrollIntoView({ block: 'center', behavior: 'smooth' }); setShake(miss.id); buzz(12); setTimeout(() => setShake(''), 500); return }
    addToCart(sheet.placeId, it, { sel, qty, note, replaceKey: sheet.editKey })
    onClose()
  }
  const delta = ch => ch.delta ? (ch.delta > 0 ? `+${money(ch.delta)}` : `−${money(-ch.delta)}`) : ''

  return (
    <Sheet title={it.name} onClose={onClose}>
      <div className="flex gap-3 items-center">
        <Thumb placeId={sheet.placeId} itemId={it.id} cls="w-24 h-24" round="rounded-md" />
        <div className="min-w-0">
          <div className="text-cap text-muted">{r.name}</div>
          <div className="text-ui text-muted mt-0.5 line-clamp-2">{it.desc}</div>
          <div className="display text-[22px] mt-1 tabular-nums">{money(it.price)}</div>
        </div>
      </div>

      <div className="mt-4 space-y-3" data-testid="option-groups">
        {groups.map(g => {
          const have = sel[g.id] || [], done = have.length >= g.min
          return (
            <section key={g.id} ref={el => { refs.current[g.id] = el }} className={`rounded-md bg-raised card-shadow p-4 ${shake === g.id ? 'shake' : ''}`} data-group={g.id}>
              <div className="flex items-center justify-between gap-2">
                <div><h4 className="display text-[17px]">{g.title}</h4><div className="text-cap text-muted">{g.sub || (g.type === 'remove' ? 'Tap to leave out' : g.max === 1 ? (g.min ? 'Pick 1' : 'Optional') : `Up to ${g.max}`)}</div></div>
                {g.min > 0 && (done
                  ? <span className="h-7 w-7 rounded-full bg-leaf text-white grid place-items-center"><Check size={15} strokeWidth={3} aria-label="done" /></span>
                  : <span className="h-7 px-3 rounded-full bg-accent text-white text-mini font-bold grid place-items-center">REQUIRED</span>)}
              </div>
              <div className={g.type === 'remove' ? 'mt-3 flex flex-wrap gap-2' : 'mt-2 divide-y divide-line'}>
                {g.choices.map(ch => {
                  const on = have.includes(ch.id)
                  if (g.type === 'remove') return (
                    <button key={ch.id} onClick={() => pick(g, ch)} aria-pressed={on} className={`h-10 px-4 rounded-full text-ui font-semibold ${on ? 'bg-ink text-white line-through' : 'bg-surface'}`}>{ch.label}</button>)
                  return (
                    <button key={ch.id} onClick={() => pick(g, ch)} role={g.type === 'single' ? 'radio' : 'checkbox'} aria-checked={on} className="w-full min-h-12 flex items-center gap-3 text-left">
                      <span className={`w-6 h-6 shrink-0 grid place-items-center border-2 ${g.type === 'single' ? 'rounded-full' : 'rounded-[8px]'} ${on ? 'bg-accent border-accent text-white' : 'border-ink/25'}`}>{on && <Check size={14} strokeWidth={3.2} />}</span>
                      <span className="flex-1 text-ui font-semibold">{ch.label}</span>
                      <span className="text-cap text-muted tabular-nums">{delta(ch)}</span>
                    </button>)
                })}
              </div>
            </section>)
        })}
        <section className="rounded-md bg-raised card-shadow p-4">
          <h4 className="display text-[17px]">Note for the kitchen</h4>
          <textarea value={note} onChange={e => setNote(e.target.value.slice(0, 140))} rows={2} placeholder="Allergies or anything else (140 characters)" aria-label="note for the kitchen" className="mt-2 w-full rounded-sm bg-surface p-3 text-ui outline-none resize-none" />
        </section>
      </div>

      <div className="sticky bottom-0 -mx-5 mt-4 px-5 pt-3 pb-1 bg-bg flex items-center gap-3 border-t border-line">
        <div className="flex items-center gap-1 rounded-full bg-raised card-shadow p-1">
          <button aria-label="less" data-fx="minus" onClick={() => setQty(q => Math.max(1, q - 1))} className="w-10 h-10 rounded-full grid place-items-center"><Minus size={17} /></button>
          <b className="w-6 text-center tabular-nums" aria-live="polite"><Roll v={qty} /></b>
          <button aria-label="more" data-fx="plus" onClick={() => setQty(q => Math.min(20, q + 1))} className="w-10 h-10 rounded-full grid place-items-center"><Plus size={17} /></button>
        </div>
        <button onClick={add} data-testid="options-add" className={`btn flex-1 !justify-between ${miss ? 'btn-secondary' : 'btn-primary'}`}>
          <span>{miss ? `Choose ${miss.title.toLowerCase()}` : edit ? 'Update' : 'Add'}</span><span className="tabular-nums"><Roll v={money(total)} /></span>
        </button>
      </div>
    </Sheet>)
}

export { keyOf }
