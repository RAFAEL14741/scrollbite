// way.js — the way there as plain sums: the route server's answer as a line with turns in words, where on it you are, when you left it, when you are there.
// No React, no map, no GPS in here (guide.js feeds it), so test/way.test.mjs can walk it. Distances in meters, time in seconds.
const M = 111195, rad = x => (x * Math.PI) / 180, norm = a => ((((a + 180) % 360) + 360) % 360) - 180
/** Meters between two [lng, lat]. Flat, which is fine for a city. */
export const gap = (a, b) => Math.hypot((b[0] - a[0]) * Math.cos(rad((a[1] + b[1]) / 2)), b[1] - a[1]) * M
/** Which way from a to b, 0 = north, 90 = east. */
export const course = (a, b) => (Math.atan2((b[0] - a[0]) * Math.cos(rad(a[1])), b[1] - a[1]) * 180 / Math.PI + 360) % 360
/** How far to turn from one direction to another: -180 to 180, right is plus. */
export const bend = (from, to) => norm(to - from)

// ---- words
const WORDS = { Avenue: 'Ave', Street: 'St', Road: 'Rd', Boulevard: 'Blvd', Drive: 'Dr', Lane: 'Ln', Place: 'Pl', Court: 'Ct', Terrace: 'Ter', Parkway: 'Pkwy', Highway: 'Hwy', Expressway: 'Expy', Circle: 'Cir', Square: 'Sq' }, SIDE = { North: 'N', South: 'S', East: 'E', West: 'W' }
/** "North Broad Street" -> "N Broad St", as on the sign. "North Street" stays North St. */
export function street(name) {
  const w = String(name || '').trim().split(/\s+/); if (w.length < 2) return w[0] || ''
  const end = w.length - (SIDE[w.at(-1)] && w.length > 2 ? 2 : 1)
  return w.map((x, i) => (i === end && i > 0 && WORDS[x]) || (SIDE[x] && w.length > 2 && (i === 0 || i === w.length - 1) && SIDE[x]) || x).join(' ')
}
const named = s => street(s.name) || String(s.ref || '').split(';')[0].trim()
/** "80 ft", "350 ft", "0.4 mi": what a person can judge by eye. */
export function far(m) { const f = m * 3.28084; return f < 95 ? `${Math.max(10, Math.round(f / 10) * 10)} ft` : f < 975 ? `${Math.round(f / 50) * 50} ft` : m < 16000 ? `${(m / 1609.34).toFixed(1)} mi` : `${Math.round(m / 1609.34)} mi` }
/** The same to be read out. */
export const farSaid = m => far(m).replace(/ ft$/, ' feet').replace(/ mi$/, ' miles')
const TURN = { left: 'Turn left', right: 'Turn right', 'slight left': 'Bear left', 'slight right': 'Bear right', 'sharp left': 'Sharp left', 'sharp right': 'Sharp right', uturn: 'Turn around', straight: 'Go straight' }
const bent = a => { const b = Math.abs(a), s = a < 0 ? 'left' : 'right'; return b < 30 ? 'straight' : b < 60 ? 'slight ' + s : b < 130 ? s : b < 165 ? 'sharp ' + s : 'uturn' }
const nth = n => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th')
/** One turn in words. kind = which arrow. Types nobody told us about are read as a plain turn, as the server's own manual asks. */
export function words(s, place) {
  const { type = 'turn', modifier: mod = 'straight', exit } = s.maneuver, on = named(s), at = on ? ` on ${on}` : '', to = on ? ` onto ${on}` : '', side = /left/.test(mod) ? 'left' : /right/.test(mod) ? 'right' : null
  const sign = String(s.destinations || '').split(',').pop().replace(/^[^:]*:\s*/, '').split(';')[0].trim(), toward = sign ? ` toward ${sign}` : ''
  switch (type) {
    case 'arrive': return { kind: 'arrive', say: side ? `${place} is on your ${side}` : place }
    case 'roundabout': case 'rotary': return { kind: 'circle', say: exit ? `At the circle, take the ${nth(exit)} exit${to}` : `Enter the circle${to}` }
    case 'fork': return { kind: side ? 'slight ' + side : 'straight', say: side ? `Keep ${side}${at || toward}` : `Keep going${at}` }
    case 'merge': return { kind: side ? 'slight ' + side : 'straight', say: `Merge${to}` }
    case 'on ramp': case 'ramp': return { kind: mod, say: `Take the ramp${to || toward}` }
    case 'off ramp': return { kind: side ? 'slight ' + side : mod, say: s.exits ? `Take exit ${String(s.exits).split(';')[0]}${toward}` : `Take the exit${toward || to}` }
    case 'continue': return { kind: mod, say: mod === 'uturn' ? 'Turn around' : on ? `${TURN[mod] || TURN.straight} to stay on ${on}` : TURN[mod] || TURN.straight }
    default: return { kind: TURN[mod] ? mod : 'straight', say: (TURN[mod] || TURN.straight) + (mod === 'uturn' ? '' : at) }
  }
}
const QUIET = new Set(['depart', 'new name', 'notification', 'exit roundabout', 'exit rotary'])
/** The steps a person has to do something at: [{ m, kind, say, end }]. m = how far along the line. On foot a sidewalk makes three small turns out of one
 *  corner or one crossing: those are one turn here, or none when you leave in the direction you came. */
