import { useState } from 'react'
import { useApp } from '../store'
import { isDemo } from '../demo'
import { byDbId } from '../places'
import { mediaUrl, coverUrl } from '../feed'
import { Sheet, Icon, Face } from '../ui'
import { Row, Question } from '../quiet/parts'
import { takeDown } from '../quiet/removal'
import { useHide } from '../quiet/state'
import { Flag, Bin, Ban, Ask, Nope } from './parts'

// Hold a clip (or tap the three dots): only what the buttons beside it do not do already. From a grid it also plays here, with those buttons.
function ClipSheet({ sheet, onClose }) {
  const { uid, guest, feed, demo, say, setSheet, nav, openPlace, removeClip, setBlock, likes, toggleLike } = useApp(), hide = useHide(), made = isDemo(sheet.clip), c = (made ? [...demo.mine, ...demo.clips] : feed || []).find(x => x.id === sheet.clip.id) || sheet.clip, p = sheet.place || byDbId(c.place_id), own = made ? !!c.mine : !!uid && c.user_id === uid
  const [ask, setAsk] = useState(''), [busy, setBusy] = useState(false), [bad, setBad] = useState(false), who = c.author?.name
  const yes = async fn => { if (busy) return; setBusy(true); const ok = await fn(); setBusy(false); if (ok) onClose() }
  const nope = () => { hide(c.id); onClose(); say('Gone. You will not see it again.') }
  if (ask) return (
    <Sheet title={ask === 'del' ? 'Delete this clip?' : `Block ${who}?`} onClose={onClose}>
      {ask === 'del' ? <Question text={made ? 'It is only on this phone, so it is gone for good.' : 'It goes away for everyone, with its likes and comments. Nobody can bring it back.'} yes="Delete it" no="Keep it" busy={busy} onNo={() => setAsk('')} onYes={() => yes(() => removeClip(c))} />
        : <Question text="You will not see each other any more, not here and not in search. They are not told." yes={`Block ${who}`} no="Never mind" busy={busy} onNo={() => setAsk('')} onYes={() => yes(() => setBlock(c.author, true))} />}
    </Sheet>)
  const act = (Ic, label, n, onClick, on) => <button type="button" onClick={onClick} aria-label={label} className="q-act"><Ic size={25} on={on} />{n > 0 && <span className="tabular">{n}</span>}</button>
  return (
    <Sheet title={sheet.play ? p?.name || 'Clip' : c.dish || 'This clip'} onClose={onClose}>
      {sheet.play && <>
        <div className="q-clip">{coverUrl(c) && <img src={coverUrl(c)} alt={c.dish || ''} className="absolute inset-0 w-full h-full object-cover" />}{c.kind === 'video' && !bad && <video src={mediaUrl(c)} poster={coverUrl(c) || undefined} autoPlay loop playsInline muted ref={el => { if (el) { el.muted = false; el.play().catch(() => { el.muted = true; el.play().catch(() => {}) }) } }} onError={() => setBad(true)} className="absolute inset-0 w-full h-full object-cover" />}{bad && <p className="absolute inset-x-3 bottom-3 text-center text-cap font-semibold bg-ink text-white rounded-md p-2.5">This phone cannot play this clip.</p>}
          <div className="q-acts" data-over>{act(Icon.Heart, likes[c.id] ? 'Unlike' : 'Like', c.likes, () => toggleLike(c), !!likes[c.id])}{act(Icon.Chat, 'Comments', c.comments, () => setSheet({ type: 'comments', clip: c }))}{p && act(Icon.Share, 'Send to a friend', 0, () => setSheet({ type: 'share', place: p, clip: c }))}</div></div>
        {(c.dish || c.caption) && <div className="mt-4">{c.dish && <p className="human text-say2">{c.dish}</p>}{c.caption && <p className="mt-1 text-ui text-soft [overflow-wrap:anywhere]">{c.caption}</p>}</div>}
        {!c.anon && !(made && own) && <button type="button" onClick={() => nav(`/u/${c.author.username}`)} className="mt-3 min-h-11 flex items-center gap-3 text-ui font-bold"><Face p={c.author} size={32} />{c.as_shop && !own ? 'From the shop' : <>Filmed by {own ? 'you' : who}</>}</button>}
      </>}
      <div className={`-mx-[18px] ${sheet.play ? 'mt-3 border-t border-hair pt-2' : ''}`}>
        {sheet.play && p && <Row icon={Icon.Pin} title={`Open ${p.name}`} onClick={() => openPlace(p)} />}
        {made && <Row icon={Ask} title="About this demo" onClick={() => setSheet({ type: 'demo' })} />}
        {own ? <Row icon={Bin} title="Delete clip" danger plain onClick={() => setAsk('del')} /> : !made && <>
          <Row icon={Nope} title="Not my thing" sub="Hide it on this phone" plain onClick={nope} />
          <Row icon={Flag} title="Report clip" sub="Something is wrong with it" onClick={() => (guest ? takeDown(nav, c, p) : setSheet({ type: 'report', target: { clip_id: c.id }, what: 'clip', clip: c }))} />
          {!guest && <Row icon={Bin} title="I want this gone" sub="It shows me, or it is my work" onClick={() => takeDown(nav, c, p)} />}
          {!c.anon && !guest && <Row icon={Ban} title={`Block ${who}`} danger plain onClick={() => setAsk('block')} />}</>}
      </div>
    </Sheet>)
}
export default ClipSheet
