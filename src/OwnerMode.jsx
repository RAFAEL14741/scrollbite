// OWNER MODE: claim a place, then edit its page (look, blocks, touches, menu) with a live phone preview
// that uses the SAME renderer customers see (RestaurantPage). Phase 1 = local data on this device.
import { useEffect, useRef, useState } from 'react'
import { X, Eye, ChevronUp, ChevronDown, Lock, Upload, Trash2, Check, Plus, Video, Image as ImageIcon, Utensils, Maximize2, Minimize2, BarChart3, Paintbrush, LayoutList, BookOpen, Store, ShieldCheck } from 'lucide-react'
import { useApp } from './store'
import { RESTAURANTS, byId, usePageConfig, savePageConfig, claimPlace, releasePlace, useOwnerState, useOwnerUi, closeOwner, getOwnerStats, setOwnerRole, reviewVideo, setCoverVideo } from './api'
import { RestaurantPage } from './RestaurantPage'
import DishArt from './DishArt'
import { ACCENTS, FONTS, TEMPLATES, VIBES, BLOCKS, TAGS, BADGES, applyTemplate, accentCheck, onAccent } from './ownerConfig'

export default function OwnerMode() {
  const ui = useOwnerUi(), st = useOwnerState(), { owner } = useApp()
  if (!owner) return null
  const id = ui.placeId && st.owned[ui.placeId] ? ui.placeId : Object.keys(st.owned)[0]
  return (
    <div className="fixed inset-0 z-[45] bg-bg text-ink" role="dialog" aria-label="Owner mode" data-testid="owner-mode" data-page="/owner" style={{ viewTransitionName: 'p-owner', viewTransitionClass: 'layer' }}>
      {id ? <Editor key={id} id={id} role={st.role} /> : <Claim />}
    </div>)
}

// ---------------- claim (phase 1: instant; phase 3: verified) ----------------
function Claim() {
  const [pick, setPick] = useState(null)
  const list = RESTAURANTS.filter(r => r.category !== 'salons')
  return (
    <div className="h-full overflow-y-auto hide-scroll mx-auto max-w-[480px]">
      <div className="px-4 pt-[max(12px,env(safe-area-inset-top))] flex justify-end"><button onClick={closeOwner} aria-label="Close owner mode" className="icon-btn-flat"><X size={20} /></button></div>
      <div className="px-4">
        <span className="w-14 h-14 rounded-full bg-accent text-white grid place-items-center card-shadow"><Store size={26} /></span>
        <h1 className="display text-t1 mt-4">Which place is yours?</h1>
        <p className="text-ui text-muted mt-1.5">Make your page look like you. Free, no card.</p>
      </div>
      <ul className="mt-5 px-4 grid grid-cols-2 gap-3 pb-10">
        {list.map(r => {
          const on = pick === r.id
          return (
            <li key={r.id}>
              <button onClick={() => setPick(r.id)} aria-pressed={on} data-claim={r.id} className={`w-full text-left rounded-md overflow-hidden bg-raised card-shadow ${on ? 'ring-[3px] ring-accent' : ''}`}>
                <div className="relative aspect-[4/3]"><div className="absolute inset-0"><DishArt mini iid={r.menu[0].id} /></div>{on && <span className="absolute top-2 right-2 w-7 h-7 rounded-full bg-accent text-white grid place-items-center"><Check size={16} strokeWidth={3} /></span>}</div>
                <div className="px-3 py-2"><div className="text-ui font-semibold truncate">{r.name}</div><div className="text-cap text-muted truncate">{r.cuisine} · {r.hood}</div></div>
              </button>
            </li>)
        })}
      </ul>
      <div className="sticky bottom-0 px-4 pt-3 pb-[max(16px,env(safe-area-inset-bottom))] bg-bg border-t border-line">
        <button disabled={!pick} onClick={() => claimPlace(pick)} className="btn btn-primary w-full" data-testid="claim-btn">{pick ? `Claim ${byId[pick].name}` : 'Pick your place'}</button>
        <p className="text-mini text-muted mt-2 text-center">Test mode: claims are instant on this phone. Real claims get a quick check.</p>
      </div>
    </div>)
}

// ---------------- editor ----------------
const TABS = [['home', 'Home', BarChart3], ['look', 'Look', Paintbrush], ['page', 'Page', LayoutList], ['menu', 'Menu', BookOpen]]

