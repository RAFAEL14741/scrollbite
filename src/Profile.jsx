// Profile.jsx — the You tab (owner: you builder). Ordering, Food Court and Wallet removed by foundation; not restyled yet.
// A plain list of places you have been (name, date). No totals, no stats grid.
import { useState } from 'react'
import { Bell, Pencil, Settings as Gear, Trash2 } from 'lucide-react'
import { useApp } from './store'
import { useActivityFeed } from './Activity'
import { Thumb, Avatar, Button, Icon, stamp } from './ui'
import { byId, item } from './api'

export default function Profile() {
  const { s, set, go, say, setSheet, reset, openPlace, removePost, nav } = useApp()
  const { unread } = useActivityFeed()
  const [sure, setSure] = useState(false), [editing, setEditing] = useState(false), [draft, setDraft] = useState('')
  const name = s.name.trim()
  const saveName = () => { set('name', draft.trim().slice(0, 30)); setEditing(false) }
  return (
    <div className="screen pb-10">
      <div className="px-4 pt-[max(12px,env(safe-area-inset-top))] flex justify-between items-center">
        <span className="display text-t3">You</span>
        <span className="flex gap-1">
          <button onClick={() => go('activity')} aria-label="Activity" className="icon-btn-flat relative"><Bell size={21} />{unread > 0 && <span className="absolute top-2 right-2 w-2.5 h-2.5 rounded-full bg-gold border-2 border-bg" />}</button>
          <button onClick={() => setSheet({ type: 'settings' })} aria-label="Settings" className="icon-btn-flat"><Gear size={21} /></button>
        </span>
      </div>
      <div className="px-5 mt-4 flex items-center gap-4">
        <Avatar name={name} color="#3A3631" size={64} />
        {editing ? (
          <form className="flex-1 flex gap-2" onSubmit={e => { e.preventDefault(); saveName() }}>
            <input autoFocus value={draft} onChange={e => setDraft(e.target.value)} maxLength={30} aria-label="your name" placeholder="Your name" className="field flex-1 min-w-0 rounded-md px-3 h-11 font-semibold outline-none" />
            <Button size="md" type="submit">Save</Button>
          </form>
        ) : (
          <button onClick={() => { setDraft(name); setEditing(true) }} className="min-h-11 flex items-center gap-2" aria-label="edit your name">
            {name ? <span className="display text-t3">{name}</span> : <span className="chip"><Pencil size={15} /> Add your name</span>}{name && <Pencil size={16} className="text-muted" />}
          </button>)}
      </div>
      <div className="flex gap-2 px-5 mt-4">
        <Button variant="outline" size="md" className="flex-1" icon={<Icon.Video size={18} />} onClick={() => nav('/create')}>Post a clip</Button>
        <Button variant="outline" size="md" className="flex-1" icon={<Icon.Share size={18} />} onClick={() => setSheet({ type: 'share', text: 'Share your ScrollBite profile' })}>Share</Button>
      </div>
      <Button variant="outline" size="md" className="mx-5 mt-2 w-[calc(100%-2.5rem)]" onClick={() => setSheet({ type: 'pick' })}>Pick for me</Button>

      <section className="mt-7">
        <h2 className="px-5 eyebrow">Places you've been</h2>
        {s.checkins.length === 0 ? <p className="px-5 mt-2 text-cap text-muted">Check in at a counter and the place shows up here.</p> : (
          <ul className="mt-2 divide-y divide-hair" data-testid="been-list">{s.checkins.map(c => (
            <li key={c.placeId + c.at}><button onClick={() => openPlace(c.placeId)} className="w-full flex items-center gap-3 px-5 py-2.5 text-left">
              <Thumb placeId={c.placeId} cls="w-12 h-12" round="rounded-md" />
              <span className="flex-1 min-w-0"><span className="block text-ui font-semibold truncate">{byId[c.placeId].name}</span><span className="block text-cap text-muted">{stamp(c.at)}</span></span>
              <Icon.ChevronRight size={18} className="text-muted" />
            </button></li>))}</ul>)}
      </section>

      <section className="mt-7 px-5">
        <h2 className="eyebrow mb-2">Your clips</h2>
        {s.posts.length === 0 ? <p className="text-cap text-muted">Nothing posted yet. You can post a clip after you check in somewhere.</p> : <ul className="divide-y divide-hair">{s.posts.map(f => { const r = byId[f.placeId], it = item(f.placeId, f.itemId); return (
          <li key={f.id} className="py-2 flex items-center gap-3"><Thumb placeId={f.placeId} itemId={f.itemId} cls="w-12 h-14" /><div className="flex-1 min-w-0"><div className="text-ui font-semibold truncate">{it.name}</div><div className="text-cap text-muted truncate">{r.name}{f.lost ? ' · video was not kept after reload' : ''}</div></div><button aria-label="delete clip" data-fx="trash" onClick={() => { removePost(f.id); say('Clip deleted') }} className="w-11 h-11 grid place-items-center text-muted"><Trash2 size={17} /></button></li>) })}</ul>}
      </section>

      <div className="mt-10 px-5 flex items-center justify-between gap-3 border-t border-hair pt-3">
        <span data-testid="sample-data" className="text-mini text-muted">Sample data: places, people and ratings are made up. Photos: Unsplash.</span>
        <button onClick={() => { if (sure) { reset(); setSure(false) } else { setSure(true); setTimeout(() => setSure(false), 3000) } }} className={`btn-tertiary shrink-0 ${sure ? '!text-gold' : ''}`}>{sure ? 'Tap again to reset' : 'Reset sample data'}</button>
      </div>
    </div>)
}
