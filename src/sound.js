// sound.js — two small sounds, made in code (no files): `chime` for a check-in, `tock` for keeping a dish or place.
// Quiet on purpose, off in Settings ("App sounds"), and they mix with your music instead of stopping it.
let ctx = null, on = true
export const setSounds = v => { on = v }
const audio = () => {
  try {
    if (!ctx) {
      if (navigator.audioSession) navigator.audioSession.type = 'ambient' // iPhone: respects the silent switch
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return null
      ctx = new C()
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {})
    return ctx
  } catch { return null }
}
// Phones only allow sound after a touch: wake the audio on the first one, so the check-in chime can play later.
export function installSound() {
  if (typeof document === 'undefined') return
  document.addEventListener('pointerup', () => { if (on) audio() }, { once: true, passive: true })
}
// One soft bell note: a sine plus a quieter overtone that fades faster.
function note(c, f, t, len, vol) {
  for (const [mul, v, l] of [[1, vol, len], [2.76, vol * 0.22, len * 0.35]]) {
    const o = c.createOscillator(), g = c.createGain()
    o.type = 'sine'; o.frequency.value = f * mul
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + l)
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + l + 0.05)
  }
}
const play = fn => { if (!on) return; const c = audio(); if (!c || c.state === 'closed') return; try { fn(c, c.currentTime + 0.02) } catch { /* never blocks */ } }
export const chime = () => play((c, t) => { note(c, 523.25, t, 1.3, 0.11); note(c, 783.99, t + 0.13, 1.5, 0.1); note(c, 1046.5, t + 0.27, 1.9, 0.07) })
export const tock = () => play((c, t) => {
  const o = c.createOscillator(), g = c.createGain()
  o.type = 'sine'; o.frequency.setValueAtTime(420, t); o.frequency.exponentialRampToValueAtTime(190, t + 0.05)
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09)
  o.connect(g).connect(c.destination); o.start(t); o.stop(t + 0.12)
})
