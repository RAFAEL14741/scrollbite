// Allergy.jsx — "Allergy?" anywhere in the app ends here, and here it always goes to a person. We never answer it, we never keep what somebody types.
// setSheet({ type: 'allergy', place }), or inside a page: <Pop onClose={..}>{close => <Allergy sheet={{ place, phone }} onClose={close} />}</Pop>
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Sheet, Bite, Button, Icon, IconButton } from '../ui'
import '../shop-page.css'

/** Held up at the counter: big, dark on light, nothing else on the screen. */
function Counter({ onClose }) {
  const [what, setWhat] = useState(''), x = useRef(null)
  useEffect(() => { x.current?.querySelector('button')?.focus({ preventScroll: true }); const f = e => { if (e.key === 'Escape') { e.stopPropagation(); onClose() } }; addEventListener('keydown', f, true); return () => removeEventListener('keydown', f, true) }, [onClose])
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Show this at the counter" className="allergy-card" data-testid="allergy-card" onClick={e => e.stopPropagation()}>
      <div ref={x} className="flex justify-end"><IconButton label="Close" onClick={onClose}><Icon.Close size={22} /></IconButton></div>
      <div className="flex-1 flex flex-col justify-center gap-6 py-4">
        <h2 className="display text-[clamp(44px,15vw,72px)] leading-[1.04]">I have a food allergy</h2>
        <label className="block"><span className="block text-t4 font-bold">I cannot eat</span><textarea value={what} onChange={e => setWhat(e.target.value)} rows={2} maxLength={80} placeholder="peanuts, sesame" autoComplete="off" className="allergy-what" /></label>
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
const PhoneGlyph = () => <svg aria-hidden viewBox="0 0 24 24" fill="currentColor"><path d="M6.700 2.600l2.500.2c.7.100 1.200.6 1.300 1.300l.5 3.300c.1.600-.1 1.100-.6 1.500L8.600 10.300a12.500 12.500 0 0 0 5.100 5.100l1.400-1.800c.4-.5.9-.7 1.500-.6l3.300.5c.7.100 1.200.6 1.300 1.300l.2 2.500a3.600 3.600 0 0 1-3.800 3.900C9.900 20.700 3.300 14.100 2.800 6.400a3.600 3.600 0 0 1 3.900-3.800z" /></svg>
