// practice/shop.js — a made-up shop that anybody can run on this phone. Nothing here can reach the server: this file imports no db.js.
// db.js sends every question about the practice shop here: call(name, args) has the names, arguments, answers and refusals of sql/005, 007 and fix_tonight,
// so the shop's real screens do not know the difference. What it holds is in localStorage (one shop per phone), its own photos in IndexedDB.
import { SHOP, shopFiles } from '../demo.js'
import { RATINGS } from '../demo/data.js'
import { wordProblem } from '../shop/words.js'

const ID = SHOP.id, KEY = 'sb-practice-shop', MIN = 6e4, HOUR = 36e5, NY = 'America/New_York'
let art = {}
try { art = import.meta.glob('../parked/photos/{pizza_margherita,pizza_meat,pizza_cheese,mozz_sticks,lemonade,cola}.webp', { eager: true, query: '?url', import: 'default' }) } catch { /* node: no addresses */ }
const stock = n => `${ID}/${n}.jpg`
/** Pictures to play with: [{ name, url }] */
export const STOCK = Object.entries({ pizza_meat: 'Pepperoni pie', pizza_margherita: 'Pie by the oven', pizza_cheese: 'Cheese pie', mozz_sticks: 'Mozzarella sticks', lemonade: 'Lemonade', cola: 'Cola' }).map(([k, name]) => ({ k, name, url: art[`../parked/photos/${k}.webp`] || k }))
STOCK.forEach(s => { shopFiles.set(stock(s.k), s.url); shopFiles.set(stock(s.k + '-s'), s.url) })
const said = (id, who, stars, body) => ({ id: `${ID}-r-${id}`, user_id: `demo-u-${who}`, stars, body, created_at: null, demo: true })
RATINGS[ID] = [said('june', 'june', 3, 'Good pie. We waited a while with two kids.'), said('theo', 'theo', 5, 'The crust is right. I went back the next day.')]

