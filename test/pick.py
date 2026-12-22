#!/usr/bin/env python3
"""Pick, Discover and What I skip in a real browser, against the fake server with its own neighbourhood of made-up places.
  SB_PORT=5510 python3 test/pick.py [--nobuild] [--only=duel,flow,...] [--out=DIR]      Exit code 1 when anything fails."""
import json, os, sys, time, random
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
only = next((a.split('=')[1].split(',') for a in sys.argv if a.startswith('--only=')), None)
out = next((a.split('=')[1] for a in sys.argv if a.startswith('--out=')), '/tmp/scrollbite-pick'); sys.argv = [a for a in sys.argv if not a.startswith('--only')]
import types; T = types.ModuleType('tour'); T.__file__ = os.path.join(ROOT, 'tour.py') # its helpers, without running it
exec(compile(open(T.__file__).read().split('\nstart(); only')[0], T.__file__, 'exec'), T.__dict__)
from playwright.sync_api import sync_playwright
os.makedirs(out, exist_ok=True)
H = (40.0362, -75.0465)
def P(i, name, cuisine, hours, m, kind='restaurant', **k): # m = how far, in walking minutes
    d = m / 1.25 / 20 / 69.0; return {'type': 'node', 'id': i, 'lat': H[0] + d * (1 if i % 2 else -1), 'lon': H[1], 'tags': {'name': name, 'amenity': kind, **({'cuisine': cuisine} if cuisine else {}), **({'opening_hours': hours} if hours else {}), **k}}
TOWN = [P(201, "Gino's Pizza", 'pizza', 'Mo-Su 11:00-23:00', 7), P(202, "Domino's", 'pizza', 'Mo-Su 10:00-01:00', 3), P(203, 'Taqueria Sol', 'mexican', 'Mo-Su 11:00-22:00', 9), P(204, 'Golden Wok', 'chinese', 'Mo-Su 11:00-23:30', 5),
        P(205, 'Sakura', 'sushi', 'Mo-Su 12:00-22:00', 11), P(206, 'Corner Grill', 'american', 'Mo-Su 11:00-21:00', 10), P(207, 'Al Noor Halal', 'kebab', 'Mo-Su 11:00-04:00', 8, 'fast_food', **{'diet:halal': 'only'}), P(208, 'Bun Brothers', 'burger', 'Mo-Su 11:00-24:00', 6),
        P(209, 'Steve Steaks', 'cheesesteak', 'Mo-Su 10:00-03:00', 12), P(210, 'Penns Diner', 'diner', 'Mo-Su 06:00-15:00', 9), P(211, 'Morning Cup', 'coffee_shop', 'Mo-Su 06:30-17:00', 4, 'cafe'), P(212, 'Sweet Ring', 'donut', 'Mo-Su 05:00-20:00', 6, 'fast_food'),
        P(213, 'Wing House', 'chicken', 'Mo-Su 11:00-02:00', 10, 'fast_food'), P(214, 'Bombay House', 'indian', 'Mo-Su 11:30-22:00', 11), P(215, 'Nonna Lucia Ristorante', 'italian', 'Mo-Su 16:00-22:00', 12), P(216, 'Green Leaf Salad', 'salad', 'Mo-Su 09:00-20:00', 8),
        P(217, 'No Hours Noodle Bar', 'noodle', None, 5, phone='+1 215 555 0117'), P(218, 'The Night Bar', None, 'Mo-Su 16:00-02:00', 4, 'bar'), P(219, 'Slice of Rhawn Street Pizza and Pasta', 'pizza', 'Mo-Su 11:00-24:00', 11), P(220, 'Third Pizza', 'pizza', 'Mo-Su 11:00-23:00', 12), P(221, 'Fourth Pizza', 'pizza', 'Mo-Su 11:00-22:30', 14)]
def town(c, places=TOWN):
    def answer(r):
        q = r.request.post_data or ''; import urllib.parse as u; q = u.unquote_plus(q)
        import re; m = re.search(r'(node|way)\((\d+)\)', q); l = [e for e in places if str(e['id']) == m.group(2)] if m else places
        r.fulfill(json={'elements': l}, headers={'access-control-allow-origin': '*'})
    c.route('**/overpass*', answer)
    c.add_init_script("if(location.protocol=='http:'&&!localStorage.getItem('sb-phone-v1'))localStorage.setItem('sb-phone-v1',JSON.stringify({loc:true,locAsked:true}))")
