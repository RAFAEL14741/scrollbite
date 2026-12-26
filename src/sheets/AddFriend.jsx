import { useEffect, useState } from 'react'
import { useApp } from '../store'
import { shareUrl } from '../invite'
import { success } from '../fx'
import { useFind, Found } from '../Friends'
import { useTone, wear } from '../quiet/state'
import { Sheet, SearchField, Bite, Bone, Button, Failed, Icon } from '../ui'
import '../friends.css'

// Add a friend: they are beside you (they scan this), somewhere else (your link), or you know their username.
export default function AddFriend({ onClose }) {
  const { me, say, load, refresh } = useApp(), f = useFind(), [tone] = useTone(), url = me && shareUrl(`/u/${me.username}`), [qr, setQr] = useState('')
  useEffect(() => { if (url) import('qrcode').then(q => (q.default || q).toString(url, { type: 'svg', margin: 0, errorCorrectionLevel: 'M', color: { dark: '#22130C', light: '#0000' } })).then(setQr, () => {}) }, [url])
  const text = `Add me on ScrollBite, so we stop asking where to eat: ${url}`, send = async () => { try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); say('Copied. Paste it to a friend.') } success() } catch { /* closed */ } }
  return (
    <Sheet title="Add a friend" onClose={onClose}>
      <SearchField value={f.q} onChange={f.setQ} label="Their whole username" clearLabel="Clear" autoCapitalize="none" spellCheck={false} />
      {f.term ? <div className="-mx-5"><Found f={f} invite={url ? send : null} /></div> : !url && load.state === 'error' ? <Failed text="Your link could not load." onRetry={() => refresh()} /> : <>
        {!url ? <Bone className="mt-5 h-[320px] w-full !rounded-[28px]" /> : <div className="pp-card on-food mt-5" style={wear(tone)}><span className="pp-qr" role="img" aria-label="A code your friend can scan with their camera" dangerouslySetInnerHTML={{ __html: qr || '<svg viewBox="0 0 1 1"></svg>' }} /><p className="text-center"><span className="display text-t2 block">@{me?.username}</span><span className="human text-say3">Hold it up, they point their camera.</span></p></div>}
        <Bite className="mt-4" disabled={!url} icon={<Icon.Share />} onClick={send}>Send your link</Bite><Button variant="text" className="mt-1" disabled={!url} onClick={async () => { try { await navigator.clipboard.writeText(url); say('Link copied') } catch { say(url) } }}>Copy it</Button></>}
    </Sheet>)
}
