// parts.jsx — what Tonight, Answers and Month share: times, the big slab, a photo made small.
import { clockAt } from '../hours'
import { Icon } from '../ui'

export const MIN = 60000
/** "6:10pm" in Philadelphia, from an ISO time or ms. */
export const at = t => clockAt(typeof t === 'number' ? t : Date.parse(t))
export const agoWords = ms => { const m = Math.floor(ms / MIN); return m < 1 ? 'just now' : m === 1 ? '1 minute ago' : m < 60 ? `${m} minutes ago` : m < 120 ? 'an hour ago' : `${Math.floor(m / 60)} hours ago` }
/** Full and half hours from now until `end` (ms), at least `gap` minutes away: what somebody taps for "until when". */
export function halfHours(end, gap = 20, max = 8) { const out = []; for (let t = Math.ceil((Date.now() + gap * MIN) / (30 * MIN)) * 30 * MIN; t < end - 5 * MIN && out.length < max; t += 30 * MIN) out.push(t); return out }

/** One of the big switches: a slab as tall as a thumb with wet hands needs. mood: undefined (white, nothing on) | 'on' (the shop's colour) | 'off' (ink: something is closed). */
export const Slab = ({ icon: Ic, art, title, sub, mood, end, ...p }) => (
  <button type="button" className="tn-slab" data-mood={mood} {...p}>
    {art || <span className="tn-ic" aria-hidden><Ic size={28} /></span>}
    <span className="flex-1 min-w-0"><span className="tn-word">{title}</span>{sub && <span className="tn-sub">{sub}</span>}</span>
    {end === undefined ? <Icon.ChevronRight size={22} className="shrink-0" /> : end}
  </button>)
/** The knob on a slab that is only on or off. */
export const Knob = ({ on }) => <span className="tn-knob" data-on={on || undefined} aria-hidden><span>{on && <Icon.Check size={18} />}</span></span>

/** A photo from the camera, made small: { big, tiny } as JPEG (1280 and 320 on the long side). Throws when it is not a picture this phone can read. Hidden data such as the place it was taken does not survive. */
export async function shrinkPhoto(file) {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image(); img.src = url; await img.decode()
    const make = max => { const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return new Promise((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error('photo'))), 'image/jpeg', 0.84)) }
    return { big: await make(1280), tiny: await make(320) }
  } finally { URL.revokeObjectURL(url) }
}
