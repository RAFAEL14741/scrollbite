// The app's logic without its screens, for test/store.py: window.app = what useApp() gives right now, window.lib = the modules.
import { createRoot } from 'react-dom/client'
import { Provider, useApp } from '../../src/store.jsx'
import * as db from '../../src/db.js'
import * as demo from '../../src/demo.js'
import * as places from '../../src/places.js'
import * as feed from '../../src/feed.js'
import * as invite from '../../src/invite.js'
import * as router from '../../src/router.js'
import * as up from '../../src/uploads.js'
import * as media from '../../src/media.js'
window.lib = { db, demo, places, feed, invite, router, up, media }; window.toasts = []; window.checks = []
invite.catchInvite(); router.start()
function Probe() {
  const a = useApp(), t = a.toast, c = a.check; window.app = a
  if (t && window.toasts.at(-1) !== t) window.toasts.push(t); if (window.checks.at(-1) !== c.state) window.checks.push(c.state)
  return <p id="where" data-page={a.route.path}>{a.auth} {a.load.state} {a.route.path}</p>
}
createRoot(document.getElementById('root')).render(<Provider><Probe /></Provider>)