function Editor({ id, role }) {
  const { swapTo } = useApp()
  const r = byId[id], cfg = usePageConfig(id)
  const [tab, setTab] = useState('home')
  const [big, setBig] = useState(false)
  const [mini, setMini] = useState(false)
  const scroller = useRef(null)
  useEffect(() => { scroller.current?.scrollTo(0, 0) }, [tab]) // each tab starts at its top
  const [wide, setWide] = useState(() => matchMedia('(min-width: 900px)').matches)
  useEffect(() => { const m = matchMedia('(min-width: 900px)'), f = () => setWide(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, [])
  const save = patch => savePageConfig(id, typeof patch === 'function' ? patch(cfg) : { ...cfg, ...patch })
  const viewLive = () => swapTo(`/r/${id}`) // replaces /owner, so Back from the page goes where you came from
  const showPreview = tab !== 'home'
  const body = (
    <>
      {tab === 'home' && <Home r={r} cfg={cfg} role={role} save={save} />}
      {tab === 'look' && (role === 'manager' ? <Locked /> : <Look r={r} cfg={cfg} save={save} />)}
      {tab === 'page' && <PageTab r={r} cfg={cfg} save={save} role={role} />}
      {tab === 'menu' && <MenuTab r={r} cfg={cfg} save={save} />}
    </>)
  return (
    <div className="h-full flex flex-col">
      <header className="shrink-0 px-3 pt-[max(10px,env(safe-area-inset-top))] pb-2 flex items-center gap-2.5">
        <button onClick={closeOwner} aria-label="Close owner mode" className="icon-btn-flat shrink-0"><X size={20} /></button>
        <div className="flex-1 min-w-0"><div className="text-mini font-bold uppercase tracking-[.1em] text-muted">{role === 'manager' ? 'Manager' : 'Owner'}</div><div className="text-ui font-semibold truncate">{r.name}</div></div>
        <button onClick={viewLive} className="btn btn-sm bg-accent text-white shrink-0" data-testid="view-live"><Eye size={15} /> View live</button>
      </header>
      <nav className="shrink-0 mx-3 mb-2 grid grid-cols-4 rounded-full bg-raised card-shadow p-1" role="tablist">
        {TABS.map(([k, label, Ic]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} data-owner-tab={k} className={`h-10 rounded-full flex items-center justify-center gap-1.5 text-cap font-semibold ${tab === k ? 'bg-accent text-white' : 'text-muted'}`}><Ic size={15} className="shrink-0" />{label}</button>)}
      </nav>
      {wide ? (
        <div className="flex-1 min-h-0 flex justify-center gap-8 px-6">
          <div ref={scroller} className="w-[480px] overflow-y-auto hide-scroll pb-16">{body}</div>
          <div className="shrink-0 py-5"><PhoneFrame r={r} cfg={cfg} scale={Math.min(0.86, (innerHeight - 150) / 844)} /></div>
        </div>
      ) : (
        <div ref={scroller} className="flex-1 min-h-0 overflow-y-auto hide-scroll">
          {showPreview && (
            mini ? <button onClick={() => setMini(false)} className="sticky top-0 z-10 w-full h-11 bg-bg flex items-center justify-center gap-2 text-cap font-semibold"><Eye size={15} /> Show live preview</button> :
            <div className="sticky top-0 z-10 bg-bg pt-1 pb-3 flex items-center justify-center gap-4 border-b border-line" data-testid="live-preview">
              <PhoneFrame r={r} cfg={cfg} scale={innerHeight < 680 ? 0.24 : innerHeight < 740 ? 0.29 : 0.34} />
              <div className="w-[118px] text-cap text-muted">
                <div className="text-ui font-semibold text-ink">Live preview</div>
                <p className="mt-0.5">What customers see. Changes save as you go.</p>
                <button onClick={() => setBig(true)} className="mt-2.5 btn btn-sm bg-raised card-shadow !px-3.5"><Maximize2 size={14} /> Full</button>
                <button onClick={() => setMini(true)} className="mt-1 btn-tertiary text-muted block">Hide</button>
              </div>
            </div>)}
          <div className="pb-16">{body}</div>
        </div>)}
      {big && (
        <div className="fixed inset-0 z-[50] bg-bg grid place-items-center" data-testid="full-preview">
          <PhoneFrame r={r} cfg={cfg} scale={Math.min((innerHeight - 90) / 844, (innerWidth - 24) / 390)} />
          <button onClick={() => setBig(false)} className="absolute bottom-[max(16px,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 btn btn-sm bg-ink text-bg"><Minimize2 size={14} /> Back to editing</button>
        </div>)}
    </div>)
}

function PhoneFrame({ r, cfg, scale }) {
  const W = 390, H = 844
  return (
    <div className="relative shrink-0 rounded-[22px] bg-ink card-shadow" style={{ width: W * scale + 8, height: H * scale + 8, padding: 4 }}>
      <div className="relative overflow-hidden" style={{ width: W * scale, height: H * scale, borderRadius: 18 }}>
        <div className="absolute left-0 top-0" style={{ width: W, height: H, transform: `scale(${scale})`, transformOrigin: '0 0' }}>
          <RestaurantPage r={r} cfg={cfg} preview />
        </div>
      </div>
    </div>)
}

const Locked = () => <div className="px-6 py-14 text-center"><span className="mx-auto w-14 h-14 rounded-full bg-surface grid place-items-center"><Lock size={22} className="text-muted" /></span><div className="display text-t3 mt-3">Only the owner can change the look</div><p className="text-cap text-muted mt-1">Managers can edit the menu, specials and story.</p></div>
const Label = ({ children, sub }) => <div className="mb-2.5"><h3 className="display text-t3">{children}</h3>{sub && <p className="text-cap text-muted mt-0.5">{sub}</p>}</div>
const Sec = ({ children, cls = '' }) => <section className={`px-4 mt-7 ${cls}`}>{children}</section>

// Resize an uploaded image on a canvas (keeps storage small). square = center crop.
function readImage(file, max, square) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), img = new Image()
    img.onload = () => {
      let sw = img.width, sh = img.height, sx = 0, sy = 0
      if (square) { const m = Math.min(sw, sh); sx = (sw - m) / 2; sy = (sh - m) / 2; sw = sh = m }
      const k = Math.min(1, max / Math.max(sw, sh)), c = document.createElement('canvas')
      c.width = Math.round(sw * k); c.height = Math.round(sh * k)
      c.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height)
      URL.revokeObjectURL(url); res(c.toDataURL('image/webp', 0.82))
    }
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('not an image')) }
    img.src = url
  })
}
function UploadBtn({ label, onFile, accept = 'image/*', testid, icon: Ic = Upload }) {
  const ref = useRef(null)
  return <><button onClick={() => ref.current?.click()} className="btn btn-sm bg-raised card-shadow shrink-0"><Ic size={14} /> {label}</button><input ref={ref} type="file" accept={accept} hidden data-testid={testid} onChange={e => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = '' }} /></>
}
const DishPick = ({ r, value, onPick, testid }) => (
  <div className="flex gap-2 overflow-x-auto hide-scroll -mx-4 px-4 pb-1" data-testid={testid}>
    {r.menu.map(m => <button key={m.id} onClick={() => onPick(m.id)} aria-pressed={value === m.id} aria-label={m.name} className={`w-16 h-16 rounded-md overflow-hidden shrink-0 ${value === m.id ? 'ring-[3px] ring-accent ring-offset-2 ring-offset-bg' : ''}`}><DishArt thumb iid={m.id} /></button>)}
  </div>)

