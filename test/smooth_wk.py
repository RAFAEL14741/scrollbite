#!/usr/bin/env python3
"""The same moves in real WebKit (Safari's family, not an iPhone), with the probe of smooth.py. Frames of each move, stopped on purpose, land in --out as one strip.
  flock -o /tmp/browser.lock xvfb-run -a -s "-screen 0 1400x1000x24" python3 test/smooth_wk.py [--base=..] [--out=DIR]"""
import io, json, os, sys, time; sys.path[:0] = [__file__.rsplit('/', 1)[0], '/home/claude/wk']; import smooth as S
from wk import WK
from PIL import Image
import base64
OUT = S.opt.get('--out', '/tmp/sm/wk'); os.makedirs(OUT, exist_ok=True); bad = []
def step(ok, m):
    print('  ok  ' if ok else '  FAIL', m)
    if not ok: bad.append(m)
w = WK(390, 844); S.post('/__reset', {'scene': 'full', 'demo': True})
OLD = json.dumps({'duelled': True, 'swiped': True, 'filmed': True, 'opens': 5, 'front': 'seen'})
def go(path, wait=3): w.go(S.BASE + '/manifest.webmanifest', .2); w.js("localStorage['sb-phone-v1']=arguments[0]", OLD); w.go(S.BASE + path + '#now=18:30', wait); w.js(S.PROBE)
SEE = "const l=[...document.querySelectorAll(arguments[0])],e=l.find(e=>!e.closest('[inert]')&&e.getBoundingClientRect().width),r=e?.getBoundingClientRect();if(e&&(r.top<60||r.bottom>740))e.scrollIntoView({block:'center'});return l.indexOf(e)"
def see(css): n = w.js(SEE, css); time.sleep(.4); return lambda: w.tap(css, n)
def film(act, ms=1.2): w.js('__film.on()'); act(); time.sleep(ms); return w.js('return __film.off()')
CLICK = "const e=[...document.querySelectorAll(arguments[0])].find(e=>!e.closest('[inert]')&&e.getBoundingClientRect().width);e.scrollIntoView({block:'nearest'});e.click();"
STOP = "const t=arguments[0];document.getAnimations().forEach(a=>{const e=a.effect;if(!e||!/^(page|tab|hero|fade|sheet)/.test(a.id)&&!(e.target?.getAttribute?.('role')==='dialog'))return;a.pause();a.currentTime=t})"
def strip(name, css, times=(1, 60, 140, 240, 380)): # tap, freeze, and look
    w.js(CLICK + STOP.replace('arguments[0]', 'arguments[1]'), css, times[0]); pics = []
    for t in times: w.js(STOP, t); time.sleep(.12); pics.append(Image.open(io.BytesIO(base64.b64decode(w.rq('GET', w.s + '/screenshot')))).convert('RGB').resize((260, 563)))
    w.js('document.getAnimations().forEach(a=>{try{a.finish()}catch{}})'); time.sleep(.4); s = Image.new('RGB', (len(pics) * 266, 563), '#777'); [s.paste(p, (i * 266, 0)) for i, p in enumerate(pics)]; s.save(f'{OUT}/{name}.png')
L = '.layer:not([inert]) '
for name, path, css in (('watch_place', '/', "[data-tab=watch] .reel [aria-label^='Open ']"), ('place_go', S.PLACE, L + "[aria-label^='Go there']"), ('sheet_open', S.PLACE, L + "[aria-label^='Send ']"), ('row_place', '/discover', '[data-testid=place-row] button'), ('tab_you', '/discover', '.tab[aria-label=You]'), ('map', '/discover', '[data-testid=map-bubble]')):
    go(path); r = film(see(css)); j = S.judge(r); print(name, {k: j[k] for k in ('frames', 'first', 'gap', 'empty', 'holes', 'back')}); step(j['empty'] == 0 and j['back'] == 0, f'{name}: no empty page, nothing comes back'); j['back'] and print([[f['t'], f['p']] for f in r['frames']])
    go(path); strip(name, css)
    if name in ('watch_place', 'place_go', 'row_place'): r = film(lambda: w.tap(L + '[aria-label=Back]')); j = S.judge(r); step(j['empty'] == 0 and j['back'] == 0, f'{name}, back: no empty page, the page does not flash back in'); (j['back'] or j['empty']) and print(j['empty'], j['back'], [[f['t'], f['p']] for f in r['frames']])
# Safari's own swipe and Back button: the address changes and the app shows the page at once, with no move of its own
go('/discover'); see('[data-testid=place-row] button')(); time.sleep(1); r = film(lambda: w.js('history.back()'), .9); xs = [p[1] for f in r['frames'] for p in f['p']]; step(w.js('return location.pathname') == '/discover' and all(abs(x) < 2 for x in xs), f'Safari goes back by itself: the app does not slide a second time {sorted(set(xs))[:6]}')
see('[data-testid=place-row] button')(); time.sleep(1); r = film(lambda: w.tap(L + '[aria-label=Back]')); xs = [p for f in r['frames'] for p in f['p'] if p[0] == 'ghost']; step(any(p[1] > 100 or p[3] < .9 for p in xs), 'our own Back button still has its move')
see('[data-testid=place-row] button')(); time.sleep(1); w.tap(L + "[aria-label^='Send ']"); time.sleep(.8); w.js('history.back()'); time.sleep(.35); step(w.js("return !document.querySelector('[role=dialog]')&&!document.querySelector('[data-content]>[inert]')&&location.pathname.startsWith('/place')"), 'Safari back with a sheet open: the sheet is gone at once, the page stays, the app listens')
w.quit(); print(len(bad), 'fails'); sys.exit(1 if bad else 0)
