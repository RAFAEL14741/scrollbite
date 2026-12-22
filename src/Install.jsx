// Install.jsx — putting ScrollBite on the Home Screen. Android can ask in one tap; iPhone needs the Share menu, so we
// show exactly where to tap. A row on You, and once by itself after your first real post (useInstallOnce).
import { useEffect, useSyncExternalStore } from 'react'
import { useApp } from './store'
import { Icon, Bite, Button, Sheet, Logo } from './ui'

let prompt = null; const ears = new Set(), tell = () => ears.forEach(f => f())
if (typeof addEventListener === 'function') { addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; tell() }); addEventListener('appinstalled', () => { prompt = null; tell() }) }
const UA = typeof navigator === 'undefined' ? '' : navigator.userAgent
export const isIOS = /iP(hone|ad|od)/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1)
export const isApp = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches
const inside = /Instagram|FBAN|FBAV|TikTok|musical_ly|Snapchat|Line\//.test(UA) // another app's browser: it cannot add to the Home Screen
const hosted = import.meta.env.MODE !== 'production' // the single-file build has no Home Screen version
export const usePrompt = () => useSyncExternalStore(f => { ears.add(f); return () => ears.delete(f) }, () => prompt)
export const canInstall = p => hosted && !isApp() && (!!p || isIOS || /Android/.test(UA))

/** Once, after your first real post: the only time this opens by itself. */
export function useInstallOnce() {
  const { phone, setP, sheet, setSheet, route } = useApp(), p = usePrompt(), due = phone.posted === 1 && !phone.install && canInstall(p) && !sheet && route.depth === 0
  useEffect(() => { if (!due) return undefined; const t = setTimeout(() => { setP('install', 1); setSheet({ type: 'install' }) }, 2600); return () => clearTimeout(t) }, [due]) // eslint-disable-line react-hooks/exhaustive-deps
}
export function InstallRow({ className = '' }) {
  const { setSheet } = useApp(), p = usePrompt(); if (!canInstall(p)) return null
  return <button type="button" onClick={() => setSheet({ type: 'install' })} data-testid="install-row" className={`row-press w-full min-h-[72px] px-5 flex items-center gap-4 text-left ${className}`}><span className="w-12 h-12 rounded-[13px] bg-[#FFB81C] grid place-items-center shrink-0"><Logo size={34} className="text-ink" /></span><span className="flex-1 text-t4 font-bold">Put ScrollBite on your Home Screen</span><Icon.ChevronRight size={18} className="text-muted" /></button>
}
const Step = ({ n, children }) => <li className="flex items-start gap-4 py-3"><span className="display text-[34px] leading-[30px] w-6 shrink-0 text-center">{n}</span><span className="text-body">{children}</span></li>
const ShareGlyph = () => <svg aria-hidden width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="inline -mt-1 mx-0.5"><path d="M12 15V3M8 7l4-4 4 4M7 11H5v10h14V11h-2" /></svg>
export function InstallSheet({ onClose }) {
  const p = usePrompt(), { auth } = useApp()
  const go = async () => { p.prompt(); try { await p.userChoice } catch { /* closed */ } prompt = null; tell(); onClose() }
  return (
    <Sheet title="Put it on your Home Screen" cut="burger_2" onClose={onClose}>
      <p className="human text-say2">Opens full screen, like your other apps.</p>
      {inside ? <p className="mt-4 text-body">You are inside another app right now. Open this page in {isIOS ? 'Safari' : 'Chrome'} first, then come back to this step.</p>
        : p ? <Bite className="mt-6" icon={<Icon.Plus />} onClick={go}>Add ScrollBite</Bite>
        : isIOS ? <ol className="mt-3 lines"><Step n={1}>Tap <ShareGlyph /> <b>Share</b>. It may be behind the three dots.</Step><Step n={2}>Scroll down and tap <b>Add to Home Screen</b>.</Step><Step n={3}>Tap <b>Add</b>, then open ScrollBite from its new icon.{auth === 'in' && ' It asks you to sign in once more there.'}</Step></ol>
        : <ol className="mt-3 lines"><Step n={1}>Tap the three dots at the top of Chrome.</Step><Step n={2}>Tap <b>Add to Home screen</b>, then <b>Install</b>.</Step><Step n={3}>Open ScrollBite from its new icon.</Step></ol>}
      <div className="mt-2 flex justify-center"><Button variant="text" className="px-6" onClick={onClose}>{p ? 'Not now' : 'Done'}</Button></div>
    </Sheet>)
}
