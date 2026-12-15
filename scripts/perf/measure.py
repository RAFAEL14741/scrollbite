# ScrollBite perf harness. Usage: python3 measure.py <label> [--react]
# Mobile 390x844, DSF 3, touch, CPU throttled 4x. Per scenario: rAF frame gaps, long tasks, CDP metrics deltas,
# React commits (via a tiny devtools hook; --react also counts function components that re-rendered per commit).
import sys, json, time, statistics
from playwright.sync_api import sync_playwright

LABEL = sys.argv[1] if len(sys.argv) > 1 else 'run'
REACT = '--react' in sys.argv
URL = 'http://localhost:4173/#now=14:00'

INIT = r"""
(() => {
  try { if (!localStorage.getItem('scrollbite-v6')) localStorage.setItem('scrollbite-v6', JSON.stringify({v:6, onboarded:true, coachSeen:true, name:'T', diet:[], hood:'All', cat:'food', friends:{maria:true,tony:true}})) } catch {}
  const P = window.__perf = { gaps: [], lt: [], commits: 0, rendered: 0, on: false };
  let last = 0;
  const loop = t => { if (P.on && last) P.gaps.push(t - last); last = t; requestAnimationFrame(loop) };
  requestAnimationFrame(loop);
  try { new PerformanceObserver(l => { if (P.on) l.getEntries().forEach(e => P.lt.push(e.duration)) }).observe({ type: 'longtask', buffered: false }) } catch {}
  const DEEP = %s;
  const seen = new WeakMap();
  const walk = f => { let n = 0; const st = [f]; while (st.length) { const x = st.pop(); if (!x) continue;
      if (x.tag === 0 || x.tag === 11) { const k = seen.has(x) ? x : (x.alternate && seen.has(x.alternate) ? x.alternate : x), o = seen.get(k);
        if (!o || o[0] !== x.memoizedProps || o[1] !== x.memoizedState) { n++; seen.set(k, [x.memoizedProps, x.memoizedState]) } }
      if (x.child) st.push(x.child); if (x.sibling) st.push(x.sibling) } return n };
  window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = { supportsFiber: true, renderers: new Map(), inject() { return 1 }, onScheduleFiberRoot() {}, onCommitFiberUnmount() {}, onPostCommitFiberRoot() {}, checkDCE() {},
    onCommitFiberRoot(id, root) { const r = DEEP ? walk(root.current.child) : 0; if (!P.on) return; P.commits++; P.rendered += r } };
})();
""" % ('true' if REACT else 'false')

def pct(a, p):
    if not a: return 0
    a = sorted(a); return a[min(len(a) - 1, int(round(p / 100 * (len(a) - 1))))]

