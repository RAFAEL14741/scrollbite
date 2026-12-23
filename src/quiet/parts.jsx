// parts.jsx — what the quiet screens are made of: Settings, Edit, Join, the desk, the pages with rules. Same bones as the loud ones:
// one spoken line, one giant word, food that bites it, on a block of food colour. Under it white cards with big, plain rows.
import { useId } from 'react'
import { useApp } from '../store'
import { TONES } from '../cuts'
import { ems, hang, useFrame } from '../fit'
import { tick } from '../fx'
import { Icon, Bite, Button, Food, BackBtn, FoodTile, Logo, useBar } from '../ui'
import { wear } from './state'
import '../quiet.css'

/** One quiet page. tone = colour name, human = the spoken line over the word, title = the giant word, food = cut-out on its last letter.
 *  lap = the first card climbs onto the colour. end = one spoken line at the foot of a short page, so it ends on purpose. */
export function Quiet({ title, human, food, tone = 'butter', back, right, lap, end, max = 100, testid, children, className = '' }) {
  const app = useApp(), f = useFrame(), px = Math.round(Math.min(178, f * 0.43)), wide = food ? f - 20 - px + 26 + px * 0.05 : f - 40, words = title.split('\n'), size = Math.floor(Math.min(max, wide / Math.max(...words.map(ems))))
  useBar((TONES[tone] || TONES.butter)[0])
  return (
    <div className={`q-page ${className}`} data-testid={testid} style={wear(tone)}>
      <div className="q-top"><BackBtn light onClick={back || app.back} />{right}</div>
      <header className="on-food q-head" data-lap={lap || undefined}>
        <div className="q-col relative">
          {human && <p className="human text-say text-balance" style={food ? { maxWidth: `calc(100% - ${px - 44}px)` } : undefined}>{human}</p>}
          <h1 className="display whitespace-pre" style={{ fontSize: size, lineHeight: 1.03, marginLeft: `${hang(title)}em` }}>{title}</h1>
          {food && <span aria-hidden className="q-food food-in" style={food === 'icetea' ? { right: 10 } : undefined}><Food id={food} px={px} eager shadow rotate={8} /></span>}
        </div>
      </header>
      <div className="q-col q-body" style={tone === 'butter' ? wear('orange') : undefined}>{children}</div>{/* a Bite in butter is too pale on the plate */}
      {end && <p className="q-end"><Logo size={30} className="text-ink" /><span className="human text-say2">{end}</span></p>}
    </div>)
}
/** A white card with rows in it. title = a small Anton word above it. */
export const Card = ({ title, children, className = '', ...p }) => <section className={`q-group ${className}`} {...p}>{title && <h2 className="display text-t3 q-title">{title}</h2>}<div className="q-card">{children}</div></section>

const Inside = ({ food, icon: Ic, title, sub, value }) => <>
  {food && <FoodTile place={food} size={48} className="q-tile" />}{Ic && <span className="q-ic" aria-hidden><Ic size={22} /></span>}
  <span className="flex-1 min-w-0"><span className="block text-t4 font-bold [overflow-wrap:anywhere]">{title}</span>{sub && <span className="block mt-0.5 text-cap font-medium text-soft">{sub}</span>}</span>
  {value != null && value !== '' && <span className="q-value text-ui font-semibold text-soft">{value}</span>}</>
/** One row: what it is, what it is set to, and where it goes. food = a place-like object ({ name: 'pizza' }) for its tile. danger = red words. href = a link out. */
export function Row({ onClick, danger, plain, href, ...p }) {
  const c = `q-row ${danger ? 'text-danger' : ''}`, in_ = <><Inside {...p} />{!plain && <Icon.ChevronRight size={18} className="q-chev" />}</>
  return href ? <a className={c} href={href} target="_blank" rel="noreferrer">{in_}</a> : <button type="button" onClick={onClick} className={c}>{in_}</button>
}
/** A row with a switch. The whole row is the switch, and on an iPhone it is the real one, so it ticks in the hand. */
export function Toggle({ on, onChange, title, sub, food, icon, busy }) {
  const id = useId()
  return (
    <label className="q-row" data-on={on || undefined}>
      <Inside food={food} icon={icon} title={title} sub={sub && <span id={id}>{sub}</span>} />
      <span className="q-switch" aria-hidden><span className="q-knob">{on && <Icon.Check size={13} />}</span></span>
      <input data-float type="checkbox" role="switch" switch="" className="real-switch" aria-label={title} aria-describedby={sub ? id : undefined} aria-busy={busy || undefined} aria-checked={!!on} checked={!!on} onChange={e => { tick(); onChange(e.target.checked) }} />
    </label>)
}
/** Something to say under a card. */
export const Note = ({ children, className = '' }) => <p className={`q-note text-cap font-medium text-soft ${className}`}>{children}</p>
/** Two answers under a question, the one that changes nothing first. The words of the red one say what happens. */
export function Question({ text, yes, no = 'Keep it', onYes, onNo, busy }) {
  return <>{text && <p className="text-body">{text}</p>}<Bite className="mt-6" icon={<Icon.Check />} onClick={onNo}>{no}</Bite><Button full variant="delete" className="mt-3" busy={busy} onClick={onYes}>{yes}</Button></>
}
/** The four plates on a page. list = places (up to 4), covers = their photos. onOpen(place, element). full = only plates with food on them: an empty ring looks like a picture that did not load. */
export function Plates({ list, covers = {}, onOpen, full, className = '' }) {
  return <ul className={`q-plates ${className}`} data-testid="plates">{[0, 1, 2, 3].slice(0, full ? list.length : 4).map(i => { const p = list[i]; return <li key={p?.key || i} style={{ animationDelay: `${i * 45}ms` }}>{p
    ? <button type="button" onClick={e => onOpen(p, e.currentTarget.firstElementChild)}><FoodTile place={p} cover={covers[p.id]} big className="q-plate" /><span className="block mt-1.5 text-mini font-bold line-clamp-2 [overflow-wrap:anywhere]">{p.name}</span></button>
    : <span className="q-plate q-empty" aria-hidden />}</li> })}</ul>
}

/** A link to something that belongs to somebody, opened signed out. "Try again" would never help: signing in does, and then they come back here. */
export function SignFirst({ text, back, children }) {
  const { nav } = useApp()
  return <Quiet title={'Sign in\nfirst'} tone="orange" food="burger_2" back={back} testid="sign-first"><p className="mt-8 text-body font-semibold max-w-[320px]">{text}</p><Bite className="mt-6" onClick={() => nav('/signin')}>Sign in</Bite><Button variant="text" className="mt-2" onClick={() => nav('/join')}>I am new here</Button>{children}</Quiet>
}