def go(pg, path='/pick', at='18:30', wait=1500): pg.goto('about:blank'); pg.goto(f'{T.BASE}{path}#now={at}'); pg.wait_for_timeout(wait)
def foods(pg): return pg.eval_on_selector_all('[data-page="/pick"] .duel-hit', 'l=>l.map(e=>e.dataset.food)')
def look(pg, name): f = f'{out}/{name}.png'; pg.screenshot(path=f); return f
PART = {}
def part(f): PART[f.__name__] = f; return f
def run():
    with sync_playwright() as p:
        b = p.chromium.launch()
        for n, f in PART.items():
            if only and n not in only: continue
            t = time.time(); T.reset('empty'); f(b); print(f'  {n} {time.time()-t:.0f}s', flush=True)
        b.close()
    for e in dict.fromkeys(T.errs): T.fail('console: ' + e)
    print(f'{T.steps[0]} checks, {len(T.fails)} failed'); sys.exit(1 if T.fails else 0)

def tap(pg, name, wait=650): T.B(pg, name).first.click(); pg.wait_for_timeout(wait)
def one(pg): return pg.locator('[data-now] [data-testid=one]')
@part
def duel(b):
    for W, Hh in ((390, 844), (320, 568), (1280, 800), (844, 390)):
        c = T.ctx_of(b, W, Hh); town(c); pg = T.page_of(c, f'duel {W}'); go(pg); look(pg, f'a_{W}')
        for i in range(3): pg.locator('[data-now] .duel-hit').nth(1 if i else 0).click(); pg.wait_for_timeout(500); look(pg, f'a{i + 1}_{W}')
        pg.wait_for_timeout(500); look(pg, f'b_{W}'); c.close()
@part
def one_(b): # pizza has five places: the longest way through
    for W, Hh in ((390, 844), (320, 568), (1280, 800), (844, 390)):
        c = T.ctx_of(b, W, Hh); town(c); pg = T.page_of(c, f'one {W}'); go(pg)
        for i in range(6):
            if one(pg).count(): break
            l = foods(pg); pg.locator(f'[data-now] [data-food={"pizza" if "pizza" in l else l[0]}]').click(); pg.wait_for_timeout(600)
        look(pg, f'c1_{W}'); tap(pg, 'Another one'); look(pg, f'c2_{W}'); tap(pg, 'Another one'); look(pg, f'c3_{W}'); tap(pg, 'See them together'); look(pg, f'c4_{W}'); c.close()
@part
def group(b):
    for W, Hh in ((390, 844), (320, 568), (1280, 800)):
        c = T.ctx_of(b, W, Hh); town(c); pg = T.page_of(c, f'group {W}'); go(pg); tap(pg, 'Not just me'); pg.locator('.group-tile').nth(0).click(); pg.locator('.group-tile').nth(3).click(); pg.wait_for_timeout(300); look(pg, f'g_{W}'); tap(pg, 'Pick from the rest'); look(pg, f'g2_{W}'); c.close()
@part
def shut(b):
    day = [e for e in TOWN if e['id'] in (201, 210, 211, 217, 203)]
    for W, Hh in ((390, 844), (320, 568)):
        c = T.ctx_of(b, W, Hh); town(c, day); pg = T.page_of(c, f'shut {W}'); go(pg, at='02:00'); look(pg, f's_{W}'); tap(pg, 'Show what we know'); look(pg, f's2_{W}'); c.close()
