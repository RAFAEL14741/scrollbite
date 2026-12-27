// fake-sellers.mjs — sql/sellers.sql again, in memory, for fake-supabase.mjs. Same names, arguments and answers. Tests only.
const TEXT = { name: 80, food: 60, legal_name: 100, license_no: 40, phone: 40, instagram: 30, kitchen_name: 100, kitchen_phone: 40, allergens: 400, area: 60 }
const DATES = ['license_until', 'insured_until', 'inspected_on'], FIELDS = [...Object.keys(TEXT), 'kind', ...DATES], FREE = ['phone', 'instagram', 'allergens']
const KINDS = ['truck', 'popup', 'caterer', 'kitchen'], PAPERS = ['license', 'inspection', 'insurance', 'kitchen']
const NEED = 'name kind food legal_name license_no license_until insured_until inspected_on phone area'.split(' ')
const BADWORDS = /(https?:|www\.|\(?\d{3}\)?[\s.-]*\d{3}[\s.-]*\d{4})/i, H = 36e5
const day = (n = 0) => new Date(Date.now() + n * 24 * H).toLocaleDateString('en-CA', { timeZone: 'America/New_York' })
const dayOf = t => new Date(t).toLocaleDateString('en-CA', { timeZone: 'America/New_York' })
const no = (reason, more) => ({ ok: false, reason, ...more }), OK = { ok: true }

