#!/usr/bin/env python3
"""ScrollBite tests: the real app and the real supabase-js client against test/fake-supabase.mjs.

  python3 tour.py                 builds, starts the fake server and the app, runs everything
  python3 tour.py --only=fit      every screen at every size: no console errors, no sideways scroll, text 12px+, taps 44px+, nothing covered
  python3 tour.py --only=find     Watch, Discover, Map, Place, Go: demo, direct check-in, closed places, search (also part of flows)
  python3 tour.py --only=flows    join, check in, post, like, friends, sends, reviews, blocks, offline, service worker...
  python3 tour.py --out=DIR --sizes=390x844 --nobuild
Exit code 1 when anything fails. Real server, maps, GPS and phones are NOT covered here."""
import sys, os, re, json, time, subprocess, atexit, urllib.request
from playwright.sync_api import sync_playwright
from PIL import Image

ROOT = os.path.dirname(os.path.abspath(__file__)); os.chdir(ROOT)
opt = {a.split('=')[0]: (a.split('=')[1] if '=' in a else '1') for a in sys.argv[1:]}
OUT = opt.get('--out', '/tmp/scrollbite-shots'); PF, PA = int(os.environ.get('SB_PORT', 5450)), int(os.environ.get('SB_PORT', 5450)) + 1
BASE, FAKE = f'http://localhost:{PA}', f'http://localhost:{PF}'
SIZES = [tuple(map(int, s.split('x'))) for s in opt.get('--sizes', '320x568,360x740,390x844,430x932,844x390,768x1024,1280x800').split(',')]
BANNED = re.compile(r"\b(order now|cart|checkout|delivery|streak|badge|points|family-run|first-visit)\b", re.I)
ORDERING = re.compile(r'/orders?/'); ORDER_OK = {'order now', 'cart', 'checkout', 'delivery'} # these words may stand on the order pages, nowhere else
NET = re.compile(r'Failed to load resource|ERR_|net::', re.I)
HOME = {'latitude': 40.0362, 'longitude': -75.0465, 'accuracy': 15}
fails, errs, steps = [], [], [0]
def fail(m): fails.append(m); print('  FAIL', m)
def step(ok, m):
    steps[0] += 1
    if not ok: fail(m)

JS_SMALL = '''[...document.querySelectorAll('body *')].filter(e=>{if(e.closest('[aria-hidden=true],svg,[inert]'))return false;
 const t=[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim());if(!t)return false;const s=getComputedStyle(e);
 const r=e.getBoundingClientRect();return parseFloat(s.fontSize)<12&&s.visibility!=='hidden'&&r.width>0&&r.bottom>0&&r.top<innerHeight}).map(e=>e.textContent.trim().slice(0,30)+':'+getComputedStyle(e).fontSize).slice(0,6)'''
JS_TAP = '''[...document.querySelectorAll('button,a[href],[role=switch],[role=tab]')].filter(e=>{
 if(e.closest('[inert],[aria-hidden=true],.maplibregl-ctrl-attrib')||e.classList.contains('sr-only'))return false; /* the credits on a map are words in a line, not buttons */ const r=e.getBoundingClientRect();
 if(!r.width||r.bottom<=0||r.top>=innerHeight||r.right<=0||r.left>=innerWidth)return false;
 const cx=Math.min(Math.max(r.left+r.width/2,1),innerWidth-1),cy=Math.min(Math.max(r.top+r.height/2,1),innerHeight-1),h=document.elementFromPoint(cx,cy);
 if(!h||!(e.contains(h)||h.contains(e)))return false; /* covered or clipped away: not tappable now */
 const a=getComputedStyle(e,'::after'),x=a.position==='absolute'&&a.content!=='none',g=k=>x?Math.max(0,-parseFloat(a[k])||0):0; /* a larger invisible area to tap */
 return r.width+g('left')+g('right')<43.5||r.height+g('top')+g('bottom')<43.5}).map(e=>((e.getAttribute('aria-label')||e.textContent).trim().slice(0,24))+' '+Math.round(e.getBoundingClientRect().width)+'x'+Math.round(e.getBoundingClientRect().height)).slice(0,8)'''
JS_OVER = '''(()=>{const o=[];if(document.documentElement.scrollWidth>innerWidth+1)o.push('page '+document.documentElement.scrollWidth);
 document.querySelectorAll('.screen,.layer,.feed,[data-content]').forEach(e=>{if(e.closest('[inert]')&&!e.matches('[data-content]'))return;if(e.scrollWidth>e.clientWidth+1)o.push((e.className||'').toString().split(' ')[0]+' '+e.scrollWidth+'>'+e.clientWidth)});return o.slice(0,4)})()'''
JS_TEXT = '''(()=>{const items=[];const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;
 const clipped=(el,r)=>{const cx=r.left+r.width/2,cy=r.top+r.height/2;for(let p=el;p&&p!==document.body;p=p.parentElement){const s=getComputedStyle(p);
   if(s.overflowX!=='visible'||s.overflowY!=='visible'||s.contentVisibility==='hidden'){const q=p.getBoundingClientRect();if(cx<q.left||cx>q.right||cy<q.top||cy>q.bottom)return true}}return false};
 while(n=w.nextNode()){const tx=n.textContent.trim();if(!tx)continue;const el=n.parentElement;if(!el||el.closest('[aria-hidden=true],svg,[inert],script,style,.sr-only,video,canvas,[data-float]'))continue;
  const s=getComputedStyle(el);if(s.visibility==='hidden'||s.opacity==='0')continue;
  const rg=document.createRange();rg.selectNodeContents(n);const rs=[...rg.getClientRects()].filter(r=>r.width>1&&r.height>1&&r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth);
  if(!rs.length||clipped(el,rs[0]))continue;let r=rs[0];/* only the part you can see: text cut by an ellipsis ends at its box */for(let p=el;p&&p!==document.body;p=p.parentElement)if(getComputedStyle(p).overflowX!=='visible'){const q=p.getBoundingClientRect();r=new DOMRect(Math.max(r.left,q.left),r.top,Math.min(r.right,q.right)-Math.max(r.left,q.left),r.height)}items.push({el,tx:tx.slice(0,24),r})}
 const out=[];
 const stuck=e=>{for(let p=e;p&&p!==document.body;p=p.parentElement){const q=getComputedStyle(p).position;if(q==='sticky'||q==='fixed'||p.hasAttribute('data-float'))return true}return false};
 for(const it of items){const r=it.r,h=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
  const nb=h&&h.closest('[data-navbar]');if(nb&&r.bottom>nb.getBoundingClientRect().top&&r.top<nb.getBoundingClientRect().top)continue; /* a row scrolled half under the tab bar */
  if(h&&!(it.el.contains(h)||h.contains(it.el))&&!stuck(h)&&!stuck(it.el))out.push('covered "'+it.tx+'" by '+(h.getAttribute('aria-label')||h.className.toString().slice(0,24)||h.tagName))}
 for(let i=0;i<items.length;i++)for(let j=i+1;j<items.length;j++){const a=items[i],b=items[j];if(a.el===b.el||a.el.contains(b.el)||b.el.contains(a.el)||stuck(a.el)||stuck(b.el))continue;
  const x=Math.min(a.r.right,b.r.right)-Math.max(a.r.left,b.r.left),y=Math.min(a.r.bottom,b.r.bottom)-Math.max(a.r.top,b.r.top);
  if(x>3&&y>4)out.push('overlap "'+a.tx+'" / "'+b.tx+'"')}
 return out.slice(0,6)})()'''


