#!/usr/bin/env python3
"""Does every move from one place to another look whole? Films each move frame by frame, on a phone that is four times slower than this machine.
  /home/claude/wk/up.sh 5740 .  then  flock -o /tmp/browser.lock python3 test/smooth.py [--base=http://localhost:5741] [--fake=http://localhost:5740] [--only=a,b] [--slow=4] [--json=FILE] [--free]
Per move: press = ms until the thing you touch looks pressed, first = ms from letting go to the first change of the screen, longest task, all tasks over 50 ms, layout shift, frames with an empty page, a grey stand-in,
a picture that is not there yet, a page that jumps back. --free = only measure, no limits. Exit code 1 when a limit is broken.
Frame rates here are not an iPhone's: compare before and after. WebKit (Safari's family): test/smooth_wk.py."""
import json, os, re, sys, time, urllib.request
from playwright.sync_api import sync_playwright
opt = {a.split('=')[0]: (a.split('=', 1)[1] if '=' in a else '1') for a in sys.argv[1:]}
BASE, FAKE, SLOW = opt.get('--base', 'http://localhost:5741'), opt.get('--fake', 'http://localhost:5740'), float(opt.get('--slow', 4)); ONLY = opt.get('--only', '').split(',') if '--only' in opt else None
HOME = {'latitude': 40.0362, 'longitude': -75.0465, 'accuracy': 15}
def post(path, body): return urllib.request.urlopen(urllib.request.Request(FAKE + path, json.dumps(body).encode(), {'content-type': 'application/json'})).read()

# Runs in the page. __film.on() starts, __film.off() gives the frames. A frame says for every page on the screen: where it is, how clear, and what it is missing.
PROBE = r'''(()=>{const T={shift:0,long:[],tap:[],shifts:[]};const ob=(type,f,o={})=>{try{new PerformanceObserver(l=>l.getEntries().forEach(f)).observe({type,buffered:false,...o})}catch{}}
ob('layout-shift',e=>{if(!F.run)return;T.shift+=e.value;T.shifts.push([+e.value.toFixed(4),(e.sources||[]).slice(0,3).map(s=>{const n=s.node&&(s.node.nodeType===1?s.node:s.node.parentElement);return n?(n.dataset?.testid||n.className||n.tagName).toString().slice(0,60)+' '+JSON.stringify([s.previousRect.y,s.currentRect.y,s.previousRect.height,s.currentRect.height].map(Math.round)):'?'})])});ob('longtask',e=>F.run&&T.long.push([Math.round(e.startTime-F.t0),Math.round(e.duration)]));ob('event',e=>{if(F.run&&/click|pointerup|pointerdown/.test(e.name))T.tap.push([e.name,Math.round(e.duration),Math.round(e.processingEnd-e.processingStart)])},{durationThreshold:16})
const seen=(e,W,H)=>{const r=e.getBoundingClientRect();return r.width>8&&r.height>8&&r.right>2&&r.left<W-2&&r.bottom>2&&r.top<H-2}
const look=()=>{const W=innerWidth,H=innerHeight,out=[];const l=[...document.querySelectorAll('[data-page],[data-ghost],[aria-hidden=true].layer')];
 for(const e of new Set(l)){const cs=getComputedStyle(e),r=e.getBoundingClientRect(),id=e.dataset.page?(e.dataset.tab?'tab:'+e.dataset.tab:e.dataset.page):'ghost';if(cs.visibility==='hidden')continue
  const o=+cs.opacity,on=r.left<W-4&&r.right>4&&o>.02;let bones=0,holes=0,words=0
  if(on){bones=[...e.querySelectorAll('.sk,[aria-busy=true]')].filter(x=>seen(x,W,H)).length;holes=[...e.querySelectorAll('img')].filter(x=>{if(!seen(x,W,H))return false;return !(x.complete&&x.naturalWidth)||x.style.visibility==='hidden'}).length;words=(e.textContent||'').trim().length+e.querySelectorAll('img,canvas,video,svg').length*5}
  out.push([id,Math.round(r.left),Math.round(r.top),+o.toFixed(2),bones,holes,words])}
 const d=document.querySelector('[role=dialog]'),nb=document.querySelector('[data-navbar]');return{p:out,d:d?Math.round(d.getBoundingClientRect().top):null,n:document.querySelectorAll('[role=dialog]').length,nb:nb?Math.round(nb.getBoundingClientRect().left):null,bar:document.querySelector('meta[name=theme-color]')?.content,path:location.pathname}}
const F={run:false,l:[],t0:0,down:0,press:null};
// The first answer: from the finger coming down to the first frame in which the thing under it looks pressed.
addEventListener('pointerdown',e=>{const b=e.target.closest?.('button,a,[data-press]');if(!F.run||!b||F.press!==null)return;const all=[b,...b.querySelectorAll('*')].slice(0,30),l=()=>all.map(x=>{const c=getComputedStyle(x);return c.transform+c.scale+c.translate+c.opacity+c.backgroundColor+c.filter}).join(),was=l(),t=performance.now(),k=()=>{if(l()!==was){F.press=Math.round(performance.now()-t);return}if(performance.now()-t<900)requestAnimationFrame(k);else F.press=-1};requestAnimationFrame(k)},true);addEventListener('pointerup',()=>{if(F.run&&!F.down)F.down=performance.now()},true)
const tick=()=>{if(!F.run)return;F.l.push({t:Math.round(performance.now()-F.t0),...look()});requestAnimationFrame(tick)}
window.__film={on(){F.l=[];F.run=true;F.t0=performance.now();F.down=0;F.press=null;T.shift=0;T.long=[];T.tap=[];T.shifts=[];requestAnimationFrame(tick)},off(){F.run=false;return{frames:F.l,up:F.down?Math.round(F.down-F.t0):0,press:F.press,...T}}}})()'''