/** c = { db(), files(), flags(), uuid, member, admin, age, born, banned, own, HOME, er } */
export function sellers(c) {
  const S = () => c.db().sellers, byUser = u => S().find(s => s.user_id === u), place = id => c.db().places.find(p => p.id === id)
  const good = s => s.state === 'approved' && s.license_until >= day() && s.insured_until >= day() && !c.banned(s.user_id)
  const renewing = s => s.state === 'approved' && (s.license_until <= day(30) || s.insured_until <= day(30))
  const writes = s => !!s && (s.state === 'draft' || s.state === 'fix' || renewing(s))
  const live = s => !!s?.spot && good(s) && !place(s.place_id)?.gone_at && Date.parse(s.spot.from) <= Date.now() && Date.parse(s.spot.until) > Date.now()
  const gate = u => !u || !c.member(u) ? 'signin' : !c.born(u) ? 'birthday' : c.age(u) < 18 ? 'adult' : c.tester?.(u) || !(c.flags().sellers || c.admin(u)) ? 'off' : null
  const view = s => ({ id: s.id, state: s.state, ...Object.fromEntries(FIELDS.map(f => [f, s[f] ?? null])), note: s.note ?? null,
    papers: s.papers.map(p => ({ kind: p.kind, path: p.path, at: p.at })), place_id: s.place_id, renew: s.renew || null, spot: s.spot && Date.parse(s.spot.until) > Date.now() ? { ...s.spot } : null })
  const make = u => { const s = { id: c.uuid(), user_id: u, state: 'draft', ...Object.fromEntries(FIELDS.map(f => [f, null])), note: null, papers: [], place_id: null, spot: null, sends: [], sent_at: null, checks: null, checked_on: null, created_at: new Date().toISOString() }; S().push(s); return s }
  const hide = s => { const p = place(s.place_id); if (p) p.gone_at ||= new Date().toISOString(); s.spot = null }

  const rpc = {
    seller_mine: (a, u) => (u && byUser(u) ? view(byUser(u)) : null),
    seller_save(a, u) {
      const g = gate(u); if (g) return no(g); const p = a.p; if (!p || typeof p !== 'object' || Array.isArray(p)) return no('bad', { field: null })
      const set = {}
      for (const f of FIELDS) {
        if (!(f in p)) continue; let v = p[f] == null ? null : String(p[f]).trim() || null
        if (v !== null) {
          if (f === 'kind') { if (!KINDS.includes(v)) return no('bad', { field: f }) }
          else if (DATES.includes(f)) { if (!/^\d{4}-\d\d-\d\d$/.test(v) || Number.isNaN(Date.parse(v)) || new Date(v).toISOString().slice(0, 10) !== v || v < '2000-01-01' || v > '2100-01-01' || (f === 'inspected_on' && v > day())) return no('bad', { field: f }) }
          else {
            if (f === 'instagram') v = v.replace(/^@/, '') || null
            if (v !== null && (v.length > TEXT[f] || (f === 'instagram' && !/^[A-Za-z0-9._]+$/.test(v)) || ((f === 'name' || f === 'food' || f === 'area') && BADWORDS.test(v)) || (f === 'name' && /(scrollbite|official|support)/i.test(v)))) return no('bad', { field: f })
          }
        }
        set[f] = v
      }
      let s = byUser(u)
      if (s && !['draft', 'fix'].includes(s.state)) {
        if (s.state !== 'approved') return no('locked')
        const f = Object.keys(set).find(f => !FREE.includes(f) && set[f] !== s[f]); if (f) return no('locked', { field: f })
        if ('phone' in set && !set.phone) return no('bad', { field: 'phone' })
      }
      s ||= make(u); Object.assign(s, set); return OK
    },
    seller_paper(a, u) {
      const g = gate(u); if (g) return no(g); const s = byUser(u); if (!writes(s)) return no('locked')
      const path = a.p_path || '', k = a.p_kind
      if (!PAPERS.includes(k) || !new RegExp(`^${u}/${k}-[A-Za-z0-9_-]{1,80}\\.(jpg|jpeg|png|webp|pdf)$`).test(path) || !c.files().has('papers/' + path)) return no('bad')
      s.papers = [...s.papers.filter(p => p.kind !== k), { kind: k, path, at: new Date().toISOString() }]; return OK
    },
    seller_send(a, u) {
      const g = gate(u); if (g) return no(g); const s = byUser(u); if (s && !['draft', 'fix'].includes(s.state)) return no('locked')
      const has = k => s?.papers.some(p => p.kind === k)
      const missing = [...NEED.filter(f => !s?.[f]), ...(s?.kind === 'kitchen' ? ['kitchen_name', 'kitchen_phone'].filter(f => !s[f]) : []), ...['license', 'inspection', 'insurance', ...(s?.kind === 'kitchen' ? ['kitchen'] : [])].filter(k => !has(k))]
      if (missing.length) return no('missing', { missing })
      const old = ['license_until', 'insured_until'].filter(f => s[f] < day()); if (old.length) return no('expired', { missing: old })
      s.sends = s.sends.filter(t => t > Date.now() - 24 * H); if (s.sends.length >= 5) return no('slow')
      s.sends.push(Date.now()); Object.assign(s, { state: 'sent', sent_at: new Date().toISOString(), note: null, checks: null }); return OK
    },
    seller_renew(a, u) {
      const g = gate(u); if (g) return no(g); const s = byUser(u), l = a.p_license || null, i = a.p_insured || null; if (!s || !renewing(s)) return no('locked')
      if (!l && !i) return no('missing'); if ([[l, s.license_until], [i, s.insured_until]].some(([d, old]) => d && (d <= old || d < day() || d > day(3660)))) return no('date')
      const fresh = k => s.papers.some(p => p.kind === k && Date.parse(p.at) > Date.now() - 7 * 24 * H); if ((l && !fresh('license')) || (i && !fresh('insurance'))) return no('missing')
      s.renew = { ...(l && { license_until: l }), ...(i && { insured_until: i }), at: new Date().toISOString() }; s.note = null; return OK
    },
    seller_spot(a, u) {
      const g = gate(u); if (g) return no(g); const s = byUser(u); if (!s || s.state !== 'approved') return no('state')
      if (!good(s)) return no('expired')
      const { p_lat: lat, p_lng: lng } = a, street = (a.p_street || '').trim() || null, from = Date.parse(a.p_from), until = Date.parse(a.p_until)
      if (!(lat >= 39.8 && lat <= 40.2 && lng >= -75.4 && lng <= -74.9) || (street && (street.length > 120 || BADWORDS.test(street))) || !place(s.place_id)) return no('place')
      if (!(until > from && until > Date.now() && until - from <= 14 * H && from <= Date.now() + 14 * 24 * H) || (live(s) && from > Date.now())) return no('time')
      if (dayOf(from) > s.license_until || dayOf(from) > s.insured_until) return no('expired')
      Object.assign(place(s.place_id), { lat, lng, street }); s.spot = { lat, lng, street, from: new Date(from).toISOString(), until: new Date(until).toISOString() }; return OK
    },
    seller_spot_end(a, u) { if (!u || !c.member(u)) return no('signin'); const s = byUser(u); if (!s) return no('state'); s.spot = null; return OK },
    sellers_checked: () => [...S().filter(s => good(s) && s.place_id && !place(s.place_id)?.gone_at).map(s => ({ place_id: s.place_id, kind: s.kind, checked_on: s.checked_on,
      spot: s.spot && Date.parse(s.spot.until) > Date.now() ? { street: s.spot.street, from: s.spot.from, until: s.spot.until, lat: s.spot.lat, lng: s.spot.lng } : null })),
      ...[...S().filter(s => s.place_id && !(good(s) && !place(s.place_id)?.gone_at)).map(s => s.place_id), ...gone].map(id => ({ place_id: id, off: true }))],
    owner_sellers(a, u) {
      c.own(u); return S().filter(s => s.state !== 'draft').sort((x, y) => (x.sent_at < y.sent_at ? -1 : 1)).map(s => { const p = c.db().profiles.find(p => p.id === s.user_id); return { ...view(s), who: p.name, username: p.username, sent_at: s.sent_at, checks: s.checks, checked_on: s.checked_on } })
    },
    owner_seller(a, u) {
      c.own(u); const s = S().find(x => x.id === a.p_id), what = a.p_do, note = (a.p_note || '').trim(); if (!s) return no('gone')
      const from = { approve: ['sent'], fix: ['sent', 'approved', 'paused'], refuse: ['sent', 'fix', 'approved', 'paused'], pause: ['approved'], resume: ['paused'], renew: ['approved'], norenew: ['approved'] }[what]
      if (!from) return no('bad'); if (!from.includes(s.state) || (/renew/.test(what) && !s.renew)) return no('state')
      if (['fix', 'refuse', 'pause', 'norenew'].includes(what) && (note.length < 3 || note.length > 500)) return no('note')
      const valid = s.license_until >= day() && s.insured_until >= day() && !c.banned(s.user_id)
      if (what === 'norenew') { s.renew = null; s.note = note } else if (what === 'renew') {
        const { at: _, ...d } = s.renew; Object.assign(s, d, { renew: null, note: null, checked_on: day() }); if (good(s)) { const p = place(s.place_id); if (p) p.gone_at = null }
      } else if (what === 'approve') {
        const k = a.p_checks || {}, need = ['name', 'date', 'fits', 'city', 'insured', ...(s.kind === 'kitchen' ? ['kitchen'] : [])]; if (need.some(x => k[x] !== true)) return no('checks')
        if (!valid) return no('expired')
        let p = place(s.place_id)
        if (!p) { p = { id: c.uuid(), osm_id: null, kind: 'food', street: null, area: null, lat: c.HOME.lat, lng: c.HOME.lng, hours: null, website: null, phone: null, created_by: null, created_at: new Date().toISOString() }; c.db().places.push(p); s.place_id = p.id }
        Object.assign(p, { name: s.name, cuisine: s.food, area: s.area, gone_at: null }); Object.assign(s, { state: 'approved', checks: Object.fromEntries(need.map(x => [x, true])), checked_on: day(), note: null })
      } else if (what === 'resume') { if (!valid) return no('expired'); s.state = 'approved'; s.note = null; const p = place(s.place_id); if (p) p.gone_at = null }
      else { s.state = { fix: 'fix', refuse: 'refused', pause: 'paused' }[what]; s.note = note; s.renew = null; hide(s) }
      s.decided_by = u; s.decided_at = new Date().toISOString(); return OK
    },
  }

  const gone = new Set()
  /** The check-in trigger: a seller's place without a live spot takes no check-in. */
  const notOut = id => { const s = S().find(x => x.place_id === id); return gone.has(id) || (!!s && !live(s)) }
  /** Uploads to the private bucket. */
  const mayUpload = (u, path) => !!u && !gate(u) && writes(byUser(u)) && new RegExp(`^${u}/[A-Za-z0-9_-]{1,100}\\.(jpg|jpeg|png|webp|pdf)$`).test(path) && [...c.files().keys()].filter(k => k.startsWith(`papers/${u}/`)).length < 20

  /** { sellers: 'scene' } on /__reset: a live truck, a caterer without a spot, a new one with all papers, and one to fix (test.me's). */
  function scene(me, person) {
    const at = m => new Date(Date.now() + m * 6e4).toISOString()
    const one = (u, o, papers, extra) => {
      const s = make(u); Object.assign(s, { kind: o.kind, name: o.name, food: o.food, legal_name: 'Test Legal Name', license_no: 'TEST-' + S().length, license_until: day(200), insured_until: day(200), inspected_on: day(-60), phone: '215 555 0100', area: 'Mayfair', allergens: 'Dairy, wheat', ...extra })
      s.papers = papers.map(k => { const path = `${u}/${k}-${c.uuid()}.pdf`; c.files().set('papers/' + path, { buf: Buffer.from('%PDF-1.4\n% test paper: ' + k + '\n'), type: 'application/pdf' }); return { kind: k, path, at: at(-3000) } })
      return s
    }
    const approved = s => { const p = { id: c.uuid(), osm_id: null, name: s.name, cuisine: s.food, kind: 'food', street: null, area: s.area, lat: c.HOME.lat, lng: c.HOME.lng, hours: null, website: null, phone: null, created_by: null, created_at: at(-2000), gone_at: null }; c.db().places.push(p); Object.assign(s, { state: 'approved', place_id: p.id, checked_on: day(-3), sent_at: at(-5000), checks: { name: true, date: true, fits: true, city: true, insured: true } }); return p }
    const all = ['license', 'inspection', 'insurance']
    const t = one(person('test.truck', 'Test Truck Owner'), { kind: 'truck', name: 'Test Taco Truck', food: 'Mexican' }, all), p = approved(t)
    t.spot = { lat: c.HOME.lat + 0.0027, lng: c.HOME.lng + 0.001, street: 'Frankford Ave', from: at(-60), until: at(240) }; Object.assign(p, { lat: t.spot.lat, lng: t.spot.lng, street: t.spot.street })
    approved(one(person('test.cater', 'Test Caterer'), { kind: 'caterer', name: 'Test Family Catering', food: 'Brazilian' }, all))
    Object.assign(one(person('test.popup', 'Test Popup'), { kind: 'kitchen', name: 'Test Pierogi Stand', food: 'Polish' }, [...all, 'kitchen'], { kitchen_name: 'Test Shared Kitchen', kitchen_phone: '215 555 0188' }), { state: 'sent', kind: 'popup', sent_at: at(-300) })
    Object.assign(one(me, { kind: 'truck', name: 'Test Me Cart', food: 'Hot dogs' }, all), { state: 'fix', note: 'The insurance photo is cut off. Send the whole page.', sent_at: at(-1500), decided_at: at(-800) })
  }
  /** The account was deleted: the place stays hidden, without an address, and still takes no check-in. */
  const left = u => { const s = byUser(u); if (!s) return; if (s.place_id) { hide(s); Object.assign(place(s.place_id), { street: null, ...c.HOME }); gone.add(s.place_id) } c.db().sellers = S().filter(x => x !== s); [...c.files().keys()].filter(k => k.startsWith(`papers/${u}/`)).forEach(k => c.files().delete(k)) }
  return { rpc, scene, notOut, mayUpload, left }
}
