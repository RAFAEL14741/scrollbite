#!/usr/bin/env python3
"""/sell, the seller's side, against test/fake-supabase.mjs + fake-sellers.mjs.
  python3 test/sell.py [--nobuild] [--shots=DIR] [--only=gates,form,spot,states,sizes]
Real server, phones, cameras, HEIC and GPS are NOT covered."""
import sys, os, re, ast, json, time, subprocess, atexit, urllib.request, datetime
from zoneinfo import ZoneInfo
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(ROOT)
opt = {a.split('=')[0]: (a.split('=')[1] if '=' in a else '1') for a in sys.argv[1:]}
PF, PA = 5810, 5811; F, A = f'http://localhost:{PF}', f'http://localhost:{PA}'; DIST = '/tmp/sell-dist'
SHOTS = opt.get('--shots', '/tmp/sell-shots'); ONLY = opt.get('--only', '').split(',') if '--only' in opt else None
HOME = {'latitude': 40.0362, 'longitude': -75.0465, 'accuracy': 15}
fails, errs, n = [], [], [0]
JS = {t.targets[0].id: t.value.value for t in ast.parse(open('tour.py').read()).body if isinstance(t, ast.Assign) and getattr(t.targets[0], 'id', '').startswith('JS_')} # the same size checks as tour.py
def ok(x, m):
    n[0] += 1
    if not x: fails.append(m); print('  FAIL', m)
def post(path, body): return urllib.request.urlopen(urllib.request.Request(F + path, json.dumps(body).encode(), {'content-type': 'application/json'})).read()
def db(): return json.loads(urllib.request.urlopen(F + '/__db').read())
def reset(scene='empty', sell=True, **k): flags = {'sellers': sell, **k.pop('flags', {})}; post('/__reset', {'scene': scene, 'flags': flags, **k})
def api(path, body, token=None):
    h = {'content-type': 'application/json', **({'authorization': 'Bearer ' + token} if token else {})}
    return json.loads(urllib.request.urlopen(urllib.request.Request(F + path, json.dumps(body).encode(), h)).read() or 'null')
def owner(what, note=None):
    post('/__owner', {}); t = api('/auth/v1/token?grant_type=password', {'email': 'testme@example.com', 'password': 'password1'})['access_token']
    mine = [s for s in api('/rest/v1/rpc/owner_sellers', {}, t) if s['username'] == 'test.me'][0]
    r = api('/rest/v1/rpc/owner_seller', {'p_id': mine['id'], 'p_do': what, 'p_note': note, 'p_checks': {k: True for k in ['name', 'date', 'fits', 'city', 'insured', 'kitchen']}}, t)
    assert r['ok'], (what, r)
def day(k=0): return (datetime.datetime.now(ZoneInfo('America/New_York')) + datetime.timedelta(days=k)).strftime('%Y-%m-%d')
def mine(): return next((s for s in db()['sellers'] if s['user_id'] == db()['profiles'][0]['id']), None)
def wait(f, ms=6000):
    t = time.time() + ms / 1000
    while time.time() < t:
        try:
            if f(): return True
        except Exception: pass
        time.sleep(.1)
    return False
def start():
    env = {**os.environ, 'VITE_SB_URL': F, 'VITE_OVERPASS': f'{F}/overpass-down,{F}/overpass', 'VITE_TILES': F + '/tiles-down', 'VITE_MAP_STYLE': F + '/style', 'VITE_ROUTER': F}
    if '--nobuild' not in opt: subprocess.run(['npx', 'vite', 'build', '--mode', 'fake', '--outDir', DIST, '--emptyOutDir', '--logLevel', 'error'], check=True, env=env)
    ps = [subprocess.Popen(['node', 'test/fake-supabase.mjs', str(PF)], stdout=subprocess.DEVNULL), subprocess.Popen(['npx', 'vite', 'preview', '--outDir', DIST, '--port', str(PA), '--strictPort'], stdout=subprocess.DEVNULL, start_new_session=True)]
    atexit.register(lambda: (ps[0].terminate(), os.killpg(ps[1].pid, 15)))
    for _ in range(80):
        try: urllib.request.urlopen(F + '/__db'); urllib.request.urlopen(A + '/'); return
        except Exception: time.sleep(.3)
    sys.exit('servers did not start')

