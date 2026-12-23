#!/usr/bin/env python3
"""Swiping through dishes and places, with fingers: real touch scrolling in Chromium (CDP) and touch in WebKit (Safari's family), mouse, keys, reduced motion, 320 to 1280.
  SB_PORT=5720 flock -o /tmp/browser.lock xvfb-run -a -s "-screen 0 1400x1000x24" python3 test/swipe.py [--nobuild] [--only=deck,chain,...] [--no-webkit]
Exit code 1 when anything fails. Not covered: a real iPhone (momentum, rubber band)."""
import atexit, json, os, re, socket, subprocess, sys, time, traceback, urllib.request
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(ROOT)
opt = {a.split('=')[0]: (a.split('=', 1)[1] if '=' in a else '1') for a in sys.argv[1:]}; only = opt['--only'].split(',') if '--only' in opt else None
P = int(os.environ.get('SB_PORT', 5720)); F, B = f'http://localhost:{P}', f'http://localhost:{P + 1}'; OUT = opt.get('--out', '/tmp/swipe-shots'); os.makedirs(OUT, exist_ok=True)
bad, n = [], [0]
def step(ok, m):
    n[0] += 1
    if not ok: bad.append(m); print('  FAIL', m, flush=True)
    return ok
for q in (P, P + 1):
    with socket.socket() as k:
        if k.connect_ex(('127.0.0.1', q)) == 0: sys.exit(f'port {q} is taken: choose another SB_PORT')
env = {**os.environ, 'VITE_SB_URL': F, 'VITE_OVERPASS': f'{F}/overpass-down,{F}/overpass', 'VITE_TILES': F + '/tiles-down', 'VITE_MAP_STYLE': F + '/style', 'VITE_ROUTER': F}
if '--nobuild' not in opt: subprocess.run(['npx', 'vite', 'build', '--mode', 'fake', '--outDir', 'dist-swipe', '--logLevel', 'error'], check=True, env=env)
ps = [subprocess.Popen(['node', 'test/fake-supabase.mjs', str(P)], stdout=subprocess.DEVNULL), subprocess.Popen(['npx', 'vite', 'preview', '--outDir', 'dist-swipe', '--port', str(P + 1), '--strictPort'], stdout=subprocess.DEVNULL, start_new_session=True)]
atexit.register(lambda: (ps[0].terminate(), os.killpg(ps[1].pid, 15)))
for _ in range(60):
    try: urllib.request.urlopen(F + '/__db'); urllib.request.urlopen(B + '/'); break
    except Exception: time.sleep(.3)