def judge(r):
    """What a person would call a glitch, counted in frames."""
    f, up = r['frames'], r['up']; first = f[0] if f else None; out = {'frames': len(f), 'shift': round(r['shift'], 4), 'long': max([d for _, d in r['long']] or [0]), 'busy': sum(d for _, d in r['long'])}
    key = lambda x: json.dumps([x['p'], x['d']]) if x else ''
    change = next((x['t'] - up for x in f if x['t'] >= up and key(x) != key(first)), None); out['first'] = change; out['press'] = r.get('press')
    paint = [d for n, d, _ in r['tap'] if n == 'click'] or [d for _, d, _ in r['tap']]; out['tap'] = max(paint or [0])
    empty = bones = holes = back = 0; was = {}; stood = set() # stood: it was in its place before, so it is not one that comes in
    for x in f:
        vis = [p for p in x['p'] if -300 < p[1] < 385 and p[3] > .3]
        top = vis[-1] if vis else None
        if not vis or (top and top[6] < 6 and not top[4]): empty += 1 # grey bones are not nothing: counted on their own
        if any(p[4] for p in vis): bones += 1
        if any(p[5] for p in vis): holes += 1
        for i, p in enumerate(x['p']): # a page that goes out and is back at its old spot the next frame
            q = was.get(p[0])
            if q is not None and p[0] in stood and abs(p[1]) < 6 and abs(q) > 120 and not any(o[1] <= 6 and o[3] > .98 for o in x['p'][i + 1:]): back += 1 # not when another page covers it
            was[p[0]] = p[1]
            if abs(p[1]) < 6: stood.add(p[0])
    gaps = [b['t'] - a['t'] for a, b in zip(f, f[1:])]; out.update(empty=empty, bones=bones, holes=holes, back=back, gap=max(gaps or [0]), over100=sum(g > 100 for g in gaps)); return out

