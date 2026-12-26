// media.js — getting a clip or photo ready on the phone: small, 15 seconds, cover picture, nothing hidden in it. Nothing is uploaded here.
// For a screen: prepare(file, { onProgress, signal }). Show the real percent while it runs ("Getting your clip ready, 40%") and m.note under the preview.
export const MAX_SECS = 15, MAX_MB = 25 // MAX_MB is only for clips this phone could not make small (small ones are about 4)
const EXT = { 'video/mp4': 'mp4', 'video/quicktime': 'mov' }
const typeOf = f => (EXT[f.type] ? f.type : /\.mov$/i.test(f.name) ? 'video/quicktime' : /\.(mp4|m4v)$/i.test(f.name) ? 'video/mp4' : null)

const toBlob = (c, q = 0.82) => new Promise((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error('no blob'))), 'image/jpeg', q))
function draw(src, w, h, max, square) {
  const c = document.createElement('canvas')
  if (square) { const k = Math.min(w, h); c.width = c.height = max; c.getContext('2d').drawImage(src, (w - k) / 2, (h - k) / 2, k, k, 0, 0, max, max) } else { const k = Math.min(1, max / Math.max(w, h)); c.width = Math.round(w * k); c.height = Math.round(h * k); c.getContext('2d').drawImage(src, 0, 0, c.width, c.height) }
  return c
}
/** Any photo the phone can open -> a JPEG blob. Drawing it again also drops the hidden GPS data in the file. */
export function photoBlob(file, max = 1440, square = false) {
  return new Promise((ok, no) => {
    const url = URL.createObjectURL(file), im = new Image(), end = () => URL.revokeObjectURL(url)
    im.onload = () => toBlob(draw(im, im.naturalWidth, im.naturalHeight, max, square)).then(ok, no).finally(end)
    im.onerror = () => { end(); no(new Error('That photo could not be opened')) }
    im.src = url
  })
}
// The cover: 720 wide for an upright clip and about 60 KB, because every place on Watch loads one before its clip.
async function cover(v) { const c = draw(v, v.videoWidth, v.videoHeight, 1280); let b = null; for (const q of [0.72, 0.6, 0.48, 0.36]) { b = await toBlob(c, q); if (b.size <= 62000) break } return b }
// Length and a cover frame from the video itself. iPhones only decode a frame once the video has really started.
function look(file) {
  return new Promise(ok => {
    const v = document.createElement('video'), url = URL.createObjectURL(file); let done = false
    const end = poster => { if (done) return; done = true; clearTimeout(t); const secs = Number.isFinite(v.duration) ? v.duration : null; v.pause(); v.removeAttribute('src'); v.load(); URL.revokeObjectURL(url); ok({ secs, poster }) }
    const grab = async () => { if (done) return; if (!v.videoWidth) return end(null); try { end(await cover(v)) } catch { end(null) } }
    const t = setTimeout(() => (v.readyState >= 2 ? grab() : end(null)), 7000)
    v.muted = true; v.playsInline = true; v.preload = 'auto'
    v.onerror = () => end(null)
    v.onseeked = () => setTimeout(grab, 60)
    v.onloadeddata = () => { v.play().then(() => v.pause(), () => {}).finally(() => { try { v.currentTime = Math.min(0.6, (v.duration || 1) / 3) } catch { grab() } }) }
    v.src = url; v.load()
  })
}
// ---- hidden data in videos. Phones write where you filmed into the file. An mp4 or mov is a list of boxes; the picture and sound
// need only a few boxes. Everything else (udta, meta, uuid, phone makers' own) and the data tracks (position, motion) is blanked in
// place, so no box moves and the video still plays. Empty space (free, skip, wide) too: a tool can rename an old box to that and leave the words in it. A file we cannot read this way is refused, never sent as it is.
const KEEP = new Set(['ftyp', 'moov', 'mdat', 'styp', 'sidx', 'moof', 'mfra']), KEEP_IN = new Set(['mvhd', 'trak', 'mvex', 'iods', 'cmov']), INFO = new Set(['udta', 'meta', 'uuid', 'XMP_', 'free', 'skip', 'wide']), DEEP = new Set(['trak', 'mdia', 'minf', 'stbl']), FREE = [102, 114, 101, 101], REFUSED = 'That video could not be prepared. Try another one, or a photo.'
export async function scrubVideo(file, type = file.type) {
  const no = () => new Error(REFUSED), cuts = [], ends = []; let moov = false, media = false, stop = file.size
  for (let at = 0; at < file.size;) {
    const h = new DataView(await file.slice(at, at + 16).arrayBuffer()); if (h.byteLength < 8) break // a few loose bytes at the end
    let n = h.getUint32(0), head = 8; if (n === 1) { if (h.byteLength < 16) throw no(); n = Number(h.getBigUint64(8)); head = 16 } else if (n === 0) n = file.size - at
    const t = String.fromCharCode(...new Uint8Array(h.buffer, 4, 4)); if (n < head || at + n > file.size) { if (moov && media) { stop = at; break } throw no() } // something stuck on behind the video: left out
    if (t === 'mdat') media = true
    if (!KEEP.has(t)) cuts.push([at + 4, new Uint8Array(FREE)], [at + head, new Uint8Array(n - head)])
    if (t === 'moov') { if (n > 2e7) throw no(); moov = true; const buf = new Uint8Array(await file.slice(at, at + n).arrayBuffer()); clean(buf, head, n, ends, true); cuts.push([at, buf]) }
    at += n
  }
  if (!moov) throw no()
  ends.forEach(([at, n]) => { if (n && at + n <= stop) cuts.push([at, new Uint8Array(n)]) }) // what the data tracks held
  cuts.sort((a, b) => a[0] - b[0]); const out = []; let at = 0
  for (const [from, bytes] of cuts) { if (from < at) throw no(); out.push(file.slice(at, from), bytes); at = from + bytes.length }
  return new Blob([...out, file.slice(at, stop)], { type })
}
const name = (b, i) => String.fromCharCode(b[i], b[i + 1], b[i + 2], b[i + 3])
/** The boxes in b between two places: [type, start, size], or throws when they do not add up. */
function boxes(b, i, end) { const v = new DataView(b.buffer), l = []; while (i + 8 <= end) { const n = v.getUint32(i); if (n < 8 || i + n > end) { if (n === 0) break; throw new Error(REFUSED) } l.push([name(b, i + 4), i, n]); i += n } return l }
function clean(b, from, end, ends, top) {
  for (const [t, i, n] of boxes(b, from, end)) {
    const wipe = () => { b.set(FREE, i + 4); b.fill(0, i + 8, i + n) }
    if (t === 'cmov') throw new Error(REFUSED) // a packed index: cannot be looked into
    if (top ? !KEEP_IN.has(t) : INFO.has(t)) wipe(); else if (t === 'trak' && isData(b, i, n)) { samples(b, i, n, ends); wipe() } else if (DEEP.has(t)) clean(b, i + 8, i + n, ends)
  }
}
const find = (b, i, n, path) => { let l = [i, n]; for (const t of path) { const x = boxes(b, l[0] + 8, l[0] + l[1]).find(y => y[0] === t); if (!x) return null; l = [x[1], x[2]] } return l }
// Only picture and sound stay. Drones and action cameras write the spot of every second into a TEXT track, so a list of bad kinds always misses one (test/lock.py gps).
const isData = (b, i, n) => { const h = find(b, i, n, ['mdia', 'hdlr']); return !h || h[1] < 20 || !['vide', 'soun'].includes(name(b, h[0] + 16)) }
// Where a data track's bytes are: its pieces (stco or co64), how many samples each has (stsc), how big those are (stsz).
function samples(b, i, n, ends) {
  const v = new DataView(b.buffer), at = t => find(b, i, n, ['mdia', 'minf', 'stbl', t])?.[0], sz = at('stsz'), sc = at('stsc'), co = at('stco'), big = at('co64'); if (!sz || !sc || !(co || big)) return
  const same = v.getUint32(sz + 12), total = v.getUint32(sz + 16), runs = v.getUint32(sc + 12), parts = v.getUint32((co || big) + 12); let s = 0, r = 0
  for (let c = 0; c < parts && s < total; c++) {
    while (r + 1 < runs && v.getUint32(sc + 16 + (r + 1) * 12) <= c + 1) r++
    let len = 0; for (let k = v.getUint32(sc + 20 + r * 12); k > 0 && s < total; k--, s++) len += same || v.getUint32(sz + 20 + s * 4)
    ends.push([co ? v.getUint32(co + 16 + c * 4) : Number(v.getBigUint64(big + 16 + c * 8)), len])
  }
}
/** Fetches the shrinker (109 KB) before it is needed. Call it when the Post screen opens. */
export const warmUp = () => { import('./shrink.js').catch(() => {}) }
const mb = n => Math.max(1, Math.round(n / 1048576)), mins = s => (s < 90 ? `${Math.round(s)} seconds` : `${Math.round(s / 60)} minutes`)
const halted = () => Object.assign(new Error('stopped'), { name: 'AbortError', code: 'stopped' })
/** -> { kind, blob, type, ext, poster, url, note, secs } or throws an Error whose message can be shown as it is (code 'stopped': the person left, show nothing).
 *  note = one line for under the preview, or null: only the first 15 seconds were kept, or the clip is big because this phone could not make it smaller.
 *  onProgress(0..1): only while a video is made smaller. signal: an AbortSignal, to stop it. */
