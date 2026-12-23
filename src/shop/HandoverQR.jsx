// HandoverQR.jsx — for Rafael's desk: "Give it to its owner". <PlaceLinkQR place={place} role="owner" />. The owner scans it with the phone's own camera.
// The link works once, for 48 hours. The part behind the # is the key: it never reaches a web server and is not kept here.
import { useState } from 'react'
import QR from 'qrcode'
import { useApp } from '../store'
import { isPractice } from '../demo'
import { appBase } from '../router'
import { placeLink } from '../db/shops'
import { Bite, Button, Icon, useCopy } from '../ui'

export const runUrl = token => `${location.origin}${appBase()}/run#${token}`
export function PlaceLinkQR({ place, role = 'owner', label = role === 'owner' ? 'Give it to its owner' : 'Make a link', className = '' }) {
  const { ensure } = useApp(), copy = useCopy(), [made, setMade] = useState(null), [busy, setBusy] = useState(false), [err, setErr] = useState('')
  const make = async () => {
    if (busy) return; setBusy(true); setErr('')
    try {
      const id = isPractice(place) ? place.id : await ensure(place), r = await placeLink(id, role); if (!r.ok) { setErr(/full/.test(r.say) ? 'This shop\u2019s team is full. Take someone off first.' : r.say); return }
      const url = runUrl(r.value), svg = await QR.toString(url, { type: 'svg', margin: 0, errorCorrectionLevel: 'M', color: { dark: '#22130C', light: '#0000' } }); setMade({ url, svg })
    } catch { setErr('No link was made. Check your signal and try again.') } finally { setBusy(false) }
  }
  const send = async () => { if (navigator.share) { try { await navigator.share({ text: `${place.name} on ScrollBite`, url: made.url }); return } catch (e) { if (e.name === 'AbortError') return } } copy(made.url, 'Link copied') }
  if (!made) return <div className={className}>{err && <p role="alert" className="mb-3 text-ui font-semibold text-danger">{err}</p>}<Bite busy={busy} icon={<Icon.Share />} onClick={make}>{label}</Bite></div>
  return (
    <div className={`fade-up ${className}`} data-testid="handover-qr">
      <div role="img" aria-label={`Code to open ${place.name}`} className="w-full max-w-[280px] mx-auto p-5 rounded-lg bg-white shadow-float [&_svg]:block [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: made.svg }} />
      <p className="mt-4 text-center text-body font-semibold">{role === 'owner' ? 'Let the owner point their camera at this.' : 'Let them point their camera at this.'}</p>
      <p className="mt-1 text-center text-cap font-medium text-soft">Works once, for 48 hours.</p>
      <p className="sr-only" data-testid="link">{made.url}</p>
      <div className="mt-3 flex justify-center gap-6"><Button variant="text" onClick={send}>Send the link instead</Button><Button variant="text" onClick={() => setMade(null)}>Make a new one</Button></div>
    </div>)
}
export default PlaceLinkQR
