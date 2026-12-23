// DemoGo.jsx — the practice route (a drawn street, no map, no way out to Maps). "Start walking" walks it for you in ten seconds, with the same card as a real way.
import { useEffect, useState } from 'react'
import { useApp } from './store'
import { cutOf } from './cuts'
import { useLayout } from './layout'
import { useFrame } from './fit'
import { Icon, Bite, Button, IconButton, BigName, DemoTag } from './ui'
import { TurnCard } from './Guide'
import { success, tick } from './fx'
import { far } from './way'

const STREETS = [44, 160, 276, 392].map(y => `M-500 ${y}H900`).join('') + [-370, -255, -140, -25, 90, 205, 320, 435, 550, 665, 780].map(x => `M${x} -20V480`).join('')
// The drawn way: its corners, how long each piece is in meters, and what to do at its end.
const WAY = [[90, 236], [90, 160], [205, 160], [205, 118]], LONG = [120, 180, 70], ALL = 370, DO = [{ kind: 'right', say: 'Turn right on Demo Street' }, { kind: 'left', say: 'Turn left' }]
const spotAt = m => { let i = 0; while (i < 2 && m > LONG[i]) m -= LONG[i++]; const k = Math.min(1, m / LONG[i]); return { i, to: LONG[i] - m, x: WAY[i][0] + (WAY[i + 1][0] - WAY[i][0]) * k, y: WAY[i][1] + (WAY[i + 1][1] - WAY[i][1]) * k } }
/** A made-up street: you at the bottom, the place at the top, one line between them. */
function Street({ food, you }) {
  const wide = useLayout() === 'wide'
  return (
    <svg viewBox={wide ? '-300 0 990 460' : '0 0 390 460'} preserveAspectRatio="xMidYMin slice" aria-hidden className="absolute inset-0 w-full h-full">
      <rect x="-500" width="1400" height="460" fill="#F1E4CB" /><path d="M217 172h91v92h-91z" fill="#D5E8BE" />
      <path d={STREETS} stroke="#FFFDF8" strokeWidth="24" fill="none" />
      <g className="route-in" fill="none" strokeLinejoin="round" strokeLinecap="round"><path d="M90 232V160H205V110" stroke="#22130C" strokeWidth="11" /><path d="M90 232V160H205V110" stroke="var(--color-gold)" strokeWidth="6" /></g>
      <g style={{ transform: `translate(${you.x}px, ${you.y}px)`, transition: 'transform .25s linear' }} data-testid="demo-you"><circle r="20" fill="#2F6BFF" opacity=".18" /><circle r="9" fill="#2F6BFF" stroke="#fff" strokeWidth="3" /></g>
      <g className="pin-land"><circle cx="205" cy="82" r="40" fill="var(--color-gold)" stroke="#22130C" strokeWidth="3" /><image href={food.m} x="170" y="47" width="70" height="70" /></g>
    </svg>)
}
export function DemoGo({ p }) {
  const { back, setSheet, doCheckIn } = useApp(), W = Math.min(useFrame() - 40, 350), [m, setM] = useState(null), at = spotAt(m ?? 0), there = m !== null && m >= ALL, on = m !== null && !there
  useEffect(() => { if (!on) return undefined; const t = setInterval(() => setM(x => Math.min(ALL, x + 9.25)), 250); return () => clearInterval(t) }, [on])
  useEffect(() => { if (there) success(); else if (on) tick() }, [there, at.i, on])
  const here = { icon: <Icon.Here />, sub: 'Here you can just tap', 'aria-label': `I\u2019m here, check in at ${p.name}`, onClick: () => doCheckIn(p) }
  return (
    <div className="min-h-full land:h-full flex flex-col land:flex-row" data-testid="go" data-demo>
      <div className="relative flex-1 min-h-[230px] overflow-hidden"><Street food={cutOf(p)} you={at} />{on && <TurnCard {...(DO[at.i] || { kind: 'arrive', say: `${p.name} is on your right` })} big={far(at.to)} note="Practice" />}
        {!on && <IconButton float label="Back" onClick={back} data-fx="back" className="!absolute left-4 top-[max(14px,env(safe-area-inset-top))]"><Icon.Back size={24} /></IconButton>}</div>
      <div className="relative z-10 -mt-7 land:mt-0 land:w-[400px] land:shrink-0 land:overflow-y-auto rounded-t-xl land:rounded-none bg-surface px-5 pt-6 pb-[max(20px,env(safe-area-inset-bottom))] wide:w-full wide:max-w-[560px] wide:mx-auto">
        <p className="human text-say2">{there ? 'You\u2019re here' : 'On the way to'}</p><BigName name={p.name} max={W < 300 ? 58 : 64} lines={2} className="mt-1" width={W} />
        <div className="mt-2 flex items-center gap-2 text-cap font-semibold text-soft">Made up place<DemoTag onClick={() => setSheet({ type: 'demo' })} /></div>
        <p className="mt-4 text-ui">This is practice. {there ? 'At a real place your phone\u2019s location proves you came.' : 'At a real place the map leads you, turn by turn, and your phone\u2019s location proves you came.'}</p>
        {on ? <Button full variant="outline" className="mt-5" icon={<Icon.Close size={18} />} onClick={() => setM(null)}>Stop</Button> : <>
          {!there && <Bite className="mt-5" icon={<Icon.Walk />} sub="Ten seconds, from your couch" onClick={() => setM(0)}>Start walking</Bite>}
          {there ? <Bite className="mt-5" {...here}>I&#8217;m here, check in</Bite> : <Button full variant="outline" className="mt-2.5" aria-label={here['aria-label']} onClick={here.onClick}>I&#8217;m here, check in</Button>}</>}
        <div className="mt-1 flex justify-center"><Button variant="text" onClick={() => setSheet({ type: 'share', place: p, note: 'Come with me' })}>Ask friends</Button></div>
      </div>
    </div>)
}
