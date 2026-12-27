// fake-supabase.mjs — a small stand-in for the real server, for tests only (never shipped). It speaks just enough of
// Supabase's HTTP API for the real supabase-js client, and enforces the same rules: allowed columns, unique keys,
// check-in before posting or rating, friends-only sends, 150 m. It also answers as Overpass (OpenStreetMap).
//   node test/fake-supabase.mjs [port]     POST /__reset {scene, server, demo, flags, born, kid}   POST /__fail {match, times, status}   POST /__owner   GET /__db   GET /__log
//   scene 'empty'|'full'. server 'new' (default) = after plan2/sql 001 to 003, log_error of 009, 0-missing.sql and account v3: guests see no names, limits,
//   no birthday counts as under 18, friends' visits 3 hours late, find_person, the new functions. 'today' = the server before all that: those answer 404.
//   demo = what demo_on() says; it starts off, so the older scenes show real things only. flags = app_flags, for example {"posting":false,"email":true}.
//   sellers: 'scene' adds the small sellers of fake-sellers.mjs.
//   born = the birthday month of test.me: "1990-01" (default), "2011-05", or null for never asked. kid: true adds test.kid (15), who posted and is nobody's friend.
//   Everybody else in the scene is an adult. Email codes are always 123456 and sit in /__db under mails. /__log = every request since the reset.
import http from 'node:http'
import { readFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { randomUUID as uuid } from 'node:crypto'
import { sellers } from './fake-sellers.mjs'
const PORT = +(process.argv[2] || 5440), HERE = fileURLToPath(new URL('.', import.meta.url)), VID = HERE + '../src/parked/videos/', PIC = HERE + '../src/parked/photos/'
const HOME = { lat: 40.0362, lng: -75.0465 }, CODE = 'TEST-CODE'
const COLS = { profiles: 'tone', profile_plates: 'user_id pos place_id',
  places: 'osm_id name cuisine kind street area lat lng hours website phone created_by', clips: 'id user_id place_id kind media_path poster_path dish caption', likes: 'user_id clip_id', comments: 'user_id clip_id body', saves: 'user_id place_id',
  follows: 'follower followee', blocks: 'blocker blocked', reviews: 'user_id place_id stars body', sends: 'from_id to_id place_id clip_id note', reports: 'user_id clip_id comment_id reported_user review_id reason', events: 'user_id kind place_id clip_id', feedback: 'user_id body screen',
}
const UNIQ = { places: ['osm_id'], clips: ['id'], likes: ['user_id', 'clip_id'], saves: ['user_id', 'place_id'], follows: ['follower', 'followee'], blocks: ['blocker', 'blocked'], reviews: ['user_id', 'place_id'] }
const OWN = { clips: 'user_id', likes: 'user_id', comments: 'user_id', saves: 'user_id', follows: 'follower', blocks: 'blocker', reviews: 'user_id', sends: 'from_id', reports: 'user_id', events: 'user_id', feedback: 'user_id', places: 'created_by', checkins: 'user_id', profile_plates: 'user_id' }
const UPD = { profiles: 'username name photo_path tone', reviews: 'stars body', sends: 'answer', checkins: 'shared' }
const EVENTS = ['open', 'clip_view', 'go_there', 'maps_open', 'trip_start', 'im_here']
let db, files, users, fails, rules = 'new', demoOn = false, log = [], flags = {}, live = new Set(), tries = []
const FLAGS = { open_join: false, google: false, email: false, chat: false, ask: false, push: false, sellers: false, posting: true }
const isNew = () => rules === 'new'
const QUOTA = { places: [1440, 40], clips: [1440, 30], comments: [60, 60], feedback: [1440, 20], reports: [1440, 30], sends: [1440, 100], events: [1440, 3000], likes: [60, 400], saves: [60, 200], follows: [1440, 200], blocks: [1440, 200] } // minutes, how many
const at = mins => new Date(Date.now() - mins * 60000).toISOString()
const osm = [ // made-up places around HOME, only for tests
  ['node', 101, 'Test Taqueria', { amenity: 'restaurant', cuisine: 'mexican', opening_hours: 'Mo-Su 11:00-23:00', 'addr:street': 'Frankford Ave', 'addr:housenumber': '7000', phone: '+1 215 555 0101', website: 'https://example.com/taqueria' }, 0.0006, 0.0004],
  ['way', 102, 'Corner Coffee Test', { amenity: 'cafe', cuisine: 'coffee_shop', opening_hours: 'Mo-Fr 07:00-18:00; Sa,Su 08:00-16:00', 'addr:street': 'Cottman Ave' }, 0.0041, -0.003],
  ['node', 103, 'Night Owl Test Bar', { amenity: 'bar', opening_hours: 'Mo-Sa 16:00-02:00; Su off', 'addr:street': 'Princeton Ave' }, -0.006, 0.002],
  ['node', 104, 'No Hours Test Pizza', { amenity: 'fast_food', cuisine: 'pizza;italian' }, 0.002, 0.005],
  ['node', 105, 'Seasonal Test Grill', { amenity: 'restaurant', cuisine: 'american', opening_hours: 'Apr-Oct Mo-Su 11:00-21:00' }, -0.003, -0.006],
  ['node', 106, 'A Test Place With a Really Long Name That Wraps', { amenity: 'restaurant', cuisine: 'sushi', opening_hours: 'Tu-Su 12:00-15:00,17:00-22:00' }, 0.009, 0.001],
].map(([type, id, name, tags, a, b]) => ({ type, id, tags: { name, ...tags }, ...(type === 'node' ? { lat: HOME.lat + a, lon: HOME.lng + b } : { center: { lat: HOME.lat + a, lon: HOME.lng + b } }) }))

function person(username, name, admin = false, born = '1990-01', how = 'invite') { const id = uuid(); db.accounts.push({ user_id: id, born, how, email_ok_at: null }); users.push({ id, email: `${username.replace(/[._]/g, '')}@example.com`, password: 'password1' }); db.profiles.push({ id, username, name, photo_path: null, is_admin: admin, created_at: at(9999) }); return id }
function reset(scene = 'empty', o = {}) {
  db = Object.fromEntries(['profiles', 'places', 'clips', 'likes', 'comments', 'saves', 'follows', 'blocks', 'reviews', 'sends', 'reports', 'events', 'feedback', 'checkins', 'accounts', 'told', 'removals', 'errors', 'mails', 'profile_plates', 'sellers'].map(t => [t, []])); db.counts = {}; files = new Map(); users = []; fails = []; log = []; live = new Set(); tries = []; flags = { ...FLAGS, ...o.flags }
  const me = person('test.me', 'Test Me', false, o.born === undefined ? '1990-01' : o.born); if (o.sellers === 'scene') SELL.scene(me, person); if (scene === 'empty') return
  const [ana, bo, cy] = [person('test.ana', 'Test Ana'), person('test.bo', 'Test Bo'), person('test.cy', 'Test Cy')]
  const place = e => { const p = { id: uuid(), osm_id: `${e.type}/${e.id}`, name: e.tags.name, cuisine: (e.tags.cuisine || 'Bar').split(';')[0].replace(/_/g, ' ').replace(/^./, x => x.toUpperCase()), kind: { cafe: 'cafes', bar: 'bars' }[e.tags.amenity] || 'food', street: e.tags['addr:street'] || null, area: null, lat: e.lat ?? e.center.lat, lng: e.lon ?? e.center.lon, hours: e.tags.opening_hours || null, website: e.tags.website || null, phone: e.tags.phone || null, created_by: ana, created_at: at(9000) }; db.places.push(p); return p }
  const [t, c, b, z] = osm.slice(0, 4).map(place)
  const clip = (u, p, v, dish, caption, m) => { const id = uuid(), base = `${u}/${id}`; files.set('clips/' + base + '.mp4', { path: VID + v + '.mp4', type: 'video/mp4' }); files.set('clips/' + base + '.jpg', { path: VID + v + '.jpg', type: 'image/jpeg' }); db.clips.push({ id, user_id: u, place_id: p.id, kind: 'video', media_path: base + '.mp4', poster_path: base + '.jpg', dish, caption, created_at: at(m) }); return id }
  const c1 = clip(ana, t, 'v1', 'Steak plate', 'Ask for the green sauce.', 40); clip(bo, t, 'g1', 'Double burger', '', 300); clip(cy, c, 'b1', 'Brown sugar latte', 'Not too sweet, and it comes out hot.', 900); clip(ana, b, 'r1', 'Old fashioned', '', 2000); clip(me, z, 's1', 'Meat lovers', 'Mine, from Friday.', 3000)
  const ci = (u, p, m) => db.checkins.push({ id: uuid(), user_id: u, place_id: p.id, test: false, created_at: at(m), ...(isNew() && { shared: true, paid: null, good: null, day: nyDay(Date.now() - m * 6e4) }) }); ci(ana, t, 45); ci(bo, t, 310); ci(cy, c, 905); ci(ana, b, 2010); ci(me, z, 3010)
  const f = (a, x) => db.follows.push({ follower: a, followee: x, created_at: at(1) }); f(me, ana); f(ana, me); f(bo, me); f(me, cy)
  db.likes.push({ user_id: ana, clip_id: c1 }, { user_id: bo, clip_id: c1 }); db.comments.push({ id: uuid(), user_id: bo, clip_id: c1, body: 'Going this week.', created_at: at(30) })
  db.saves.push({ user_id: me, place_id: c.id }, { user_id: me, place_id: b.id }); db.reviews.push({ id: uuid(), user_id: ana, place_id: t.id, stars: 5, body: 'Two tacos were enough for me.', created_at: at(20) }, { id: uuid(), user_id: bo, place_id: t.id, stars: 4, body: null, created_at: at(200) })
  db.sends.push({ id: uuid(), from_id: ana, to_id: me, place_id: t.id, clip_id: c1, note: 'Friday?', answer: null, created_at: at(25) })
  if (o.kid) { const k = person('test.kid', 'Test Kid', false, `${new Date().getFullYear() - 15}-01`); clip(k, c, 'v1', 'Hot chocolate', 'With my cousins.', 500); ci(k, c, 510) }
}
// ---- what the SQL of this wave checks
const nyDay = (t = Date.now()) => new Date(t).toLocaleDateString('en-CA', { timeZone: 'America/New_York' }), acc = u => db.accounts.find(a => a.user_id === u)
const age = born => { if (!born) return null; const [y, m] = born.split('-').map(Number), [Y, M] = nyDay().split('-').map(Number); return Math.floor(((Y - y) * 12 + M - m - 1) / 12) } // whole years, from the end of the birth month
const badDate = (y, m) => !Number.isInteger(m) || m < 1 || m > 12 || y < 1901 || `${y}-${String(m).padStart(2, '0')}` > nyDay().slice(0, 7), ym = (y, m) => `${y}-${String(m).padStart(2, '0')}`
const kid = u => { const a = age(acc(u)?.born); return a === null || a < 18 }, member = u => !!u && db.profiles.some(p => p.id === u && !p.banned), follows = (a, b) => db.follows.some(f => f.follower === a && f.followee === b)
const sees = (id, u) => id === u || follows(id, u) || follows(u, id) || (!kid(id) && ['clips', 'reviews', 'comments'].some(t => db[t].some(r => r.user_id === id && !r.hidden)))
const canSee = (id, u) => !isNew() || admin(u) || (member(u) && !banned(id) && !blocked(id, u) && sees(id, u))
const mayPost = u => !isNew() || flags.posting || admin(u), H3 = 3 * 36e5, old = r => Date.now() - Date.parse(r.created_at), sharedTo = (r, u) => !r.test && r.shared !== false && old(r) > H3 && friends(u, r.user_id) && !blocked(u, r.user_id)
const MAILISH = /(.(gmail|yahoo|hotmail|outlook|icloud|protonmail|comcast|verizon)(\.?(com|net))?|.(aol|live|msn)\.?com|\.(com|net|org|edu|gov))$/i, goodName = u => /^[a-z0-9._]{3,24}$/.test(u || '') && !(isNew() && (/^demo[._]/.test(u) || MAILISH.test(u)))
const tooMany = (who, kind, max, mins, add) => { if (add) tries.push({ who, kind, at: Date.now() }); return tries.filter(t => t.who === who && t.kind === kind && t.at > Date.now() - mins * 6e4).length >= max }
const meters = (a, b) => { const r = x => x * Math.PI / 180, h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2; return 12742000 * Math.asin(Math.sqrt(h)) }
const friends = (a, b) => db.follows.some(f => f.follower === a && f.followee === b) && db.follows.some(f => f.follower === b && f.followee === a)
const blocked = (a, b) => db.blocks.some(x => (x.blocker === a && x.blocked === b) || (x.blocker === b && x.blocked === a))
const admin = u => !!db.profiles.find(p => p.id === u)?.is_admin, banned = u => !!db.profiles.find(p => p.id === u)?.banned
const seen = (r, u) => r.user_id === u || (!blocked(u, r.user_id) && (admin(u) || (!r.hidden && !(isNew() && banned(r.user_id)))))
const SEE = { saves: (r, u) => r.user_id === u, likes: (r, u) => r.user_id === u, profiles: (r, u) => canSee(r.id, u), checkins: (r, u) => r.user_id === u || (isNew() ? sharedTo(r, u) : friends(u, r.user_id)), sends: (r, u) => r.from_id === u || r.to_id === u, blocks: (r, u) => r.blocker === u, clips: seen, feed: seen, comments: seen, reviews: seen, events: () => false, feedback: () => false, reports: () => false }
const feed = u => db.clips.map(c => { const p = u === undefined || canSee(c.user_id, u) ? db.profiles.find(x => x.id === c.user_id) : { username: null, name: 'A member', photo_path: null }; return { ...c, username: p.username, name: p.name, photo_path: p.photo_path, like_count: db.likes.filter(l => l.clip_id === c.id).length, comment_count: db.comments.filter(x => x.clip_id === c.id).length } })
const jwt = (id, sid, how) => { const e = o => Buffer.from(JSON.stringify(o)).toString('base64url'); return `${e({ alg: 'HS256', typ: 'JWT' })}.${e({ sub: id, exp: Math.floor(Date.now() / 1000) + 3600, role: 'authenticated', session_id: sid, amr: [{ method: how, timestamp: 1 }] })}.x` }
const whoIs = u => ({ id: u.id, email: u.email, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: at(1) })
const session = (u, how = 'password', sid = uuid()) => { live.add(`${u.id} ${sid}`); return { access_token: jwt(u.id, sid, how), token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: `r-${how}.${u.id}.${sid}`, user: whoIs(u) } }
const endSessions = (id, keep) => { for (const k of live) if (k.startsWith(id + ' ') && k !== `${id} ${keep}`) live.delete(k) }
const cond = (k, v) => { const i = v.indexOf('.'), op = v.slice(0, i), x = v.slice(i + 1); return r => op === 'eq' ? String(r[k]) === x : op === 'in' ? x.slice(1, -1).split(',').map(s => s.replace(/"/g, '')).includes(String(r[k])) : op === 'ilike' ? new RegExp('^' + x.replace(/\\([_%])/g, '$1').replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/[%*]/g, '.*') + '$', 'i').test(r[k]) : false }
const er = (code, message, status) => Object.assign(new Error(message), { code, status })

function rest(m, table, q, body, u, one) {
  if (!u && !(m === 'GET' && table === 'places')) throw er('42501', 'not signed in', 401)
  const src = table === 'feed' ? feed(u) : ['accounts', 'told', 'removals', 'errors', 'mails', 'counts', 'sellers'].includes(table) ? null : db[table]; if (!src) throw er('42P01', 'no table ' + table, 404)
  const tests = []; for (const [k, v] of q) { if (['select', 'order', 'limit', 'offset', 'columns', 'on_conflict'].includes(k)) continue; tests.push(k === 'or' ? (l => r => l.some(f => f(r)))(v.slice(1, -1).split(',').map(x => { const i = x.indexOf('.'); return cond(x.slice(0, i), x.slice(i + 1)) })) : cond(k, v)) }
  const hit = r => tests.every(f => f(r)) && (!SEE[table] || SEE[table](r, u)), pick = l => { const c = q.get('select'); return !c || c === '*' ? l : l.map(r => Object.fromEntries(c.split(',').map(k => { if (!(k in r) && !`${COLS[table]} id created_at photo_path answer is_admin${isNew() ? ' gone_at shared' : ''}`.split(' ').includes(k)) throw er('42703', `column ${table}.${k} does not exist`, 400); return [k, r[k] ?? null] }))) }
  if (m === 'GET') { let l = src.filter(hit); const o = q.get('order'); if (o) { const [k, d] = o.split('.'); l = [...l].sort((a, b) => (a[k] < b[k] ? -1 : a[k] > b[k] ? 1 : 0) * (d === 'desc' ? -1 : 1)) } return pick(l.slice(0, +(q.get('limit') || 1000))) }
  if (m === 'POST') {
    const made = (Array.isArray(body) ? body : [body]).map(r => {
      const bad = Object.keys(r).filter(k => !COLS[table]?.split(' ').includes(k) || (isNew() && table === 'places' && ['website', 'phone', 'hours'].includes(k))); if (bad.length) throw er('42501', `permission denied for column ${bad} of ${table}`, 403)
      if (r[OWN[table]] !== u) throw er('42501', 'row-level security: ' + table, 403)
      if (banned(u)) throw er('42501', 'row-level security: banned', 403)
      const q = isNew() && QUOTA[table]; if (q && db[table].filter(x => x[OWN[table]] === u && Date.parse(x.created_at) > Date.now() - q[0] * 6e4).length >= q[1]) throw er('P0001', 'Too many at once. Try again later.', 400)
      if (isNew() && table === 'feedback' && (r.body || '').length > 1000) throw er('23514', 'too long', 400)
      const id = Object.values(r).find(x => /^demo-/.test(x)); if (id && table !== 'comments') throw er('22P02', `invalid input syntax for type uuid: "${id}"`, 400)
      if (['clips', 'comments', 'reviews'].includes(table) && !mayPost(u)) throw er('42501', 'new row violates row-level security policy "red_switch" for table "' + table + '"', 403)
      if (isNew() && table === 'comments') { const c = db.clips.find(x => x.id === r.clip_id); if (c && c.user_id !== u && kid(c.user_id) && !friends(c.user_id, u)) throw er('42501', 'new row violates row-level security policy "friends_of_minors" for table "comments"', 403) }
      if (UNIQ[table] && db[table].some(x => UNIQ[table].every(k => x[k] === r[k]))) throw er('23505', 'duplicate key value', 409)
      if (['clips', 'reviews'].includes(table) && !db.checkins.some(c => c.user_id === u && c.place_id === r.place_id)) throw er('42501', 'row-level security: check in first', 403)
      if (table === 'clips' && (!r.media_path?.startsWith(u + '/') || !files.has('clips/' + r.media_path) || (r.caption || '').length > 150)) throw er('23514', 'bad clip', 400)
      if (table === 'sends' && !friends(u, r.to_id)) throw er('42501', 'row-level security: friends only', 403)
      if (table === 'events' && !EVENTS.includes(r.kind)) throw er('23514', 'bad event', 400)
      if (table === 'comments' && !(r.body?.length >= 1 && r.body.length <= 200)) throw er('23514', 'bad comment', 400)
      return { id: uuid(), ...r, created_at: new Date().toISOString() }
    }); db[table].push(...made); return one ? pick(made) : pick(made)
  }
  const mine = r => hit(r) && (table === 'profiles' ? r.id === u : table === 'sends' ? r.to_id === u : r[OWN[table]] === u)
  if (m === 'PATCH') { const bad = Object.keys(body).filter(k => !UPD[table]?.split(' ').includes(k)); if (bad.length) throw er('42501', `permission denied for column ${bad} of ${table}`, 403); if (table === 'profiles' && body.username && db.profiles.some(p => p.username === body.username && p.id !== u)) throw er('23505', 'duplicate key value', 409); if (table === 'profiles' && body.username && !goodName(body.username)) throw er('23514', 'violates check constraint "profiles_username_check"', 400); const l = src.filter(mine); l.forEach(r => Object.assign(r, body)); return pick(l) }
  if (m === 'DELETE') { db[table] = src.filter(r => !mine(r)); if (table === 'clips') { const ids = new Set(db.clips.map(c => c.id)); db.likes = db.likes.filter(l => ids.has(l.clip_id)); db.comments = db.comments.filter(l => ids.has(l.clip_id)) } return [] }
}
const who = id => { const p = db.profiles.find(x => x.id === id); return { username: p.username, name: p.name, photo_path: p.photo_path } }
const day = t => t.slice(0, 10) + 'T00:00:00+00:00', nobody = r => (isNew() ? { user_id: r.id, username: null, name: 'A member', photo_path: null, created_at: day(r.created_at) } : {}) // guests see food, not people
const RPC = { guest_feed: () => feed().filter(c => !c.hidden && !banned(c.user_id)).sort((a, b) => (a.created_at < b.created_at ? 1 : -1)).map(c => ({ ...c, ...nobody(c) })),
guest_reviews: a => db.reviews.filter(r => r.place_id === a.p_place && !r.hidden && !banned(r.user_id)).map(r => ({ user_id: r.user_id, stars: r.stars, body: r.body, created_at: r.created_at, ...who(r.user_id), ...nobody(r) })), check_in(a, u) {
  if (!u || (isNew() && banned(u))) return { ok: false, reason: 'signin' }; const p = db.places.find(x => x.id === a.p_place), me = db.profiles.find(x => x.id === u); if (!p) return { ok: false, reason: 'unknown' }
  if (SELL.notOut(p.id)) throw er('P0001', 'Not out right now.', 400)
  let test = false; if (a.p_lat == null) return { ok: false, reason: 'nolocation' }; const d = meters({ lat: a.p_lat, lng: a.p_lng }, p)
  if (me.is_admin) test = d > 150; else { if (a.p_accuracy > 200) return { ok: false, reason: 'inaccurate' }; if (d > 150) return { ok: false, reason: 'far', meters: Math.round(d) } }
  const mine = db.checkins.filter(c => c.user_id === u && c.place_id === p.id); if (mine.some(c => Date.parse(c.created_at) > Date.now() - 20 * 36e5 && new Date(c.created_at).toDateString() === new Date().toDateString())) return { ok: false, reason: 'today' }
  if (isNew() && db.checkins.filter(c => c.user_id === u && old(c) < 864e5).length >= 25) throw er('P0001', 'Too many at once. Try again later.', 400)
  const id = uuid(); db.checkins.push({ id, user_id: u, place_id: p.id, test, created_at: new Date().toISOString(), ...(isNew() && { shared: !kid(u), paid: null, good: null, day: nyDay() }) }); return { ok: true, first: !mine.length, test, ...(isNew() && { id }) }
} }
const own = u => { if (!db.profiles.find(p => p.id === u)?.is_admin) throw er('42501', 'owner only', 403) }, resets = new Map(), invites = [{ code: CODE, label: null, uses: 3, max_uses: 50, active: true }], T = { clip: 'clips', comment: 'comments', review: 'reviews', person: 'profiles' }, key = r => (r.clip_id ? ['clip', r.clip_id] : r.comment_id ? ['comment', r.comment_id] : r.review_id ? ['review', r.review_id] : ['person', r.reported_user])
Object.assign(RPC, {
  owner_desk(a, u) { own(u); const seen = {}; db.reports.filter(r => !r.handled_at).forEach(r => { const [kind, id] = key(r), x = db[T[kind]].find(y => y.id === id), p = db.profiles.find(y => y.id === (x.user_id || id)); const g = seen[id] ||= { kind, id, n: 0, last: r.created_at, reasons: [], username: p.username, author: p.id, body: x.body || x.caption, media_path: x.media_path, poster_path: x.poster_path, media: x.kind, hidden: !!x.hidden, by_owner: !!p.is_admin }; g.n++; g.reasons.push(r.reason) })
    return { stats: { members: db.profiles.length - 1, active7: 2, back: 1, went: 3, checkins: db.checkins.length, clips: db.clips.length }, reports: Object.values(seen), feedback: db.feedback.map(f => ({ ...f, username: who(f.user_id).username })), people: db.profiles.map(p => ({ ...p, banned: !!p.banned, seen: null, clips: 0, checkins: 0 })), invites } },
  owner_act(a, u) { own(u); const x = db[T[a.p_kind]].find(y => y.id === a.p_id); if (/ban/.test(a.p_do)) x.banned = a.p_do === 'ban'; else if (a.p_kind !== 'person') x.hidden = a.p_do === 'hide'; db.reports.forEach(r => { if (key(r)[1] === a.p_id) r.handled_at = at(0) }); return null },
  owner_invite(a, u) { own(u); invites.unshift({ code: 'BITE-NEWLINK', label: a.p_label, uses: 0, max_uses: a.p_max, active: true }); return 'BITE-NEWLINK' }, owner_invite_off(a, u) { own(u); invites.find(i => i.code === a.p_code).active = false; return null },
})
// New on the server, missing on today's one.
const LATER = {
  demo_on: () => demoOn, owner_demo(a, u) { own(u); demoOn = !!a.p_on; return null },
  owner_place_off(a, u) { own(u); const gone = new Set(db.clips.filter(c => c.place_id === a.p_id).map(c => c.id)); ['clips', 'checkins', 'reviews', 'saves', 'sends', 'events'].forEach(t => { db[t] = db[t].filter(r => r.place_id !== a.p_id) }); ['likes', 'comments'].forEach(t => { db[t] = db[t].filter(r => !gone.has(r.clip_id)) }); db.places = db.places.filter(p => p.id !== a.p_id); return null },
}
const place = id => db.places.find(p => p.id === id), GUESTS = 'guest_feed guest_reviews demo_on check_in app_flags place_news place_says ask_removal count_it log_error'.split(' ')
const SELL = sellers({ db: () => db, files: () => files, flags: () => flags, uuid, member, admin, banned, own, HOME, born: u => acc(u)?.born, age: u => age(acc(u)?.born) })
Object.assign(LATER, SELL.rpc); GUESTS.push('sellers_checked')
const COUNT = 'open open_inapp pick_open pick_show pick_pass pick_go pick_none pick_went group_pick go went join_open plan_open'.split(' ')
// 002, 003 (find_person, friend_visits), 0-missing and log_error. Same names, same answers, also when they say no.
Object.assign(LATER, {
  app_flags: () => ({ demo: demoOn, ...flags }),
  owner_flag(a, u) { own(u); if (a.p_key === 'demo') { demoOn = !!a.p_on; return null } if (!(a.p_key in FLAGS)) throw er('22023', 'no such switch', 400); flags[a.p_key] = !!a.p_on; return null },
  set_birthday(a, u) {
    if (!member(u)) return { ok: false, reason: 'signin' }; if (badDate(a.p_year, a.p_month)) return { ok: false, reason: 'date' }; const x = acc(u); if (x.born) return { ok: false, reason: 'already' }
    x.born = ym(a.p_year, a.p_month); if (age(x.born) < 13) { const p = db.profiles.find(y => y.id === u); if (!p.is_admin) p.banned = true; return { ok: false, reason: 'age' } } return { ok: true }
  },
  owner_birthday_clear(a, u) { own(u); acc(a.p_user).born = null; return null },
  my_account(a, u) { const x = acc(u), y = users.find(z => z.id === u); return x && { birthday: !!x.born, adult: !!x.born && age(x.born) >= 18, email: y.email, email_ok: !!x.email_ok_at, how: x.how, ways: ['email'], devices: [...live].filter(k => k.startsWith(u + ' ')).length } },
  my_data(a, u) { const rows = {}; Object.entries({ likes: 'user_id', saves: 'user_id', checkins: 'user_id', clips: 'user_id', comments: 'user_id', reviews: 'user_id', events: 'user_id', feedback: 'user_id' }).forEach(([t, k]) => { const l = db[t].filter(r => r[k] === u); if (l.length) rows['public.' + t] = l }); return { made_at: new Date().toISOString(), email: users.find(x => x.id === u).email, profile: db.profiles.find(p => p.id === u), rows, files: [...files.keys()].filter(k => k.split('/')[1] === u) } },
  find_person(a, u) { if (!member(u)) return []; if (tooMany(u, 'find', 41, 60, true)) throw er('P0001', 'Too many at once. Try again later.', 400); return db.profiles.filter(p => p.username === (a.p_username || '').trim().toLowerCase() && !p.banned && !blocked(u, p.id)).map(({ id, username, name, photo_path }) => ({ id, username, name, photo_path })) },
  friend_visits: (a, u) => (!member(u) ? [] : db.checkins.filter(c => c.user_id !== u && sharedTo(c, u) && old(c) < 90 * 864e5).sort((x, y) => (x.created_at < y.created_at ? 1 : -1)).slice(0, 200).map(c => ({ user_id: c.user_id, place_id: c.place_id, day: c.day }))),
  place_tell(a, u) {
    if (!member(u)) return { ok: false, reason: 'signin' }; const p = place(a.p_place); if (!['gone', 'shut', 'wrong'].includes(a.p_what) || !p) return { ok: false, reason: 'bad' }
    const mine = db.told.filter(t => t.user_id === u); if (mine.filter(t => old(t) < 864e5).length >= 10) return { ok: false, reason: 'slow' }
    if (!mine.some(t => t.place_id === p.id && t.what === a.p_what && old(t) < 12 * 36e5)) db.told.push({ id: db.told.length + 1, place_id: p.id, user_id: u, what: a.p_what, created_at: new Date().toISOString() })
    if (a.p_what === 'gone' && (new Set(db.told.filter(t => t.place_id === p.id && t.what === 'gone').map(t => t.user_id)).size >= 2 || admin(u))) p.gone_at ||= new Date().toISOString()
    return { ok: true }
  },
  owner_place_gone(a, u) { own(u); const p = place(a.p_place); if (p) p.gone_at = a.p_gone ? new Date().toISOString() : null; if (!a.p_gone) db.told = db.told.filter(t => !(t.place_id === a.p_place && t.what === 'gone')); return null },
  place_news: () => [...db.places.filter(p => p.gone_at).map(p => ({ place_id: p.id, osm_id: p.osm_id, what: 'gone', at: p.gone_at })), ...db.places.filter(p => !p.gone_at).flatMap(p => { const l = db.told.filter(t => t.place_id === p.id && t.what === 'shut' && old(t) < H3); return l.length ? [{ place_id: p.id, osm_id: p.osm_id, what: 'shut', at: l.at(-1).created_at }] : [] })],
  visit_more(a, u) {
    const { p_paid: paid = null, p_good: good = null } = a, c = db.checkins.filter(x => x.user_id === u && x.place_id === a.p_place && !x.test && old(x) < 14 * 864e5).sort((x, y) => (x.created_at < y.created_at ? 1 : -1))[0]; if (!c) return false
    if ((paid !== null && !(paid >= 1 && paid <= 4)) || (good !== null && !['date', 'kids', 'group', 'quick'].includes(good))) throw er('23514', 'violates check constraint', 400); if (paid !== null) c.paid = paid; if (good !== null) c.good = good; return true
  },
  place_says: a => (a.p_places || []).slice(0, 60).flatMap(id => {
    const l = [...db.checkins].sort((x, y) => (x.created_at < y.created_at ? 1 : -1)).filter(c => c.place_id === id && !c.test && (c.paid || c.good)), one = l.filter((c, i) => l.findIndex(x => x.user_id === c.user_id) === i); if (!one.length) return []
    const n = {}; one.forEach(c => { if (c.good) n[c.good] = (n[c.good] || 0) + 1 }); return [{ place_id: id, paid: [1, 2, 3, 4].map(k => one.filter(c => c.paid === k).length), good: Object.fromEntries(Object.entries(n).filter(x => x[1] >= 2)) }]
  }),
  ask_removal(a) {
    if (!['intimate', 'child', 'me', 'copyright', 'other'].includes(a.p_kind)) return { ok: false, reason: 'kind' }; const c = (a.p_contact || '').trim(); if (c.length < 5 || c.length > 120) return { ok: false, reason: 'contact' }; if (a.p_true !== true) return { ok: false, reason: 'true' }
    if (db.removals.length >= 5) return { ok: false, reason: 'slow' } // 5 a day from one address; here everybody has the same one
    const x = db.clips.find(y => y.id === a.p_clip), id = 1001 + db.removals.length; db.removals.push({ id, clip_id: x?.id || null, link: a.p_link || null, kind: a.p_kind, words: a.p_words || null, name: a.p_name || null, contact: c, created_at: new Date().toISOString(), done_at: null })
    if (x && ['intimate', 'child'].includes(a.p_kind)) x.hidden = true; return { ok: true, number: id }
  },
  owner_removals(a, u) { own(u); return db.removals.filter(r => !r.done_at).map(r => { const c = db.clips.find(x => x.id === r.clip_id); return { id: r.id, kind: r.kind, clip_id: r.clip_id, media_path: c?.media_path || null, poster_path: c?.poster_path || null, hidden: c ? !!c.hidden : null, link: r.link, words: r.words, name: r.name, contact: r.contact, at: r.created_at, due: new Date(Date.parse(r.created_at) + 48 * 36e5).toISOString() } }) },
  owner_removal_done(a, u) { own(u); const r = db.removals.find(x => x.id === a.p_id); if (r) { r.done_at = new Date().toISOString(); r.done = a.p_done } return null },
  count_it(a) { if (COUNT.includes(a.p_what)) { const d = db.counts[nyDay()] ||= {}; d[a.p_what] = (d[a.p_what] || 0) + 1 } return null },
  owner_counts(a, u) { own(u); const g = {}; db.told.forEach(t => { const p = place(t.place_id); if (!p || p.gone_at) return; const x = g[t.place_id + t.what] ||= { id: p.id, name: p.name, what: t.what, who: new Set(), last: t.created_at }; x.who.add(t.user_id); x.last = t.created_at }); return { days: Object.entries(db.counts).sort((x, y) => (x[0] < y[0] ? 1 : -1)).map(([day, n]) => ({ day, n })), told: Object.values(g).map(({ who, ...x }) => ({ ...x, people: who.size })) } },
  log_error(a, u) { if (db.errors.length < 200) db.errors.push({ user_id: u, place: (a.p_where ?? '?').slice(0, 80), message: (a.p_message ?? '?').replace(/[A-Za-z0-9_-]{24,}|[^\s@]+@[^\s@]+/g, '(cut)').slice(0, 300), version: a.p_version?.slice(0, 20) ?? null, created_at: new Date().toISOString() }); return null },
  owner_health(a, u) { own(u); return { db_mb: 21, files_mb: 40, files: files.size, views_week: db.events.filter(e => e.kind === 'clip_view').length, avg_clip_mb: 3.9, push_waiting: 0, errors: db.errors.map(e => ({ place: e.place, message: e.message, version: e.version, n: 1, last: e.created_at })), orphans: [] } },
})
// The account function: v3 for 'new', what is live now for 'today' (no birthday, no finish, no prove).
function account(b, u, tok) {
  const no = (reason, st = isNew() ? 200 : 400) => [st, { ok: false, reason }]
  if (b.action === 'resetlink') { own(u); const t = (uuid() + uuid()).replace(/-/g, ''); resets.set(t, b.user); return [200, { ok: true, token: t }] }
  if (b.action === 'reset') { const id = resets.get(b.token), x = users.find(y => y.id === id); if (!x) return [200, { ok: false, reason: 'link' }]; resets.delete(b.token); x.password = b.password; endSessions(id); return [200, { ok: true, email: x.email }] }
  if (b.action === 'delete') { if (!u) return no('signin', 401); SELL.left(u); Object.keys(db).filter(t => Array.isArray(db[t])).forEach(t => { db[t] = db[t].filter(r => ![r.user_id, r.follower, r.followee, r.blocker, r.blocked, r.from_id, r.to_id, t === 'profiles' && r.id].includes(u)) }); [...files.keys()].forEach(k => { if (k.split('/')[1] === u) files.delete(k) }); users = users.filter(x => x.id !== u); endSessions(u); return [200, { ok: true }] }
  if (isNew() && b.action === 'prove') {
    if (!u) return no('signin', 401); if (!['otp', 'recovery', 'email_change', 'oauth'].includes(tok?.amr?.[0]?.method)) return no('proof'); const x = acc(u); if (!x) return [200, { ok: true, profile: false }]; if (x.email_ok_at) return [200, { ok: true, profile: true }]
    x.email_ok_at = new Date().toISOString(); const was = claims(b.was); if (was?.sub === u && was.amr?.[0]?.method === 'password') return [200, { ok: true, profile: true }]
    users.find(y => y.id === u).password = uuid(); endSessions(u, tok.session_id); return [200, { ok: true, profile: true, new_password: true }]
  }
  if (isNew() && !['join', 'finish'].includes(b.action)) return no('action', 400)
  const y = Number.isInteger(b.year) ? b.year : null, m = Number.isInteger(b.month) ? b.month : null, name = (b.name || '').trim()
  if ((!isNew() || y === null) && b.age13 !== true) return no('age'); if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(b.email || '')) return no('email'); if ((b.password || '').length < 8 || b.password.length > 72) return no('password'); if (!goodName(b.username)) return no('username'); if (!name || name.length > 30) return no('name')
  if (isNew() && tooMany('ip', 'code', 10, 15, false)) return no('slow', 429)
  if (b.code !== CODE && !(isNew() && flags.open_join && !b.code)) { tooMany('ip', 'code', 10, 15, true); return no('code') }
  if (!isNew() && db.profiles.some(p => p.username === b.username)) return no('username_taken'); if (users.some(x => x.email === b.email)) return no('email_taken')
  if (isNew() && y !== null && (badDate(y, m) || age(ym(y, m)) < 13)) return no('age'); if (db.profiles.some(p => p.username === b.username)) return no('username_taken')
  const id = person(b.username, name, false, y === null ? null : ym(y, m), b.code ? 'invite' : 'open'), x = users.find(z => z.id === id); x.email = b.email; x.password = b.password; return [200, { ok: true }]
}
const claims = t => { try { return JSON.parse(Buffer.from(t.split('.')[1], 'base64url').toString()) } catch { return null } }
// Sign-in, codes by email, passwords. As the real one: no answer ever says whether an email is known, except when you change to one that is taken.
const bad = (st, code, msg) => [st, { code, error_code: code, msg }]
function authApi(m, p, q, b, u, tok) {
  if (p === 'token') {
    if (q.get('grant_type') === 'password') { const x = users.find(y => y.email === b.email && y.password === b.password); return x ? [200, session(x)] : bad(400, 'invalid_credentials', 'Invalid login credentials') }
    const [, how, id, sid] = /^r-([a-z_]+)\.([^.]+)\.(.+)$/.exec(b.refresh_token || '') || [], x = users.find(y => y.id === id); return x && live.has(`${id} ${sid}`) ? [200, session(x, how, sid)] : bad(400, 'refresh_token_not_found', 'Invalid Refresh Token: Refresh Token Not Found')
  }
  const mail = (type, to) => { if (db.mails.filter(x => x.to === to && old(x) < 6e4).length) return bad(429, 'over_email_send_rate_limit', 'For security purposes, you can only request this after 60 seconds.'); db.mails.push({ type, to, code: '123456', used: false, created_at: new Date().toISOString() }); return [200, {}] }
  if (p === 'recover') return users.some(x => x.email === b.email) ? mail('recovery', b.email) : [200, {}]
  if (p === 'otp') return users.some(x => x.email === b.email) ? mail('email', b.email) : b.create_user === false ? bad(422, 'otp_disabled', 'Signups not allowed for otp') : [200, {}]
  if (p === 'verify') {
    const c = db.mails.findLast(x => x.to === b.email && x.type === b.type && !x.used); if (!c || c.code !== b.token || old(c) > 36e5) return bad(403, 'otp_expired', 'Token has expired or is invalid')
    c.used = true; const x = users.find(y => (b.type === 'email_change' ? y.id === c.user : y.email === b.email)); if (b.type === 'email_change') x.email = b.email; return [200, session(x, b.type === 'email' ? 'otp' : b.type)]
  }
  if (p === 'logout') { if (u) { const s = q.get('scope') || 'global'; if (s === 'global') endSessions(u); else if (s === 'others') endSessions(u, tok?.session_id); else live.delete(`${u} ${tok?.session_id}`) } return [204] }
  if (p === 'user') {
    const x = users.find(y => y.id === u); if (!x) return bad(403, 'session_not_found', 'Session from session_id claim in JWT does not exist'); if (m !== 'PUT') return [200, whoIs(x)]
    if (b.password) { if (b.password.length < 8) return bad(422, 'weak_password', 'Password should be at least 8 characters.'); if (b.password === x.password) return bad(422, 'same_password', 'New password should be different from the old password.'); x.password = b.password }
    if (b.email && b.email !== x.email) { if (users.some(y => y.email === b.email)) return bad(422, 'email_exists', 'A user with this email address has already been registered'); if (!/.+@.+\..+/.test(b.email)) return bad(400, 'email_address_invalid', 'Email address is invalid'); const r = mail('email_change', b.email); if (r[0] !== 200) return r; db.mails.at(-1).user = u }
    return [200, whoIs(x)]
  }
  return [200, {}]
}
reset(process.env.SCENE)
http.createServer(async (req, res) => {
  const U = new URL(req.url, 'http://x'), p = U.pathname, chunks = []; for await (const c of req) chunks.push(c); const raw = Buffer.concat(chunks)
  const H = { connection: 'close', 'access-control-allow-origin': '*', 'access-control-allow-headers': '*, authorization, content-type, apikey, x-client-info, prefer, accept-profile, content-profile, cache-control, x-supabase-api-version, range', 'access-control-allow-methods': '*, PATCH, DELETE, PUT', 'access-control-expose-headers': '*' }
  const out = (s, b, h = {}) => { res.writeHead(s, { ...H, 'content-type': 'application/json', ...h }); res.end(b === undefined ? undefined : Buffer.isBuffer(b) ? b : JSON.stringify(b)) }
  if (req.method === 'OPTIONS') return out(204)
  const js = () => { try { return JSON.parse(raw.toString() || '{}') } catch { return {} } }
  const tok = claims(req.headers.authorization); let u = tok?.sub || null; if (u && !users.some(x => x.id === u)) u = null
  if (!p.startsWith('/__')) log.push({ method: req.method, url: decodeURIComponent(req.url), body: raw.length < 20000 && !/^(video|image)/.test(req.headers['content-type'] || '') ? raw.toString() : `${raw.length} bytes` })
  try {
    if (p === '/__log') return out(200, log)
    if (p === '/__reset') { rules = js().server || 'new'; demoOn = !!js().demo; reset(js().scene, js()); return out(200, { ok: true }) } if (p === '/__owner') { db.profiles[0].is_admin = true; return out(200, {}) } if (p === '/__fail') { fails.push(js()); return out(200, {}) } if (p === '/__db') return out(200, { ...db, files: [...files.keys()], demoOn })
    const f = fails.find(x => x.times > 0 && (req.method + ' ' + p).includes(x.match)); if (f) { f.times--; if (f.status) return out(f.status, { message: 'injected' }); return req.socket.destroy() }
    if (p === '/style') return out(200, { version: 8, sources: {}, layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#222' } }] })
    if (p.startsWith('/routed-')) { const [a, b] = p.split('/').pop().split(';').map(x => x.split(',').map(Number)); const d = meters({ lng: a[0], lat: a[1] }, { lng: b[0], lat: b[1] }) * 1.3; return out(200, { routes: [{ distance: d, duration: d / (p.includes('foot') ? 1.3 : 7), geometry: { coordinates: [a, [a[0], b[1]], b] } }] }) }
    if (p === '/overpass-down') return out(504, {})
    if (p === '/overpass') { const q = new URLSearchParams(raw.toString()).get('data') || '', a = /around:(\d+),([\d.-]+),([\d.-]+)/.exec(q), nm = /"name"~"([^"]+)"/.exec(q), one = /(node|way)\((\d+)\)/.exec(q); return out(200, { elements: osm.filter(e => one ? e.type === one[1] && String(e.id) === one[2] : meters({ lat: +a[2], lng: +a[3] }, { lat: e.lat ?? e.center.lat, lng: e.lon ?? e.center.lon }) <= +a[1] && (!nm || new RegExp(nm[1], 'i').test(e.tags.name))) }) }
    if (p.startsWith('/auth/v1/')) return out(...authApi(req.method, p.slice(9), U.searchParams, js(), u, tok))
    if (p === '/functions/v1/account') return out(...account(js(), u, tok))
    if (p.startsWith('/rest/v1/rpc/')) { const f = RPC[p.slice(13)] || (isNew() && LATER[p.slice(13)]); if (f && !u && isNew() && !GUESTS.includes(p.slice(13))) throw er('42501', 'permission denied for function ' + p.slice(13), 401); return f ? out(200, f(js(), u) ?? null) : out(404, { code: 'PGRST202', message: `Could not find the function public.${p.slice(13)}` }) }
    if (p.startsWith('/rest/v1/')) { const one = /vnd\.pgrst\.object/.test(req.headers.accept || ''), rep = /return=representation/.test(req.headers.prefer || ''), r = rest(req.method, p.slice(9), U.searchParams, req.method === 'POST' || req.method === 'PATCH' ? js() : null, u, one); if (req.method !== 'GET' && !rep) return out(req.method === 'POST' ? 201 : 204); return one ? (r.length === 1 ? out(200, r[0]) : out(406, { code: 'PGRST116', message: 'rows', details: `The result contains ${r.length} rows` })) : out(200, r) }
    // The private bucket "papers": the seller's own folder and the owner, a signed address to open one.
    if (p.startsWith('/storage/v1/object/sign/papers/')) { const path = decodeURIComponent(p.slice(31)); if (req.method === 'GET') { const x = U.searchParams.get('token') && files.get('papers/' + path); return x ? out(200, x.buf, { 'content-type': x.type }) : out(400, { message: 'not found' }) }
      return u && (path.split('/')[0] === u || admin(u)) && files.has('papers/' + path) ? out(200, { signedURL: `/object/sign/papers/${p.slice(31)}?token=x` }) : out(400, { statusCode: '404', error: 'not_found', message: 'Object not found' }) }
    if (p.startsWith('/storage/v1/object/papers/') && req.method === 'POST') { const path = decodeURIComponent(p.slice(26)), type = req.headers['content-type']; if (!SELL.mayUpload(u, path)) return out(403, { message: 'row-level security' }); if (!/^(image\/(jpeg|png|webp)|application\/pdf)$/.test(type)) return out(415, { message: 'mime type not supported' }); if (raw.length > 8 * 1048576) return out(413, { message: 'exceeded the maximum allowed size' }); if (files.has('papers/' + path)) return out(400, { statusCode: '409', error: 'Duplicate', message: 'The resource already exists' }); files.set('papers/' + path, { buf: raw, type }); return out(200, { Key: 'papers/' + path }) }
    if (p.startsWith('/storage/v1/object/public/')) { const k = decodeURIComponent(p.slice(26)), x = !k.startsWith('papers/') && files.get(k); if (!x) return out(404, {}); const b = x.buf || readFileSync(x.path), rg = /bytes=(\d+)-(\d*)/.exec(req.headers.range || ''); if (rg) { const a = +rg[1], z = rg[2] ? +rg[2] : b.length - 1; return out(206, b.subarray(a, z + 1), { 'content-type': x.type, 'accept-ranges': 'bytes', 'content-range': `bytes ${a}-${z}/${b.length}` }) } return out(200, b, { 'content-type': x.type, 'accept-ranges': 'bytes' }) }
    // Only what you may see comes back, so a refused delete or list looks like an empty one, as on the real server.
    const may = path => !!u && (path.split('/')[0] === u || p.includes('/object/shops') || (isNew() && admin(u)))
    if (p.startsWith('/storage/v1/object/list/')) { const b = p.slice(24), dir = js().prefix.replace(/\/$/, '') + '/'; return out(200, [...files.keys()].filter(k => k.startsWith(b + '/' + dir)).map(k => k.slice(b.length + 1)).filter(may).map(k => ({ name: k.slice(dir.length), id: k })).slice(0, js().limit || 100)) }
    if (p.startsWith('/storage/v1/object/')) { const k = decodeURIComponent(p.slice(19)); if (u && req.method !== 'DELETE' && /^shops\/[0-9a-f-]{36}\/[A-Za-z0-9._-]{1,80}$/.test(k)) { files.set(k, { buf: raw, type: req.headers['content-type'] }); return out(200, { Key: k }) } if (req.method === 'DELETE') return out(200, (js().prefixes || []).filter(x => may(x) && files.delete(k + '/' + x)).map(name => ({ name })))
      if (!u || k.split('/')[1] !== u || banned(u) || (isNew() && (k.split('/').length !== 3 || [...files.keys()].filter(x => x.startsWith(k.split('/').slice(0, 2).join('/') + '/')).length >= 300))) return out(403, { message: 'row-level security' }); if (files.has(k)) return out(400, { statusCode: '409', error: 'Duplicate', message: 'The resource already exists' }); files.set(k, { buf: raw, type: req.headers['content-type'] }); return out(200, { Key: k }) }
    out(404, { message: 'nothing at ' + p })
  } catch (e) { if (!e.code) console.error(e); out(e.status || 500, { code: e.code, message: e.message }) }
}).listen(PORT, () => console.log('fake supabase on', PORT, existsSync(PIC) ? '' : ''))
