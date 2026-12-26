// Guide.jsx — what you see while the app leads you there: the next turn in big words over the map, minutes and time of arrival under it, and the words for
// when it cannot. The work is done in guide.js. Go.jsx puts these around its own map, DemoGo.jsx around a drawn street.
import { useApp } from './store'
import { arrival } from './hours'
import { inApp, isApple, realBrowser } from './inapp'
import { locationSteps, REACH } from './places'
import { bend, course, far, farSaid, minsOf } from './way'
import { Icon, Bite, Button, BigName } from './ui'
import { useFrame } from './fit'
import { useLayout } from './layout'
import './guide.css'

const SHAPE = { straight: 'M12 21V4.500M5.500 11L12 4.500 18.500 11', slight: 'M8 21v-5.500L17.500 6M9.500 5.500H18V14', turn: 'M6 21v-8a4 4 0 0 1 4-4h9M13.500 3.500L19 9l-5.500 5.500', sharp: 'M7 21V6l9.500 10M8.500 17H17V8.500', uturn: 'M18 21V9.500a5.500 5.500 0 0 0-11 0V18M2.500 13.500L7 18l4.500-4.500' }
const shapeOf = k => (k === 'uturn' ? 'uturn' : /sharp/.test(k) ? 'sharp' : /slight/.test(k) ? 'slight' : /left|right/.test(k) ? 'turn' : 'straight')
/** The arrow of a turn. angle = a plain arrow that points there instead (no route: only the direction). */
export function Arrow({ kind = 'straight', angle, size = 38 }) {
  if (kind === 'arrive') return <Icon.Pin size={size} />
  if (kind === 'wait') return <Icon.Locate size={size - 4} />
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.200" strokeLinecap="round" strokeLinejoin="round" aria-hidden style={{ transform: `${/left/.test(kind) ? 'scaleX(-1)' : ''} ${angle ? `rotate(${angle}deg)` : ''}` }}>{kind === 'circle' ? <><circle cx="12" cy="9.500" r="5.500" /><path d="M12 21v-6" /></> : <path d={SHAPE[shapeOf(kind)]} />}</svg>
}
/** The next thing to do, readable at arm's length. big = how far, say = what, note = one line under it (what comes right after, or what is wrong). */
export function TurnCard({ kind, angle, big, bigSaid, say, note, warn, car }) {
  const f = useFrame(), land = useLayout() === 'land', w = land ? Math.round((innerWidth - 78) * 0.56) - 130 : Math.min(f, 560) - 142
  return (
    <div className="way-card on-food" data-testid="turn" data-kind={kind} data-car={car || undefined}>
      <span className="way-arrow" aria-hidden><Arrow kind={kind} angle={angle} size={land ? 30 : car ? 46 : 40} /></span>
      <div className="min-w-0 flex-1">
        {big && <p className="way-far" data-testid="turn-far"><span aria-hidden>{big}</span><span className="sr-only">{bigSaid || big}</span></p>}
        <div aria-live="polite"><BigName as="p" name={say} max={land ? 26 : car ? 36 : 30} lines={2} width={w} /></div>
        {note && <p className="way-note" role={warn ? 'status' : undefined} data-testid="turn-note">{note}</p>}
      </div>
    </div>)
}
/** What the card says right now. g = useGuide(), p = the place. */
export function Turn({ g, p, car }) {
  const lost = 'Not sure where you are. Step away from the wall.', low = t => t.charAt(0).toLowerCase() + t.slice(1)
  if (!g.me) return <TurnCard kind="wait" car={car} say="Finding you" note={g.rough ? `Your phone only shares a rough location. Turn on ${isApple ? 'Precise Location' : 'your exact location'}, or open another map.` : g.weak ? 'Your phone needs a view of the sky.' : null} warn />
  if (!g.way) return g.offline || g.failed ? <TurnCard car={car} angle={Math.round(bend(g.heading, course([g.me.lng, g.me.lat], [p.lng, p.lat])))} big={far(g.left / 1.25)} bigSaid={farSaid(g.left / 1.25)} say="Head this way" note={g.offline ? 'No signal. This is the straight line.' : 'No street route right now. This is the straight line.'} warn /> : <TurnCard kind="wait" car={car} say="Finding the way" />
  if (g.off) return <TurnCard angle={Math.round(bend(g.heading, course([g.me.lng, g.me.lat], g.line.p)))} car={car} say="You left the line" note={g.offline ? 'No signal for a new way. Go back to the line.' : g.failed ? 'No new way yet. Go back to the line.' : 'Looking for a new way.'} warn />
  if (!g.next) return <TurnCard car={car} big={far(g.left)} bigSaid={farSaid(g.left)} say="Follow the line" note={g.weak ? lost : null} warn />
  const now = g.to < (g.next.end ? 0 : car ? 25 : 12)
  return <TurnCard kind={g.next.kind} car={car} big={now ? 'Now' : far(g.to)} bigSaid={now ? 'Now' : `In ${farSaid(g.to)}`} say={g.next.say} note={g.weak ? lost : g.then ? `Then ${low(g.then.say)}` : null} warn={g.weak} />
}
/** The sheet under the map: how long, when, stop, another map, and the check-in as soon as the server would say yes. */
export function GuideFoot({ g, p, at2, mode, onStop, onMaps, onHere, busy, children }) {
  const { now } = useApp(), car = mode === 'drive', mins = g.secs === null ? null : minsOf(g.secs, !car), a = mins && arrival(at2, now, mins), close = g.left !== null && g.left < REACH
  return (
    <div className="go-sheet way-foot land:overflow-y-auto wide:w-full wide:max-w-[560px] wide:mx-auto" data-testid="way-foot">
      <h1 className="sr-only">On your way to {p.name}</h1>
      <div className="flex flex-wrap items-end gap-x-3">
        {mins ? <p className="go-num way-num"><i className="sr-only">{`${mins} minutes left`}</i><b aria-hidden data-testid="way-mins">{mins}</b><span aria-hidden>min<br />left</span></p> : <p className="human text-say2 pb-1">One moment</p>}
        <p className="way-when">{a && <b className={`block text-t4 ${a.ok ? '' : 'text-danger'}`} data-testid="way-eta">{a.text}</b>}<span className="block mt-0.5 text-ui font-semibold text-soft truncate">{g.left !== null ? `${far(g.left)} to ` : ''}{p.name}</span></p></div>
      {close && <Button full variant="outline" className="mt-3" busy={busy} onClick={onHere}>I&#8217;m here, check in</Button>}
      {children}
      <div className="way-out"><Button variant="outline" icon={<Icon.Close size={18} />} onClick={onStop}>Stop</Button><Button variant="outline" className="whitespace-nowrap !px-2" onClick={onMaps}>Open in Maps</Button></div>
      <p className="mt-2.5 text-cap font-semibold text-soft" data-testid="way-note">{car ? 'Let a passenger hold the phone. No live traffic in here.' : g.awake === 'on' ? 'Your screen stays on while this runs.' : 'Your screen may turn off. Tap it now and then.'}</p>
    </div>)
}
/** The two buttons on the map: back to me (after a finger moved the map), and turn with me (an iPhone wants a tap for its compass). */
export const MapButtons = ({ held, onMe, g }) => <div className="way-buttons">{held && <button type="button" className="map-pill" onClick={onMe}><Icon.Locate size={18} />Back to me</button>}{!held && g.compass === 'ask' && g.me && <button type="button" className="map-pill" data-quiet onClick={g.wantCompass}><Icon.Go size={17} />Turn with me</button>}</div>

/** Before the first step, when we do not know where they are: said once, in plain words, with the other maps right beside it.
 *  why = 'ask' (never asked) | 'denied' | 'lost' | 'none' | 'far' (too far from Philadelphia) */
export function NeedLocation({ why, busy, onYes, onMaps, onNo, onBrowser }) {
  const other = inApp(), off = why === 'denied' || why === 'none'
  const [title, text] = why === 'far' ? ['You are far from Philly', 'ScrollBite leads you inside the city. Another map can take you from where you are.']
    : off && other ? [`${other} blocks your location`, `Open ScrollBite in ${realBrowser}, or let another map lead you.`]
    : why === 'denied' ? ['Your location is off', 'Turn it on for ScrollBite, or let another map lead you.'] : why === 'none' ? ['No location here', 'This browser does not share it. Another map can lead you.']
    : why === 'lost' ? ['Your phone can\u2019t find you', 'Step near a window or outside and try again.']
    : ['Where are you now?', 'To lead you, ScrollBite needs your location while you walk or drive there. A free route service gets it to draw the way. ScrollBite does not keep it.']
  return (
    <div data-testid="need-loc" data-why={why}>
      <BigName name={title} max={34} lines={2} width={Math.min(useFrame() - 40, 350)} /><p className="mt-2.5 text-body">{text}</p>
      {why === 'ask' && other && <p className="mt-2 text-cap font-semibold text-soft">{other} sometimes blocks this. {realBrowser} works.</p>}
      {why === 'denied' && !other && <ol className="mt-2 text-ui font-semibold text-soft list-decimal pl-5">{locationSteps().map(s => <li key={s}>{s}</li>)}</ol>}
      <div className="mt-4 flex flex-col gap-2.5">{off || why === 'far' ? <Bite icon={<Icon.External />} onClick={onMaps}>Open in Maps</Bite> : <><Bite icon={<Icon.Locate />} busy={busy} onClick={onYes}>{why === 'lost' ? 'Try again' : 'Use my location'}</Bite><Button full variant="outline" onClick={onMaps}>Open in Maps</Button></>}</div>
      <div className="mt-1 flex justify-center gap-7">{off && other ? <Button variant="text" onClick={onBrowser}>Open in {realBrowser}</Button> : why === 'denied' && <Button variant="text" busy={busy} onClick={onYes}>I turned it on</Button>}<Button variant="text" onClick={onNo}>Not now</Button></div>
    </div>)
}
