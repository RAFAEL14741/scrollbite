// Sheets.jsx — the list of bottom sheets. Open one with setSheet({ type, ...props }). Each sheet is its own file in sheets/.
import { useEffect } from 'react'
import { useApp } from './store'
import { DemoSheet } from './Demo'
import { InstallSheet, useInstallOnce } from './Install'
import { SafariSheet } from './quiet/Outside'
import { account, useKeepHidden } from './quiet/state'
import Area from './sheets/Area'
import Comments from './sheets/Comments'
import Clip from './sheets/Clip'
import Person from './sheets/Person'
import Report from './sheets/Report'
import Share from './sheets/Share'
import Review from './sheets/Review'
import Feedback from './sheets/Feedback'
import AddPlace from './sheets/AddPlace'
import PostPlace from './sheets/PostPlace'
import Gate from './sheets/Gate'
import Sure from './sheets/Sure'
import Born from './sheets/Born'
import Plate from './sheets/Plate'
import Skip from './sheets/Skip'
import { Later, Closed, AutoHere } from './sheets/Going'
import Maps from './sheets/Maps'
import Try from './sheets/Try'
import Ask from './sheets/Ask'
import Notify from './sheets/Notify'
import Checked from './sheets/Checked'

// Older doors to what are pages now.
const To = path => function Page_() { const { nav } = useApp(); useEffect(() => { nav(path) }, []); return null } // eslint-disable-line react-hooks/exhaustive-deps

const ALL = { settings: To('/settings'), editprofile: To('/edit'), area: Area, comments: Comments, clip: Clip, person: Person, report: Report, share: Share, review: Review, feedback: Feedback, addplace: AddPlace, postplace: PostPlace, gate: Gate, install: InstallSheet, demo: DemoSheet, safari: SafariSheet, sure: Sure, born: Born, plate: Plate, skip: Skip }
Object.assign(ALL, { later: Later, closed: Closed, autohere: AutoHere, maps: Maps }) // Going
Object.assign(ALL, Object.fromEntries(Object.entries(import.meta.glob('./sheets/Allergy.jsx', { eager: true, import: 'default' })).map(([, C]) => ['allergy', C]))) // Shop's, for any screen
Object.assign(ALL, { ask: Ask, notify: Notify, try: Try, checked: Checked })

/** Members from before we asked for a birthday are asked once, on a quiet tab and never over a clip. After that it waits in Settings, Privacy. */
function useBornOnce() {
  const { uid, me, phone, setP, sheet, setSheet, route, tab, tester } = useApp(), a = account.use(uid), due = !!me && !tester && a?.birthday === false && phone.bornAsk !== uid && !sheet && route.depth === 0 && tab !== 'watch'
  useEffect(() => { if (!due) return undefined; const t = setTimeout(() => { setP('bornAsk', uid); setSheet({ type: 'born' }) }, 1800); return () => clearTimeout(t) }, [due]) // eslint-disable-line react-hooks/exhaustive-deps
}
export default function Sheets() {
  const { sheet, setSheet } = useApp(); useInstallOnce(); useBornOnce(); useKeepHidden(); if (!sheet) return null; const C = ALL[sheet.type]
  return C ? <C key={sheet.type} sheet={sheet} onClose={() => setSheet(null)} /> : null
}
