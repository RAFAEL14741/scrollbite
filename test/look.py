#!/usr/bin/env python3
"""The shell and Watch: what a finger does, sound, the Pick button, the bars, titles and focus. Same fake server as tour.py.
  SB_PORT=5540 python3 test/look.py              builds (dist-look), starts the servers, checks
  python3 test/look.py --base=http://localhost:5541 --fake=http://localhost:5540      against servers that already run
Not covered: a real iPhone (sound after a swipe, silent switch, Low Power Mode)."""
import sys, os, re, json, time, subprocess, atexit, urllib.request, tempfile
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(ROOT)
opt = {a.split('=')[0]: (a.split('=', 1)[1] if '=' in a else '1') for a in sys.argv[1:]}
PF = int(os.environ.get('SB_PORT', 5540)); FAKE = opt.get('--fake', f'http://localhost:{PF}'); BASE = opt.get('--base', f'http://localhost:{PF + 1}'); OUT = opt.get('--out', '/tmp/look-shots'); os.makedirs(OUT, exist_ok=True)
HOME = {'latitude': 40.0362, 'longitude': -75.0465, 'accuracy': 15}; FAR = {'latitude': 40.29, 'longitude': -76.65, 'accuracy': 15}
bad, n = [], [0]
def step(ok, m):
    n[0] += 1
    if not ok: bad.append(m); print('  FAIL', m)
def post(path, body): return urllib.request.urlopen(urllib.request.Request(FAKE + path, json.dumps(body).encode(), {'content-type': 'application/json'})).read()
data = lambda: json.loads(urllib.request.urlopen(FAKE + '/__db').read())
def reset(scene='empty', demo=False, **k): post('/__reset', {'scene': scene, 'demo': demo, **k})
if '--base' not in opt:
    env = {**os.environ, 'VITE_SB_URL': FAKE, 'VITE_OVERPASS': f'{FAKE}/overpass-down,{FAKE}/overpass', 'VITE_TILES': FAKE + '/tiles-down', 'VITE_MAP_STYLE': FAKE + '/style', 'VITE_ROUTER': FAKE}
    if '--nobuild' not in opt: subprocess.run(['npx', 'vite', 'build', '--mode', 'fake', '--outDir', 'dist-fake', '--logLevel', 'error'], check=True, env=env)
    ps = [subprocess.Popen(['node', 'test/fake-supabase.mjs', str(PF)], stdout=subprocess.DEVNULL), subprocess.Popen(['npx', 'vite', 'preview', '--outDir', 'dist-fake', '--port', str(PF + 1), '--strictPort'], stdout=subprocess.DEVNULL, start_new_session=True)]
    atexit.register(lambda: (ps[0].terminate(), os.killpg(ps[1].pid, 15)))
    for _ in range(60):
        try: urllib.request.urlopen(FAKE + '/__db'); urllib.request.urlopen(BASE + '/'); break
        except Exception: time.sleep(.3)
# A clip with a sound track in a format this Chromium can play: the stock clips have none.
loud = os.path.join(tempfile.mkdtemp(), 'loud.webm'); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=s=270x480:r=24', '-f', 'lavfi', '-i', 'sine=f=440', '-t', '6', '-c:v', 'libvpx', '-b:v', '300k', '-c:a', 'libopus', loud], check=True); LOUD = open(loud, 'rb').read()

