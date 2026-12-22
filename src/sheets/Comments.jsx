import { useEffect, useRef, useState } from 'react'
import { useApp } from '../store'
import * as db from '../db'
import { isDemo, from, onAnswer } from '../demo'
import { buzz } from '../fx'
import { Sheet, Button, Icon, IconButton, Face, DemoTag, Failed, RowBones, ago } from '../ui'
import { useSure } from './parts'

function CommentsSheet({ sheet, onClose }) {
  const { uid, me, people, learnPeople, blocks, patch, setSheet, nav, oops } = useApp(), c = sheet.clip, demo = isDemo(c), src = from(c.id, db)
  const [st, setSt] = useState({ s: 'busy', list: [] }), [txt, setTxt] = useState(''), [mine, setMine] = useState([]), [sure, ask] = useSure(), end = useRef(null)
  const get = async () => { try { const l = await src.getComments(c.id); await learnPeople(l.map(x => x.user_id)).catch(() => {}); setSt({ s: 'ok', list: l }); return true } catch { setSt(o => ({ s: o.list.length ? 'ok' : 'error', list: o.list })); return false } }
  useEffect(() => { get(); return demo ? onAnswer(x => { if (x.clip_id === c.id) get().then(() => end.current?.scrollIntoView({ block: 'nearest' })) }) : undefined }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const bump = n => demo || patch('feed', l => l && l.map(x => (x.id === c.id ? { ...x, comments: Math.max(0, x.comments + n) } : x)))
  const post = async (body, k) => {
    const v = (body ?? txt).trim(); if (!v) return; const id = k || Date.now(); buzz(6)
    if (!k) setTxt(''); setMine(l => (k ? l.map(x => (x.id === k ? { ...x, bad: false } : x)) : [...l, { id, body: v }]))
    try { await src.addComment(uid, c.id, v); bump(1); await get(); setMine(l => l.filter(x => x.id !== id)); end.current?.scrollIntoView({ block: 'nearest' }) } catch (e) { setMine(l => l.map(x => (x.id === id ? { ...x, bad: true } : x))); oops(e, 'Your comment did not go through.') }
  }
  const del = async id => { try { await src.deleteComment(id); bump(-1); get() } catch (e) { oops(e, 'Could not delete that comment.') } }
  const list = st.list.filter(x => !blocks[x.user_id]), own = x => x.mine || (!!uid && x.user_id === uid)
  return (
    <Sheet title="Comments" onClose={onClose}>
      {st.s === 'busy' && <div className="-mx-5"><RowBones n={3} /></div>}{st.s === 'error' && <Failed className="!px-0" text="Comments could not load." onRetry={get} />}
      {st.s === 'ok' && !list.length && !mine.length && <p className="pt-3 pb-8 human text-say2 text-soft">Nobody has said anything yet.</p>}
      <ul className="space-y-5 pb-5" data-testid="comments">
        {list.map(x => { const w = people[x.user_id], mineToo = own(x), tag = isDemo(x) && <DemoTag onClick={() => setSheet({ type: 'demo' })} />; return <li key={x.id} className="flex gap-3">{mineToo ? <span className="shrink-0 w-11 h-11 -m-0.5 grid place-items-center"><Face p={me || { id: 'you', name: 'You' }} size={40} /></span> : <button type="button" onClick={() => w && nav(`/u/${w.username}`)} aria-label={`Open ${w?.name || 'profile'}`} className="shrink-0 w-11 h-11 -m-0.5 grid place-items-center"><Face p={w} size={40} /></button>}<div className="flex-1 min-w-0"><p className="flex items-center gap-2 text-cap font-bold">{mineToo ? 'You' : w?.name || 'Someone'}{tag || <span className="font-semibold text-muted">{ago(Date.parse(x.created_at))}</span>}</p><p className="mt-0.5 text-[16px] leading-[22px] [overflow-wrap:anywhere]">{x.body}</p></div>
          {mineToo ? <button type="button" onClick={() => ask(x.id, () => del(x.id))} className="h-11 min-w-11 px-1 text-cap font-semibold text-muted shrink-0">{sure === x.id ? 'Tap again' : 'Delete'}</button> : !isDemo(x) && <IconButton variant="plain" label="Report this comment" className="-mr-2 text-muted" onClick={() => setSheet({ type: 'report', target: { comment_id: x.id }, what: 'comment' })}><Icon.More size={18} /></IconButton>}</li> })}
        {mine.map(x => <li key={x.id} className="flex gap-3"><span className="w-10 shrink-0 opacity-50"><Face p={me || { id: 'you', name: 'You' }} size={40} /></span><div className="flex-1 min-w-0"><p className="text-[16px] leading-[22px] text-muted [overflow-wrap:anywhere]">{x.body}</p>{x.bad && <Button variant="text" onClick={() => post(x.body, x.id)}>Not sent. Try again</Button>}</div></li>)}
      </ul><span ref={end} />
      <form className="sticky bottom-0 -mx-5 px-5 pt-3 pb-1 bg-surface border-t border-hair flex items-center gap-2.5" onSubmit={e => { e.preventDefault(); post() }}>
        <input value={txt} onChange={e => setTxt(e.target.value)} maxLength={200} aria-label="Write a comment" placeholder="Say something" enterKeyHint="send" className="field flex-1 min-w-0 !min-h-[48px] px-4 outline-none" />
        <button type="submit" aria-disabled={!txt.trim()} aria-label="Post comment" className={`w-12 h-12 rounded-full grid place-items-center shrink-0 ${txt.trim() ? 'bg-ink text-white' : 'bg-raised text-muted'}`}><Icon.Arrow size={22} className="-rotate-90" /></button></form>
    </Sheet>)
}
export default CommentsSheet
