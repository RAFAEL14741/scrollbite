// words.js — what the server says about words, said while somebody types (private.shop_text in sql/005). The server decides again when it is saved.
const ALLERGY = /(allerg|anaphyl|epi-?pen|celiac|coeliac|(nut|gluten|dairy|peanut|shellfish|egg|soy)s?[ -]?free)/i, LINK = /(https?:|www\.|\S\.(com|net|org|co|io|us|biz|info)\b|@\w|\d[\d\s().-]{6,}\d)/i, EMOJI = /[\u{1F000}-\u{1FAFF}\u2600-\u27BF]|\uFE0F/gu
export const noEmoji = t => t.replace(EMOJI, '')
/** '' when it is fine, else one sentence. */
export const wordProblem = t => (LINK.test(t || '') ? 'Leave out links and phone numbers. They have their own place.' : ALLERGY.test(t || '') ? 'Leave allergy words out. People should ask you in person.' : '')
/** "$14", "14.5" or "14,50" -> cents. null = nothing there, NaN = not a price. */
export function toCents(t) { const v = String(t || '').replace(/[$\s]/g, '').replace(',', '.'); if (!v) return null; return /^\d{1,3}(\.\d{0,2})?$/.test(v) ? Math.round(+v * 100) : NaN }
export const fromCents = c => (c == null ? '' : c % 100 ? (c / 100).toFixed(2) : String(c / 100))