def post(path, body): return urllib.request.urlopen(urllib.request.Request(FAKE + path, json.dumps(body).encode(), {'content-type': 'application/json'})).read()
def data(): return json.loads(urllib.request.urlopen(FAKE + '/__db').read())
def reset(scene, demo=False, **k): post('/__reset', {'scene': scene, 'demo': demo, **k})
def log(): return json.loads(urllib.request.urlopen(FAKE + '/__log').read())
def start():
    env = {**os.environ, 'VITE_SB_URL': FAKE, 'VITE_OVERPASS': f'{FAKE}/overpass-down,{FAKE}/overpass', 'VITE_TILES': FAKE + '/tiles-down', 'VITE_MAP_STYLE': FAKE + '/style', 'VITE_ROUTER': FAKE}
    if '--nobuild' not in opt: subprocess.run(['npx', 'vite', 'build', '--mode', 'fake', '--logLevel', 'error'], check=True, env=env)
    ps = [subprocess.Popen(['node', 'test/real-server.mjs' if os.environ.get('SB_REAL') else 'test/fake-supabase.mjs', str(PF)], stdout=subprocess.DEVNULL), subprocess.Popen(['npx', 'vite', 'preview', '--outDir', 'dist-fake', '--port', str(PA), '--strictPort'], stdout=subprocess.DEVNULL, start_new_session=True)]
    atexit.register(lambda: (ps[0].terminate(), os.killpg(ps[1].pid, 15)))
    for _ in range(60):
        try: urllib.request.urlopen(FAKE + '/__db'); urllib.request.urlopen(BASE + '/'); return
        except Exception: time.sleep(.3)
    sys.exit('servers did not start')
def ctx_of(b, W=390, H=844, geo=HOME, sw='block', **k):
    touch = W < 768 or H < 500
    c = b.new_context(viewport={'width': W, 'height': H}, reduced_motion=k.pop('motion', 'reduce'), has_touch=touch, is_mobile=touch, geolocation=geo, permissions=['geolocation'] if geo else [], service_workers=sw, **k)
    c.set_default_timeout(8000)
    c.add_init_script("try{localStorage['sb-phone-v1'] ||= '{\"duelled\":true,\"swiped\":true,\"filmed\":true}'}catch{}"); return c # somebody who was here before: real clips first
def _snap(name): # a tap or a wait that never comes: keep a picture of what was there instead
    from playwright.sync_api import Locator
    was = getattr(Locator, name)
    def f(self, *a, **k):
        try: return was(self, *a, **k)
        except Exception:
            try: self.page.screenshot(path='/tmp/stuck.png'); print('  STUCK at', self.page.url, self)
            except Exception: pass
            raise
    setattr(Locator, name, f)
_snap('click'); _snap('wait_for'); _snap('fill')
def page_of(c, tag):
    pg = c.new_page()
    pg.on('console', lambda m: m.type == 'error' and not NET.search(m.text) and errs.append(f'{tag}: {m.text}')); pg.on('pageerror', lambda e: errs.append(f'{tag}: PAGEERROR {e}'))
    return pg
B = lambda pg, name, exact=False: pg.get_by_role('button', name=name, exact=exact).and_(pg.locator('button:not([inert] button)')) # only what a person can tap right now
FRIENDS = lambda pg: pg.locator('[data-navbar], [data-rail]').get_by_role('button', name=re.compile(r'^Friends(, \d+ new)?$')) # the tab in the bar, which also says how many wait. Watch has a Friends button of its own
def born(pg, m=5, y=1990): pg.locator('[data-f=born] button').click(); pg.get_by_label('Birthday month').select_option(str(m)); pg.get_by_label('Birthday year').select_option(str(y)); pg.wait_for_timeout(350); pg.get_by_role('dialog').locator('.bite').click(); pg.wait_for_timeout(350)
def login(pg, who='testme', hash_='#now=18:30'):
    pg.goto(BASE + '/signin' + hash_); pg.get_by_label('Email').fill(who + '@example.com'); pg.get_by_label('Password').fill('password1'); B(pg, 'Sign in', True).click(); pg.wait_for_function("!/signin|join/.test(location.pathname)"); pg.wait_for_timeout(250)

def code(pg, c): B(pg, 'Paste my code').click(); pg.get_by_label('Invite code').fill(c); B(pg, 'Use this code').click()

def check(pg, label, touch, skip_text=False):
    bad = sorted(set(m.group(0) for m in BANNED.finditer(pg.evaluate('document.body.innerText'))))
    if ORDERING.match(pg.evaluate('location.pathname')): bad = [w for w in bad if w.lower() not in ORDER_OK]
    if bad and 'about' not in label: fail(f'{label}: banned words {bad}')
    small = pg.evaluate(JS_SMALL)
    if small: fail(f'{label}: text under 12px {small}')
    if touch:
        tiny = pg.evaluate(JS_TAP)
        if tiny: fail(f'{label}: tap target under 44 {tiny}')
    over = pg.evaluate(JS_OVER)
    if over: fail(f'{label}: horizontal overflow {over}')
    if not skip_text:
        # Text that lets taps through to the video ([data-pass]) must count as solid here, or everything under it looks like it covers it.
        pg.evaluate("document.head.insertAdjacentHTML('beforeend','<style id=t-pass>[data-pass],[data-pass] *{pointer-events:auto!important}</style>')"); x = pg.evaluate(JS_TEXT); pg.evaluate("document.getElementById('t-pass').remove()")
        if x: fail(f'{label}: text {x}')

