import { useEffect, useRef, useState } from 'react'
import { useApp } from '../store'
import * as db from '../db'
import { usernameProblem } from '../invite'
import { cleanUser } from '../Auth'
import { photoBlob } from '../media'
import { success } from '../fx'
import { Sheet, Bite, Field, Icon, Face } from '../ui'

function EditProfileSheet({ onClose }) {
  const { me, uid, patch, say, refresh } = useApp(), [name, setName] = useState(me?.name || ''), [user, setUser] = useState(me?.username || ''), [bad, setBad] = useState({}), [pic, setPic] = useState(null), [gone, setGone] = useState(false), [busy, setBusy] = useState(false), [err, setErr] = useState(''), file = useRef(null)
  useEffect(() => () => { if (pic) URL.revokeObjectURL(pic.url) }, [pic])
  if (!me) return null
  const pick = async e => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; try { const blob = await photoBlob(f, 480, true); setPic({ blob, url: URL.createObjectURL(blob) }); setGone(false); setErr('') } catch (x) { setErr(x.message) } }
  const save = async () => {
    if (busy) return; const u = user === me.username ? '' : usernameProblem(user); if (!name.trim() || u) { setBad({ name: !name.trim() && 'Add your name.', user: u }); return }
    setBusy(true); setErr('')
    try {
      const next = { name: name.trim(), username: user, photo_path: gone ? null : me.photo_path }
      if (pic) { next.photo_path = `${uid}/${crypto.randomUUID()}.jpg`; await db.uploadFile('avatars', next.photo_path, pic.blob, 'image/jpeg') }
      await db.updateMe(uid, next); if (me.photo_path && me.photo_path !== next.photo_path) db.removeFile('avatars', me.photo_path)
      patch('me', o => ({ ...o, ...next })); patch('people', o => ({ ...o, [uid]: { ...me, ...next } })); success(); say('Profile saved'); refresh(true); onClose()
    } catch (e) { if (e.code === '23505') setBad({ user: `@${user} is taken. Try another one.` }); else setErr(db.why(e, 'Your profile was not saved.')); setBusy(false) }
  }
  const shown = pic ? null : gone ? { ...me, photo_path: null } : me
  return (
    <Sheet title="Edit profile" onClose={onClose}>
      <div className="flex flex-col items-center"><button type="button" onClick={() => file.current.click()} className="relative rounded-full" aria-label="Choose a photo">{pic ? <img src={pic.url} alt="" className="w-24 h-24 rounded-full object-cover" /> : <Face p={shown} size={96} />}<span className="absolute -bottom-0.5 -right-0.5 w-9 h-9 rounded-full bg-ink text-white grid place-items-center ring-4 ring-surface"><Icon.Camera size={19} /></span></button><input ref={file} type="file" accept="image/*" className="hidden" onChange={pick} aria-label="Profile photo file" />{(pic || (me.photo_path && !gone)) && <button type="button" onClick={() => { setPic(null); setGone(true) }} className="btn-text mt-1">Remove photo</button>}</div>
      <div className="mt-5 space-y-4"><Field label="Name" value={name} onChange={e => { setName(e.target.value); setBad({}) }} error={bad.name} maxLength={30} autoComplete="name" /><Field label="Username" hint="Other members see this. Do not use your email." value={user} onChange={e => { setUser(cleanUser(e.target.value)); setBad({}) }} error={bad.user} autoCapitalize="none" autoCorrect="off" spellCheck={false} /></div>
      {err && <p role="alert" className="mt-4 text-ui font-semibold text-danger">{err}</p>}
      <Bite className="mt-6" busy={busy} icon={<Icon.Check />} onClick={save}>Save</Bite>
    </Sheet>)
}
export default EditProfileSheet
