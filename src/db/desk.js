// db/desk.js — Rafael's side of the shops. The server refuses everybody else. All of these throw.
import { call } from '../db.js'
/** [{ place_id, osm_id, name, street, live, since, team, new_ever, new_month, came_month, state, bills, ask_on, hears, cards, taps, last: { id, fields, at, who } }] */
export const ownerShops = () => call('owner_shops')
/** { claims: [{ id, place, place_id, street, who, username, job, quiet, state, at }], changes: [{ id, place, field, old, new, at }], cuts: [{ place_id, place, dish_path }] } */
export const ownerClaims = () => call('owner_claims')
/** yes -> the 6 digits to read out on the phone, shown once. */
export const ownerClaim = (id, yes) => call('owner_claim', { p_id: id, p_yes: yes })
/** A new phone number, website, Instagram or booking link: let it on the page, or not. */
export const ownerChange = (id, yes) => call('owner_change', { p_id: id, p_yes: yes })
export const ownerCutNo = (place, why) => call('owner_cut', { p_place: place, p_path: null, p_why: why })
/** Puts back what the newest change of a page replaced. { ok } or { ok: false, reason: 'old' }. */
export const ownerUndo = id => call('owner_undo', { p_id: id })
/** What they said about the $49: free | asked | paid | stopped. A note, no money moves: a card is charged only after the shop saved one itself (db/billing.js). */
export const ownerPlan = (place, state) => call('owner_plan', { p_place: place, p_state: state })
/** month = '2026-11-01', a month that is over. { ok, new, cents, waived }. Written down once. With the switch "pay" on and a card saved, the server charges it. */
export const ownerBill = (place, month) => call('owner_bill', { p_place: place, p_month: month })
export const ownerTakeBack = place => call('shop_give_back', { p_place: place })
export const FIELD = { phone: 'Phone number', website: 'Website', instagram: 'Instagram', book_url: 'Booking link', tone: 'colour', hero: 'top of the page', sign: 'sign', cover_path: 'cover', cover_kind: 'cover', dish_path: 'dish photo', known: 'known for', line: 'the line', signed: 'signature', pick_dish: 'their pick', pick_why: 'why they pick it', facts: 'good to know', week: 'hours', live: 'live or not', ask_on: 'questions', no_tables: 'tables' }
