// pick.js — "This or that": at most 3 taps between two foods you can really get now, then ONE place with one true reason.
// Only rules here: no network, no server, no screen. What it learns stays on this phone (sb-taste-v1). Test: node test/pick.test.mjs
import { bigDay, dayAfter, openState } from './hours.js'
// rows = sortOpen(places, spot, now) from places.js: { place, mi, leg: { mins, mode }, kind: 'open'|'unknown'|'closed' }

// id, words in a sentence, the word on screen, cut-out (cuts.js), how you eat it, when it is wanted [from, to] in minutes, what names and cuisines say, "Go get ... at".
// `own` = the picture shows exactly this food. Without it the picture is the closest honest one we have (see NEEDS PHOTOS in cuts.js).
const F = (id, many, big, cut, group, best, re, say, own = true) => ({ id, many, big, cut, group, best, re, say, own })
const cook = p => (p.cuisine || '').split(',')[0].trim()
export const FOODS = [
  F('pizza', 'Pizza', 'Pizza', 'pizza_marg', 'hand', [[660, 1560]], /pizz/i, 'pizza'),
  F('burger', 'Burgers', 'Burger', 'burger_2', 'hand', [[660, 1560]], /burger|smash|five guys|shake shack|wendy|mcdonald/i, 'a burger'),
  F('cheesesteak', 'Cheesesteaks', 'Cheesesteak', 'st', 'hand', [[660, 1620]], /cheese ?steak|\bsteaks\b(?!.*house)|hoagie/i, p => (/steak/i.test(`${p.name} ${p.cuisine}`) ? 'a cheesesteak' : 'a hoagie'), false),
  F('tacos', 'Tacos', 'Tacos', 'tacos', 'hand', [[660, 1560]], /taco|taquer|mexic|burrito/i, 'tacos'),
  F('chicken', 'Chicken', 'Chicken', 'chicken', 'hand', [[660, 1560]], /chicken|\bwings?\b|popeyes|kfc/i, 'chicken'),
  F('halal', 'Halal and gyros', 'Gyros', 'wrap', 'hand', [[660, 1680]], /halal|gyro|kebab|shawarma|falafel|turkish|lebanese|middle.eastern|greek/i, p => { const t = `${p.name} ${p.cuisine || ''}`, m = /gyro|shawarma|falafel|kebab/i.exec(t); return m ? { gyro: 'a gyro', shawarma: 'shawarma', falafel: 'falafel', kebab: 'a kebab' }[m[0].toLowerCase()] : /halal/i.test(t) ? 'halal food' : `${cook(p)} food` }, false),
  F('noodles', 'Noodles', 'Noodles', 'ramen', 'bowl', [[690, 1380]], /noodle|ramen|\bpho\b|vietnam|\bthai\b|udon/i, 'noodles'),
  F('chinese', 'Chinese', 'Chinese', 'dumplings', 'bowl', [[690, 1440]], /chinese|china|\bwok\b|dumpling|dim.sum|hunan|szechuan/i, 'Chinese'),
  F('curry', 'Curry', 'Curry', 'x1', 'bowl', [[690, 1350]], /indian|curry|tandoor|pakistan|bangla|nepal/i, 'curry', false),
  F('pasta', 'Pasta', 'Pasta', 'penne', 'plate', [[720, 1350]], /ital|pasta|trattoria|ristorante/i, 'pasta'),
  F('steak', 'Steaks and grills', 'Steak', 'st', 'plate', [[960, 1350]], /steak ?house|\bgrill\b|\bbbq\b|barbe[cq]ue|chophouse|churrasc|brazil/i, p => (/steak|chop/i.test(p.name) ? 'a steak' : 'something grilled')),
  F('sushi', 'Sushi', 'Sushi', 'sushi', 'light', [[690, 1350]], /sushi|sashimi|japan|hibachi|\bpoke\b/i, 'sushi'),
  F('fresh', 'Something fresh', 'Fresh', 'bowl', 'light', [[480, 1200]], /salad|smoothie|juice|a[cç]a[ií]|\bbowls?\b|vegan/i, 'something fresh'),
  F('breakfast', 'Breakfast', 'Breakfast', 'toast', 'plate', [[300, 840]], /breakfast|brunch|pancake|waffle|\bdiner\b|\begg/i, 'breakfast'),
  F('coffee', 'Coffee', 'Coffee', 'c2', 'sweet', [[300, 1080]], /coffee|caf[eé]\b|espresso|dunkin|starbucks/i, 'coffee'),
  F('sweet', 'Something sweet', 'Sweet', 'donuts', 'sweet', [[780, 1380]], /donut|doughnut|bakery|pastr|ice.cream|gelato|dessert|\bcakes?\b|cr[eê]pe/i, 'something sweet'),
]
export const foodById = id => FOODS.find(f => f.id === id) || null
/** Big chains. They count like everybody else, unless "Local places first" is on (phone setting localFirst): then they come after the others. */
export const CHAIN = /mcdonald|burger king|wendy'?s|dunkin|starbucks|\bsubway\b|domino'?s|pizza hut|papa john|little caesar|\bkfc\b|popeyes|chick-?fil-?a|taco bell|chipotle|five guys|shake shack|panera|\bihop\b|denny'?s|applebee|chili'?s|olive garden|red lobster|outback|tgi ?friday|buffalo wild wings|wingstop|checkers|\bsonic\b|arby'?s|jersey mike|jimmy john|panda express|dairy queen|baskin|cinnabon|auntie anne|krispy kreme|cheesecake factory|texas roadhouse|longhorn|crumbl|raising cane|7-?eleven|boston market|quiznos|qdoba|firehouse subs/i
export const howWePick = local => `Open now. Close to you. Friends and real visits count.${local ? ' Big chains come after local places, because you asked for that.' : ' Big chains and small places count the same.'} Nobody can pay.`

