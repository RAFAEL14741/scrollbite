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
        P(213, 'Wing House', 'chicken', 'Mo-Su 11:00-02:00', 10, 'fast_food'), P(214, 'Bombay Bowl House', 'indian', 'Mo-Su 11:30-22:00', 11), P(215, 'Nonna Lucia Ristorante', 'italian', 'Mo-Su 16:00-22:00', 12), P(216, 'Green Leaf Salad', 'salad', 'Mo-Su 09:00-20:00', 8),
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
        for i in range(3): pg.locator('.duel-hit').nth(1 if i else 0).click(); pg.wait_for_timeout(500); look(pg, f'a{i + 1}_{W}')
        pg.wait_for_timeout(500); look(pg, f'b_{W}'); c.close()
@part
def one_(b): # pizza has five places: the longest way through
    for W, Hh in ((390, 844), (320, 568), (1280, 800), (844, 390)):
        c = T.ctx_of(b, W, Hh); town(c); pg = T.page_of(c, f'one {W}'); go(pg)
        for i in range(6):
            if one(pg).count(): break
            l = foods(pg); pg.locator(f'[data-food={"pizza" if "pizza" in l else l[0]}]').click(); pg.wait_for_timeout(600)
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