def post(p, b): return urllib.request.urlopen(urllib.request.Request(F + p, json.dumps(b).encode(), {'content-type': 'application/json'})).read()
def log(): return json.loads(urllib.request.urlopen(F + '/__log').read())
def reset(scene='full', demo=True): post('/__reset', {'scene': scene, 'demo': demo})
KNOWN = {'Seasonal Test Grill': ['Cheesesteak', 'Crab fries', {'name': 'Roast pork sandwich', 'price': 14, 'source': 'menu', 'at': '2026-11-02'}, 'Pepperoni pie']}
INIT = f"try{{localStorage['sb-phone-v1']||=JSON.stringify({{front:'seen',duelled:true,swiped:true,opens:5}});localStorage['sb-swiped-menu']||='1'}}catch{{}};window.__known={json.dumps(KNOWN)}"
# The card in the middle of a row, and how far the row is from resting on it.
AT = """(css=>{const r=[...document.querySelectorAll(css)].pop();if(!r)return null;const w=r.clientWidth,i=Math.round(r.scrollLeft/w),c=(css==='.deck-row'?r.querySelectorAll('.deck-cell'):r.children)[i],e=c?.matches('.deck-cell')?c:c?.firstElementChild;return{i,n:css==='.deck-row'?r.querySelectorAll('.deck-cell').length:r.children.length,off:Math.round(Math.abs(r.scrollLeft-i*w)),d:e?.dataset.dish||null,p:e?.dataset.place||null,x:r.scrollLeft}})"""
PART = {}
def part(f): PART[f.__name__] = f; return f
class Phone:
    def __init__(s, b, W=390, H=775, touch=True, **k):
        s.c = b.new_context(viewport={'width': W, 'height': H}, has_touch=touch, is_mobile=touch, service_workers='block', **k); s.c.set_default_timeout(9000); s.c.add_init_script(INIT)
        s.p = s.c.new_page(); s.p.on('pageerror', lambda e: step(False, f'page error {e}')); s.p.on('console', lambda m: m.type == 'error' and 'Failed to load' not in m.text and step(False, 'console: ' + m.text[:200])); s.d = s.c.new_cdp_session(s.p)
    def go(s, path, wait='.layer', at='18:30'): s.p.goto('about:blank'); s.p.goto(f'{B}{path}#now={at}'); s.p.wait_for_selector(wait); s.p.wait_for_timeout(500); return s
    def ev(s, kind, *pt, at): s.d.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [{'x': x, 'y': y} for x, y in pt], 'timestamp': at})
    def drag(s, x0, y0, x1, y1, ms=160, steps=10, up=True):
        t = time.time(); s.ev('touchStart', (x0, y0), at=t)
        for i in range(1, steps + 1): w = t + ms / 1000 * i / steps; time.sleep(max(0, w - time.time())); s.ev('touchMove', (x0 + (x1 - x0) * i / steps, y0 + (y1 - y0) * i / steps), at=w)
        if up: s.ev('touchEnd', at=t + ms / 1000 + .004)
        return t + ms / 1000
    def at(s, css='.dishes-row'): return s.p.evaluate(AT, css)
    def rest(s, css='.dishes-row', t=3):
        a, same, end = None, 0, time.time() + t
        while time.time() < end:
            b = s.at(css); same = same + 1 if a == b else 0; a = b
            if same >= 5: return a
            time.sleep(.05)
        return a
    def b(s, name, exact=False): return s.p.get_by_role('button', name=name, exact=exact).and_(s.p.locator('button:not([inert] button)'))
    def text(s): return s.p.evaluate("[...document.querySelectorAll('.layer')].pop().innerText")
    def path(s): return s.p.evaluate('location.pathname')

@part
def deck(b):
    'The top of a place page: a finger turns the dishes, up and down still scrolls the page, a tap opens the dish.'
    reset(); f = Phone(b).go('/place/demo-pizza', '.deck-row'); D = '.deck-row'; a = f.rest(D); step(a['n'] == 8 and a['i'] == 0, f'eight dishes, the first one shows {a}'); ids = f.p.evaluate("[...document.querySelectorAll('.deck-cell')].map(e=>e.dataset.dish)")
    # the picture follows the finger exactly, no more and no less (after the first few px that tell a swipe from a tap)
    end = f.drag(320, 200, 200, 200, 300, up=False); time.sleep(.08); x = f.at(D)['x']; step(90 <= x <= 121, f'120 px of finger is 120 px of picture ({x})'); f.ev('touchMove', (300, 200), at=end + .05); time.sleep(.08); y = f.at(D)['x']; step(y < x - 80, f'and back with it ({y})'); f.ev('touchEnd', at=end + .3); step(f.rest(D)['i'] == 0, 'a small pull springs back')
    for k in (1, 2, 3): f.drag(330, 220, 60, 214, 110); c = f.rest(D); step(c['i'] == k and c['off'] < 2 and c['d'] == ids[k], f'one hard flick is one dish: {k} {c}')
    f.drag(120, 220, 340, 226, 110); step(f.rest(D)['i'] == 2, 'and back again'); step('3 of 8' in f.text(), 'it says which one you are on')
    f.drag(200, 330, 205, 60, 300); time.sleep(.6); top = f.p.evaluate("[...document.querySelectorAll('.layer')].pop().scrollTop"); step(top > 120, f'a finger that goes up on the food scrolls the page ({top})'); step(f.rest(D)['i'] == 2 and f.at(D)['off'] == 0, 'and does not turn the dishes'); f.p.evaluate("[...document.querySelectorAll('.layer')].pop().scrollTo(0,0)")
    f.p.touchscreen.tap(195, 200); f.p.wait_for_selector('[data-testid=menu-swipe]'); c = f.rest(); step(c['d'] == ids[2] and f.path() == f'/place/demo-pizza/menu/{ids[2]}', f'a tap opens this dish on the whole screen {c}'); f.p.screenshot(path=OUT + '/dish.png'); f.b('Close the menu').click(); f.p.wait_for_timeout(700); step(f.path() == '/place/demo-pizza' and f.at(D)['i'] == 2, 'closing goes back to the same dish')
    # the left edge belongs to Back
    f.drag(4, 300, 330, 304, 180); f.p.wait_for_timeout(900); step(f.path() == '/', f'a swipe from the left edge goes back ({f.path()})'); f.c.close()

