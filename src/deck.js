// deck.js — a row you swipe, one thing a screen. The phone's own scrolling does the finger (so it is as smooth as the phone is); this adds what the browser leaves out:
// a mouse that drags, arrow keys, staying on the same card when the phone turns, and a light tick for every card.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { buzz, reduced } from './fx'

/** Drag a sideways row with the mouse. page = it stops at every card. A drag is never also a click. */
export function useGrab(box, page) {
  useEffect(() => {
    const el = box.current; if (!el) return undefined
    let g = null, late = 0
    const down = e => { if (e.pointerType !== 'mouse' || e.button || el.scrollWidth <= el.clientWidth + 1) return; clearTimeout(late); g = { x: e.clientX, from: el.scrollLeft, n: Math.round(el.scrollLeft / el.clientWidth), at: performance.now(), moved: false, id: e.pointerId } }
    const move = e => { if (!g) return; const dx = e.clientX - g.x; if (!g.moved) { if (Math.abs(dx) < 6) return; g.moved = true; el.style.scrollSnapType = 'none'; el.setPointerCapture?.(g.id) } el.scrollLeft = g.from - dx }
    const up = e => {
      const s = g; g = null; if (!s?.moved) return; const dx = e.clientX - s.x, W = el.clientWidth, flick = Math.abs(dx) > 30 && performance.now() - s.at < 300
      if (page) el.scrollTo({ left: Math.max(0, s.n + (flick || Math.abs(dx) > W * 0.35 ? -Math.sign(dx) : 0)) * W, behavior: reduced() ? 'instant' : 'smooth' })
      late = setTimeout(() => { el.style.scrollSnapType = '' }, page ? 420 : 60)
      const eat = c => { c.stopPropagation(); c.preventDefault() }; addEventListener('click', eat, { capture: true, once: true }); setTimeout(() => removeEventListener('click', eat, true), 60)
    }
    const still = e => e.preventDefault() // the browser would carry the picture away
    el.addEventListener('pointerdown', down); el.addEventListener('dragstart', still); addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up)
    return () => { clearTimeout(late); el.removeEventListener('pointerdown', down); el.removeEventListener('dragstart', still); removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
}
/** n cards, each as wide as the row. -> { i: the card you are on, to(n), step(±1), onScroll }. keys() = may the arrow keys turn it now? */
export function useDeck(box, n, { first = 0, keys, onTurn } = {}) {
  const [i, setI] = useState(first), now = useRef(first), aim = useRef([first, 0]), many = useRef(n), may = useRef(keys), said = useRef(onTurn); many.current = n; may.current = keys; said.current = onTurn
  const to = useCallback((k, smooth = true) => { const el = box.current, x = Math.max(0, Math.min(many.current - 1, k)); aim.current = [x, performance.now()]; el?.scrollTo({ left: x * el.clientWidth, behavior: smooth && !reduced() ? 'smooth' : 'instant' }) }, [box])
  const step = useCallback(d => { const [a, t] = aim.current; to((performance.now() - t < 450 ? a : now.current) + d) }, [to]) // two quick taps are two cards
  const onScroll = useCallback(e => { const el = e.currentTarget; if (!el.clientWidth) return; const k = Math.max(0, Math.min(many.current - 1, Math.round(el.scrollLeft / el.clientWidth))); if (k !== now.current) { now.current = k; setI(k); buzz(4); said.current?.(k) } }, [])
  useLayoutEffect(() => { if (first) to(first, false) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const el = box.current; if (!el || typeof ResizeObserver === 'undefined') return undefined; let w = el.clientWidth; const o = new ResizeObserver(() => { if (el.clientWidth && el.clientWidth !== w) { w = el.clientWidth; el.scrollLeft = now.current * w } }); o.observe(el); return () => o.disconnect() }, [box])
  useEffect(() => { const f = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d || e.altKey || e.metaKey || e.ctrlKey || e.defaultPrevented || !may.current?.() || document.querySelector('[role=dialog]') || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) return; e.preventDefault(); step(d) }; addEventListener('keydown', f); return () => removeEventListener('keydown', f) }, [step])
  useGrab(box, true)
  return { i, to, step, onScroll }
}
/** Is this part of the page on top, and in view? */
export const inView = el => { if (!el?.isConnected || el.closest('[inert]')) return false; const r = el.getBoundingClientRect(); return r.bottom > 120 && r.top < innerHeight - 120 }
