// crop.jsx — a photo from the phone, moved and zoomed right where it will stand. Nothing is uploaded here.
//   const file = await openPhoto(f)    -> { src, w, h, see: transparent background?, warn: one line or '' , tone }
//   <Crop ref={r} photo={file} />      fills its box; r.current.blob(width, height) -> what you see, as a file
import { useEffect, useImperativeHandle, useLayoutEffect, useRef } from 'react'
import { TONES } from '../cuts'
import { rubber, springTo } from '../fx'

const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), WEAR = Object.entries(TONES).map(([k, t]) => [k, rgb(t[0])])
/** What the phone can see in a photo: how light it is, how sharp, whether it was cut out already, and which of our seven colours it is closest to. */
function look(im) {
  const c = document.createElement('canvas'), S = 96; c.width = c.height = S; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, S, S); const d = x.getImageData(0, 0, S, S).data, L = new Float32Array(S * S), votes = {}; let light = 0, clear = 0
  for (let i = 0, p = 0; i < d.length; i += 4, p++) {
    const [r, g, b, a] = [d[i], d[i + 1], d[i + 2], d[i + 3]], hi = Math.max(r, g, b), lo = Math.min(r, g, b); L[p] = 0.3 * r + 0.59 * g + 0.11 * b; light += L[p]; if (a < 20) { clear++; continue }
    const s = hi ? (hi - lo) / hi : 0, mid = Math.hypot(p % S - S / 2, ((p / S) | 0) - S / 2) < S * 0.4 ? 2 : 1 // the middle is the food
    if (s < 0.4 || hi < 70) continue; let best = null, far = 1e9; for (const [k, t] of WEAR) { const q = Math.hypot(r - t[0], g - t[1], b - t[2]); if (q < far) { far = q; best = k } } votes[best] = (votes[best] || 0) + s * s * (hi / 255) ** 2 * mid
  }
  let sum = 0, sq = 0, n = 0; for (let y = 1; y < S - 1; y++) for (let k = 1; k < S - 1; k++) { const p = y * S + k, e = 4 * L[p] - L[p - 1] - L[p + 1] - L[p - S] - L[p + S]; sum += e; sq += e * e; n++ }
  return { light: light / (S * S), sharp: sq / n - (sum / n) ** 2, see: clear / (S * S) > 0.08, tone: Object.entries(votes).sort((a, b) => b[1] - a[1])[0]?.[0] || null }
}
export async function openPhoto(file) {
  if (!/^image\//.test(file.type) && !/\.(jpe?g|png|webp|heic|heif)$/i.test(file.name)) throw new Error('Pick a photo.')
  const src = URL.createObjectURL(file), im = new Image(); im.src = src
  try { await im.decode() } catch { if (!im.naturalWidth) { URL.revokeObjectURL(src); throw new Error('That photo could not be opened. Try another one.') } }
  const s = look(im), w = im.naturalWidth, h = im.naturalHeight
  return { im, src, w, h, see: s.see, tone: s.tone, warn: s.see || file.stock ? '' : s.light < 60 ? 'A bit dark. Next to a window it looks twice as good.' : Math.min(w, h) < 700 ? 'A small photo, it may look soft.' : s.sharp < 18 ? 'It looks a little blurry. Hold still and try once more?' : '' }
}
const toBlob = (c, type, q) => new Promise((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error('That photo could not be prepared.'))), type, q))
/** A dish without a background: its empty edges cut off, small enough to load fast, still see-through. */
export async function cutBlob({ im, w, h }, max = 760) {
  const k = Math.min(1, 1400 / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k); const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, c.width, c.height)
  const d = x.getImageData(0, 0, c.width, c.height).data; let l = c.width, r = 0, t = c.height, b = 0; for (let y = 0; y < c.height; y += 2) for (let i = 0; i < c.width; i += 2) if (d[(y * c.width + i) * 4 + 3] > 24) { l = Math.min(l, i); r = Math.max(r, i); t = Math.min(t, y); b = Math.max(b, y) }
  const cw = Math.max(1, r - l), ch = Math.max(1, b - t), s = max / Math.max(cw, ch), o = document.createElement('canvas'); o.width = o.height = max; o.getContext('2d').drawImage(c, l, t, cw, ch, (max - cw * s) / 2, (max - ch * s) / 2, cw * s, ch * s); return toBlob(o, 'image/png')
}