export async function prepare(file, { onProgress, signal } = {}) {
  if (/^image\//.test(file.type) || /\.(jpe?g|png|webp|heic)$/i.test(file.name)) {
    const blob = await photoBlob(file); return { kind: 'image', blob, type: 'image/jpeg', ext: 'jpg', poster: null, note: null, url: URL.createObjectURL(blob) }
  }
  if (/webm|matroska/i.test(file.type) || /\.(webm|mkv)$/i.test(file.name)) throw new Error('This kind of video does not work here. Film it with your phone\u2019s camera, or pick a photo.')
  let type = typeOf(file); if (!type) throw new Error('Pick a video or a photo')
  const small = await import('./shrink.js').then(s => s.shrink(file, { onProgress, signal }), () => ({ ok: false, why: 'nocodec' })) // no signal and never loaded: the clip as it is
  if (small.why === 'stopped' || signal?.aborted) throw halted()
  if (small.why === 'long') throw new Error(`That video is ${mins(small.secs)}. Cut the best ${MAX_SECS} seconds in your Photos app and pick it again.`)
  let blob = small.ok ? small.blob : null, note = small.cut ? `That was ${mins(small.cut)}. We kept the first ${MAX_SECS}.` : null; if (blob) type = 'video/mp4'
  const seen = await look(blob || file), secs = small.secs ?? seen.secs
  if (!blob) {
    if (small.why === 'broken' && !seen.poster) throw new Error(REFUSED)
    if (secs > MAX_SECS + 0.9) throw new Error(`That video is ${mins(secs)} and this phone cannot cut it here. Trim it to ${MAX_SECS} seconds in your Photos app and pick it again.`)
    if (file.size > MAX_MB * 1048576) throw new Error(`That video is ${mb(file.size)} MB, this phone could not make it smaller, and the limit is ${MAX_MB}. A shorter one will fit.`)
    if (small.why !== 'fine' && file.size > 6 * 1048576) note = `This phone could not make your clip smaller. It is ${mb(file.size)} MB, so posting may take a while.`
  }
  blob = await scrubVideo(blob || file, type); if (signal?.aborted) throw halted()
  return { kind: 'video', blob, type, ext: EXT[type], poster: seen.poster, note, secs, url: URL.createObjectURL(blob) }
}
/** prepare() that goes on while somebody is typing, or after they left the screen. -> { done: Promise of the clip, pct: 0..1 | null, on(f) -> stop listening, stop() }.
 *  pct is null for a photo (it takes no time) and until the video starts to shrink. done never rejects without somebody listening. */
export function begin(file) {
  const ears = new Set(), ctl = new AbortController(), job = { pct: null, on: f => { ears.add(f); return () => ears.delete(f) }, stop: () => ctl.abort() }
  job.done = prepare(file, { signal: ctl.signal, onProgress: p => { job.pct = p; ears.forEach(f => f(p)) } }); job.done.catch(() => {}); return job
}