QUIET = re.compile(r'Failed to load resource|net::|ERR_|Service Worker')
class Phone:
    def __init__(s, br, w=390, h=844, login=True, geo=True, new=False):
        touch = w < 768 or h < 500; s.w, s.h = w, h
        s.c = br.new_context(viewport={'width': w, 'height': h}, device_scale_factor=1, reduced_motion='reduce', has_touch=touch, is_mobile=touch, service_workers='block', geolocation=HOME, permissions=['geolocation'] if geo else [])
        s.c.set_default_timeout(7000); new or s.c.add_init_script("try{localStorage['sb-phone-v1'] ||= '{\"duelled\":true,\"swiped\":true,\"filmed\":true" + (',"loc":true' if geo else '') + "}'}catch{}")
        s.g = s.c.new_page(); s.g.on('console', lambda m: m.type == 'error' and not QUIET.search(m.text) and errs.append(m.text[:200])); s.g.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e)[:300]))
        if login:
            s.go('/signin'); s.g.get_by_label('Email').fill('testme@example.com'); s.g.locator('input[name=password]').fill('password1'); s.g.locator('button[type=submit]').click(); s.g.wait_for_function("!/signin|join/.test(location.pathname)"); s.g.wait_for_timeout(500)
    def go(s, path, t=600): s.g.goto('about:blank'); s.g.goto(A + path); s.g.wait_for_timeout(t)
    def id(s, x): return s.g.get_by_test_id(x)
    def see(s, x, ms=7000):
        try: s.id(x).last.wait_for(timeout=ms); return True
        except Exception: return False
    def b(s, name, exact=True): return s.g.get_by_role('button', name=name, exact=exact).and_(s.g.locator('button:not([inert] button)')).first
    def text(s): return s.g.evaluate("(document.querySelector('[role=dialog]')||[...document.querySelectorAll('.layer:not([inert])')].pop()||document.body).innerText")
    def has(s, words): return wait(lambda: words in s.text(), 5000)
    def step(s, k):
        try: s.g.locator(f'form[data-step={k}]').wait_for(); return True
        except Exception: return False
    def next(s): s.b('Next').click()
    def field(s, label): return s.g.get_by_label(label, exact=True)
    def file(s, label, path): s.g.get_by_label('File: ' + label, exact=True).set_input_files(path)
    def shot(s, name, full=False):
        s.g.wait_for_timeout(350); os.makedirs(SHOTS, exist_ok=True); s.g.screenshot(path=f'{SHOTS}/{name}.png')
    def look(s, what):
        """Sideways scroll, text under 12px, taps under 44px, things on top of each other."""
        s.g.wait_for_timeout(200)
        for key, label in (('JS_OVER', 'overflow'), ('JS_SMALL', 'small text'), ('JS_TAP', 'small taps')):
            x = s.g.evaluate(JS[key]); ok(not x, f'{what} {s.w}x{s.h}: {label} {x}')
        s.g.evaluate("document.head.insertAdjacentHTML('beforeend','<style id=t-pass>[data-pass],[data-pass] *{pointer-events:auto!important}</style>')")
        x = s.g.evaluate(JS['JS_TEXT']); s.g.evaluate("document.getElementById('t-pass').remove()"); ok(not x, f'{what} {s.w}x{s.h}: {x}')
    def close(s): s.c.close()

def pics():
    big = '/tmp/sell_big.jpg'; im = Image.new('RGB', (4200, 3000), '#F4F1EA'); d = ImageDraw.Draw(im)
    for y in range(200, 2800, 140): d.rectangle((200, y, 200 + (y * 7) % 3200 + 500, y + 40), fill='#222')
    im.save(big, quality=92)
    pdf = '/tmp/sell_report.pdf'; open(pdf, 'wb').write(b'%PDF-1.4\n% test\n'); heic = '/tmp/sell_photo.heic'; open(heic, 'wb').write(b'\0\0\0\x18ftypheic' + b'0' * 200)
    huge = '/tmp/sell_huge.pdf'; open(huge, 'wb').write(b'%PDF-1.4\n' + b'0' * (9 * 1048576))
    return big, pdf, heic, huge

