// shrink.js — makes a clip small on the phone before it is uploaded: H.264, 720 on the short side, about 2.2 Mbit, 15 seconds at most,
// upright, no hidden data. Uses the phone's own video chip (WebCodecs) through Mediabunny (MPL-2.0). Loaded only when somebody picks a video.
// AAC sound (every iPhone clip) is copied as it is: Safari before 26 cannot make sound. Other sound is made into AAC where the phone can, else we stop.
// It never makes things worse: when anything is not right it says why and media.js goes on with the clip as it was filmed.
import { Input, Output, Conversion, MP4, QTFF, BlobSource, BufferTarget, Mp4OutputFormat, Quality, canEncodeVideo } from 'mediabunny'
export const SHORT = 720, RATE = 2.2e6, FPS = 30, SECS = 15, LONGEST = 60
const even = n => 2 * Math.round(n / 2), no = (why, more) => ({ ok: false, why, ...more })
/** What size it becomes: the short side 720, never bigger than it was. Upright clips are 720 wide. */
export function sizeFor(w, h) { const k = Math.min(1, SHORT / Math.min(w, h)); return { width: even(w * k), height: even(h * k) } }

/** Did it hang? Time away from the app does not count: the phone freezes the page then, and nothing is wrong with the clip. */
export function patience(ms, still, t0) {
  let from = t0, moved = t0, last = t0
  return { move: t => { moved = t }, slow: (t, hidden) => { const gap = t - last; last = t; if (hidden || gap > 2000) { from += gap; moved = Math.min(t, moved + gap) } return t - from > ms || t - moved > still } }
}
const hidden = () => typeof document !== 'undefined' && document.hidden
/** Back on screen, or stopped. */
const back = signal => new Promise(ok => { if (!hidden() || signal?.aborted) { ok(); return } const f = () => { if (hidden() && !signal?.aborted) return; document.removeEventListener('visibilitychange', f); signal?.removeEventListener('abort', f); ok() }; document.addEventListener('visibilitychange', f); signal?.addEventListener('abort', f) })

/** -> { ok: true, blob, secs, cut } (cut = how long it was, when only the first 15 seconds were kept) or { ok: false, why, secs }:
 *  'fine' it is small enough already | 'nocodec' this phone cannot do it | 'long' over a minute: cut it by hand | 'sound' the sound would be lost | 'slow' it took too long or stopped moving | 'broken' the file could not be read | 'stopped' by signal.
 *  onProgress(0..1). ms = the longest it may take, still = the longest it may stand still. */
export async function shrink(file, o = {}) {
  const r = await once(file, o); if (r.why !== 'broken' || !r.left) return r
  await back(o.signal); return once(file, o) // the phone took the video chip away while you were in another app: one more time
}
async function once(file, { onProgress, signal, ms = 45000, still = 12000 } = {}) {
  if (typeof VideoEncoder === 'undefined' || typeof VideoDecoder === 'undefined') return no('nocodec')
  let input = null, conv = null, why = 'broken', secs = null, timer = null, left = hidden(); const gone = () => { if (hidden()) left = true }; let give; const given = new Promise((_, x) => { give = x }), halt = w => { why = w; conv?.cancel().catch(() => {}); give(new Error(w)) }, stop = () => halt('stopped')
  given.catch(() => {}); if (typeof document !== 'undefined') document.addEventListener('visibilitychange', gone)
  try {
    if (signal?.aborted) return no('stopped')
    input = new Input({ formats: [MP4, QTFF], source: new BlobSource(file) })
    const v = await input.getPrimaryVideoTrack(), a = await input.getPrimaryAudioTrack(); if (!v) return no('broken')
    secs = await v.computeDuration(); if (secs > LONGEST) return no('long', { secs })
    const [w, h] = [await v.getDisplayWidth(), await v.getDisplayHeight()], to = sizeFor(w, h), long = secs > SECS + 0.5
    const fps = (await v.computePacketStats(120)).averagePacketRate, upright = await v.getRotation() === 0
    if (!long && upright && await v.getCodec() === 'avc' && Math.min(w, h) <= SHORT && file.size * 8 / Math.max(1, secs) <= RATE * 1.3) return no('fine', { secs })
    const quality = new Quality({ bitrate: Math.round(RATE * Math.min(1, (to.width * to.height) / (SHORT * 1280))) })
    if (!await v.canDecode() || !await canEncodeVideo('avc', { ...to, quality })) return no('nocodec', { secs })
    const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() })
    conv = await Conversion.init({ input, output, tracks: 'primary', tags: {}, showWarnings: false, ...(long && { trim: { start: 0, end: SECS } }), copy: { shiftTolerance: 0.1 }, audio: { codec: 'aac' },
      video: { ...to, fit: 'fill', codec: 'avc', quality, ...(fps > FPS + 1 && { frameRate: FPS }), keyFrameInterval: 2, forceTranscode: true, allowTransformationMetadata: false } })
    if (!conv.isValid) return no('nocodec', { secs })
    if (a && !conv.utilizedTracks.includes(a)) return no('sound', { secs })
    const wait = patience(ms, still, Date.now())
    conv.onProgress = p => { wait.move(Date.now()); onProgress?.(Math.min(1, p)) }
    signal?.addEventListener('abort', stop); if (signal?.aborted) return no('stopped', { secs })
    timer = setInterval(() => { if (wait.slow(Date.now(), hidden())) halt('slow') }, 500)
    await Promise.race([conv.execute(), given]) // a chip that hangs may never answer, not even to "cancel"
    const blob = new Blob([output.target.buffer], { type: 'video/mp4' }); if (blob.size < 1000) return no('broken', { secs })
    return { ok: true, blob, secs: Math.min(secs, SECS), cut: long ? Math.round(secs) : null, ...to }
  } catch { return no(why, { secs, left }) } finally { clearInterval(timer); if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', gone); signal?.removeEventListener('abort', stop); input?.dispose?.() }
}