function turnsOf(steps, at, place, foot) {
  const out = [], idle = i => { const s = steps[i], { type, modifier: mod } = s.maneuver; return QUIET.has(type) || (/^(turn|continue|end of road)$/.test(type) && (!mod || mod === 'straight' || (foot && /slight/.test(mod) && (!named(s) || named(s) === named(steps[i - 1]))))) }
  for (let i = 1; i < steps.length; i++) {
    const s = steps[i], k = s.maneuver; if (k.type === 'arrive') { out.push({ m: at[i], ...words(s, place), end: true }); break }
    if (idle(i)) continue
    let j = i; if (foot) while (j + 1 < steps.length - 1 && !named(steps[j]) && at[j + 1] - at[j] < 20) j++
    while (j > i && idle(j)) j--
    if (j === i) { out.push({ m: at[i], ...words(s, place) }); continue }
    const a = bend(k.bearing_before ?? 0, steps[j].maneuver.bearing_after ?? 0), mod = bent(a)
    if (mod !== 'straight') out.push({ m: at[i], ...words({ ...steps[j], maneuver: { type: 'turn', modifier: mod } }, place) })
    i = j
  }
  return out
}
/** route = one of OSRM's `routes`. -> { coords, at: meters along the line at each point, len, turns, secs(m): seconds left from there, foot } or null. */
export function wayFrom(route, { name = 'The place', foot = true } = {}) {
  const steps = (route?.legs || []).flatMap(l => l.steps || []).filter(s => s.maneuver && s.geometry?.coordinates?.length), whole = route?.geometry?.coordinates
  let coords = [], at = [], begin = []
  const add = c => { const l = coords.at(-1), d = l ? gap(l, c) : 0; if (l && d < 0.05) return; coords.push(c); at.push((at.at(-1) || 0) + d) }
  if (steps.length) steps.forEach(s => { if (!coords.length) add(s.geometry.coordinates[0]); begin.push(at.at(-1)); s.geometry.coordinates.forEach(add) }); else (whole || []).forEach(add)
  if (coords.length < 2) return null
  const len = at.at(-1), total = route.duration || len / (foot ? 1.3 : 9), dur = steps.map(s => s.duration || 0), after = dur.map((_, i) => dur.slice(i + 1).reduce((a, b) => a + b, 0))
  const secs = m => { if (!steps.length) return total * Math.max(0, 1 - m / len); let i = begin.length - 1; while (i > 0 && begin[i] > m) i--; const to = begin[i + 1] ?? len, l = to - begin[i]; return after[i] + (l > 0 ? dur[i] * Math.max(0, Math.min(1, (to - m) / l)) : 0) }
  return { coords, at, len, foot, secs, turns: steps.length ? turnsOf(steps, begin, name, foot) : [], total }
}

// ---- where on the line
/** The point of the line you are at: { m, off: meters beside it, p: [lng, lat], i }. from = where you were on it: a line that crosses itself or comes back
 *  the same street must not throw you ahead, so nearby parts win while they fit. */
export function onLine(way, pos, from = null) {
  const { coords, at } = way, me = [pos.lng, pos.lat], k = Math.cos(rad(pos.lat)), look = (lo, hi) => {
    let best = null
    for (let i = 0; i < coords.length - 1; i++) {
      if (at[i + 1] < lo || at[i] > hi) continue
      const [x1, y1] = [(coords[i][0] - me[0]) * k, coords[i][1] - me[1]], dx = (coords[i + 1][0] - coords[i][0]) * k, dy = coords[i + 1][1] - coords[i][1], l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, -(x1 * dx + y1 * dy) / l)) : 0, off = Math.hypot(x1 + dx * t, y1 + dy * t) * M
      if (!best || off < best.off - 0.01) best = { off, i, m: at[i] + (at[i + 1] - at[i]) * t, p: [coords[i][0] + (coords[i + 1][0] - coords[i][0]) * t, coords[i][1] + dy * t] }
    }
    return best }
  if (from !== null) { const near = look(from - 60, from + (way.foot ? 150 : 700)); if (near && near.off < (way.foot ? 25 : 35)) return near }
  return look(-1, Infinity)
}
/** Which way the line runs here, looking a few steps ahead. */
export function lineCourse(way, m) { const a = pointAt(way, m), b = pointAt(way, Math.min(way.len, m + (way.foot ? 14 : 30))); return gap(a, b) < 1 ? course(pointAt(way, Math.max(0, m - 14)), a) : course(a, b) }
export function pointAt({ coords, at, len }, m) { if (m >= len) return coords.at(-1); let i = 0; while (i < at.length - 2 && at[i + 1] <= m) i++; const t = Math.max(0, (m - at[i]) / (at[i + 1] - at[i] || 1)); return [coords[i][0] + (coords[i + 1][0] - coords[i][0]) * t, coords[i][1] + (coords[i + 1][1] - coords[i][1]) * t] }
/** The line cut where you are, for the map. */
export const cutAt = (way, on) => (on ? { done: [...way.coords.slice(0, on.i + 1), on.p], left: [on.p, ...way.coords.slice(on.i + 1)] } : { done: null, left: way.coords })