def gates(br):
    print('gates')
    reset(); p = Phone(br, login=False); p.go('/sell'); ok(p.see('sell-guest'), 'guest sees what it is'); p.shot('state-guest'); p.look('guest')
    p.b('Join').click(); ok(wait(lambda: p.g.get_by_role('dialog').count() > 0), 'guest: Join opens the way in'); p.close()
    for name, kw, want in (('under18', {'born': '2012-01'}, 'sell-no'), ('closed', {'sell': False}, 'sell-closed')):
        reset(**kw); p = Phone(br); p.go('/sell'); ok(p.see(want), f'{name} state'); ok(p.id('sell-start').count() == 0, f'{name}: no way in'); p.shot('state-' + name); p.look(name); p.close()
    reset(born=None); p = Phone(br); p.go('/sell'); ok(p.see('sell-start'), 'no birthday: sees the start'); p.b('Start').click(); ok(p.has('When were you born?'), 'no birthday: asked before the form'); p.close()
    reset(sell=False); post('/__owner', {}); p = Phone(br); p.go('/sell'); ok(p.see('sell-start'), 'admin gets in with the switch off'); p.close()
    reset('full', demo=True); p = Phone(br, login=False, new=True); p.go('/?invite=TEST-CODE', 0); p.id('front').wait_for(); p.g.locator('[data-testid=front] .bite').click(); p.id('try').wait_for(); p.go('/sell'); ok(p.see('sell-no') and 'test account' in p.text(), 'test account: a clear no'); p.shot('state-tester'); p.close()
    # the row in Settings
    for name, kw, admin, want in (('off', {'sell': False}, False, 0), ('on', {}, False, 1), ('off admin', {'sell': False}, True, 1), ('off seller', {'sell': False, 'sellers': 'scene', 'scene': 'empty'}, False, 1)):
        reset(**kw); admin and post('/__owner', {}); p = Phone(br); p.go('/settings', 1200); row = p.b(re.compile('^Sell your food here'), False)
        ok(row.count() == want, f'settings row, switch {name}: {row.count()}')
        if name == 'on': row.scroll_into_view_if_needed(); p.shot('settings-row'); row.click(); ok(p.see('sell-start'), 'the row opens /sell')
        p.close()