class Phone:
    def __init__(s, b, motion='no-preference', phone=None, sw='block', **k):
        s.c = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True, is_mobile=True, reduced_motion=motion, geolocation=HOME, permissions=['geolocation'], service_workers=sw, **k); s.c.set_default_timeout(9000)
        s.c.add_init_script("try{localStorage['sb-phone-v1'] ||= '%s'}catch{}" % json.dumps(phone or {'duelled': True, 'swiped': True, 'filmed': True, 'opens': 5, 'front': 'seen'})); s.c.add_init_script(PROBE)
        s.g = s.c.new_page(); s.errs = []; s.g.on('pageerror', lambda e: s.errs.append(str(e))); s.d = s.c.new_cdp_session(s.g)
    def go(s, path, ms=1500): s.speed(1); s.g.goto('about:blank'); s.g.goto(BASE + path + '#now=18:30'); s.g.wait_for_timeout(ms); return s
    def speed(s, n): s.d.send('Emulation.setCPUThrottlingRate', {'rate': n})
    def at(s, css, n=0):
        r = s.g.evaluate("([c,n])=>{const e=[...document.querySelectorAll(c)].filter(e=>!e.closest('[inert]')&&e.getBoundingClientRect().width)[n];if(!e)return null;let q=e.getBoundingClientRect();if(q.top>700||q.top<0)e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return[r.x+r.width/2,r.y+r.height/2]}", [css, n]); assert r, 'not there: ' + css; return r
    def touch(s, kind, x=None, y=None): s.d.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [] if x is None else [{'x': x, 'y': y}]})
    def tap(s, css, n=0): x, y = s.at(css, n); s.touch('touchStart', x, y); time.sleep(.05); s.touch('touchEnd')
    def film(s, act, ms=1300):
        s.speed(SLOW); s.g.evaluate('__film.on()'); s.g.wait_for_timeout(60); act(); s.g.wait_for_timeout(ms); r = s.g.evaluate('__film.off()'); s.speed(1); r['errs'] = s.errs[:]; s.errs.clear(); return r
    def swipe(s, x0, x1, y=420, n=12, ms=16):
        s.touch('touchStart', x0, y)
        for i in range(1, n + 1): s.touch('touchMove', x0 + (x1 - x0) * i / n, y); time.sleep(ms / 1000)
        s.touch('touchEnd')
    def close(s): s.c.close()

PLACE = '/place/node-101'
MOVES = {}
def move(name): return lambda f: MOVES.__setitem__(name, f)
warm = lambda p, path, ms=1700: (p.go('/', 1200), p.g.evaluate("new Promise(r=>setTimeout(r,2600))"), p.go(path, ms)) # files are in the cache of the browser
BACK = '.layer:not([inert]) [data-fx=back]'
reel = "[data-page='/'] .reel[data-place] [data-place-name]"
@move('watch_place')
def _(p): p.go('/', 3500); return p.film(lambda: p.tap("[data-tab=watch] .reel [aria-label^='Open ']"))
@move('place_back')
def _(p): p.go('/', 3500); p.tap("[data-tab=watch] .reel [aria-label^='Open ']"); p.g.wait_for_timeout(1400); return p.film(lambda: p.tap(BACK))
@move('place_go')
def _(p): p.go(PLACE, 2500); return p.film(lambda: p.tap(".layer [aria-label^='Go there']"))
@move('go_back')
def _(p): p.go(PLACE, 2500); p.tap(".layer [aria-label^='Go there']"); p.g.wait_for_timeout(2500); return p.film(lambda: p.tap('.layer:not([inert]) [aria-label=Back]'))
@move('discover_place')
def _(p): p.go('/discover', 2500); return p.film(lambda: p.tap('[data-testid=clip-place]'))
@move('discover_back')
def _(p): p.go('/discover', 2500); p.tap('[data-testid=clip-place]'); p.g.wait_for_timeout(1400); return p.film(lambda: p.tap(BACK))
@move('row_place')
def _(p): p.go('/discover', 2500); p.g.evaluate("document.querySelector('[data-testid=near]').scrollIntoView()"); p.g.wait_for_timeout(400); return p.film(lambda: p.tap('[data-testid=place-row] button'))
@move('tab_discover')
def _(p): p.go('/', 6500); return p.film(lambda: p.tap('.tab[aria-label=Discover]'))
@move('tab_friends')
def _(p): p.go('/discover', 2500); return p.film(lambda: p.tap('.tab[aria-label^=Friends]'))
@move('tab_you')
def _(p): p.go('/discover', 2500); return p.film(lambda: p.tap('.tab[aria-label=You]'))
@move('tab_watch')
def _(p): p.go('/discover', 2500); p.tap('.tab[aria-label=Watch]'); p.g.wait_for_timeout(1500); p.tap('.tab[aria-label=Discover]'); p.g.wait_for_timeout(1500); return p.film(lambda: p.tap('.tab[aria-label=Watch]'))
@move('map')
def _(p): p.go('/discover', 3000); return p.film(lambda: p.tap('[data-testid=map-bubble]'), 2200)
@move('sheet_open')
def _(p): p.go(PLACE, 2500); return p.film(lambda: p.tap(".layer [aria-label^='Send ']"))
@move('sheet_close')
def _(p): p.go(PLACE, 2500); p.tap(".layer [aria-label^='Send ']"); p.g.wait_for_timeout(900); return p.film(lambda: p.tap('[role=dialog] [aria-label=Close]'))
@move('sheet_sheet')
def _(p): p.go('/', 3500); p.tap("[data-tab=watch] .reel [aria-label='More about this clip']"); p.g.wait_for_timeout(900); return p.film(lambda: p.tap('[role=dialog] [data-testid=report], [role=dialog] button:nth-last-of-type(1)'))
@move('pick_open')
def _(p): p.go('/', 6500); return p.film(lambda: p.tap('[data-testid=pick-btn]'), 1600)
@move('pick_answer')
def _(p):
    p.go('/', 6500); p.tap('[data-testid=pick-btn]'); p.g.wait_for_timeout(2200)
    for _i in range(2): p.tap('.layer .duel-side button'); p.g.wait_for_timeout(1500)
    return p.film(lambda: p.tap('.layer .duel-side button'), 2200)
