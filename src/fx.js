// Small feel helpers: reduced-motion check and haptics.
export const reduced = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
// Tiny vibration pulse. No-op where unsupported (iOS Safari, desktop) or when the user prefers reduced motion.
export const buzz = (ms = 8) => { try { if (!reduced() && typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(ms) } catch { /* blocked */ } }