def form(br, big, pdf, heic, huge):
    print('form')
    reset(); p = Phone(br); g = p.g; p.go('/sell'); ok(p.see('sell-start'), 'start'); p.shot('start'); p.look('start')
    ok(g.get_by_role('link', name=re.compile('city')).get_attribute('href').startswith('https://www.phila.gov/services/permits-violations-licenses/'), 'the city link')
    ok('home kitchen' in p.text(), 'no license yet part'); g.get_by_test_id('no-license').scroll_into_view_if_needed(); p.shot('start-bottom')
    p.b('Start').click(); ok(p.step('who'), 'first step'); p.next(); ok(p.has('Pick the one that fits best.') and p.has('Pick where you usually are.'), 'errors in words next to the fields'); p.shot('form-who-errors')
    g.get_by_role('radio', name='I rent a kitchen').click(); p.field('Business name').fill('Call 215-555-0100'); p.field('What food').fill('Polish'); p.field('Where you usually are').select_option('Mayfair'); p.next(); ok(p.has('no phone number'), 'a phone number is not a name')
    p.field('Business name').fill('Test Pierogi Cart'); p.shot('form-who'); p.look('who')
    p.c.set_offline(True); p.next(); ok(p.has('No connection. Nothing was saved.'), 'no connection on Next'); p.shot('form-offline'); ok(mine() is None, 'nothing saved'); p.c.set_offline(False)
    p.next(); ok(p.step('license'), 'to the license'); ok(mine()['name'] == 'Test Pierogi Cart' and mine()['area'] == 'Mayfair', 'step a saved')
    p.next(); ok(p.has('Type the name exactly') and p.has('Add a photo or PDF of it.'), 'license errors')
    p.field('Name on the license').fill('Test Person'); p.field('License number').fill('PHL-TEST-1'); p.field('Good until').fill(day(-1)); p.next(); ok(p.has('That date has passed'), 'old license date')
    p.field('Good until').fill(day(10))
    p.file('your license', heic); ok(p.has('cannot open that HEIC photo'), 'HEIC this browser cannot read: a clear message')
    p.file('your license', huge); ok(p.has('too big'), 'a 9 MB PDF: too big')
    post('/__fail', {'match': 'storage/v1/object/papers', 'times': 3}); p.file('your license', big)
    ok(p.has('the file was not sent') or p.has('The file was not sent'), 'a dropped upload says so'); ok(p.b('Try again').count() == 1, 'retry is there'); p.shot('form-upload-failed'); post('/__fail', {'match': 'nothing', 'times': 0})
    ok(wait(lambda: (p.b('Try again').click(timeout=800) if p.b('Try again').count() else None) or p.has('Photo added'), 15000), 'retry gets it through')
    pa = [x for x in mine()['papers'] if x['kind'] == 'license']; ok(len(pa) == 1 and pa[0]['path'].endswith('.jpg'), 'stored as jpeg')
    up = [x for x in json.loads(urllib.request.urlopen(F + '/__log').read()) if x['method'] == 'POST' and '/object/papers/' in x['url']]
    size = g.evaluate("async()=>{const i=document.querySelector('.sell-thumb img');await i.decode();return [i.naturalWidth,i.naturalHeight]}"); ok(size[0] == 2200 and size[1] == 1571, f'long side 2200: {size}')
    ok('Cover anything we didn' in p.text(), 'the privacy line'); p.shot('form-license'); p.look('license')
    p.next(); ok(p.step('inspection'), 'to inspection')
    p.field('Date of the latest health inspection').fill(day(-30)); p.file('the inspection', pdf); ok(p.has('PDF added'), 'a PDF goes up'); p.shot('form-inspection')
    # back in the middle: ours, then the phone's
    p.b('Back').click(); ok(p.step('license') and p.field('License number').input_value() == 'PHL-TEST-1' and p.has('Photo added'), 'Back goes one step, nothing lost')
    ok(wait(lambda: g.locator('.sell-thumb img').count() == 1), 'the saved photo shows again (signed address)')
    g.go_back(); ok(p.step('who'), "the phone's Back goes one step too"); p.next(); ok(p.step('license'), 'forward again'); p.next(); ok(p.step('inspection'), 'and again')
    p.next(); ok(p.step('kitchen'), 'a rented kitchen gets the kitchen step')
    # leave and come back
    p.go('/sell'); ok(p.step('kitchen'), 'coming back lands where you stopped')
    p.field('Kitchen name').fill('Test Shared Kitchen'); p.field('Kitchen phone').fill('215 555'); p.next(); ok(p.has('A 10 digit number'), 'short phone')
    p.field('Kitchen phone').fill('215 555 0188'); p.file('the letter', big); ok(p.has('Photo added'), 'letter'); p.shot('form-kitchen'); p.next()
    ok(p.step('insurance'), 'insurance'); p.field('Insured until').fill(day(200)); p.file('your insurance', big); ok(p.has('Photo added'), 'insurance photo'); p.shot('form-insurance'); p.next()
    ok(p.step('contact'), 'contact'); p.field('Your phone').fill('215 555 0100'); p.field('Instagram (optional)').fill('https://instagram.com/x'); p.next(); ok(p.has('Just your name on Instagram'), 'instagram link refused'); p.field('Instagram (optional)').fill('@test.pierogi'); p.field('Allergens in your food').fill('Milk, wheat'); p.shot('form-contact'); p.look('contact'); p.next()
    ok(p.step('send'), 'look it over'); ok(all(x in p.text() for x in ('Test Pierogi Cart', 'PHL-TEST-1', 'Test Shared Kitchen', 'Milk, wheat')), 'the list shows it'); p.shot('form-send'); p.look('send')
    g.get_by_role('button', name=re.compile('^Insurance')).click(); ok(p.step('insurance'), 'change from the list'); p.next(); ok(p.step('send'), 'and straight back')
    p.c.set_offline(True); p.b('Send').click(); ok(p.has('No connection'), 'no connection on Send'); p.c.set_offline(False); ok(mine()['state'] == 'draft', 'still a draft')
    p.b('Send').click(); ok(p.see('sell-sent'), 'sent'); ok(mine()['state'] == 'sent', 'the server has it'); p.shot('state-sent'); p.look('sent')
    ok(not re.search(r'\b(safe|verified)\b', p.text(), re.I), 'no safe / verified')
    return p

