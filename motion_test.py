# Motion test (ui-motion2). Expects `npx vite preview --port 4173` already running.
# Usage: python3 motion_test.py [width] [--frames]
# Checks that the new micro-animations really run (document.getAnimations(), ids from src/motion.jsx), that throwaway
# nodes (burst particles, roll ghosts) are removed, and that NOTHING is left running on a static screen after 3s
# except the allowed loops: Ken Burns on the active feed photo ('kb') and the SPIN halo ('breathe', only in the wheel
# sheet). --frames: slows every animation to 10% (CDP Animation.setPlaybackRate) and saves /tmp/qa/m2_<name>_<w>_<i>.png.
import sys, json, os
from playwright.sync_api import sync_playwright
W_ = int(sys.argv[1]) if len(sys.argv) > 1 and sys.argv[1].isdigit() else 390
FRAMES = '--frames' in sys.argv
os.makedirs('/tmp/qa', exist_ok=True)
log = []
def ok(n, c, extra=''): log.append(('PASS' if c else 'FAIL', n + (f' [{extra}]' if extra != '' else '')))
STATE = {'v': 6, 'onboarded': True, 'coachSeen': True, 'name': 'Rafa', 'diet': [], 'hood': 'All', 'cat': 'food', 'friends': {'maria': True, 'tony': True}}
ALLOWED = {'kb', 'breathe'}
ANIMS = "document.getAnimations().filter(a=>a.playState==='running').map(a=>a.id||a.animationName||('t:'+a.transitionProperty))"

