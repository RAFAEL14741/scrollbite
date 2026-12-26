// try/Page.jsx: /try, everything there is to try. Each tile opens the thing itself. Nothing is ticked off: it is a menu, not a list of chores.
import { useEffect, useRef, useState } from 'react'
import { useApp } from '../store'
import * as db from '../db'
import * as demo from '../demo'
import { success } from '../fx'
import { Icon, Bite, Button, Field, Food, IconButton, toneOfFood, Dots } from '../ui'
import { Quiet } from '../quiet/parts'
import { TryLine, useReal } from './parts'
import { PAGES } from './mark'

/** What friends read: their name here. It starts as something like Sunny Taco. */
function Name() {
  const { me, uid, patch, say, setSheet } = useApp(), [v, setV] = useState(null), [busy, setBusy] = useState(false), [err, setErr] = useState(''), on = useRef(false), t = v ?? me?.name ?? '', changed = !!me && v !== null && !!v.trim() && v.trim() !== me.name
  const save = async () => { if (!changed || on.current) return; const name = v.trim(); on.current = true; setBusy(true); setErr(''); try { await db.updateMe(uid, { name }); patch('me', o => o && { ...o, name }); setV(x => (x !== null && x.trim() === name ? null : x)); success(); say(`Friends see you as ${name}`) } catch (e) { setErr(db.why(e, 'That did not save. Try again.')) } finally { on.current = false; setBusy(false) } }
  if (!me) return null
  return (
    <section className="try-name" data-testid="try-name">
      <form onSubmit={e => { e.preventDefault(); document.activeElement?.blur?.(); save() }} noValidate><Field label="What should friends call you?" hint="A nickname is fine." error={err} value={t} onChange={e => setV(e.target.value)} onFocus={e => e.target.select()} onBlur={save} maxLength={30} autoComplete="off" autoCorrect="off" enterKeyHint="done" end={changed || busy ? <IconButton variant="plain" label="Save your name" onClick={save}>{busy ? <Dots /> : <Icon.Check size={22} />}</IconButton> : undefined} /></form>
      <Button variant="text" onClick={() => setSheet({ type: 'share', what: 'add' })}>Add a friend who tries it too</Button>
    </section>)
}

const Tile = ({ food, word, line, onClick, turn = 8 }) => <li><button type="button" className="try-tile on-food" style={toneOfFood(food)} onClick={onClick}><span className="display try-word">{word}</span><span className="try-say">{line}</span><Food id={food} px={148} shadow rotate={turn} className="try-food" /></button></li>

export default function TryPage() {
  const { nav, setSheet, setToast, demoOn, tester, guest, visited, demo: d } = useApp(), { real, out } = useReal(), eat = d.places['demo-pizza'], film = d.places['demo-tacos'] // two that a tester always keeps (store.jsx)
  useEffect(() => { setToast(null) }, []) // eslint-disable-line react-hooks/exhaustive-deps -- the welcome that led here
  // The practice clip needs a check-in first, and that is its own tile: here you are simply there already.
  const post = async () => { if (!visited(film)) await demo.checkIn(film.id).catch(() => {}); nav(`/create/${film.key}`) }
  return (
    <Quiet testid="try" tone="orange" human="Tap anything. Nothing breaks." title={'Everything\nyou can try'} food="burger_2" max={64} className="try-page">
      {guest && <TryLine className="mt-9" />}
      {tester && <Name />}
      <ul className="try-tiles">
        {demoOn && <Tile food="pizza_whole" word="Swipe a menu" line="Left and right, dish by dish" onClick={() => nav('/place/demo-pizza/menu')} />}
        <Tile food="bowl" word="Pick what to eat" line="Three taps, one place" onClick={() => nav('/pick')} />
        {demoOn && <Tile food="pizza_marg" word="Go and check in" line="A demo place, from your couch" turn={-6} onClick={() => nav(`/go/${eat.key}`)} />}
        {demoOn && <Tile food="tacos" word="Post a clip" line="Practice, only you see it" onClick={post} />}
        <Tile food="sushi" word="Ask friends where to eat" line="They vote from a link" onClick={() => setSheet({ type: 'share', what: 'ask', places: [] })} />
        <Tile food="c2" word="See the map" line="Food around you, for real" onClick={() => nav('/map')} />
        {PAGES.chat && d.on && <Tile food="dumplings" word="Chat with a demo friend" line="Practice, they answer" onClick={() => nav('/chat/practice')} />}
        {demoOn && <Tile food="burger_2" word="Order a burger" line="A demo shop, no money moves" turn={-6} onClick={() => nav('/order/demo')} />}
        {demoOn && <Tile food="fries" word="Answer orders" line="You are the demo shop" onClick={() => nav('/orders/demo')} />}
        {PAGES.shop && <Tile food="st" word="Run a shop" line="Practice, you are the owner" onClick={() => nav('/shop/practice')} />}
      </ul>
      {!guest && <><p className="human text-say mt-10">Something felt bad?</p><Bite className="mt-3" icon={<Icon.Chat />} onClick={() => setSheet({ type: 'feedback', screen: 'try' })}>Tell Rafael</Bite></>}
      {tester && <div className="mt-8"><p className="text-cap font-medium text-soft">Test account. Only this phone can open it. What you post at real places, others see.</p><div className="flex flex-wrap gap-x-7"><Button variant="text" onClick={real}>Make a real account</Button><Button variant="text" onClick={out}>End the test</Button></div></div>}
    </Quiet>)
}
