// useDraft.js — what an owner changed and nobody sees yet. Saved by itself: on the server (so another phone can go on), and on this phone while there is no signal.
// Two people at once: every part is saved on its own. Different parts both stay; the same part keeps the last one, and says so.
import { useCallback, useEffect, useRef, useState } from 'react'
import { builder, dropPhotos, keepPage, saveDraft, savePage } from '../db/shops'

const LOCAL = id => 'sb-draft-' + id, read = id => { try { return JSON.parse(localStorage.getItem(LOCAL(id)) || 'null') } catch { return null } }, write = (id, d) => { try { if (d) localStorage.setItem(LOCAL(id), JSON.stringify(d)); else localStorage.removeItem(LOCAL(id)) } catch { /* the server has it */ } }
export const LINKS = ['phone', 'website', 'instagram', 'book_url']
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null), clean = d => Object.fromEntries(Object.entries(d || {}).filter(([k, v]) => k[0] !== '_' && !/^blob:/.test(v)))
export function useDraft({ id, uid, name, say }) {
  const [st, setSt] = useState({ state: 'busy' }), now = useRef(null), [past, setPast] = useState([]), [save, setSave] = useState('ok'), dirty = useRef(new Set()), t = useRef(), synced = useRef(0), alive = useRef(true), stuck = useRef(false); now.current = st
  const put = next => { now.current = next; setSt(next) }, later = ms => { clearTimeout(t.current); t.current = setTimeout(push, ms) }
  const load = useCallback(async () => {
    try {
      let b = await builder(id); if (!b.page) { await savePage(id, {}); b = await builder(id) } // Rafael gets a page ready before it is handed over
      const mine = read(id), d = mine && (!b.draft || mine._at > (b.draft._at || 0)) ? { ...b.draft, ...mine } : b.draft || {}
      synced.current = Date.now(); put({ state: 'ok', page: b.page || {}, cut: b.cut || {}, waiting: b.waiting || [], draft: d }); if (mine) { Object.keys(clean(mine)).forEach(k => dirty.current.add(k)); push() }
    } catch (e) { setSt({ state: e.code === '42501' ? 'team' : 'error' }) }
  }, [id]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { alive.current = true; load(); return () => { alive.current = false; if (t.current) { clearTimeout(t.current); push() } } }, [load]) // eslint-disable-line react-hooks/exhaustive-deps
  // Look at what is on the server first when it has been a while, take over what somebody else changed, then save.
  async function sync() {
    const b = await builder(id), theirs = clean(b.draft), who = b.draft?._by && b.draft._by !== uid ? b.draft._who || 'Somebody' : null, cur = now.current; synced.current = Date.now()
    if (b.page?.updated_at !== cur.page?.updated_at || who) {
      const clash = who && [...dirty.current].some(k => k in theirs && !same(theirs[k], cur.draft[k]) && !same(theirs[k], cur.page[k])), news = Object.keys(theirs).some(k => !dirty.current.has(k) && !same(theirs[k], cur.draft[k]))
      const draft = { ...theirs, ...Object.fromEntries([...dirty.current].map(k => [k, cur.draft[k]])) }; now.current = { ...cur, page: b.page, cut: b.cut || {}, waiting: b.waiting || [], draft }; setSt(now.current)
      if (clash) say(`${who} changed this too. Yours is kept.`); else if (news) say(`${who} is working on this page too`)
    }
  }
  async function push() {
    clearTimeout(t.current); t.current = null; const d = now.current?.draft; if (!d) return
    setSave('busy'); const kept = { ...clean(d), _at: Date.now(), _by: uid, _who: name }; write(id, kept)
    try { if (Date.now() - synced.current > 5000) await sync() } catch { /* the save below says what is wrong */ }
    const sent = clean(now.current.draft), r = await saveDraft(id, { ...sent, _at: kept._at, _by: uid, _who: name }), cur = clean(now.current.draft)
    if (r.ok) [...dirty.current].forEach(k => same(cur[k], sent[k]) && dirty.current.delete(k)) // what was typed meanwhile is still to be saved
    stuck.current = !r.ok && !/^(network|server)$/.test(r.reason); if (!dirty.current.size) { write(id, null); setSave('ok'); return } if (!r.ok) setSave(r.reason === 'network' ? 'offline' : stuck.current ? 'stuck' : 'no')
    if (alive.current && !t.current && !stuck.current) later(r.ok ? 700 : 15000)
  }
  useEffect(() => { const f = () => dirty.current.size && push(), v = () => { if (document.hidden || now.current?.state !== 'ok') return; if (dirty.current.size && !stuck.current) { if (!t.current) push() } else sync().catch(() => {}) }, back = () => { if (!document.hidden) stuck.current = false; v() }; addEventListener('online', f); document.addEventListener('visibilitychange', back); const i = setInterval(v, 25000); return () => { removeEventListener('online', f); document.removeEventListener('visibilitychange', back); clearInterval(i) } }, []) // eslint-disable-line react-hooks/exhaustive-deps
  /** Change something. step = false: goes with the change before it (letters while typing). */
  const set = (patch, step = true) => { const o = now.current; if (step) setPast(l => [...l.slice(-30), o.draft]); Object.keys(patch).forEach(k => dirty.current.add(k)); now.current = { ...o, draft: { ...o.draft, ...patch } }; setSt(now.current); clearTimeout(t.current); t.current = setTimeout(push, 700) }
  const undo = () => { const l = past.at(-1); if (!l) return; const o = now.current; Object.keys({ ...o.draft, ...l }).forEach(k => dirty.current.add(k)); now.current = { ...o, draft: l }; setSt(now.current); setPast(p => p.slice(0, -1)); clearTimeout(t.current); t.current = setTimeout(push, 700) }
  const diff = s => Object.fromEntries(Object.entries(clean(s.draft)).filter(([k, v]) => !same(v, s.page?.[k]) && !(LINKS.includes(k) && s.waiting?.some(w => w.field === k && same(w.new, v))))), patch = diff(st), n = Object.keys(patch).length
  /** Everybody sees it. What is changed while it runs stays a draft. -> { ok, first, old, waiting } | { ok: false, say } */
  const publish = async () => {
    clearTimeout(t.current); t.current = null; const page = now.current.page || {}, was = clean(now.current.draft), sent = diff(now.current), r = await savePage(id, { ...sent, live: true }); if (!r.ok) { if (dirty.current.size && !t.current && alive.current) later(700); return r }
    const old = Object.fromEntries(Object.keys(sent).filter(k => !LINKS.includes(k) && k !== 'dish_path').map(k => [k, page[k] ?? null])); setPast([])
    const b = await builder(id).catch(() => null), o = now.current, left = Object.fromEntries(Object.entries(clean(o.draft)).filter(([k, v]) => !same(v, was[k]))); synced.current = Date.now()
    dirty.current = new Set(Object.keys(left)); clearTimeout(t.current); t.current = null; put({ ...o, page: r.value, draft: left, cut: b?.cut || o.cut, waiting: b?.waiting || o.waiting })
    if (!dirty.current.size) { write(id, null); setSave('ok') } else if (alive.current) later(700); else push()
    return { ok: true, first: !page.live, old, waiting: b?.waiting }
  }
  const takeBack = async old => { const r = await savePage(id, old); if (r.ok) { put({ ...now.current, page: r.value }); Object.keys(clean(now.current.draft)).forEach(k => dirty.current.add(k)); if (dirty.current.size && alive.current) later(700) } return r } // a save clears the draft on the server: what was changed since goes up again
  /** Dishes and special days are live at once: put the answer of the server on the page here too. */
  const fresh = async () => { const b = await builder(id).catch(() => null); if (b) { keepPage(id, b.page); setSt(o => ({ ...o, page: { ...b.page }, cut: b.cut || o.cut, waiting: b.waiting || [] })) } }
  return { ...st, set, undo, canUndo: past.length > 0, n, patch, publish, takeBack, fresh, reload: load, save, dropPhotos }
}