// ---- the walk itself
const LOST = 15000 // this long without a position worth anything: say so
/** Follows one trip. fix(pos, t) for every position the phone gives, line(way) for every new route, now(t) = everything a screen needs.
 *  pos = { lat, lng, accuracy, heading, speed }. now().need = true: you left the line (or have none yet), ask for a new route.
 *  A position that jumps (indoors, between tall houses) is not believed until three in a row say the same. */
export function guide(place, foot = true) {
  let way = null, on = null, me = null, prev = null, odd = [], away = 0, far_ = 0, door = 0, doorAt = 0, there = false, head = null, seen = 0, vague = 0, blur = 0, since = null
  const goal = [place.lng, place.lat], top = foot ? 7 : 55
  const put = (pos, t) => {
    const c = [pos.lng, pos.lat]
    if (prev && gap(prev.c, c) > 8) { head = { a: course(prev.c, c), t }; prev = { c, t } } else if (!prev) prev = { c, t }
    if (pos.speed > (foot ? 0.7 : 2) && Number.isFinite(pos.heading)) head = { a: pos.heading, t }
    me = { ...pos, c, t }; seen = t
    const d = gap(c, goal), sharp = pos.accuracy <= 65
    if (way) {
      on = onLine(way, pos, on?.m ?? null); far_ = Math.max(far_, on.m)
      const wide = Math.max(foot ? 30 : 45, Math.min(75, pos.accuracy * 1.3)), back = far_ - on.m > (foot ? 45 : 120) // beside the line, or walking back along it
      away = on.off > wide || back ? away + 1 : 0
    }
    door = sharp && (d <= (foot ? 35 : 55) || (way && way.len - on.m < 20 && on.off < 30 && d < 90)) ? door + 1 : 0; if (door === 1) doorAt = t; if (door >= 2) there = true
  }
  return {
    line(w) { way = w; on = null; far_ = 0; away = 0; if (w && me) { on = onLine(w, me); far_ = on.m } },
    fix(pos, t) {
      since ??= t; if (!(pos.accuracy <= 150)) { vague = t; blur = pos.accuracy; return }
      if (me) {
        const d = gap(me.c, [pos.lng, pos.lat]), dt = Math.max(1, (t - me.t) / 1000)
        if (d > top * dt + pos.accuracy + Math.min(60, me.accuracy)) {
          odd = odd.length && gap(odd.at(-1), [pos.lng, pos.lat]) < 40 + pos.accuracy ? [...odd, [pos.lng, pos.lat]] : [[pos.lng, pos.lat]]
          if (odd.length < 3) return
          prev = null
        }
      }
      odd = []; put(pos, t)
    },
    now(t) {
      since ??= t; if (door === 1 && t - doorAt > 4000 && t - seen < LOST) there = true // standing still, some phones say nothing more
      // Right before the door (a parking lot, a mall) nobody walks on the line: no complaint and no new question there.
      const m = on?.m ?? 0, i = way ? way.turns.findIndex(x => x.m > m + (foot ? 4 : 8)) : -1, next = way ? way.turns[i] || way.turns.at(-1) || null : null, then = i >= 0 ? way.turns[i + 1] : null, moving = head && t - head.t < 6000 ? head.a : null, along = way && on ? lineCourse(way, m) : null
      const left = way ? Math.max(0, way.len - m) : me ? gap(me.c, goal) * 1.25 : null, off = away >= 3 && gap(me.c, goal) > (foot ? 60 : 110), weak = me ? t - seen > LOST || odd.length > 0 && t - seen > 6000 : (vague > 0 && t - since > 4000) || t - since > LOST
      return {
        there, me: me && { lat: me.lat, lng: me.lng, accuracy: me.accuracy }, way, on, off, weak, rough: !me && vague > 0 && t - since > 10000 && blur > 1000, need: !!me && (!way || off), left,
        secs: way ? way.secs(m) : left === null ? null : left / (foot ? 1.3 : 9), next, to: next ? Math.max(0, next.m - m) : null, then: then && then.m - next.m < (foot ? 45 : 160) && !then.end ? then : null,
        // On the line and going its way the map turns with the line, which is calm; else with you.
        turn: moving !== null && (along === null || off || Math.abs(bend(moving, along)) > 60) ? moving : along ?? moving ?? (me ? course(me.c, goal) : 0), at: on && !off && on.off < (foot ? 18 : 30) ? on.p : me?.c || null,
      }
    },
  }
}
/** Minutes to show. By car a little is added for lights and parking while there is still a way to go: the route knows no traffic. */
export const minsOf = (secs, foot) => Math.max(1, Math.round(secs / 60) + (foot ? 0 : Math.min(2, Math.floor(secs / 120))))
