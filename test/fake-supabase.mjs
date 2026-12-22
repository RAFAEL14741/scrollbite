// fake-supabase.mjs — a small stand-in for the real server, for tests only (never shipped). It speaks just enough of
// Supabase's HTTP API for the real supabase-js client, and enforces the same rules: allowed columns, unique keys,
// check-in before posting or rating, friends-only sends, 150 m. It also answers as Overpass (OpenStreetMap).
//   node test/fake-supabase.mjs [port]     POST /__reset {scene:'empty'|'full', server:'new'|'today', demo:false}   POST /__fail {match, times}   GET /__db   GET /__log
// server 'new' (default) = after the security SQL and the demo switch: guests see no names, daily limits, no contact details on places,
// banned people's things are gone, the owner can delete files and places. 'today' = the server as it is before that SQL is run.
// demo = what demo_on() says. It starts off, so the older scenes show real things only. /__log = every request since the reset.
import http from 'node:http'
import { readFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { randomUUID as uuid } from 'node:crypto'
const PORT = +(process.argv[2] || 5440), HERE = fileURLToPath(new URL('.', import.meta.url)), VID = HERE + '../src/parked/videos/', PIC = HERE + '../src/parked/photos/'
const HOME = { lat: 40.0362, lng: -75.0465 }, CODE = 'TEST-CODE'
const COLS = {
  places: 'osm_id name cuisine kind street area lat lng hours website phone created_by', clips: 'id user_id place_id kind media_path poster_path dish caption', likes: 'user_id clip_id', comments: 'user_id clip_id body', saves: 'user_id place_id',
  follows: 'follower followee', blocks: 'blocker blocked', reviews: 'user_id place_id stars body', sends: 'from_id to_id place_id clip_id note', reports: 'user_id clip_id comment_id reported_user review_id reason', events: 'user_id kind place_id clip_id', feedback: 'user_id body screen',
}
const UNIQ = { places: ['osm_id'], clips: ['id'], likes: ['user_id', 'clip_id'], saves: ['user_id', 'place_id'], follows: ['follower', 'followee'], blocks: ['blocker', 'blocked'], reviews: ['user_id', 'place_id'] }
const OWN = { clips: 'user_id', likes: 'user_id', comments: 'user_id', saves: 'user_id', follows: 'follower', blocks: 'blocker', reviews: 'user_id', sends: 'from_id', reports: 'user_id', events: 'user_id', feedback: 'user_id', places: 'created_by' }
const UPD = { profiles: 'username name photo_path', reviews: 'stars body', sends: 'answer' }
const EVENTS = ['open', 'clip_view', 'go_there', 'maps_open', 'trip_start', 'im_here']
let db, files, users, fails, rules = 'new', demoOn = false, log = []
const isNew = () => rules === 'new'
const QUOTA = { places: [1440, 40], clips: [1440, 30], comments: [60, 60], feedback: [1440, 20], reports: [1440, 30], sends: [1440, 100], events: [1440, 3000] } // minutes, how many
const at = mins => new Date(Date.now() - mins * 60000).toISOString()
const osm = [ // made-up places around HOME, only for tests
  ['node', 101, 'Test Taqueria', { amenity: 'restaurant', cuisine: 'mexican', opening_hours: 'Mo-Su 11:00-23:00', 'addr:street': 'Frankford Ave', 'addr:housenumber': '7000', phone: '+1 215 555 0101', website: 'https://example.com/taqueria' }, 0.0006, 0.0004],
  ['way', 102, 'Corner Coffee Test', { amenity: 'cafe', cuisine: 'coffee_shop', opening_hours: 'Mo-Fr 07:00-18:00; Sa,Su 08:00-16:00', 'addr:street': 'Cottman Ave' }, 0.0041, -0.003],
  ['node', 103, 'Night Owl Test Bar', { amenity: 'bar', opening_hours: 'Mo-Sa 16:00-02:00; Su off', 'addr:street': 'Princeton Ave' }, -0.006, 0.002],
  ['node', 104, 'No Hours Test Pizza', { amenity: 'fast_food', cuisine: 'pizza;italian' }, 0.002, 0.005],
  ['node', 105, 'Seasonal Test Grill', { amenity: 'restaurant', cuisine: 'american', opening_hours: 'Apr-Oct Mo-Su 11:00-21:00' }, -0.003, -0.006],
  ['node', 106, 'A Test Place With a Really Long Name That Wraps', { amenity: 'restaurant', cuisine: 'sushi', opening_hours: 'Tu-Su 12:00-15:00,17:00-22:00' }, 0.009, 0.001],
].map(([type, id, name, tags, a, b]) => ({ type, id, tags: { name, ...tags }, ...(type === 'node' ? { lat: HOME.lat + a, lon: HOME.lng + b } : { center: { lat: HOME.lat + a, lon: HOME.lng + b } }) }))

function person(username, name, admin = false) { const id = uuid(); users.push({ id, email: `${username.replace(/[._]/g, '')}@example.com`, password: 'password1' }); db.profiles.push({ id, username, name, photo_path: null, is_admin: admin, created_at: at(9999) }); return id }
function reset(scene = 'empty') {
  db = Object.fromEntries(['profiles', 'places', 'clips', 'likes', 'comments', 'saves', 'follows', 'blocks', 'reviews', 'sends', 'reports', 'events', 'feedback', 'checkins'].map(t => [t, []])); files = new Map(); users = []; fails = []; log = []
  const me = person('test.me', 'Test Me'); if (scene === 'empty') return
  const [ana, bo, cy] = [person('test.ana', 'Test Ana'), person('test.bo', 'Test Bo'), person('test.cy', 'Test Cy')]
  const place = e => { const p = { id: uuid(), osm_id: `${e.type}/${e.id}`, name: e.tags.name, cuisine: (e.tags.cuisine || 'Bar').split(';')[0].replace(/_/g, ' ').replace(/^./, x => x.toUpperCase()), kind: { cafe: 'cafes', bar: 'bars' }[e.tags.amenity] || 'food', street: e.tags['addr:street'] || null, area: null, lat: e.lat ?? e.center.lat, lng: e.lon ?? e.center.lon, hours: e.tags.opening_hours || null, website: e.tags.website || null, phone: e.tags.phone || null, created_by: ana, created_at: at(9000) }; db.places.push(p); return p }
  const [t, c, b, z] = osm.slice(0, 4).map(place)
  const clip = (u, p, v, dish, caption, m) => { const id = uuid(), base = `${u}/${id}`; files.set('clips/' + base + '.mp4', { path: VID + v + '.mp4', type: 'video/mp4' }); files.set('clips/' + base + '.jpg', { path: VID + v + '.jpg', type: 'image/jpeg' }); db.clips.push({ id, user_id: u, place_id: p.id, kind: 'video', media_path: base + '.mp4', poster_path: base + '.jpg', dish, caption, created_at: at(m) }); return id }
  const c1 = clip(ana, t, 'v1', 'Steak plate', 'Ask for the green sauce.', 40); clip(bo, t, 'g1', 'Double burger', '', 300); clip(cy, c, 'b1', 'Brown sugar latte', 'Not too sweet, and it comes out hot.', 900); clip(ana, b, 'r1', 'Old fashioned', '', 2000); clip(me, z, 's1', 'Meat lovers', 'Mine, from Friday.', 3000)
  const ci = (u, p, m) => db.checkins.push({ id: uuid(), user_id: u, place_id: p.id, test: false, created_at: at(m) }); ci(ana, t, 45); ci(bo, t, 310); ci(cy, c, 905); ci(ana, b, 2010); ci(me, z, 3010)
  const f = (a, x) => db.follows.push({ follower: a, followee: x, created_at: at(1) }); f(me, ana); f(ana, me); f(bo, me); f(me, cy)
  db.likes.push({ user_id: ana, clip_id: c1 }, { user_id: bo, clip_id: c1 }); db.comments.push({ id: uuid(), user_id: bo, clip_id: c1, body: 'Going this week.', created_at: at(30) })
  db.saves.push({ user_id: me, place_id: c.id }, { user_id: me, place_id: b.id }); db.reviews.push({ id: uuid(), user_id: ana, place_id: t.id, stars: 5, body: 'Two tacos were enough for me.', created_at: at(20) }, { id: uuid(), user_id: bo, place_id: t.id, stars: 4, body: null, created_at: at(200) })
  db.sends.push({ id: uuid(), from_id: ana, to_id: me, place_id: t.id, clip_id: c1, note: 'Friday?', answer: null, created_at: at(25) })
}
const meters = (a, b) => { const r = x => x * Math.PI / 180, h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2; return 12742000 * Math.asin(Math.sqrt(h)) }
const friends = (a, b) => db.follows.some(f => f.follower === a && f.followee === b) && db.follows.some(f => f.follower === b && f.followee === a)
const blocked = (a, b) => db.blocks.some(x => (x.blocker === a && x.blocked === b) || (x.blocker === b && x.blocked === a))
const admin = u => !!db.profiles.find(p => p.id === u)?.is_admin, banned = u => !!db.profiles.find(p => p.id === u)?.banned
const seen = (r, u) => r.user_id === u || (!blocked(u, r.user_id) && (admin(u) || (!r.hidden && !(isNew() && banned(r.user_id)))))
const SEE = { saves: (r, u) => r.user_id === u, likes: (r, u) => r.user_id === u, checkins: (r, u) => r.user_id === u || friends(u, r.user_id), sends: (r, u) => r.from_id === u || r.to_id === u, blocks: (r, u) => r.blocker === u, clips: seen, feed: seen, comments: seen, reviews: seen, events: () => false, feedback: () => false, reports: () => false }
const feed = () => db.clips.map(c => { const p = db.profiles.find(x => x.id === c.user_id); return { ...c, username: p.username, name: p.name, photo_path: p.photo_path, like_count: db.likes.filter(l => l.clip_id === c.id).length, comment_count: db.comments.filter(x => x.clip_id === c.id).length } })
const jwt = id => { const e = o => Buffer.from(JSON.stringify(o)).toString('base64url'); return `${e({ alg: 'HS256', typ: 'JWT' })}.${e({ sub: id, exp: Math.floor(Date.now() / 1000) + 3600, role: 'authenticated' })}.x` }
const session = u => ({ access_token: jwt(u.id), token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: 'r-' + u.id, user: { id: u.id, email: u.email, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: at(1) } })
const cond = (k, v) => { const i = v.indexOf('.'), op = v.slice(0, i), x = v.slice(i + 1); return r => op === 'eq' ? String(r[k]) === x : op === 'in' ? x.slice(1, -1).split(',').map(s => s.replace(/"/g, '')).includes(String(r[k])) : op === 'ilike' ? new RegExp('^' + x.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/[%*]/g, '.*') + '$', 'i').test(r[k]) : false }
const er = (code, message, status) => Object.assign(new Error(message), { code, status })

function rest(m, table, q, body, u, one) {
  if (!u && !(m === 'GET' && table === 'places')) throw er('42501', 'not signed in', 401)
  const src = table === 'feed' ? feed() : db[table]; if (!src) throw er('42P01', 'no table ' + table, 404)
  const tests = []; for (const [k, v] of q) { if (['select', 'order', 'limit', 'offset', 'columns', 'on_conflict'].includes(k)) continue; tests.push(k === 'or' ? (l => r => l.some(f => f(r)))(v.slice(1, -1).split(',').map(x => { const i = x.indexOf('.'); return cond(x.slice(0, i), x.slice(i + 1)) })) : cond(k, v)) }
  const hit = r => tests.every(f => f(r)) && (!SEE[table] || SEE[table](r, u)), pick = l => { const c = q.get('select'); return !c || c === '*' ? l : l.map(r => Object.fromEntries(c.split(',').map(k => { if (!(k in r) && !`${COLS[table]} id created_at photo_path answer is_admin`.split(' ').includes(k)) throw er('42703', `column ${table}.${k} does not exist`, 400); return [k, r[k] ?? null] }))) }
  if (m === 'GET') { let l = src.filter(hit); const o = q.get('order'); if (o) { const [k, d] = o.split('.'); l = [...l].sort((a, b) => (a[k] < b[k] ? -1 : a[k] > b[k] ? 1 : 0) * (d === 'desc' ? -1 : 1)) } return pick(l.slice(0, +(q.get('limit') || 1000))) }
  if (m === 'POST') {
    const made = (Array.isArray(body) ? body : [body]).map(r => {
      const bad = Object.keys(r).filter(k => !COLS[table]?.split(' ').includes(k) || (isNew() && table === 'places' && ['website', 'phone', 'hours'].includes(k))); if (bad.length) throw er('42501', `permission denied for column ${bad} of ${table}`, 403)
      if (r[OWN[table]] !== u) throw er('42501', 'row-level security: ' + table, 403)
      if (banned(u)) throw er('42501', 'row-level security: banned', 403)
      const q = isNew() && QUOTA[table]; if (q && db[table].filter(x => x[OWN[table]] === u && Date.parse(x.created_at) > Date.now() - q[0] * 6e4).length >= q[1]) throw er('P0001', 'Too many at once. Try again later.', 400)
      if (isNew() && table === 'feedback' && (r.body || '').length > 1000) throw er('23514', 'too long', 400)
      const id = Object.values(r).find(x => /^demo-/.test(x)); if (id && table !== 'comments') throw er('22P02', `invalid input syntax for type uuid: "${id}"`, 400)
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
  if (m === 'PATCH') { const bad = Object.keys(body).filter(k => !UPD[table]?.split(' ').includes(k)); if (bad.length) throw er('42501', `permission denied for column ${bad} of ${table}`, 403); if (table === 'profiles' && body.username && db.profiles.some(p => p.username === body.username && p.id !== u)) throw er('23505', 'duplicate key value', 409); const l = src.filter(mine); l.forEach(r => Object.assign(r, body)); return pick(l) }
  if (m === 'DELETE') { db[table] = src.filter(r => !mine(r)); if (table === 'clips') { const ids = new Set(db.clips.map(c => c.id)); db.likes = db.likes.filter(l => ids.has(l.clip_id)); db.comments = db.comments.filter(l => ids.has(l.clip_id)) } return [] }
}
const who = id => { const p = db.profiles.find(x => x.id === id); return { username: p.username, name: p.name, photo_path: p.photo_path } }
const day = t => t.slice(0, 10) + 'T00:00:00+00:00', nobody = r => (isNew() ? { user_id: r.id, username: null, name: 'A member', photo_path: null, created_at: day(r.created_at) } : {}) // guests see food, not people
const RPC = { guest_feed: () => feed().filter(c => !c.hidden && !banned(c.user_id)).sort((a, b) => (a.created_at < b.created_at ? 1 : -1)).map(c => ({ ...c, ...nobody(c) })),
guest_reviews: a => db.reviews.filter(r => r.place_id === a.p_place && !r.hidden && !banned(r.user_id)).map(r => ({ user_id: r.user_id, stars: r.stars, body: r.body, created_at: r.created_at, ...who(r.user_id), ...nobody(r) })), check_in(a, u) {
  if (!u) return { ok: false, reason: 'signin' }; const p = db.places.find(x => x.id === a.p_place), me = db.profiles.find(x => x.id === u); if (!p) return { ok: false, reason: 'unknown' }
  let test = false; if (a.p_lat == null) return { ok: false, reason: 'nolocation' }; const d = meters({ lat: a.p_lat, lng: a.p_lng }, p)
  if (me.is_admin) test = d > 150; else { if (a.p_accuracy > 200) return { ok: false, reason: 'inaccurate' }; if (d > 150) return { ok: false, reason: 'far', meters: Math.round(d) } }
  const mine = db.checkins.filter(c => c.user_id === u && c.place_id === p.id); if (mine.some(c => Date.parse(c.created_at) > Date.now() - 20 * 36e5 && new Date(c.created_at).toDateString() === new Date().toDateString())) return { ok: false, reason: 'today' }
  db.checkins.push({ id: uuid(), user_id: u, place_id: p.id, test, created_at: new Date().toISOString() }); return { ok: true, first: !mine.length, test }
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
function account(b, u) {
  if (b.action === 'resetlink') { own(u); const t = (uuid() + uuid()).replace(/-/g, ''); resets.set(t, b.user); return [200, { ok: true, token: t }] }
  if (b.action === 'reset') { const id = resets.get(b.token), x = users.find(y => y.id === id); if (!x) return [200, { ok: false, reason: 'link' }]; resets.delete(b.token); x.password = b.password; return [200, { ok: true, email: x.email }] }
  if (b.action === 'delete') { if (!u) return [401, { ok: false, reason: 'signin' }]; Object.keys(db).forEach(t => { db[t] = db[t].filter(r => ![r.user_id, r.follower, r.followee, r.blocker, r.blocked, r.from_id, r.to_id, t === 'profiles' && r.id].includes(u)) }); users = users.filter(x => x.id !== u); return [200, { ok: true }] }
  const no = reason => [400, { ok: false, reason }]
  if (b.age13 !== true) return no('age'); if (!/.+@.+\..+/.test(b.email || '')) return no('email'); if ((b.password || '').length < 8) return no('password'); if (!/^[a-z0-9._]{3,24}$/.test(b.username || '') || (isNew() && /^demo[._]/.test(b.username))) return no('username'); if (!b.name || b.name.length > 30) return no('name')
  if (b.code !== CODE) return no('code'); if (db.profiles.some(p => p.username === b.username)) return no('username_taken'); if (users.some(x => x.email === b.email)) return no('email_taken')
  const id = person(b.username, b.name), x = users.find(y => y.id === id); x.email = b.email; x.password = b.password; return [200, { ok: true }]
}
reset(process.env.SCENE)
http.createServer(async (req, res) => {
  const U = new URL(req.url, 'http://x'), p = U.pathname, chunks = []; for await (const c of req) chunks.push(c); const raw = Buffer.concat(chunks)
  const H = { connection: 'close', 'access-control-allow-origin': '*', 'access-control-allow-headers': '*, authorization, content-type, apikey, x-client-info, prefer, accept-profile, content-profile, cache-control, x-supabase-api-version, range', 'access-control-allow-methods': '*, PATCH, DELETE, PUT', 'access-control-expose-headers': '*' }
  const out = (s, b, h = {}) => { res.writeHead(s, { ...H, 'content-type': 'application/json', ...h }); res.end(b === undefined ? undefined : Buffer.isBuffer(b) ? b : JSON.stringify(b)) }
  if (req.method === 'OPTIONS') return out(204)
  const js = () => { try { return JSON.parse(raw.toString() || '{}') } catch { return {} } }
  let u = null; try { u = JSON.parse(Buffer.from(req.headers.authorization.split('.')[1], 'base64url').toString()).sub } catch { /* public key */ } if (u && !users.some(x => x.id === u)) u = null
  if (!p.startsWith('/__')) log.push({ method: req.method, url: decodeURIComponent(req.url), body: raw.length < 20000 && !/^(video|image)/.test(req.headers['content-type'] || '') ? raw.toString() : `${raw.length} bytes` })
  try {
    if (p === '/__log') return out(200, log)
    if (p === '/__reset') { rules = js().server || 'new'; demoOn = !!js().demo; reset(js().scene); return out(200, { ok: true }) } if (p === '/__owner') { db.profiles[0].is_admin = true; return out(200, {}) } if (p === '/__fail') { fails.push(js()); return out(200, {}) } if (p === '/__db') return out(200, { ...db, files: [...files.keys()], demoOn })
    const f = fails.find(x => x.times > 0 && (req.method + ' ' + p).includes(x.match)); if (f) { f.times--; if (f.status) return out(f.status, { message: 'injected' }); return req.socket.destroy() }
    if (p === '/style') return out(200, { version: 8, sources: {}, layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#222' } }] })
    if (p.startsWith('/routed-')) { const [a, b] = p.split('/').pop().split(';').map(x => x.split(',').map(Number)); const d = meters({ lng: a[0], lat: a[1] }, { lng: b[0], lat: b[1] }) * 1.3; return out(200, { routes: [{ distance: d, duration: d / (p.includes('foot') ? 1.3 : 7), geometry: { coordinates: [a, [a[0], b[1]], b] } }] }) }
    if (p === '/overpass-down') return out(504, {})
    if (p === '/overpass') { const q = new URLSearchParams(raw.toString()).get('data') || '', a = /around:(\d+),([\d.-]+),([\d.-]+)/.exec(q), nm = /"name"~"([^"]+)"/.exec(q), one = /(node|way)\((\d+)\)/.exec(q); return out(200, { elements: osm.filter(e => one ? e.type === one[1] && String(e.id) === one[2] : meters({ lat: +a[2], lng: +a[3] }, { lat: e.lat ?? e.center.lat, lng: e.lon ?? e.center.lon }) <= +a[1] && (!nm || new RegExp(nm[1], 'i').test(e.tags.name))) }) }
    if (p === '/auth/v1/token') { const b = js(), x = U.searchParams.get('grant_type') === 'password' ? users.find(y => y.email === b.email && y.password === b.password) : users.find(y => 'r-' + y.id === b.refresh_token); return x ? out(200, session(x)) : out(400, { code: 'invalid_credentials', error_code: 'invalid_credentials', msg: 'Invalid login credentials' }) }
    if (p.startsWith('/auth/v1/')) return out(p.endsWith('logout') ? 204 : 200, p.endsWith('user') ? users.find(x => x.id === u) || {} : {})
    if (p === '/functions/v1/account') return out(...account(js(), u))
    if (p.startsWith('/rest/v1/rpc/')) { const f = RPC[p.slice(13)] || (isNew() && LATER[p.slice(13)]); return f ? out(200, f(js(), u)) : out(404, { code: 'PGRST202', message: `Could not find the function public.${p.slice(13)}` }) }
    if (p.startsWith('/rest/v1/')) { const one = /vnd\.pgrst\.object/.test(req.headers.accept || ''), rep = /return=representation/.test(req.headers.prefer || ''), r = rest(req.method, p.slice(9), U.searchParams, req.method === 'POST' || req.method === 'PATCH' ? js() : null, u, one); if (req.method !== 'GET' && !rep) return out(req.method === 'POST' ? 201 : 204); return one ? (r.length === 1 ? out(200, r[0]) : out(406, { code: 'PGRST116', message: 'rows', details: `The result contains ${r.length} rows` })) : out(200, r) }
    if (p.startsWith('/storage/v1/object/public/')) { const x = files.get(decodeURIComponent(p.slice(26))); if (!x) return out(404, {}); const b = x.buf || readFileSync(x.path), rg = /bytes=(\d+)-(\d*)/.exec(req.headers.range || ''); if (rg) { const a = +rg[1], z = rg[2] ? +rg[2] : b.length - 1; return out(206, b.subarray(a, z + 1), { 'content-type': x.type, 'accept-ranges': 'bytes', 'content-range': `bytes ${a}-${z}/${b.length}` }) } return out(200, b, { 'content-type': x.type, 'accept-ranges': 'bytes' }) }
    // Only what you may see comes back, so a refused delete or list looks like an empty one, as on the real server.
    const may = path => !!u && (path.split('/')[0] === u || (isNew() && admin(u)))
    if (p.startsWith('/storage/v1/object/list/')) { const b = p.slice(24), dir = js().prefix.replace(/\/$/, '') + '/'; return out(200, [...files.keys()].filter(k => k.startsWith(b + '/' + dir)).map(k => k.slice(b.length + 1)).filter(may).map(k => ({ name: k.slice(dir.length), id: k })).slice(0, js().limit || 100)) }
    if (p.startsWith('/storage/v1/object/')) { const k = decodeURIComponent(p.slice(19)); if (req.method === 'DELETE') return out(200, (js().prefixes || []).filter(x => may(x) && files.delete(k + '/' + x)).map(name => ({ name })))
      if (!u || k.split('/')[1] !== u || banned(u) || (isNew() && (k.split('/').length !== 3 || [...files.keys()].filter(x => x.startsWith(k.split('/').slice(0, 2).join('/') + '/')).length >= 300))) return out(403, { message: 'row-level security' }); if (files.has(k)) return out(400, { statusCode: '409', error: 'Duplicate', message: 'The resource already exists' }); files.set(k, { buf: raw, type: req.headers['content-type'] }); return out(200, { Key: k }) }
    out(404, { message: 'nothing at ' + p })
  } catch (e) { if (!e.code) console.error(e); out(e.status || 500, { code: e.code, message: e.message }) }
}).listen(PORT, () => console.log('fake supabase on', PORT, existsSync(PIC) ? '' : ''))
