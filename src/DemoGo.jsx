// DemoGo.jsx — the practice route (a drawn street, no map, no time, no way out to Maps), and the page on Watch where practice hands over to real places.
import { useApp } from './store'
import { openState } from './hours'
import { foodOf, tone } from './crave'
import { cutOf, shape } from './cuts'
import { useLayout } from './layout'
import { useFrame } from './fit'
import { Icon, Bite, Button, IconButton, BigName, DemoTag, Food, FoodTile, MinDisc } from './ui'

const low = t => t.charAt(0).toLowerCase() + t.slice(1)
const STREETS = [44, 160, 276, 392].map(y => `M-500 ${y}H900`).join('') + [-370, -255, -140, -25, 90, 205, 320, 435, 550, 665, 780].map(x => `M${x} -20V480`).join('')
/** A made-up street: you at the bottom, the place at the top, one line between them. */
function Street({ food }) {
  const wide = useLayout() === 'wide'
  return (
    <svg viewBox={wide ? '-300 0 990 460' : '0 0 390 460'} preserveAspectRatio="xMidYMin slice" aria-hidden className="absolute inset-0 w-full h-full">
      <rect x="-500" width="1400" height="460" fill="#F1E4CB" /><path d="M217 172h91v92h-91z" fill="#D5E8BE" />
      <path d={STREETS} stroke="#FFFDF8" strokeWidth="24" fill="none" />
      <g className="route-in" fill="none" strokeLinejoin="round" strokeLinecap="round"><path d="M90 232V160H205V110" stroke="#22130C" strokeWidth="11" /><path d="M90 232V160H205V110" stroke="var(--color-gold)" strokeWidth="6" /></g>
      <circle cx="90" cy="236" r="20" fill="#2F6BFF" opacity=".18" /><circle cx="90" cy="236" r="9" fill="#2F6BFF" stroke="#fff" strokeWidth="3" />
      <g className="pin-land"><circle cx="205" cy="82" r="40" fill="var(--color-gold)" stroke="#22130C" strokeWidth="3" /><image href={food.m} x="170" y="47" width="70" height="70" /></g>
    </svg>)
}
export function DemoGo({ p }) {
  const { back, setSheet, doCheckIn } = useApp(), W = Math.min(useFrame() - 40, 350)
  return (
    <div className="min-h-full land:h-full flex flex-col land:flex-row" data-testid="go" data-demo>
      <div className="relative flex-1 min-h-[230px] overflow-hidden"><Street food={cutOf(p)} />
        <IconButton float label="Back" onClick={back} data-fx="back" className="!absolute left-4 top-[max(14px,env(safe-area-inset-top))]"><Icon.Back size={24} /></IconButton></div>
      <div className="relative z-10 -mt-7 land:mt-0 land:w-[400px] land:shrink-0 land:overflow-y-auto rounded-t-xl land:rounded-none bg-surface px-5 pt-6 pb-[max(20px,env(safe-area-inset-bottom))] wide:w-full wide:max-w-[560px] wide:mx-auto">
        <p className="human text-say2">On the way to</p><BigName name={p.name} max={W < 300 ? 58 : 64} lines={2} className="mt-1" width={W} />
        <div className="mt-2 flex items-center gap-2 text-cap font-semibold text-soft">Made up place<DemoTag onClick={() => setSheet({ type: 'demo' })} /></div>
        <p className="mt-4 text-ui">This is practice. At a real place you get the route and your arrival time here, and your phone&#8217;s location proves you came.</p>
        <Bite className="mt-5" icon={<Icon.Here />} sub="Here you can just tap" aria-label={`I\u2019m here, check in at ${p.name}`} onClick={() => doCheckIn(p)}>I&#8217;m here, check in</Bite>
        <div className="mt-1 flex justify-center"><Button variant="text" onClick={() => setSheet({ type: 'share', place: p, note: 'Come with me' })}>Bring a friend</Button></div>
      </div>
    </div>)
}

/** On Watch, after the practice: two real places close by. The first one is the page, the second one a row. two = rows of places.js. */
export function RealNext({ two, guest }) {
  const { nav, openPlace, now } = useApp(), layout = useLayout(), W = Math.min(useFrame(), layout === 'wide' ? 430 : 480), land = layout === 'land', short = layout === 'phone' && innerHeight < 640
  const [a, b] = two; if (!a) return null
  const id = cutOf(a.place).id, px = land ? 220 : short ? 160 : 270, [fw, fh] = shape(id), wide = Math.round(px * fw / Math.max(fw, fh)) // a quarter of the food runs off the edge, whatever its shape
  const say = r => { const st = openState(r.place, now); return [(r.place.cuisine || '').split(',')[0], st.known ? low(st.label) : null].filter(Boolean).join(', ') }
  return (
    <div className="day on-food relative h-full overflow-hidden" data-testid="real-next" style={tone(foodOf(a.place))}>
      <span aria-hidden className="absolute rounded-full bg-circle w-[360px] h-[360px] -right-[120px] top-[38%] land:top-0" />
      <Food id={id} px={px} eager shadow style={{ right: -Math.round(wide * 0.24) }} className={`absolute land:top-[12%] ${short ? 'bottom-[calc(118px+var(--under))]' : 'top-[39%]'}`} />
      <div className="relative h-full flex flex-col px-5 pt-[calc(env(safe-area-inset-top)+72px)] pb-[calc(28px+var(--under))] land:pt-14 land:max-w-[460px]">
        <p className="human text-say">Now a real one</p>
        <button type="button" onClick={() => openPlace(a.place)} className="mt-1 block text-left" aria-label={`Open ${a.place.name}`}><BigName as="h2" name={a.place.name} max={land ? 44 : short ? 54 : 72} lines={3} width={Math.min(W, 420) - 40} /><span className="mt-2 block text-ui font-semibold max-w-[220px]">{say(a)}</span></button>
        <div className="mt-auto pt-4">
          <Bite mins={a.leg.real ? a.leg.mins : undefined} icon={<Icon.Go />} sub={a.leg.real ? a.leg.arrive : a.leg.dist} onClick={() => nav(`/go/${a.place.key}`)} aria-label={`Go there: ${a.place.name}`}>Go there</Bite>
          {b && <div className="when-tall mt-3 flex items-center gap-3"><button type="button" onClick={() => openPlace(b.place)} className="flex-1 min-w-0 flex items-center gap-4 text-left min-h-[68px]" aria-label={`Open ${b.place.name}`}><FoodTile place={b.place} size={52} className="bg-circle" /><span className="min-w-0"><span className="block text-t4 font-bold line-clamp-2">or {b.place.name}</span><span className="block mt-0.5 text-cap font-semibold truncate">{say(b)}</span></span></button>
            <MinDisc mins={b.leg.real ? b.leg.mins : undefined} onClick={() => nav(`/go/${b.place.key}`)} aria-label={`Go there: ${b.place.name}`} /></div>}
          {guest && <div className="-mb-5 mt-1"><Button variant="text" onClick={() => nav('/join')}>Join to post and save</Button></div>}
        </div>
      </div>
    </div>)
}