// ---------------- Home: dashboard ----------------
function Home({ r, cfg, role, save }) {
  const { s } = useApp()
  const [d, setD] = useState(null)
  const [name, setName] = useState('')
  const st = useOwnerState()
  useEffect(() => { getOwnerStats(r.id, s).then(setD) }, [r.id, s, st.counts])
  if (!d) return null
  const max = Math.max(...d.week)
  const days = ['M', 'T', 'W', 'T', 'F', 'S', 'S']
  const tiles = [['views', 'Page views', d.views], ['taps', 'Order taps', d.taps], ['saves', 'Saves', d.saves], ['redeems', 'Deals used', d.redeems]]
  return (
    <div data-testid="dashboard">
      <Sec cls="!mt-4">
        <div className="flex items-end justify-between"><h2 className="display text-t2">This week</h2><span className="text-mini text-muted">Sample numbers for now</span></div>
        <div className="mt-3 grid grid-cols-2 gap-2.5">
          {tiles.map(([k, l, v]) => <div key={k} className="tile !p-3.5" data-stat={k}><div className="display text-[28px] leading-none tabular-nums">{v.toLocaleString()}</div><div className="text-cap text-muted mt-1.5">{l}</div></div>)}
        </div>
        <div className="mt-2.5 tile !p-0 overflow-hidden flex" data-stat="top">
          <div className="w-[104px] shrink-0 relative"><div className="absolute inset-0"><DishArt mini iid={d.top.id} /></div></div>
          <div className="p-3.5 min-w-0"><div className="text-mini font-extrabold uppercase tracking-[.12em] text-accent">Top dish</div><div className="display text-t3 mt-1 leading-tight">{d.top.name}</div><div className="text-cap text-muted mt-1">{d.topCount} orders · ${d.top.price}</div></div>
        </div>
        <div className="mt-2.5 tile !p-3.5">
          <div className="text-cap text-muted">Views per day</div>
          <div className="mt-3 flex items-end gap-2 h-[84px]" aria-label="views per day, last 7 days">
            {d.week.map((v, i) => <div key={i} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end"><span className={`w-full rounded-[6px] ${i === 6 ? 'bg-accent' : 'bg-surface'}`} style={{ height: `${Math.max(8, (v / max) * 64)}px` }} /><span className="text-mini text-muted">{days[i]}</span></div>)}
          </div>
        </div>
        <p className="text-mini text-muted mt-2">Opens and order taps on this phone count for real ({d.local.views} views, {d.local.taps} taps).</p>
      </Sec>

      {cfg.cover.kind === 'video' && cfg.cover.status === 'pending' && (
        <Sec><div className="tile flex gap-3"><Video size={18} className="shrink-0 text-accent mt-0.5" /><div><div className="text-ui font-semibold">Cover video in review</div><div className="text-cap text-muted">Customers see your photo until it is approved.</div></div></div></Sec>)}

      <Sec>
        <Label sub="Owners change everything. Managers edit menu, specials and story.">Team</Label>
        <ul className="tile !py-1 divide-y divide-line">
          {cfg.team.map((p, i) => <li key={i} className="py-2.5 flex items-center gap-3"><span className={`w-9 h-9 rounded-full grid place-items-center display ${i === 0 ? 'bg-accent text-white' : 'bg-surface'}`}>{p.name[0]}</span><span className="flex-1 text-ui font-semibold">{p.name}</span><span className="text-cap text-muted capitalize">{p.role}</span>
            {role === 'owner' && i > 0 && <button aria-label={`remove ${p.name}`} onClick={() => save({ team: cfg.team.filter((_, k) => k !== i) })} className="w-9 h-9 grid place-items-center text-muted"><Trash2 size={16} /></button>}</li>)}
        </ul>
        {role === 'owner' && <form className="mt-2 flex gap-2" onSubmit={e => { e.preventDefault(); if (name.trim()) { save({ team: [...cfg.team, { name: name.trim(), role: 'manager' }] }); setName('') } }}>
          <input value={name} onChange={e => setName(e.target.value)} maxLength={30} placeholder="Add a manager's name" aria-label="manager name" className="field flex-1 min-w-0 h-11 rounded-md px-3 text-ui outline-none" />
          <button className="btn btn-sm bg-accent text-white !h-11">Add</button></form>}
        <div className="mt-4 flex items-center justify-between gap-3"><span className="text-cap text-muted">Try the app as</span>
          <div className="flex rounded-full bg-raised card-shadow p-1">{['owner', 'manager'].map(x => <button key={x} onClick={() => setOwnerRole(x)} aria-pressed={role === x} className={`h-9 px-4 rounded-full text-cap font-semibold capitalize ${role === x ? 'bg-accent text-white' : 'text-muted'}`}>{x}</button>)}</div></div>
      </Sec>
      {role === 'owner' && <Sec><button onClick={() => { if (confirm(`Stop managing ${r.name}? Your page goes back to the default look.`)) releasePlace(r.id) }} className="btn-tertiary text-muted">Unclaim this place</button></Sec>}
    </div>)
}

// ---------------- Look: template, color, font, logo, cover ----------------
function Look({ r, cfg, save }) {
  const [hex, setHex] = useState('')
  const chk = /^#[0-9a-f]{6}$/i.test(hex) ? accentCheck(hex) : null
  const setAccent = h => save(c => ({ ...c, theme: { ...c.theme, accent: h } }))
  const cover = cfg.cover
  return (
    <div>
      <Sec cls="!mt-4">
        <Label sub="A starting point. Your words and menu stay.">Vibe</Label>
        <div className="flex gap-3 overflow-x-auto hide-scroll -mx-4 px-4 pb-1" data-testid="templates">
          {['classic', ...VIBES].map(t => {
            const on = cfg.template === t, mini = { ...applyTemplate(cfg, t), blocks: [{ id: 'hero', on: true }] }
            return (
              <button key={t} onClick={() => save(applyTemplate(cfg, t))} aria-pressed={on} data-template-pick={t} className="shrink-0 text-center">
                <span className={`block rounded-[14px] p-[3px] card-shadow ${on ? 'bg-accent' : 'bg-raised'}`}><span className="block overflow-hidden rounded-[11px] relative" style={{ width: 92, height: 172 }}>
                  <span className="absolute left-0 top-0 pointer-events-none" style={{ width: 390, height: 730, transform: 'scale(.236)', transformOrigin: '0 0' }} inert><RestaurantPage r={r} cfg={mini} preview /></span></span></span>
                <span className={`block mt-1.5 text-cap font-semibold ${on ? 'text-ink' : 'text-muted'}`}>{TEMPLATES[t].label}</span>
              </button>)
          })}
        </div>
      </Sec>

      <Sec>
        <Label sub="Buttons, badges and highlights use it.">Color</Label>
        <div className="grid grid-cols-8 gap-2 max-w-[400px]" data-testid="accents">
          {ACCENTS.map(a => { const on = cfg.theme.accent.toLowerCase() === a.hex.toLowerCase(); return <button key={a.id} onClick={() => setAccent(a.hex)} aria-label={a.label} aria-pressed={on} data-accent={a.hex} className="w-full aspect-square rounded-full grid place-items-center" style={{ background: a.hex, boxShadow: on ? `0 0 0 3px var(--color-bg), 0 0 0 5px ${a.hex}` : 'none' }}>{on && <Check size={18} strokeWidth={3} color={onAccent(a.hex)} />}</button> })}
        </div>
        <div className="mt-3 flex items-center gap-2">
          <label className="w-11 h-11 rounded-full shrink-0 border-2 border-dashed border-muted/40 grid place-items-center relative overflow-hidden" style={chk ? { background: hex, borderStyle: 'solid' } : undefined} aria-label="pick a custom color">
            {!chk && <Plus size={18} className="text-muted" />}<input type="color" className="absolute inset-0 opacity-0" value={chk ? hex : '#336699'} onChange={e => setHex(e.target.value)} /></label>
          <input value={hex} onChange={e => setHex(e.target.value.trim().slice(0, 7))} placeholder="#hex" aria-label="custom color hex" className="field w-28 h-11 rounded-md px-3 text-ui font-semibold outline-none" data-testid="hex" />
          <button disabled={!chk} onClick={() => setAccent(chk.fixed)} className="btn btn-sm bg-accent text-white !h-11">Use</button>
        </div>
        {chk && (chk.ok
          ? <p className="mt-2 text-cap text-muted inline-flex items-center gap-1.5"><Check size={14} className="text-open" /> Reads well on your page</p>
          : <p className="mt-2 text-cap text-muted flex items-center gap-2" data-testid="contrast-fix"><span className="w-5 h-5 rounded-full shrink-0" style={{ background: hex }} />→<span className="w-5 h-5 rounded-full shrink-0" style={{ background: chk.fixed }} />Too pale to see on the page, so we darkened it.</p>)}
      </Sec>

      <Sec>
        <Label>Title font</Label>
        <div className="grid grid-cols-2 gap-2.5">
          {FONTS.map(f => { const on = cfg.theme.font === f.id; return (
            <button key={f.id} onClick={() => save(c => ({ ...c, theme: { ...c.theme, font: f.id } }))} aria-pressed={on} data-font={f.id} className={`h-[76px] rounded-md px-3 text-left bg-raised card-shadow ${on ? 'ring-[3px] ring-accent' : ''}`}>
              <span className="block text-[22px] leading-none truncate" style={{ fontFamily: f.family, fontWeight: f.weight, textTransform: f.upper ? 'uppercase' : 'none', letterSpacing: f.track }}>{r.name}</span>
              <span className={`block text-mini font-semibold mt-1.5 ${on ? 'text-accent' : 'text-muted'}`}>{f.label}</span></button>) })}
        </div>
      </Sec>

      <Sec>
        <Label>Logo</Label>
        <div className="flex items-center gap-3">
          {cfg.logo ? <img src={cfg.logo} alt="your logo" className="w-16 h-16 rounded-full object-cover" /> : <span className="w-16 h-16 rounded-full grid place-items-center display text-t2" style={{ background: cfg.theme.accent, color: onAccent(cfg.theme.accent) }}>{r.name[0]}</span>}
          <UploadBtn label={cfg.logo ? 'Change' : 'Upload logo'} testid="logo-file" onFile={f => readImage(f, 256, true).then(logo => save({ logo }))} />
          {cfg.logo && <button onClick={() => save({ logo: null })} aria-label="remove logo" className="w-10 h-10 grid place-items-center text-muted"><Trash2 size={16} /></button>}
        </div>
      </Sec>

      <Sec>
        <Label sub="Photos go live right away. Videos are checked first.">Cover</Label>
        <div className="flex rounded-full bg-raised card-shadow p-1">{[['dish', 'Dish photo', Utensils], ['photo', 'Your photo', ImageIcon], ['video', 'Video', Video]].map(([k, l, Ic]) => <button key={k} onClick={() => save(c => ({ ...c, cover: { ...c.cover, kind: k } }))} aria-pressed={cover.kind === k} className={`flex-1 h-10 rounded-full text-cap font-semibold inline-flex items-center justify-center gap-1.5 ${cover.kind === k ? 'bg-accent text-white' : 'text-muted'}`}><Ic size={14} />{l}</button>)}</div>
        <div className="mt-3">
          {cover.kind === 'dish' && <DishPick r={r} value={cover.dish} onPick={d => save(c => ({ ...c, cover: { ...c.cover, dish: d } }))} testid="cover-dish" />}
          {cover.kind === 'photo' && <div className="flex items-center gap-3">{cover.src && cover.src.startsWith('data:') && <img src={cover.src} alt="" className="w-16 h-20 rounded-md object-cover" />}<UploadBtn label={cover.src ? 'Change photo' : 'Upload photo'} onFile={f => readImage(f, 900).then(src => save(c => ({ ...c, cover: { kind: 'photo', dish: c.cover.dish, src, status: 'live' } })))} /></div>}
          {cover.kind === 'video' && (
            <div>
              <UploadBtn label="Upload video" accept="video/*" icon={Video} onFile={f => setCoverVideo(r.id, f)} />
              {cover.status === 'pending' && cover.src && (
                <div className="mt-3 tile" data-testid="video-pending">
                  <div className="text-ui font-semibold">In review</div><div className="text-cap text-muted">Customers see your dish photo until it is approved. Usually within a day.</div>
                  <div className="mt-3 pt-3 border-t border-line flex items-center gap-2"><ShieldCheck size={15} className="text-muted" /><span className="text-mini text-muted flex-1">Admin test buttons</span>
                    <button onClick={() => reviewVideo(r.id, true)} className="btn btn-sm bg-surface !h-9">Approve</button><button onClick={() => reviewVideo(r.id, false)} className="btn btn-sm bg-surface !h-9">Reject</button></div>
                </div>)}
              {cover.status === 'rejected' && <p className="mt-2 text-cap text-muted">That video was not approved. Try a clip of the food or the room.</p>}
              {cover.status === 'live' && cover.src && <p className="mt-2 text-cap text-muted inline-flex items-center gap-1.5"><Check size={14} className="text-open" /> Video is live. It stays on this phone until real accounts come.</p>}
            </div>)}
        </div>
      </Sec>
    </div>)
}

// ---------------- Page: block order, signature touches, story ----------------
function PageTab({ r, cfg, save, role }) {
  const t = cfg.touches
  const [badge, setBadge] = useState('')
  const move = (i, d) => save(c => { const b = [...c.blocks]; const j = i + d; if (j < 1 || j >= b.length) return c; [b[i], b[j]] = [b[j], b[i]]; return { ...c, blocks: b } })
  const flip = i => save(c => ({ ...c, blocks: c.blocks.map((b, k) => (k === i ? { ...b, on: !b.on } : b)) }))
  const touch = patch => save(c => ({ ...c, touches: { ...c.touches, ...patch } }))
  const toggleBadge = b => touch({ badges: t.badges.includes(b) ? t.badges.filter(x => x !== b) : [...t.badges, b].slice(-3) })
  const owner = role === 'owner'
  return (
    <div>
      <Sec cls="!mt-4">
        <Label sub="Top to bottom, how your page reads.">Sections</Label>
        <ol className="tile !p-0 divide-y divide-line overflow-hidden" data-testid="blocks">
          {cfg.blocks.map((b, i) => (
            <li key={b.id} data-block-row={b.id} className="flex items-center gap-2 pl-3 pr-1.5 h-14">
              <span className="w-5 text-cap text-muted tabular-nums">{i + 1}</span>
              <span className={`flex-1 text-ui font-semibold ${b.on ? '' : 'text-muted line-through decoration-line'}`}>{BLOCKS[b.id].label}</span>
              {BLOCKS[b.id].fixed ? <span className="text-mini text-muted pr-2">Always first</span> : <>
                <button onClick={() => move(i, -1)} disabled={i <= 1} aria-label={`move ${BLOCKS[b.id].label} up`} className="w-9 h-9 grid place-items-center rounded-full disabled:opacity-25"><ChevronUp size={18} /></button>
                <button onClick={() => move(i, 1)} disabled={i === cfg.blocks.length - 1} aria-label={`move ${BLOCKS[b.id].label} down`} className="w-9 h-9 grid place-items-center rounded-full disabled:opacity-25"><ChevronDown size={18} /></button>
                <Switch on={b.on} onClick={() => flip(i)} label={`show ${BLOCKS[b.id].label}`} /></>}
            </li>))}
        </ol>
      </Sec>

      {owner && <>
        <Sec>
          <Label sub="Leads your page and your card in the feed.">Pinned dish</Label>
          <DishPick r={r} value={t.pinned} onPick={d => touch({ pinned: t.pinned === d ? null : d })} testid="pin-dish" />
        </Sec>
        <Sec>
          <Label>Order button</Label>
          <input value={t.cta} onChange={e => touch({ cta: e.target.value.slice(0, 24) })} placeholder={`${r.cta} 2 items`} aria-label="order button label" maxLength={24} className="field w-full h-12 rounded-md px-4 text-ui font-semibold outline-none" data-testid="cta-input" />
          <div className="mt-2 flex gap-2 flex-wrap">{['Grab it', 'Get it hot', 'Order pickup'].map(x => <button key={x} onClick={() => touch({ cta: x })} className="chip">{x}</button>)}</div>
        </Sec>
        <Sec>
          <Label sub="Up to 3. Only say what's true.">Badges</Label>
          <div className="flex flex-wrap gap-2">{[...new Set([...BADGES, ...t.badges])].map(b => <button key={b} onClick={() => toggleBadge(b)} aria-pressed={t.badges.includes(b)} className="chip">{b}</button>)}</div>
          <form className="mt-2.5 flex gap-2" onSubmit={e => { e.preventDefault(); if (badge.trim()) { toggleBadge(badge.trim().slice(0, 22)); setBadge('') } }}>
            <input value={badge} onChange={e => setBadge(e.target.value)} maxLength={22} placeholder="Your own, like Since 2004" aria-label="custom badge" className="field flex-1 min-w-0 h-11 rounded-md px-3 text-ui outline-none" /><button className="btn btn-sm bg-accent text-white !h-11">Add</button></form>
        </Sec>
        <Sec>
          <Label>Tagline</Label>
          <input value={t.tagline} onChange={e => touch({ tagline: e.target.value.slice(0, 80) })} maxLength={80} placeholder="One line people remember" aria-label="tagline" className="field w-full h-12 rounded-md px-4 text-ui outline-none" />
        </Sec>
        <Sec>
          <Label sub="Round bubbles under your cover. Up to 5.">Highlights</Label>
          <div className="space-y-2">{t.highlights.map((h, i) => (
            <div key={i} className="flex items-center gap-2.5"><span className="w-11 h-11 rounded-full overflow-hidden shrink-0"><DishArt thumb iid={h.dish} /></span>
              <input value={h.label} maxLength={14} onChange={e => touch({ highlights: t.highlights.map((x, k) => (k === i ? { ...x, label: e.target.value } : x)) })} aria-label="highlight label" className="field flex-1 min-w-0 h-11 rounded-md px-3 text-ui outline-none" />
              <button aria-label="remove highlight" onClick={() => touch({ highlights: t.highlights.filter((_, k) => k !== i) })} className="w-10 h-10 grid place-items-center text-muted"><Trash2 size={16} /></button></div>))}</div>
          {t.highlights.length < 5 && <div className="mt-2.5"><DishPick r={r} value={null} onPick={d => touch({ highlights: [...t.highlights, { dish: d, label: r.menu.find(m => m.id === d)?.cat || 'New' }] })} testid="add-highlight" /></div>}
        </Sec>
      </>}

      <Sec>
        <Label sub="Who you are, in a few lines.">Our story</Label>
        <input value={cfg.story.title} onChange={e => save(c => ({ ...c, story: { ...c.story, title: e.target.value.slice(0, 40) } }))} maxLength={40} placeholder={`The people behind ${r.name}`} aria-label="story title" className="field w-full h-12 rounded-md px-4 text-ui font-semibold outline-none" />
        <textarea value={cfg.story.text} onChange={e => save(c => ({ ...c, story: { ...c.story, text: e.target.value.slice(0, 400) }, blocks: c.story.text ? c.blocks : c.blocks.map(b => (b.id === 'story' ? { ...b, on: true } : b)) }))} maxLength={400} rows={4} placeholder="How it started, what you're proud of" aria-label="story text" className="field mt-2 w-full rounded-md px-4 py-3 text-ui outline-none resize-none" data-testid="story-text" />
        <div className="mt-2 flex items-center gap-2">
          <input value={cfg.story.by} onChange={e => save(c => ({ ...c, story: { ...c.story, by: e.target.value.slice(0, 40) } }))} maxLength={40} placeholder="Signed, like Tony, owner" aria-label="story signed by" className="field flex-1 min-w-0 h-11 rounded-md px-3 text-ui outline-none" />
          <UploadBtn label={cfg.story.photo ? 'Photo' : 'Your photo'} onFile={f => readImage(f, 500).then(photo => save(c => ({ ...c, story: { ...c.story, photo } })))} />
        </div>
      </Sec>
    </div>)
}

const Switch = ({ on, onClick, label }) => <button role="switch" aria-checked={on} aria-label={label} onClick={onClick} className={`relative w-12 h-7 rounded-full shrink-0 mx-1 ${on ? 'bg-accent' : 'bg-surface'}`}><span className={`absolute top-1 w-5 h-5 rounded-full bg-white card-shadow transition-transform ${on ? 'translate-x-6' : 'translate-x-1'} left-0`} /></button>

// ---------------- Menu manager ----------------
function MenuTab({ r, cfg, save }) {
  const [open, setOpen] = useState(null)
  const [adding, setAdding] = useState(false)
  const cats = [...new Set(r.menu.map(m => m.cat))]
  const setItem = (id, patch) => save(c => {
    const added = c.menu.added.find(a => a.id === id)
    if (added) return { ...c, menu: { ...c.menu, added: c.menu.added.map(a => (a.id === id ? { ...a, ...patch } : a)) } }
    return { ...c, menu: { ...c.menu, items: { ...c.menu.items, [id]: { ...c.menu.items[id], ...patch } } } }
  })
  return (
    <div>
      <Sec cls="!mt-4">
        <div className="flex items-end justify-between gap-3"><Label sub="The swipe deck and feed use this menu.">Menu</Label><button onClick={() => setAdding(a => !a)} className="btn btn-sm bg-accent text-white mb-2.5 shrink-0" data-testid="add-dish"><Plus size={14} /> Add dish</button></div>
        {adding && <AddDish r={r} cats={cats} onDone={a => { if (a) save(c => ({ ...c, menu: { ...c.menu, added: [...c.menu.added, a] } })); setAdding(false) }} />}
        <ul className="tile !p-0 divide-y divide-line overflow-hidden" data-testid="menu-list">
          {r.menu.map(m => {
            const isOpen = open === m.id, special = cfg.special.itemId === m.id
            return (
              <li key={m.id} data-menu-row={m.id}>
                <button onClick={() => setOpen(isOpen ? null : m.id)} aria-expanded={isOpen} className="w-full flex items-center gap-3 px-3 py-2.5 text-left">
                  <span className={`w-12 h-12 rounded-sm overflow-hidden shrink-0 ${m.soldOut ? 'opacity-40' : ''}`}><DishArt thumb iid={m.id} /></span>
                  <span className="flex-1 min-w-0"><span className="block text-ui font-semibold truncate">{m.name}</span>
                    <span className="block text-cap text-muted truncate">${m.price}{m.soldOut ? ' · Sold out' : ''}{special ? ' · Today' : ''}{m.tags?.length ? ` · ${m.tags.join(', ')}` : ''}</span></span>
                  <ChevronDown size={18} className={`text-muted shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                </button>
                {isOpen && <ItemEditor m={m} special={special} cfg={cfg} save={save} setItem={setItem} />}
              </li>)
          })}
        </ul>
        <p className="text-mini text-muted mt-2">Dish clips come next. For now each dish uses a photo.</p>
      </Sec>
    </div>)
}

function ItemEditor({ m, special, cfg, save, setItem }) {
  const [price, setPrice] = useState(String(m.price))
  const commit = () => { const p = Math.round(Number(price) * 100) / 100; if (p > 0 && p !== m.price) setItem(m.id, { price: p }); else setPrice(String(m.price)) }
  return (
    <div className="px-3 pb-4 pt-1 space-y-3.5" data-testid="item-editor">
      <div className="flex items-center gap-3">
        <label className="text-cap text-muted w-14">Price</label>
        <div className="field flex items-center h-11 rounded-md px-3 w-28"><span className="text-muted">$</span><input value={price} inputMode="decimal" onChange={e => setPrice(e.target.value.replace(/[^0-9.]/g, '').slice(0, 6))} onBlur={commit} onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()} aria-label={`price of ${m.name}`} className="w-full bg-transparent outline-none text-ui font-semibold pl-1 tabular-nums" data-testid="price-input" /></div>
        <span className="flex-1" />
        <UploadBtn label="Photo" onFile={f => readImage(f, 720).then(photo => setItem(m.id, { photo }))} />
      </div>
      <div className="flex flex-wrap gap-1.5">{TAGS.map(t => { const on = (m.tags || []).includes(t); return <button key={t} onClick={() => setItem(m.id, { tags: on ? m.tags.filter(x => x !== t) : [...(m.tags || []), t] })} aria-pressed={on} className="chip !h-8">{t}</button> })}</div>
      <div className="flex items-center justify-between"><span className="text-ui font-semibold">Sold out</span><Switch on={!!m.soldOut} onClick={() => setItem(m.id, { soldOut: !m.soldOut })} label={`${m.name} sold out`} /></div>
      <div className="flex items-center justify-between"><span className="text-ui font-semibold">Today's special</span><Switch on={special} onClick={() => save(c => ({ ...c, special: { itemId: special ? null : m.id, note: special ? '' : c.special.note }, blocks: special ? c.blocks : c.blocks.map(b => (b.id === 'special' ? { ...b, on: true } : b)) }))} label={`${m.name} is today's special`} /></div>
      {special && <input value={cfg.special.note} onChange={e => save(c => ({ ...c, special: { ...c.special, note: e.target.value.slice(0, 60) } }))} maxLength={60} placeholder="Short note, like Only 20 made today" aria-label="special note" className="field w-full h-11 rounded-md px-3 text-ui outline-none" />}
    </div>)
}

function AddDish({ r, cats, onDone }) {
  const [f, setF] = useState({ name: '', price: '', cat: cats[0] || 'New', desc: '', photo: null })
  const ok = f.name.trim() && Number(f.price) > 0
  return (
    <form className="mb-3 tile space-y-2.5" data-testid="add-form" onSubmit={e => { e.preventDefault(); if (ok) onDone({ id: 'x' + Date.now().toString(36), name: f.name.trim(), price: Math.round(Number(f.price) * 100) / 100, cat: f.cat, desc: f.desc.trim(), photo: f.photo, tags: ['New'], soldOut: false }) }}>
      <div className="flex gap-2">
        <input value={f.name} onChange={e => setF({ ...f, name: e.target.value.slice(0, 40) })} placeholder="Dish name" aria-label="new dish name" className="field flex-1 min-w-0 h-11 rounded-md px-3 text-ui outline-none" />
        <div className="field flex items-center h-11 rounded-md px-3 w-24"><span className="text-muted">$</span><input value={f.price} inputMode="decimal" onChange={e => setF({ ...f, price: e.target.value.replace(/[^0-9.]/g, '').slice(0, 6) })} placeholder="0" aria-label="new dish price" className="w-full bg-transparent outline-none text-ui pl-1" /></div>
      </div>
      <input value={f.desc} onChange={e => setF({ ...f, desc: e.target.value.slice(0, 90) })} placeholder="What's in it" aria-label="new dish description" className="field w-full h-11 rounded-md px-3 text-ui outline-none" />
      <div className="flex gap-2 overflow-x-auto hide-scroll">{cats.map(c => <button type="button" key={c} onClick={() => setF({ ...f, cat: c })} aria-pressed={f.cat === c} className="chip">{c}</button>)}</div>
      <div className="flex items-center gap-2">
        {f.photo && <img src={f.photo} alt="" className="w-11 h-11 rounded-sm object-cover" />}
        <UploadBtn label={f.photo ? 'Change photo' : 'Add photo'} onFile={file => readImage(file, 720).then(photo => setF(x => ({ ...x, photo })))} />
        <span className="flex-1" />
        <button type="button" onClick={() => onDone(null)} className="btn-tertiary text-muted">Cancel</button>
        <button disabled={!ok} className="btn btn-sm bg-accent text-white disabled:opacity-40">Add</button>
      </div>
    </form>)
}
