#!/usr/bin/env python3
"""Being led there inside the app (Go.jsx, guide.js, way.js): a phone whose GPS we move along the route, off it, and to the door.
  SB_PORT=5760 python3 test/guide.py [--only=way,off,...] [--nobuild] [--out=DIR]     run it under: flock -o /tmp/browser.lock
The streets and the route server are made up here (a grid, answers in the shape of OSRM's manual). Not covered: the real route server, a real phone."""
import sys, os, re, json, math, time, subprocess, atexit, urllib.request
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(ROOT)
opt = {a.split('=')[0]: (a.split('=', 1)[1] if '=' in a else '1') for a in sys.argv[1:]}
PF = int(os.environ.get('SB_PORT', 5760)); FAKE, BASE = f'http://localhost:{PF}', f'http://localhost:{PF + 1}'; ONLY = opt.get('--only', '').split(',') if opt.get('--only') else None; OUT = opt.get('--out', '/tmp/r-maps-shots'); os.makedirs(OUT, exist_ok=True)
if '--nobuild' not in opt: subprocess.run(['npx', 'vite', 'build', '--mode', 'fake', '--logLevel', 'error'], check=True, env={**os.environ, 'VITE_SB_URL': FAKE, 'VITE_OVERPASS': f'{FAKE}/overpass-down,{FAKE}/overpass', 'VITE_TILES': FAKE + '/tiles-down', 'VITE_MAP_STYLE': FAKE + '/style', 'VITE_ROUTER': FAKE})
ps = [subprocess.Popen(['node', 'test/fake-supabase.mjs', str(PF)], stdout=subprocess.DEVNULL), subprocess.Popen(['npx', 'vite', 'preview', '--outDir', 'dist-fake', '--port', str(PF + 1), '--strictPort'], stdout=subprocess.DEVNULL, start_new_session=True)]
atexit.register(lambda: (ps[0].terminate(), os.killpg(ps[1].pid, 15)))
for _ in range(80):
    try: urllib.request.urlopen(FAKE + '/__db'); urllib.request.urlopen(BASE + '/'); break
    except Exception: time.sleep(.3)
bad, n = [], [0]
def step(ok, m):
    n[0] += 1
    if not ok: bad.append(m); print('  FAIL', m, flush=True)
def post(path, body): return urllib.request.urlopen(urllib.request.Request(FAKE + path, json.dumps(body).encode(), {'content-type': 'application/json'})).read()
data = lambda: json.loads(urllib.request.urlopen(FAKE + '/__db').read())
def until(f, ms=6000):
    t = time.time()
    while time.time() - t < ms / 1000:
        try:
            if f(): return True
        except Exception: pass
        time.sleep(.1)
    return False
# ---- a small town: streets every 150 m to the east, every 120 m to the north, the place on a corner of it. x, y = meters from the place
P = (40.0368, -75.0461); KY = 1 / 111195; KX = KY / math.cos(math.radians(P[0])); NS = ['Ditman Street', 'Torresdale Avenue', 'Glenloch Street', 'Frankford Avenue', 'Leonard Street', 'Rowland Avenue', 'Brous Avenue']; EW = ['Rhawn Street', 'Sheffield Avenue', 'Cottman Avenue', 'Magee Avenue', 'Unruh Avenue', 'Levick Street', 'Devereaux Avenue']
ll = lambda x, y: [P[1] + x * KX, P[0] + y * KY]; xy = lambda lng, lat: ((lng - P[1]) / KX, (lat - P[0]) / KY); at = lambda x, y, acc=10: {'latitude': ll(x, y)[1], 'longitude': ll(x, y)[0], 'accuracy': acc}
def answer(url):
    a, b = [xy(*map(float, q.split(','))) for q in re.search(r'/([-\d.,;]+)\?', url)[1].split(';')]; foot = 'foot' in url; col, row = round(a[0] / 150), min(-1, round(b[1] / 120) - 1) # to the nearest street, along it, right or left on the street before the place, and up to the door
    pts = [(col * 150, a[1], NS[(col + 3) % 7]), (col * 150, row * 120, EW[-row % 7]), (b[0], row * 120, NS[3]), (b[0], b[1], NS[3])]; pts = [p for i, p in enumerate(pts) if i == 0 or math.dist(p[:2], pts[i - 1][:2]) > 3]
    brg = lambda i: math.degrees(math.atan2(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1])) % 360; steps = []; v = 1.35 if foot else 8
    for i, p in enumerate(pts):
        end = i == len(pts) - 1; d = 0 if end else math.dist(p[:2], pts[i + 1][:2]); man = {'location': ll(*p[:2]), 'bearing_before': round(brg(i - 1)) if i else 0, 'bearing_after': 0 if end else round(brg(i))}
        turn = ((man['bearing_after'] - man['bearing_before'] + 180) % 360) - 180; man.update({'type': 'arrive', 'modifier': 'right'} if end else {'type': 'depart'} if not i else {'type': 'turn', 'modifier': 'straight' if abs(turn) < 20 else 'left' if turn < 0 else 'right'})
        steps.append({'name': p[2], 'distance': d, 'duration': d / v, 'mode': 'walking', 'maneuver': man, 'geometry': {'type': 'LineString', 'coordinates': [ll(*p[:2]), ll(*(p if end else pts[i + 1])[:2])]}})
    s = sum(x['duration'] for x in steps); return {'code': 'Ok', 'routes': [{'distance': sum(x['distance'] for x in steps), 'duration': s, 'geometry': {'type': 'LineString', 'coordinates': [ll(*p[:2]) for p in pts]}, 'legs': [{'steps': steps}]}]}