def contact(files, path, n=6):
    ims = [Image.open(f).convert('RGB') for f in files]; w, h = ims[0].size; rows = -(-len(ims) // n)
    s = Image.new('RGB', (n * (w + 6), rows * (h + 6)), (80, 80, 80))
    for i, m in enumerate(ims): s.paste(m, ((i % n) * (w + 6), (i // n) * (h + 6)))
    s.thumbnail((2600, 2600)); s.save(path, quality=85)

def fit():
    with sync_playwright() as p:
        b = p.chromium.launch()
        for W, H in SIZES:
            touch = W < 768 or H < 500
            for scene in ('empty', 'full'):
                reset(scene); tag = f'{W}x{H} {scene}'; d = f'{OUT}/fit/{W}x{H}_{scene}'; os.makedirs(d, exist_ok=True); files = []
                c = ctx_of(b, W, H); pg = page_of(c, tag)
                def shot(name, skip=False):
                    f = f'{d}/{len(files):02d}_{name}.png'; pg.screenshot(path=f); files.append(f); check(pg, f'{tag} {name}', touch, skip)
                pg.goto(BASE + '/#now=18:30'); pg.wait_for_timeout(1500); shot('guest_watch')
                for r in ('/discover', '/friends', '/you', '/place/node-104', '/checkin'): pg.goto(BASE + r + '#now=18:30'); pg.wait_for_timeout(1000); shot('guest_' + r.strip('/').replace('/', '_'))
                pg.goto(BASE + '/join'); pg.wait_for_timeout(400); shot('join1')
                code(pg, 'WRONG-1'); pg.wait_for_timeout(300); shot('join2'); B(pg, 'Join', True).click(); pg.wait_for_timeout(500); shot('join3'); pg.goto(BASE + '/privacy'); pg.wait_for_timeout(300); shot('privacy')
                if scene == 'empty':
                    reset(scene, True)
                    for r in ('/', '/discover', '/place/demo-pizza', '/go/demo-pizza'): pg.goto('about:blank'); pg.goto(BASE + r + '#now=18:30'); pg.wait_for_timeout(1100); shot('demo_' + r.strip('/').replace('/', '_'))
                    pg.goto(BASE + '/#now=18:30'); pg.wait_for_timeout(900); [(pg.evaluate("k=>document.querySelector(`[data-k=${k}]`)?.scrollIntoView({behavior:'instant'})", k), pg.wait_for_timeout(1200), shot('demo_' + k)) for k in ('duel', 'stop')]; reset(scene); pg.goto('about:blank')
                login(pg); pg.wait_for_timeout(900); shot('watch')
                key = 'node-101'
                for r in ('/discover', '/map', '/friends', '/you', '/saved', '/place/' + key, '/place/node-106', '/go/' + key, '/go/node-104', '/checkin', '/checkin/done/node-104', '/create', '/u/test.ana', '/nonsense', '/place/node-999'):
                    pg.goto(BASE + r + '#now=18:30'); pg.wait_for_timeout(1100)
                    if r == '/discover' and B(pg, 'Use my location').count(): B(pg, 'Use my location').click(); pg.wait_for_timeout(600)
                    shot(r.strip('/').replace('/', '_'), skip=r == '/map')
                pg.goto(BASE + '/you'); pg.wait_for_timeout(700); B(pg, 'Settings').click(); pg.wait_for_timeout(500); shot('settings')
                for r in ('/settings/eating', '/settings/privacy', '/settings/help', '/settings/delete', '/edit', '/help/remove', '/terms', '/about', '/pick', '/order/demo', '/orders/demo'): pg.goto(BASE + r + '#now=18:30'); pg.wait_for_timeout(1000); shot(r.strip('/').replace('/', '_'), skip=r == '/pick')
                if scene == 'full':
                    post('/__owner', {}); pg.goto(BASE + '/owner'); pg.wait_for_timeout(900)
                    for t in ('Now', 'People', 'Invites', 'Places'): pg.get_by_role('tab', name=t).click(); pg.wait_for_timeout(400); shot('desk_' + t)
                else: # the demo, as a guest: people, a demo place from check-in to a photo
                    c.close(); reset('empty', demo=True); c = ctx_of(b, W, H, geo=None); pg = page_of(c, tag + ' demo')
                    for r in ('/friends', '/u/demo.maya', '/checkin', '/create', '/checkin/done/demo-burger'): pg.goto(BASE + r + '#now=18:30'); pg.wait_for_timeout(900); shot('demo_' + r.strip('/').replace('/', '_'))
                    B(pg, 'Check in', True).click(); pg.wait_for_selector('[data-testid=checked-in]'); pg.wait_for_timeout(400); shot('demo_here'); B(pg, 'Already ate? Rate it').click(); pg.get_by_role('radio', name='4 stars').click(); pg.wait_for_timeout(300); shot('demo_rated')
                    pg.goto(BASE + '/create/demo-burger#now=18:30'); pg.wait_for_timeout(700); shot('demo_create'); B(pg, 'Use a sample photo').click(); pg.wait_for_timeout(400); shot('demo_photo'); pg.goto(BASE + '/you#now=18:30'); pg.wait_for_timeout(700); shot('demo_you')
                c.close(); contact(files, f'{OUT}/fit_{W}x{H}_{scene}.jpg', 7 if W < 500 else 4)
        b.close()

def flows():
    os.makedirs(OUT + '/flows', exist_ok=True); clip = ROOT + '/src/parked/videos/a1.mp4'
    with sync_playwright() as p:
        b = p.chromium.launch()
        shot = lambda pg, n: pg.screenshot(path=f'{OUT}/flows/{n}.png')
        txt = lambda pg: pg.evaluate('document.body.innerText')
        def wait(f, s=8):
            t = time.time()
            while time.time() - t < s:
                if f(): return True
                time.sleep(.1)
            return False
        # ---- no account: look at everything, asked only when you want to do something, and that thing then happens
        reset('empty'); c = ctx_of(b); pg = page_of(c, 'guest'); pg.goto(BASE + '/?invite=test-code#now=18:30'); pg.wait_for_selector('[data-crave=pizza]'); step('invite' not in pg.url, 'the invite code leaves the address')
        wait(lambda: pg.locator('[data-crave=burger]').count() == 0) # before the first swipe: what somebody already passed stays put
        pg.evaluate("document.querySelector('[data-crave=pizza]').scrollIntoView({behavior:'instant'})"); pg.locator('[data-crave=pizza]').get_by_text('No Hours Test Pizza').wait_for(); step('Example clip' in pg.locator('[data-crave=pizza]').inner_text(), 'stock clips say so'); shot(pg, 'guest_crave')
        step(wait(lambda: pg.locator('[data-crave=burger]').count() == 0), 'a craving nobody sells close by is not shown'); B(pg, 'Discover', True).click(); B(pg, 'Use my location').click(); pg.get_by_test_id('location-ask').wait_for(state='detached'); pg.get_by_test_id('craves').get_by_role('button', name='Pizza').click(); pg.get_by_role('heading', name='Pizza near you').wait_for(); step(pg.get_by_test_id('place-row').count() == 1, 'a craving lists only places that fit'); shot(pg, 'guest_discover_crave')
        pg.get_by_test_id('place-row').get_by_role('button').first.click(); pg.wait_for_selector('[data-testid=place]'); step(pg.get_by_test_id('example').count() == 1, 'an example photo is labelled'); shot(pg, 'guest_place')
        B(pg, re.compile('^Save No Hours')).click(); pg.get_by_text('saved on this phone').wait_for(); step(not data()['saves'], 'a guest saves on the phone only'); B(pg, re.compile('^Check in at')).click(); pg.get_by_text('Join to check in at No Hours Test Pizza').wait_for(); pg.wait_for_timeout(400); shot(pg, 'gate'); B(pg, 'Join', True).click(); pg.get_by_role('heading', name='invited').wait_for(); step(pg.get_by_label('Invite code').count() == 0, 'an invite link fills the code in'); shot(pg, 'join_invited')
        pg.get_by_label('Your name').fill('Guest Gina'); pg.get_by_label('Username').fill('gina.g'); pg.get_by_label('Email').fill('gina@example.com'); pg.get_by_label('Password').fill('password1'); born(pg); B(pg, 'Join', True).click()
        step(wait(lambda: len(data()['saves']) == 1), 'what a guest saved goes along into the account'); c.close()
        reset('full'); c = ctx_of(b); pg = page_of(c, 'guest2'); pg.goto(BASE + '/#now=18:30'); pg.locator('.reel [data-place-name]').first.wait_for(); step('Test Taqueria' in txt(pg), 'guests see real clips'); step(pg.locator('.reel').count() >= 8, 'cravings follow the clips')
        B(pg, 'Like', True).first.click(); pg.get_by_text('Join to like clips').wait_for(); B(pg, 'Keep looking').click(); pg.wait_for_timeout(400); B(pg, re.compile('^Comments')).first.click(); pg.get_by_text('Join to read and write comments').wait_for(); B(pg, 'I have an account').click()
        pg.get_by_label('Email').fill('testme@example.com'); pg.get_by_label('Password').fill('password1'); B(pg, 'Sign in', True).click(); pg.get_by_text('Going this week').wait_for(); step(True, 'signing in opens the comments they wanted')
        c.close(); c = ctx_of(b); pg = page_of(c, 'guest3'); pg.goto(BASE + '/place/node-101#now=18:30'); pg.get_by_text('Two tacos were enough').wait_for(); step(True, 'guests read ratings'); pg.goto(BASE + '/checkin'); pg.get_by_test_id('here-list').get_by_role('button').first.click(); pg.get_by_text('Join to check in at').wait_for(); step(not any(x['created_at'] > time.strftime('%Y-%m-%dT%H:%M:%S', time.gmtime(time.time() - 5)) for x in data()['checkins']), 'no check-in without an account'); c.close()
        # ---- join: every "no" is explained, then you are in
        reset('empty'); c = ctx_of(b); pg = page_of(c, 'join'); pg.goto(BASE + '/join#now=18:30')
        B(pg, 'Paste my code').wait_for(); step('You need an invite' in txt(pg) and pg.get_by_label('Your name').count() == 0, 'no invite: says so before any form'); B(pg, 'Paste my code').click(); pg.get_by_label('Invite code').fill('hi'); B(pg, 'Use this code').click(); pg.get_by_text('That is not an invite').wait_for()
        pg.get_by_label('Invite code').fill(BASE + '/place/node-101?invite=WRONG-1'); B(pg, 'Use this code').click(); pg.get_by_label('Your name').fill('New Tester'); pg.get_by_label('Username').fill('New Tester!'); pg.get_by_label('Email').fill('new@example.com'); pg.get_by_label('Password').fill('secret')
        step(pg.get_by_label('Username').input_value() == 'newtester', 'username is cleaned while typing'); n = len(data()['profiles']); B(pg, 'Join', True).click(); pg.get_by_text('2 more characters').wait_for(); step('Pick your month and year' in txt(pg) and len(log()) and not any('functions/v1/account' in x['url'] for x in log()), 'what is missing is said in words, nothing is sent'); shot(pg, 'join_missing')
        pg.get_by_label('Username').fill('kay@gmail.com'); B(pg, 'Join', True).click(); pg.get_by_text('That looks like an email').wait_for(); pg.get_by_label('Username').fill('test.me')
        pg.go_back(); pg.wait_for_timeout(500); step('/join' not in pg.url, 'the phone Back button leaves the form'); pg.goto(BASE + '/join#now=18:30'); step(pg.get_by_label('Your name').input_value() == 'New Tester' and pg.get_by_label('Email').input_value() == 'new@example.com' and pg.get_by_label('Password').input_value() == '', 'coming back, what was typed is there, never the password')
        pg.get_by_label('Password').fill('password1'); born(pg); B(pg, 'Join', True).click(); pg.get_by_text('That invite code does not work').wait_for(); step(pg.get_by_label('Your name').input_value() == 'New Tester', 'a wrong code keeps the form and asks only for the code'); shot(pg, 'join_wrong_code')
        pg.get_by_label('Invite code').fill('TEST-CODE'); B(pg, 'Join', True).click(); pg.get_by_text('That username is taken').wait_for()
        post('/__fail', {'match': 'functions/v1/account', 'times': 1}); pg.get_by_label('Username').fill('new.tester'); B(pg, 'Join', True).click(); pg.get_by_text('The connection dropped. Try again.').wait_for(); step(not any(x['username'] == 'new.tester' for x in data()['profiles']), 'a failed join creates nothing')
        B(pg, 'Join', True).click(); pg.wait_for_selector('[data-crave]'); step(True, 'joined and signed in')
        # ---- empty app: one clear next step that leads to a real place
        pg.wait_for_timeout(1200); pg.evaluate("(()=>{const e=document.querySelector('.feed');e.scrollTo({top:e.scrollHeight,behavior:'instant'})})()"); B(pg, 'Use my location').last.click(); pg.get_by_text('nobody has filmed it').wait_for(); shot(pg, 'first_clip'); B(pg, 'Go there', True).click(); pg.wait_for_selector('[data-testid=go]')
        step('There by 6:3' in pg.get_by_test_id('eta').inner_text(), 'arrival time'); pg.wait_for_selector('[data-testid=live-map] .sb-pin'); step(pg.evaluate("(()=>{const r=document.querySelector('.sb-pin').getBoundingClientRect(),h=document.elementFromPoint(r.x+22,r.y+22);return !!h.closest('.sb-pin,.sb-you')&&document.querySelector('[data-testid=live-map]').clientHeight>150})()"), 'the map draws with a pin you can see'); pg.wait_for_timeout(500); shot(pg, 'go')
        B(pg, 'Open in Maps').click()
        with c.expect_page() as pop: pg.get_by_role('dialog').get_by_role('link', name='Google Maps').click()
        pop.value.close(); step(wait(lambda: B(pg, 'here, check in').count() == 1), 'after opening Maps, arriving leads'); pg.go_back(); pg.wait_for_timeout(400); step(wait(lambda: pg.get_by_test_id('nudge').count() == 1), 'at the door: the card')
        step(len(data()['places']) <= 1, 'only the place you are heading to is written')
        # ---- check in: too far, then there
        c.set_geolocation({**HOME, 'latitude': 40.0462}); pg.get_by_test_id('pick-btn').click(); pg.wait_for_selector('[data-page^="/go/"] [data-testid=check-note]'); step(re.search(r'about 0\.\d miles away', pg.get_by_test_id('check-note').inner_text()) and not data()['checkins'], 'too far is refused, on that place, and says how far'); shot(pg, 'too_far')
        c.set_geolocation(HOME); pg.goto(BASE + '/checkin'); pg.wait_for_selector('[data-testid=here-list] button'); post('/__fail', {'match': 'rpc/check_in', 'times': 1}); pg.get_by_test_id('here-list').get_by_role('button', name=re.compile('Test Taqueria')).first.click(); pg.get_by_text('Nothing was saved').wait_for(); step(not data()['checkins'], 'a dropped check-in is not shown as done')
        B(pg, 'Check in at Test Taqueria').click(); pg.wait_for_selector('[data-testid=checked-in]'); step(len(data()['checkins']) == 1 and data()['places'][0]['osm_id'] == 'node/101', 'checked in, place written once'); shot(pg, 'checked_in')
        # ---- post a clip: progress, a lost connection, retry, survives a reload
        B(pg, 'Already ate? Rate it').click(); pg.get_by_role('radio', name='4 stars').click(); pg.get_by_text('You gave it 4 stars').wait_for(); step(wait(lambda: [r['stars'] for r in data()['reviews']] == [4]), 'one tap on a star saves it'); B(pg, 'Skip').click(); B(pg, 'Add a few words').click(); step(pg.get_by_role('dialog').get_by_role('radio', name='4 stars').get_attribute('aria-checked') == 'true', 'and it is filled in when you add words'); pg.get_by_label('Your review').fill('Ask for lime'); B(pg, 'Save', True).click(); pg.get_by_text('Ask for lime').wait_for(); step(wait(lambda: data()['reviews'][0]['body'] == 'Ask for lime' and data()['reviews'][0]['stars'] == 4), 'words are saved with the stars'); pg.wait_for_timeout(300); shot(pg, 'rated')
        B(pg, 'Post a photo or clip').click(); step(pg.get_by_label('What did you get?').count() == 0 and B(pg, 'Take a photo').count() == 1 and B(pg, 'Film it').count() == 1, 'photo and film are equal, no fields yet'); pg.get_by_label('Choose a clip').set_input_files({'name': 'x.txt', 'mimeType': 'text/plain', 'buffer': b'x'}); pg.get_by_text('Pick a video or a photo').wait_for()
        pg.get_by_label('Choose a clip').set_input_files(clip); pg.wait_for_selector('[data-testid=preview]', timeout=15000); pg.get_by_label('What did you get?').fill('Test tacos'); pg.get_by_label('Say something').fill('Flow test'); shot(pg, 'create')
        post('/__fail', {'match': 'storage/v1/object/clips', 'times': 1}); B(pg, 'Post', True).click(); pg.get_by_text('Your clip is waiting').wait_for(); step(not data()['clips'], 'a failed upload is not called posted'); shot(pg, 'upload_stuck')
        B(pg, 'Discover', True).click(); step(pg.get_by_test_id('upload-bar').count() == 1, 'the clip waits on every tab'); pg.reload(); step(wait(lambda: len(data()['clips']) == 1), 'after a restart the clip goes up by itself')
        x = data()['clips'][0]; step(x['dish'] == 'Test tacos' and x['media_path'].endswith('.mp4'), 'clip row is right'); step(bool(x.get('poster_path')), 'cover picture made on the phone')
        pg.goto(BASE + '/#now=18:30'); pg.wait_for_selector('.reel'); pg.locator('.feed [data-place=node-101]').evaluate("e=>e.scrollIntoView({behavior:'instant'})"); step(wait(lambda: 'Test tacos' in txt(pg)), 'the clip is on Watch'); step(wait(lambda: any(e['kind'] == 'clip_view' for e in data()['events'])), 'a view is logged'); shot(pg, 'watch_own')
        kinds = {e['kind'] for e in data()['events']}; step({'open', 'go_there', 'maps_open', 'trip_start', 'im_here'} <= kinds, f'events {kinds}')
        pg.goto(BASE + '/create/node-101'); pg.wait_for_timeout(500); pg.get_by_label('Take a photo file').set_input_files(ROOT + '/src/parked/photos/bowl_acai.webp'); pg.wait_for_selector('[data-testid=preview]'); B(pg, 'Post', True).click(); step(wait(lambda: len(data()['clips']) == 2 and any(x['kind'] == 'image' for x in data()['clips'])), 'a photo posts too')
        c.close()

        # ---- people, against a busier server
        reset('full'); c = ctx_of(b); pg = page_of(c, 'people'); login(pg); pg.wait_for_selector('.reel'); me = next(x['id'] for x in data()['profiles'] if x['username'] == 'test.me')
        likes = lambda: sum(l['user_id'] == me for l in data()['likes'])
        first = pg.locator('.reel').first; step('Test Taqueria' in first.inner_text(), 'nearest place first'); step(first.locator('[data-slide]').count() == 2, 'a place holds all its clips')
        first.get_by_role('button', name='Like', exact=True).click(); step(first.get_by_role('button', name='Unlike').inner_text().strip() == '3', 'a like shows at once'); step(wait(lambda: likes() == 1), 'and reaches the server')
        post('/__fail', {'match': 'DELETE /rest/v1/likes', 'times': 1}); first.get_by_role('button', name='Unlike').click(); pg.get_by_text('That like did not go through').wait_for(); step(first.get_by_role('button', name='Unlike').count() == 1 and likes() == 1, 'a failed unlike is put back')
        first.get_by_role('button', name=re.compile('^Comments')).click(); pg.get_by_label('Write a comment').fill('Looks good'); post('/__fail', {'match': 'POST /rest/v1/comments', 'times': 1}); B(pg, 'Post comment').click(); pg.get_by_text('Not sent. Try again').click(); step(wait(lambda: any(x['body'] == 'Looks good' for x in data()['comments'])), 'a comment can be sent again'); shot(pg, 'comments')
        B(pg, 'Delete', True).click(); pg.wait_for_timeout(800); B(pg, 'Tap again').click(); step(wait(lambda: not any(x['body'] == 'Looks good' for x in data()['comments'])), 'own comment deleted'); pg.keyboard.press('Escape'); pg.wait_for_timeout(400)
        pg.mouse.move(200, 300); pg.mouse.down(); pg.wait_for_timeout(600); pg.mouse.up(); step(pg.get_by_role('dialog').count() == 1, 'holding a clip opens its actions'); B(pg, 'Report clip').click(); pg.get_by_role('radio', name='Spam').click(); B(pg, 'Send report').click(); step(wait(lambda: len(data()['reports']) == 1), 'report sent'); B(pg, 'Done').click(); pg.wait_for_timeout(500)
        # tabs keep their place, tapping again goes to the top
        first.locator('xpath=ancestor::main').evaluate('e=>e.scrollTo(0,e.clientHeight*2)'); pg.wait_for_timeout(500); B(pg, 'Discover', True).click(); pg.wait_for_timeout(500); B(pg, 'Watch', True).click(); pg.wait_for_timeout(500)
        top = lambda: pg.evaluate("document.querySelector('.feed').scrollTop"); step(top() > 800, f'Watch keeps its place {top()}'); B(pg, 'Watch', True).click(); pg.wait_for_timeout(600); step(top() == 0, 'tapping the tab again goes to the top')
        # friends
        FRIENDS(pg).click(); B(pg, 'Accept').click(); step(wait(lambda: any(f['follower'] == me for f in data()['follows'] if f['followee'] == next(x['id'] for x in data()['profiles'] if x['username'] == 'test.bo'))), 'follow back'); B(pg, "I'm in").click(); step(wait(lambda: data()['sends'][0]['answer'] == "I'm in"), 'answer reaches the sender')
        pg.get_by_label('Find someone by username').fill('@test.cy'); pg.get_by_text('@test.cy').first.wait_for(); shot(pg, 'find'); pg.get_by_label('Clear').click()
        pg.goto(BASE + '/place/node-104#now=18:30'); pg.wait_for_selector('[data-testid=place]'); B(pg, 'to a friend').click(); B(pg, 'Send to Test Ana').click(); step(wait(lambda: any(s.get('note') == 'Tonight?' for s in data()['sends'])), 'sent to a friend'); pg.keyboard.press('Escape'); pg.wait_for_timeout(400)
        B(pg, 'Rate', True).click(); B(pg, '4 stars').click() if B(pg, '4 stars').count() else pg.get_by_role('radio', name='4 stars').click(); B(pg, 'Post', True).click(); step(wait(lambda: any(r['user_id'] == me and r['stars'] == 4 for r in data()['reviews'])), 'rated'); B(pg, 'Skip').click(); pg.wait_for_timeout(500)
        B(pg, 'Edit yours').click(); step(pg.get_by_role('radio', name='4 stars').get_attribute('aria-checked') == 'true', 'your rating is filled in'); pg.get_by_role('radio', name='5 stars').click(); B(pg, 'Save', True).click(); step(wait(lambda: [r['stars'] for r in data()['reviews'] if r['user_id'] == me] == [5]), 'a second rating replaces the first'); pg.wait_for_timeout(400)
        pg.goto(BASE + '/place/node-101#now=18:30'); pg.wait_for_selector('[data-testid=place]'); B(pg, 'Rate', True).click(); step('Check in at' in pg.get_by_role('dialog').inner_text() and pg.get_by_role('dialog').get_by_role('radio').count() == 0, 'no rating without a check-in'); pg.keyboard.press('Escape'); pg.wait_for_timeout(400)
        # saving a place nobody has touched yet, while someone else adds the same one first
        pg.goto(BASE + '/place/node-105#now=18:30'); pg.wait_for_selector('[data-testid=place]'); n = len(data()['places']); B(pg, 'Save Seasonal').click(); step(wait(lambda: len(data()['places']) == n + 1 and sum(s['user_id'] == me for s in data()['saves']) == 3), 'saving writes the place'); pg.wait_for_timeout(300)
        d2 = ctx_of(b); p2 = page_of(d2, 'race'); login(p2, 'testana'); p2.goto(BASE + '/place/node-106#now=18:30'); p2.wait_for_selector('[data-testid=place]'); pg.goto(BASE + '/place/node-106#now=18:30'); pg.wait_for_selector('[data-testid=place]'); B(p2, 'Save A Test').click(); wait(lambda: len(data()['places']) == n + 2); B(pg, 'Save A Test').click(); step(wait(lambda: sum(s['user_id'] == me for s in data()['saves']) == 4) and len(data()['places']) == n + 2, 'two people adding one place make one row'); d2.close()
        # profile, blocking, feedback
        pg.goto(BASE + '/you'); B(pg, 'Edit profile').click(); pg.get_by_label('Profile photo file').set_input_files(ROOT + '/src/parked/photos/bowl_acai.webp'); pg.get_by_label('Username').fill('test.ana'); B(pg, 'Save', True).click(); pg.get_by_text('Someone has @test.ana').wait_for(); pg.get_by_label('Username').fill('test.me2'); B(pg, 'Save', True).click(); step(wait(lambda: any(x['username'] == 'test.me2' and x['photo_path'] for x in data()['profiles'])), 'profile photo and username saved'); pg.wait_for_timeout(500); shot(pg, 'you')
        B(pg, 'Settings').click(); B(pg, 'Help').click(); B(pg, 'Tell Rafael').click(); pg.get_by_label('Your feedback').fill('Works'); B(pg, 'Send', True).click(); step(wait(lambda: len(data()['feedback']) == 1), 'feedback sent'); pg.wait_for_timeout(400)
        pg.goto(BASE + '/u/test.ana'); pg.wait_for_selector('[data-testid=person]'); B(pg, 'More about').click(); B(pg, 'Block Test Ana').click(); pg.wait_for_timeout(300); B(pg, 'Block Test Ana').click(); step(wait(lambda: len(data()['blocks']) == 1), 'blocked'); pg.wait_for_timeout(500); pg.goto(BASE + '/'); pg.wait_for_selector('.reel'); step('Old fashioned' not in txt(pg) and 'Steak plate' not in txt(pg), 'blocked person is gone from Watch')
        # own clip deleted
        pg.goto(BASE + '/u/test.me2'); pg.get_by_test_id('clip-grid').get_by_role('button').first.click(); B(pg, 'Delete clip').click(); B(pg, 'Delete it').click(); step(wait(lambda: not any(x['user_id'] == me for x in data()['clips'])), 'own clip deleted')
        # server down at start: says so, and Try again works
        pg.goto('about:blank'); post('/__fail', {'match': 'GET /rest/v1/feed', 'times': 1, 'status': 500}); pg.goto(BASE + '/'); pg.wait_for_selector('[data-testid=failed], [data-testid=toast]'); B(pg, 'Try again').click(); pg.wait_for_selector('.reel'); step(True, 'a failed start can be retried')
        # sign out, wrong password, delete the account
        pg.goto(BASE + '/you'); B(pg, 'Settings').click(); B(pg, 'Sign out').click(); pg.wait_for_timeout(300); B(pg, 'Sign out', True).click(); pg.wait_for_selector('.reel'); pg.goto(BASE + '/you'); pg.wait_for_selector('[data-testid=guest]'); B(pg, 'I have an account').click(); pg.get_by_label('Email').fill('testme@example.com'); pg.get_by_label('Password').fill('nope'); B(pg, 'Sign in', True).click(); pg.get_by_text('do not match').wait_for(); B(pg, 'Forgot').click(); step('Ask Rafael' in txt(pg), 'lost password is honest')
        pg.get_by_label('Password').fill('password1'); B(pg, 'Sign in', True).click(); pg.wait_for_function("!/signin|join/.test(location.pathname)"); pg.wait_for_timeout(250); pg.goto(BASE + '/you'); B(pg, 'Settings').click(); B(pg, 'Delete account').click(); pg.get_by_label('To delete it').fill('test.me2'); B(pg, 'Delete everything').click(); pg.wait_for_selector('.reel'); step(not any(x['id'] == me for x in data()['profiles']), 'account deleted'); c.close()

        # ---- how it moves (with motion on)
        reset('full'); c = ctx_of(b, motion='no-preference'); pg = page_of(c, 'motion'); login(pg); pg.wait_for_selector('.reel'); pg.wait_for_timeout(600); cdp = c.new_cdp_session(pg)
        def swipe(x0, y0, x1, y1, ms=16, n=10, hold=False):
            cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x0, 'y': y0}]})
            for i in range(1, n + 1): cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x0 + (x1 - x0) * i / n, 'y': y0 + (y1 - y0) * i / n}]}); pg.wait_for_timeout(ms)
            if not hold: cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
        pg.wait_for_timeout(900); B(pg, 'Not now').count() and B(pg, 'Not now').click(); pg.wait_for_timeout(500)
        pg.locator('.reel [data-place-name]').first.click(); pg.wait_for_timeout(700); B(pg, 'Go there: Test Taqueria').last.click(); pg.wait_for_timeout(700); step(pg.get_by_test_id('place').count() == 1, 'the page under stays alive')
        swipe(6, 400, 236, 400, hold=True); x = pg.evaluate("new DOMMatrix(getComputedStyle(document.querySelector('[data-page^=\"/go\"]')).transform).m41"); step(190 < x < 260, f'the page follows the finger from the edge ({x})'); shot(pg, 'edge'); cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); pg.wait_for_timeout(800); step('/place/' in pg.url and pg.get_by_test_id('go').count() == 0, 'letting go past half goes back one page')
        swipe(6, 400, 60, 400, ms=40); pg.wait_for_timeout(700); step('/place/' in pg.url, 'a short pull springs back'); pg.go_back(); pg.wait_for_timeout(700); step(pg.get_by_test_id('place').count() == 0, 'the phone back button works too')
        pg.locator('.reel').first.get_by_role('button', name=re.compile('^Comments')).click(); pg.wait_for_timeout(700); g = pg.get_by_test_id('sheet-grab').bounding_box(); swipe(150, g['y'] + 10, 150, g['y'] + 260); pg.wait_for_timeout(700); step(pg.get_by_role('dialog').count() == 0, 'a sheet closes when dragged down')
        # Chromium on Windows never finishes a made-up flick, not even on a bare page: there the finger drags it past half instead.
        swipe(340, 300, 60, 300, ms=40) if os.name == 'nt' else swipe(200, 300, 40, 300); pg.wait_for_timeout(900); step('Double burger' in pg.locator('.reel').first.inner_text(), 'sideways shows the next clip from the same place'); step('/place/' not in pg.url, 'and does not leave Watch')
        FRIENDS(pg).click(); pg.wait_for_timeout(500); pg.get_by_test_id('friends').evaluate('e=>e.scrollTo(0,300)'); pg.wait_for_timeout(250); step(pg.get_by_test_id('friends').evaluate("e=>+getComputedStyle(e.querySelector('header [aria-hidden]')).opacity") > .9, 'the large title shrinks into the bar'); c.close()

        # ---- the owner's desk: reports, people, invite links, and a one-time link for a forgotten password
        reset('full'); c = ctx_of(b); pg = page_of(c, 'report'); login(pg); pg.goto(BASE + '/place/node-101#now=18:30'); pg.get_by_test_id('reviews').scroll_into_view_if_needed(); B(pg, 'Report', True).first.click(); pg.get_by_role('radio', name='Spam').click(); B(pg, 'Send report').click(); step(wait(lambda: any(r.get('review_id') for r in data()['reports'])), 'a rating can be reported'); B(pg, 'Done').click(); pg.wait_for_timeout(400)
        pg.wait_for_timeout(500); pg.goto(BASE + '/owner'); pg.get_by_text('only for the owner').wait_for(); step(True, 'a normal member gets nothing on the desk'); post('/__owner', {}); pg.goto(BASE + '/you'); B(pg, 'Settings').click(); B(pg, 'Your desk').click(); pg.get_by_text('people joined').wait_for(); pg.wait_for_timeout(400); shot(pg, 'desk_home')
        pg.get_by_role('tab', name=re.compile('Reports')).click(); pg.get_by_test_id('report').wait_for(); pg.wait_for_timeout(300); shot(pg, 'desk_reports'); B(pg, 'Take it down').click(); pg.wait_for_timeout(300); B(pg, 'Take it down', True).click(); pg.get_by_text('No reports waiting').wait_for(); step(any(r.get('hidden') for r in data()['reviews']), 'taking a rating down hides it')
        pg.get_by_role('tab', name='Invites').click(); pg.get_by_label('Who is it for?').fill('Gym'); B(pg, 'Make a link for 15 people').click(); pg.get_by_text('?invite=BITE-').wait_for(); pg.wait_for_timeout(300); shot(pg, 'desk_invites'); step(True, 'invite links')
        pg.get_by_role('tab', name='People').click(); who = pg.get_by_test_id('member').filter(has_text='test.ana'); who.get_by_role('button').first.click(); who.get_by_role('button', name='New password link').click(); url = who.get_by_test_id('link').inner_text(); shot(pg, 'desk_people'); step('/#reset=' in url, 'a reset link'); c.close()
        c = ctx_of(b); pg = page_of(c, 'reset'); pg.goto(url); pg.get_by_label('New password').fill('brandnew99'); shot(pg, 'reset'); B(pg, 'Save and sign in').click(); pg.wait_for_function("!/reset/.test(location.pathname)"); pg.wait_for_timeout(300); pg.goto(BASE + '/you'); pg.get_by_text('@test.ana').wait_for(); step(True, 'the link sets a new password and signs in'); c.close()
        c = ctx_of(b); pg = page_of(c, 'reset2'); pg.goto(url); pg.get_by_label('New password').fill('brandnew98'); B(pg, 'Save and sign in').click(); pg.get_by_text('This link is used up').wait_for(); step(True, 'and works only once'); c.close()

        # ---- the desk's newer parts: the demo switch, a place removed, and saying so when a file could not be deleted
        reset('full'); c = ctx_of(b); pg = page_of(c, 'desk2'); login(pg); post('/__owner', {}); pg.goto(BASE + '/owner'); sw = pg.get_by_role('switch', name='Demo for new people'); sw.wait_for(); pg.wait_for_timeout(400); sw.click(); step(wait(lambda: data()['demoOn'] is True), 'the owner switches the demo on')
        pg.get_by_role('tab', name='Places').click(); row = pg.get_by_test_id('owner-place').filter(has_text='Corner Coffee Test'); row.get_by_role('button').click(); step(not any(p.get('gone_at') for p in data()['places']), 'one tap removes nothing'); pg.wait_for_timeout(300); B(pg, 'It is gone', True).click(); step(wait(lambda: any(p['name'] == 'Corner Coffee Test' and p['gone_at'] for p in data()['places'])), 'a closed place leaves the map, its clips stay'); c.close()
        if not os.environ.get('SB_REAL'): reset('full', server='today'); c = ctx_of(b); pg = page_of(c, 'desk3'); login(pg); pg.goto(BASE + '/u/test.ana'); pg.get_by_test_id('clip-grid').get_by_role('button').first.click(); B(pg, 'Report clip').click(); pg.get_by_role('radio', name='Spam').click(); B(pg, 'Send report').click(); wait(lambda: data()['reports']); post('/__owner', {}); pg.wait_for_timeout(500); pg.goto(BASE + '/owner'); pg.get_by_role('tab', name='Reports').click(); B(pg, 'Take it down').click(); pg.wait_for_timeout(300); B(pg, 'Take it down', True).click(); pg.get_by_test_id('files-left').wait_for(); step(any(x.get('hidden') for x in data()['clips']), 'when the file is still there the owner is told'); shot(pg, 'desk_file_left'); c.close()

        # ---- the whole demo as a guest, without a location and without a single request about it
        reset('empty', demo=True); c = ctx_of(b, geo=None); pg = page_of(c, 'demo'); pg.goto(BASE + '/friends#now=18:30'); pg.get_by_text('Want to go tonight?').wait_for(); had = {k: len(v) for k, v in data().items() if isinstance(v, list)}; shot(pg, 'demo_friends')
        B(pg, 'Accept').click(); pg.get_by_text('You and Dev (demo) are friends now').wait_for(); B(pg, "I'm in").click(); B(pg, 'Go there: Demo Pizza').first.wait_for(); step(True, 'saying yes to a demo friend shows the way there')
        pg.goto(BASE + '/checkin#now=18:30'); pg.wait_for_selector('[data-testid=gps-off]'); B(pg, 'Try it with a demo place').click(); pg.wait_for_selector('[data-testid=demo-checkin]'); shot(pg, 'demo_checkin'); B(pg, 'Check in', True).click(); pg.wait_for_selector('[data-testid=checked-in]')
        B(pg, 'Already ate? Rate it').click(); pg.get_by_role('radio', name='4 stars').click(); pg.get_by_text('You gave it 4 stars').wait_for(); B(pg, 'Post a photo or clip').click(); B(pg, 'Use a sample photo').click(); pg.get_by_label('What did you get?').fill('My slice'); B(pg, 'Post', True).click(); pg.wait_for_timeout(700)
        pg.goto(BASE + '/you#now=18:30'); pg.get_by_test_id('clip-grid').get_by_text('My slice').wait_for(); step(pg.get_by_text('Demo', exact=True).count() >= 1, 'practice sits in You, marked Demo'); pg.get_by_test_id('clip-grid').get_by_role('button').first.click(); step(B(pg, 'Report clip').count() == 0 and B(pg, 'About this demo').count() == 1, 'nothing to report on a demo clip'); B(pg, 'Comments').click(); pg.get_by_label('Write a comment').fill('Hello'); B(pg, 'Post comment').click(); pg.get_by_test_id('comments').get_by_text('Hello').wait_for(); pg.keyboard.press('Escape'); pg.wait_for_timeout(400)
        pg.goto(BASE + '/u/demo.maya'); pg.get_by_text('Demo person. Not a real account.').wait_for(); step(B(pg, 'More about').count() == 0, 'no report or block on a demo person'); pg.reload(); step(not [x for x in log() if 'demo-' in x['url'] + x['body'] or 'demo.' in x['url'] + x['body']], 'nothing demo reaches the server'); step(had == {k: len(v) for k, v in data().items() if isinstance(v, list)}, 'and no row is written')
        B(pg, 'Demo, what is this?').first.click(); B(pg, 'Hide demo').click(); pg.wait_for_timeout(600); pg.goto(BASE + '/friends'); pg.wait_for_selector('[data-testid=guest]'); step('Maya' not in txt(pg), 'Hide demo hides it'); pg.goto(BASE + '/you'); B(pg, 'Settings').click(); pg.get_by_role('switch', name='Demo places').click(); B(pg, 'Back').click(); pg.wait_for_timeout(600); FRIENDS(pg).click(); pg.get_by_text('Want to go tonight?').wait_for(); step(True, 'and Settings brings it back'); c.close()

        # ---- a new person taps through the whole practice, no addresses typed, nothing sent
        reset('empty', True); c = ctx_of(b, geo=None); pg = page_of(c, 'loop'); pg.goto(BASE + '/#now=18:30'); pg.wait_for_selector('.reel'); pg.wait_for_timeout(900); FRIENDS(pg).click()
        B(pg, "I'm in").first.click(); B(pg, re.compile('^Go there')).first.click(); pg.get_by_text('On the way to').wait_for(); pg.wait_for_timeout(500); B(pg, re.compile('here, check in')).click(); pg.wait_for_timeout(700)
        if pg.get_by_test_id('demo-checkin').count(): B(pg, re.compile('^Check in')).last.click()
        pg.wait_for_selector('[data-testid=checked-in]'); pg.wait_for_timeout(1400); B(pg, 'Already ate? Rate it').click(); pg.get_by_role('radio', name='5 stars').click(); pg.get_by_text('You gave it 5 stars').wait_for(); B(pg, 'Post a photo or clip').click(); B(pg, 'Use a sample photo').click(); pg.get_by_label('What did you get?').fill('My slice'); B(pg, 'Post', True).click()
        pg.get_by_text('My slice').first.wait_for(); shot(pg, 'loop_posted'); step('only on this phone' in txt(pg).lower(), 'practice clip plays on Watch and says it stays on the phone'); step(not any('demo-' in json.dumps(x) for x in log()), 'the whole practice sent nothing to the server'); c.close()

        # ---- location refused
        reset('full'); c = ctx_of(b); pg = page_of(c, 'addplace'); login(pg); n0 = len(data()['places']); pg.goto(BASE + '/checkin'); B(pg, 'Not listed? Add it').click(); pg.get_by_label('Name on the sign').fill('Brand New Test Deli'); shot(pg, 'add_place'); B(pg, 'Add it and check in').click(); pg.wait_for_selector('[data-testid=checked-in]')
        row = data()['places'][-1]; step(len(data()['places']) == n0 + 1 and row['name'] == 'Brand New Test Deli' and not row.get('osm_id') and any(x['place_id'] == row['id'] for x in data()['checkins']), 'a place the map does not know can be added and checked in at'); pg.reload(); pg.wait_for_selector('[data-testid=checked-in]'); step('Brand New Test Deli' in pg.inner_text('body'), 'an added place survives a reload'); c.close()
        reset('full'); c = ctx_of(b, geo=None); pg = page_of(c, 'nogps'); login(pg); pg.goto(BASE + '/checkin'); pg.wait_for_selector('[data-testid=gps-off]'); step('address bar' in txt(pg) and B(pg, 'Try again').count() == 1, 'no location: says how to turn it on, in this browser'); shot(pg, 'gps_off'); pg.goto(BASE + '/discover#now=18:30'); pg.wait_for_selector('[data-testid=place-row]'); step('min' not in pg.locator('[data-testid=place-row]').first.inner_text(), 'no walking times without a real location'); c.close()

        # ---- the Home Screen app: manifest, offline shell, a new version
        reset('full'); c = ctx_of(b, sw='allow'); pg = page_of(c, 'pwa'); login(pg); pg.wait_for_selector('.reel')
        m = json.loads(urllib.request.urlopen(BASE + '/manifest.webmanifest').read()); step(m['display'] == 'standalone' and all(Image.open(f"public/{i['src']}").size == tuple(map(int, i['sizes'].split('x'))) for i in m['icons']), 'manifest and icons')
        pg.evaluate('navigator.serviceWorker.ready.then(()=>1)'); pg.reload(); pg.wait_for_selector('.reel'); kept = pg.evaluate("caches.keys().then(ks=>Promise.all(ks.map(k=>caches.open(k).then(c=>c.keys())))).then(l=>l.flat().map(r=>r.url))"); step(kept and not any(str(PF) in u for u in kept), 'only app files are kept, nothing from the server')
        c.set_offline(True); pg.reload(); pg.wait_for_selector('[data-testid=failed]'); step('No connection' in txt(pg), 'opens offline and says so'); shot(pg, 'offline'); c.set_offline(False); pg.wait_for_selector('.reel')
        old = open('dist-fake/sw.js').read()
        try:
            open('dist-fake/sw.js', 'w').write(re.sub(r"sb-\w{10}", 'sb-newversion', old)); pg.evaluate('navigator.serviceWorker.getRegistration().then(r=>r.update())'); step(wait(lambda: pg.evaluate('navigator.serviceWorker.getRegistration().then(r=>!!r.waiting)')), 'a new version waits, the open app is not interrupted')
            pg.evaluate("Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange',{bubbles:true}))"); pg.wait_for_timeout(1500); step([k for k in pg.evaluate("caches.keys()") if k.startswith('sb-')] == ['sb-newversion'], 'it takes over when you leave the app, the old one is removed')
        finally: open('dist-fake/sw.js', 'w').write(old)
        c.close()
        iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
        c = ctx_of(b, user_agent=iphone); pg = page_of(c, 'iphone'); pg.goto(BASE + '/you'); B(pg, 'Put ScrollBite on your Home Screen').click(); pg.wait_for_timeout(400); step('Add to Home Screen' in pg.get_by_role('dialog').inner_text(), 'iPhone guide'); shot(pg, 'install_iphone'); c.close(); b.close()