@part
def discover(b):
    for W, Hh in ((390, 844), (320, 568), (1280, 800)):
        c = T.ctx_of(b, W, Hh); town(c); pg = T.page_of(c, f'discover {W}'); go(pg, '/discover', '15:05'); look(pg, f'd_{W}'); T.step('tonight' in pg.get_by_role('heading', level=1).inner_text().lower(), 'Tonight from 3pm')
        pg.get_by_label('Find a place by name').click(); pg.wait_for_timeout(400); look(pg, f'd2_{W}'); T.B(pg, 'Cancel').click(); pg.wait_for_timeout(300); pg.evaluate("document.querySelector('[data-testid=near]').scrollIntoView()"); pg.wait_for_timeout(300); look(pg, f'd3_{W}'); T.check(pg, f'discover {W}', W < 768)
        go(pg, '/discover', '18:30'); T.B(pg, 'Help me pick').first.click(); pg.wait_for_timeout(700); T.step(pg.url.split('#')[0].endswith('/pick'), "Can't decide opens Pick"); c.close()

NOW = {'12:30': 750, '18:30': 1110, '23:10': 1390, '02:00': 120, '07:30': 450}
def is_open(name, at): # what the hours of this town say, 20 minutes after you get there
    e = next(x for x in TOWN if x['tags']['name'] == name); h = e['tags'].get('opening_hours')
    if not h: return None
    a, b = [int(x[:2]) * 60 + int(x[3:]) for x in h.split(' ')[1].split('-')]; b += 1440 if b <= a else 0; m = abs(e['lat'] - H[0]) * 69 * 25
    return any(a <= t and b >= t + m + 20 - 1 for t in (NOW[at], NOW[at] + 1440))
def name_of(pg): return pg.locator('[data-now] [data-testid=one] h1').inner_text().strip()
@part
def hours(b): # 20 random ways through at five times of day: three taps at most, never a closed place, never an unknown one after 9pm
    random.seed(4); c = T.ctx_of(b); town(c); pg = T.page_of(c, 'hours')
    for at in NOW:
        seen = set()
        for i in range(20 if '--long' in sys.argv else 8):
            go(pg, at=at, wait=250); pg.wait_for_function("document.querySelector('[data-now] .duel-hit,[data-now] [data-testid=one] h1,[data-now] [data-testid=shut]')"); n = 0
            while pg.locator('[data-now] .duel-hit').count() and n < 6:
                was = foods(pg); T.step(len(set(was)) == 2, f'{at}: two foods {was}'); x = random.random(); (pg.locator('[data-now] .duel-pill') if x > .85 else pg.locator('[data-now] .duel-hit').nth(int(x * 2.3) % 2)).click(); n += 1; pg.wait_for_timeout(330)
            pg.wait_for_function("document.querySelector('[data-now] [data-testid=one] h1,[data-now] [data-testid=shut]')")
            if one(pg).count():
                nm = name_of(pg); real = next(e['tags']['name'] for e in TOWN if e['tags']['name'].lower() == nm.lower()); o = is_open(real, at); seen.add(real)
                T.step(n <= 4, f'{at}: {n} taps'); T.step(o or (o is None and at not in ('23:10', '02:00')), f'{at}: {real} is not open'); T.step('Bar' not in real or 'Noodle' in real, f'no bar for a guest: {real}')
        look(pg, 'h_' + at.replace(':', '')); print('   ', at, sorted(seen)); T.step(len(seen) >= (2 if at == '02:00' else 3), f'{at}: always the same places {seen}')
    c.close()
