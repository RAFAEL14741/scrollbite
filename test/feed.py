#!/usr/bin/env python3
"""Watch never loses your place. Fingers in Chromium (real touch scrolling), the same lists in WebKit (Safari's family), with a server that answers late.
  SB_PORT=5700 flock /tmp/browser.lock xvfb-run -a -s "-screen 0 1400x1000x24" python3 test/feed.py [--nobuild] [--only=late,pull,...] [--no-webkit]
After every step it says which card is on the screen. Exit code 1 when anything fails. Not covered: a real iPhone (rubber band, momentum, the toolbar that folds)."""
import atexit, http.server, json, os, random, re, socket, subprocess, sys, threading, time, traceback, urllib.request, urllib.error
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(ROOT)
opt = {a.split('=')[0]: (a.split('=', 1)[1] if '=' in a else '1') for a in sys.argv[1:]}; only = opt['--only'].split(',') if '--only' in opt else None
P = int(os.environ.get('SB_PORT', 5700)); BASE, FAKE, BACK = f'http://localhost:{P + 1}', f'http://localhost:{P}', f'http://127.0.0.1:{P + 10}'; OUT = opt.get('--out', '/tmp/feed-shots'); os.makedirs(OUT, exist_ok=True)
bad, n = [], [0]
def step(ok, m):
    n[0] += 1
    if not ok: bad.append(m); print('  FAIL', m, flush=True)
    return ok

# ---- the server of the other tests, behind a door that can hold an answer back: SLOW = { part of the address: seconds }
SLOW, ASKED = {}, []
T = lambda i, name, food, a, b, hours='Mo-Su 00:00-24:00': {'type': 'node', 'id': i, 'lat': 40.0362 + a, 'lon': -75.0465 + b, 'tags': {'name': name, 'amenity': 'restaurant', 'cuisine': food, 'opening_hours': hours}}
TOWN = [T(301, 'Bun Brothers', 'burger', .003, .001), T(302, 'Second Burger', 'burger', .006, .002), T(303, "Gino's Pizza", 'pizza', .002, -.004), T(304, 'Sakura', 'sushi', -.004, .003), T(305, 'Steve Steaks', 'steak_house', .005, -.002),
        T(306, 'Morning Cup', 'coffee_shop', -.002, -.002), T(307, 'Taqueria Sol', 'mexican', .004, .004), T(308, 'Golden Wok', 'chinese', -.005, -.001), T(309, 'Wing House', 'chicken', .001, .006), T(310, 'Sweet Ring', 'donut', -.003, .005), T(311, 'Nonna Lucia', 'italian', .007, -.003)]