@part
def full(b):
    'The whole screen: one swipe is one dish, parts of the menu, I want this, pull down to close.'
    reset(); f = Phone(b).go('/place/demo-pizza/menu', '.dishes-row'); f.rest()
    for k in range(1, 8): f.drag(340, 300, 40, 300, 100, 6); c = f.rest(); step(c['i'] == k and c['off'] < 2, f'flick {k}: {c}')
    step('8 of 8' in f.text(), 'the last dish'); f.b('Pizza', True).click(); time.sleep(.3); step(f.rest()['i'] == 0, 'a part of the menu jumps there'); f.b('Drinks', True).click(); step(f.rest()['d'] == 'fresh-lemonade', 'Drinks')
    f.b('I want this').click(); f.p.wait_for_timeout(400); step(f.b('Go get it').count() == 1 and 'On your list' in f.text(), 'I want this'); f.b('Take it off').click(); step(f.b('I want this').count() == 1, 'and taken off')
    step('Nothing is sold here' in f.text(), 'the price says that it is made up'); step(not any('dish_wants' in x['url'] or 'demo-' in x['url'] for x in log()), 'nothing about the demo reached the server')
    f.drag(195, 200, 200, 420, 200); f.p.wait_for_timeout(800); step(f.path() != '/place/demo-pizza/menu', 'pull down closes it'); f.c.close()

@part
def chain(b):
    'After the last dish comes the next place: like stories. Real places without a dish are one card each.'
    reset(); f = Phone(b).go('/place/demo-pizza/menu/fresh-lemonade', '.dishes-row'); c = f.rest(); step(c['d'] == 'fresh-lemonade', f'opens on the dish of the link {c}'); f.p.wait_for_timeout(400)
    f.drag(340, 300, 40, 300, 100); c = f.rest(); step(c['p'] == 'demo-tacos' and 'Swipe on, 7 dishes' in f.text(), f'after the last dish: the next place {c}'); f.p.screenshot(path=OUT + '/next_place.png'); f.drag(340, 300, 40, 300, 100); c = f.rest(); step(c['d'] == 'chickpea-tacos' and '1 of 7' in f.text() and 'Demo Tacos' in f.text(), f'then its dishes {c}')
    f.drag(120, 300, 350, 300, 100); f.rest(); f.b('See the place').click(); f.p.wait_for_timeout(900); step(f.path() == '/place/demo-tacos', 'See the place'); f.p.go_back(); f.p.wait_for_timeout(900); step(f.rest()['p'] == 'demo-tacos', 'Back is where you were in the swipe')
    # everybody: a real place nobody has filmed
    reset('empty', False); f.go('/place/node-106', '[data-testid=near-row]'); step(f.p.get_by_test_id('dish-deck').count() == 0 and 'Menu' not in f.text(), 'a real place without dishes never shows a menu'); f.b('Swipe them').click(); f.p.wait_for_selector('.dishes-row'); f.p.wait_for_timeout(500); seen = []
    step(f.b(re.compile('^Go there')).count() == 1, 'every card has a way there'); f.p.screenshot(path=OUT + '/real_place.png')
    for k in range(14):
        c = f.rest(); seen += [c['p']] if c['p'] else []; f.drag(340, 300, 40, 300, 100); d = f.rest()
        if d['i'] == c['i']: break
    step(len(seen) >= 3 and len(set(seen)) == len(seen) and all(k and k.startswith(('node-', 'way-')) and k != 'node-106' for k in seen), f'one real place after the other, never twice, never the one you came from: {seen}'); step('node-103' not in seen, 'no bar for somebody whose age we do not know'); f.c.close()

