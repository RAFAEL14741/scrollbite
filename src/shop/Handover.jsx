// Handover.jsx — /run#token. Rafael stands in the shop, the owner points a phone at his. One tap, and the page is theirs. Also how somebody joins a shop's team.
import { useEffect, useState } from 'react'
import { useApp } from '../store'
import { hashKey } from '../router'
import { cutOf, TONES } from '../cuts'
import { seeLink, useLink as takeLink, myShops } from '../db/shops'
import { fitName, useFrame } from '../fit'
import { reduced, success, tick } from '../fx'
import { Icon, IconButton, BigName, Bite, Bone, Button, Food, useBar } from '../ui'
import { Quiet } from '../quiet/parts'
import { account, wear } from '../quiet/state'
import { shopTone } from './Hero'
import '../shop.css'

const K = 'sb-run' // the key, for this visit only: joining may reload the page, and Auth.jsx sends it instead of an invite code
const keep = t => { try { if (t) sessionStorage.setItem(K, t); else sessionStorage.removeItem(K) } catch { /* it lives in this page */ } }
const start = () => { const t = hashKey(); if (t) { keep(t); try { history.replaceState(history.state, '', location.pathname + location.search) } catch { /* stays */ } return t } try { return sessionStorage.getItem(K) || '' } catch { return '' } }

/** The name on a sign, its bulbs coming on one after the other. */
export function Lights({ name, width }) {
  const size = fitName(name, width - 76, 66, 3)
  return (
    <div className="lights" style={{ width }}><svg aria-hidden className="lights-on">{['off', 'on', 'on late'].map(c => <rect key={c} className={c} x="13" y="13" rx="14" width="calc(100% - 26px)" height="calc(100% - 26px)" pathLength="960" />)}</svg>
      <h1 className="display name text-center" style={{ fontSize: size, lineHeight: 1.06 }}>{name}</h1></div>)
}