class Door(http.server.BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    def log_message(s, *a): pass
    def go(s):
        body = s.rfile.read(int(s.headers.get('content-length') or 0)); real = s.command != 'OPTIONS'
        if real: ASKED.append(s.path); time.sleep(next((v for k, v in list(SLOW.items()) if k in s.path), 0))
        try:
            if s.path == '/overpass' and s.command == 'POST' and b'around' in body and b'name' not in body: st, h, b = 200, {'content-type': 'application/json', 'access-control-allow-origin': '*'}, json.dumps({'elements': TOWN}).encode()
            else:
                q = urllib.request.Request(BACK + s.path, body or None, {k: v for k, v in s.headers.items() if k.lower() not in ('host', 'connection', 'content-length', 'accept-encoding')}, method=s.command)
                try: r = urllib.request.urlopen(q)
                except urllib.error.HTTPError as e: r = e
                st, h, b = r.status, dict(r.headers), r.read()
            s.send_response(st); [s.send_header(k, v) for k, v in h.items() if k.lower() not in ('connection', 'transfer-encoding', 'content-length', 'date', 'server')]; s.send_header('content-length', str(len(b))); s.end_headers(); s.wfile.write(b)
        except (BrokenPipeError, ConnectionResetError): pass
    do_GET = do_POST = do_PATCH = do_DELETE = do_PUT = do_OPTIONS = do_HEAD = go
class Srv(http.server.ThreadingHTTPServer): daemon_threads = True; allow_reuse_address = True; request_queue_size = 64
def post(path, body): return urllib.request.urlopen(urllib.request.Request(BACK + path, json.dumps(body).encode(), {'content-type': 'application/json'})).read()
def reset(scene='empty', demo=True, **k): SLOW.clear(); ASKED.clear(); post('/__reset', {'scene': scene, 'demo': demo, **k})
asked = lambda part: sum(part in a for a in ASKED)
for q in (P, P + 1, P + 10): # never talk to (and reset) a server that belongs to somebody else
    with socket.socket() as k:
        if k.connect_ex(('127.0.0.1', q)) == 0: sys.exit(f'port {q} is taken: choose another SB_PORT')
env = {**os.environ, 'VITE_SB_URL': FAKE, 'VITE_OVERPASS': f'{FAKE}/overpass-down,{FAKE}/overpass', 'VITE_TILES': FAKE + '/tiles-down', 'VITE_MAP_STYLE': FAKE + '/style', 'VITE_ROUTER': FAKE}
if '--nobuild' not in opt: subprocess.run(['npx', 'vite', 'build', '--mode', 'fake', '--outDir', 'dist-fake', '--logLevel', 'error'], check=True, env=env)
ps = [subprocess.Popen(['node', 'test/fake-supabase.mjs', str(P + 10)], stdout=subprocess.DEVNULL), subprocess.Popen(['npx', 'vite', 'preview', '--outDir', 'dist-fake', '--port', str(P + 1), '--strictPort'], stdout=subprocess.DEVNULL, start_new_session=True)]
atexit.register(lambda: (ps[0].terminate(), os.killpg(ps[1].pid, 15)))
threading.Thread(target=Srv(('', P), Door).serve_forever, daemon=True).start()
for _ in range(60):
    try: urllib.request.urlopen(BACK + '/__db'); urllib.request.urlopen(BASE + '/'); break
    except Exception: time.sleep(.3)

# ---- what is on the screen: the card under the middle, how far it is from resting, and its neighbours
CARD = """(()=>{const f=document.querySelector('.feed');if(!f||!f.children.length)return null;const b=f.getBoundingClientRect(),y=b.top+b.height/2,l=[...f.children].map(e=>e.firstElementChild),i=l.findIndex(e=>{const r=e.getBoundingClientRect();return r.top<=y&&r.bottom>y}),k=e=>e?(e.dataset.place||e.dataset.crave||e.dataset.k||'?'):null;
 if(i<0)return null;return{k:k(l[i]),i,n:l.length,next:k(l[i+1]),prev:k(l[i-1]),off:Math.round(l[i].getBoundingClientRect().top-b.top),top:Math.round(f.scrollTop)}})()"""
PHONE = {'duelled': True, 'swiped': True, 'filmed': False, 'opens': 5, 'front': 'seen'}
AWAY = "(s=>{const d=document,say=()=>d.dispatchEvent(new Event('visibilitychange',{bubbles:true})),o={configurable:true};Object.defineProperty(d,'hidden',{...o,get:()=>true});say();const t=Date.now;Date.now=()=>t()+s*1000;delete d.hidden;say()})"
PART = {}
def part(f): PART[f.__name__] = f; return f

class Phone: # Chromium with a finger
    def __init__(s, b, phone=PHONE, W=390, H=844, sw='block', **k):
        s.c = b.new_context(viewport={'width': W, 'height': H}, has_touch=True, is_mobile=True, service_workers=sw, **k); s.c.set_default_timeout(9000); s.c.add_init_script(f"try{{if(location.protocol=='http:'&&!localStorage['sb-phone-v1'])localStorage['sb-phone-v1']={json.dumps(json.dumps(phone))}}}catch{{}}")
        s.p = s.c.new_page(); s.p.on('pageerror', lambda e: step(False, f'page error {e}')); s.d = s.c.new_cdp_session(s.p)
    def go(s, path='/', at='18:30', wait='.reel'):
        s.p.goto('about:blank'); s.p.goto(f'{BASE}{path}#now={at}')
        if wait: s.p.wait_for_selector(wait, state='attached')
        return s
    def js(s, x, *a): return s.p.evaluate(x, *a)
    def card(s): return s.js(CARD)
    def ev(s, kind, *pt, at=None): s.d.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [{'x': x, 'y': y} for x, y in pt], **({'timestamp': at} if at else {})})
    def drag(s, y0, y1, ms, steps=10, x=195, up=True, hold=0): # each event says when it happened: a busy machine must not turn a flick into a slow drag
        t = time.time(); s.ev('touchStart', (x, y0), at=t)
        for i in range(1, steps + 1):
            w = t + ms / 1000 * i / steps; time.sleep(max(0, w - time.time())); s.ev('touchMove', (x, y0 + (y1 - y0) * i / steps), at=w)
        time.sleep(hold)
        if up: s.ev('touchEnd', at=t + ms / 1000 + hold + .004)
    def rest(s, t=4): # until nothing moves
        a, same, end = None, 0, time.time() + t
        while time.time() < end:
            b = s.card(); same = same + 1 if a == b else 0; a = b
            if same >= 4 and a: return a
            time.sleep(.05)
        return a
    def wait(s, f, t=5):
        end = time.time() + t
        while time.time() < end:
            if f(): return True
            time.sleep(.05)
        return False
    def at(s, k, m): c = s.rest(); return step(bool(c) and c['k'] == k and abs(c['off']) < 2, f'{m}: wanted {k}, on the screen {c}')
    def swipe(s, m='swipe', ms=150): c = s.rest(); s.drag(640, 300, ms); s.at(c['next'], m); return s.card()
    def tab(s, name): s.p.locator('[data-navbar]').get_by_role('button', name=re.compile(name)).first.click(); time.sleep(.9)
    def close(s): s.c.close()

