// On a seller's page: where they are now or next, and what "License checked" means. Both kinds of page use it (Place.jsx).
import { useApp } from './store'
import { dateSay, spotSay, useSeller } from './sellers'
import { Icon } from './ui'

export default function SellerLine({ place, className = '' }) {
  const s = useSeller(place), { setSheet } = useApp()
  if (!place.seller) return null
  return (
    <div className={className} data-testid="seller">
      <p className="text-t4 font-bold flex items-start gap-2">{s?.live && <span aria-hidden className="mt-[9px] w-[9px] h-[9px] rounded-full bg-neon shrink-0" />}<span className="min-w-0 [overflow-wrap:anywhere]" data-testid="seller-spot">{s ? spotSay(s) : 'Not out right now'}</span></p>
      {place.away && <p className="mt-1 text-ui text-soft">You can go there and check in while they are out.</p>}
      {s && <button type="button" data-testid="checked" aria-haspopup="dialog" onClick={() => setSheet({ type: 'checked', checked: s.checked, kind: s.kind })} className="mt-2 min-h-11 -ml-0.5 flex items-center gap-2.5 text-left text-ui font-semibold">
        <span aria-hidden className="w-7 h-7 rounded-full bg-gold text-on-gold grid place-items-center shrink-0"><Icon.Check size={15} /></span><span className="underline underline-offset-4 decoration-line">License checked {dateSay(s.checked)}</span></button>}
    </div>)
}
