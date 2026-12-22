// Hero.jsx — the top of a shop's page. Two ways: their photo with their name on a sign, or their dish on their colour (cut out, or round on its plate).
// Four signs. The sign is the shop's own shape: it carries the name on a photo, and it cuts the lower edge of the colour block.
import { useRef, useState } from 'react'
import { TONES, cutOf } from '../cuts'
import { breakName } from '../fit2'
import { fitName, useFrame } from '../fit'
import { useLayout } from '../layout'
import { BigName, Food, Icon } from '../ui'
import { Part, pic, stillOf } from './PageParts'
import '../shop-page.css'

const nameOf = t => Object.keys(TONES).find(k => TONES[k] === t) || 'orange'
/** The colour a shop wears: the one they picked, else the one of its food. */
export const shopTone = (place, page) => (TONES[page?.tone] ? page.tone : nameOf(cutOf(place).tone))
export const SIGNS = [['slab', 'Slab'], ['awning', 'Awning'], ['board', 'Board'], ['bite', 'Bite']]
/** Which top it is: 'photo', 'dish', or 'example' while they have no picture of their own. */
export function heroOf(page) {
  const cover = page?.cover_path, dish = page?.cut_path || page?.dish_path || (page?.hero === 'dish' && page.cover_kind !== 'video' && cover) // one photo is enough for both
  return page?.hero === 'photo' && cover ? 'photo' : page?.hero === 'dish' && dish ? 'dish' : cover ? 'photo' : dish ? 'dish' : 'example'
}
/** Something on the shop's sign. */
export const ShopSign = ({ sign = 'slab', children, className = '', style }) => <span className={`sg ${className}`} data-sign={sign} style={style}>{children}</span>

/** Their dish: cut out, or the photo itself lying round on a white plate. Before they have one: the example food, always said to be one. */
export function Dish({ page, place, px, className = '', style }) {
  if (page?.cut_path) return <img src={pic(page.cut_path)} alt="" aria-hidden draggable={false} className={`food-shadow object-contain max-w-none ${className}`} style={{ width: px, height: px, ...style }} />
  if (page?.dish_path || (page?.hero === 'dish' && page.cover_path)) return <span aria-hidden className={`plate-photo ${className}`} style={{ width: px, height: px, ...style }}><img src={pic(page.dish_path || page.cover_path)} alt="" draggable={false} /></span>
  return <Food id={cutOf(place).id} px={px} eager shadow className={className} style={style} />
}

function Cover({ page, crop }) {
  const [on, setOn] = useState(false), v = useRef(null), clip = page.cover_kind === 'video' && !/^blob:.*#img/.test(page.cover_path)
  if (crop) return crop
  return <>
    <img src={clip ? stillOf(page.cover_path) : pic(page.cover_path)} alt="" fetchPriority="high" draggable={false} className="hp-img" />
    {clip && on && <video ref={v} src={pic(page.cover_path)} autoPlay loop playsInline muted className="hp-img" onClick={() => setOn(false)} />}
    {clip && !on && <button type="button" aria-label="Play their clip" onClick={() => setOn(true)} className="hp-play"><Icon.Play size={22} /></button>}
  </>
}

/** The whole top. top = the row of round buttons, crop = a node that takes the place of the photo while it is moved (editor), cover = a guest's clip, when the shop has no picture itself. */
export function ShopHero({ place, page, top, crop, cover }) {
  const f = useFrame(), W = Math.min(f, 480), land = useLayout() === 'land', kind = heroOf(page) === 'example' && cover ? 'guest' : heroOf(page), sign = page.sign || 'slab', known = page.known ? `Known for ${page.known}` : null, small = W < 360
  if (kind === 'photo' || kind === 'guest') {
    const room = W - (sign === 'bite' ? 128 : 96), size = fitName(place.name, room, small ? 44 : 54, 2), cut = breakName(place.name, size, room), wide = sign === 'awning' ? Math.ceil((cut.width + 46) / 24) * 24 : undefined
    return (
      <header className="hp" data-testid="hero-photo">
        <Part id="photo" className="hp-photo"><div className="hp-photo" data-hero={place.key}>{kind === 'guest' ? <img src={cover} alt="" className="hp-img" /> : <Cover page={page} crop={crop} />}</div></Part>
        {top}
        <div className="hp-sign"><Part id="look" className="!w-fit"><ShopSign sign={sign} style={{ width: wide }}><BigName name={place.name} width={cut.width} max={size} lines={3} className="!mr-0" /></ShopSign></Part></div>
      </header>)
  }
  // The dish may touch the foot of the last line, never more: long names push it down.
  const px = land ? 200 : small ? 232 : 316, size = fitName(place.name, W - 40, land ? 48 : small ? 58 : 80, 3), cut = breakName(place.name, size, W - 40), last = cut.lines.at(-1) * size, foot = 76 + cut.lines.length * size * 1.04, over = 20 + last > W - px * 0.74
  const y = land ? 40 : Math.round(foot + (over ? 6 : -size * 0.72)), say = known || (place.cuisine || 'Food').split(',')[0], h = Math.max(land ? 230 : 396, y + Math.round(px * 0.66))
  return (
    <header className="hd on-food" data-sign={sign} style={{ height: h }} data-testid="hero-dish">
      <span aria-hidden className="hd-rings"><span className="hd-ring" style={{ width: px * 1.3, height: px * 1.3, top: y - px * 0.15, right: px * -0.34 }} /></span>{sign === 'board' && <span aria-hidden className="hd-line" />}{top}
      <div className="relative z-10 px-5 mt-3.5"><Part id="look"><BigName name={place.name} max={size} lines={3} width={W - 40} /></Part>
        <Part id="known" text={{ cls: 'human text-say2 pt-3', before: 'Known for ' }} style={{ width: Math.max(120, W - px * 0.78 - 30) }} empty={<p className="human text-say2 pt-3">Known for...</p>} on={!!known || !page.editing}><p className="human text-say2 text-balance pt-3" style={{ width: land ? undefined : Math.max(120, W - px * 0.78 - 30) }}>{say}</p></Part></div>
      <div className="hd-clip" aria-hidden={!page.editing}><div className="hd-dish" style={{ top: `calc(${y}px + env(safe-area-inset-top))`, right: land ? 60 : Math.round(px * -0.19) }} data-hero={place.key}><Part id="photo" round>{crop || <Dish page={page} place={place} px={px} />}</Part></div></div>
    </header>)
}
/** How far the dish hangs over the text under a colour block, so that text can stay clear of it. */
export const dishPad = W => (W < 360 ? 150 : 206)