@part
def late(b):
    'The first swipe while places, clips and the demo are still on their way.'
    for name, slow in (('places late', {'/overpass': 1.6}), ('clips late', {'guest_feed': 1.6, 'demo_on': 1.8}), ('all late', {'/overpass': 1.5, 'guest_feed': 1.2, 'demo_on': 1.9, '/places': 1.7})):
        for phone in ({'front': 'seen'}, PHONE):
            sc = 'full' if name != 'places late' else 'empty'; who = f'{name}, {"new" if len(phone) == 1 else "was here before"}'
            reset(sc); SLOW.update(slow); f = Phone(b, phone).go(); a = f.rest(1.0); low = []
            f.drag(600, 440, 200, up=False); mid = f.card(); t = time.time()
            while time.time() - t < 2.4: low.append(f.js("document.querySelector('.feed')?.scrollTop ?? -1")); time.sleep(.06)
            step(mid['top'] > 90 and min(low) >= mid['top'] - 2, f'{who}: the feed stays under a resting finger ({mid["top"]} -> {min(low)})')
            c = f.card(); step(c and c['next'] == a['next'] and c['k'] == a['k'], f'{who}: the two cards you see do not change under the finger ({a["k"]}, {a["next"]} -> {c})')
            t = time.time(); [(f.ev('touchMove', (195, 440 - 40 * i), at=t + .02 * i), time.sleep(.02)) for i in range(1, 6)]
            f.ev('touchEnd', at=t + .11); f.at(a['next'], f'{who}: and the swipe lands on the next card'); f.close()
            # quick: two swipes before anything answers, the answers land in between
            reset(sc); SLOW.update(slow); f = Phone(b, phone).go(); f.rest(.6); f.swipe(f'{who}: swipe 1'); x = f.swipe(f'{who}: swipe 2'); time.sleep(2.2); f.at(x['k'], f'{who}: the answers do not move you'); f.close()