@part
def names(b):
    'A dish we only know by name: an example picture that says so, or a plate with the name.'
    reset('empty', False); f = Phone(b).go('/place/node-105', '.deck-row'); t = f.text(); step(f.at('.deck-row')['n'] == 4 and f.p.locator('.deck .name-plate').count() == 2, 'a cheesesteak lies on a plate with its name, no wrong picture'); step('KNOWN FOR' in t.upper() and 'MENU' not in t.upper().split('\n'), 'known for, not a menu'); f.p.screenshot(path=OUT + '/known.png')
    f.drag(330, 420, 60, 420, 110); f.rest('.deck-row'); step(f.p.locator('.deck-cell:not([inert])').inner_text().count('Example picture') == 1, 'the cut-out says it is an example'); f.p.screenshot(path=OUT + '/known_2.png')
    f.go('/place/node-105/menu/roast-pork-sandwich', '.dishes-row'); t = f.text(); step('$14' in t and 'Nov 2026' in t and 'changed' in t, 'a price says how old it is'); f.p.screenshot(path=OUT + '/known_price.png'); f.c.close()

@part
def hands(b):
    'Mouse, arrow keys, buttons, reduced motion, and the phone that turns.'
    reset(); f = Phone(b, 1280, 800, touch=False).go('/place/demo-sushi', '.deck-row'); D = '.deck-row'; g = f.p.mouse
    g.move(700, 200); g.down(); [g.move(700 - 40 * i, 200) for i in range(1, 9)]; mid = f.at(D)['x']; step(mid > 200, f'the mouse carries the picture ({mid})'); g.up(); c = f.rest(D); step(c['i'] == 1 and c['off'] < 2, f'and it lands on the next dish {c}'); step(f.path() == '/place/demo-sushi', 'a drag is not a click')
    f.p.keyboard.press('ArrowRight'); step(f.rest(D)['i'] == 2, 'arrow key'); f.p.keyboard.press('ArrowRight'); f.p.keyboard.press('ArrowRight'); step(f.rest(D)['i'] == 4, 'two quick keys are two dishes'); f.b('The dish before').click(); step(f.rest(D)['i'] == 3, 'the round button')
    f.p.locator('.deck-cell:not([inert])').focus(); f.p.keyboard.press('Enter'); f.p.wait_for_selector('.dishes-row'); f.p.wait_for_timeout(500); step(f.rest()['i'] == 3, 'Enter opens the dish'); f.p.keyboard.press('ArrowLeft'); step(f.rest()['i'] == 2, 'arrow key on the whole screen'); f.p.keyboard.press('Escape'); f.p.wait_for_timeout(600); step(f.path() == '/place/demo-sushi' and f.at(D)['i'] == 3, 'Escape closes it'); f.c.close()
    f = Phone(b, reduced_motion='reduce').go('/place/demo-burger/menu', '.dishes-row'); f.p.keyboard.press('ArrowRight'); f.p.wait_for_timeout(60); c = f.at(); step(c['i'] == 1 and c['off'] < 2, f'reduced motion: there at once {c}'); step(f.p.evaluate("getComputedStyle(document.querySelector('.dish-pic .art-photo')).animationName") == 'none', 'and nothing drifts'); f.p.set_viewport_size({'width': 780, 'height': 360}); f.p.wait_for_timeout(500); c = f.rest(); step(c['i'] == 1 and c['off'] < 2, f'turned: the same dish {c}'); f.c.close()