line = lambda a, b: {'type': 'Feature', 'properties': {}, 'geometry': {'type': 'LineString', 'coordinates': [ll(*a), ll(*b)]}}
box = lambda x, y, w, h: {'type': 'Feature', 'properties': {}, 'geometry': {'type': 'Polygon', 'coordinates': [[ll(x, y), ll(x + w, y), ll(x + w, y + h), ll(x, y + h), ll(x, y)]]}}
fc = lambda l: {'type': 'geojson', 'data': {'type': 'FeatureCollection', 'features': l}}
STYLE = {'version': 8, 'sources': {'s': fc([line((k * 150, -3000), (k * 150, 3000)) for k in range(-14, 15)] + [line((-2500, k * 120), (2500, k * 120)) for k in range(-24, 25)]), 'h': fc([box(i * 150 + 16 + j * 31, k * 120 + s, 24, 30) for i in range(-6, 6) for k in range(-12, 4) for j in range(4) for s in (16, 74)]), 'g': fc([box(-450 + 12, -480 + 12, 126, 96)])},
    'layers': [{'id': 'land', 'type': 'background', 'paint': {'background-color': '#FBF1DC'}}, {'id': 'g', 'type': 'fill', 'source': 'g', 'paint': {'fill-color': '#D6E5B4'}}, {'id': 'h', 'type': 'fill', 'source': 'h', 'minzoom': 14.5, 'paint': {'fill-color': '#F0DFBF'}}] + [{'id': i, 'type': 'line', 'source': 's', 'paint': {'line-color': c, 'line-width': ['interpolate', ['exponential', 1.5], ['zoom'], 13, w / 6, 17, w]}} for i, c, w in (('e', '#EBD8B4', 20), ('w', '#FFFFFF', 16))]}
MOCK = """(()=>{window.__lock={asked:0,held:0};Object.defineProperty(navigator,'wakeLock',{configurable:true,value:{request:async()=>{__lock.asked++;__lock.held++;const l={released:false,release:async()=>{if(!l.released){l.released=true;__lock.held--}}};window.__last=l;return l}}});
 const w=navigator.geolocation.watchPosition.bind(navigator.geolocation),c=navigator.geolocation.clearWatch.bind(navigator.geolocation);window.__watch=new Set();navigator.geolocation.watchPosition=(...a)=>{const i=w(...a);__watch.add(i);return i};navigator.geolocation.clearWatch=i=>{__watch.delete(i);c(i)};
 window.__hide=v=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>v});Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>v?'hidden':'visible'});if(v&&window.__last)__last.release();document.dispatchEvent(new Event('visibilitychange'))}})()"""
IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1'
class Phone:
    def __init__(s, b, geo=None, W=390, H=775, who='testme', ua=None, allow=True, motion='reduce', router='ok'):
        s.c = b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=2 if W < 700 else 1, has_touch=True, is_mobile=W < 900, geolocation=geo or at(-300, -600), permissions=['geolocation'] if allow else [], service_workers='block', reduced_motion=motion, **({'user_agent': ua} if ua else {})); s.c.set_default_timeout(9000); s.asked = []; s.router = router; s.out = []
        s.c.route(re.compile(r'/routed-(foot|car)/'), s.way); s.c.route(re.compile(r'/style$'), lambda r: r.fulfill(json=STYLE)); s.c.route(re.compile(r'https://(www\.google\.com|maps\.apple\.com|waze\.com)/'), lambda r: r.fulfill(body='maps')); s.c.add_init_script(MOCK)
        s.c.add_init_script("try{if(!localStorage.getItem('sb-phone-v1'))localStorage.setItem('sb-phone-v1'," + json.dumps(json.dumps({'duelled': True, 'swiped': True, 'filmed': True, 'opens': 5, 'loc': allow, 'locAsked': allow})) + ")}catch{}"); p = s.p = s.c.new_page(); p.on('pageerror', lambda e: 'dynamically imported' in str(e) or step(False, f'page error {e}')); s.xy = xy((geo or at(-300, -600))['longitude'], (geo or at(-300, -600))['latitude'])
        if who: p.goto(BASE + '/signin#now=18:30'); p.get_by_label('Email').fill(who + '@example.com'); p.get_by_label('Password').fill('password1'); p.get_by_role('button', name='Sign in', exact=True).click(); p.wait_for_function("!/signin/.test(location.pathname)"); p.wait_for_timeout(300)
    def way(s, r):
        s.asked.append((time.time(), r.request.url))
        if s.router == 'down': r.fulfill(status=503, body='busy')
        else: r.fulfill(json=answer(r.request.url), headers={'access-control-allow-origin': '*'})
    def open(s, path='/go/node-101', wait=1600): s.p.goto('about:blank'); s.p.goto(BASE + path + '#now=18:30'); s.p.get_by_test_id('go').wait_for(); s.p.wait_for_timeout(wait); return s
    def b(s, name, exact=False): return s.p.get_by_role('button', name=name, exact=exact)
    def go(s): s.b(re.compile('^(Start|Keep) (walking|driving)')).first.click(); s.p.locator('[data-testid=go][data-state=led]').wait_for(); s.p.wait_for_timeout(500); return s
    def to(s, x, y, by=18, wait=260):
        """Walk there in a straight line, one position every quarter of a second."""
        a = s.xy; k = max(1, math.ceil(math.dist(a, (x, y)) / by))
        for i in range(1, k + 1): s.c.set_geolocation(at(a[0] + (x - a[0]) * i / k, a[1] + (y - a[1]) * i / k)); s.p.wait_for_timeout(wait)
        s.xy = (x, y)
    def state(s): return s.p.get_by_test_id('go').get_attribute('data-state')
    def turn(s): return s.p.get_by_test_id('turn').inner_text().replace('\n', ' ').upper()
    def shot(s, name): s.p.wait_for_timeout(700); s.p.screenshot(path=f'{OUT}/{name}.png')
    def fits(s, what):
        """Nothing sideways, nothing on top of something else, every button on the screen and big enough."""
        r = s.p.evaluate("""()=>{const o=[],W=innerWidth,H=innerHeight,g=document.querySelector('[data-testid=go]');if(document.documentElement.scrollWidth>W+1)o.push('sideways');const t=document.querySelector('[data-testid=turn]')?.getBoundingClientRect(),f=document.querySelector('[data-testid=way-foot]')?.getBoundingClientRect();
          if(t&&f&&t.bottom>f.top&&t.right>f.left)o.push('the card lies on the sheet');if(t&&f&&f.left<t.right&&f.top-t.bottom<90)o.push('no map left: '+Math.round(f.top-t.bottom));[...g.querySelectorAll('button,a.btn')].forEach(e=>{const r=e.getBoundingClientRect();if(!r.width||e.closest('.maplibregl-map'))return;if(r.right>W+1||r.left<-1||r.bottom>H+1)o.push('off screen: '+e.textContent.slice(0,20));if(r.height<43.5||r.width<43.5)o.push('small: '+e.textContent.slice(0,20))});
          document.querySelectorAll('.way-card *').forEach(e=>{const r=e.getBoundingClientRect();if(t&&r.width>1&&!e.closest('.sr-only')&&(r.right>t.right+1||r.bottom>t.bottom+1))o.push('out of the card: '+e.textContent.slice(0,20))});document.querySelectorAll('.way-card *,.way-foot *').forEach(e=>{if(e.scrollWidth>e.clientWidth+2&&getComputedStyle(e).overflowX!=='visible'&&!e.matches('.sr-only,.truncate'))o.push('cut: '+e.textContent.slice(0,20))});return o}"""); step(not r, f'{what}: {r}')