@part
def pull(b):
    'Pull to refresh: only a long, slow, deliberate pull on the very first card.'
    reset(); f = Phone(b).go(); time.sleep(1.5); a = f.rest(); ask = lambda: asked('guest_feed'); q = ask()
    # Safari hands out moves of 1 px (Chromium does not), so these come from the page itself: a tap that wobbles must stay a tap.
    r = f.js("""async()=>{const e=document.querySelector('.reel .bite'),f=document.querySelector('.feed'),out={};for(const d of [1,3,8,11]){const m=(k,y)=>{const t=new Touch({identifier:1,target:e,clientX:200,clientY:y}),v=new TouchEvent(k,{bubbles:true,cancelable:true,touches:k==='touchend'?[]:[t],changedTouches:[t]});e.dispatchEvent(v);return v.defaultPrevented};
      m('touchstart',600);const p=m('touchmove',600+d);await new Promise(r=>setTimeout(r,60));out[d]=[p,f.style.transform];m('touchend',600+d);await new Promise(r=>setTimeout(r,60))}return out}"""); step(all(not p and not t for p, t in r.values()), f'a tap that wobbles 1 to 11 px down is left alone: nothing prevented, nothing moves {r}')
    f.drag(300, 480, 90, 6); time.sleep(.7); step(ask() == q, 'a flick down on the first card does not refresh'); f.at(a['k'], 'flick down')
    f.drag(300, 440, 500); time.sleep(.7); step(ask() == q, 'a short slow drag down does not refresh'); f.at(a['k'], 'short drag down')
    f.swipe('up'); f.drag(300, 700, 160, 8); f.at(a['k'], 'back to the first card with one flick'); f.drag(300, 620, 130, 8); time.sleep(.7); step(ask() == q, 'one flick too many does not refresh'); f.at(a['k'], 'still there')
    f.swipe('up'); f.drag(250, 800, 900, 18); time.sleep(.7); step(ask() == q, 'a long slow drag from the second card back to the first does not refresh'); f.at(a['k'], 'slow drag back')
    f.ev('touchStart', (60, 300)); [(f.ev('touchMove', (60 + 28 * i, 300 + 25 * i)), time.sleep(.06)) for i in range(1, 11)]; f.ev('touchEnd'); time.sleep(.7); step(ask() == q, 'a sideways slide that also goes down does not refresh')
    f.drag(260, 700, 900, 18); step(f.wait(lambda: ask() > q, 2), 'a long deliberate pull does'); time.sleep(1.2); step(f.rest()['i'] == 0, f'and you are on the first card {f.card()}')
    q = ask(); SLOW['guest_feed'] = 1.6; f.drag(260, 700, 900, 18); f.wait(lambda: ask() > q, 2); f.swipe('swipe while it loads'); x = f.swipe('and again'); time.sleep(1.8); f.at(x['k'], 'a refresh that answers late does not move somebody who went on'); f.close()

@part
def top(b):
    'The words, the map and Try it at the top: always readable on the card that is under them, also in the middle of a swipe.'
    INK = """()=>{const f=document.querySelector('.feed'),h=document.querySelector('[data-testid=watch-map]').parentElement.parentElement,y=h.getBoundingClientRect().top+28,c=[...f.children].map(e=>e.firstElementChild).find(e=>{const r=e.getBoundingClientRect();return r.top<=y&&r.bottom>y}),pale=!!c.dataset.k&&!c.querySelector('video,.player')&&!c.dataset.place&&!c.dataset.crave,
      dark=e=>getComputedStyle(e).color.match(/[\\d.]+/g).slice(0,3).reduce((a,b)=>a+ +b,0)<300,m=h.querySelector('[data-testid=watch-map]'),t=h.querySelector('.feed-tab'),p=h.querySelector('.try-pill');return [c.dataset.k||c.dataset.place||c.dataset.crave,pale,dark(m),t.closest('[inert]')?pale:dark(t),p?getComputedStyle(p).backgroundColor==='rgb(34, 19, 12)':pale]}"""
    for W, H in ((390, 844), (1280, 800)):
        reset('full'); f = Phone(b, {**PHONE, 'duelled': False}, W, H).go(); time.sleep(2.5); f.rest(); i = f.js("[...document.querySelectorAll('.feed>*')].findIndex(e=>e.firstElementChild.dataset.k==='duel')"); step(i > 0, f'{W}: there is a yellow card'); seen = []
        f.js("document.querySelector('.feed').style.scrollSnapType='none'")
        for j in list(range(-10, 11)) + list(range(10, -11, -1)): f.js("y=>{const f=document.querySelector('.feed');f.scrollTop=y*f.clientHeight}", i + j / 10); time.sleep(.09); s = f.js(INK); seen.append(s); step(s[1] == s[2] == s[3] == s[4], f'{W}: {j / 10} cards from the yellow one: {s} (card, pale, map dark, name dark, pill dark)')
        step(any(s[1] for s in seen) and not all(s[1] for s in seen), f'{W}: both kinds were seen'); f.js("i=>{const f=document.querySelector('.feed');f.scrollTop=i*f.clientHeight}", i); time.sleep(.6); f.p.screenshot(path=f'{OUT}/top_{W}.png'); f.close()

