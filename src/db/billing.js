// db/billing.js — the $49 with a card. The switch "pay" on the server decides; off, or a server without it, and the month page looks as it always did.
// The card is typed on Stripe's own page. Nothing about money is decided here.
import * as db from '../db.js'
import { isPractice } from '../demo.js'
import { monthName, PRICE, SLOW } from './month.js'

/** What a shop says yes to. The server keeps the same words with the yes. */
export const TERMS = '$49 a month, starting with the first full month after you say yes. A month with fewer than 4 new people is free. Stop any day. Your page and your place in the lists stay the same.'
/** { state, pending, card: { brand, last4 } | null, first_month, mine, bills: [{ month, cents, state }] }. null = off. undefined = could not be asked. */
export const shopBilling = async place => { if (isPractice(place)) return null; try { const b = await db.call('shop_billing', { p_place: place.id }); return b?.on ? b : null } catch (e) { return db.noNet(e) ? undefined : null } }
/** Rafael: { place_id: { card, first_month, bills: { month: state } } }. null = off. Never throws. */
export const ownerBilling = async () => { try { const l = await db.call('owner_billing'); return l ? Object.fromEntries(l.map(x => [x.place_id, { ...x, bills: Object.fromEntries(x.bills.map(b => [b.month, b.state])) }])) : null } catch { return null } }

const BAD = 'That did not work. Try again.'
async function send(action, place, key) {
  if (isPractice(place) || typeof db.fn !== 'function') return { ok: false, say: 'Paying is not set up yet.' }
  try { const r = await db.fn('billing', { action, place: place.id, key }), j = await r.json().catch(() => null); return r.ok && j?.ok ? j : { ok: false, say: typeof j?.say === 'string' ? j.say : BAD } } catch (e) { return { ok: false, say: db.why(e, BAD) } }
}
/** After a clear yes: { ok, url } of Stripe's page to save a card. url null = it was saved already. */
export const startCard = (place, key) => send('start', place, key)
/** Back from that page: asks Stripe if the card is saved. */
export const checkCard = place => send('check', place)
/** Stripe's page to change the card and see the bills. */
export const cardPage = (place, key) => send('portal', place, key)
export const stopPaying = async place => { try { await db.call('shop_billing_stop', { p_place: place.id }); return { ok: true } } catch (e) { return { ok: false, say: db.why(e, 'You are not stopped yet. Try again.') } } }

const cap = x => (x ? x[0].toUpperCase() + x.slice(1) : 'Card')
/** What the month page says and offers. null = say what it always said. */
export function costs(b, now = new Date()) {
  if (!b || !['asked', 'paid', 'stopped'].includes(b.state)) return null
  // a bill that was final before they stopped: Stripe can still take it, so no page may say "you pay nothing"
  const left = b.bills.filter(x => ['open', 'failed'].includes(x.state)).map(x => monthName(x.month)).reverse(), open = !!b.mine
  const old = left.length ? `The ${left.length > 1 ? 'bills' : 'bill'} for ${left.join(' and ')} ${left.length > 1 ? 'are' : 'is'} still open and can still be charged.` : ''
  if (b.state === 'stopped') return old ? { head: 'You stopped.', words: `No new bills. ${old}`, open } : null
  if (!b.card && old) return b.state === 'asked'
    ? { head: 'Rafael asked you.', words: `${TERMS} ${old}`, yes: 'Say yes and add a card', no: 'No? Do nothing. No new bill is made and your page stays.', open }
    : { head: 'No card yet.', words: `${TERMS} Without a card no new bill is made. ${old}`, yes: 'Add a card', open, stop: true }
  if (!b.card) return b.state === 'asked'
    ? { head: 'Rafael asked you.', words: TERMS, yes: 'Say yes and add a card', no: 'No? Do nothing. You pay nothing and your page stays.' }
    : { head: 'No card yet.', words: `${TERMS} Without a card you pay nothing.`, yes: 'Add a card', stop: true }
  const month = now.toLocaleDateString('en-CA', { timeZone: 'America/New_York' }).slice(0, 8) + '01', failed = b.bills.filter(x => x.state === 'failed').map(x => monthName(x.month))
  return { head: 'You are in.', words: `${PRICE}. ${b.first_month > month ? `The first month that can cost something is ${monthName(b.first_month)}. ` : ''}A month with fewer than ${SLOW} new people is free, by itself. Stop any day.`,
    card: `${cap(b.card.brand)}${b.card.last4 ? ` ending in ${b.card.last4}` : ''}`, open, stop: true,
    bad: failed.length ? `Your card did not work for ${failed.join(' and ')}. ${b.mine ? 'Fix it under Card and bills.' : 'Tell the person who added it.'}` : '' }
}
/** Rafael's words behind a bill. */
export const BILL = { making: 'on its way to Stripe', open: 'sent', failed: 'the card did not work', paid: 'paid', void: 'canceled', odd: 'look at it in Stripe' }