@move('edge_swipe')
def _(p): p.go('/discover', 2500); p.tap('[data-testid=clip-place]'); p.g.wait_for_timeout(1400); return p.film(lambda: p.swipe(5, 300))
@move('phone_back')
def _(p): p.go('/discover', 2500); p.tap('[data-testid=clip-place]'); p.g.wait_for_timeout(1400); return p.film(lambda: p.g.evaluate('history.back()'))
@move('settings')
def _(p): p.go('/you', 2500); return p.film(lambda: p.tap("[data-tab=you] [aria-label='Settings']"))
@move('cold_place') # the file with the pages is not here yet
def _(p):
    held = []; p.c.route('**/rest-*.js', lambda r: held.append(r)); p.go('/', 1500)
    def act(): p.tap("[data-tab=watch] .reel [aria-label^='Open ']"); p.g.wait_for_timeout(1500); [r.continue_() for r in held]
    return p.film(act, 2500)
@move('cold_tab')
def _(p):
    held = []; p.c.route('**/rest-*.js', lambda r: held.append(r)); p.go('/', 1500)
    def act(): p.tap('.tab[aria-label^=Friends]'); p.g.wait_for_timeout(1200); [r.continue_() for r in held]
    return p.film(act, 2000)
@move('cold_sheet') # share, before the file with the sheets is here: something comes up at once and the real one takes its place
def _(p):
    held = []; p.c.route('**/rest-*.js', lambda r: held.append(r)); p.go('/', 1500)
    def act(): p.tap("[data-tab=watch] .reel [aria-label^='Send'], [data-tab=watch] .reel [aria-label^='Share']"); p.g.wait_for_timeout(1200); [r.continue_() for r in held]
    return p.film(act, 2000)

# press: the thing under the finger answers. first and tap: the new screen, on a phone four times slower than this busy machine, so these two are wide.
LIMITS = {'press': 100, 'first': 500, 'empty': 0, 'back': 0, 'shift': 0.01}

if __name__ == '__main__':
    post('/__reset', {'scene': 'full', 'demo': True}); bad = []; res = {}
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        for name, f in MOVES.items():
            if ONLY and name not in ONLY: continue
            p = Phone(b)
            try: r = f(p); j = judge(r); j['errs'] = r['errs']; res[name] = j; j['why'] = r['shifts'][:4]; print(f"{name:15}", ' '.join(f'{k} {v}' for k, v in j.items() if k not in ('errs', 'why') or v)); json.dump(r, open(f'/tmp/sm/{name}{opt.get("--tag","")}.json', 'w'))
            except Exception as e: bad.append(name); print(f'{name:15} ERROR {str(e)[:200]}')
            p.close()
        b.close()
    if '--free' not in opt:
        for name, j in res.items():
            for k, top in LIMITS.items():
                if j.get(k) is not None and not (0 <= j[k] <= top): bad.append(f'{name} {k} {j[k]} (limit {top})')
            if j['errs']: bad.append(f"{name} {j['errs'][0][:100]}")
        print('\n'.join('FAIL ' + x for x in bad) or f'{len(res)} moves, 0 fails')
    if '--json' in opt: json.dump(res, open(opt['--json'], 'w'), indent=1)
    sys.exit(1 if bad else 0)