@part
def many(b):
    '60 swipes in a row, up and down, slow, fast, half and let go, while the server answers late, the hour changes and the app is left and opened again.'
    random.seed(7); reset('full'); SLOW.update({'/overpass': 2.5, 'guest_feed': 2, 'demo_on': 2.2}); f = Phone(b).go(); f.rest(1); seen = []
    for i in range(60):
        c = f.rest(); how = random.choice(['fast', 'fast', 'fast', 'slow', 'half', 'down', 'fast'])
        if i in (10, 30): f.js(AWAY + '(400)') # back after some minutes: a quiet refresh, answered in the middle of the next swipes
        if i == 20: f.js("location.hash='now=19:05'")
        if i == 40: f.js("location.hash='now=22:10'")
        if how == 'down' and c['i'] < 1: how = 'fast'
        if how == 'fast': f.drag(640, 330, 110, 7); want = c['next'] or c['k']
        elif how == 'slow': f.drag(700, 190, 700, 16); want = c['next'] or c['k']
        elif how == 'half': f.drag(560, 470, 420, 10, hold=.15); want = c['k']
        else: f.drag(250, 600, 130, 8); want = c['prev']
        if not f.at(want, f'swipe {i + 1} {how} from {c["k"]}'): f.p.screenshot(path=f'{OUT}/many_{i}.png')
        seen.append(f.card()['i'])
    step(max(seen) > 12, f'far into the feed ({max(seen)})'); f.close()

@part
def end(b):
    'After the last card.'
    for scene in ('empty', 'full'):
        reset(scene); f = Phone(b).go(); time.sleep(1.5); x = f.rest(); k = [x['k']]
        while x['next'] and len(k) < 60: f.drag(640, 330, 100, 7); y = f.rest(); step(y['k'] == x['next'], f'{scene}: {x["next"]} after {x["k"]}, got {y["k"]}'); x = y; k.append(x['k'])
        step(len(set(k)) == len(k), f'{scene}: no card twice {k}'); f.p.screenshot(path=f'{OUT}/end_{scene}.png'); step(k[-1] in ('first', 'end'), f'{scene}: the last card says that it is the last ({k[-1]})')
        step(f.js("document.querySelectorAll('.feed > :last-child .bite').length") == 1, f'{scene}: with one clear next step')
        for _ in range(3): f.drag(640, 330, 100, 7); f.at(k[-1], f'{scene}: swiping on stays there')
        print('   ', scene, len(k), ' '.join(k)); f.close()