@part
def back(b): # the phone's Back takes back one tap, then one screen, then leaves
    c = T.ctx_of(b); town(c); pg = T.page_of(c, 'back'); pg.goto(T.BASE + '/discover#now=18:30'); pg.wait_for_timeout(900); T.B(pg, 'Help me pick').first.click(); pg.wait_for_timeout(1000)
    w = [foods(pg)]; pg.locator('[data-now] .duel-hit').nth(0).click(); pg.wait_for_timeout(600); w.append(foods(pg)); pg.locator('[data-now] .duel-hit').nth(1).click(); pg.wait_for_timeout(600); w.append(foods(pg)); T.step(w[0][0] == w[1][0] and w[1][1] == w[2][1], f'the one you keep stays where it is {w}')
    T.step(pg.evaluate("document.activeElement.dataset.food") == w[2][0], 'the focus is on the new food')
    pg.go_back(); pg.wait_for_timeout(500); T.step(foods(pg) == w[1], 'Back: one tap'); pg.go_back(); pg.wait_for_timeout(500); T.step(foods(pg) == w[0], 'Back: two taps'); pg.locator('[data-now] .duel-hit').nth(0).click(); pg.wait_for_timeout(600)
    while pg.locator('[data-now] .duel-hit').count(): pg.locator('[data-now] .duel-hit').nth(0).click(); pg.wait_for_timeout(600)
    n = name_of(pg); T.B(pg, 'Go there').click(); pg.wait_for_timeout(800); T.step('/go/node-' in pg.url, 'Go there opens the way'); pg.go_back(); pg.wait_for_timeout(700); T.step(pg.url.split('#')[0].endswith('/pick') and name_of(pg) == n, 'and Back is the same place')
    pg.go_back(); pg.wait_for_timeout(600); T.step(len(foods(pg)) == 2, 'Back from the place: the last two foods'); T.B(pg, 'Close').click(); pg.wait_for_timeout(600); T.step(pg.url.split('#')[0].endswith('/discover'), f'the cross leaves: {pg.url}')
    T.step(not [x for x in T.log() if x['method'] == 'POST' and not x['url'].startswith('/rest/v1/rpc') and '/overpass' not in x['url']], 'a guest picks without sending anything about themselves'); c.close()
@part
def rules(b):
    phone = lambda **k: "localStorage.setItem('sb-phone-v1',JSON.stringify(" + json.dumps({'loc': True, 'locAsked': True, **k}) + "))"
    def first(places, food, **k):
        c = T.ctx_of(b); c.add_init_script("if(location.protocol=='http:')" + phone(**k)); town(c, places); pg = T.page_of(c, 'rules'); go(pg)
        while pg.locator('[data-now] .duel-hit').count(): l = foods(pg); pg.locator(f'[data-now] [data-food={food if food in l else l[0]}]').click(); pg.wait_for_timeout(600)
        return c, pg
    few = [e for e in TOWN if e['id'] in (201, 202, 204, 207)]
    c, pg = first(few, 'pizza'); T.step(name_of(pg).lower() == "domino's", 'every place the same by default: the closest'); T.B(pg, 'Another one').click(); pg.wait_for_timeout(600); T.B(pg, 'See them together').click(); pg.wait_for_timeout(500); T.B(pg, 'How we pick').click(); t = pg.get_by_test_id('how').inner_text(); T.step('count the same' in t and 'Nobody can pay' in t and 'after' not in t, t); T.check(pg, 'your two', True); c.close()
    c, pg = first(few, 'pizza', localFirst=True); T.step(name_of(pg).lower() == "gino's pizza", 'Local places first: the chain after'); T.B(pg, 'Another one').click(); pg.wait_for_timeout(600); T.B(pg, 'See them together').click(); pg.wait_for_timeout(500); T.B(pg, 'How we pick').click(); T.step('come after local places' in pg.get_by_test_id('how').inner_text(), 'and it says so'); c.close()
    c, pg = first(TOWN, 'halal', skip=['nothalal']); T.step(name_of(pg) == 'AL NOOR HALAL' or name_of(pg) == 'Al Noor Halal', 'only halal'); T.step('Only 1 place near you says halal.' in pg.inner_text('[data-now]'), 'and it says how few'); T.step(not any('nothalal' in x['url'] + x['body'] for x in T.log()), 'what you skip never leaves the phone'); look(pg, 'skip_one'); c.close()
    c, pg = first([e for e in TOWN if e['id'] == 217], 'noodles'); T.step(T.B(pg, 'Call first').count() == 0 and pg.get_by_role('link', name='Call first').get_attribute('href') == 'tel:+12155550117' and 'hours not listed' in pg.inner_text('[data-now]'), 'hours unknown: call first'); look(pg, 'call'); T.check(pg, 'call first', True); c.close()
    c = T.ctx_of(b); town(c, []); pg = T.page_of(c, 'nothing'); go(pg, wait=2500); T.step(pg.get_by_test_id('shut').count() == 1, 'an empty map'); look(pg, 'empty'); c.close()
    c = T.ctx_of(b); c.route('**/overpass*', lambda r: r.abort()); pg = T.page_of(c, 'dead'); go(pg, wait=2500); look(pg, 'dead'); T.step(T.B(pg, 'Try again').count() == 1, 'the map did not answer'); c.close()
