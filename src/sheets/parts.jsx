// parts.jsx — what several sheets share: icons and asking twice. Rows and questions: quiet/parts.jsx.
import { useEffect, useRef, useState } from 'react'

export const G = d => function Glyph({ size = 24, className }) { return <svg aria-hidden width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className={className}>{d}</svg> }
export const Flag = G(<><path d="M5 21V4" /><path d="M5 4.500c5-2.500 8 2.500 14 0v9.500c-6 2.500-9-2.500-14 0z" fill="currentColor" /></>)
export const Bin = G(<><path d="M4 6.500h16M9 6V3.500h6V6" /><path d="M6 6.500l1 14h10l1-14z" fill="currentColor" /></>)
export const Ban = G(<><circle cx="12" cy="12" r="8.800" /><path d="M5.800 5.800l12.400 12.400" /></>)
export const Ask = G(<><circle cx="12" cy="12" r="9" /><path d="M9.300 9.300a2.800 2.800 0 1 1 3.900 2.700c-.9.400-1.200.9-1.200 1.900M12 17.200v.1" /></>)
export const Nope = G(<><path d="M3 3l18 18" /><path d="M10 5.200c.7-.1 1.300-.2 2-.2 6 0 9.500 7 9.500 7a17 17 0 0 1-2.700 3.600M6.200 6.700C3.800 8.600 2.500 12 2.500 12S6 19 12 19c1.800 0 3.400-.6 4.700-1.400" /><path d="M9.900 9.900a3 3 0 0 0 4.200 4.200" /></>)
export const Chain = G(<path d="M10 14a4.500 4.500 0 0 0 6.400 0l3-3A4.500 4.500 0 0 0 13 4.600l-1 1M14 10a4.500 4.500 0 0 0-6.400 0l-3 3A4.500 4.500 0 0 0 11 19.400l1-1" />)
// Asks twice before something that cannot be undone. A second tap within 0.7 s is a double tap, not an answer.
export function useSure() { const [s, set] = useState(''), t = useRef(), at = useRef(0); useEffect(() => () => clearTimeout(t.current), []); return [s, (k, fn) => { if (s === k) { if (performance.now() - at.current < 400) return; clearTimeout(t.current); set(''); fn() } else { set(k); at.current = performance.now(); clearTimeout(t.current); t.current = setTimeout(() => set(''), 4000) } }] }
export const area = 'field block w-full px-4 py-3.5 outline-none resize-none'