@part
def again(b):
    'The whole page starts again, a page is opened and closed, tabs, turning the phone.'
    reset('full'); f = Phone(b).go(); time.sleep(1.2)
    for i in range(5): x = f.swipe(f'down {i + 1}')
    for name, slow in (('at once', {}), ('late', {'/overpass': 1.5, 'guest_feed': 1.2, '/places': 1.3, 'demo_on': 1.4})):
        SLOW.clear(); SLOW.update(slow); f.p.reload(); f.p.wait_for_selector('[data-testid=watch]'); shown = []; t = time.time()
        while time.time() - t < 3.2:
            c = f.card()
            if c and (not shown or shown[-1] != c['k']): shown.append(c['k'])
            time.sleep(.05)
        f.at(x['k'], f'a reload ({name})'); step(shown == [x['k']], f'and no other card flashes by ({name}): {shown}')
        p = f.card() or {}; step((p.get('prev'), p.get('next')) == (x['prev'], x['next']), f'with the same neighbours ({name}): {x} {p}')
    f.p.goto('about:blank'); f.go(); f.wait(lambda: f.rest()['k'] == x['k']); i = f.card()['i']
    while f.card()['k'] != 'node-101' and f.card()['i'] > 0: f.drag(250, 640, 130, 8); f.rest()
    if step(f.card()['k'] == 'node-101', f'up to the place with two clips {f.card()}'):
        t = time.time(); f.ev('touchStart', (330, 300), at=t); [(time.sleep(.012), f.ev('touchMove', (330 - 30 * j, 300), at=t + .012 * j)) for j in range(1, 10)]; f.ev('touchEnd', at=t + .115); time.sleep(.8); CL = "(()=>{const r=[...document.querySelectorAll('.feed>*')].find(e=>Math.abs(e.getBoundingClientRect().top)<3)?.querySelector('.clip-row');return r&&[Math.round(r.scrollLeft/r.clientWidth),r.children[Math.round(r.scrollLeft/r.clientWidth)].dataset.clip]})()"; g = f.js(CL); step(g and g[0] == 1, f'sideways to its second clip {g}')
        f.p.reload(); time.sleep(2.2); step(f.js(CL) == g, f'a reload keeps that clip too ({g} -> {f.js(CL)})'); f.p.set_viewport_size({'width': 844, 'height': 390}); time.sleep(.6); step(f.js(CL) == g, f'and turning the phone {f.js(CL)}'); f.p.set_viewport_size({'width': 390, 'height': 844}); time.sleep(.6); f.at('node-101', 'turned back')
    SLOW.clear(); y = f.swipe('swipes on after a reload')
    f.js(f"(()=>{{const e=document.querySelector('.feed').children[{y['i']}];(e.querySelector('.foot button[aria-label^=\"Open \"]')||e.querySelector('button')).click()}})()"); time.sleep(1); step(f.js('location.pathname') != '/', 'a page opens'); f.p.go_back(); time.sleep(.8); f.at(y['k'], 'back from a page')
    for t in ('Discover', 'You'): f.tab(t); step(f.js('location.pathname') != '/', f'{t} opens'); f.tab('Watch'); f.at(y['k'], f'back from {t}')
    f.p.get_by_test_id('watch-map').click(); time.sleep(.8); f.p.go_back(); time.sleep(.8); f.at(y['k'], 'back from the map')
    for W, H in ((390, 760), (390, 690), (390, 844), (844, 390), (390, 844), (375, 667)): f.p.set_viewport_size({'width': W, 'height': H}); time.sleep(.5); f.at(y['k'], f'{W}x{H}')
    f.c.add_init_script("{const d=Date.now;Date.now=()=>d()+31*60000}"); f.go(); time.sleep(1); step(f.rest()['i'] == 0, 'after more than half an hour it starts at the top'); f.close()

TOPS = "(()=>[...document.querySelectorAll('[data-page]:not([data-page=\"/\"])')].map(p=>[p.dataset.page,Math.round((p.classList.contains('layer')?p:p.querySelector('.screen'))?.scrollTop??-1)]))()"
@part
def pages(b):
    'Discover, a place, You: in and out, news from the server, and a restart keep how far down you were.'
    reset('full'); f = Phone(b).go(); time.sleep(1.2); f.tab('Discover'); down = lambda y: (f.drag(700, 700 - y, 500, 14, hold=.12), time.sleep(.5)); down(400); down(300); y = dict(f.js(TOPS))['/discover']; step(y > 250, f'Discover scrolls ({y})')
    f.js(AWAY + '(400)'); time.sleep(1); f.js("location.hash='now=19:10'"); time.sleep(.5); z = dict(f.js(TOPS))['/discover']; step(abs(z - y) < 3, f'Discover stays through a refresh and another hour ({y} -> {z})')
    down(200) # until a whole row is between the bars
    pt = f.js("(()=>{const e=[...document.querySelectorAll('[data-page=\"/discover\"] li')].find(e=>{const r=e.getBoundingClientRect();return r.top>150&&r.bottom<690&&r.width>200}),r=e.getBoundingClientRect();return [r.left+110,r.top+r.height/2]})()"); f.p.touchscreen.tap(*pt); time.sleep(1); k = f.js('location.pathname'); step(k.startswith('/place/'), f'a row opens the place ({k})'); down(350); q = dict(f.js(TOPS)); step(q[k] > 100, f'the place scrolls ({q})')
    f.p.reload(); time.sleep(2.5); z = dict(f.js(TOPS)); step(abs(z.get(k, 0) - q[k]) < 3, f'a restart on a place: as far down as before ({q} -> {z})')
    f.p.go_back(); time.sleep(.8); f.tab('Discover'); down(400); y = dict(f.js(TOPS))['/discover']; f.tab('You'); f.tab('Discover'); z = dict(f.js(TOPS))['/discover']; step(y > 100 and abs(z - y) < 3, f'back from another tab ({y} -> {z})')
    f.p.reload(); time.sleep(3); z = dict(f.js(TOPS)).get('/discover', 0); step(abs(z - y) < 3, f'a restart on Discover ({y} -> {z})'); f.close()

