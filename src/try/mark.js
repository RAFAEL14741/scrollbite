// try/mark.js: who is only testing ("Try it"). Small on purpose, the first file needs it. The mark is the email of the session: it cannot get lost or be faked on the phone.
export const MAIL = '@try.scrollbite.invalid'
export const isTester = email => String(email || '').toLowerCase().endsWith(MAIL)
/** Pages of the practice that are there. false = its tile on /try does not show. */
export const PAGES = { chat: false, shop: false }