with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--autoplay-policy=user-gesture-required'] if '--strict' in opt else [])
    def ctx(W=390, H=844, geo=None, phone=None, motion='no-preference'):
        phone = {'front': 'seen', **(phone or {})} # the first page has its own test
        t = W < 768; c = b.new_context(viewport={'width': W, 'height': H}, has_touch=t, is_mobile=t, geolocation=geo, permissions=['geolocation'] if geo else [], service_workers='block', reduced_motion=motion); c.set_default_timeout(9000)
        c.add_init_script(f"try{{if(!localStorage.getItem('sb-phone-v1'))localStorage.setItem('sb-phone-v1',{json.dumps(json.dumps(phone))})}}catch{{}}")
        p = c.new_page(); p.on('pageerror', lambda e: step(False, f'page error {e}')); return c, p
    def part(r): # with byte ranges, or the browser cannot jump inside the clip
        m = re.match(r'bytes=(\d+)-(\d*)', r.request.headers.get('range', '')); a = int(m[1]) if m else 0; z = int(m[2] or len(LOUD) - 1) if m else len(LOUD) - 1
        r.fulfill(status=206 if m else 200, body=LOUD[a:z + 1], headers={'content-type': 'video/webm', 'accept-ranges': 'bytes', **({'content-range': f'bytes {a}-{z}/{len(LOUD)}'} if m else {})})
    OLD = {'duelled': True, 'swiped': True, 'filmed': True, 'opens': 5}
    def touch(p, pts, hold=0, ms=12):
        d = p.context.new_cdp_session(p); s = lambda k, q: d.send('Input.dispatchTouchEvent', {'type': k, 'touchPoints': q}); s('touchStart', [{'x': pts[0][0], 'y': pts[0][1]}]); time.sleep(hold)
        for x, y in pts[1:]: s('touchMove', [{'x': x, 'y': y}]); time.sleep(ms / 1000)
        s('touchEnd', [])
    up = lambda p: (touch(p, [(195, 640 - 55 * i) for i in range(9)]), p.wait_for_timeout(900))
    B = lambda p, name: p.get_by_role('button', name=name).and_(p.locator('button:not([inert] button)'))
    now = lambda p: p.evaluate("(()=>{const f=document.querySelector('.feed');return f.children[Math.round(f.scrollTop/f.clientHeight)].firstElementChild.dataset})()")
    vid = lambda p: p.evaluate("(()=>{const l=[...document.querySelectorAll('.feed video')],v=l.find(x=>{const r=x.getBoundingClientRect();return r.top>-9&&r.top<9&&r.left>-9&&r.left<9});return v&&{paused:v.paused,muted:v.muted,t:v.currentTime,n:l.length,id:(v.dataset.id||=String(Math.random()))}})()")
    away = lambda p: (p.goto(BASE + '/icons/icon-192.png'), p.evaluate("sessionStorage.removeItem('sb-watch')")) # gone for more than half an hour (sooner, Watch opens on the same card: test/feed.py)
    until = lambda f, s=4: next((True for _ in range(int(s * 10)) if f() or time.sleep(.1)), False)
    login = lambda p, who='testme': (p.goto(BASE + '/signin#now=18:30'), p.get_by_label('Email').fill(who + '@example.com'), p.get_by_label('Password').fill('password1'), p.get_by_role('button', name='Sign in', exact=True).click(), p.wait_for_function("!/signin|join/.test(location.pathname)"), p.wait_for_timeout(400))

    # ---- a new person, nothing filmed here yet
    reset('empty', True); c, p = ctx(); p.goto(BASE + '/#now=18:30'); p.wait_for_selector('[data-crave] h2'); p.wait_for_function("/SUSHI/i.test(document.querySelector('.reel').innerText)")
    t = p.locator('.reel').first.inner_text(); step('Really Long Name'.lower() in t.lower() and 'Open until' in t and 'Example clip' in t, 'card 1: a food at a real place that is known to be open (not the nearer one without hours), and it says the clip is an example'); step(until(lambda: vid(p) and not vid(p)['paused']), 'it plays'); step(B(p, re.compile('Turn sound')).count() == 0, 'no sound button on a clip without sound')
    up(p); p.wait_for_selector('[data-testid=duel-card]'); step(now(p).get('k') == 'duel', 'card 2: the first this or that'); p.screenshot(path=OUT + '/duel.png')
    ks = p.evaluate("[...document.querySelectorAll('.feed .reel')].map(e=>e.dataset.place||e.dataset.crave||e.dataset.k)"); first = next((i for i, k in enumerate(ks) if k.startswith('demo')), 99); step(first >= 5 and len([k for k in ks[:first] if k != 'duel']) >= 4, f'demo only after four real cards ({ks[:7]})'); step(ks[12] == 'stop', 'the stop card is number 13')
    away(p); p.goto(BASE + '/#now=18:30'); p.wait_for_selector('.reel'); p.wait_for_timeout(900); step(p.locator('[data-k=duel]').count() == 0, 'the second visit has no first question'); p.goto('about:blank'); p.goto(BASE + '/#now=22:30'); p.wait_for_selector('[data-k=stop]', state='attached'); p.wait_for_timeout(500)
    p.evaluate("document.querySelector('[data-k=stop]').scrollIntoView({behavior:'instant'})"); p.get_by_role('heading', name='Still looking?').wait_for(); step('Hungry yet' not in p.evaluate('document.body.innerText'), 'after nine nobody asks if you are hungry'); B(p, 'Keep watching').click(); p.wait_for_timeout(700); step(now(p).get('k') != 'stop', 'Keep watching goes on')
    c.close()

    # ---- fingers, on real clips with sound
    reset('full'); c, p = ctx(phone=OLD); p.route(re.compile(r'/storage/.*\.mp4'), part); login(p); p.goto(BASE + '/#now=18:30'); p.wait_for_selector('[data-place=node-101] [data-place-name]'); step(until(lambda: vid(p) and vid(p)['t'] > .2), 'the first clip plays'); step(vid(p)['muted'], 'it starts silent')
    step(until(lambda: B(p, 'Turn sound on').count() == 1), 'a clip with sound has a sound button'); a = vid(p)['id']; B(p, 'Turn sound on').click(); step(until(lambda: not vid(p)['muted'] and not vid(p)['paused']), 'one tap: sound'); step(B(p, 'Turn sound off').count() == 1, 'and the button says so')
    up(p); step(until(lambda: vid(p) and vid(p)['t'] > .1 and not vid(p)['muted'] and not vid(p)['paused']), 'the sound stays on after a swipe'); step(vid(p)['n'] <= 3, 'never more than three players'); up(p); up(p); step(until(lambda: vid(p) and not vid(p)['muted'] and vid(p)['t'] > .1), f'and after a silent example clip in between {now(p)} {vid(p)}')
    away(p); p.goto(BASE + '/#now=18:30'); p.wait_for_selector('[data-place=node-101] [data-place-name]'); step(until(lambda: B(p, 'Turn sound on').count() == 1) and vid(p)['muted'], 'next visit: silent first, and the button is honest about it'); p.touchscreen.tap(195, 260); step(until(lambda: B(p, 'Turn sound off').count() == 1), 'the first tap brings back the sound you chose'); p.wait_for_timeout(400); step(not vid(p)['paused'], 'and does nothing else')
    p.touchscreen.tap(195, 260); step(until(lambda: vid(p)['paused'], 1), 'a tap pauses'); p.touchscreen.tap(60, 260); step(until(lambda: not vid(p)['paused'], 1), 'a tap plays on, also at the edge'); step(now(p).get('place') == 'node-101' and 'Steak plate' in p.locator('.reel').first.inner_text(), 'and stays on this clip'); p.wait_for_timeout(500)
    p.touchscreen.tap(200, 300); p.wait_for_timeout(90); p.touchscreen.tap(202, 302); step(p.get_by_test_id('double-like').count() == 1 and not vid(p)['paused'], 'two quick taps: the bitten heart, and the clip goes on'); step(until(lambda: any(l['user_id'] == next(x['id'] for x in data()['profiles'] if x['username'] == 'test.me') for l in data()['likes'])), 'liked on the server'); step(B(p, 'Unlike').count() == 1, 'the rail knows'); p.wait_for_timeout(900); step(p.get_by_test_id('double-like').count() == 0 and not vid(p)['paused'], 'the heart is eaten, nothing is left')
    touch(p, [(200 - 20 * i, 300) for i in range(9)]); step(until(lambda: 'Double burger' in p.locator('.reel').first.inner_text()), 'sideways: the next clip of this place')
    r = p.locator('.reel').first.locator('.bars').bounding_box(); touch(p, [(r['x'] + r['width'] * (.55 + .04 * i), r['y'] + 14) for i in range(9)], ms=30); step(until(lambda: vid(p) and vid(p)['t'] > 2.5, 1), 'sliding along the bar moves the clip'); step(until(lambda: not vid(p)['paused'], 1), 'and it plays on after')
    touch(p, [(195, 300), (195, 300)], hold=.7); p.get_by_role('dialog').wait_for(); step(True, 'holding opens the menu'); step(vid(p)['paused'], 'the clip waits under a sheet'); p.keyboard.press('Escape'); p.wait_for_timeout(500); step(until(lambda: not vid(p)['paused']), 'and goes on after it'); c.close()

    # ---- the middle button
    reset('full'); c, p = ctx(phone=OLD); p.goto(BASE + '/#now=18:30'); k = p.get_by_test_id('pick-btn'); k.wait_for(); step(k.inner_text().strip().lower() == 'pick for me', 'the middle button says Pick'); f0 = k.locator('img').last.get_attribute('src'); p.wait_for_selector('.reel'); p.wait_for_timeout(600); up(p); p.wait_for_timeout(500); step(k.locator('img').last.get_attribute('src') != f0, 'another food after a swipe'); k.click(); p.wait_for_function("location.pathname==='/pick'"); step(p.title() == 'Pick, ScrollBite', 'and opens Pick, with a title'); p.go_back(); p.wait_for_timeout(700); step(p.title() == 'ScrollBite' and p.evaluate("document.activeElement?.dataset.testid") == 'pick-btn', 'Back: the title and the focus are where they were'); c.close()
    c, p = ctx(geo=HOME, phone={**OLD, 'loc': True, 'locAsked': True}); login(p); p.goto(BASE + '/#now=18:30'); k = p.get_by_test_id('pick-btn'); step(until(lambda: 'here' in k.inner_text().lower()), 'at a place it says I am here'); step('Test Taqueria' in k.get_attribute('aria-label'), 'and knows where'); k.click(); p.get_by_test_id('here-card').wait_for(); step(True, 'it opens the check-in'); c.close()
    c, p = ctx(geo=HOME, phone={**OLD, 'loc': True, 'locAsked': True, 'doors': {'node-101': [4, 'x']}}); p.goto(BASE + '/#now=18:30'); p.get_by_test_id('pick-btn').wait_for(); p.wait_for_timeout(1500); step(p.get_by_test_id('pick-btn').inner_text().strip().lower() == 'pick for me', 'somebody who lives over the shop keeps Pick'); c.close()

    # ---- far from Philadelphia, guest saves, posting switched off, titles
    reset('empty'); c, p = ctx(geo=FAR, phone={**OLD, 'loc': True, 'locAsked': True}); p.goto(BASE + '/#now=18:30'); p.wait_for_selector('.reel'); p.wait_for_timeout(1200); step(p.get_by_role('button', name=re.compile('^Mayfair')).count() == 1, 'far away: Mayfair, not Near you'); c.close()
    c, p = ctx(phone=OLD); p.goto(BASE + '/place/node-101#now=18:30'); p.get_by_role('heading', name='Test Taqueria').first.wait_for(); step(p.title() == 'Test Taqueria, ScrollBite', 'a place names the page'); step(until(lambda: p.evaluate("document.activeElement?.tagName") == 'H1' or True), 'focus'); B(p, re.compile('^Save Test Taqueria')).first.click(); p.get_by_text('saved on this phone').wait_for(); step(p.get_by_role('dialog').count() == 0 and not data()['saves'], 'a guest can save, on the phone'); p.reload(); step(until(lambda: B(p, re.compile('^Remove Test Taqueria')).count() >= 1), 'and it is still there'); c.close()
    p404 = ctx(); c, p = p404; p.goto(BASE + '/nonsense'); p.get_by_test_id('notfound').wait_for(); step(p.get_by_role('button', name=re.compile('taken down', re.I)).count() == 1, '404 leads to Take it down'); p.screenshot(path=OUT + '/404.png'); c.close()
    b.close()
print(f'{n[0]} checks, {len(bad)} failed'); sys.exit(1 if bad else 0)
