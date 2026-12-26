// Page.jsx — /shop/:key/page. The shop's real page, a little smaller, every part of it a thing you can tap: it lifts, the rest steps back, and what it needs
// comes up from below. The page itself answers at once. Never a form. The first time it goes through five parts, after that it is free.
import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useApp } from '../store'
import { isPractice } from '../demo'
import { call } from '../db'
import { savePhoto } from '../db/shops'
import { reduced, success, tick } from '../fx'
import { useFrame } from '../fit'
import { Icon, IconButton, Bite, Bone, Button, Failed } from '../ui'
import { heroOf, shopTone } from './Hero'
import { wear } from '../quiet/state'
import PageView from './PageView'
import { Editing, sent } from './PageParts'
import { Crop, cutBlob, openPhoto } from './crop'
import { FactsTray, HoursTray, InPlace, linkProblem, LinksTray, LookTray, MenuTray, PhotoTray, WordsTray, weekOf } from './PageTrays'
import { Lights } from './Handover'
import { DishForm } from './MenuDish'
import { LINKS, useDraft } from './useDraft'
import { noEmoji, wordProblem } from './words'
import { Pen, Undo } from './icons'

const NAME = { photo: 'Your photo', look: 'Colour and sign', known: 'Known for', line: 'Your line', hours: 'Opening hours', facts: 'Good to know', links: 'Phone and links', menu: 'Your menu' }
const STEPS = ['photo', 'look', 'known', 'menu', 'hours'], ASKS = { photo: 'Show the dish people come for', look: 'Pick your color', known: 'What are you known for?', menu: 'Three dishes, with prices', hours: 'Are these your hours?' }
const HOLD = { known: ['the tomato pie', 28], line: ['Two brothers, one oven, since 1998.', 80] }
const Ed = createContext(null)

/** One part of the page in the editor. */
function Wrap({ id: raw, filled, round, text, children, style }) {
  const E = useContext(Ed), id = raw === 'week' ? 'hours' : raw, on = E.part === id, typing = on && HOLD[id] && text
  return (
    <div className="pt" data-part={id} data-on={on || undefined} data-empty={!filled || undefined} data-round={round || undefined} style={style}>
      {typing ? <InPlace text={text} label={NAME[id]} value={E.view[id] || ''} placeholder={HOLD[id][0]} max={HOLD[id][1]} onChange={v => E.type({ [id]: noEmoji(v) })} onDone={E.done} /> : <div inert={!(on && id === 'photo') || undefined} className="pt-in">{children}</div>}
      {typing && id === 'line' && E.view.signed && <p className="line-by">{E.view.signed}</p>}
      {!E.part && !E.peek && <button type="button" className="pt-hit" aria-label={`Change: ${NAME[id]}`} onClick={() => E.open(id)}><span className="pt-pen" aria-hidden>{filled ? <Pen size={15} /> : <Icon.Plus size={16} />}</span></button>}
    </div>)
}

/** The first time a page goes out. */
function Live({ place, play, onSee, onBack, view }) {
  const W = Math.min(useFrame(), 480)
  return (
    <div className="on-food live-now" data-testid="live-now" role="dialog" aria-modal="true" aria-label="Your page is live"><div className="flex-1 flex flex-col justify-center"><Lights name={place.name} width={W - 40} /><p className="human text-say mt-9 fade-up" style={{ animationDelay: reduced() ? undefined : '1100ms' }}>{play ? 'is open, on this phone.' : 'is open to everybody.'}</p><p className="mt-2 text-body font-semibold max-w-[330px] fade-up" style={{ animationDelay: reduced() ? undefined : '1200ms' }}>{play ? 'This is practice. In a real shop, hungry people nearby find it from this moment on.' : 'Hungry people nearby can find it now. You can change it whenever you want.'}</p></div>
      <Bite tone="plate" onClick={onSee}>See my page</Bite><Button variant="text" className="mt-2" onClick={onBack}>{view.dishes?.length ? 'Back to the shop' : 'Add my menu'}</Button></div>)
}