@part
def sizes(b):
    for W, Hh in ((390, 844), (320, 568), (430, 932), (844, 390), (1280, 800)):
        c = T.ctx_of(b, W, Hh); town(c); pg = T.page_of(c, f'sizes {W}'); touch = W < 900; go(pg); T.check(pg, f'pick {W}', touch); i = 0
        while pg.locator('[data-now] .duel-hit').count(): l = foods(pg); pg.locator(f'[data-now] [data-food={"pizza" if "pizza" in l else l[0]}]').click(); pg.wait_for_timeout(600)
        T.check(pg, f'one {W}', touch); bx = pg.locator('[data-now] .bite').first.bounding_box(); T.step(bx['y'] + bx['height'] <= Hh, f'{W}: Go there is on the screen'); T.B(pg, 'Another one').click(); pg.wait_for_timeout(600); T.check(pg, f'two {W}', touch); bx = pg.locator('[data-now] .bite').first.bounding_box(); T.step(bx['y'] + bx['height'] <= Hh, f'{W}: Go there is on the screen with choices')
        go(pg); T.B(pg, 'Not just me').click(); pg.wait_for_timeout(600); T.check(pg, f'group {W}', touch); go(pg, at='04:30'); T.check(pg, f'shut {W}', touch); c.close()
@part
def member(b): # a friend went, a clip exists: that is the reason, and their clip plays
    T.reset('full'); c = T.ctx_of(b); pg = T.page_of(c, 'member'); T.login(pg); pg.evaluate("localStorage.setItem('sb-phone-v1',JSON.stringify({loc:true,locAsked:true}))"); go(pg, wait=2200)
    while pg.locator('[data-now] .duel-hit').count(): l = foods(pg); pg.locator(f'[data-now] [data-food={"tacos" if "tacos" in l else l[0]}]').click(); pg.wait_for_timeout(700)
    look(pg, 'member'); print('   ', pg.inner_text('[data-now]').replace(chr(10), ' | ')[:200]); c.close()

@part
def watchcard(b):
    for W, Hh in ((390, 844), (320, 568)):
        c = T.ctx_of(b, W, Hh); town(c); c.add_init_script("if(location.protocol=='http:'&&!sessionStorage.n){sessionStorage.n=1;localStorage.setItem('sb-phone-v1',JSON.stringify({loc:true,locAsked:true}))}"); pg = T.page_of(c, f'card {W}'); go(pg, '/', wait=3000); n = pg.locator('[data-testid=duel-card]').count(); T.step(n == 1, 'the duel stands on Watch')
        pg.evaluate("document.querySelector('[data-testid=duel-card]')?.scrollIntoView({behavior:'instant'})"); pg.wait_for_timeout(1500); look(pg, f'w_{W}')
        for i in range(3): pg.locator('[data-testid=duel-card] .duel-hit').nth(i % 2).click(); pg.wait_for_timeout(700)
        pg.wait_for_timeout(600); T.step(pg.url.split('#')[0].endswith('/pick') and one(pg).count() == 1, 'and ends at one place'); look(pg, f'w2_{W}'); c.close()

@part
def skip(b): # needs `skip` in src/Sheets.jsx (NEEDS.md); without it there is nothing to test
    if 'Skip' not in open(ROOT + '/src/Sheets.jsx').read(): print('    skipped: the sheet is not in Sheets.jsx yet'); return
    for W, Hh in ((390, 844), (320, 568)):
        c = T.ctx_of(b, W, Hh); town(c, [e for e in TOWN if e['id'] in (201, 202, 203, 207)]); pg = T.page_of(c, f'skip {W}'); go(pg)
        while pg.locator('[data-now] .duel-hit').count(): l = foods(pg); pg.locator(f'[data-now] [data-food={"pizza" if "pizza" in l else l[0]}]').click(); pg.wait_for_timeout(600)
        T.B(pg, 'Another one').click(); pg.wait_for_timeout(600); T.B(pg, 'See them together').click(); pg.wait_for_timeout(500); look(pg, f'k0_{W}'); T.B(pg, 'What I skip').click(); pg.wait_for_timeout(600); pg.get_by_role('checkbox', name='Anything not halal').click(); pg.wait_for_timeout(300)
        T.step('Only 1 place near you says halal' in pg.get_by_test_id('skip-count').inner_text(), 'the sheet counts honestly'); look(pg, f'k_{W}'); T.B(pg, 'Done').click(); pg.wait_for_timeout(500); T.step(pg.evaluate("JSON.parse(localStorage.getItem('sb-phone-v1')).skip[0]") == 'nothalal', 'kept on the phone'); pg.wait_for_timeout(500); T.step(one(pg).count() == 1 and name_of(pg).lower() == 'al noor halal', 'and Pick asks again with what is left'); look(pg, f'k2_{W}'); c.close()

