// sound.js — what you hear, and the three <video> elements that make it. The app itself is silent: no beeps, no chimes. (Real
// recordings may come later: a check-in, going, posted. Never a tone made in code.)
//
// Players. An iPhone lets a clip play with sound only if YOU touched that very element's sound. A new <video> per clip loses that on every
// swipe. So there are three, made once, and they move from card to card: the one playing, the next one, and one to spare. One tap on the
// sound button wakes all three (wake), and the sound then stays on while you swipe.
const LIMIT = 3, all = [], noop = () => {}
let clock = 0
function make() {
  const v = document.createElement('video')
  v.muted = true; v.defaultMuted = true; v.playsInline = true; v.disableRemotePlayback = true; v.disablePictureInPicture = true; v.preload = 'auto'; v.tabIndex = -1
  for (const [k, x] of [['playsinline', ''], ['webkit-playsinline', ''], ['muted', ''], ['aria-hidden', 'true']]) v.setAttribute(k, x)
  v.className = 'player'; const p = { v, me: null, src: '', at: 0 }
  const tell = (name, e) => p.me?.[name]?.(e, v)
  v.addEventListener('playing', () => { v.style.visibility = ''; tell('playing') }); v.addEventListener('timeupdate', () => { if (v.currentTime > 0) v.style.visibility = ''; tell('time') })
  v.addEventListener('waiting', () => tell('waiting')); v.addEventListener('ended', () => tell('ended')); v.addEventListener('error', () => { if (v.getAttribute('src')) { p.src = ''; tell('bad') } }) // src forgotten: the next claim loads it again
  v.addEventListener('loadedmetadata', () => { if (!v.videoWidth) tell('bad') })
  return p
}
export function players() { if (typeof document !== 'undefined') while (all.length < LIMIT) all.push(make()); return all }

/** Put a player into `host` for this clip. me = { mode: 'play' | 'ready' | 'off', playing, time, waiting, ended, bad } and is asked again each time.
 *  The same clip in the same place keeps its player. Otherwise the one unused the longest moves here; the one that plays is never taken. */
export function claim(me, host, src) {
  const l = players(); let p = l.find(x => x.me === me)
  if (!p) {
    const free = l.filter(x => !x.me || x.me.mode === 'off' || !x.v.isConnected).sort((a, b) => (b.src === src) - (a.src === src) || a.at - b.at)
    p = free[0] || (me.mode === 'play' ? l.filter(x => x.me.mode !== 'play').sort((a, b) => a.at - b.at)[0] : null); if (!p) return null
    p.me?.lost?.(); p.me = me
  }
  p.at = ++clock
  if (p.src !== src) { p.src = src; p.v.style.visibility = 'hidden'; p.v.src = src } // hidden until its first picture: the photo under it shows meanwhile, never the clip before
  if (p.v.parentNode !== host) host.appendChild(p.v)
  return p.v
}
export const letGo = me => { const p = all.find(x => x.me === me); if (p) { p.me = null; try { p.v.pause() } catch { /* gone */ } } }

/** Did you pause this one yourself? Then only your own tap on it starts it again, never the sound button. */
export const isHeld = v => !!v && !!all.find(p => p.v === v)?.me?.held

/** You left the app: give back the clips nobody is looking at. A page that holds less is less often thrown away by the phone. */
function lighten() { if (!document.hidden) return; for (const p of all) if (p.src && p.me?.mode !== 'play') { p.me = null; p.src = ''; p.v.style.visibility = 'hidden'; p.v.removeAttribute('src'); p.v.load() } }

/** Start it, with sound when `loud`. What happened: 'loud' | 'quiet' (the phone refused the sound, so the clip plays without) | 'blocked' (it may not play at all, as in Low Power Mode). */
export async function start(v, loud) {
  v.muted = !loud
  try { await v.play(); return loud ? 'loud' : 'quiet' } catch (e) {
    if (e?.name === 'AbortError') return 'gone' // another clip came first
    if (loud) { v.muted = true; try { await v.play(); return 'quiet' } catch (x) { return x?.name === 'AbortError' ? 'gone' : 'blocked' } }
    return 'blocked'
  }
}
/** Call inside a tap: every player may use sound from now on. `now` = the one on screen, it keeps playing. */
export function wake(now) { for (const { v } of players()) if (v !== now) { try { v.muted = false; v.play()?.catch(noop); v.pause(); v.muted = true } catch { /* not this one */ } } }

/** The same without playing anything: flipping `muted` inside a tap takes Safari's limits off a player (Low Power Mode, sound, loading ahead of time). */
export function unlock() { for (const { v } of players()) { const m = v.muted; v.muted = !m; v.muted = m } }

/** Does this clip have any sound? true, false, or null while nobody knows yet. */
export function hasSound(v) {
  if (!v || v.readyState < 2) return null
  if (v.audioTracks) return v.audioTracks.length > 0 // Safari
  if (typeof v.mozHasAudio === 'boolean') return v.mozHasAudio
  if (typeof v.webkitAudioDecodedByteCount === 'number') return v.webkitAudioDecodedByteCount > 0 ? true : v.currentTime > 0.6 ? false : null
  return true
}

// How the phone mixes us. ambient = its silent switch counts and your music goes on. playback = you pressed the sound button on a clip, so
// you want to hear it, also with the switch on silent. Not proven on a real iPhone yet.
export function mix(kind = 'ambient') { try { if (navigator.audioSession && navigator.audioSession.type !== kind) navigator.audioSession.type = kind } catch { /* older phones */ } }
export function installSound() { mix(); document.addEventListener('visibilitychange', lighten) }

/** Kept because CheckIn.jsx still calls it at the moment the plate lands: silence until there is a real recording. */
export const chime = noop