@part
def offline(b):
    'No connection, and places that take long: readable words, and every tap answers.'
    reset(); f = Phone(b); f.c.route(re.compile(f'localhost:{P}/'), lambda r: r.abort()); f.c.add_init_script("Object.defineProperty(navigator.__proto__,'onLine',{configurable:true,get:()=>false})"); f.go(wait='[data-testid=failed]'); time.sleep(.4); f.p.screenshot(path=OUT + '/offline.png')
    ink = f.js("getComputedStyle(document.querySelector('.feed-tab')).color.match(/[\\d.]+/g).map(Number)"); step(sum(ink[:3]) < 200, f'the words at the top are dark on the light page {ink}'); step(f.p.get_by_role('button', name='Try again').count() >= 1, 'with a way to try again'); f.close()
    reset(); SLOW['/overpass'] = 6; f = Phone(b, {'front': 'seen'}).go(); time.sleep(.6); f.p.screenshot(path=OUT + '/waiting.png'); w = f.p.locator('.reel').first.locator('.bite'); step(w.locator('.dotp').count() == 0 and w.get_attribute('aria-busy') is None, 'the button of a food whose places are not here yet is a real button'); t = w.inner_text().strip(); w.click(); time.sleep(.9); f.p.screenshot(path=OUT + '/waiting_tapped.png')
    step(f.js('location.pathname') == '/discover' and re.search(t.split()[-1][:4] + r'\w* near', f.js("document.querySelector('[data-page=\"/discover\"]')?.innerText||''"), re.I) is not None, f'"{t}" opens that food'); f.close()

@part
def files(b):
    'The file with every sheet and tab (rest.js) is slow or never comes: every tap answers, and nothing stays dead.'
    for name in ('slow', 'once', 'never'):
        reset(); f = Phone(b); held = []; f.c.route(re.compile(r'assets/rest-.*[.]js'), lambda r: held.append(r) if name == 'slow' else r.continue_() if name == 'once' and '?again=' in r.request.url else r.abort()); f.c.add_init_script("try{sessionStorage['sb-again']='1'}catch{}"); f.go(); f.p.locator('.rail-act').first.wait_for(); time.sleep(.5); a = f.rest()
        if name == 'once': f.tab('Discover'); step(f.wait(lambda: f.p.get_by_test_id('discover').count() == 1, 5), 'once: a file that failed one time is asked for under a new address (Safari never repeats the old one)'); f.tab('Watch'); f.at(a['k'], 'once: and back'); f.close(); continue
        r = f.p.locator('.rail-act').first.bounding_box(); f.p.touchscreen.tap(r['x'] + 20, r['y'] + 20); time.sleep(.5); step(f.p.get_by_role('dialog').count() == 1, f'{name}: a tap on Share brings something up at once'); f.p.screenshot(path=f'{OUT}/sheet_{name}.png')
        if name == 'never': step(f.p.get_by_role('button', name='Try again').count() == 1, 'never: it says so, with a way to try again')
        f.p.touchscreen.tap(195, 120); time.sleep(.5); step(not f.js("!!document.querySelector('.feed').closest('[inert]')"), f'{name}: it closes and the app listens again'); f.at(a['k'], f'{name}: on the same card')
        f.tab('Discover'); step(f.p.get_by_test_id('soon').count() == 1 and f.js('location.pathname') == '/discover', f'{name}: a tab shows that it is coming, not an empty page'); f.p.screenshot(path=f'{OUT}/tab_{name}.png')
        for h in held: h.continue_()
        if name == 'slow': f.p.get_by_test_id('discover').wait_for(); step(True, 'slow: and then it is there')
        f.tab('Watch'); f.at(a['k'], f'{name}: and back'); f.close()

