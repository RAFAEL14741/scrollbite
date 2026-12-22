// Lockup.jsx — our name: SCROLL over BITE, and the E has just bitten a burger. The word takes the bite, so it can only be ours.
import { useLayoutEffect, useRef, useState } from 'react'
import { cut } from '../cuts'
import { hang } from '../fit'
import { reduced } from '../fx'
import { run } from '../motion'
import '../quiet.css'

const FALL = 'cubic-bezier(.55,.05,.9,.55)', OUT = 'cubic-bezier(.23,1,.32,1)', SOFT = 'cubic-bezier(.4,0,.5,1)'
/** The burger with 0 to 3 mouthfuls gone from its top left. px = its width. */
export const Bitten = ({ px, n = 3, className = '', style, innerRef }) => <span ref={innerRef} aria-hidden className={`q-burger ${className}`} style={{ width: px, height: Math.round(px * 556 / 720), '--w': `${px}px`, ...style }}><img src={cut('burger_hero', 'l')} alt="" draggable={false} decoding="sync" data-n={n} /></span>
/** s = the size of the letters, burger = its width. play = ms until it starts, null = already done. onBite runs with each mouthful. */
export function Lockup({ s, burger, play = null, onBite, className = '' }) {
  const still = play === null || reduced(), [n, setN] = useState(still ? 3 : 0), a = useRef(null), b = useRef(null), food = useRef(null), top = Math.round(s * 1.3)
  useLayoutEffect(() => {
    if (still) return undefined
    const stamp = (el, delay) => run(el, [{ transform: 'scale(1.3)', opacity: 0, easing: FALL }, { transform: 'scale(1)', opacity: 1, offset: 0.6, easing: OUT }, { transform: 'scale(.97)', offset: 0.78, easing: SOFT }, { transform: 'none', opacity: 1 }], { duration: 300, delay, fill: 'backwards' })
    stamp(a.current, play); stamp(b.current, play + 90)
    run(food.current, [{ transform: 'translate(34%, 120%) rotate(26deg)' }, { transform: 'none' }], { duration: 480, delay: play + 120, easing: 'cubic-bezier(.2,.9,.25,1)', fill: 'backwards' })
    const t = [0, 1, 2].map(i => setTimeout(() => { // chomp, chomp, chomp: the word leans in, the burger gives way
      setN(i + 1); onBite?.(i); run(b.current, [{ transform: 'none' }, { transform: `translate(${5 + i * 2}px,3px) rotate(1.500deg)`, offset: 0.35, easing: OUT }, { transform: 'none' }], { duration: 170 }); run(food.current, [{ transform: 'none' }, { transform: 'translate(4px,2px) rotate(1deg)', offset: 0.35, easing: OUT }, { transform: 'none' }], { duration: 170 })
    }, play + 620 + i * 130)); return () => t.forEach(clearTimeout)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className={`relative ${className}`} style={{ height: Math.round(top + burger * 0.772) }} data-testid="lockup">
      <h1 className="display" aria-label="ScrollBite" style={{ fontSize: s, lineHeight: 1 }}><span ref={a} aria-hidden className="block w-max" style={{ marginLeft: `${hang('S')}em` }}>Scroll</span><span ref={b} aria-hidden className="relative z-[2] block w-max" style={{ marginLeft: `${hang('B')}em` }}>Bite</span></h1>
      <Bitten innerRef={food} px={burger} n={n} className="absolute" style={{ left: Math.round(s * 1.02), top }} />
    </div>)
}
