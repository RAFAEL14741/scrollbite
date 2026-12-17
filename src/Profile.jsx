// Profile.jsx — the You tab (owner: you builder). A calm page, not a profile: name and area, a plain dated list of places
// you have been, friends and where-should-we-go polls, your clips, settings. No stats, no totals, no map that fills in.
import { useState } from 'react'
import { Bell, Settings as Gear } from 'lucide-react'
import { useApp } from './store'
import { useActivityFeed } from './Activity'
import { PollCard, livePolls } from './Polls'
import { myFriends, PersonRow, FindPeople } from './Friends'
import { Thumb, Avatar, Button, Icon, Section } from './ui'
import { byId, item } from './api'
import { radiusText } from './MapSheets'

const dateLong = ts => new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: new Date(ts).getFullYear() === new Date().getFullYear() ? undefined : 'numeric' })

export default function Profile() {
  const { s, set, go, say, setSheet, openPlace, removePost, nav } = useApp()
  const { unread } = useActivityFeed()
  const [editing, setEditing] = useState(false), [draft, setDraft] = useState('')
  const name = s.name.trim(), polls = livePolls(s), friends = myFriends(s)
  const saveName = () => { set('name', draft.trim().slice(0, 30)); setEditing(false) }
  return (
    <div className="screen pb-12">
      <div className="px-5 pt-[max(12px,env(safe-area-inset-top))] flex justify-between items-center">
        <h1 className="display text-t3">You</h1>
        <span className="flex gap-1 -mr-2">
          <button onClick={() => go('activity')} aria-label="Activity" className="icon-btn-flat relative"><Bell size={22} />{unread > 0 && <span className="absolute top-2.5 right-2.5 w-2.5 h-2.5 rounded-full bg-gold border-2 border-bg" />}</button>
          <button onClick={() => setSheet({ type: 'settings' })} aria-label="Settings" className="icon-btn-flat"><Gear size={22} /></button>
        </span>
      </div>

      <div className="px-5 mt-5 flex items-center gap-4">
        <Avatar name={name} color="#3A3631" size={64} />
        {editing ? (
          <form className="flex-1 flex gap-2 min-w-0" onSubmit={e => { e.preventDefault(); saveName() }}>
            <input autoFocus value={draft} onChange={e => setDraft(e.target.value)} maxLength={30} aria-label="your name" placeholder="Your name" className="field flex-1 min-w-0 rounded-md px-3 h-11 font-semibold outline-none" />
            <Button size="md" type="submit">Save</Button>
          </form>
        ) : (
          <div className="min-w-0 flex-1">
            <button onClick={() => { setDraft(name); setEditing(true) }} className="min-h-11 max-w-full flex items-center gap-2 text-left" aria-label="edit your name">
              {name ? <span className="display text-t3 truncate" style={{ fontStretch: '112%' }}>{name}</span> : <span className="chip">Add your name</span>}
            </button>
            <button onClick={() => setSheet({ type: 'settings' })} className="flex items-center gap-1.5 min-h-11 -mt-1.5 text-cap text-soft text-left"><Icon.Pin size={15} color="var(--color-muted)" /><span className="truncate">{s.hood} · {radiusText(s.radius)}</span></button>
          </div>)}
      </div>

      <div className="flex gap-2.5 px-5 mt-3">
        <Button variant="outline" size="md" className="flex-1" onClick={() => setSheet({ type: 'pick' })}>Pick for me</Button>
        <Button variant="outline" size="md" className="flex-1" icon={<Icon.Video size={18} />} onClick={() => nav('/create')}>Post a clip</Button>
      </div>

      <div className="min-[1024px]:grid min-[1024px]:grid-cols-2 min-[1024px]:grid-rows-[auto_1fr] min-[1024px]:gap-x-3 min-[1024px]:items-start">
      <section className="mt-9 min-[1024px]:col-start-1 min-[1024px]:row-start-1" aria-label="Places you've been">
        <Section title="Places you've been" />
        {s.checkins.length === 0 ? (
          <div className="mx-5 mt-3 rounded-lg bg-surface p-4" data-testid="been-empty">
            <p className="text-ui text-soft">Nothing here yet. When you check in at a counter, the shop shows up here with the date.</p>
            <Button variant="outline" size="md" className="mt-3" icon={<Icon.Map size={18} />} onClick={() => go('map')}>Find a place on the Map</Button>
          </div>) : (
          <ul className="mt-3 mx-5 rounded-lg bg-surface divide-y divide-hair" data-testid="been-list">{s.checkins.map(c => { const r = byId[c.placeId]; return (
            <li key={c.placeId + c.at}><button onClick={() => openPlace(c.placeId)} className="w-full flex items-center gap-3 px-3 py-2.5 text-left min-h-[68px]">
              <Thumb placeId={c.placeId} cls="w-12 h-12" round="rounded-md" />
              <span className="flex-1 min-w-0"><span className="block text-ui font-bold truncate">{r.name}</span><span className="block text-cap text-muted truncate">{r.street}</span></span>
              <span className="text-cap text-soft shrink-0 tabular">{dateLong(c.at)}</span>
              <Icon.ChevronRight size={16} color="var(--color-muted)" />
            </button></li>) })}</ul>)}
      </section>

      <section className="mt-9 min-[1024px]:col-start-2 min-[1024px]:row-start-1 min-[1024px]:row-span-2" aria-label="Friends">
        <Section title="Friends" sub="Where they check in shows on Watch and the Map." />
        {polls.length > 0 && <div className="mt-3 space-y-3">{polls.slice(0, 2).map(p => <PollCard key={p.id} poll={p} cls="mx-5" />)}</div>}
        {friends.length === 0 ? <p className="px-5 mt-3 text-cap text-muted">You are not following anyone yet. Find people below.</p> : (
          <ul className="mt-2" data-testid="friends-list">{friends.map(p => <PersonRow key={p.id} p={p} right={<Icon.ChevronRight size={16} color="var(--color-muted)" />} />)}</ul>)}
        <Button variant="outline" size="md" className="mx-5 mt-3 w-[calc(100%-2.5rem)]" onClick={() => setSheet({ type: 'poll' })}>Ask friends where to go</Button>
        <h3 className="eyebrow px-5 mt-7 mb-2">Find people</h3>
        <FindPeople />
      </section>

      <section className="mt-9 min-[1024px]:col-start-1 min-[1024px]:row-start-2" aria-label="Your clips">
        <Section title="Your clips" />
        {s.posts.length === 0 ? <p className="px-5 mt-2 text-cap text-muted">Nothing posted yet. After you check in at a place you can post a clip of what you had.</p> : (
          <ul className="mt-3 mx-5 rounded-lg bg-surface divide-y divide-hair">{s.posts.map(f => { const r = byId[f.placeId], it = item(f.placeId, f.itemId); return (
            <li key={f.id} className="pl-3 pr-1 py-2 flex items-center gap-3"><Thumb placeId={f.placeId} itemId={f.itemId} cls="w-12 h-14" round="rounded-md" /><div className="flex-1 min-w-0"><div className="text-ui font-semibold truncate">{it.name}</div><div className="text-cap text-muted truncate">{r.name}{f.lost ? ' · clip not kept after reload' : ''}</div></div><button aria-label={`delete clip of ${it.name}`} data-fx="trash" onClick={() => { removePost(f.id); say('Clip deleted') }} className="w-11 h-11 grid place-items-center text-muted"><Icon.Close size={17} /></button></li>) })}</ul>)}
      </section>

      </div>
      <button onClick={() => setSheet({ type: 'settings' })} className="mx-5 mt-9 w-[calc(100%-2.5rem)] min-h-12 rounded-lg bg-surface px-4 flex items-center justify-between text-ui font-semibold">Settings<Icon.ChevronRight size={16} color="var(--color-muted)" /></button>
      <p data-testid="sample-data" className="px-5 mt-4 text-mini text-muted">Prototype with sample places, people and ratings. Photos: Unsplash.</p>
    </div>)
}