with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--enable-features=ViewTransitionOnNavigation'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=3, is_mobile=True, has_touch=True,
                        user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1')
    ctx.add_init_script(INIT)
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    cdp = ctx.new_cdp_session(pg)
    cdp.send('Performance.enable'); cdp.send('LayerTree.enable')
    layers = {'n': 0}
    cdp.on('LayerTree.layerTreeDidChange', lambda e: layers.__setitem__('n', len(e.get('layers') or [])))
    t0 = time.time(); pg.goto(URL); pg.wait_for_selector('section.reel', timeout=20000); load_ms = (time.time() - t0) * 1000
    pg.wait_for_timeout(1500)
    cdp.send('Emulation.setCPUThrottlingRate', {'rate': 4})
    def metrics():
        return {m['name']: m['value'] for m in cdp.send('Performance.getMetrics')['metrics']}
    rows = []
    def scen(name, fn):
        pg.wait_for_timeout(400)
        pg.evaluate('(()=>{const P=window.__perf;P.gaps=[];P.lt=[];P.commits=0;P.rendered=0;P.on=true})()')
        m0 = metrics(); w0 = time.time()
        fn()
        wall = time.time() - w0
        m1 = metrics()
        P = pg.evaluate('(()=>{const P=window.__perf;P.on=false;return {gaps:P.gaps,lt:P.lt,commits:P.commits,rendered:P.rendered}})()')
        g = P['gaps']; d = lambda k: m1.get(k, 0) - m0.get(k, 0)
        r = dict(scenario=name, frames=len(g), fps=round(len(g) / wall, 1) if wall else 0, p50=round(pct(g, 50), 1), p95=round(pct(g, 95), 1), max=round(max(g) if g else 0, 1),
                 long20=sum(1 for x in g if x > 20), long50=sum(1 for x in g if x > 50), longtasks=len(P['lt']), lt_ms=round(sum(P['lt'])),
                 layouts=int(d('LayoutCount')), styles=int(d('RecalcStyleCount')), layout_ms=round(d('LayoutDuration') * 1000), style_ms=round(d('RecalcStyleDuration') * 1000),
                 script_ms=round(d('ScriptDuration') * 1000), task_ms=round(d('TaskDuration') * 1000), wall_s=round(wall, 2), commits=P['commits'], rendered=P['rendered'])
        rows.append(r); print(json.dumps(r), flush=True)
    W = pg.wait_for_timeout
    T = lambda t, y: cdp.send('Input.dispatchTouchEvent', {'type': t, 'touchPoints': [] if t == 'touchEnd' else [{'x': 200, 'y': y}]})

    def feed_scroll():
        for sgn in [1, 1, 1, -1, -1]:
            y0 = 600 if sgn > 0 else 250
            T('touchStart', y0)
            for i in range(1, 13): T('touchMove', y0 - sgn * i * 30); W(16)
            T('touchEnd', 0); W(800)
        global SCROLLED; SCROLLED = pg.evaluate("document.querySelector('.feed').scrollTop")
    scen('a feed scroll (5 swipes)', feed_scroll)

    def tabs():
        for t in ['Explore', 'Bag', 'List', 'You', 'Watch']:
            pg.click(f'button[aria-label="{t}"]'); W(650)
    scen('b tabs Watch>Explore>Bag>List>You>Watch', tabs)

    def sheets():
        pg.locator('section.reel[data-active] button[aria-label=share]').click(); W(800)
        pg.click('[role=dialog] button[aria-label=Close]'); W(800)
        fs = pg.locator('section.reel[data-active] [data-testid=friend-strip]')
        if fs.count():
            fs.click(); W(800); pg.click('[role=dialog] button[aria-label=Close]'); W(800)
        pg.click('button[aria-label="change area and filters"]'); W(800); pg.click('[role=dialog] button[aria-label=Close]'); W(800)
    scen('c sheets share/friend/filters open+close', sheets)

    def rest():
        for k in range(2):
            pg.locator('section.reel[data-active] button[aria-label^="Open "]').click(); W(900)
            pg.click('[data-page^="/r/"] button[aria-label=Back]'); W(900)
    scen('d restaurant push+pop x2', rest)

    pg.locator('section.reel[data-active] button[aria-label^="Open "]').click(); W(900)
    pg.click('button:has-text("Build a plate")'); W(1000)
    def deck():
        for k in range(4):
            box = pg.locator('.select-none[class*=rounded-lg]').first.bounding_box()
            cx, cy = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
            pg.mouse.move(cx, cy); pg.mouse.down()
            sgn = 1 if k % 2 == 0 else -1
            for s in range(1, 16): pg.mouse.move(cx + sgn * s * 14, cy + s * 2); W(16)
            pg.mouse.up(); W(600)
    scen('e plate deck drag x4', deck)
    pg.click('button[aria-label="Back to menu"]'); W(900); pg.click('[data-page^="/r/"] button[aria-label=Back]'); W(1200)

    scen('f idle on feed 4s', lambda: W(4000))
    WC = pg.evaluate("[...document.querySelectorAll('*')].filter(e=>getComputedStyle(e).willChange!=='auto').length")
    ANIMS = pg.evaluate("document.getAnimations().filter(a=>a.playState==='running').map(a=>a.animationName||'waapi')")
    print('errors:', errs, 'will-change els:', WC, 'running anims at idle:', ANIMS)
    b.close()

cols = ['scenario', 'fps', 'p50', 'p95', 'max', 'long20', 'long50', 'longtasks', 'lt_ms', 'layouts', 'styles', 'layout_ms', 'style_ms', 'script_ms', 'task_ms', 'commits', 'rendered']
out = [f'## {LABEL}  (feed scrollTop after a: {SCROLLED}; will-change els {WC}; running anims idle {ANIMS}; load {load_ms:.0f}ms, 4x CPU throttle, 390x844 DSF3, headless no GPU)', '', '| ' + ' | '.join(cols) + ' |', '|' + '---|' * len(cols)]
out += ['| ' + ' | '.join(str(r[c]) for c in cols) + ' |' for r in rows]
open(f'/tmp/perf/{LABEL}.md', 'w').write('\n'.join(out) + '\n'); json.dump(rows, open(f'/tmp/perf/{LABEL}.json', 'w'))
print('\n'.join(out))