def reset(**k): post('/__reset', {'scene': 'full', 'demo': False, **k})

def way(b):
    reset(); a = Phone(b).open(); p = a.p; step(a.state() == 'before' and a.b('Open in Maps').count() == 1, 'before: start here, another map beside it'); a.shot('1-start'); step(len(a.asked) == 2 and a.asked[1][0] - a.asked[0][0] > 1, f'the route server is asked once a second at most {[round(x[0] - a.asked[0][0], 2) for x in a.asked]}'); step(all(re.search(r'/-?\d+\.\d{3},\d+\.\d{3};', u) for _, u in a.asked), 'before Start it only learns about where you are')
    a.go(); step(len(a.c.pages) == 1, 'Start stays in the app'); step(until(lambda: 'TURN RIGHT ON' in a.turn()), f'the next turn in words: {a.turn()}'); step(p.evaluate('__lock.held') == 1, 'the screen is kept awake'); step(len(a.asked) == 2, 'the route on the screen is used, nobody is asked again'); step('LET' not in p.get_by_test_id('way-note').inner_text().upper(), 'the passenger line is for cars'); a.fits('390x775'); a.shot('2-led-start')
    mins = lambda: int(p.get_by_test_id('way-mins').inner_text()); m0 = mins(); t0 = a.turn(); a.to(-300, -300); step(until(lambda: mins() < m0) and a.turn() != t0, f'minutes and feet go down: {m0} {mins()}, {t0} / {a.turn()}'); step(p.locator('.sb-you[data-way]').count() == 1, 'your dot is an arrow'); a.shot('3-on-the-way')
    a.to(-300, -120); a.to(-150, -120); step(until(lambda: 'TURN LEFT ON' in a.turn()), f'after the corner the next one: {a.turn()}'); a.shot('4-second-street'); step(len(a.asked) == 2, 'on the line: no new questions')
    # the tab goes away and comes back; the page is thrown out and comes back
    w = p.evaluate('__watch.size'); p.evaluate('__hide(true)'); p.wait_for_timeout(200); step(w >= 1 and p.evaluate('__watch.size') == 0 and p.evaluate('__lock.held') == 0, 'hidden: no GPS, no lit screen'); p.evaluate('__hide(false)'); step(until(lambda: p.evaluate('__watch.size') >= 1 and p.evaluate('__lock.held') == 1), 'back: both again'); a.open(wait=1500); step(a.state() == 'led' and until(lambda: 'TURN LEFT' in a.turn() or 'RIGHT' in a.turn()), f'the phone threw the page out: it goes on by itself {a.state()} {a.p.evaluate("sessionStorage.getItem(`sb-way`)")}')
    # a finger on the map, then back to me
    p.mouse.move(200, 400); p.mouse.down(); p.mouse.move(120, 330, steps=6); p.mouse.up(); a.b('Back to me').wait_for(); a.b('Back to me').click(); step(until(lambda: a.b('Back to me').count() == 0), 'move the map yourself, and back to me')
    # a jump to the door, as phones do between houses
    a.c.set_geolocation(at(0, 0)); p.wait_for_timeout(500); a.c.set_geolocation(at(-140, -120)); a.xy = (-140, -120); p.wait_for_timeout(1200); step(a.state() == 'led', 'one wild jump to the door does not end it')
    a.to(0, -120); a.to(0, -45); step(p.get_by_test_id('go').get_by_role('button', name=re.compile('here, check in')).count() == 1 and a.state() == 'led', 'close by: check in is there already'); a.shot('5-last-steps'); a.to(0, -4); step(until(lambda: a.state() == 'door'), 'at the door it ends by itself'); step(until(lambda: re.search('you.re here', p.get_by_test_id('go').inner_text(), re.I)), "You're here"); p.wait_for_timeout(400); step(p.evaluate('__lock.held') == 0, 'the screen may sleep again'); a.shot('6-here')
    p.get_by_test_id('go').get_by_role('button', name=re.compile('here, check in')).click(); step(until(lambda: '/checkin/done/node-101' in p.evaluate('location.pathname')) and len(data()['checkins']) >= 1, 'and the check-in is one tap'); a.shot('6b-checked'); a.c.close()