def spot(br, p):
    print('spot')
    g = p.g; owner('approve'); p.go('/sell', 1500); ok(p.see('sell-spot'), 'approved'); ok(p.see('ending') and 'license ends on' in p.text(), 'the 30 day line')
    # the new license: paper, date, send; the owner says no, then yes
    p.b('Send the new one').click(); ok(p.see('renew'), 'renew opens'); p.b('Send it').click(); ok(p.has('Add the new paper first'), 'renew needs the paper')
    def again(d):
        p.file('your new food license', '/tmp/sell_big.jpg'); ok(p.has('Photo added'), 'the new paper is up'); p.field('Good until').fill(d); p.b('Send it').click()
    again(day(1)); ok(p.has('later than the old one'), 'an earlier date is refused'); p.shot('renew'); p.look('renew')
    p.field('Good until').fill(day(400)); p.b('Send it').click(); ok(p.see('renew-waits'), 'it waits for us'); old = mine()['license_until']; ok(old != day(400), 'the old date still counts'); p.shot('renew-waits')
    owner('norenew', 'The photo is too blurry to read.'); p.go('/sell', 1200); ok(p.has('too blurry to read') and p.b('Send the new one').count() == 1, 'a no: the note and another try')
    p.b('Send the new one').click(); again(day(400)); ok(p.see('renew-waits'), 'sent again'); owner('renew'); p.go('/sell', 1200); ok(mine()['license_until'] == day(400) and p.id('ending').count() == 0, 'yes: new date, the line is gone')
    # the rest looks at the line again
    p.go('/sell', 1500)
    ok(wait(lambda: p.b('I’m open here').count() == 1), 'location on: the spot is found by itself'); p.shot('spot-form'); p.look('spot form')
    ok(p.b('I’m open here').evaluate('e=>e.getBoundingClientRect().bottom<=innerHeight'), 'the big button is on the screen without scrolling')
    p.b('I’m open here').click(); ok(p.see('live'), 'one tap and live'); s = mine()['spot']; ok(s and abs(s['lat'] - 40.0362) < 1e-4, f'the server has the spot {s}')
    ok('Until' in p.text() and 'On the map now' in p.text(), 'where and until when'); p.shot('spot-live'); p.look('spot live')
    p.c.set_offline(True); p.b('Close now').click(); ok(p.has('You are still showing'), 'no connection on close'); p.c.set_offline(False); p.b('Close now').click(); ok(wait(lambda: mine()['spot'] is None) and p.has('Where are'), 'closed')
    # later, with a street
    ok(wait(lambda: p.b('I’m open here').count() == 1), 'found again'); p.field('Street or corner').fill('Cottman Ave'); p.b('Later').click()
    t = datetime.datetime.now() + datetime.timedelta(days=1); p.field('Start').fill(t.strftime('%Y-%m-%dT11:00')); p.field('Until').fill('15:00'); p.b('I’m open here').click(); ok(p.see('live'), 'set for later')
    ok('On the map from' in p.text() and 'Cottman Ave' in p.text() and 'tomorrow' in p.text(), 'says from when'); p.shot('spot-later'); p.b('Cancel this').click(); ok(wait(lambda: mine()['spot'] is None), 'cancelled')
    ok(wait(lambda: p.b('I’m open here').count() == 1), 'form again'); p.field('Until').fill('23:59'); p.b('Later').click(); p.field('Start').fill(t.strftime('%Y-%m-%dT08:00')); p.b('I’m open here').click(); ok(p.has('14 hours at most'), 'too long a spot says why')
    for name, where in (('Your shop desk', '/shop/'), ('Your page', '/place/')):
        p.go('/sell', 1200); g.get_by_role('button', name=re.compile('^' + name)).click(); ok(wait(lambda: g.evaluate('location.pathname').startswith(where)), name + ' opens'); g.wait_for_timeout(900); p.shot('spot-' + where.strip('/')); ok('Kitchen\nonly' not in p.text(), name + ' is theirs')
    p.close()
    # location off: a pin by hand
    q = Phone(br, geo=False); g = q.g; q.go('/sell', 1500); ok(q.see('sell-spot') and q.b('I’m open here').count() == 0, 'no location: no open button yet')
    q.b('Use my location').click(); ok(q.has('Put a pin on the map'), 'location refused: says what to do')
    q.b('Put a pin on the map').click(); ok(q.see('live-map', 12000), 'the map: ' + q.g.locator('.sell-map').inner_html()[:300]); g.wait_for_timeout(1500); box = g.locator('.sell-map').bounding_box(); x, y = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
    g.mouse.move(x, y); g.mouse.down(); g.mouse.move(x + 60, y + 30, steps=8); g.wait_for_timeout(200); g.mouse.up()
    ok(wait(lambda: q.b('I’m open here').count() == 1), 'moving the map places the pin'); q.shot('spot-pin'); q.look('spot pin')
    q.b('I’m open here').click(); ok(q.see('live'), 'live from a pin'); s = mine()['spot']; ok(s and (abs(s['lat'] - 40.0362) > 1e-5 or abs(s['lng'] + 75.0465) > 1e-5), f'the pin moved {s}'); q.close()