@part
def speed(b): # from the tap on the middle button to two foods you can tap, and how long the phone is busy with one turn (this machine, no phone)
    c = T.ctx_of(b, motion='no-preference'); town(c); pg = T.page_of(c, 'speed'); pg.goto(T.BASE + '/discover#now=18:30'); pg.wait_for_timeout(9000)
    pg.evaluate("window.__l=[];new PerformanceObserver(l=>l.getEntries().forEach(e=>__l.push(Math.round(e.duration)))).observe({type:'longtask'})")
    ms = pg.evaluate("(async()=>{const t=performance.now();document.querySelector('[data-testid=cant-decide]').click();while(!document.querySelector('[data-now] .duel-hit'))await new Promise(requestAnimationFrame);return performance.now()-t})()"); pg.wait_for_timeout(900)
    a = pg.evaluate("__l.splice(0)"); fr = pg.evaluate("(async()=>{const f=[];let on=true,l=performance.now();const s=t=>{f.push(t-l);l=t;on&&requestAnimationFrame(s)};requestAnimationFrame(s);document.querySelector('[data-now] .duel-hit').click();await new Promise(r=>setTimeout(r,650));on=false;return f.slice(1).map(Math.round)})()"); turn = pg.evaluate("__l")
    print(f'    open {ms:.0f} ms, long tasks {a}; one turn: {len(fr)} frames, worst {max(fr)} ms, long tasks {turn}'); T.step(ms < 700, f'Pick opens in {ms:.0f} ms'); c.close()

FILM = '--film' in sys.argv
def film(pg, name, act, n=12, ms=520, slow=.06): # every step of a movement, slowed down so that no frame is missed
    cdp = pg.context.new_cdp_session(pg); cdp.send('Animation.enable'); cdp.send('Animation.setPlaybackRate', {'playbackRate': slow}); t0 = time.time(); act(); fs = []
    for i in range(n):
        d = t0 + ms / 1000 / slow * (i + .4) / n - time.time()
        if d > 0: pg.wait_for_timeout(d * 1000)
        fs.append(look(pg, f'film_{name}_{i:02d}'))
    cdp.send('Animation.setPlaybackRate', {'playbackRate': 1}); T.contact(fs, f'{out}/film_{name}.jpg', 6); pg.wait_for_timeout(700); cdp.detach()
@part
def filming(b):
    if not FILM: return
    c = T.ctx_of(b, 390, 844, motion='no-preference'); town(c); pg = T.page_of(c, 'film'); pg.goto(T.BASE + '/#now=18:30'); pg.wait_for_timeout(1500)
    go(pg); hit = lambda i: pg.locator('[data-now] .duel-hit').nth(i)
    def press(): b = hit(1).bounding_box(); pg.mouse.move(b['x'] + 100, b['y'] + 200); pg.mouse.down()
    film(pg, '1press', press, 6, 260); film(pg, '2turn', pg.mouse.up, 12, 480); film(pg, '3turn_top', lambda: hit(0).click(), 12, 480); film(pg, '4answer', lambda: hit(1).click(), 18, 900)
    film(pg, '5another', lambda: T.B(pg, 'Another one').or_(T.B(pg, 'Something else')).first.click(), 12, 460); pg.go_back(); pg.wait_for_timeout(500); look(pg, 'film_back'); c.close()
if __name__ == '__main__': T.start(); run()
