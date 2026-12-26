#!/usr/bin/env python3
"""The mistakes that made the app feel broken, each as a yes or no. Same servers as smooth.py:  flock -o /tmp/browser.lock python3 test/smooth_checks.py [--base=..] [--fake=..]
Real touch events in Chromium. Exit code 1 when anything fails."""
import sys, time; sys.path.insert(0, __file__.rsplit('/', 1)[0]); import smooth as S
from playwright.sync_api import sync_playwright
bad, n = [], [0]
def step(ok, m):
    n[0] += 1; print('  ok  ' if ok else '  FAIL', m)
    if not ok: bad.append(m)
STUCK = "(()=>{const d=document.querySelector('[role=dialog]');return !!document.querySelector('[data-content]>[inert]')&&(!d||d.getBoundingClientRect().top>300&&!d.getAnimations().length)})()"
with sync_playwright() as pw:
    S.post('/__reset', {'scene': 'full', 'demo': True}); b = pw.chromium.launch(); Q = "document.querySelector('[data-testid=sheet-grab]')?.getBoundingClientRect().top"
    BK = '.layer [aria-label=Back]'
    # 1. a finger on a sheet that is on its way out
    stuck = []
    for how, wait in (('flick', 60), ('flick', 120), ('flick', 180), ('x', 60), ('x', 120), ('dim', 60), ('dim', 120)):
        p = S.Phone(b); p.go(S.PLACE, 2000); p.tap(".layer [aria-label^='Send ']"); p.g.wait_for_timeout(800); y = p.g.evaluate(Q) + 8
        if how == 'flick':
            p.touch('touchStart', 120, y)
            for i in range(1, 8): p.touch('touchMove', 120, y + i * 22); time.sleep(.012)
            p.touch('touchEnd')
        elif how == 'x': p.tap('[role=dialog] [aria-label=Close]')
        else: p.touch('touchStart', 100, 50); p.touch('touchEnd')
        p.g.wait_for_timeout(wait); t = p.g.evaluate(Q)
        if t is not None and t < 830: p.touch('touchStart', 60, t + 12); time.sleep(.03); p.touch('touchEnd')
        p.g.wait_for_timeout(1300)
        if p.g.evaluate(STUCK): stuck.append(f'{how} {wait}')
        p.close()
    step(not stuck, f'a second touch on a leaving sheet never freezes the app {stuck}')
    # 2. the strip at the left edge
    p = S.Phone(b); p.go(S.PLACE, 2000); x, y = p.at('.layer [aria-label=Back]'); r = p.g.evaluate("document.querySelector('.layer [aria-label=Back]').getBoundingClientRect().left")
    hits = p.g.evaluate("[...document.querySelectorAll('.layer button,.layer a')].filter(e=>e.getBoundingClientRect().left<18).length"); p.touch('touchStart', max(r + 1, 17), y); time.sleep(.05); p.touch('touchEnd'); p.g.wait_for_timeout(900); step(p.g.evaluate('location.pathname') == '/', f'the outer left part of the Back button works (it starts at {round(r)})'); p.close()
    p = S.Phone(b); p.go(S.PLACE, 2000); p.touch('touchStart', 9, 600)
    for i in range(1, 11): p.touch('touchMove', 9, 600 - 30 * i); time.sleep(.012)
    p.touch('touchEnd'); p.g.wait_for_timeout(700); top = p.g.evaluate("document.querySelector('.layer').scrollTop"); step(top > 120, f'a swipe up that starts at the left edge scrolls the page ({round(top)})'); p.close()
    # 3. back with the finger: the page that left never shows again
    p = S.Phone(b); p.go(S.PLACE, 2000); r = p.film(lambda: p.swipe(5, 300), 1200); xs = [q[1] for f in r['frames'] for q in f['p'] if q[0] == S.PLACE]; i = next((k for k, v in enumerate(xs) if v > 300), len(xs)); step(xs and max(xs) > 250 and all(v > 200 for v in xs[i:]) and p.g.evaluate('location.pathname') == '/', f'the page goes out once and stays out {xs[-4:]}')
    step(p.g.evaluate("[...document.querySelectorAll('[data-page],[data-navbar]')].every(e=>!e.style.transform)"), 'and everything under it stands straight again'); p.close()
    # 4. a tap while something still moves
    p = S.Phone(b); p.go('/', 6500)
    def quick(): p.tap('.tab[aria-label=Discover]'); time.sleep(.09); p.tap('.tab[aria-label=You]'); time.sleep(.09); p.tap('.tab[aria-label^=Friends]')
    p.film(quick, 900); step(p.g.evaluate('location.pathname') == '/friends', 'three tabs in a row: the last one shows'); p.close()
    left = []
    for wait in (0, 60, 120, 200, 300):
        p = S.Phone(b); p.go('/discover', 2000); p.speed(4); p.tap('[data-testid=place-row] button'); p.g.wait_for_selector(BK, state='attached'); p.g.wait_for_timeout(wait); at = p.at(BK); p.tap(BK); p.g.wait_for_timeout(1300)
        if p.g.evaluate('location.pathname') != '/discover' or p.g.evaluate("document.querySelectorAll('.layer').length"): left.append((wait, at, p.g.evaluate("[location.pathname,document.querySelectorAll('.layer').length]")))
        p.close()
    step(not left, f'Back while the page still comes in: back, once, nothing left over {left}')
    p = S.Phone(b); p.go('/discover', 2000); x, y = p.at('[data-testid=place-row] button'); h = p.g.evaluate('history.length')
    for _ in range(2): p.touch('touchStart', x, y); p.touch('touchEnd'); time.sleep(.05)
    p.g.wait_for_timeout(1000); step(p.g.evaluate("document.querySelectorAll('.layer').length") == 1 and p.g.evaluate('history.length') == h + 1, 'a double tap opens one page, not two'); p.close()
    # 5. the file with the sheets is not here (a slow line, a lost signal): something comes up, it closes, and everything still listens
    for how in ('slow', 'gone'):
        p = S.Phone(b); held = []; p.c.route('**/rest-*.js*', (lambda r: held.append(r)) if how == 'slow' else (lambda r: r.fulfill(status=404, body='')))
        p.go('/', 2500); p.tap("[data-tab=watch] .reel [aria-label^='Share'], [data-tab=watch] .reel [aria-label^='Send']"); p.g.wait_for_timeout(500 if how == 'slow' else 4500) # gone: the app starts again once by itself (later.jsx), on the same card
        up = p.g.evaluate("!!document.querySelector('[role=dialog]')")
        if up: p.g.evaluate("[...document.querySelectorAll('[role=dialog] button')].find(b=>b.textContent.trim()=='Close').click()"); p.g.wait_for_timeout(500)
        free = p.g.evaluate("!document.querySelector('[data-content]>[inert]')"); p.tap('.tab[aria-label^=Friends]'); p.g.wait_for_timeout(500)
        step((up or how == 'gone') and free and p.g.evaluate('location.pathname') == '/friends' and p.g.evaluate("document.querySelector('[data-page=\"/friends\"]').childElementCount>0"), f'sheet file {how}: a waiting sheet, it closes, the tabs work and are not white'); [r.continue_() for r in held]; p.close()
    # 6. a message covers no button of the clip, and a broken link says so
    p = S.Phone(b); p.go('/', 3500); p.tap("[data-tab=watch] .reel [aria-label^='Save ']"); p.g.wait_for_selector('[data-testid=toast]'); p.g.wait_for_timeout(400)
    over = p.g.evaluate("(()=>{const t=document.querySelector('[data-testid=toast]').getBoundingClientRect();return[...document.querySelectorAll('[data-tab=watch] .reel button,[data-navbar] button')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.width*r.height<90000&&r.left<t.right&&r.right>t.left&&r.top<t.bottom&&r.bottom>t.top}).map(e=>e.getAttribute('aria-label')||e.textContent)})()")
    p.g.screenshot(path='/tmp/sm/toast.png'); step(not over, f'the message covers no button {over}'); p.close()
    p = S.Phone(b); p.go('/place/nonsense', 2500); step('Nothing on this plate' in p.g.inner_text('body') and 'could not load' not in p.g.inner_text('body'), 'a broken link says there is nothing there'); p.close()
    # 7. the photo that grows into the page of a place is a photo from the first to the last frame, never the grey stand-in
    p = S.Phone(b); p.go('/discover', 2500)
    p.g.evaluate("window.__h=[];new MutationObserver(l=>l.forEach(m=>m.addedNodes.forEach(o=>{if(o.nodeType!==1||o.style.zIndex!=='46')return;const top=[...o.children].filter(c=>c.style.visibility!=='hidden').pop(),i=top.querySelector('img')||(top.matches('img')?top:null);__h.push(top.matches('.sk')?'grey':i&&!(i.complete&&i.naturalWidth)?'empty':'photo')}))).observe(document.body,{childList:true})")
    p.tap('[data-testid=place-row] button'); p.g.wait_for_timeout(900); h = p.g.evaluate('__h'); step(h == ['photo'], f'the growing photo is a photo {h}'); p.close()
    # 8. reduced motion: nothing slides
    p = S.Phone(b, motion='reduce'); p.go('/discover', 2000); r = p.film(lambda: p.tap('[data-testid=place-row] button'), 700); step(all(abs(q[1]) < 2 for f in r['frames'] for q in f['p']), 'with less motion no page slides'); p.close(); b.close()
print(f'{n[0]} checks, {len(bad)} fails'); sys.exit(1 if bad else 0)