export default function Page({ shop, place, go }) {
  const { uid, me, say, setToast, nav } = useApp(), D = useDraft({ id: place.id, uid, name: (me?.name || '').split(' ')[0], say }), [part, setPart] = useState(null), [step, setStep] = useState(-1), [photo, setPhoto] = useState(null), [near, setNear] = useState(null), [tmp, setTmp] = useState({}), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [form, setForm] = useState(undefined), [live, setLive] = useState(false), [bad, setBad] = useState(''), [peek, setPeek] = useState(false)
  const crop = useRef(null), stage = useRef(null), tray = useRef(null), sign = useRef(null), begun = useRef(false), W = Math.min(useFrame(), 480)
  // What the page looks like with everything that is not live yet.
  const view = useMemo(() => { const p = D.page || {}, d = D.draft || {}, v = { ...p, dish_path: p.dish_path ?? (D.cut?.state !== 'no' ? D.cut?.dish_path : null), ...Object.fromEntries(Object.entries(d).filter(([k]) => k[0] !== '_')), ...tmp, editing: !peek }; if ('dish_path' in d && d.dish_path !== D.cut?.dish_path && !tmp.cut_path) v.cut_path = null; if (/\.png$/.test(v.dish_path || '') && !v.cut_path) v.cut_path = v.dish_path; return v }, [D.page, D.draft, D.cut, tmp, peek])
  const kind = view.hero === 'dish' || view.hero === 'photo' ? view.hero : heroOf(view) === 'dish' ? 'dish' : 'photo', shown = { ...view, hero: part === 'photo' || view.hero ? kind : view.hero, ...(photo && part === 'photo' && (kind === 'dish' ? { dish_path: photo.src, cut_path: null } : { cover_path: photo.src, cover_kind: 'image' })) }
  const whyOn = view.dishes?.length > 1 && view.dishes.some(d => d.id === view.pick_dish) // "Why this one?" is on the screen
  const problem = part === 'known' || part === 'line' ? wordProblem(view[part]) || (part === 'line' ? wordProblem(view.signed) : '') : part === 'menu' ? (whyOn ? wordProblem(view.pick_why) : '') : part === 'links' ? ['phone', 'website', 'instagram', 'book_url'].map(k => linkProblem(k, view[k])).find(Boolean) || '' : ''

  useEffect(() => { if (D.state !== 'ok' || begun.current) return; begun.current = true; const p = D.page || {}, d = D.draft || {}; if (!p.live && !['cover_path', 'dish_path', 'known', 'tone', 'week'].some(k => p[k] || d[k])) { setStep(0); setPart(STEPS[0]) } }, [D.state]) // eslint-disable-line react-hooks/exhaustive-deps
  // Words about a pick that is gone: nobody can see or change them any more, and the server would still refuse them.
  const stale = D.state === 'ok' && !!view.dishes && !whyOn && !!D.draft?.pick_why; useEffect(() => { if (stale) D.set({ pick_why: null }, false) }, [stale]) // eslint-disable-line react-hooks/exhaustive-deps
  // Lift: bring the part into the room between the top and the tray.
  useLayoutEffect(() => {
    const box = stage.current; if (!box || !part) return undefined
    const put = () => { const el = [...box.querySelectorAll(`[data-part="${part}"]`)].find(x => x.offsetParent !== null); if (!el) return; const b = box.getBoundingClientRect(), r = el.getBoundingClientRect(), k = b.width / box.offsetWidth || 1, h = tray.current?.offsetHeight || 0, kb = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--kb')) || 0, room = box.clientHeight - h - kb, y = box.scrollTop + (r.top - b.top) / k; box.scrollTo({ top: Math.max(0, part === 'photo' ? 0 : y - Math.max(70, (room - r.height / k) / 2)), behavior: reduced() ? 'instant' : 'smooth' }) }
    put(); const o = new ResizeObserver(put); if (tray.current) o.observe(tray.current); const t = setTimeout(put, 380); addEventListener('sb:kb', put); window.visualViewport?.addEventListener('resize', put)
    return () => { o.disconnect(); clearTimeout(t); removeEventListener('sb:kb', put); window.visualViewport?.removeEventListener('resize', put) }
  }, [part, !!photo]) // eslint-disable-line react-hooks/exhaustive-deps

  const open = id => { tick(); setErr(''); setBad(''); setPart(id) }
  const done = () => { if (problem) { setErr(problem); return } setPhoto(null); setErr(''); if (step >= 0) { const n = step + 1, week = part === 'hours' && !view.week && weekOf(place, view); if (week) set({ week }) /* "That's it" is a yes to the hours on the screen */; if (n < STEPS.length) { setStep(n); setPart(STEPS[n]) } else leaveSteps(); return } setPart(null) }
  const top = () => setTimeout(() => stage.current?.scrollTo({ top: 0, behavior: reduced() ? 'instant' : 'smooth' }), 30), leaveSteps = () => { setStep(-1); setPart(null); setPhoto(null); top() }
  const set = (p, s) => { setErr(''); D.set(p, s) }
  const pickFile = async f => { setErr(''); try { const p = await openPhoto(f); if (p.see) set({ hero: 'dish' }, false); setPhoto(p); setNear(p.tone) } catch (e) { setErr(e.message) } }
  const useIt = async () => {
    if (busy) return; setBusy(true); setErr('')
    try {
      const see = photo.see, dish = see || kind === 'dish', files = see ? { big: await cutBlob(photo), small: null } : dish ? await crop.current.blob(1000, 1000) : await crop.current.blob(1080, Math.round(1080 * stage.current.querySelector('.hp-photo').offsetHeight / stage.current.querySelector('.hp-photo').offsetWidth)), url = URL.createObjectURL(files.big)
      setTmp(dish ? { dish_path: url, cut_path: see ? url : null } : { cover_path: url, cover_kind: 'image' })
      const r = await savePhoto(place.id, files.big, files.small); if (!r.ok) { setTmp({}); setErr(r.say); return }
      sent.set(r.value, url); set({ ...(dish ? { dish_path: r.value } : { cover_path: r.value, cover_kind: 'image' }), hero: dish ? 'dish' : 'photo', ...(!view.tone && photo.tone && { tone: photo.tone }) }); setTmp({}); setPhoto(null); success(); if (step >= 0) setTimeout(() => { setStep(1); setPart('look') }, 450)
    } catch (e) { setTmp({}); setErr(e.message || 'That photo could not be prepared.') } finally { setBusy(false) }
  }
  const publish = async () => {
    if (busy) return; setBusy(true); setBad(''); const cutNow = me?.is_admin && /\.png$/.test(D.patch.dish_path || '') ? D.patch.dish_path : null, keys = Object.keys(D.patch), r = await D.publish(); setBusy(false)
    if (!r.ok) { setBad(/^(phone|website|instagram|book_url)$/.test(r.say) ? 'One of your links does not look right. Check phone and links.' : r.say); return }
    if (cutNow) await call('owner_cut', { p_place: place.id, p_path: cutNow }).then(D.fresh, () => say('The cut-out has to be approved at your desk.'))
    success(); if (r.first) { setLive(true); return }
    const held = keys.filter(k => LINKS.includes(k) && (!r.waiting || r.waiting.some(w => w.field === k))); if (held.length && held.length === keys.length) { say('Sent. Rafael checks it first, the old one stays until then.'); return }
    say(held.length ? 'It\u2019s live. Rafael checks the link first.' : 'It\u2019s live', Object.keys(r.old).length ? async () => { setToast(null); const x = await D.takeBack(r.old); say(x.ok ? 'Back to how it was' : x.say) } : undefined)
  }
  const E = { part, peek, view, open, done, type: p => set(p, false) }
  const Tray = { photo: () => <PhotoTray {...{ place, view, kind, photo, crop, busy, err, cut: D.cut, admin: !!me?.is_admin }} setKind={k => set({ hero: k })} onFile={pickFile} onUse={useIt} onDrop={() => setPhoto(null)} />, look: () => <LookTray place={place} view={view} set={set} near={near} />, known: () => <WordsTray id="known" view={view} set={set} problem={err || problem} />, line: () => <WordsTray id="line" view={view} set={set} problem={err || problem} signRef={sign} />, hours: () => <HoursTray place={place} view={view} set={set} fresh={D.fresh} />, facts: () => <FactsTray view={view} set={set} />, links: () => <LinksTray place={place} view={view} set={set} waiting={D.waiting || []} />, menu: () => <MenuTray view={view} set={set} onDish={setForm} go={go} problem={err || problem} /> }[part]
  const has = { photo: view.cover_path || view.dish_path, look: true, known: view.known, menu: view.dishes?.length > 2, hours: weekOf(place, view) }[part]

  if (D.state !== 'ok') return <div className="ed" aria-busy={D.state === 'busy'}><div className="ed-top"><IconButton label="Back to the shop" onClick={() => go('')}><Icon.Close size={22} /></IconButton></div><div className="px-8 pt-28">{D.state === 'busy' ? <><Bone className="h-60 w-full" /><Bone className="h-8 w-1/2 mt-8" /></> : D.state === 'team' ? <p className="human text-say2">This page is for the shop&#8217;s team.</p> : <Failed text="Your page could not load." onRetry={D.reload} />}</div></div>
  if (live) return <Live place={place} play={isPractice(place)} view={view} onSee={() => nav(`/place/${shop.key}`)} onBack={() => go(view.dishes?.length ? '' : 'menu')} />
  const status = { busy: 'Saving', offline: 'No signal. Kept on this phone.', no: 'Not saved yet. We keep trying.', stuck: 'Not saved. Kept on this phone.', ok: D.n ? 'Saved, not live yet' : view.live ? 'Live' : 'Nobody sees it yet' }[D.save]
  return (
    <div className="ed" style={wear(shopTone(place, view))} data-lift={part || undefined} data-peek={peek || undefined} data-testid="editor">
      <h1 className="sr-only">Your page</h1>
      <div className="ed-top" inert={!!part || peek || undefined}><IconButton label="Back to the shop" onClick={() => go('')}><Icon.Close size={22} /></IconButton><span className="text-cap font-bold" role="status">{isPractice(place) && 'Practice. '}{status}</span><IconButton label="Undo" disabled={!D.canUndo} className="disabled:opacity-35" onClick={D.undo}><Undo size={22} /></IconButton></div>
      <div className="ed-card"><div ref={stage} className="ed-page hide-scroll" style={{ '--appw': W + 'px' }}><Ed.Provider value={E}><Editing.Provider value={{ Wrap }}>
        <PageView place={place} page={shown} crop={photo && part === 'photo' ? (photo.see ? <img src={photo.src} alt="" className="food-shadow object-contain" style={{ width: 300, height: 300 }} /> : kind === 'dish' ? <span className="plate-photo block" style={{ width: W < 360 ? 232 : 316, height: W < 360 ? 232 : 316 }}><Crop ref={crop} photo={photo} /></span> : <Crop ref={crop} photo={photo} />) : undefined} onAllergy={() => {}}
          foot={<p className="px-5 pt-10 pb-24 text-cap font-medium text-muted">Clips and ratings from your guests come here by themselves. You can answer ratings, not remove them.</p>} />
      </Editing.Provider></Ed.Provider></div></div>
      <div className="ed-foot" inert={!!part || peek || undefined}>
        {bad && <p role="alert" className="mb-2 text-ui font-semibold text-danger">{bad}</p>}
        <div className="flex items-stretch gap-2"><Button variant="outline" size="xl" className="!px-4" onClick={() => { stage.current.scrollTo({ top: 0 }); setPeek(true) }}>See it</Button>
          {D.n > 0 || !view.live ? <Bite full={false} className="flex-1" busy={busy} icon={<Icon.Check />} onClick={publish} sub={D.n > 1 ? `${D.n} changes` : undefined}>Put it live</Bite> : <Bite full={false} className="flex-1" icon={<Pen size={22} />} onClick={() => open('photo')}>New photo</Bite>}</div>
      </div>
      {peek && <button type="button" className="peek-off" onClick={() => setPeek(false)}><Pen size={18} />Back to changing it</button>}
      {part && <section ref={tray} key={part} className="tray" role="region" aria-label={NAME[part]} data-testid="tray">
        <div className="tray-top"><h2 className="display text-t3">{step >= 0 ? ASKS[part] : NAME[part]}</h2>{step < 0 && !photo && <button type="button" className="btn btn-ink" data-size="md" onClick={done}>Done</button>}</div>
        <div className="tray-in hide-scroll">{Tray()}
          {step >= 0 && !photo && <div className="mt-5 flex items-center justify-between gap-3"><button type="button" className="btn-text" onClick={has ? leaveSteps : done}>{has ? 'I\u2019ll do the rest later' : 'Skip'}</button><span className="steps" role="img" aria-label={`Part ${step + 1} of ${STEPS.length}`}>{STEPS.map((s, i) => <i key={s} data-on={i <= step || undefined} />)}</span>{has ? <Button size="md" onClick={done}>{step === STEPS.length - 1 ? 'That\u2019s it' : 'Next'}</Button> : <span className="w-10" />}</div>}</div>
      </section>}
      {form !== undefined && <DishForm place={place} page={view} dish={form} onClose={() => setForm(undefined)} onSaved={D.fresh} quiet />}
    </div>)
}
