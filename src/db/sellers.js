// sellers.js: people who sell food without a restaurant (truck, pop-up, caterer, rented kitchen). They send their papers, the owner checks them by
// hand, and only then is there a page. Server: sql/sellers.sql. Every answer is { ok, reason }; reason 'off' = this server does not have it yet.
import { ask, call, signedUrl, uploadFile } from '../db.js'

/** What somebody can be. cook = they cook in a kitchen that is not their own, so we need its name, phone and letter. */
export const KINDS = [{ id: 'truck', label: 'Food truck or cart' }, { id: 'popup', label: 'Pop-up or market stand' }, { id: 'caterer', label: 'Caterer' }, { id: 'kitchen', label: 'I rent a kitchen', cook: true }]
/** The papers. need = nobody can send without it ('cook' = only for a rented kitchen). */
export const PAPERS = [{ id: 'license', label: 'Food license', need: true }, { id: 'inspection', label: 'Latest health inspection', need: true }, { id: 'insurance', label: 'Proof of insurance', need: true }, { id: 'kitchen', label: 'Letter from the kitchen', need: 'cook' }]
export const needs = (paper, kind) => paper.need === true || (paper.need === 'cook' && !!KINDS.find(k => k.id === kind)?.cook)

/** Mine, or null: { id, state: draft|sent|fix|approved|paused|refused, name, kind, food, legal_name, license_no, license_until, insured_until, inspected_on,
 *  phone, instagram, kitchen_name, kitchen_phone, allergens, area, note, papers: [{ kind, path, at }], place_id, spot: { lat, lng, street, from, until } | null } */
export const mySeller = () => call('seller_mine')
/** Any of the fields above. Also { ok:false, reason: 'signin'|'adult'|'birthday'|'locked'|'bad', field } */
export const saveSeller = f => ask('seller_save', { p: f })
/** -> { ok, reason: 'missing'|'expired'|'slow', missing: ['name', 'license', ...] } */
export const sendSeller = () => ask('seller_send')
/** A photo or PDF, to the private bucket "papers". Only the seller and the owner can open it. Throws like uploadFile. */
export async function addPaper(uid, kind, blob, onProgress) {
  const ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' }[blob.type]; if (!ext) throw Object.assign(new Error('type'), { code: 'type' })
  const path = `${uid}/${kind}-${crypto.randomUUID()}.${ext}`; await uploadFile('papers', path, blob, blob.type, onProgress)
  const r = await ask('seller_paper', { p_kind: kind, p_path: path }); if (!r.ok) throw Object.assign(new Error(r.reason), { code: r.reason }); return path
}
/** New dates for papers that run out within 30 days, after their new paper went up (addPaper). They wait for the owner; mySeller().renew holds them.
 *  d = { license: '2027-12-31', insured: null }. reason: 'missing' (no new paper yet) | 'date' | 'locked' */
export const renewSeller = d => ask('seller_renew', { p_license: d.license || null, p_insured: d.insured || null })
/** Where and until when. from, until = ISO times. reason: 'state'|'place'|'time'|'expired' */
export const setSpot = s => ask('seller_spot', { p_lat: s.lat, p_lng: s.lng, p_street: s.street || null, p_from: s.from, p_until: s.until })
export const endSpot = () => ask('seller_spot_end')

/** Everybody may read this: [{ place_id, kind, checked_on, spot: { street, from, until, lat, lng } | null }] for approved sellers whose papers are still good,
 *  and { place_id, off: true } for a seller who is hidden right now (we never say why). */
export const checkedSellers = () => call('sellers_checked')

/** The owner's list, oldest first: everything of mySeller, plus who, username, sent_at, checks, checked_on. Throws. */
export const ownerSellers = () => call('owner_sellers')
export const CHECKS = [['name', 'The name on the license is theirs'], ['date', 'Not expired'], ['fits', 'It covers what they sell'], ['city', 'I found the number with the city'], ['kitchen', 'I called the kitchen', 'cook'], ['insured', 'The insurance is real and current']]
/** what: approve | fix | refuse | pause | resume, and for a row with `renew`: renew (new dates count) | norenew (with a note). fix, refuse and pause need a note the seller reads. approve needs every check. -> { ok, reason } */
export const ownerSeller = (id, what, note = null, checks = null) => ask('owner_seller', { p_id: id, p_do: what, p_note: note, p_checks: checks })
/** A paper, opened for two minutes. */
export const paperUrl = path => signedUrl('papers', path)
