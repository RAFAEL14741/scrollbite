// media.js — getting a clip or photo ready on the phone: length, size, cover picture. Nothing is uploaded here.
export const MAX_SECS = 30, MAX_MB = 40
const EXT = { 'video/mp4': 'mp4', 'video/quicktime': 'mov', 'video/webm': 'webm' }
const typeOf = f => (EXT[f.type] ? f.type : /\.mov$/i.test(f.name) ? 'video/quicktime' : /\.(mp4|m4v)$/i.test(f.name) ? 'video/mp4' : /\.webm$/i.test(f.name) ? 'video/webm' : null)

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
// Length and a cover frame from the video itself. iPhones only decode a frame once the video has really started.
function look(file) {
  return new Promise(ok => {
    const v = document.createElement('video'), url = URL.createObjectURL(file); let done = false
    const end = poster => { if (done) return; done = true; clearTimeout(t); const secs = Number.isFinite(v.duration) ? v.duration : null; v.pause(); v.removeAttribute('src'); v.load(); URL.revokeObjectURL(url); ok({ secs, poster }) }
    const grab = async () => { if (done) return; if (!v.videoWidth) return end(null); try { end(await toBlob(draw(v, v.videoWidth, v.videoHeight, 1080), 0.8)) } catch { end(null) } }
    const t = setTimeout(() => (v.readyState >= 2 ? grab() : end(null)), 7000)
    v.muted = true; v.playsInline = true; v.preload = 'auto'
    v.onerror = () => end(null)
    v.onseeked = () => setTimeout(grab, 60)
    v.onloadeddata = () => { v.play().then(() => v.pause(), () => {}).finally(() => { try { v.currentTime = Math.min(0.6, (v.duration || 1) / 3) } catch { grab() } }) }
    v.src = url; v.load()
  })
}
/** -> { kind, blob, type, ext, poster, url } or throws an Error whose message can be shown as it is. */
export async function prepare(file) {
  if (/^image\//.test(file.type) || /\.(jpe?g|png|webp|heic)$/i.test(file.name)) {
    const blob = await photoBlob(file); return { kind: 'image', blob, type: 'image/jpeg', ext: 'jpg', poster: null, url: URL.createObjectURL(blob) }
  }
  const type = typeOf(file); if (!type) throw new Error('Pick a video or a photo')
  const { secs, poster } = await look(file)
  if (secs && secs > MAX_SECS + 0.9) throw new Error(`That video is ${Math.round(secs)} seconds. Trim it to ${MAX_SECS} in your Photos app and pick it again.`)
  if (file.size > MAX_MB * 1048576) throw new Error(`That video is ${Math.round(file.size / 1048576)} MB and the limit is ${MAX_MB}. A shorter one will fit.`)
  return { kind: 'video', blob: file, type, ext: EXT[type], poster, url: URL.createObjectURL(file) }
}
