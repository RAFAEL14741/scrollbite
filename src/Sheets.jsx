// Sheets.jsx — the list of bottom sheets. Open one with setSheet({ type, ...props }). Each sheet is its own file in sheets/.
import { useApp } from './store'
import { DemoSheet } from './Demo'
import { InstallSheet, useInstallOnce } from './Install'
import Area from './sheets/Area'
import Comments from './sheets/Comments'
import Clip from './sheets/Clip'
import Person from './sheets/Person'
import Report from './sheets/Report'
import Share from './sheets/Share'
import Review from './sheets/Review'
import EditProfile from './sheets/EditProfile'
import Settings from './sheets/Settings'
import Feedback from './sheets/Feedback'
import AddPlace from './sheets/AddPlace'
import PostPlace from './sheets/PostPlace'
import Gate from './sheets/Gate'

const ALL = { area: Area, comments: Comments, clip: Clip, person: Person, report: Report, share: Share, review: Review, editprofile: EditProfile, settings: Settings, feedback: Feedback, addplace: AddPlace, postplace: PostPlace, gate: Gate, install: InstallSheet, demo: DemoSheet }
export default function Sheets() {
  const { sheet, setSheet } = useApp(); useInstallOnce(); if (!sheet) return null; const C = ALL[sheet.type]
  return C ? <C key={sheet.type} sheet={sheet} onClose={() => setSheet(null)} /> : null
}
