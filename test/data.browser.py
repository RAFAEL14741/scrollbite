#!/usr/bin/env python3
"""Our own places files, the wrong-map news and a clip on its way up, in Chromium with the real store.
  SB_PORT=5520 flock /tmp/browser.lock python3 test/data.browser.py"""
import os, sys, json, subprocess as sp, time, atexit, tempfile, urllib.request
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(ROOT); T = tempfile.mkdtemp(prefix='sb-data-')
PF = int(os.environ.get('SB_PORT', 5520)); PA = PF + 1; FAKE, BASE = f'http://localhost:{PF}', f'http://localhost:{PA}'; fails, n = [], [0]
def step(ok, m):
    n[0] += 1
    if not ok: fails.append(m); print('  FAIL', m)
def post(p, b): return urllib.request.urlopen(urllib.request.Request(FAKE + p, json.dumps(b).encode(), {'content-type': 'application/json'})).read()
def get(p): return json.loads(urllib.request.urlopen(FAKE + p).read())
pt = lambda i, a, b, **t: json.dumps({'type': 'Feature', 'id': f'n{i}', 'geometry': {'type': 'Point', 'coordinates': [-75.0465 + b, 40.0362 + a]}, 'properties': t})
open(f'{T}/x', 'w').write('\n'.join([pt(101, .0006, .0004, name='Test Taqueria', amenity='restaurant', cuisine='mexican', opening_hours='Mo-Su 00:00-24:00', phone='+1 215 555 0101', **{'diet:halal': 'yes'})] + [pt(500 + i, .001 * (i % 7), .001 * (i // 7), name=f'Fixture {i}', amenity='cafe') for i in range(20)]))
sp.run(['python3', 'scripts/places.py', f'{T}/x', f'--out={T}/pub/places', '--least=5', '--covers=39.8,-75.4,40.2,-74.9'], check=True)
sp.run(['ffmpeg', '-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=size=1080x1920:rate=30:duration=4', '-f', 'lavfi', '-i', 'sine=duration=4', '-c:v', 'libx264', '-preset', 'ultrafast', '-b:v', '16M', '-pix_fmt', 'yuv420p', '-c:a', 'aac', f'{T}/a.mov'], check=True)
sp.run(['npx', 'vite', 'build', '-c', 'test/data.page/vite.config.js', '--outDir', f'{T}/app'], check=True, env={**os.environ, 'PUB': f'{T}/pub', 'VITE_SB_URL': FAKE, 'VITE_OVERPASS': FAKE + '/overpass', 'VITE_TILES': FAKE + '/tiles-down', 'VITE_MAP_STYLE': FAKE + '/style', 'VITE_ROUTER': FAKE})
ps = [sp.Popen(['node', 'test/fake-supabase.mjs', str(PF)], stdout=sp.DEVNULL), sp.Popen(['npx', 'vite', 'preview', '-c', 'test/data.page/vite.config.js', '--outDir', f'{T}/app', '--port', str(PA), '--strictPort'], stdout=sp.DEVNULL, start_new_session=True)]
atexit.register(lambda: (ps[0].terminate(), os.killpg(ps[1].pid, 15))); time.sleep(2)
def outside(): return [r['url'] for r in get('/__log') if 'overpass' in r['url'] or 'tiles' in r['url']]
with sync_playwright() as p:
    b = p.chromium.launch(); errs = []
    def phone(at=None, block=None):
        c = b.new_context(geolocation=at, permissions=['geolocation'] if at else []); c.set_default_timeout(15000); pg = c.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
        if block: pg.route(block, lambda r: r.fulfill(status=404, body='no'))
        pg.goto(BASE); pg.wait_for_function("window.app && app.auth !== 'loading' && app.load.state === 'ok' && near.state !== 'busy'"); return pg
    post('/__reset', {'scene': 'full'}); pg = phone({'latitude': 40.0363, 'longitude': -75.0466, 'accuracy': 9}); step(pg.evaluate("near.state === 'ok' && near.rows.length") >= 21, 'near you from our own files'); pg.evaluate('app.findMe()'); pg.wait_for_timeout(900)
    step(pg.evaluate("lib.places.byKey('node-101').diet.join()") == 'halal', 'diet'); step(outside() == [], f'nobody else was asked: {outside()}'); step(not any('40.036' in r['url'] + r['body'] for r in get('/__log')), 'the position was sent to nobody')
    # two people say it is gone; a phone that is open hears it when it comes back
    other = phone(); other.evaluate("lib.db.signIn('testana@example.com','password1')"); other.wait_for_function('app.me'); step(other.evaluate("lib.truth.placeTell(lib.places.byKey('node-101'), 'gone').then(r => r.ok)"), 'Ana tells'); other.wait_for_timeout(200)
    step(other.evaluate("near.rows.some(r => r.place.key === 'node-101')") is False, 'gone for Ana at once')
    third = phone(); step(third.evaluate("near.rows.some(r => r.place.key === 'node-101')"), 'one person is not enough'); third.evaluate("lib.db.signIn('testbo@example.com','password1')"); third.wait_for_function('app.me'); third.evaluate("lib.truth.placeTell(lib.places.byKey('node-101'), 'gone')")
    pg.evaluate("lib.truth.loadNews().then(() => app.touch())"); pg.wait_for_timeout(300); step(pg.evaluate("!near.rows.some(r => r.place.key === 'node-101') && lib.places.byKey('node-101').gone"), 'gone for everybody'); fresh = phone(); step(fresh.evaluate("!near.rows.some(r => r.place.key === 'node-101')"), 'a new phone never shows it')
    # no files at all: exactly as before
    post('/__reset', {'scene': 'full'}); old = phone(block='**/places/**'); step(old.evaluate('near.state') == 'ok' and old.evaluate('near.rows.length') >= 5, 'without our files the others answer'); step(any('overpass' in u for u in outside()), 'Overpass was asked')
    # a real clip: made small, sent, on Watch. Then with the red switch
    post('/__reset', {'scene': 'full', 'flags': {'posting': False}}); pg = phone(); pg.evaluate("lib.db.signIn('testana@example.com','password1')"); pg.wait_for_function('app.me && app.mine.length'); pg.evaluate("document.body.insertAdjacentHTML('beforeend','<input type=file id=f>')"); pg.set_input_files('#f', f'{T}/a.mov')
    heads = []; pg.on('request', lambda r: '/object/clips/' in r.url and heads.append(r.headers.get('cache-control')))
    pg.evaluate("(async () => { const m = await lib.media.prepare(document.querySelector('#f').files[0]); await app.postClip(lib.places.byKey('node-101'), m, { dish: 'Test' }) })()"); pg.wait_for_function("lib.up.snapshot()[0]?.state === 'stuck'"); m = pg.evaluate('lib.up.snapshot()[0].msg'); step('Posting is paused' in m, m)
    f = get('/__db')['clips']; pg.evaluate('lib.db.sb.auth.getSession()'); post('/__owner', {}); own = phone(); own.evaluate("lib.db.signIn('testme@example.com','password1')"); own.wait_for_function('app.me'); own.evaluate("lib.account.ownerFlag('posting', true)"); pg.wait_for_timeout(200); pg.evaluate('lib.up.retry(lib.up.snapshot()[0].id)'); pg.wait_for_function('!lib.up.snapshot().length')
    step(len(get('/__db')['clips']) == len(f) + 1 and get('/__db')['clips'][-1]['media_path'].endswith('.mp4'), 'posted after all'); step(heads and all(h == 'max-age=86400' for h in heads), f'kept 24 hours: {heads}'); step(not errs, f'errors: {errs}'); b.close()
print(f'{n[0]} checks, {len(fails)} failed'); sys.exit(bool(fails))
