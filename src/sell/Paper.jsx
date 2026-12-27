// Paper.jsx — one paper: a photo or a PDF, straight from the camera or the files. Big photos are made smaller (still easy to read),
// an iPhone's HEIC comes out as JPEG, and when the line drops the same file goes again with one tap.
import { useEffect, useRef, useState } from 'react'
import { addPaper, paperUrl } from '../db/sellers.js'
import { photoBlob } from '../media'
import { noNet } from '../db'
import { Button, Icon } from '../ui'
import { say } from './words'

const PDF_MB = 8, isPdf = f => f.type === 'application/pdf' || /\.pdf$/i.test(f.name || '')
async function ready(file) {
  if (isPdf(file)) { if (file.size > PDF_MB * 1048576) throw Object.assign(new Error(), { code: 'big' }); return file.type === 'application/pdf' ? file : new Blob([file], { type: 'application/pdf' }) }
  try { return await photoBlob(file, 2200) } catch { throw Object.assign(new Error(), { code: /hei[cf]/i.test(file.type + file.name) ? 'heic' : 'open' }) }
}
const words = e => ({
  big: 'That file is too big. Take a photo of the page instead.', type: 'That kind of file does not work. Pick a photo or a PDF.',
  heic: 'This phone cannot open that HEIC photo. Take a new one with the camera here, or save it as JPEG first.', open: 'That file could not be opened. Pick a photo or a PDF.', auth: say({ reason: 'signin' }),
}[e.code] || (noNet(e) ? 'No connection. The file was not sent.' : e.code ? say({ reason: e.code }) : 'The file did not go through.'))

export default function Paper({ uid, kind, label, had, onDone, onBusy, error }) {
  const input = useRef(null), last = useRef(null), here = useRef(true), [busy, setBusy] = useState(false), [pct, setPct] = useState(0), [bad, setBad] = useState(''), [retry, setRetry] = useState(false), [look, setLook] = useState(null)
  useEffect(() => { here.current = true; return () => { here.current = false } }, [])
  // What is already there, shown small: it opens for two minutes and only for them.
  const path = had?.path
  useEffect(() => { let on = true; if (path && !/\.pdf$/.test(path) && last.current?.path !== path) paperUrl(path).then(u => on && setLook({ url: u }), () => {}); return () => { on = false } }, [path])
  useEffect(() => () => { if (look?.own) URL.revokeObjectURL(look.url) }, [look])
  const send = async () => {
    const job = last.current; setBad(''); setRetry(false); setBusy(true); setPct(0); onBusy(true)
    try {
      job.blob ||= await ready(job.file)
      const p = await addPaper(uid, kind, job.blob, x => here.current && setPct(x)); job.path = p
      onDone({ kind, path: p, at: new Date().toISOString() })
      if (here.current) setLook(job.blob.type === 'application/pdf' ? null : { url: URL.createObjectURL(job.blob), own: true })
    } catch (e) { if (here.current) { setBad(words(e)); setRetry(!['big', 'type', 'heic', 'open'].includes(e.code)) } } finally { onBusy(false); if (here.current) setBusy(false) }
  }
  const pick = e => { const file = e.target.files?.[0]; e.target.value = ''; if (!file) return; last.current = { file }; send() }
  const pdf = had && /\.pdf$/.test(had.path), wrong = bad || error
  return (
    <div className="sell-paper" data-testid={'paper-' + kind} data-done={had && !busy ? '' : undefined}>
      <p className="eyebrow">Photo or PDF of {label}</p>
      <input ref={input} type="file" accept="image/*,application/pdf" className="hidden" onChange={pick} aria-label={'File: ' + label} />
      <div className="mt-2 flex items-center gap-3">
        <span className="sell-thumb" aria-hidden>{!busy && had && look?.url && !pdf ? <img src={look.url} alt="" /> : had && !busy ? <Icon.Check size={24} /> : <Icon.Camera size={26} />}</span>
        <span className="min-w-0 flex-1">
          {busy ? <span role="status" className="block text-ui font-semibold">Sending<span className="sell-bar" aria-hidden><i style={{ width: `${Math.max(6, pct * 100)}%` }} /></span></span>
            : <><span className="block text-ui font-semibold">{had ? (pdf ? 'PDF added' : 'Photo added') : 'Nothing yet'}</span>
              <Button size="md" variant="outline" className="mt-1.5" data-pick onClick={() => input.current.click()}>{had ? 'Change it' : 'Add it'}</Button></>}
        </span>
      </div>
      {wrong && !busy && <p role="alert" aria-invalid="true" className="mt-2 text-ui font-semibold text-danger">{wrong}</p>}
      {retry && !busy && <Button size="md" className="mt-2" onClick={send}>Try again</Button>}
      <p className="mt-2.5 text-cap font-medium text-soft">Only we can see this. Cover anything we didn&#8217;t ask for.</p>
    </div>)
}