def find():
    """Find and go: the demo on Watch, Discover, Place and Go, checking in from the place itself, closed places, food words in search."""
    os.makedirs(OUT + '/flows', exist_ok=True)
    with sync_playwright() as p:
        b = p.chromium.launch(); shot = lambda pg, n: pg.screenshot(path=f'{OUT}/flows/{n}.png'); txt = lambda pg: pg.evaluate('document.body.innerText')
        def until(f, s=8):
            t = time.time()
            while time.time() - t < s:
                if f(): return True
                time.sleep(.1)
            return False
        sent = lambda: [x for x in json.loads(urllib.request.urlopen(FAKE + '/__log').read()) if 'demo-' in x['url'] + x['body']]
        at = lambda pg, sel: pg.evaluate("s=>document.querySelector(s).scrollIntoView({behavior:'instant'})", sel)
        # ---- a guest with the demo on
        reset('empty', True); c = ctx_of(b); pg = page_of(c, 'demo'); pg.goto(BASE + '/#now=18:30'); r = pg.locator('[data-place=demo-pizza]'); r.wait_for(state='attached'); pg.wait_for_timeout(900); at(pg, '[data-place=demo-pizza]'); r.locator('[data-place-name]').wait_for(); pg.wait_for_timeout(500); step('demo pizza' in r.inner_text().lower() and r.inner_text().lower().count('demo') == 1, 'demo clips say so, once')
        step('Mayfair' in pg.get_by_role('group', name='Which places').inner_text(), 'without a location the area is named, not Near you'); step(until(lambda: 'Real pizza near Mayfair' in r.inner_text()), 'a demo clip points at the real thing')
        r.get_by_role('button', name='Like', exact=True).click(); step(until(lambda: r.get_by_role('button', name='Unlike').inner_text().strip() == '6'), 'a demo like needs no account'); r.get_by_role('button', name='Save Demo Pizza').click(); step(until(lambda: r.get_by_role('button', name='Remove Demo Pizza from Saved').count() == 1), 'a demo place can be saved')
        step(r.locator('.bar').count() == 2, 'one bar per clip'); pg.keyboard.press('ArrowRight'); step(until(lambda: 'Margherita' in r.inner_text()), 'sideways: the next clip'); pg.keyboard.press('ArrowLeft'); step(until(lambda: 'Pepperoni' in r.inner_text()), 'and back')
        pg.mouse.click(200, 250); pg.wait_for_timeout(450); step(r.locator('video').first.evaluate('v=>v.paused'), 'a tap pauses')
        B(pg, 'Discover', True).click(); step(pg.get_by_test_id('with-clips').get_by_text('Made up place').count() >= 1 and pg.get_by_test_id('near').get_by_text('Demo ').count() == 0, 'demo is on video, never in the list of places')
        pg.goto(BASE + '/map#now=18:30'); pg.get_by_test_id('map-cards').get_by_role('button').first.wait_for(); step('Demo ' not in txt(pg), 'no demo on the map')
        pg.goto(BASE + '/place/demo-pizza#now=18:30'); pg.get_by_test_id('reviews').get_by_role('article').first.wait_for(); step('OpenStreetMap' not in txt(pg) and 'from ' not in pg.get_by_test_id('reviews').inner_text() and pg.get_by_test_id('clip-grid').count() == 1, 'a demo place: clips and ratings, no average, no map credit')
        B(pg, 'Go there: Demo Pizza').click(); pg.locator('[data-testid=go][data-demo]').wait_for(); step(pg.get_by_test_id('map').count() == 0 and pg.get_by_role('link', name=re.compile('Maps|Start')).count() == 0 and 'This is practice' in txt(pg), 'practice route: drawn, no Maps'); shot(pg, 'demo_go')
        B(pg, 'here, check in').click(); pg.wait_for_function("/checkin.done.demo-pizza/.test(location.pathname)"); step(not sent(), f'the server never hears about the demo {sent()[:2]}'); c.close()
        # ---- check in from the place itself: too far stays here and says how far, then it works without a list
        reset('empty'); c = ctx_of(b, geo={**HOME, 'latitude': 40.0462}); pg = page_of(c, 'direct'); login(pg); pg.goto(BASE + '/place/node-101#now=18:30'); B(pg, 'Check in at Test Taqueria').click(); pg.locator('[data-testid=check-note][data-state=far]').wait_for(); step('miles away' in pg.get_by_test_id('check-note').inner_text() and '/place/' in pg.url and not data()['checkins'], 'too far: stays on the place and says how far'); shot(pg, 'place_far')
        c.set_geolocation(HOME); post('/__fail', {'match': 'rpc/check_in', 'times': 1, 'status': 503}); B(pg, 'Check in at Test Taqueria').click(); pg.locator('[data-testid=check-note]:is([data-state=error],[data-state=offline])').wait_for(); step(not data()['checkins'], 'a dropped check-in is not shown as done')
        B(pg, 'Check in at Test Taqueria').click(); pg.wait_for_function("/checkin.done.node-101/.test(location.pathname)"); step(len(data()['checkins']) == 1, 'checked in at this place, no list in between'); c.close()
        c = ctx_of(b, geo=None); pg = page_of(c, 'denied'); login(pg); pg.goto(BASE + '/go/node-104#now=18:30'); B(pg, 'Start walking').wait_for(); step(B(pg, 'Use my location').count() == 0, 'Go does not ask for the location'); pg.goto(BASE + '/place/node-104#now=18:30'); B(pg, 'Check in at').click(); pg.locator('[data-testid=check-note][data-state=nolocation] li').first.wait_for(); step(pg.locator('[data-testid=check-note] li').count() == 2, 'location off: two steps to turn it on'); c.close()
        # ---- half past eleven at night
        reset('full'); c = ctx_of(b); c.add_init_script("if(location.protocol!='about:')localStorage['sb-phone-v1'] = '{\"loc\":true,\"duelled\":true}'"); pg = page_of(c, 'late'); login(pg, hash_='#now=23:30'); pg.wait_for_selector('.reel'); pg.wait_for_timeout(600); names = pg.locator('.reel[data-place]').evaluate_all('l=>l.map(e=>e.dataset.place)')
        step(names[0] == 'node-103' and names.index('node-104') < names.index('node-101'), f'Watch: open, then hours unknown, then closed {names}')
        at(pg, '[data-place=node-101]'); pg.wait_for_timeout(500); r = pg.locator('[data-place=node-101]'); step(r.locator('.bite').inner_text().strip() == 'Save for tomorrow' and r.inner_text().lower().count('closed') == 1, 'a closed place: save it, and closed is said once'); shot(pg, 'watch_closed')
        pg.get_by_test_id('nudge').get_by_role('button', name='Not now').click(); pg.wait_for_timeout(700); r.locator('.bite').click(); step(until(lambda: r.locator('.bite').inner_text().strip() == 'Saved'), 'saved for tomorrow')
        pg.goto('about:blank'); pg.goto(BASE + '/discover#now=23:30'); pg.get_by_text('Closed right now').wait_for(); t = pg.get_by_test_id('near').inner_text(); step(t.index('Night Owl') < t.index('Hours not listed') < t.index('Closed right now') < t.index('Test Taqueria'), 'Discover: the same order, closed last')
        pg.goto(BASE + '/go/node-101#now=23:30'); pg.get_by_test_id('eta-warn').wait_for(); step(pg.get_by_test_id('go').inner_text().lower().count('closed') == 1 and pg.locator('[data-testid=go] .bite').count() == 1, 'Go: closed said once, one main button'); shot(pg, 'go_closed')
        # ---- food words
        pg.goto('about:blank'); pg.goto(BASE + '/discover#now=18:30'); f = pg.get_by_label('Find a place by name'); f.fill('tacos'); step(until(lambda: 'Test Taqueria' in pg.get_by_test_id('results').inner_text()), 'tacos finds the Mexican place'); f.fill('steak plate'); step(until(lambda: 'Steak plate, on video' in pg.get_by_test_id('results').inner_text()), 'a dish on a clip finds the place')
        f.fill('curry'); pg.get_by_test_id('no-hits').wait_for(); step('No curry found close by' in txt(pg) and pg.get_by_test_id('no-hits').get_by_test_id('place-row').count() >= 3, 'nothing found: places open now instead'); shot(pg, 'search_none'); c.close(); b.close()

start(); only = opt.get('--only')
if only in (None, 'fit'): fit()
if only in (None, 'find'): find()
if only in (None, 'flows'): flows()
print('STEPS:', steps[0]); print('CONSOLE ERRORS:', json.dumps(errs[:20], indent=1)); print('FAILS:', len(fails)); sys.exit(1 if fails or errs else 0)