def off(b):
    reset(); a = Phone(b).open(); p = a.p; a.go(); a.to(-300, -480); k = len(a.asked); a.to(-400, -480); step(until(lambda: len(a.asked) > k), 'another street: a new way is asked for'); step(re.search(r'/-?\d+\.\d{4},\d+\.\d{4};', a.asked[-1][1]), 'from where you really are, to about 10 m'); step(until(lambda: 'LEFT THE LINE' not in a.turn() and 'TURN' in a.turn()), f'and it leads on: {a.turn()}'); step(a.state() == 'led', 'without a tap'); a.shot('7-new-way')
    # no signal: it says so, the line stays, and it asks when the signal is back
    a.c.set_offline(True); a.to(-450, -300); a.to(-340, -280); step(until(lambda: 'LEFT THE LINE' in a.turn() and 'NO SIGNAL' in a.turn()), f'off the line without a signal: {a.turn()}'); a.shot('8-off-no-signal'); k = len(a.asked); a.c.set_offline(False); p.evaluate("dispatchEvent(new Event('online'))"); step(until(lambda: len(a.asked) > k and 'LEFT THE LINE' not in a.turn()), 'the signal is back: a new way')
    s = [x[0] for x in a.asked]; step(all(y - x > 1 for x, y in zip(s, s[1:])), 'never two questions in one second'); a.b('Stop', True).click(); step(a.state() == 'going' and a.b('Keep walking').count() == 1, 'Stop: the trip stays'); a.shot('9-stopped'); step(p.evaluate('__lock.held') == 0, 'and the screen may sleep'); a.open(wait=900); step(a.state() == 'going', 'stopped stays stopped'); a.c.close()
    # the server does not answer: the direction, honestly
    a = Phone(b, router='down').open(); a.go(); step(until(lambda: 'HEAD THIS WAY' in a.turn() and 'STRAIGHT LINE' in a.turn()), f'no route server: {a.turn()}'); a.shot('10-no-route'); step(len(a.asked) < 5, f'and it is not hammered: {len(a.asked)}'); a.c.close()
    # a phone that is not sure
    a = Phone(b).open(); a.go(); a.c.set_geolocation(at(-300, -590, 900)); step(until(lambda: 'NOT SURE WHERE YOU ARE' in a.turn(), 20000), f'no good position for a while: {a.turn()}'); a.c.close()

def maps(b):
    reset(); a = Phone(b, who=None).open(); p = a.p; a.b('Open in Maps').click(); d = p.get_by_role('dialog'); d.wait_for(); p.wait_for_timeout(500); L = lambda: {x.inner_text().split('\n')[0]: x.get_attribute('href') for x in d.get_by_role('link').all()}; l = L(); step(list(l) == ['Google Maps', 'Waze'] or [k.upper()[:4] for k in l] == ['GOOG', 'WAZE'], f'no iPhone: Google and Waze {list(l)}'); a.shot('11-choice-android')
    q = list(l.values()); step('api=1&destination=40.03' in q[0] and 'travelmode=walking' in q[0], q[0]); step(q[1].startswith('https://waze.com/ul?ll=40.03') and q[1].endswith('&navigate=yes'), q[1])
    with a.c.expect_page() as pop: d.get_by_role('link', name=re.compile('Waze')).click()
    step('waze.com/ul' in pop.value.url, 'opens it'); pop.value.close(); p.wait_for_timeout(600); step(a.state() == 'going' and d.count() == 0, 'and the trip has begun'); step(a.b('Keep driving').count() == 1, 'Waze drives: so does the trip'); a.b('Open in Maps').click(); d.wait_for(); p.wait_for_timeout(400); step(d.locator('.bite').inner_text().upper().startswith('WAZE'), 'the last choice comes first'); a.c.close()
    a = Phone(b, who=None, ua=IPHONE).open(); a.go(); a.b('Open in Maps').click(); d = a.p.get_by_role('dialog'); d.wait_for(); l = {x.inner_text().split('\n')[0].upper(): x.get_attribute('href') for x in d.get_by_role('link').all()}; step(list(l)[0] == 'APPLE MAPS' and len(l) == 3 and l['APPLE MAPS'].startswith('https://maps.apple.com/directions?destination=40.03') and l['APPLE MAPS'].endswith('mode=walking'), f'iPhone: three, its own first {l}'); a.shot('12-choice-iphone')
    with a.c.expect_page() as pop: d.get_by_role('link', name='Apple Maps').click()
    pop.value.close(); a.p.wait_for_timeout(600); step(a.state() == 'going' and a.p.evaluate('__lock.held') == 0, 'the other map leads now, ours stops'); a.c.close()