export default function Handover() {
  const { uid, me, guest, tester, need, nav, go, back, ratings, setSheet, openKey } = useApp(), [token] = useState(start), [link, setLink] = useState(null), [yes, setYes] = useState(false), [miss, setMiss] = useState(false), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [mine, setMine] = useState(null), [worker, setWorker] = useState(false), f = useFrame(), W = Math.min(f, 480)
  const load = () => { setLink(null); if (!token) { setLink({ ok: false }); return } seeLink(token).then(l => { if (l?.ok === false && !l.reason) keep(''); setLink(l) }) } // a dead key must not ride along when they join with an invite
  useEffect(load, [token]) // eslint-disable-line react-hooks/exhaustive-deps
  const tone = link?.ok ? shopTone(link) : 'orange', owner = link?.role === 'owner'; useBar(TONES[tone][0])
  const take = async () => {
    if (busy) return; if (owner && !yes) { setMiss(true); return }
    if (guest) { need(owner ? `run ${link.name}` : `help ${link.name}`, 'nav', '/run'); nav('/join'); return }
    setBusy(true); setErr(''); const r = await takeLink(token)
    if (r.ok) { keep(''); success(); const l = await myShops(uid, true), s = l.find(x => x.place_id === link.place_id); setMine(s || { key: link.place_id }); openKey(s?.key || link.place_id).catch(() => {}); setBusy(false); return }
    setBusy(false)
    if (tester && /^(adult|birthday)$/.test(r.reason)) { setErr('This phone has a test account. End the test in Settings, then scan the code once more and make your own.'); return }
    if (r.reason === 'birthday') { account.get(uid, true); setSheet({ type: 'born' }); setErr('Running a page is for people 18 or older. Tell us your birthday once, then tap again.'); return }
    if (r.reason === 'link') { keep(''); setLink({ ok: false }); return }
    setErr({ adult: 'You need to be 18 to run a shop\u2019s page. A parent or the owner can do it with their own account.', full: 'This shop\u2019s team is full. Ask the owner to take someone off first.', network: 'No connection. Nothing happened yet, tap again.', signin: 'You are signed out. Sign in and scan the code once more.' }[r.reason] || 'That did not go through. Tap again.')
  }
  if (mine) return (
    <div className="on-food min-h-full flex flex-col overflow-clip" style={wear(tone)} data-testid="yours">
      <div className="flex-1 flex flex-col justify-center px-5 pt-[calc(env(safe-area-inset-top)+28px)] pb-6 max-w-[480px] w-full mx-auto">
        <Lights name={link.name} width={W - 40} />
        <p className="human text-say mt-9 fade-up" style={{ animationDelay: reduced() ? undefined : '1150ms' }}>{owner ? `is yours, ${(me?.name || '').split(' ')[0] || 'chef'}.` : `Welcome to the team, ${(me?.name || '').split(' ')[0]}.`}</p>
        {owner && <p className="mt-2 text-body font-semibold max-w-[320px] fade-up" style={{ animationDelay: reduced() ? undefined : '1250ms' }}>Your page is waiting. Give it your photo and your colour, it takes about three minutes.</p>}
      </div>
      <div className="px-5 pb-[max(20px,env(safe-area-inset-bottom))] max-w-[480px] w-full mx-auto"><Bite tone="plate" onClick={() => nav(owner ? `/shop/${mine.key}/page` : `/shop/${mine.key}`, { replace: true })}>{owner ? 'Make my page' : 'Open the shop'}</Bite>{owner && <Button variant="text" className="mt-2" onClick={() => nav(`/shop/${mine.key}`, { replace: true })}>Later</Button>}</div>
    </div>)
  if (!token) return (
    <Quiet title={'Your food\nis the ad'} tone="orange" food="burger_2" human="For people who cook" back={back} testid="run-info">
      <p className="mt-9 text-body font-semibold max-w-[340px]">People nearby see your dishes on video and walk in tonight. You choose how your page looks: your photo, your colour, your words, your menu.</p>
      <p className="mt-3 text-body max-w-[340px]">Free until ScrollBite has brought you 10 new guests who really came. Then $49 a month, flat. Nobody can pay to be first, not even you.</p>
      <Bite className="mt-7" icon={<Icon.Chat />} onClick={() => setSheet({ type: 'feedback', start: 'I run a place and want its page. It is called ', screen: '/run' })}>Ask for my page</Bite>
      <p className="mt-3 text-cap font-medium text-soft max-w-[340px]">Rafael comes by with it himself and shows you how it works. It takes about five minutes, and you can stop whenever you like.</p>
    </Quiet>)
  if (link && !link.ok) return link.reason === 'network' || link.reason === 'server'
    ? <Quiet title={'No\nsignal'} tone="orange" food="burger_2" back={back} testid="run-net"><p className="mt-8 text-body font-semibold">Your code is fine. We could not check it.</p><Bite className="mt-6" onClick={load}>Try again</Bite></Quiet>
    : <Quiet title={'Used\nup'} tone="orange" food="pretzel" back={back} testid="run-dead"><p className="mt-8 text-body font-semibold max-w-[320px]">This code works once, for 48 hours. Ask whoever showed it to you for a new one.</p><Bite className="mt-6" onClick={() => go('watch')}>Look around</Bite></Quiet>
  const food = cutOf(link || {}), short = innerHeight < 640
  return (
    <div className="min-h-full flex flex-col" style={wear(tone)} data-testid="run">
      <div className="on-food relative flex-1 min-h-[300px] pb-6">
        <div className="relative z-10 px-4 pt-[max(14px,env(safe-area-inset-top))]"><IconButton label="Close" onClick={() => go('watch')}><Icon.Close size={22} /></IconButton></div>
        {!link ? <div className="px-5 mt-6"><Bone className="h-8 w-1/2" /><Bone className="h-24 w-4/5 mt-4" /></div> : <>
          <div className="relative z-10 px-5 mt-4 max-w-[480px] mx-auto"><p className="human text-say">{owner ? 'This is yours,' : 'You are on the team of'}</p><BigName name={link.name} max={76} lines={3} width={W - 40} className="mt-1" /></div>
          <div aria-hidden className="absolute inset-x-0 top-0 -bottom-[6px] overflow-clip pointer-events-none"><Food id={food.id} px={short ? 210 : 310} eager shadow className="absolute -right-[70px] bottom-2 food-in" /></div></>}
      </div>
      <div className="relative px-5 pt-6 pb-[max(20px,env(safe-area-inset-bottom))] max-w-[480px] w-full mx-auto">{link && (worker
        ? <div className="fade-up"><p className="text-body font-semibold max-w-[250px]">Then ask the owner to add you. It takes them 10 seconds, and this code stays good for them.</p><Bite className="mt-6" onClick={() => go('watch')}>Look around</Bite><Button variant="text" className="mt-2" onClick={() => setWorker(false)}>I am the owner</Button></div>
        : <>
          {owner && <label data-press className="flex items-start gap-3 min-h-11 cursor-pointer"><input type="checkbox" checked={yes} onChange={e => { setYes(e.target.checked); setMiss(false); tick() }} className="sr-only peer" /><span aria-hidden className={`mt-0.5 w-7 h-7 shrink-0 rounded-[9px] grid place-items-center peer-focus-visible:outline-3 peer-focus-visible:outline-ink ${yes ? 'bg-ink text-white' : 'bg-white shadow-[inset_0_0_0_2px_#8A6F55]'}`}>{yes && <Icon.Check size={17} />}</span><span className="text-body font-semibold pt-0.5">I run this place and I am 18 or older</span></label>}
          {ratings[link.place_id] && <p className="mt-3 text-cap font-medium text-soft">Your own rating of it comes down. Nobody rates their own place.</p>}
          {(miss || err) && <p role="alert" className="mt-3 text-ui font-semibold text-danger">{miss ? 'Tick the box first.' : err}</p>}
          <Bite className="mt-5" busy={busy} icon={<Icon.Check />} onClick={take} sub={guest ? 'You make an account first, about a minute' : undefined}>{owner ? 'Make it mine' : 'I\u2019m in'}</Bite>
          {owner && <Button variant="text" className="mt-2" onClick={() => setWorker(true)}>I only work here</Button>}</>)}
      </div>
    </div>)
}