// ---- the clock in Philadelphia. day = '2026-12-24', minutes from its midnight (more than 1440 = the night after it).
const parts = new Intl.DateTimeFormat('en-US', { timeZone: NY, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' })
const wall = ms => { const p = Object.fromEntries(parts.formatToParts(ms).map(x => [x.type, +x.value])); return Date.UTC(p.year, p.month - 1, p.day, p.hour % 24, p.minute) }
const dayOf = w => new Date(w).toISOString().slice(0, 10), plus = (d, n) => dayOf(Date.parse(d + 'T00:00Z') + n * 864e5), minsOf = w => (w % 864e5) / MIN, weekday = d => (new Date(d + 'T00:00Z').getUTCDay() + 6) % 7
const at = (d, mins) => { const w = Date.parse(d + 'T00:00Z') + mins * MIN, off = t => wall(t) - Math.floor(t / MIN) * MIN; return w - off(w - off(w)) }
const iso = ms => new Date(ms).toISOString(), six = now => at(plus(dayOf(wall(now) - 6 * HOUR), 1), 360) // "until tomorrow" = 6 in the morning
const said12 = ms => { const m = minsOf(wall(ms)), h = Math.floor(m / 60); return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')}${h < 12 ? 'am' : 'pm'}` }

// ---- what the shop is at the start: two dishes, no photo on top, no colour, hours nobody has said yes to, not live. Enough to look like a shop, enough left to do.
const dish = (n, name, cents, words, photo, section, now) => ({ id: `${ID}-d${n}`, name, cents, price_varies: false, words, section, photo_path: stock(photo), off_until: null, price_ok_at: iso(now), sort: n })
const seed = now => ({ v: 1, since: now, n: 9,
  page: { live: false, tone: null, hero: null, sign: null, cover_path: null, cover_kind: null, dish_path: null, cut_path: null, known: null, line: null, signed: null, pick_dish: null, pick_why: null, facts: {}, week: null, hours_ok_at: null, ask_on: true, no_tables: false, phone: null, website: null, instagram: null, book_url: null, updated_at: iso(now) },
  dishes: [dish(0, 'Margherita pie', 1600, 'Out of the oven, basil on top', 'pizza_margherita', 'Pies', now), dish(1, 'Mozzarella sticks', 800, 'Six, with red sauce', 'mozz_sticks', 'Sides', now)],
  draft: null, waiting: [], days: {}, off_until: null, asks: [], next: null, came: [], way: [], replies: {}, team: [{ id: `${ID}-you`, name: 'You', photo_path: null, role: 'owner' }, { id: `${ID}-nia`, name: 'Nia, made up', photo_path: null, role: 'helper' }],
  specials: [{ title: 'Meatball sandwich', cents: 1200, photo_path: null, dish_id: null, ends_at: iso(now - 20 * HOUR), at: now - 24 * HOUR }] })
let memory = null // where the phone keeps nothing, it lasts as long as the page
const raw = () => { try { return localStorage.getItem(KEY) } catch { return memory } }
const keep = txt => { memory = txt; try { if (txt === null) localStorage.removeItem(KEY); else localStorage.setItem(KEY, txt) } catch { /* memory has it */ } }
function load(now) { try { const s = JSON.parse(raw()); if (s?.v === 1 && s.page && Array.isArray(s.dishes)) return s } catch { /* start fresh */ } const s = seed(now); keep(JSON.stringify(s)); return s }

// ---- its own photos
const T = 'files', db = () => new Promise((ok, no) => { const r = indexedDB.open('scrollbite-practice', 1); r.onupgradeneeded = () => r.result.createObjectStore(T); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) })
const tx = async (mode, fn) => { const d = await db(); try { return await new Promise((ok, no) => { const t = d.transaction(T, mode), out = fn(t.objectStore(T)); t.oncomplete = () => ok(out); t.onerror = t.onabort = () => no(t.error) }) } finally { d.close() } }
/** Keep a photo on this phone. Without room it still shows until the page is closed. */
export async function keepFile(path, blob) { shopFiles.set(path, URL.createObjectURL(blob)); try { await tx('readwrite', s => s.put(blob, path)) } catch { /* only for now */ } }
// At the start: every photo the shop still uses gets its address, the others go.
const ready = (async () => {
  if (typeof indexedDB === 'undefined') return
  const used = (raw() || '') + (localStorage.getItem('sb-draft-' + ID) || ''), found = []
  await tx('readwrite', s => { s.openCursor().onsuccess = e => { const c = e.target.result; if (!c) return; if (used.includes(String(c.key).replace(/(-s)?\.(jpg|png)$/, ''))) found.push([c.key, c.value]); else c.delete(); c.continue() } })
  found.forEach(([k, b]) => shopFiles.set(k, URL.createObjectURL(b)))
})().catch(() => {}).then(() => { if (typeof dispatchEvent === 'function') dispatchEvent(new CustomEvent('sb:reviews', { detail: SHOP.key })) })
/** The shop as it was on the first day, in one tap. -> a function that takes that back. */
export function startOver() {
  const K = ['sb-draft-' + ID, 'sb-ticket-' + ID], was = raw(), had = K.map(k => { try { const v = localStorage.getItem(k); localStorage.removeItem(k); return v } catch { return null } }); keep(null)
  return () => { keep(was); K.forEach((k, i) => { try { if (had[i] !== null) localStorage.setItem(k, had[i]) } catch { /* no room */ } }) }
}

// ---- open or closed, the way the server works it out (day_ranges, shop_open, shop_day_now)
function ranges(s, d) {
  const x = s.page.week?.[weekday(d)] ?? null, o = s.days[d]; if (!o) return x; if (o.closed) return []
  const l = o.ranges || x; if (o.close_min == null) return l
  return (l || [[0, 1800]]).filter(r => r[0] < o.close_min).map(r => [r[0], Math.min(r[1], o.close_min)])
}
function isOpen(s, now) { const w = wall(now), d = dayOf(w), m = minsOf(w); if (!ranges(s, d)) return null; return [0, 1].some(i => (ranges(s, plus(d, -i)) || []).some(r => m + i * 1440 >= r[0] && m + i * 1440 < r[1])) }
function dayNow(s, now) { const w = wall(now), d = dayOf(w), m = minsOf(w) + 1440, y = plus(d, -1), o = s.days[y]; if (o?.closed) return d; return (o?.ranges || s.page.week?.[weekday(y)] || []).some(r => m >= r[0] && m < r[1]) ? y : d }

// ---- refusals, as the server words them
const no = (message, code = '22023') => { throw Object.assign(new Error(message), { code }) }
const text = (t, n) => { const v = String(t ?? '').replace(/\s+/g, ' ').trim().slice(0, n), bad = wordProblem(v); if (bad) no(bad); return v || null }

// ---- a little life. Somebody is on their way; questions come one after the other, three a day; who said they come, comes.
const YES = /^(t_yes|t_hold|t_wait|w_no|w_15|w_30|d_yes|d_fast)$/
const LINES = { t_yes: 'Yes, come in', t_wait: 'Yes, about {n} min wait', t_hold: 'Holding it until {n}', t_full: 'Full tonight', w_no: 'No wait', w_15: 'About 15 min', w_30: 'About 30 min', w_60: 'An hour or more', d_yes: 'Yes', d_out: 'Sold out', d_fast: 'Going fast', o_yes: 'Yes, until {n}', o_no: 'Closed today', call: 'Please call us' }
function live(s, now) {
  let w = s.way.filter(x => x.at > now); s.way.filter(x => x.at <= now).forEach(x => s.came.push({ at: x.at, first: !!x.first })); if (w.length !== s.way.length) s.way = w
  if (!s.way.length && !(s.seen > now - 30 * MIN)) { s.way = [{ at: now + 9 * MIN, first: true }]; s.seen = now }
  s.came = s.came.filter(x => x.at > now - 40 * 864e5); s.next ??= now + 4000
  s.waiting = s.waiting.filter(x => { if (x.t > now - 9000) return true; s.page[x.field] = x.new; return false }) // on a real shop Rafael looks at links first
  s.asks.forEach(a => { if (a.ends < now && /open|answered/.test(a.state)) a.state = 'ended' })
  const today = s.asks.filter(a => dayOf(wall(a.at)) === dayOf(wall(now))).length, d = s.dishes.find(x => !(x.off_until && Date.parse(x.off_until) > now)), kind = ['table', 'dish', 'wait'][today]
  if (!kind || now < s.next || s.asks.some(a => a.state === 'open') || !s.page.ask_on || Date.parse(s.off_until || 0) > now || (kind === 'dish' && !d)) return
  let t = Math.ceil((now + 40 * MIN) / (30 * MIN)) * 30 * MIN; const m = minsOf(wall(t)); if (m >= 120 && m < 690) t += (690 - m) * MIN // nobody asks for a table at five in the morning
  const id = `${ID}-q${++s.n}`, body = kind === 'table' ? `Table for 4 at ${said12(t)}, name Maya` : kind === 'dish' ? `Do you have ${d.name} today?` : 'How long is the wait?'
  s.asks.push({ id, kind, state: 'open', at: now, ends: now + 2 * HOUR, dish_id: kind === 'dish' ? d.id : null, people: kind === 'table' ? 4 : null, at_time: kind === 'table' ? iso(t) : null, answered_at: null, ended_at: null, lines: [{ id: `${id}-1`, shop: false, ready: null, body, at: iso(now) }] })
}

// ---- the month: sample numbers. One small table, so that Tonight, the weeks and the total say the same.
const CAME = [3, 5, 4, 6, 4, 3], NEW = [1, 2, 2, 1, 1, 1]
const monday = d => plus(d, -weekday(d)), monthOf = d => d.slice(0, 8) + '01', nextMonth = m => monthOf(plus(m, 32))
function month(s, m, now) {
  const today = dayOf(wall(now)), end = plus(nextMonth(m), -1), old = m !== monthOf(today), weeks = []
  for (let w = monday(m); w <= end && w <= today; w = plus(w, 7)) { const i = weeks.length, from = w < m ? m : w, to = plus(w, 6) > end ? end : plus(w, 6), sofar = to < today ? 9 : (Date.parse(today) - Date.parse(from)) / 864e5, got = s.came.filter(c => { const d = dayOf(wall(c.at)); return d >= from && d <= to }); weeks.push({ from, to, came: (old ? [0, 0, 0, 1, 2, 0][i] : Math.min(CAME[i], 2 + sofar)) + got.length, new: (old ? [0, 0, 0, 0, 1, 0][i] : Math.min(NEW[i], 1 + sofar)) + got.filter(c => c.first).length }) }
  return { weeks, came: weeks.reduce((n, w) => n + w.came, 0), fresh: weeks.reduce((n, w) => n + w.new, 0) }
}

const LINKS = ['phone', 'website', 'instagram', 'book_url'], FACTS = ['step_free', 'high_chairs', 'parking', 'cash_only', 'vegetarian', 'halal', 'byob', 'outside']
const special = x => x && { title: x.title, cents: x.cents ?? null, photo_path: x.photo_path || null, ends_at: x.ends_at, dish_id: x.dish_id || null }
const nowOn = (s, now) => s.specials.filter(x => Date.parse(x.ends_at) > now).at(-1) || null
function page(s, now) {
  const from = plus(dayOf(wall(now)), -1), off = d => !!d.off_until && Date.parse(d.off_until) > now
  return { ...s.page, place_id: ID, open: isOpen(s, now), days: Object.keys(s.days).filter(d => d >= from).sort().map(d => ({ day: d, closed: s.days[d].closed, ranges: s.days[d].close_min == null ? s.days[d].ranges || null : ranges(s, d), why: s.days[d].why || null })),
    dishes: [...s.dishes].sort((a, b) => a.sort - b.sort).map(({ off_until: _, sort: __, ...d }) => ({ ...d, off: off({ off_until: _ }) })), special: special(nowOn(s, now)), replies: s.replies }
}
const find = (s, id) => s.dishes.find(d => d.id === id) || no('no such dish'), ask = (s, id) => s.asks.find(a => a.id === id) || no('no such question')

const DO = {
  shop_page: (s, a, now) => page(s, now),
  shop_builder: (s, a, now) => ({ page: page(s, now), draft: s.draft, cut: { dish_path: s.page.dish_path, state: !s.page.dish_path ? 'none' : s.page.cut_path ? 'ok' : 'waiting', why: null }, waiting: s.waiting.map(({ field, new: n, t }) => ({ field, new: n, at: iso(t) })) }),
  shop_draft: (s, a) => { s.draft = a.p_data; return null },
  shop_save: (s, { p_patch: p }, now) => {
    const o = s.page, n = { ...o }
    for (const [k, v] of Object.entries(p)) {
      if (['known', 'line', 'signed', 'pick_why'].includes(k)) n[k] = text(v, { known: 28, signed: 20 }[k] || 80)
      else if (['live', 'no_tables', 'ask_on'].includes(k)) n[k] = !!v
      else if (k === 'dish_path') { n.dish_path = v; if (v !== o.dish_path) n.cut_path = /\.png$/.test(v || '') ? v : null }
      else if (k === 'facts') n.facts = Object.fromEntries(Object.entries(v || {}).filter(([f, x]) => FACTS.includes(f) && typeof x === 'boolean'))
      else if (k === 'pick_dish') n.pick_dish = s.dishes.some(d => d.id === v) ? v : null
      else if (k === 'week' || k === 'hours_ok') { if (k === 'week') n.week = v; n.hours_ok_at = iso(now) }
      else if (LINKS.includes(k)) { if (v != null && !(k === 'phone' ? /^[+0-9() .-]{7,24}$/ : k === 'instagram' ? /^[A-Za-z0-9_.]{1,30}$/ : /^https:\/\/\S{4,250}$/).test(v)) no(k); s.waiting = [...s.waiting.filter(x => x.field !== k), { field: k, new: v, t: now }] }
      else if (['tone', 'hero', 'sign', 'cover_path', 'cover_kind'].includes(k)) n[k] = v
      else no('unknown field ' + k)
    }
    n.updated_at = iso(now); s.page = n; s.draft = null; return page(s, now)
  },
  dish_save: (s, a, now) => {
    if (!a.p_id && s.dishes.length >= 30) no('30 dishes is the most')
    const d = a.p_id ? find(s, a.p_id) : { id: `${ID}-d${++s.n}`, off_until: null }; Object.assign(d, { name: text(a.p_name, 40), cents: a.p_cents, price_varies: !!a.p_varies, words: text(a.p_words, 80), section: text(a.p_section, 18), photo_path: a.p_photo || null, sort: a.p_sort || 0, price_ok_at: iso(now) }); if (!a.p_id) s.dishes.push(d); return d.id
  },
  dish_set: (s, { p_id: id, p_what: w }, now) => { const d = find(s, id); if (w === 'off') d.off_until = iso(six(now)); else if (w === 'on') d.off_until = null; else if (w === 'remove') { s.dishes = s.dishes.filter(x => x !== d); if (s.page.pick_dish === id) s.page.pick_dish = null } else if (w === 'prices_ok') s.dishes.forEach(x => { x.price_ok_at = iso(now) }); else no('what'); return null },
  dish_order: (s, { p_ids: l }) => { s.dishes.forEach(d => { const i = l.indexOf(d.id); if (i >= 0) d.sort = i + 1 }); return null },
  shop_day: (s, { p_day: d, p_closed: c, p_ranges: r }, now) => { const t = dayOf(wall(now)); if (d < plus(t, -1) || d > plus(t, 120)) no('day'); if (c === null) delete s.days[d]; else s.days[d] = { ...s.days[d], closed: c, ranges: r || null }; return null },
  shop_close: (s, { p_how: how, p_at: t }, now) => {
    const d = dayNow(s, now), o = s.days[d]
    if (!how) { if (o) { delete o.close_min; delete o.why; if (!o.closed && !o.ranges) delete s.days[d] } return { ok: true } }
    s.days[d] = { closed: false, ranges: o?.ranges || null, close_min: Math.floor((wall(Math.max(now, t ? Date.parse(t) : now)) - Date.parse(d + 'T00:00Z')) / MIN), why: how }; return { ok: true, day: d }
  },
  special_set: (s, a, now) => {
    s.specials.forEach(x => { if (Date.parse(x.ends_at) > now) x.ends_at = iso(now) }); if (!a.p_title) return null
    const e = Date.parse(a.p_ends); if (e <= now || e > now + 20 * HOUR) no('tonight only')
    s.specials = [...s.specials.slice(-3), { title: text(a.p_title, 40), cents: a.p_cents, photo_path: a.p_photo, dish_id: a.p_dish, ends_at: iso(e), at: now }]; return null
  },
  shop_tonight: (s, a, now) => {
    const d = dayNow(s, now), b = (wall(now) - Date.parse(d + 'T00:00Z')) / MIN, l = ranges(s, d) || [], o = s.days[d], today = dayOf(wall(now)), five = at(dayOf(wall(now) - 5 * HOUR), 300), got = s.came.filter(c => c.at >= five), m = month(s, monthOf(today), now).weeks, off = Date.parse(s.off_until || 0) > now, last = s.specials.filter(x => Date.parse(x.ends_at) <= now).at(-1)
    return { today: 2 + got.length, today_new: 1 + got.filter(c => c.first).length, week: Math.max(2 + got.length, m.at(-1).came), last_week: m.length > 1 ? m.at(-2).came : 4, go_week: 11,
      way: s.way.map(x => iso(Math.round(x.at / (5 * MIN)) * 5 * MIN)).sort(), open: isOpen(s, now), live: s.page.live, closes: l.filter(r => b < r[1]).map(r => iso(at(d, r[1])))[0] || null, opens: l.filter(r => b < r[0]).map(r => iso(at(d, r[0])))[0] || null,
      early: o?.why ? { why: o.why, at: iso(at(d, o.close_min)) } : null, special: special(nowOn(s, now)), last_special: last ? (({ ends_at: _, ...x }) => x)(special(last)) : null,
      ask: { flag: true, push: true, on: s.page.ask_on, off_until: off ? s.off_until : null, hears: true, heard_at: iso(now), silent: false }, asks: s.asks.filter(x => x.state === 'open').length, table_card: 3, wants: [],
      clips: [{ id: `${ID}-c1`, kind: 'image', media_path: stock('pizza_meat'), poster_path: null, dish: 'Pepperoni pie', at: today, name: 'Theo' }, { id: `${ID}-c2`, kind: 'image', media_path: stock('mozz_sticks'), poster_path: null, dish: 'Mozzarella sticks', at: today, name: 'June' }],
      ratings: RATINGS[ID].map(r => ({ id: r.id, stars: r.stars, body: r.body, at: today, name: { june: 'June', theo: 'Theo' }[r.user_id.slice(7)], reply: s.replies[r.id]?.body || null })) }
  },
  shop_month: (s, { p_month }, now) => {
    const cur = monthOf(dayOf(wall(now))), first = monthOf(plus(cur, -1)), m = monthOf(p_month || cur), x = month(s, m, now), n = x.weeks.filter(w => w.came).length > 1 && m === cur ? x.came - 1 : x.came, all = m < first ? 0 : month(s, cur, now).fresh + month(s, first, now).fresh, many = n >= 8
    return { month: m, guests: n, new: x.fresh, new_ever: all, first_month: first, state: 'free', back: m === cur ? 2 : 0, first_yes: x.fresh, first_said: Math.min(n, x.fresh + 2), said: 1, unsure: 1, weeks: x.weeks, via: many ? 5 : null,
      clips: [{ clip_id: `${ID}-c1`, n: many ? 4 : null, kind: 'image', media_path: stock('pizza_meat'), poster_path: null, dish: 'Pepperoni pie', as_shop: false }, { clip_id: `${ID}-c2`, n: null, kind: 'image', media_path: stock('mozz_sticks'), poster_path: null, dish: 'Mozzarella sticks', as_shop: false }],
      dishes: many ? [{ dish: 'Pepperoni pie', n: 4 }] : [], days: n >= 10 ? [{ d: 5, dinner: true, n: 5 }, { d: 6, dinner: true, n: 3 }, { d: 2, dinner: false, n: 2 }] : null, list: [] }
  },
  shop_card: (s, { p_label: l }) => `${ID}-${l === 'Door' ? 'door' : 'table'}`,
  card_open: () => ({ ok: true, place_id: ID, osm_id: null, name: SHOP.name }),
  shop_asks: s => s.asks.filter(a => !a.blocked).map(a => ({ id: a.id, kind: a.kind, state: a.state, at: iso(a.at), ends_at: iso(a.ends), dish_id: a.dish_id, people: a.people, at_time: a.at_time, answered: !!a.answered_at, answered_at: a.answered_at, back: !!a.ended_at && !a.answered_at, lines: a.lines })).sort((a, b) => (b.state === 'open') - (a.state === 'open')),
  ask_seen: () => null,
  ask_answer: (s, { p_ask: id, p_ready: r, p_n: n }, now) => {
    const a = ask(s, id); if (!/open|answered/.test(a.state) || a.lines.filter(l => l.shop).length >= 2) return { ok: false, reason: 'closed' }
    if (!LINES[r]) return { ok: false, reason: 'empty' }; const body = LINES[r].replace('{n}', n ?? '')
    a.lines.push({ id: `${id}-${a.lines.length + 1}`, shop: true, ready: r, body, at: iso(now) }); a.state = 'answered'; a.answered_at ||= iso(now); s.next = now + 15000
    s.way = s.way.filter(x => x.ask !== id); if (YES.test(r)) s.way.push({ ask: id, at: Math.max(now + 6 * MIN, a.at_time ? Date.parse(a.at_time) : now + 12 * MIN), first: a.kind !== 'wait' }) // the answer brings them
    if (r === 'd_out' && a.dish_id) s.dishes.forEach(d => { if (d.id === a.dish_id) d.off_until = iso(six(now)) }); return { ok: true, body }
  },
  ask_block: (s, { p_ask: id }, now) => { Object.assign(ask(s, id), { blocked: true, state: 'ended' }); s.next = now + 15000; return null },
  ask_report: (s, { p_ask: id }, now) => { Object.assign(ask(s, id), { state: 'ended' }); s.next = now + 15000; return null },
  shop_ask: (s, { p_what: w }, now) => { if (w === 'tonight') s.off_until = iso(six(now)); else { s.page.ask_on = w === 'on'; s.off_until = null } return null },
  shop_team: s => s.team,
  team_remove: (s, { p_user: u }) => { if (u === `${ID}-you`) return { ok: false, reason: 'last_owner' }; s.team = s.team.filter(p => p.id !== u); return { ok: true } },
  place_link: () => no('This is practice, so there is no link. In your own shop a code comes here, and they point their camera at it.'),
  reply_save: (s, { p_review: id, p_body: b }, now) => { const t = text(b, 300); if (t) s.replies[id] = { body: t, at: iso(now) }; else delete s.replies[id]; return null },
  owner_cut: (s, { p_path: p }) => { s.page.cut_path = p; return null },
}
/** What the server would answer. Throws { code, message } like db.js call(); 'off' = the practice shop has nothing by that name. */
export async function call(name, args) {
  await ready; if (!DO[name]) no('not in practice', 'off')
  const now = Date.now(), s = load(now), before = JSON.stringify(s); live(s, now); const out = DO[name](s, args || {}, now) ?? null, after = JSON.stringify(s); if (after !== before) keep(after)
  return JSON.parse(JSON.stringify(out))
}
