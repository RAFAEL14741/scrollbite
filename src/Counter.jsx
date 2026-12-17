// Counter.jsx — /counter/:placeId: the printable counter card with the shop's real QR (owner: check-in builder).
// Lets you test scanning phone-to-screen. STUB: plain card; the builder designs the print version.
import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { useApp } from './store'
import { qrPayload } from './api'
import { Icon, Button } from './ui'

export default function Counter({ place: p }) {
  const { back } = useApp()
  const [svg, setSvg] = useState('')
  useEffect(() => { let live = true; QRCode.toString(qrPayload(p), { margin: 1, color: { dark: '#121110', light: '#F3EFE6' } }).then(x => live && setSvg(x)); return () => { live = false } }, [p])
  return (
    <div className="min-h-full flex flex-col items-center px-5 pb-8" data-testid="counter">
      <div className="self-start h-[60px] flex items-center -ml-3"><button onClick={back} aria-label="Back" className="w-11 h-11 grid place-items-center"><Icon.Back size={22} /></button></div>
      <div className="w-full max-w-[340px] rounded-lg bg-cream text-bg p-6 text-center">
        <div className="display text-[24px] leading-7" style={{ color: p.accent }}>{p.name}</div>
        <div className="mt-1 text-cap font-semibold">Check in with ScrollBite</div>
        <div className="mx-auto mt-4 w-56 h-56 [&>svg]:w-full [&>svg]:h-full" aria-label={`QR code for ${p.name}`} role="img" dangerouslySetInnerHTML={{ __html: svg }} />
        <div className="mt-3 text-cap font-bold tracking-[.14em]">{p.qr}</div>
      </div>
      <p className="mt-4 text-cap text-muted text-center">Prototype counter card. Open the Check in tab on another phone and scan this.</p>
      <Button variant="outline" className="mt-4" onClick={() => window.print()}>Print</Button>
    </div>)
}
