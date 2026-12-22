import { useState } from 'react'
import { useApp } from '../store'
import { isDemo } from '../demo'
import { byDbId } from '../places'
import { mediaUrl, coverUrl } from '../feed'
import { Sheet, Icon } from '../ui'
import { Flag, Bin, Ban, Ask, Row, useSure } from './parts'

// Hold a clip (or tap the three dots): what you can do with it. From a grid it also plays here.
function ClipSheet({ sheet, onClose }) {
  const { uid, feed, demo, setSheet, nav, openPlace, removeClip, setBlock, likes, toggleLike } = useApp(), made = isDemo(sheet.clip), c = (made ? [...demo.mine, ...demo.clips] : feed || []).find(x => x.id === sheet.clip.id) || sheet.clip, p = sheet.place || byDbId(c.place_id), own = made ? !!c.mine : !!uid && c.user_id === uid, [sure, ask] = useSure(), [bad, setBad] = useState(false)
  return (
    <Sheet title={p?.name || 'Clip'} onClose={onClose}>
      {sheet.play && <div className="relative mx-auto h-[min(50dvh,440px)] aspect-[9/14] max-w-full rounded-lg overflow-hidden bg-raised">{coverUrl(c) && <img src={coverUrl(c)} alt={c.dish || ''} className="absolute inset-0 w-full h-full object-cover" />}{c.kind === 'video' && !bad && <video src={mediaUrl(c)} poster={coverUrl(c) || undefined} autoPlay loop playsInline muted ref={el => { if (el) { el.muted = false; el.play().catch(() => { el.muted = true; el.play().catch(() => {}) }) } }} onError={() => setBad(true)} className="absolute inset-0 w-full h-full object-cover" />}{bad && <p className="absolute inset-x-3 bottom-3 text-center text-cap font-semibold bg-ink text-white rounded-md p-2.5">This phone cannot play this clip.</p>}</div>}
      {(c.dish || c.caption) && <div className={sheet.play ? 'mt-4' : ''}>{c.dish && <p className="human text-say2">{c.dish}</p>}{c.caption && <p className="mt-1 text-ui text-soft [overflow-wrap:anywhere]">{c.caption}</p>}</div>}
      <div className="mt-3 lines">
        <Row icon={x => <Icon.Heart {...x} on={!!likes[c.id]} />} onClick={() => toggleLike(c)}>{likes[c.id] ? 'Liked' : 'Like'}{c.likes > 0 ? `, ${c.likes}` : ''}</Row>
        <Row icon={Icon.Chat} onClick={() => setSheet({ type: 'comments', clip: c })}>Comments{c.comments > 0 ? `, ${c.comments}` : ''}</Row>
        {p && <Row icon={Icon.Share} onClick={() => setSheet({ type: 'share', place: p, clip: c })}>Send to a friend</Row>}
        {p && <Row icon={Icon.Pin} onClick={() => { onClose(); openPlace(p) }}>Open {p.name}</Row>}
        {!c.anon && !(made && own) && <Row icon={Icon.You} onClick={() => nav(`/u/${c.author.username}`)}>Filmed by {own ? 'you' : c.author.name}</Row>}
        {made && <Row icon={Ask} onClick={() => setSheet({ type: 'demo' })}>About this demo</Row>}
        {own ? <Row icon={Bin} danger onClick={() => ask('del', async () => { if (await removeClip(c)) onClose() })}>{sure === 'del' ? (made ? 'Tap again to delete it' : 'Tap again to delete it for everyone') : 'Delete clip'}</Row> : !made && <>
          <Row icon={Flag} onClick={() => setSheet({ type: 'report', target: { clip_id: c.id }, what: 'clip' })}>Report clip</Row>
          {!c.anon && <Row icon={Ban} danger onClick={() => ask('block', async () => { if (await setBlock(c.author, true)) onClose() })}>{sure === 'block' ? `Tap again to block ${c.author.name}` : `Block ${c.author.name}`}</Row>}</>}
      </div>
    </Sheet>)
}
export default ClipSheet