// ---- which places may be picked at all
const tagged = p => Array.isArray(p.diet) ? p.diet : []
const has = (p, ...k) => k.some(x => tagged(p).includes(x) || new RegExp(`\\b${x}\\b`, 'i').test(`${p.name} ${p.cuisine || ''}`))
/** What you skip -> what a place has to say about itself. A place that says nothing does not count. */
export const SKIPS = { meat: p => !has(p, 'vegetarian', 'vegan'), nothalal: p => !has(p, 'halal'), notkosher: p => !has(p, 'kosher') }
export const passes = (p, skip) => !(skip || []).some(s => SKIPS[s]?.(p))
/** Walking minutes, so that a drive never counts as closer than a walk. */
const way = r => (r.leg.mode === 'drive' ? 30 + r.leg.mins : r.leg.mins)
/** ctx = { mins (clock), adult, skip: ['nothalal'], gone: Set, shut: Set, passed: Set (this evening), no: ['pizza'] (foods nobody wants), localFirst, member, holiday (posted hours are often wrong: offered with Call first), day, me,
 *          extra: key => ({ friend: { name, when }, saved, clips, dish, stars, votes, paid, payers, visits, lastDays }), reach: minutes } */
export function canPick(rows, ctx) {
  const late = ctx.mins >= 1260 || ctx.mins < 300
  return rows.filter(r => { const { place: p, kind } = r; return kind !== 'closed' && !(late && kind === 'unknown' && !(ctx.holiday && p.hours)) && !p.gone && !ctx.gone?.has(p.key) && !ctx.shut?.has(p.key) && !ctx.passed?.has(p.key) && !/^demo-/.test(p.key)
    && !(p.kind === 'bars' && !ctx.adult) && passes(p, ctx.skip) && way(r) <= (ctx.reach || 12) })
}
/** The reach grows until there is something to choose from: a 12 minute walk, then 20, then 30, then a 15 minute drive. */
export function widen(rows, ctx, need = 6) { let l = []; for (const reach of [12, 20, 30, 45]) { l = canPick(rows, { ...ctx, reach }); if (l.length >= need) break } return l }
export const fits = (f, p, dish) => f.re.test(p.name) || f.re.test(p.cuisine || '') || (dish ? f.re.test(dish) : false)
const dishAt = (ctx, p) => ctx.extra?.(p.key)?.dish
/** The foods a place is good for, the one its name says first. */
export const foodsOf = (p, dish) => FOODS.filter(f => fits(f, p, dish)).sort((a, b) => b.re.test(p.name) - a.re.test(p.name))
export const goGet = (food, p) => (food ? (typeof food.say === 'function' ? food.say(p) : food.say) : null)

// ---- which foods to show, best first
const inTime = (f, m) => f.best.some(([a, b]) => (m >= a && m < b) || (m + 1440 >= a && m + 1440 < b))
/** taste = { pizza: { n: 3, at: ms } }. Half of it is forgotten after 30 days. */
export const liking = (taste, id, now) => { const t = taste?.[id]; return t ? Math.max(-3, Math.min(3, t.n * 0.5 ** ((now - t.at) / 2592e6))) : 0 }
export const learn = (taste, id, by, now) => ({ ...taste, [id]: { n: Math.max(-6, Math.min(6, liking(taste, id, now) + by)), at: now } })
/** -> [{ f, n (how many places), p }] */
export function foodsNow(rows, ctx, taste = {}, now = Date.now()) {
  return FOODS.map((f, i) => { const l = rows.filter(r => fits(f, r.place, dishAt(ctx, r.place))); return { f, n: l.length, p: (inTime(f, ctx.mins) ? 3 : 0) + liking(taste, f.id, now) + Math.min(1, l.length / 4) + (l.some(r => ctx.extra?.(r.place.key)?.clips) ? 1 : 0) + (f.own ? 0.25 : 0) - (l.some(r => r.kind === 'open') ? 0 : 1.5) + 0.8 * hash(`${ctx.day}|${ctx.me}|${f.id}`) - i / 100 } })
    .filter(x => x.n && x.p > -2 && !ctx.no?.includes(x.f.id)).sort((a, b) => b.p - a.p)
}

