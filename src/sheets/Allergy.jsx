// Allergy.jsx — "Allergy?" anywhere in the app ends here, and here it always goes to a person. We never answer it, we never keep what somebody types.
// setSheet({ type: 'allergy', place }), or inside a page: <Pop onClose={..}>{close => <Allergy sheet={{ place, phone }} onClose={close} />}</Pop>
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Sheet, Bite, Button, Icon, IconButton } from '../ui'
import { PhoneGlyph } from '../shop/PageFind'
import '../shop-page.css'

/** Held up at the counter: big, dark on light, nothing else on the screen. */
function Counter({ onClose }) {
  const [what, setWhat] = useState(''), x = useRef(null), box = useRef(null), shut = useRef(onClose); shut.current = onClose
  useEffect(() => { x.current?.querySelector('button')?.focus({ preventScroll: true }) }, []) // once: the app draws again every 30 seconds, and that must not take the keyboard away
  useEffect(() => { const f = e => { if (e.key === 'Escape') { e.stopPropagation(); shut.current() } }; addEventListener('keydown', f, true); return () => removeEventListener('keydown', f, true) }, [])
  // The field is as tall as its text: a list that is cut off at the counter is dangerous.
  useLayoutEffect(() => {
    const grow = () => { const el = box.current, card = el?.closest('.allergy-card'); if (!el) return; const y = card.scrollTop; el.style.height = 'auto'; el.style.height = `${el.scrollHeight + 3}px`; card.scrollTop = y } // 3 = its line below
    grow(); addEventListener('resize', grow); return () => removeEventListener('resize', grow)
  }, [what])
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Show this at the counter" className="allergy-card" data-testid="allergy-card" onClick={e => e.stopPropagation()}>
      <div ref={x} className="flex justify-end"><IconButton label="Close" onClick={onClose}><Icon.Close size={22} /></IconButton></div>
      <div className="flex-1 shrink-0 flex flex-col justify-center gap-6 py-4">
        <h2 className="display text-[clamp(44px,15vw,72px)] leading-[1.04]">I have a food allergy</h2>
        <label className="block"><span className="block text-t4 font-bold">I cannot eat</span><textarea ref={box} value={what} onChange={e => setWhat(e.target.value)} rows={2} maxLength={80} placeholder="peanuts, sesame" autoComplete="off" className="allergy-what" /></label>
        <p className="text-[24px] leading-[31px] font-semibold">Please tell the kitchen. Can you make this safely for me?</p>
      </div>
      <p className="text-cap font-medium text-soft">What you type stays on this screen. It is not sent or kept.</p>
    </div>, document.querySelector('[data-content]') || document.body)
}
export default function Allergy({ sheet, onClose }) {
  const [card, setCard] = useState(false), p = sheet.place, phone = sheet.phone || p?.phone?.split(/[;,]/)[0]
  return <>
    <Sheet title="Ask a person, not an app" onClose={onClose}>
      <p className="text-body">Food here is not checked by ScrollBite. {phone ? 'Call before you go and tell' : 'Tell'} the person who takes your order, every time. If they are not sure, eat somewhere else.</p>
      {phone ? <><Bite className="mt-6" href={`tel:${phone.replace(/[^+\d]/g, '')}`} icon={<PhoneGlyph />} sub={phone}>Call them</Bite><Button full variant="outline" className="mt-3" onClick={() => setCard(true)}>Show this at the counter</Button></>
        : <Bite className="mt-6" onClick={() => setCard(true)}>Show this at the counter</Bite>}
    </Sheet>
    {card && <Counter onClose={() => setCard(false)} />}
  </>
}
