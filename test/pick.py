#!/usr/bin/env python3
"""Pick, Discover and What I skip in a real browser, against the fake server with its own neighbourhood of made-up places.
  SB_PORT=5510 python3 test/pick.py [--nobuild] [--only=duel,flow,...] [--out=DIR]      Exit code 1 when anything fails."""
import json, os, sys, time, random
sys.argv_ = sys.argv[:]; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.dirname(HERE))
only = next((a.split('=')[1].split(',') for a in sys.argv if a.startswith('--only=')), None)
out = next((a.split('=')[1] for a in sys.argv if a.startswith('--out=')), '/tmp/scrollbite-pick'); sys.argv = [a for a in sys.argv if not a.startswith('--only')]
import tour as T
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

@part
def duel(b):
    for W, Hh in ((390, 844), (320, 568), (1280, 800), (844, 390)):
        c = T.ctx_of(b, W, Hh); town(c); pg = T.page_of(c, f'duel {W}'); go(pg); look(pg, f'a_{W}'); print(foods(pg)); c.close()
if __name__ == '__main__': T.start(); run()
