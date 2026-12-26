// Delivery.jsx — ScrollBite has no drivers. A shop with its own gets one line that leads to its own page or phone. No delivery order is ever made in here.
import { Icon } from '../ui'

/** delivery = shopInfo().shop.delivery: { kind: 'page' | 'phone', value } or null (then nothing shows). */
export default function Delivery({ delivery, className = '' }) {
  const { kind, value } = delivery || {}, page = kind === 'page' && /^https:\/\//i.test(value || ''), dial = kind === 'phone' ? String(value).replace(/[^\d+]/g, '') : ''
  if (!page && dial.length < 7) return null
  return (
    <p className={`ord-delivery text-ui text-soft ${className}`} data-testid="delivery">
      <span>They deliver with their own drivers.</span>{' '}
      {page ? <a className="btn-text" href={value} target="_blank" rel="noreferrer">See their page<Icon.External size={16} /></a> : <a className="btn-text" href={`tel:${dial}`}>Call {value}</a>}
    </p>)
}