// ---- the taps. state = { out: [ids], win: id|null, taps, neither, nos: [ids you said neither to] }
export const start = (out = [], taps = 0) => ({ out, win: null, taps, neither: 0, nos: [] })
/** -> [a, b] to show, or null when it is time to name a place. tones = cut => colour. The two never share a picture, and not a colour or a way of eating while there is a choice. */
export function pair(s, foods, toneOf = f => f.cut) {
  const left = foods.filter(x => !s.out.includes(x.f.id) && x.f.id !== s.win), w = s.win ? foods.find(x => x.f.id === s.win) : null
  if (s.taps >= 3 || s.neither >= 2 || !left.length) return null
  const a = w || left[0], rest = left.filter(x => x !== a && x.f.cut !== a.f.cut), other = x => toneOf(x.f) !== toneOf(a.f)
  if (!rest.length) return null
  if (w && s.taps === 2) { const near = rest.find(x => x.f.group === a.f.group && other(x)); if (near) return [a.f, near.f] } // the last question is the fine one
  const b = rest.find(x => x.f.group !== a.f.group && other(x)) || rest.find(other) || rest[0]
  return [a.f, b.f]
}
export const tap = (s, [a, b], id) => (id === null ? { ...s, out: [...s.out, a.id, b.id, ...(s.win ? [s.win] : [])], win: null, neither: s.neither + 1, nos: [...new Set([...s.nos, a.id, b.id])] } : { ...s, win: id, out: [...s.out, id === a.id ? b.id : a.id], taps: s.taps + 1 })

