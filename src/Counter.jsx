// Counter.jsx — /counter/:placeId: the printable counter card with the shop's real QR (owner: check-in builder).
// Cream paper in the owner's accent. Dark ink, never gold. Prints as a clean A6 card (print CSS below).
import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { useApp } from './store'
import { qrPayload } from './api'
import { Icon, Button, shade } from './ui'

const PRINT_CSS = `
@page { size: 105mm 148mm; margin: 0 }
@media print {
  html, body, #root { background: #fff !important; overflow: visible !important; height: auto !important }
  body * { visibility: hidden !important }
  .cc-card, .cc-card * { visibility: visible !important }
  .cc-card { overflow: hidden !important; position: fixed !important; left: 0; top: 0; width: 105mm !important; height: 148mm !important; max-width: none !important; border-radius: 0 !important; box-shadow: none !important; margin: 0 !important; animation: none !important }
  .cc-card * { animation: none !important; transition: none !important }
}`

export default function Counter({ place: p }) {
  const { back, nav } = useApp()
  const [svg, setSvg] = useState('')
  useEffect(() => {
    let live = true
    QRCode.toString(qrPayload(p), { type: 'svg', margin: 0, errorCorrectionLevel: 'M', color: { dark: '#121110', light: '#00000000' } }).then(x => live && setSvg(x))
    return () => { live = false }
  }, [p])
  const a = p.accent, dark = shade(a, -0.33)
  const nameCq = p.name.length > 40 ? '5.6cqw' : p.name.length > 24 ? '6.6cqw' : '8.4cqw'
  return (
    <div className="min-h-full flex flex-col items-center px-5 pb-[max(28px,env(safe-area-inset-bottom))]" data-testid="counter">
      <style>{PRINT_CSS}</style>
      <div className="self-start h-[60px] flex items-center -ml-3 shrink-0"><button onClick={back} aria-label="Back" className="w-11 h-11 grid place-items-center"><Icon.Back size={22} /></button></div>

      <article className="cc-card w-full max-w-[340px] aspect-[105/148] rounded-lg flex flex-col fade-up" style={{ background: '#F3EFE6', color: '#121110', containerType: 'inline-size' }} aria-label={`Counter card for ${p.name}`}>
        <svg aria-hidden viewBox="0 0 290 44" preserveAspectRatio="none" className="block w-full shrink-0 rounded-t-lg" style={{ height: '12.5cqw' }}>
          <rect x="0" y="0" width="290" height="7" fill={dark} />
          {Array.from({ length: 10 }, (_, i) => <path key={i} d={`M${i * 29} 5H${i * 29 + 29}V28A14.5 14.5 0 0 1 ${i * 29} 28Z`} fill={i % 2 ? '#FFFFFF' : a} stroke={i % 2 ? '#E4DED1' : 'none'} strokeWidth="0.6" />)}
        </svg>
        <div className="flex-1 min-h-0 flex flex-col items-center text-center px-[7cqw] pt-[3cqw] pb-[5cqw]">
          <div className="font-bold uppercase" style={{ fontSize: 'max(12px, 3.4cqw)', letterSpacing: '.16em', color: '#55524C' }}>Check in with ScrollBite</div>
          <div className="display mt-[1.6cqw] [overflow-wrap:anywhere]" style={{ color: a, fontSize: nameCq, lineHeight: 1.12 }}>{p.name}</div>
          <div className="mt-[1.4cqw] font-semibold" style={{ fontSize: 'max(12px, 3.6cqw)', color: '#55524C' }}>{p.cuisine} · {p.street}</div>
          <div className="mt-[4cqw] rounded-[3cqw] p-[3.2cqw] bg-white" style={{ boxShadow: `inset 0 0 0 .7cqw ${a}` }}>
            <div className="[&>svg]:block [&>svg]:w-full [&>svg]:h-full" style={{ width: '44cqw', height: '44cqw' }} role="img" aria-label={`QR code for ${p.name}`} dangerouslySetInnerHTML={{ __html: svg }} />
          </div>
          <div className="display mt-[3.4cqw]" style={{ fontSize: '6cqw', lineHeight: 1.1 }}>Scan to check in</div>
          <div className="mt-[1.2cqw] font-bold" style={{ fontSize: 'max(12px, 3.2cqw)', letterSpacing: '.16em', color: '#55524C' }}>{p.qr}</div>
          <ol className="mt-auto text-left list-none m-0 p-0 w-full" style={{ fontSize: 'max(12px, 3.5cqw)', lineHeight: 1.35, color: '#2A2826' }}>
            <li className="flex gap-[2.2cqw]"><b style={{ color: dark }}>1</b><span>Open ScrollBite and tap Check in.</span></li>
            <li className="flex gap-[2.2cqw] mt-[1cqw]"><b style={{ color: dark }}>2</b><span>Point your camera at this code. You are in, and a first visit may come with a deal to show here.</span></li>
          </ol>
        </div>
      </article>

      <div className="w-full max-w-[340px] mt-5 print:hidden">
        <p className="text-cap text-muted">For the owner. Print this card or show it on a screen at the counter.</p>
        <p className="text-cap text-muted mt-1.5">Prototype: this is a sample code. Scan it with Check in on another phone to test.</p>
        <div className="mt-3.5 flex gap-2.5">
          <Button className="flex-1" onClick={() => window.print()}>Print card</Button>
          <Button variant="outline" icon={<Icon.Scan size={20} />} onClick={() => nav('/checkin')}>Scan</Button>
        </div>
      </div>
    </div>)
}
