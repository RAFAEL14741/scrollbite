// print.js — pictures made on the phone: the month for the wall, the card for a table, the sticker for the door. Same letters, colours and food as the app.
// draw...(canvas, ...) paints; savePicture and printPicture take it out of the phone. Nothing is uploaded.
import QR from 'qrcode'
import { TONES, cutOf, cut } from '../cuts'
import { ems, hang } from '../fit'
import { MARK } from '../mark'
import { shopTone } from './tone'

const INK = '#22130C', PLATE = '#FFFBF2', load = src => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src })
const fonts = () => Promise.all([document.fonts.load('80px Anton', 'ABC 123'), document.fonts.load('italic 60px "Instrument Serif"', 'abc'), document.fonts.load('700 30px Archivo', 'abc 123')]).catch(() => {})
const mark = c => load('data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="256" height="256" color="${c}">${MARK}</svg>`))
/** A name in Anton as big as it fits: { px, rows }. */
export function fit(name, width, max, lines) {
  const words = String(name).trim().split(/\s+/); let last = null
  for (let s = max; s >= 24; s -= 2) { const room = width / s, rows = ['']; for (const w of words) { const t = rows.at(-1) ? rows.at(-1) + ' ' + w : w; if (ems(t) <= room || !rows.at(-1)) rows[rows.length - 1] = t; else rows.push(w) } last = { px: s, rows }; if (rows.length <= lines && rows.every(r => ems(r) <= room)) return last }
  return last
}
const big = (g, text, x, y, px, color) => { g.font = `${px}px Anton`; g.fillStyle = color; g.fillText(String(text), x + hang(text) * px, y) }
const human = (g, text, x, y, px, color) => { g.font = `italic ${px}px "Instrument Serif"`; g.fillStyle = color; g.fillText(text, x, y) }
const plain = (g, text, x, y, px, color, w = 700) => { g.font = `${w} ${px}px Archivo`; g.fillStyle = color; g.fillText(text, x, y) }
function wrap(g, text, width) { const rows = ['']; for (const w of text.split(' ')) { const t = rows.at(-1) ? rows.at(-1) + ' ' + w : w; if (g.measureText(t).width <= width || !rows.at(-1)) rows[rows.length - 1] = t; else rows.push(w) } return rows }
function food(g, img, x, y, size, deg = 8) { if (!img) return; const k = size / Math.max(img.width, img.height); g.save(); g.translate(x, y); g.rotate(deg * Math.PI / 180); g.shadowColor = 'rgb(34 19 12 / .3)'; g.shadowBlur = size * 0.06; g.shadowOffsetY = size * 0.035; g.drawImage(img, -img.width * k / 2, -img.height * k / 2, img.width * k, img.height * k); g.restore() }
/** The code, square by square on whole pixels, so a printer keeps its edges. -> the size it really has. */
function code(g, url, x, y, size) { const q = QR.create(url, { errorCorrectionLevel: 'M' }).modules, k = Math.floor(size / q.size); g.fillStyle = INK; for (let r = 0; r < q.size; r++) for (let c = 0; c < q.size; c++) if (q.get(r, c)) g.fillRect(x + c * k, y + r * k, k, k); return k * q.size }
const start = (c, w, h, color) => { c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = color; g.fillRect(0, 0, w, h); g.textBaseline = 'alphabetic'; return g }

/** One month, 1080x1350: for a brother, a partner, the wall. The same numbers and the same words as the page. m = { month, year, guests, new, how } */
export async function drawMonth(c, { place, page, m }) {
  await fonts(); const [fill, on] = TONES[shopTone(place, page)], g = start(c, 1080, 1350, fill), [img, logo] = await Promise.all([load(cut(cutOf(place).id, 'l')), mark(INK)]), n = String(m.guests)
  food(g, img, 860, 640, 620, 10)
  const name = fit(place.name, 940, 84, 1); big(g, name.rows[0], 70, 130, Math.min(name.px, 84), on); human(g, `In ${m.month} ${m.year}`, 70, 212, 64, on)
  const px = n.length > 2 ? 420 : 560; big(g, n, 62, 212 + px * 0.92, px, on); const y = 212 + px * 0.92
  big(g, m.guests === 1 ? 'person came' : 'people came', 70, y + 118, 96, on); big(g, `${m.new} for the first time`, 70, y + 214, 66, on)
  g.fillStyle = PLATE; g.fillRect(0, 1096, 1080, 254); g.font = '600 32px Archivo'; wrap(g, m.how, 760).slice(0, 5).forEach((r, i) => plain(g, r, 70, 1156 + i * 42, 32, INK, 600))
  if (logo) g.drawImage(logo, 884, 1138, 126, 126); plain(g, 'ScrollBite', 884, 1310, 25, INK, 700)
}
/** The card on a table, one A6 page: 1240x1748 = 300 dots an inch. */
export async function drawCard(c, { place, page, url, practice }) {
  await fonts(); const [fill, on] = TONES[shopTone(place, page)], g = start(c, 1240, 1748, fill), [img, logo] = await Promise.all([load(cut(cutOf(place).id, 'l')), mark(INK)])
  human(g, `At ${place.name}`, 84, 146, Math.min(78, 78 * 1000 / Math.max(1000, (g.font = 'italic 78px "Instrument Serif"', g.measureText(`At ${place.name}`).width))), on)
  ;['Not sure', 'what', 'to get?'].forEach((w, i) => big(g, w, 84, 404 + i * 218, 228, on))
  food(g, img, 1000, 610, 580, 10)
  g.fillStyle = PLATE; g.beginPath(); g.roundRect(0, 1000, 1240, 900, [90, 90, 0, 0]); g.fill()
  const size = code(g, url, 84, 1096, 500), x = 84 + size + 66
  big(g, 'Point your', x, 1186, 88, INK); big(g, 'camera here', x, 1290, 88, INK); g.font = 'italic 62px "Instrument Serif"'; wrap(g, 'See the dishes people filmed at this place.', 1240 - x - 60).forEach((r, i) => human(g, r, x, 1386 + i * 66, 62, INK))
  if (logo) g.drawImage(logo, 84, 1626, 62, 62); plain(g, 'ScrollBite. Nobody can pay to be first.', 166, 1669, 34, INK, 600)
  if (practice) big(g, 'Practice', 1156 - ems('Practice') * 72, 1688, 72, INK)
}
/** The sticker for the door, square, 1200x1200 (10 cm). */
export async function drawSticker(c, { place, page, url, practice }) {
  await fonts(); const [fill, on] = TONES[shopTone(place, page)], g = start(c, 1200, 1200, fill), [img, logo] = await Promise.all([load(cut(cutOf(place).id, 'l')), mark(on)])
  big(g, 'See it', 74, 236, 208, on); big(g, 'before you', 74, 440, 208, on); big(g, 'eat it', 74, 644, 208, on); food(g, img, 1010, 730, 560, -8)
  g.fillStyle = PLATE; g.beginPath(); g.roundRect(74, 708, 420, practice ? 476 : 420, 46); g.fill(); const q = QR.create(url, { errorCorrectionLevel: 'M' }).modules.size, k = Math.floor(350 / q); code(g, url, 74 + (420 - k * q) / 2, 708 + (420 - k * q) / 2, 350)
  if (practice) big(g, 'Practice', 74 + (420 - ems('Practice') * 48) / 2, 1168, 48, INK)
  if (logo) g.drawImage(logo, 540, 1052, 72, 72); plain(g, 'ScrollBite', 628, 1102, 40, on, 700)
}
const blob = c => new Promise((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error('picture'))), 'image/png'))
/** The phone's own share sheet (Save Image, AirDrop, Messages), else a download. -> 'shared' | 'saved' | 'closed' */
export async function savePicture(c, name) {
  const b = await blob(c), f = new File([b], name, { type: 'image/png' })
  if (navigator.canShare?.({ files: [f] }) && matchMedia('(pointer: coarse)').matches) try { await navigator.share({ files: [f] }); return 'shared' } catch (e) { if (e.name === 'AbortError') return 'closed' }
  const u = URL.createObjectURL(b), a = document.createElement('a'); a.href = u; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 9000); return 'saved'
}
/** One page of paper with only the picture on it. mm = [width, height]. */
export async function printPicture(c, [w, h]) {
  const u = URL.createObjectURL(await blob(c)), box = document.createElement('div'), st = document.createElement('style')
  st.textContent = `@page{size:${w}mm ${h}mm;margin:0}@media screen{.to-print{display:none}}@media print{html,body{position:static!important;height:auto!important;overflow:visible!important;background:none!important}body>*:not(.to-print){display:none!important}.to-print img{display:block;width:${w}mm;height:${h}mm;-webkit-print-color-adjust:exact;print-color-adjust:exact}}`
  box.className = 'to-print'; const i = new Image(); i.src = u; box.append(i); document.head.append(st); document.body.append(box); await i.decode().catch(() => {})
  const bye = () => { box.remove(); st.remove(); URL.revokeObjectURL(u); removeEventListener('afterprint', bye) }; addEventListener('afterprint', bye); setTimeout(bye, 120000); window.print()
}