// ---- the place
const hash = t => { let h = 2166136261; for (const c of t) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); return ((h ^ (h >>> 15)) >>> 0) / 4294967296 }
/** Higher is better. Paying is not in here and must never be: the test looks for it. */
export function score(r, ctx) {
  const p = r.place, x = ctx.extra?.(p.key) || {}; let s = -way(r) / 8
  if (r.kind === 'unknown') s -= 4
  if (x.friend) s += 3; if (x.saved) s += 2; if (x.clips) s += 1.5
  if (x.votes >= 3) s += Math.max(-1.5, Math.min(1.5, x.stars - 3.5))
  if (x.visits && x.lastDays < 7) s -= 2; else if (ctx.member && !x.visits) s += 0.7
  if (ctx.localFirst && CHAIN.test(`${p.name} ${p.brand || ''}`)) s -= 20
  return s + 0.4 * hash(`${ctx.day}|${ctx.me}|${p.key}`) // near ties change from day to day, not from tap to tap, and not the same for everybody
}
/** All places for this food (or, without one, for any food nobody refused), best first. how = null | 'closer' | 'cheaper' | 'new', the steer after "Another one". */
export function rank(food, rows, ctx, how = null) {
  let l = rows.filter(r => { if (ctx.passed?.has(r.place.key)) return false; const d = dishAt(ctx, r.place); if (food) return fits(food, r.place, d); if (!ctx.no?.length) return true; const f = foodsOf(r.place, d); return !f.length || f.some(z => !ctx.no.includes(z.id)) })
  if (l.some(r => r.kind === 'open')) l = l.filter(r => r.kind === 'open')
  if (how === 'closer') { const m = ctx.lastMins * 0.7, near = l.filter(r => way(r) <= m); l = near.length ? near : l.filter(r => way(r) < ctx.lastMins) }
  if (how === 'new') l = l.filter(r => !ctx.extra?.(r.place.key)?.visits)
  if (how === 'cheaper') return l.filter(r => ctx.extra?.(r.place.key)?.paid).sort((a, b) => ctx.extra(a.place.key).paid - ctx.extra(b.place.key).paid)
  return l.map(r => ({ r, s: score(r, ctx) })).sort((a, b) => b.s - a.s).map(x => x.r)
}
export const choose = (food, rows, ctx, how) => rank(food, rows, ctx, how).slice(0, 3)
/** Is this the only place for the food that is open? all = every place around, not only the ones we would offer: one that closes soon is still open, and one that did not tell us its hours may be. */
export const onlyOpen = (food, key, all, ctx, now) => { const l = all.filter(r => { if (r.place.gone || !fits(food, r.place, dishAt(ctx, r.place))) return false; const st = openState(r.place, now); return st.open || !st.known }); return l.length === 1 && l[0].place.key === key }
/** The places you were shown, in that order, without the ones that closed or are gone. From every place around: a new reach must not empty the list. */
export const stillThere = (seen, all) => seen.map(key => all.find(r => r.place.key === key && r.kind !== 'closed' && !r.place.gone)).filter(Boolean)
const PAID = ['', 'under $10', '$10 to 15', '$15 to 25', 'over $25']
const NOUN = { pizza: 'pizza', burger: 'burger', cheesesteak: 'cheesesteak', pasta: 'pasta', sushi: 'sushi', coffee: 'coffee', curry: 'curry', breakfast: 'breakfast', tacos: 'taco place', chicken: 'chicken place', noodles: 'noodle place', chinese: 'Chinese place', steak: 'grill' }
/** "The closest ... that is open", "The only ... open near you": a word for one of these. Never a bare "one" for a food: that says nothing else is open at all. */
export const noun = food => (food ? NOUN[food.id] || 'place like this' : 'place')
/** One true sentence, the strongest we have. '' when there is nothing true to add. ctx.first = the key of the closest open place for this food. */
export function reason(r, ctx, food) {
  const x = ctx.extra?.(r.place.key) || {}
  if (x.friend) return `${x.friend.name} went ${x.friend.when}.`
  if (x.saved) return 'You saved this one.'
  if (x.votes >= 3 && x.stars >= 4) return `${x.stars.toFixed(1)} from ${x.votes} people who went.`
  if (x.paid && (x.payers === 1 || x.most)) return x.payers === 1 ? `One person paid ${PAID[x.paid]}.` : `Most paid ${PAID[x.paid]}.`
  if (x.clips) return x.clips === 1 ? 'Somebody filmed it.' : `${x.clips} clips from people who went.`
  if (ctx.first === r.place.key && r.kind === 'open') return `The closest ${noun(food)} that is open.`
  return ctx.member && !x.visits ? 'You have not been here yet.' : ''
}
/** The next kitchen to open, when all are closed: { place, day, at } or null. hoursOf = parseHours. day 0 = today. Days a source named beat the week; past a holiday nobody spoke about we promise nothing (the rules of posted() in hours.js). */
export function firstOpen(rows, ctx, now, hoursOf) {
  let best = null
  rows.forEach(r => { const p = r.place, w = hoursOf(p.hours), named = now.ymd && p.facts?.days?.length && p.facts.of === p.hours ? p.facts.days : []; if (!w || p.gone || ctx.gone?.has(p.key) || (p.kind === 'bars' && !ctx.adult) || !passes(p, ctx.skip) || way(r) > 45) return
    for (let d = 0; d < 7; d++) { const date = now.ymd && dayAfter(now.ymd, d), said = named.find(z => z.day === date); if (!said && (d ? date && bigDay(date) : now.holiday)) return
      const t = (said ? said.ranges || [] : w[(now.day + d) % 7]).map(x => x[0]).filter(a => a + d * 1440 > now.mins).sort((a, b) => a - b)[0]; if (t === undefined) continue; const abs = t + d * 1440, s = abs + way(r) * 2; if (!best || s < best.s) best = { place: p, day: d, at: t, s, leg: r.leg }; break } })
  return best
}

// ---- when a friend went
const NY = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: 'numeric', day: 'numeric' }), noon = t => { const [m, d, y] = NY.format(t).split('/').map(Number); return Date.UTC(y, m - 1, d, 12) }
/** "today", "yesterday", "Friday", "last week"... in days of the calendar in Philadelphia, because a friend's visit comes as a day without a time. null = too long ago to say. */
export function whenWent(at, now = Date.now()) {
  const day = noon(at), n = Math.max(0, Math.round((noon(now) - day) / 864e5))
  return n >= 60 ? null : n < 1 ? 'today' : n < 2 ? 'yesterday' : n < 7 ? ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][new Date(day).getUTCDay()] : n < 14 ? 'last week' : n < 31 ? `${Math.round(n / 7)} weeks ago` : 'last month'
}

// ---- what the phone remembers. who = the account it belongs to: signing out or changing account starts again, joining as a guest keeps it.
const KEY = 'sb-taste-v1'
export function loadTaste(uid) { try { const x = JSON.parse(localStorage.getItem(KEY)); return x && (!x.who || x.who === uid) ? x.t || {} : {} } catch { return {} } }
export function saveTaste(uid, t) { try { localStorage.setItem(KEY, JSON.stringify({ who: uid || null, t })) } catch { /* full */ } }
/** Places passed over this evening, forgotten after 5 hours. */
const PASSED = new Map(), EVENING = 5 * 36e5
export const passPlace = key => PASSED.set(key, Date.now())
export const passedNow = () => new Set([...PASSED].filter(([, t]) => Date.now() - t < EVENING).map(x => x[0]))
