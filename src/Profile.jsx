// Profile.jsx — the You tab, Instagram / TikTok profile pattern: photo, name, @username, Edit profile + Share,
// then icon tabs: your clips as a 3-wide grid, Saved, and places you've been. No follower counts, no totals.
import { useState } from 'react'
import { Settings as Gear, Grid3x3, Bookmark, MapPinCheck, Plus } from 'lucide-react'
import { useApp } from './store'
import Saved from './Saved'
import DishArt from './DishArt'
import { Thumb, Avatar, Button, Icon } from './ui'
import { byId, item } from './api'

const dateLong = ts => new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: new Date(ts).getFullYear() === new Date().getFullYear() ? undefined : 'numeric' })
const TABS = [['clips', 'Your clips', Grid3x3], ['saved', 'Saved', Bookmark], ['been', "Places you've been", MapPinCheck]]

export default function Profile() {
  const { s, setSheet, openPlace, removePost, nav, say, go } = useApp()
  const [t, setT] = useState('clips')
  const name = s.name.trim()
  return (
    <div className="screen pb-14">
      <div className="px-5 pt-[max(12px,env(safe-area-inset-top))] h-14 flex justify-between items-center">
        <h1 className="display text-t3 truncate" style={{ fontStretch: '112%' }}>{s.handle ? '@' + s.handle : 'You'}</h1>
        <button onClick={() => setSheet({ type: 'settings' })} aria-label="Settings" className="icon-btn-flat -mr-2"><Gear size={23} /></button>
      </div>

      <div className="px-5 mt-3 flex items-center gap-4">
        <button type="button" onClick={() => setSheet({ type: 'editprofile' })} aria-label={s.photo ? 'Change your photo' : 'Add your photo'} className="relative shrink-0 rounded-full">
          <Avatar name={name || null} color="#3A3631" size={86} src={s.photo} />
          {!s.photo && <span className="absolute bottom-0 right-0 w-7 h-7 rounded-full bg-gold text-on-gold grid place-items-center ring-[3px] ring-bg"><Plus size={16} strokeWidth={3} /></span>}
        </button>
        <div className="min-w-0 flex-1">
          <div className="display text-t3 truncate" style={{ fontStretch: '112%' }}>{name || 'Your name'}</div>
          <div className="text-cap text-muted mt-0.5 truncate">{s.handle ? `@${s.handle} · ` : ''}{s.hood}</div>
        </div>
      </div>

      <div className="px-5 mt-4 grid grid-cols-2 gap-2">
        <Button size="md" variant="outline" onClick={() => setSheet({ type: 'editprofile' })} data-testid="edit-profile">Edit profile</Button>
        <Button size="md" variant="outline" onClick={() => setSheet({ type: 'invite' })}>Share profile</Button>
      </div>
      <div className="px-5 mt-2 grid grid-cols-2 gap-2">
        <Button size="md" icon={<Icon.Walk size={18} />} onClick={() => setSheet({ type: 'walk' })}>Walk tonight</Button>
        <Button size="md" variant="outline" onClick={() => setSheet({ type: 'pick' })}>Pick for me</Button>
      </div>

      {/* icon tabs, like Instagram's grid / saved / tagged */}
      <div className="mt-6 sticky top-0 z-10 bg-bg flex border-b border-hair" role="tablist" aria-label="Your profile">
        {TABS.map(([k, label, Ic]) => (
          <button key={k} role="tab" aria-selected={t === k} aria-label={label} onClick={() => setT(k)} className={`relative flex-1 h-12 grid place-items-center ${t === k ? 'text-ink' : 'text-muted'}`}>
            <Ic size={22} strokeWidth={t === k ? 2.4 : 1.8} />
            {t === k && <span aria-hidden className="absolute bottom-0 left-1/2 -translate-x-1/2 w-10 h-0.5 rounded-full bg-ink" />}
          </button>))}
      </div>

      <div key={t} className="fade-up">
        {t === 'clips' && <>
          <ul className="grid grid-cols-3 gap-0.5 min-[640px]:grid-cols-4" data-testid="your-clips">
            <li><button type="button" onClick={() => nav('/create')} className="w-full aspect-[9/16] bg-surface flex flex-col items-center justify-center gap-2 text-soft" aria-label="Post a clip"><span className="w-11 h-11 rounded-full bg-gold text-on-gold grid place-items-center"><Plus size={22} strokeWidth={2.6} /></span><span className="text-cap font-bold">Post a clip</span></button></li>
            {s.posts.map(f => { const it = item(f.placeId, f.itemId), r = byId[f.placeId]; return (
              <li key={f.id} className="relative">
                <button type="button" onClick={() => openPlace(f.placeId, { dish: f.itemId })} className="block w-full aspect-[9/16] relative overflow-hidden" aria-label={`Your clip of ${it.name} at ${r.name}`}>
                  {f.image && !f.lost ? <img src={f.image} alt="" className="absolute inset-0 w-full h-full object-cover" /> : <DishArt mini iid={f.itemId} />}
                  <span aria-hidden className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[rgb(12_11_10/.8)] to-transparent" />
                  <span className="absolute left-2 right-2 bottom-1.5 text-mini font-bold leading-tight line-clamp-2 text-left">{r.name}</span>
                </button>
                <button aria-label={`delete clip of ${it.name}`} onClick={() => { removePost(f.id); say('Clip deleted') }} className="absolute top-0 right-0 w-11 h-11 grid place-items-center"><span className="w-7 h-7 rounded-full bg-[rgb(18_17_16/.7)] grid place-items-center"><Icon.Close size={14} /></span></button>
              </li>) })}
          </ul>
          {s.posts.length === 0 && <p className="px-5 mt-4 text-cap text-muted">After you check in somewhere, post a clip of what you had. It shows up here, like your own little food page.</p>}
        </>}

        {t === 'saved' && <Saved embedded />}

        {t === 'been' && (s.checkins.length === 0 ? (
          <div className="mx-5 mt-4 rounded-lg bg-surface p-4" data-testid="been-empty">
            <p className="text-ui text-soft">Nothing here yet. When you check in at a counter, the shop shows up here with the date.</p>
            <Button variant="outline" size="md" className="mt-3" icon={<Icon.Discover size={18} />} onClick={() => go('discover')}>Find a place</Button>
          </div>) : (
          <ul className="mt-3 mx-5 rounded-lg bg-surface divide-y divide-hair" data-testid="been-list">{s.checkins.map(c => { const r = byId[c.placeId]; return (
            <li key={c.placeId + c.at}><button onClick={() => openPlace(c.placeId)} className="w-full flex items-center gap-3 px-3 py-2.5 text-left min-h-[68px]">
              <Thumb placeId={c.placeId} cls="w-12 h-12" round="rounded-md" />
              <span className="flex-1 min-w-0"><span className="block text-ui font-bold truncate">{r.name}</span><span className="block text-cap text-muted truncate">{r.street}</span></span>
              <span className="text-cap text-soft shrink-0 tabular">{dateLong(c.at)}</span>
              <Icon.ChevronRight size={16} color="var(--color-muted)" />
            </button></li>) })}</ul>))}
      </div>
      <p data-testid="sample-data" className="px-5 mt-6 text-mini text-muted">Prototype with sample places, people and ratings. Photos: Unsplash.</p>
    </div>)
}
