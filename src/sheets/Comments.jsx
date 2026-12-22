import { useEffect, useRef, useState } from 'react'
import { useApp } from '../store'
import * as db from '../db'
import { isDemo, from, onAnswer } from '../demo'
import { coverUrl } from '../feed'
import { byDbId } from '../places'
import { buzz, impact } from '../fx'
import { rise } from '../Burger'
import { Sheet, Button, Icon, IconButton, Face, DemoTag, Failed, RowBones, ago } from '../ui'
import { usePaused } from '../quiet/state'
import { useSure } from './parts'

// What people really want to know about a plate. One tap puts it in the box, nothing is sent yet.
const ASK = ['How spicy is it?', 'Was it worth it?', 'What is that?', 'Going tonight.']
function CommentsSheet({ sheet, onClose }) {
  const { uid, me, people, learnPeople, blocks, patch, setSheet, nav, oops } = useApp(), c = sheet.clip, demo = isDemo(c), src = from(c.id, db), p = byDbId(c.place_id), paused = usePaused() && !demo
  const [st, setSt] = useState({ s: 'busy', list: [] }), [txt, setTxt] = useState(''), [mine, setMine] = useState([]), [sure, ask] = useSure(), end = useRef(null), box = useRef(null), [no, setNo] = useState('')
  const get = async () => { try { const l = await src.getComments(c.id); await learnPeople(l.map(x => x.user_id)).catch(() => {}); setSt({ s: 'ok', list: l }); return true } catch { setSt(o => ({ s: o.list.length ? 'ok' : 'error', list: o.list })); return false } }
  useEffect(() => { get(); return demo ? onAnswer(x => { if (x.clip_id === c.id) get().then(() => end.current?.scrollIntoView({ block: 'nearest' })) }) : undefined }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const bump = n => demo || patch('feed', l => l && l.map(x => (x.id === c.id ? { ...x, comments: Math.max(0, x.comments + n) } : x)))
  const post = async (body, k) => {
    const v = (body ?? txt).trim(); if (!v) { impact(); box.current?.focus(); return } const id = k || Date.now(); buzz(6)
    if (!k) setTxt(''); setNo(''); setMine(l => (k ? l.map(x => (x.id === k ? { ...x, bad: false } : x)) : [...l, { id, body: v }])); setTimeout(() => end.current?.scrollIntoView({ block: 'nearest' }), 0)
    try { await src.addComment(uid, c.id, v); bump(1); await get(); setMine(l => l.filter(x => x.id !== id)); end.current?.scrollIntoView({ block: 'nearest' }) } catch (e) {
      if (e.code === '42501') { setMine(l => l.filter(x => x.id !== id)); setNo('Only friends can write under this clip.'); return } // filmed by someone under 18, or a server that says no
      setMine(l => l.map(x => (x.id === id ? { ...x, bad: true } : x))); oops(e, 'Your comment did not go through.')
    }
  }
  const del = async id => { try { await src.deleteComment(id); bump(-1); get() } catch (e) { oops(e, 'Could not delete that comment.') } }
  const list = st.list.filter(x => !blocks[x.user_id]), own = x => x.mine || (!!uid && x.user_id === uid), n = list.length + mine.length, none = st.s === 'ok' && !n, film = !c.anon && c.author?.id
  const You = <Face p={me || { id: 'you', name: 'You' }} size={40} />
  return (
    <Sheet title={n ? `${n} ${n === 1 ? 'comment' : 'comments'}` : 'Comments'} onClose={onClose}>
      {(c.dish || p) && <div className="-mt-1 mb-5 flex items-center gap-3">{coverUrl(c) && <img src={coverUrl(c)} alt="" className="w-11 h-14 object-cover rounded-sm" />}<p className="min-w-0"><span className="block human text-say3 truncate">{c.dish || p.name}</span>{c.dish && p && <span className="block text-cap font-medium text-muted truncate">{p.name}</span>}</p></div>}
      {st.s === 'busy' && <div className="-mx-5"><RowBones n={3} /></div>}{st.s === 'error' && <Failed className="!px-0" text="Comments could not load." onRetry={get} />}
      {none && <div className="pb-6"><p className="human text-say">Ask what it<br />tastes like.</p></div>}
      <ul className="space-y-5 pb-5" data-testid="comments">
        {list.map(x => { const w = people[x.user_id], mineToo = own(x), tag = isDemo(x) && <DemoTag onClick={() => setSheet({ type: 'demo' })} />; return <li key={x.id} className="flex gap-3">{mineToo ? <span className="shrink-0 w-11 h-11 -m-0.5 grid place-items-center">{You}</span> : <button type="button" onClick={() => w && nav(`/u/${w.username}`)} aria-label={`Open ${w?.name || 'profile'}`} className="shrink-0 w-11 h-11 -m-0.5 grid place-items-center"><Face p={w} size={40} /></button>}<div className="flex-1 min-w-0"><p className="flex flex-wrap items-center gap-x-2 text-cap font-bold">{mineToo ? 'You' : w?.name || 'A member'}{x.user_id === film && <span className="q-made">filmed it</span>}{tag || <span className="font-medium text-muted">{ago(Date.parse(x.created_at))}</span>}</p><p className="mt-0.5 text-body [overflow-wrap:anywhere]">{x.body}</p></div>
          {mineToo ? <button type="button" onClick={() => ask(x.id, () => del(x.id))} className={`h-11 min-w-11 px-1 text-cap font-semibold shrink-0 ${sure === x.id ? 'text-danger' : 'text-muted'}`}>{sure === x.id ? 'Tap again' : 'Delete'}</button> : !isDemo(x) && <IconButton variant="plain" label="Report this comment" className="-mr-2 text-muted" onClick={() => setSheet({ type: 'report', target: { comment_id: x.id }, what: 'comment' })}><Icon.More size={18} /></IconButton>}</li> })}
        {mine.map(x => <li key={x.id} ref={el => { if (el && !el.dataset.in) { el.dataset.in = '1'; rise(el, { y: 14, ms: 240 }) } }} className="flex gap-3"><span className="shrink-0 w-11 h-11 -m-0.5 grid place-items-center">{You}</span><div className="flex-1 min-w-0"><p className="text-cap font-bold">You</p><p className={`mt-0.5 text-body [overflow-wrap:anywhere] ${x.bad ? 'text-muted' : ''}`}>{x.body}</p>{x.bad && <Button variant="text" onClick={() => post(x.body, x.id)}>Not sent. Try again</Button>}</div></li>)}
      </ul><span ref={end} />
      {paused ? <p className="sticky bottom-0 -mx-5 px-5 pt-4 pb-1 bg-surface border-t border-hair text-ui font-semibold">Comments are paused for now. Looking around works.</p> : <form className="q-write" onSubmit={e => { e.preventDefault(); post() }}>
        {no && <p role="alert" className="px-5 pb-2.5 text-ui font-semibold text-danger">{no}</p>}
        {!txt && !no && n < 3 && st.s === 'ok' && <div className="q-chips" role="group" aria-label="Quick ones">{ASK.map(a => <button key={a} type="button" className="chip" onClick={() => { setTxt(a); box.current?.focus() }}>{a}</button>)}</div>}
        <div className="px-5 flex items-center gap-3"><span className="shrink-0"><Face p={me || { id: 'you', name: 'You' }} size={36} /></span><span className="field flex-1 min-w-0 !min-h-[52px] !rounded-[26px] flex items-center pl-4 pr-1.5"><input ref={box} value={txt} onChange={e => { setTxt(e.target.value); setNo('') }} maxLength={200} aria-label="Write a comment" placeholder="Say something" enterKeyHint="send" className="flex-1 min-w-0 h-12 bg-transparent outline-none" />
          <button type="submit" aria-label="Post comment" aria-disabled={!txt.trim()} data-on={txt.trim() ? '' : undefined} className="q-send"><Icon.Arrow size={20} className="-rotate-90" /></button></span></div></form>}
    </Sheet>)
}
export default CommentsSheet