def states(br):
    print('states')
    reset('empty', sellers='scene'); p = Phone(br); p.go('/sell', 1500)
    ok(p.see('fix-note') and p.step('insurance'), "fix: the note on top, straight to the insurance"); ok('cut off' in p.text(), 'his words'); p.shot('state-fix'); p.look('fix')
    big = '/tmp/sell_big.jpg'; p.file('your insurance', big); ok(p.has('Photo added'), 'new photo'); p.next(); ok(p.step('send') and p.b('Send again').count() == 1, 'then look and send again'); p.shot('state-fix-send')
    p.b('Send again').click(); ok(p.see('sell-sent'), 'sent again')
    for what, note, want, name in (('approve', None, 'sell-spot', 'approved'), ('pause', 'A guest said the stand was not there.', 'sell-paused', 'paused'), ('resume', None, 'sell-spot', 'resumed'), ('refuse', 'This license is for another business.', 'sell-refused', 'refused')):
        owner(what, note); p.go('/sell', 1500); ok(p.see(want), name); note and ok(note in p.text(), name + ': the note'); p.shot('state-' + name); p.look(name)
    p.close()
    reset(); p = Phone(br); post('/__fail', {'match': 'rpc/seller_mine', 'times': 6}); p.go('/sell', 1500); ok(p.see('sell-error'), 'no connection on opening'); p.shot('state-error'); post('/__fail', {'match': 'nothing', 'times': 0})
    for _ in range(8):
        if p.b('Try again').count(): p.b('Try again').click(); p.g.wait_for_timeout(500)
    ok(p.see('sell-start'), 'Try again brings it'); p.close()