def loc(b):
    reset(); a = Phone(b, who=None, allow=False).open(); p = a.p; a.b(re.compile('^Start walking')).click(); n_ = p.get_by_test_id('need-loc'); n_.wait_for(); step(n_.get_attribute('data-why') == 'ask' and a.b('Open in Maps').count() == 1, 'asked once, in words, with the way out beside it'); a.shot('13-ask'); a.b('Use my location').click(); step(until(lambda: n_.get_attribute('data-why') == 'denied') and n_.locator('li').count() == 2, 'refused: how to turn it on'); a.shot('14-denied'); a.b('Open in Maps').click(); p.get_by_role('dialog').wait_for(); a.c.close()
    a = Phone(b, who=None, allow=False).open(); a.c.grant_permissions(['geolocation']); a.b(re.compile('^Start walking')).click(); a.b('Use my location').click(); step(until(lambda: a.state() == 'led'), 'allowed: it leads at once'); a.c.close()
    a = Phone(b, who=None, allow=False, ua=IPHONE + ' Instagram 410.0.0.0').open(); a.b(re.compile('^Start walking')).click(); step('Instagram sometimes blocks this' in a.p.get_by_test_id('need-loc').inner_text(), 'inside Instagram: said before'); a.b('Use my location').click(); step(until(lambda: 'INSTAGRAM BLOCKS' in a.p.get_by_test_id('need-loc').inner_text().upper()) and 'Safari' in a.p.get_by_test_id('need-loc').inner_text(), 'and after'); a.shot('15-instagram'); a.c.close()
    a = Phone(b, who=None, geo={'latitude': 40.2859, 'longitude': -76.6502, 'accuracy': 20}).open(); a.b(re.compile('^Start')).click(); step(until(lambda: a.p.get_by_test_id('need-loc').get_attribute('data-why') == 'far'), 'from Hershey: another map'); a.c.close()

def car(b):
    reset(); a = Phone(b, geo=at(-600, -1500)).open(); step(a.b(re.compile('^Start driving')).count() == 1 and 'No live traffic' in a.p.inner_text('body'), 'far: by car, and what it cannot do'); a.shot('16-drive-start'); a.go(); step('passenger' in a.p.get_by_test_id('way-note').inner_text() and a.p.locator('video').count() == 0, 'a passenger holds the phone, no video'); a.to(-600, -700, by=60); step(until(lambda: 'TURN RIGHT' in a.turn()), a.turn()); a.fits('car'); a.shot('17-drive'); a.c.close()

def sizes(b):
    for W, H in ((320, 568), (360, 640), (775, 390), (568, 320), (820, 1180), (1280, 800)):
        reset(); a = Phone(b, W=W, H=H, who=None).open(); a.shot(f'size-{W}x{H}-before'); a.go(); a.to(-300, -480, by=36); a.p.wait_for_timeout(500); a.fits(f'{W}x{H}'); a.shot(f'size-{W}x{H}'); a.c.close()

def demo(b):
    reset(demo=True); a = Phone(b, who=None).open('/go/demo-pizza'); p = a.p; a.shot('18-practice'); a.b(re.compile('^Start walking')).click(); t = p.get_by_test_id('turn'); t.wait_for(); step('TURN RIGHT ON DEMO STREET' in t.inner_text().upper() and 'Practice' in t.inner_text(), 'practice: the same card'); p.wait_for_timeout(3500); a.shot('19-practice-walk'); step(until(lambda: re.search('you.re here', p.get_by_test_id('go').inner_text(), re.I), 14000), 'and it gets there'); step(not a.asked, 'the route server never hears of it'); a.shot('20-practice-here'); a.b(re.compile('here, check in')).click(); step(until(lambda: '/checkin/done/demo-pizza' in p.url), 'check in'); a.c.close()

with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--autoplay-policy=no-user-gesture-required', '--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'])
    for f in (way, off, maps, loc, car, sizes, demo):
        if ONLY and f.__name__ not in ONLY: continue
        print(f.__name__, flush=True)
        try: f(b)
        except Exception as e: step(False, f'{f.__name__} stopped: {str(e)[:500]}'); b.contexts and b.contexts[-1].pages and b.contexts[-1].pages[-1].screenshot(path=f'{OUT}/fail_{f.__name__}.png')
        for c in b.contexts: c.close()
    b.close()
print(f'{n[0]} steps, {len(bad)} failed'); sys.exit(1 if bad else 0)
