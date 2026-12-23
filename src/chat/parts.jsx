// parts.jsx — a message: words in a bubble with two crumbs, a place as a card with its food, reactions as stickers.
import { useRef } from 'react'
import { useApp } from '../store'
import { byDbId, legOf } from '../places'
import { covers, coverUrl, visible } from '../feed'
import { clockAt } from '../hours'
import { phl } from '../plan/words'
import { isDemo } from '../demo'
import { Bite, BigName, Button, Face, FoodTile, Icon, MinDisc, OpenStatus } from '../ui'

export const MARKS = [['yum', 'Yum'], ['yes', 'Yes'], ['laugh', 'Funny'], ['no', 'No'], ['omw', 'On my way']]
const Ha = ({ size }) => <span className="display" style={{ fontSize: size * 0.68, lineHeight: 1 }}>HA</span>
/** One reaction as a round sticker. */
export function Mark({ m, size = 30 }) {
  const g = Math.round(size * 0.62)
  return <span className="ch-mark" data-m={m} style={{ width: size, height: size }} aria-hidden>{m === 'yum' ? <Icon.Heart on size={g} /> : m === 'yes' ? <Icon.Check size={g} /> : m === 'laugh' ? <Ha size={size} /> : m === 'no' ? <Icon.Close size={g} /> : <Icon.Walk size={g} />}</span>
}
/** "Today 6:42pm", "Yesterday 9pm", "Friday 7pm", "Dec 3" between messages. */
export function stampOf(at) { const a = phl(at), d = phl(Date.now()).date - a.date; return `${d <= 0 ? 'Today' : d === 1 ? 'Yesterday' : d < 7 ? a.name : new Date(at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'America/New_York' })} ${clockAt(at)}` }

/** A tap, or a hold, or two taps: on = { hold }. A hold opens the reactions, two taps too. */
export function useHold(hold) {
  const t = useRef(null), p = useRef(null), fired = useRef(false), stop = () => clearTimeout(t.current)
  return {
    onPointerDown: e => { if (e.button) return; fired.current = false; p.current = [e.clientX, e.clientY]; const el = e.currentTarget; stop(); t.current = setTimeout(() => { fired.current = true; hold(el) }, 420) },
    onPointerMove: e => { if (p.current && Math.hypot(e.clientX - p.current[0], e.clientY - p.current[1]) > 9) stop() }, onPointerUp: stop, onPointerCancel: stop, onPointerLeave: stop,
    onClickCapture: e => { if (fired.current) { fired.current = false; e.preventDefault(); e.stopPropagation() } }, onDoubleClick: e => { if (!e.target.closest('[data-act]')) hold(e.currentTarget) }, onContextMenu: e => { e.preventDefault(); if (!fired.current) { stop(); hold(e.currentTarget) } },
  }
}

/** A place somebody sent: its food, its name, open or not, how far, and what you can do about it. lead = the newest one: it has the loud button.
 *  state: 'ask' (they asked you) | 'go'. onAnswer(key) with in, another, been. */
export function PlaceCard({ m, lead, state, answered, onAnswer, still }) {
  const { openPlace, nav, spot, now, feed, blocks, demo } = useApp(), p = byDbId(m.place_id), pic = useRef(null)
  if (!p) return <div className="ch-card" aria-busy="true"><span className="sk block h-[150px]" /><span className="sk block h-5 m-4 w-2/3 rounded-md" /></div>
  const made = isDemo(p), clips = (made ? demo.clips : feed) || [], c = m.clip_id && clips.find(x => x.id === m.clip_id), cover = (c && coverUrl(c)) || covers(made ? clips : visible(feed, blocks))[p.id], leg = legOf(p, spot, now), mins = leg.real ? leg.mins : undefined, note = m.kind === 'place' ? m.body : ''
  return (
    <div className="ch-card" data-testid="place-card" data-key={p.key}>
      <button type="button" className="block w-full text-left" onClick={() => !still && openPlace(p, pic.current)} aria-label={`Open ${p.name}`}>
        <span ref={pic} className="block relative h-[156px]"><FoodTile place={p} cover={cover} big className="absolute inset-0" /></span>
        <span className="block px-4 pt-3 pb-1">{note && <span className="human text-say3 block mb-1">{note.replace(/'/g, '\u2019')}</span>}<BigName as="span" name={p.name} width={206} max={30} lines={3} className="block" /><span className="block mt-1 text-cap"><OpenStatus place={p} />{!leg.demo && <span className="font-semibold text-muted block">{leg.real ? leg.text : leg.dist}</span>}</span></span></button>
      {!still && <div className="px-3 pb-3 pt-2" data-act>
        {state === 'ask' && !answered ? (lead ? <Bite mins={mins} icon={<Icon.Check />} onClick={() => onAnswer('in')} aria-label={`I\u2019m in for ${p.name}`}>I&#8217;m in</Bite> : <Button size="md" full onClick={() => onAnswer('in')}>I&#8217;m in</Button>)
          : lead ? <Bite mins={mins} icon={<Icon.Go />} onClick={() => nav(`/go/${p.key}`)} aria-label={`Go there: ${p.name}`}>Go there</Bite> : null}
        {state === 'ask' && !answered && <div className="flex justify-between px-1"><Button variant="text" onClick={() => onAnswer('another')}>Another night</Button><Button variant="text" onClick={() => onAnswer('been')}>Been there</Button></div>}</div>}
      {!lead && !(state === 'ask' && !answered) && !still && <MinDisc mins={mins} off={!leg.ok} className="ch-go" data-act aria-label={`Go there: ${p.name}`} onClick={() => nav(`/go/${p.key}`)} />}
    </div>)
}
/** Words. last = the last one of a row by the same person: it has the crumbs. */
export const Words = ({ m, last, mine, big }) => <span className="ch-bubble select-text" data-mine={mine || undefined} data-last={last || undefined} data-big={big || undefined} data-wait={m.st === 'wait' && m.tries > 0 ? '' : undefined}>{String(m.body || '').replace(/'/g, '\u2019')}</span>
/** The people of a thread as one picture: a face, or the faces of a plan. */
export function Faces({ people, size = 56 }) {
  if (people.length < 2) return <Face p={people[0]} size={size} />
  const s = Math.round(size * 0.64); return <span className="relative block shrink-0" style={{ width: size, height: size }}><span className="absolute right-0 top-0"><Face p={people[1]} size={s} /></span><span className="absolute left-0 bottom-0 rounded-full ring-[2.5px] ring-bg"><Face p={people[0]} size={s} /></span></span>
}