@part
def fit(b):
    'Nothing sticks out, nothing lies under something else, 320 to 1280.'
    reset(); pages = ['/place/demo-pizza', '/place/demo-coffee/menu', '/place/demo-curry/menu/two-curries-and-rice', '/place/node-101', '/place/node-105', '/place/node-105/menu', '/place/node-106', '/place/node-106/menu/next', '/place/demo-tacos/menu/shrimp-and-rice']
    for W, H in ((320, 568), (360, 640), (390, 775), (430, 932), (780, 360), (820, 1180), (1280, 800)):
        f = Phone(b, W, H, touch=W < 900)
        for x in pages:
            f.go(x, '.layer'); r = f.p.evaluate("""()=>{const l=[...document.querySelectorAll('.layer')].pop(),v=e=>{const r=e.getBoundingClientRect();return r.width&&r.height&&!e.closest('[inert]')?r:null},out=[];if(l.scrollWidth>l.clientWidth+1)out.push('wider than the screen '+l.scrollWidth);
              const row=l.querySelector('.dishes-row');if(row){const b=[...row.querySelectorAll('.dish-cell:not([inert]) .bite')].map(v)[0];if(!b||b.bottom>innerHeight+1||b.right>innerWidth+1)out.push('the button is cut off '+JSON.stringify(b));const h=[...row.querySelectorAll('.dish-cell:not([inert]) h2:not(.sr-only)')].map(v)[0],p=[...row.querySelectorAll('.dish-cell:not([inert]) .dish-pic')].map(v)[0];if(h&&h.right>innerWidth+1)out.push('the name is cut off');if(p&&p.height<120)out.push('small picture '+p.height)}
              l.querySelectorAll('.deck-cell:not([inert]) .deck-say').forEach(e=>{const a=v(e),s=v(l.querySelector('.sign')||e);if(a&&l.querySelector('.sign')&&a.bottom>s.top+2)out.push('the dish lies under the name of the place')});
              l.querySelectorAll('button').forEach(e=>{const r=v(e);if(r&&(r.width<43||r.height<43)&&!e.matches('.demo-tag,.week button'))out.push('small button '+(e.ariaLabel||e.innerText).slice(0,30)+' '+Math.round(r.width)+'x'+Math.round(r.height))});return out}""")
            step(not r, f'{W}x{H} {x}: {r}'); f.p.screenshot(path=f"{OUT}/fit_{W}_{x.strip('/').replace('/', '_')}.png")
        f.c.close()

def webkit():
    sys.path.insert(0, '/home/claude/wk'); from wk import WK
    reset(); w = WK(390, 775); w.go(B + '/icons/icon-192.png', 1); w.js(INIT); at = lambda css='.dishes-row': w.js(f'return {AT}(arguments[0])', css)
    def rest(css='.dishes-row'):
        a = None
        for _ in range(40):
            b = at(css)
            if a == b: return b
            a = b; time.sleep(.15)
        return a
    w.go(B + '/place/demo-pizza#now=18:30', 3); D = '.deck-row'; a = rest(D); step(a and a['n'] == 8 and a['i'] == 0, f'webkit: the deck {a}')
    w.swipe(330, 220, 60, 216, 140); time.sleep(.5); c = rest(D); finger = c['i'] == 1; step(finger and c['off'] < 2, f'webkit: a finger turns one dish {c}'); w.swipe(330, 220, 60, 216, 140); time.sleep(.5); step(rest(D)['i'] == 2, f'webkit: and one more {at(D)}'); w.swipe(120, 220, 340, 224, 140); time.sleep(.5); step(rest(D)['i'] == 1, f'webkit: and back {at(D)}'); w.shot(OUT + '/webkit_deck.png')
    w.js("document.querySelector('.deck-cell:not([inert])').click()"); time.sleep(1.5); c = rest(); step(c and c['i'] == 1, f'webkit: opens on this dish {c}'); w.shot(OUT + '/webkit_dish.png')
    for k in range(2, 9): w.swipe(340, 300, 40, 300, 140); time.sleep(.45); c = rest(); step(c['i'] == k and c['off'] < 2, f'webkit: swipe {k} {c}')
    step(c['p'] == 'demo-tacos', f'webkit: after the last dish the next place {c}'); w.shot(OUT + '/webkit_next.png'); w.size(390, 690); time.sleep(.5); step(rest()['i'] == 8, 'webkit: the toolbar folds, the same card'); w.js("document.querySelector('.dishes-top button').click()"); time.sleep(1); step(w.js('return location.pathname') == '/place/demo-pizza', 'webkit: closes'); w.quit()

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
