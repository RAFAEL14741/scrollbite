// My modules in a real browser, for test/data.browser.py: window.lib, and window.app = what useApp() and useNear() give right now.
import { createRoot } from 'react-dom/client'
import { Provider, useApp } from '../../src/store.jsx'
import { useNear } from '../../src/near.js'
import * as db from '../../src/db.js'
import * as places from '../../src/places.js'
import * as media from '../../src/media.js'
import * as shrink from '../../src/shrink.js'
import * as up from '../../src/uploads.js'
import * as account from '../../src/db/account.js'
import * as truth from '../../src/db/truth.js'
import * as guest from '../../src/db/guest.js'
import * as router from '../../src/router.js'
window.lib = { db, places, media, shrink, up, account, truth, guest }; router.start()
function Probe() { const a = useApp(); window.app = a; window.near = useNear(1000, true); return <p>{a.auth} {a.load.state}</p> }
createRoot(document.getElementById('root')).render(<Provider><Probe /></Provider>)
