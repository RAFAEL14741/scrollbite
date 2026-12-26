// try/Front.jsx: the very first page, once per phone. Watch loads behind it. Two ways in, nothing to type.
import { useEffect, useRef } from 'react'
import { useApp } from '../store'
import { impact, reduced, tick } from '../fx'
import { useFrame } from '../fit'
import { useLayout } from '../layout'
import { Lockup } from '../quiet/Lockup'
import { Bite, Button, useBar } from '../kit'
import { useCan, useTry } from './parts'

export default function Front({ onDone }) {
  const can = useCan(), { nav, uid, setSheet, say } = useApp(), box = useRef(null), here = useRef(false), w = useFrame(), tall = innerHeight, side = useLayout() === 'land', col = Math.min(w, 480); useBar('#FFB81C')
  const away = (then, slow) => { const el = box.current, a = !el || reduced() ? null : el.animate([{ transform: 'none' }, { transform: 'translateY(-102%)' }], { duration: 340, delay: slow ? 380 : 0, easing: 'cubic-bezier(.5,0,.75,0)', fill: 'forwards' }); then?.(); if (a) { a.onfinish = onDone; setTimeout(onDone, slow ? 900 : 520) /* never leave the app asleep under a page that is gone */ } else setTimeout(onDone, slow ? 380 : 0) }
  // Gone already ("Just look around" while it was still trying)? Then the usual words tell them they are in.
  const { go, busy, err } = useTry({ done: name => { if (!here.current) say(`You\u2019re in, ${name}.`, () => nav('/try'), 'What to try') }, young: onDone })
  // In, from here or from the sheet with the link: the page with everything to try comes, and this one leaves.
  useEffect(() => { if (uid) away(() => nav('/try'), true) }, [uid]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { here.current = true; box.current?.focus({ preventScroll: true }); return () => { here.current = false } }, [])
  const room = side ? tall - 40 : tall - 366, s = Math.round(Math.min((col - 40) / 2.67, side ? room / 3.1 : room / 2.5)), burger = Math.round(Math.min(col * 1.08, side ? s * 1.75 : (room - s * 1.3) / 0.772 + 24))
  return (
    <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Welcome to ScrollBite" className="try-front on-food" data-testid="front">
      <div className="try-top"><p className="human text-say text-balance">See it on video. Eat there tonight.</p><div className="mt-2.5"><Lockup s={s} burger={burger} play={160} onBite={i => (i ? tick() : impact())} /></div></div>
      <div className="try-low">
        <p className="text-body font-bold mb-3">{can ? 'No email. No password. Everything works.' : 'No account needed to look around.'}</p>
        {err && <p role="alert" className="mb-3 text-ui font-semibold">{err}</p>}
        {can ? <><Bite sub="I am 13 or older" busy={busy} onClick={() => go()}>Try it</Bite>
          <Button variant="outline" size="xl" full className="mt-2.5" onClick={() => away()}>Just look around</Button></>
          : <><Bite onClick={() => away()}>Look around</Bite>
            <Button variant="outline" size="xl" full className="mt-2.5" onClick={() => setSheet({ type: 'try', link: true })}>I have a link from Rafael</Button></>}
        <div className="flex justify-center"><Button variant="text" onClick={() => { nav('/signin'); onDone() }}>I have an account</Button></div>
      </div>
    </div>)
}
