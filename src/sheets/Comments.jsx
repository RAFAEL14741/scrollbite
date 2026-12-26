import { useEffect, useRef, useState } from 'react'
import { useApp } from '../store'
import * as db from '../db'
import { getThread } from '../db/friends'
import { forget, newComment, sendComment, unsent } from '../db/comments'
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
/** Comments, and answers one step in. Under a clip by somebody under 18 only their friends can write: the server decides, we say it kindly.
 *  Whoever filmed the clip can take any comment off it. */
function CommentsSheet({ sheet, onClose }) {
  const { uid, me, people, learnPeople, blocks, patch, setSheet, nav, oops } = useApp(), c = sheet.clip, demo = isDemo(c), src = from(c.id, db), p = byDbId(c.place_id), paused = usePaused() && !demo
  const [st, setSt] = useState({ s: 'busy', list: [] }), [txt, setTxt] = useState(''), [mine, setMine] = useState([]), [sure, ask] = useSure(), end = useRef(null), box = useRef(null), [no, setNo] = useState(''), [to, setTo] = useState(null), [open, setOpen] = useState({})
  const get = async () => { try { const l = await (demo ? src.getComments(c.id) : getThread(c.id)); await learnPeople(l.map(x => x.user_id)).catch(() => {}); setSt({ s: 'ok', list: l }); if (!demo && uid) { const w = unsent(uid, c.id, l.map(x => x.id)), has = new Set(l.map(x => x.id)); setMine(o => [...o.filter(x => !has.has(x.id)), ...w.filter(x => !o.some(y => y.id === x.id))]) } return l } catch { setSt(o => ({ s: o.list.length ? 'ok' : 'error', list: o.list })); return null } }
  useEffect(() => { get(); return demo ? onAnswer(x => { if (x.clip_id === c.id) get().then(() => end.current?.scrollIntoView({ block: 'nearest' })) }) : undefined }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const count = l => demo || patch('feed', f => f && f.map(x => (x.id === c.id ? { ...x, comments: l.length } : x)))
  const post = async (body, k, at = to) => { // at = the comment this answers
    const v = (body ?? txt).trim(); if (!v) { impact(); box.current?.focus(); return } const id = k || (demo ? Date.now() : newComment(v).id); buzz(6)
    if (!k) { setTxt(''); setTo(null) } setNo(''); setMine(l => (k ? l.map(x => (x.id === k ? { ...x, bad: false } : x)) : [...l, { id, body: v, at }])); if (at) setOpen(o => ({ ...o, [at.id]: true })); else setTimeout(() => end.current?.scrollIntoView({ block: 'nearest' }), 0)
    try { await (demo ? src.addComment(uid, c.id, v) : sendComment(uid, c.id, { id, body: v, at })); const l = await get(); if (l) { count(l); setMine(o => o.filter(x => x.id !== id)) } /* sent, but the list did not come: yours stays on screen */ if (!at) end.current?.scrollIntoView({ block: 'nearest' }) } catch (e) {
      if (e.code === '42501') { setMine(l => l.filter(x => x.id !== id)); setNo('Only friends can write under this clip.'); return } // filmed by someone under 18, or a server that says no
      setMine(l => l.map(x => (x.id === id ? { ...x, bad: true } : x))); oops(e, 'Your comment did not go through.')
    }
  }
  const del = async id => { const had = st.list; setSt(o => ({ ...o, list: o.list.filter(x => x.id !== id && x.parent_id !== id) })); try { await src.deleteComment(id); const l = await get(); if (l) count(l) } catch (e) { setSt({ s: 'ok', list: had }); oops(e, 'Could not delete that comment.') } }
  const reply = x => { setTo({ id: x.parent_id || x.id, name: x.user_id === uid ? 'yourself' : people[x.user_id]?.name || 'them' }); setNo(''); box.current?.focus() }
  const list = st.list.filter(x => !blocks[x.user_id]), have = new Set(list.map(x => x.id)), top = list.filter(x => !x.parent_id || !have.has(x.parent_id)), under = id => list.filter(x => x.parent_id === id)
  const own = x => x.mine || (!!uid && x.user_id === uid), n = list.length + mine.length, none = st.s === 'ok' && !n, film = !c.anon && c.author?.id, myClip = !demo && !!uid && c.user_id === uid, who = me || { id: 'you', name: 'You' }
  const One = ({ x, small }) => { const w = people[x.user_id], y = own(x), size = small ? 30 : 40; return (
    <div className="flex gap-3" data-testid="comment">{y ? <span className="shrink-0 w-11 h-11 -m-0.5 grid place-items-center"><Face p={who} size={size} /></span> : <button type="button" onClick={() => w && nav(`/u/${w.username}`)} aria-label={`Open ${w?.name || 'profile'}`} className="shrink-0 w-11 h-11 -m-0.5 grid place-items-center"><Face p={w} size={size} /></button>}
      <div className="flex-1 min-w-0"><p className="flex flex-wrap items-center gap-x-2 text-cap font-bold">{y ? 'You' : w?.name || 'A member'}{x.user_id === film && <span className="q-made">filmed it</span>}{isDemo(x) ? <DemoTag onClick={() => setSheet({ type: 'demo' })} /> : <span className="font-medium text-muted">{ago(Date.parse(x.created_at))}</span>}</p><p className="mt-0.5 text-body [overflow-wrap:anywhere]">{x.body}</p>
        {!demo && !paused && <button type="button" onClick={() => reply(x)} aria-label={`Answer ${y ? 'yourself' : w?.name || 'this comment'}`} className="h-11 -mt-1.5 -mb-3 pr-4 text-cap font-bold text-muted">Answer</button>}</div>
      {y || myClip ? <button type="button" onClick={() => ask(x.id, () => del(x.id))} className={`h-11 min-w-11 px-1 text-cap font-semibold shrink-0 ${sure === x.id ? 'text-danger' : 'text-muted'}`}>{sure === x.id ? 'Tap again' : 'Delete'}</button> : null}
      {!y && !isDemo(x) && <IconButton variant="plain" label="Report this comment" className="-mr-2 text-muted" onClick={() => setSheet({ type: 'report', target: { comment_id: x.id }, what: 'comment' })}><Icon.More size={18} /></IconButton>}</div>) }
  const Mine = x => <li key={x.id} ref={el => { if (el && !el.dataset.in) { el.dataset.in = '1'; rise(el, { y: 14, ms: 240 }) } }} className="flex gap-3"><span className="shrink-0 w-11 h-11 -m-0.5 grid place-items-center"><Face p={who} size={x.at ? 30 : 40} /></span><div className="flex-1 min-w-0"><p className="text-cap font-bold">You</p><p className={`mt-0.5 text-body [overflow-wrap:anywhere] ${x.bad ? 'text-muted' : ''}`}>{x.body}</p>{x.bad && <Button variant="text" onClick={() => post(x.body, x.id, x.at)}>Not sent. Try again</Button>}{x.bad && <Button variant="text" onClick={() => { forget(x.id); setMine(l => l.filter(y => y.id !== x.id)) }}>Delete</Button>}</div></li>
  return (
    <Sheet title={n ? `${n} ${n === 1 ? 'comment' : 'comments'}` : 'Comments'} onClose={onClose}>
      {(c.dish || p) && <div className="-mt-1 mb-5 flex items-center gap-3">{coverUrl(c) && <img src={coverUrl(c)} alt="" className="w-11 h-14 object-cover rounded-sm" />}<p className="min-w-0"><span className="block human text-say3 truncate">{c.dish || p.name}</span>{c.dish && p && <span className="block text-cap font-medium text-muted truncate">{p.name}</span>}</p></div>}
      {st.s === 'busy' && <div className="-mx-5"><RowBones n={3} /></div>}{st.s === 'error' && <Failed className="!px-0" text="Comments could not load." onRetry={get} />}
      {none && <div className="pb-6"><p className="human text-say">Ask what it<br />tastes like.</p></div>}
      <ul className="space-y-5 pb-5" data-testid="comments">
        {top.map(x => { const l = under(x.id), m = mine.filter(y => y.at?.id === x.id), all = open[x.id] || l.length < 3, show = all ? l : l.slice(0, 1); return <li key={x.id}>{One({ x })}
          {l.length + m.length > 0 && <ul className="mt-3 pl-11 space-y-3">{show.map(y => <li key={y.id}>{One({ x: y, small: true })}</li>)}{m.map(Mine)}{!all && <li><button type="button" className="h-11 text-cap font-bold underline underline-offset-4 decoration-2" onClick={() => setOpen(o => ({ ...o, [x.id]: true }))}>{l.length - 1} more answers</button></li>}</ul>}</li> })}
        {mine.filter(x => !x.at || !have.has(x.at.id)).map(Mine)}
      </ul><span ref={end} />
      {paused ? <p className="sticky bottom-0 -mx-5 px-5 pt-4 pb-1 bg-surface border-t border-hair text-ui font-semibold">Comments are paused for now. Looking around works.</p> : <form className="q-write" onSubmit={e => { e.preventDefault(); post() }}>
        {no && <p role="alert" className="px-5 pb-2.5 text-ui font-semibold text-danger">{no}</p>}
        {to && <p className="px-5 pb-1.5 -mt-2 flex items-center justify-between text-ui font-semibold"><span className="truncate">Answering {to.name}</span><IconButton variant="plain" label="Not an answer" className="-mr-2.5" onClick={() => setTo(null)}><Icon.Close size={18} /></IconButton></p>}
        {!txt && !no && !to && n < 3 && st.s === 'ok' && <div className="q-chips" role="group" aria-label="Quick ones">{ASK.map(a => <button key={a} type="button" className="chip" onClick={() => { setTxt(a); box.current?.focus() }}>{a}</button>)}</div>}
        <div className="px-5 flex items-center gap-3"><span className="shrink-0"><Face p={who} size={36} /></span><span className="field flex-1 min-w-0 !min-h-[52px] !rounded-[26px] flex items-center pl-4 pr-1.5"><input ref={box} value={txt} onChange={e => { setTxt(e.target.value); setNo('') }} maxLength={200} aria-label="Write a comment" placeholder={to ? 'Your answer' : 'Say something'} enterKeyHint="send" className="flex-1 min-w-0 h-12 bg-transparent outline-none" />
          <button type="submit" aria-label="Post comment" aria-disabled={!txt.trim()} data-on={txt.trim() ? '' : undefined} className="q-send"><Icon.Arrow size={20} className="-rotate-90" /></button></span></div></form>}
    </Sheet>)
}
export default CommentsSheet