def ctx_for(b, reduced=False):
    c = b.new_context(viewport={'width': W_, 'height': 844}, is_mobile=True, has_touch=True, device_scale_factor=2, reduced_motion='reduce' if reduced else 'no-preference')
    c.add_init_script("if(!sessionStorage.getItem('t')){sessionStorage.setItem('t','1');localStorage.setItem('scrollbite-v6', %r)}" % json.dumps(STATE))
    c.add_init_script("navigator.vibrate=(p)=>{(window.__vib=window.__vib||[]).push(p);return true}")
    c.grant_permissions(['clipboard-read', 'clipboard-write'])
    return c

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = ctx_for(b); pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
    cdp = ctx.new_cdp_session(pg)
    W = lambda ms=300: pg.wait_for_timeout(ms)
    A = lambda: pg.evaluate(ANIMS)
    # Highest number of running animations with this id seen over ms (sampled every frame).
    peak = lambda i, ms=900: pg.evaluate("([i,ms])=>new Promise(r=>{let m=0;const t0=performance.now();const f=()=>{m=Math.max(m,document.getAnimations().filter(a=>a.id===i&&a.playState==='running').length);performance.now()-t0<ms?requestAnimationFrame(f):r(m)};f()})", [i, ms])
    def idle(name, ms=3000):
        W(ms); left = [a for a in A() if a not in ALLOWED]
        ok(f'idle {name}: nothing left running after {ms/1000:.0f}s (allowed {sorted(ALLOWED)})', not left, left or A())
    def frames(name, act, n=5, step=110):
        if not FRAMES: return
        cdp.send('Animation.enable'); cdp.send('Animation.setPlaybackRate', {'playbackRate': 0.1})
        act()
        for i in range(n): W(step); pg.screenshot(path=f'/tmp/qa/m2_{name}_{W_}_{i}.png')
        cdp.send('Animation.setPlaybackRate', {'playbackRate': 1}); W(1200)
    try:
        pg.goto('http://localhost:4173/#now=14:00'); W(1800)
        reel = pg.locator('section.reel[data-active]')
        idle('feed (only Ken Burns)')
        # ---- heart: pop + particle burst, particles removed after
        reel.locator('[data-testid=like]').click(); W(60)
        a = A(); nb = pg.locator('[data-burst]').count()
        ok('heart pop runs', 'fx-pop' in a, a)
        ok('heart burst: 12 particles flying', nb == 1 and a.count('fx-burst') == 12, f'{nb} boxes, {a.count("fx-burst")} anims')
        ok('like count rolls (ghost + roll-in)', 'fx-roll-in' in a and pg.locator('[data-testid=like-count] [data-roll-ghost]').count() == 1)
        W(900); ok('burst + roll ghost removed after', pg.locator('[data-burst]').count() == 0 and pg.locator('[data-roll-ghost]').count() == 0)
        frames('heart', lambda: (reel.locator('[data-testid=like]').click(), W(300), reel.locator('[data-testid=like]').click()))
        # ---- save: bookmark drops
        reel.locator('[aria-label="save video"]').click(); W(60)
        ok('bookmark drop runs', 'fx-drop' in A(), A())
        ok('toast springs in', 'toast-in' in A())
        W(2400); ok('toast fades out (not just vanishes)', pg.locator('[data-testid=toast]').count() == 0)
        # ---- share icon nudge (delegated data-fx)
        reel.locator('[aria-label=share]').click(); W(60)
        a = A(); ok('share icon nudges', 'fx-nudge' in a, a)
        W(200); ok('sheet rows stagger in after it lands', A().count('sheet-row') >= 3, A().count('sheet-row'))
        W(700)
        pg.locator('[data-testid=copy-btn]').click(); W(120)
        ok('Copy link morphs to a popping check', pg.locator('[data-testid=copy-btn] [data-swap=d]').count() == 1 and pg.locator('[data-testid=copy-btn] .check-pop').count() == 1)
        ok('copy success haptic', pg.evaluate("(window.__vib||[]).some(v=>Array.isArray(v))"))
        W(900); ok('sheet closed after the check', pg.locator('[role=dialog]').count() == 0)
        # ---- X turns on close
        reel.locator('[aria-label=share]').click(); W(800)
        pg.click('[role=dialog] button[aria-label=Close]'); W(40)
        ok('X turns 90deg on close', 'fx-turn' in A(), A()); W(900)
        # ---- quick add: badge pops in, then bumps + rolls
        reel.locator('[data-testid=qa-add]').click(); W(80)
        a = A(); ok('bag badge pops in on first add', a.count('fx-pop-in') >= 1, a)
        ok('nav badge exists with the count', pg.locator('[data-navbar] [data-badge]').inner_text().strip() == '1')
        W(700)
        reel.locator('[data-testid=qa-plus]').click(); W(60)
        a = A(); ok('badge bumps + number rolls on +1', 'fx-pop' in a and 'fx-roll-in' in a and 'fx-plus' in a, a)
        ok('bag tab icon hops on add', 'fx-hop' in a)
        W(700); ok('badge shows 2, ghost gone', pg.locator('[data-navbar] [data-badge]').inner_text().strip() == '2' and pg.locator('[data-roll-ghost]').count() == 0)
        frames('badge', lambda: reel.locator('[data-testid=qa-plus]').click())
        reel.locator('[data-testid=qa-minus]').click(); W(60); ok('minus squashes (2 -> 1, icon becomes trash)', 'fx-squash' in A(), A()); W(600)
        # ---- dish pager: active dot is a pill via scale
        sc = pg.evaluate("getComputedStyle(document.querySelector('section.reel[data-active] .dot.on')).scale")
        ok('active pager dot stretched with scale (not width)', sc.startswith('2.4'), sc)
        # ---- Friends / For you underline springs
        x0 = pg.evaluate("getComputedStyle(document.querySelector('[data-testid=feed-uline]')).translate")
        pg.click('button:text-is("Friends")'); W(60)
        moving = pg.evaluate("document.querySelector('[data-testid=feed-uline]').getAnimations().length")
        W(600); x1 = pg.evaluate("getComputedStyle(document.querySelector('[data-testid=feed-uline]')).translate")
        ok('feed toggle underline slides (translate transition)', moving >= 1 and x0 != x1, f'{x0} -> {x1}')
        pg.click('button:text-is("For you")'); W(900)
        # ---- feed card activation entrance on scroll
        pg.evaluate("document.querySelector('.feed').scrollBy({top: document.querySelector('.feed').clientHeight})")
        n_in, n_rail = pg.evaluate("()=>new Promise(r=>{let m=0,k=0;const t0=performance.now();const f=()=>{const a=document.getAnimations().filter(a=>a.playState==='running');m=Math.max(m,a.filter(a=>a.id==='feed-in').length);k=Math.max(k,a.filter(a=>a.id==='rail-in').length);performance.now()-t0<1200?requestAnimationFrame(f):r([m,k])};f()})")
        ok('new active card: info panel lines slide in (5+)', n_in >= 5, n_in)
        ok('new active card: action rail slides in (one layer)', n_rail == 1, n_rail); W(800)
        pg.evaluate("document.querySelector('.feed').scrollBy({top: -document.querySelector('.feed').clientHeight})"); W(1200)
        # ---- tab bar: indicator + icon hop + label fade
        t0 = pg.evaluate("getComputedStyle(document.querySelector('[data-testid=tab-ind]')).translate")
        pg.click('button[aria-label=Explore]'); W(60)
        a = A(); ok('tab icon hops + label fades', 'fx-hop' in a and 'tab-label' in a, a)
        ok('tab indicator is moving', pg.evaluate("document.querySelector('[data-testid=tab-ind]').getAnimations().length") >= 1)
        W(700); t1 = pg.evaluate("getComputedStyle(document.querySelector('[data-testid=tab-ind]')).translate")
        ok('tab indicator moved by translate', t0 != t1, f'{t0} -> {t1}')
        ok('Explore sections stagger in (rise)', 'rise' in a, a)
        frames('tab', lambda: pg.click('button[aria-label=List]'))
        if FRAMES: pg.click('button[aria-label=Explore]'); W(900)
        idle('Explore')
        # Explore: product card heart burst + plus morph
        pg.evaluate("document.querySelector('[data-testid=popular]').scrollIntoView({block:'center'})"); W(500)
        h = pg.locator('[data-testid=product-card] button[aria-label^="save "]').first
        h.click(); W(60); ok('product heart pops + bursts', 'fx-pop' in A() and pg.locator('[data-burst]').count() == 1, A())
        W(900)
        add = pg.locator('[data-testid=product-card] button[aria-label^="add "]').first
        add.click(); W(100)
        ok('product + morphs to a check', add.get_attribute('data-added') == 'true' and add.locator('.check-pop').count() == 1)
        W(1500); ok('+ comes back after 1.2s', add.get_attribute('data-added') is None)
        frames('product', lambda: (h.click(), W(1200), h.click()))
        # ---- List tab: stagger (CSS rise), seg underline
        pg.click('button[aria-label=List]'); W(80)
        a = A(); ok('List rows stagger in (rise)', 'rise' in a, a)
        s0 = pg.evaluate("getComputedStyle(document.querySelector('[data-testid=seg-ind]')).translate")
        pg.click('button[role=tab]:has-text("Dishes")'); W(600)
        ok('segmented control underline slides', s0 != pg.evaluate("getComputedStyle(document.querySelector('[data-testid=seg-ind]')).translate"))
        idle('List')
        # ---- You: bell wiggle (unread) + stats
        pg.click('button[aria-label=You]'); W(120)
        a = A(); ok('bell wiggles once (unread)', 'fx-wiggle' in a or pg.locator('[aria-label=notifications] [data-badge]').count() == 0, a)
        idle('You')
        # ---- Bag tab: cards stagger
        pg.click('button[aria-label=Bag]'); W(80); ok('Bag cards stagger in', 'rise' in A(), A()); idle('Bag')
        # ---- Spin: halo breathes (only allowed loop), pauses while hidden
        pg.click('button[aria-label=Explore]'); W(800)
        pg.evaluate("document.querySelector('.screen').scrollTop=0"); W(200)
        pg.click('[data-testid=spin-open]'); W(1000)
        ok('SPIN halo breathes while idle', 'breathe' in A(), A())
        frames('spin', lambda: None, n=3, step=200)
        idle('spin sheet (only the halo)')
        pg.click('[data-testid=spin-go]'); W(300)
        ok('halo gone while spinning', 'breathe' not in A())
        W(1200); ok('pointer flapper ticks', pg.evaluate("new Promise(r=>{let n=0;const t=setInterval(()=>{if(document.getAnimations().some(a=>a.id==='flapper')){clearInterval(t);r(true)}if(++n>60){clearInterval(t);r(false)}},10)})"))
        W(3200)
        ok('winner card lands', pg.locator('[data-testid=spin-result]').count() == 1)
        pg.keyboard.press('Escape'); W(900)
        # ---- swipe a toast away
        pg.click('button[aria-label=Watch]'); W(900)
        pg.locator('section.reel[data-active] [aria-label="save video"]').click(); W(500)
        t = pg.locator('[data-testid=toast]'); bb = t.bounding_box()
        if bb:
            x, y = bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2
            pg.mouse.move(x, y); pg.mouse.down()
            for i in range(1, 8): pg.mouse.move(x + i * 18, y); W(16)
            pg.mouse.up(); W(400)
        ok('toast swipes away', pg.locator('[data-testid=toast]').count() == 0)
        frames('toast', lambda: pg.locator('section.reel[data-active] [aria-label="save video"]').click(), n=4, step=150)
        idle('feed after everything')
        ok('no console errors', not errs, errs)
        # ---- reduced motion: no movement helpers run, state still changes
        rc = ctx_for(b, reduced=True); rp = rc.new_page(); rerrs = []
        rp.on('pageerror', lambda e: rerrs.append(str(e)))
        rp.goto('http://localhost:4173/#now=14:00'); rp.wait_for_timeout(1500)
        rr = rp.locator('section.reel[data-active]')
        rr.locator('[data-testid=like]').click(); rp.wait_for_timeout(60)
        ra = rp.evaluate(ANIMS)
        ok('reduced: like works, no burst/pop/roll', rr.locator('[data-testid=like]').get_attribute('aria-pressed') == 'true' and rp.locator('[data-burst]').count() == 0 and not any(x.startswith('fx-') for x in ra), ra)
        rp.click('button[aria-label=Explore]'); rp.wait_for_timeout(60)
        ra = rp.evaluate(ANIMS); ok('reduced: tab change has no hop / stagger', not any(x in ('fx-hop', 'rise') for x in ra), ra)
        rp.wait_for_timeout(3000); ok('reduced: nothing running on Explore after 3s', not rp.evaluate(ANIMS), rp.evaluate(ANIMS))
        ok('reduced: no errors', not rerrs, rerrs)
    except Exception as e:
        ok('exception: ' + str(e).split('\n')[0], False)
    b.close()
for st, n in log: print(st, n)
print(f"{sum(1 for s in log if s[0] == 'PASS')}/{len(log)} passed")