export function Crop({ photo, ref, label = 'Your photo. Drag to move it, pinch to make it bigger' }) {
  const box = useRef(null), img = useRef(null), v = useRef({ x: 0, y: 0, z: 1 }), g = useRef(new Map()), start = useRef(null), anim = useRef(null)
  const size = () => { const b = box.current, W = b.clientWidth, H = b.clientHeight, k = Math.max(W / photo.w, H / photo.h); return { W, H, k } }
  const draw = () => { const { k } = size(), { x, y, z } = v.current; img.current.style.transform = `translate(-50%,-50%) translate(${x}px,${y}px) scale(${k * z})` }
  const room = () => { const { W, H, k } = size(), z = v.current.z; return [Math.max(0, (photo.w * k * z - W) / 2), Math.max(0, (photo.h * k * z - H) / 2)] }
  const inside = () => { const s = v.current, z = Math.min(4, Math.max(1, s.z)); const old = { ...s }; s.z = z; const [mx, my] = room(), to = { x: Math.max(-mx, Math.min(mx, s.x)), y: Math.max(-my, Math.min(my, s.y)), z }; anim.current?.cancel(); anim.current = springTo(0, 1, { duration: 0.32, bounce: 0 }, p => { v.current = { x: old.x + (to.x - old.x) * p, y: old.y + (to.y - old.y) * p, z: old.z + (to.z - old.z) * p }; draw() }) }
  useLayoutEffect(() => { v.current = { x: 0, y: 0, z: 1 }; draw(); const o = new ResizeObserver(draw); o.observe(box.current); return () => { o.disconnect(); anim.current?.cancel() } }, [photo.src]) // eslint-disable-line react-hooks/exhaustive-deps
  const mark = () => { const l = [...g.current.values()]; if (!l.length) { start.current = null; return } const cx = l.reduce((a, p) => a + p.x, 0) / l.length, cy = l.reduce((a, p) => a + p.y, 0) / l.length; start.current = { cx, cy, d: l[1] ? Math.hypot(l[0].x - l[1].x, l[0].y - l[1].y) : 0, ...v.current } }
  const down = e => { anim.current?.cancel(); e.currentTarget.setPointerCapture?.(e.pointerId); g.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); mark() }
  const move = e => {
    if (!g.current.has(e.pointerId) || !start.current) return; g.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); const l = [...g.current.values()], s = start.current, cx = l.reduce((a, p) => a + p.x, 0) / l.length, cy = l.reduce((a, p) => a + p.y, 0) / l.length
    let z = s.z; if (l[1] && s.d) z = Math.max(0.8, Math.min(5, s.z * Math.hypot(l[0].x - l[1].x, l[0].y - l[1].y) / s.d)); v.current.z = z
    const r = box.current.getBoundingClientRect(), ox = s.cx - r.left - r.width / 2, oy = s.cy - r.top - r.height / 2, q = z / s.z, [mx, my] = room(), soft = (n, m) => (n > m ? m + rubber(n - m, 300) : n < -m ? -m - rubber(-m - n, 300) : n)
    v.current.x = soft(ox - (ox - s.x) * q + cx - s.cx, mx); v.current.y = soft(oy - (oy - s.y) * q + cy - s.cy, my); draw()
  }
  const up = e => { g.current.delete(e.pointerId); mark(); if (!g.current.size) inside() }
  const by = (dx, dy, dz) => { v.current = { x: v.current.x + dx, y: v.current.y + dy, z: v.current.z * dz }; inside() }
  useEffect(() => { const el = box.current, f = e => { e.preventDefault(); if (e.ctrlKey || e.metaKey) by(0, 0, Math.exp(-e.deltaY / 180)); else by(-e.deltaX, -e.deltaY, 1) }; el.addEventListener('wheel', f, { passive: false }); return () => el.removeEventListener('wheel', f) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const keys = e => { const m = { ArrowLeft: [-24, 0, 1], ArrowRight: [24, 0, 1], ArrowUp: [0, -24, 1], ArrowDown: [0, 24, 1], '+': [0, 0, 1.15], '=': [0, 0, 1.15], '-': [0, 0, 1 / 1.15] }[e.key]; if (m) { e.preventDefault(); by(...m) } }
  useImperativeHandle(ref, () => ({ zoom: f => by(0, 0, f), async blob(w, h, q = 0.82) {
    const { W, H, k } = size(), { x, y, z } = v.current, s = k * Math.max(1, z), [mx, my] = room(), px = Math.max(-mx, Math.min(mx, x)), py = Math.max(-my, Math.min(my, y)), sw = W / s, sh = H / s, sx = photo.w / 2 - px / s - sw / 2, sy = photo.h / 2 - py / s - sh / 2
    const at = async (a, b, r) => { const c = document.createElement('canvas'); c.width = a; c.height = b; const t = c.getContext('2d'); t.imageSmoothingQuality = 'high'; t.fillStyle = '#fff'; t.fillRect(0, 0, a, b); t.drawImage(photo.im, sx, sy, sw, sh, 0, 0, a, b); return toBlob(c, 'image/jpeg', r) }
    const f = Math.min(1, Math.max(0.6, sw / w)) // never blown up much beyond what the photo has
    return { big: await at(Math.round(w * f), Math.round(h * f), q), small: await at(Math.round(w * 0.44), Math.round(h * 0.44), 0.78) }
  } }))
  return <div ref={box} role="application" aria-label={label} tabIndex={0} className="crop" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={keys}><img ref={img} src={photo.src} alt="" draggable={false} style={{ width: photo.w, height: photo.h }} /></div>
}

/** Two ways to a photo. onFile(file) with what they took or picked. */
export function Snap({ onFile, take = 'Take a photo', choose = 'Pick one', busy, children }) {
  const cam = useRef(null), lib = useRef(null), got = e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onFile(f) }
  return <><input ref={cam} type="file" accept="image/*" capture="environment" hidden onChange={got} data-testid="cam" /><input ref={lib} type="file" accept="image/*" hidden onChange={got} data-testid="lib" />{children({ take: () => !busy && cam.current.click(), pick: () => !busy && lib.current.click(), words: [take, choose] })}</>
}