def keyboard(p, what):
    """The keyboard covers the lower part: the app lifts pages by --kb. Every box, focused, stays between the top and the button."""
    if p.w >= 768: return
    kb = 300 if p.h > 500 else 180
    p.g.evaluate(f"document.documentElement.style.setProperty('--kb','{kb}px')"); p.g.wait_for_timeout(450)
    for el in p.g.locator('form[data-step] :is(input:not([type=file]),textarea,select)').all():
        el.focus(); el.evaluate("e=>e.scrollIntoView({block:'nearest'})")
        r = el.evaluate(f"""e=>{{const q=e.getBoundingClientRect(),b=document.querySelector('[data-testid=sell-form] .bite').getBoundingClientRect();
          const h=document.elementFromPoint(q.left+q.width/2,q.top+q.height/2);return {{seen:h===e||e.contains(h),bite:b.bottom<=innerHeight-{kb}+1,q:[q.top,q.bottom],b:b.top}}}}""")
        if not r['seen']: el.evaluate("e=>e.scrollIntoView({block:'center'})"); r['seen'] = el.evaluate("e=>{const q=e.getBoundingClientRect();return document.elementFromPoint(q.left+q.width/2,q.top+q.height/2)===e}")
        ok(r['seen'] and r['bite'], f'{what} {p.w}x{p.h} with keyboard: {r}')
    p.g.evaluate("document.documentElement.style.setProperty('--kb','0px')")

def sizes(br):
    print('sizes')
    for w, h in ((320, 568), (390, 844), (844, 390), (1280, 800)):
        at = f'{w}x{h}'
        reset(); p = Phone(br, w, h, login=False); p.go('/sell'); p.see('sell-guest'); p.shot(f'{at}-guest'); p.look('guest'); p.close()
        reset(); p = Phone(br, w, h); p.go('/sell'); p.see('sell-start'); p.shot(f'{at}-start'); p.look('start')
        p.g.get_by_test_id('no-license').scroll_into_view_if_needed(); p.look('start, lower'); p.shot(f'{at}-start-low'); p.close()
        reset('empty', sellers='scene'); p = Phone(br, w, h); p.go('/sell', 1500); ok(p.step('insurance'), f'{at} fix'); p.shot(f'{at}-fix'); p.look('fix'); keyboard(p, 'fix')
        p.b('Back').click(); ok(p.step('send'), f'{at} list'); p.shot(f'{at}-send'); p.look('send')
        for label, k in (('You and your food', 'who'), ('Food license', 'license'), ('Health inspection', 'inspection'), ('Insurance', 'insurance'), ('Phone and allergens', 'contact')):
            p.g.get_by_role('button', name=re.compile('^' + label)).click(); ok(p.step(k), f'{at} {k}'); p.g.wait_for_timeout(300); p.shot(f'{at}-step-{k}'); p.look(k); keyboard(p, k)
            p.g.evaluate("document.querySelector('form[data-step]').closest('.layer').scrollTo(0,1e5)"); p.look(k + ', lower'); p.b('Back').click(); p.step('send')
        p.b('Send again').click(); p.see('sell-sent'); p.shot(f'{at}-sent'); p.look('sent'); owner('approve'); p.go('/sell', 1500)
        ok(wait(lambda: p.b('I’m open here').count() == 1), f'{at} spot'); p.g.wait_for_timeout(600); p.shot(f'{at}-spot'); p.look('spot')
        ok(p.b('I’m open here').evaluate('e=>e.getBoundingClientRect().bottom<=innerHeight'), f'{at}: open button on screen')
        p.g.evaluate("[...document.querySelectorAll('.layer')].pop().scrollTo(0,1e5)"); p.shot(f'{at}-spot-low'); p.look('spot, lower')
        p.g.evaluate("[...document.querySelectorAll('.layer')].pop().scrollTo(0,0)"); p.b('I’m open here').click(); p.see('live'); p.shot(f'{at}-live'); p.look('live'); p.close()

def main():
    start(); big, pdf, heic, huge = pics()
    with sync_playwright() as pw:
        br = pw.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        run = lambda k: not ONLY or k in ONLY
        if run('gates'): gates(br)
        if run('form'):
            p = form(br, big, pdf, heic, huge)
            if run('spot'): spot(br, p)
        if run('states'): states(br)
        if run('sizes'): sizes(br)
        br.close()
    ok(not errs, f'console errors: {errs[:6]}')
    print(f'{n[0] - len(fails)} of {n[0]} checks passed, {len(fails)} failed. Shots in {SHOTS}')
    sys.exit(1 if fails else 0)
main()
