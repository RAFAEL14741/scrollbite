// real-server.mjs — the same test server as fake-supabase.mjs, but every read, write and rpc goes to a REAL Postgres that holds the real SQL
// of the live project (row rules, limits, triggers and all), through PostgREST. Only sign-in, files and the map are pretended (by the fake,
// which runs next to it and also makes up the people and places of the scenes).
//   node test/real-server.mjs 5440        needs: a Postgres with the template database (SB_TEMPLATE, default 'bun'), PostgREST (SB_POSTGREST)
//   Same extra addresses: /__reset /__fail /__owner /__db /__log. New: POST /__sql {q} runs any SQL as the server and answers rows.
import http from 'node:http'
import { spawn, execFileSync } from 'node:child_process'
import { createHmac } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { writeFileSync } from 'node:fs'
const PORT = +(process.argv[2] || 5440), PFAKE = PORT + 30, PREST = PORT + 31, DB = 'sb_' + PORT, HERE = fileURLToPath(new URL('.', import.meta.url))
const PGHOST = process.env.PGHOST || '/tmp/pgref/run', PGPORT = process.env.PGPORT || '5497', SECRET = 'a-test-secret-that-is-long-enough-for-hs256', TPL = process.env.SB_TEMPLATE || 'bun', BIN = process.env.SB_POSTGREST || '/home/claude/realsrv/postgrest'
const env = { ...process.env, PGHOST, PGPORT }, psql = (db, q, user = 'postgres') => execFileSync('psql', ['-U', user, '-d', db, '-qAtX', '-v', 'ON_ERROR_STOP=1'], { env, input: q, maxBuffer: 1e8, stdio: ['pipe', 'pipe', 'pipe'] }).toString().trim()
const sql = q => psql(DB, q), rows = q => JSON.parse(sql(`select coalesce(json_agg(x),'[]') from (${q}) x`) || '[]'), lit = v => (v == null ? 'null' : `'${String(typeof v === 'object' ? JSON.stringify(v) : v).replace(/'/g, "''")}'`)
psql('postgres', `drop database if exists ${DB} with (force);`); psql('postgres', `create database ${DB} template ${TPL};`)
writeFileSync(`/tmp/postgrest_${PORT}.conf`, `db-uri = "postgres://authenticator@/${DB}?host=${encodeURIComponent(PGHOST)}&port=${PGPORT}"\ndb-schemas = "public"\ndb-extra-search-path = "public, extensions"\ndb-anon-role = "anon"\ndb-pool = 6\njwt-secret = "${SECRET}"\nserver-host = "127.0.0.1"\nserver-port = ${PREST}\nlog-level = "crit"\n`)
const kids = [spawn('node', [HERE + 'fake-supabase.mjs', String(PFAKE)], { stdio: 'ignore' }), spawn(BIN, [`/tmp/postgrest_${PORT}.conf`], { stdio: 'inherit', env })]
const bye = () => { kids.forEach(k => k.kill()); process.exit() }; process.on('SIGTERM', bye); process.on('SIGINT', bye); process.on('exit', () => kids.forEach(k => k.kill()))
const call = (port, method, path, headers, body) => new Promise((ok, no) => { const r = http.request({ host: '127.0.0.1', port, method, path, headers: { ...headers, host: 'x', connection: 'close', ...(body?.length ? { 'content-length': body.length } : {}) } }, s => { const c = []; s.on('data', d => c.push(d)); s.on('end', () => ok({ status: s.statusCode, headers: s.headers, body: Buffer.concat(c) })) }); r.on('error', no); if (body?.length) r.write(body); r.end() })
const fake = async (path, body) => JSON.parse((await call(PFAKE, body ? 'POST' : 'GET', path, { 'content-type': 'application/json' }, body && Buffer.from(JSON.stringify(body)))).body.toString() || 'null')
const b64 = x => Buffer.from(x).toString('base64url'), claims = t => { try { return JSON.parse(Buffer.from(t.split('.')[1], 'base64url')) } catch { return null } }
const sign = c => { const h = b64('{"alg":"HS256","typ":"JWT"}') + '.' + b64(JSON.stringify(c)); return h + '.' + createHmac('sha256', SECRET).update(h).digest('base64url') }
const KEEP = ['private.settings', 'public.ready_lines'], TABLES = rows("select schemaname||'.'||tablename t from pg_tables where schemaname in ('public','private')").map(r => r.t), COLS = {}
rows("select table_schema||'.'||table_name t,array_agg(column_name::text) c from information_schema.columns where table_schema in ('public','private') group by 1").forEach(r => { COLS[r.t] = r.c })
const put = (t, l) => { if (!l?.length) return ''; const c = COLS[t].filter(k => l.some(r => k in r)); return `insert into ${t}(${c.map(k => `"${k}"`)}) values ${l.map(r => `(${c.map(k => lit(r[k]))})`).join(',')};` }
let fails = [], log = []
const SETTINGS = rows('select * from private.settings')
async function reset(o = {}) {
  await fake('/__reset', { ...o, server: 'new' }); const d = await fake('/__db'); fails = []; log = []
  const born = Object.fromEntries((d.accounts || []).map(a => [a.user_id, a.born])), F = o.flags || {}
  // Loaded as the server, triggers off: a scene is a past that is already there, not something people do now.
  sql(`set session_replication_role=replica; truncate ${TABLES.filter(t => !KEEP.includes(t)).join(',')},auth.users cascade; truncate private.settings; ${put('private.settings', SETTINGS)}
    ${d.profiles.map(p => `insert into auth.users(id,email,email_confirmed_at,created_at) values(${lit(p.id)},${lit(p.username.replace(/[._]/g, '') + '@example.com')},now(),now()-interval '7 days');`).join('')}
    insert into private.invites(code,role,max_uses) values('TEST-CODE','tester',50);
    ${put('public.profiles', d.profiles)}
    ${d.profiles.map(p => `insert into private.accounts(user_id,born,how) values(${lit(p.id)},${born[p.id] ? lit(born[p.id] + '-01') : 'null'},'invite');`).join('')}
    ${['places', 'clips', 'checkins', 'follows', 'likes', 'comments', 'saves', 'reviews', 'sends'].map(t => put('public.' + t, d[t])).join('\n')}
    update public.clips c set like_count=(select count(*) from public.likes l where l.clip_id=c.id),comment_count=(select count(*) from public.comments m where m.clip_id=c.id);
    set session_replication_role=origin;
    ${Object.entries({ demo: !!o.demo, posting: true, ...F }).map(([k, v]) => FLAG(k, v)).join('')}`)
}
let FLAG = () => ''
const flagCol = COLS['private.settings']; if (flagCol.includes('key')) FLAG = (k, v) => `insert into private.settings(key,value) values(${lit(k)},${lit(String(v))}) on conflict(key) do update set value=excluded.value;`
const dump = async () => { const f = await fake('/__db'), o = {}; for (const t of TABLES) o[t.split('.')[1]] = null; const j = JSON.parse(sql(`select json_build_object(${TABLES.slice(0, 40).map(t => `'${t.split('.')[1]}',(select coalesce(json_agg(x),'[]') from ${t} x)`).join(',')})::jsonb||json_build_object(${TABLES.slice(40).map(t => `'${t.split('.')[1]}',(select coalesce(json_agg(x),'[]') from ${t} x)`).join(',') || "'_',0"})::jsonb`)); return { ...j, mails: f.mails, files: f.files, demoOn: (j.settings || []).some(x => x.key === 'demo' && String(x.value) === 'true') } }
http.createServer(async (req, res) => {
  const p = req.url.split('?')[0], c = []; for await (const x of req) c.push(x); const raw = Buffer.concat(c), js = () => { try { return JSON.parse(raw.toString() || '{}') } catch { return {} } }
  const H = { connection: 'close', 'access-control-allow-origin': '*', 'access-control-allow-headers': '*, authorization, content-type, apikey, x-client-info, prefer, accept-profile, content-profile, cache-control, x-supabase-api-version, range', 'access-control-allow-methods': '*, PATCH, DELETE, PUT', 'access-control-expose-headers': '*' }
  const out = (s, b) => { res.writeHead(s, { ...H, 'content-type': 'application/json' }); res.end(b === undefined ? undefined : JSON.stringify(b)) }
  const pass = r => { const h = { ...r.headers }; ['connection', 'transfer-encoding', 'content-length', 'access-control-allow-origin'].forEach(k => delete h[k]); res.writeHead(r.status, { ...h, ...H }); res.end(r.body) }
  if (req.method === 'OPTIONS') return out(204)
  try {
    if (p === '/__log') return out(200, log)
    if (p === '/__db') return out(200, await dump())
    if (p === '/__reset') { await reset(js()); return out(200, { ok: true }) }
    if (p === '/__fail') { fails.push(js()); return out(200, {}) }
    if (p === '/__owner') { sql("set session_replication_role=replica; update public.profiles set is_admin=true where username='test.me'"); await fake('/__owner', {}); return out(200, {}) }
    if (p === '/__sql') return out(200, rows(js().q))
    if (p === '/__run') { sql(js().q); return out(200, {}) }
    log.push({ method: req.method, url: decodeURIComponent(req.url), body: raw.length < 20000 && !/^(video|image)/.test(req.headers['content-type'] || '') ? raw.toString() : `${raw.length} bytes` })
    const f = fails.find(x => x.times > 0 && (req.method + ' ' + p).includes(x.match)); if (f) { f.times--; return f.status ? out(f.status, { message: 'injected' }) : req.socket.destroy() }
    if (p.startsWith('/rest/v1/')) {
      const h = { ...req.headers }, t = claims((h.authorization || '').replace(/^Bearer /, '')); delete h.authorization; delete h.apikey; delete h.origin; delete h['content-length']; delete h['accept-encoding']
      if (t?.sub) h.authorization = 'Bearer ' + sign({ ...t, aud: 'authenticated', role: 'authenticated' })
      const go = () => call(PREST, req.method, req.url.slice(8), h, raw); return pass(await go().catch(e => { if (req.method !== 'GET') throw e; return go() })) // PostgREST drops a connection now and then
    }
    const r = await call(PFAKE, req.method, req.url, req.headers, raw)
    if (p === '/functions/v1/account' && r.status === 200) { // the login is the fake's, the profile is made by the real function
      const b = js(), ok = JSON.parse(r.body.toString()).ok
      if (ok && b.action === 'join') { const d = await fake('/__db'), me = d.profiles.find(x => x.username === b.username); sql(`insert into auth.users(id,email,email_confirmed_at) values(${lit(me.id)},${lit(b.email)},now());`); const say = sql(`select public.make_profile(${lit(me.id)},${lit(b.code || '')},${lit(b.username)},${lit(b.name)},${b.year ?? 'null'},${b.month ?? 'null'},'invite',false)`); if (say !== 'ok') { sql(`delete from auth.users where id=${lit(me.id)}`); return out(200, { ok: false, reason: say }) } }
      if (ok && b.action === 'delete') { const t = claims((req.headers.authorization || '').replace(/^Bearer /, '')); sql(`delete from auth.users where id=${lit(t.sub)}`) }
    }
    return pass(r)
  } catch (e) { console.error(p, e.stderr?.toString() || e); out(500, { message: String(e.stderr || e.message) }) }
}).listen(PORT, async () => { for (let i = 0; i < 60; i++) try { await fake('/__db'); await call(PREST, 'GET', '/', {}); break } catch { await new Promise(r => setTimeout(r, 250)) } await reset(); console.log('real server on', PORT) })
