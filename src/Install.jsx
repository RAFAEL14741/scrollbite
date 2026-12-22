// Install.jsx — putting ScrollBite on the Home Screen. Android can ask in one tap; iPhone needs the Share menu, so we
// show exactly where to tap. Offered quietly on You, and once after your first check-in or second visit. Never blocks anything.
import { useSyncExternalStore } from 'react'
import { useApp } from './store'
import { Icon, Button, Sheet, Logo } from './ui'

let prompt = null; const ears = new Set(), tell = () => ears.forEach(f => f())
if (typeof addEventListener === 'function') { addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; tell() }); addEventListener('appinstalled', () => { prompt = null; tell() }) }
const UA = typeof navigator === 'undefined' ? '' : navigator.userAgent
export const isIOS = /iP(hone|ad|od)/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1)
export const isApp = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches
const inside = /Instagram|FBAN|FBAV|TikTok|musical_ly|Snapchat|Line\//.test(UA) // another app's browser: it cannot add to the Home Screen
const hosted = import.meta.env.MODE !== 'production' // the single-file build has no Home Screen version
export const usePrompt = () => useSyncExternalStore(f => { ears.add(f); return () => ears.delete(f) }, () => prompt)
export const canInstall = p => hosted && !isApp() && (!!p || isIOS || /Android/.test(UA))

export function InstallRow({ className = '' }) {
  const { setSheet } = useApp(), p = usePrompt(); if (!canInstall(p)) return null
  return <button type="button" onClick={() => setSheet({ type: 'install' })} data-testid="install-row" className={`row-press w-[calc(100%-2.5rem)] min-h-[60px] rounded-lg bg-surface px-4 flex items-center gap-3 text-left ${className}`}><Logo size={30} /><span className="flex-1 text-ui font-bold">Put ScrollBite on your Home Screen</span><Icon.ChevronRight size={18} className="text-muted" /></button>
}
const Step = ({ n, children }) => <li className="flex items-start gap-3.5 py-2.5"><span className="w-7 h-7 rounded-full bg-gold text-on-gold text-[14px] font-extrabold grid place-items-center shrink-0">{n}</span><span className="text-ui leading-6">{children}</span></li>
const ShareGlyph = () => <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="inline -mt-1 mx-0.5 text-accent"><path d="M12 15V3M8 7l4-4 4 4M7 11H5v10h14V11h-2" /></svg>
export function InstallSheet({ onClose }) {
  const p = usePrompt(), { auth } = useApp()
  const go = async () => { p.prompt(); try { await p.userChoice } catch { /* closed */ } prompt = null; tell(); onClose() }
  return (
    <Sheet title="Put it on your Home Screen" onClose={onClose}>
      <p className="text-ui text-soft">It opens full screen, like your other apps.</p>
      {inside ? <p className="mt-4 text-ui">You are inside another app right now. Open this page in {isIOS ? 'Safari' : 'Chrome'} first, then come back to this step.</p>
        : p ? <Button full className="mt-5" onClick={go}>Add ScrollBite</Button>
        : isIOS ? <ol className="mt-3"><Step n={1}>Tap <ShareGlyph /> <b>Share</b>. It may be behind the three dots.</Step><Step n={2}>Scroll down and tap <b>Add to Home Screen</b>.</Step><Step n={3}>Tap <b>Add</b>, then open ScrollBite from its new icon.{auth === 'in' && ' It asks you to sign in once more there.'}</Step></ol>
        : <ol className="mt-3"><Step n={1}>Tap the three dots at the top of Chrome.</Step><Step n={2}>Tap <b>Add to Home screen</b>, then <b>Install</b>.</Step><Step n={3}>Open ScrollBite from its new icon.</Step></ol>}
      <button type="button" onClick={onClose} className="btn-tertiary w-full mt-2">{p ? 'Not now' : 'Done'}</button>
    </Sheet>)
}