def webkit():
    'The same lists in the engine of Safari. No finger there: the scroll place is set, the list must keep it.'
    sys.path.insert(0, '/home/claude/wk'); from wk import WK
    w = WK(390, 844); reset('full'); w.go(BASE + '/icons/icon-192.png', 1); w.js(f"localStorage.setItem('sb-phone-v1',{json.dumps(json.dumps(PHONE))})")
    card = lambda: w.js('return ' + CARD)
    def to(i): w.js("const f=document.querySelector('.feed');f.scrollTop=arguments[0]*f.clientHeight", i); time.sleep(.5)
    def at(k, m): time.sleep(.2); c = card(); step(bool(c) and c['k'] == k and abs(c['off']) < 2, f'webkit, {m}: wanted {k}, on the screen {c}')
    def tab(t, wait=1.2): w.js("[...document.querySelectorAll('[data-navbar] button')].find(b=>new RegExp(arguments[0]).test(b.ariaLabel||b.textContent)).click()", t); time.sleep(wait)
    DISC = "[...document.querySelectorAll('[data-page=\"/discover\"],[data-page=\"/discover\"] *')].find(e=>e.scrollHeight>e.clientHeight+300&&/auto|scroll/.test(getComputedStyle(e).overflowY))"
    w.go(BASE + '/#now=18:30', 3); a = card(); step(a['i'] == 0, f'webkit starts at the top {a}'); to(1); at(a['next'], 'card 2'); to(4); c = card(); at(c['k'], 'card 5')
    w.js(AWAY + '(400)'); time.sleep(1.2); at(c['k'], 'a quiet refresh'); w.js("location.hash='now=19:10'"); time.sleep(.6); at(c['k'], 'another hour')
    w.js("document.querySelector('[data-testid=watch-map]').click()"); time.sleep(1); w.js('history.back()'); time.sleep(1); at(c['k'], 'back from the map')
    tab('Discover'); w.js(DISC + '.scrollTop=420'); time.sleep(.4); tab('Watch'); at(c['k'], 'back from Discover'); tab('Discover'); d = w.js(f'return {DISC}?.scrollTop'); step(d is not None and abs(d - 420) < 3, f'webkit: Discover keeps its place too ({d})'); w.js(AWAY + '(400)'); w.js("location.hash='now=19:20'"); time.sleep(1); d = w.js(f'return {DISC}?.scrollTop'); step(d is not None and abs(d - 420) < 3, f'webkit: also through a refresh and another hour ({d})'); w.js('location.reload()'); time.sleep(4); d = w.js(f'return {DISC}?.scrollTop'); step(d is not None and abs(d - 420) < 3, f'webkit: also after a restart ({d})'); tab('Watch'); at(c['k'], 'and Watch again')
    w.js("const f=document.querySelector('.feed');f.children[Math.round(f.scrollTop/f.clientHeight)].querySelector('.foot button').click()"); time.sleep(1.4); step(w.js('return location.pathname') != '/', 'webkit: a page opens'); w.js('history.back()'); time.sleep(1.2); at(c['k'], 'back from a page')
    for W, H in ((390, 760), (390, 690), (390, 844), (844, 390), (390, 844)): w.size(W, H); time.sleep(.6); at(c['k'], f'{W}x{H}')
    w.shot(OUT + '/webkit.png'); w.js('location.reload()'); time.sleep(3.5); at(c['k'], 'a reload'); w.quit()

from playwright.sync_api import sync_playwright
def guard(k, f):
    t = time.time(); m = len(bad)
    try: f()
    except Exception as e: step(False, f'{k} stopped: {e}'); traceback.print_exc()
    print(f'  {k}: {"ok" if len(bad) == m else str(len(bad) - m) + " failed"}, {time.time() - t:.0f}s', flush=True)
with sync_playwright() as pw:
    b = pw.chromium.launch()
    for k, f in PART.items():
        if not only or k in only: guard(k, lambda: f(b))
    b.close()
if '--no-webkit' not in opt and (not only or 'webkit' in only): guard('webkit', webkit)
print(f'{n[0]} checks, {len(bad)} failed'); sys.exit(1 if bad else 0)
