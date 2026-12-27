#!/usr/bin/env python3
"""Small sellers: Rafael's desk and what buyers see, against test/fake-supabase.mjs + test/fake-sellers.mjs.
  python3 test/sellers.py [--nobuild] [--shots=DIR] [--only=off,desk,buyers]"""
import sys, os, json, time, subprocess, atexit, urllib.request, datetime, re
from zoneinfo import ZoneInfo
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(ROOT)
P = int(os.environ.get('SB_PORT', 5830)); F, A = f'http://localhost:{P}', f'http://localhost:{P + 1}'; DIST = '/tmp/sellers-dist'
opt = {a.split('=')[0]: (a.split('=')[1] if '=' in a else '1') for a in sys.argv[1:]}
SHOTS = opt.get('--shots', '/tmp/sellers-shots'); ONLY = opt.get('--only', 'off,desk,buyers').split(',')
NY = ZoneInfo('America/New_York'); HOME = {'latitude': 40.0362, 'longitude': -75.0465, 'accuracy': 15}
fails, errs, n = [], [], [0]
def ok(x, m):
    n[0] += 1
    if not x: fails.append(m); print('  FAIL', m)
def post(path, body): return urllib.request.urlopen(urllib.request.Request(F + path, json.dumps(body).encode(), {'content-type': 'application/json'})).read()
def data(): return json.loads(urllib.request.urlopen(F + '/__db').read())
def log(): return json.loads(urllib.request.urlopen(F + '/__log').read())
def reset(on=True, **k): post('/__reset', {'scene': 'full', 'sellers': 'scene', 'flags': {'sellers': on}, **k})
def api(who, fn, args=None):
    tok = json.loads(post('/auth/v1/token?grant_type=password', {'email': who + '@example.com', 'password': 'password1'}))['access_token']
    r = urllib.request.Request(F + '/rest/v1/rpc/' + fn, json.dumps(args or {}).encode(), {'content-type': 'application/json', 'authorization': 'Bearer ' + tok})
    return json.loads(urllib.request.urlopen(r).read())
def seller(name): return next(s for s in data()['sellers'] if s['name'] == name)
def start():
    env = {**os.environ, 'VITE_SB_URL': F, 'VITE_OVERPASS': f'{F}/overpass-down,{F}/overpass', 'VITE_TILES': F + '/tiles-down', 'VITE_MAP_STYLE': F + '/style', 'VITE_ROUTER': F}
    if '--nobuild' not in opt: subprocess.run(['npx', 'vite', 'build', '--mode', 'fake', '--outDir', DIST, '--emptyOutDir', '--logLevel', 'error'], check=True, env=env)
    a = subprocess.Popen(['node', 'test/fake-supabase.mjs', str(P)], stdout=subprocess.DEVNULL); b = subprocess.Popen(['npx', 'vite', 'preview', '--outDir', DIST, '--port', str(P + 1), '--strictPort', '--bypass-lock'], stdout=subprocess.DEVNULL, start_new_session=True)
    atexit.register(lambda: (a.terminate(), os.killpg(b.pid, 15)))
    for _ in range(80):
        try: urllib.request.urlopen(F + '/__db'); urllib.request.urlopen(A + '/'); return
        except Exception: time.sleep(.3)
    raise SystemExit('servers did not start')
QUIET = re.compile('Failed to load|Service Worker|ERR_|net::')
SMALL = '''(()=>{const root=document.querySelector('[role=dialog]')||[...document.querySelectorAll('.layer:not([inert])')].pop()||document.querySelector('[data-page]:not([inert])')||document.body; const out=[];
 root.querySelectorAll('[data-testid=desk-sellers] *, [data-testid=seller] *, [data-testid=checked-list] *, [data-testid=zoom] *, [data-state=notout] *').forEach(e=>{const t=[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim());if(t&&parseFloat(getComputedStyle(e).fontSize)<12)out.push('small '+e.textContent.slice(0,20))});
 root.querySelectorAll('[data-testid=desk-sellers] :is(button,a,label), [data-testid=seller] button, [data-testid=zoom] button').forEach(e=>{const r=e.getBoundingClientRect();if(r.width&&(r.width<43.5||r.height<43.5))out.push('tap '+e.textContent.slice(0,20)+' '+r.width+'x'+r.height)});
 if(document.documentElement.scrollWidth>innerWidth+1)out.push('sideways'); return out.slice(0,6)})()'''
class Phone:
    def __init__(s, br, who=None, w=390, h=844):
        touch = w < 768
        s.c = br.new_context(viewport={'width': w, 'height': h}, device_scale_factor=1, reduced_motion='reduce', has_touch=touch, is_mobile=touch, service_workers='block', geolocation=HOME, permissions=['geolocation']); s.c.set_default_timeout(8000)
        s.c.add_init_script("try{localStorage['sb-phone-v1'] ||= '{\"duelled\":true,\"swiped\":true,\"filmed\":true,\"loc\":true}'}catch{}")
        s.g = s.c.new_page(); s.g.on('console', lambda m: m.type == 'error' and not QUIET.search(m.text) and errs.append(m.text[:200])); s.g.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e)[:300]))
        if who: s.go('/signin'); s.g.get_by_label('Email').fill(who + '@example.com'); s.g.locator('input[name=password]').fill('password1'); s.g.locator('button[type=submit]').click(); s.g.wait_for_function("!/signin|join/.test(location.pathname)"); s.g.wait_for_timeout(500)
    def go(s, path, t=1200): s.g.goto('about:blank'); s.g.goto(A + path); s.g.wait_for_timeout(t)
    def id(s, x): return s.g.get_by_test_id(x)
    def b(s, name, exact=True): return s.g.get_by_role('button', name=name, exact=exact).and_(s.g.locator('button:not([inert] button)')).first
    def text(s): return s.g.evaluate("(document.querySelector('[role=dialog]')||[...document.querySelectorAll('.layer:not([inert])')].pop()||document.querySelector('[data-page]:not([inert])')||document.body).innerText")
    def shot(s, name, t=400, full=False):
        s.g.wait_for_timeout(t); os.makedirs(SHOTS, exist_ok=True); s.g.screenshot(path=f'{SHOTS}/{name}.png', full_page=full)
        bad = s.g.evaluate(SMALL); ok(not bad, f'{name}: {bad}')
    def pin(s, name): return s.g.locator(f'.sb-pin[aria-label^="{name}"]').count()
    def close(s): s.c.close()

def off(br):
    print('off'); reset(False)
    g = Phone(br); g.go('/place/' + seller('Test Taco Truck')['place_id'], 2000)
    ok(g.id('seller').count() == 0 and 'License checked' not in g.text(), 'flag off: no label')
    g.go('/discover', 1500); g.go('/map', 1500)
    ok(not [x for x in log() if 'sellers_checked' in x['url']], 'flag off: sellers_checked is never asked')
    ok(g.g.evaluate("localStorage.getItem('sb-sellers')") is None, 'flag off: nothing kept'); g.close()

def open_seller(s, name):
    b = s.id('desk-seller').filter(has_text=name).locator('button[aria-expanded]').first
    if b.get_attribute('aria-expanded') != 'true': b.click()
    s.g.wait_for_timeout(300)
def desk_of(br, w=390, h=844):
    s = Phone(br, 'testme', w, h); s.go('/owner', 1500); return s
def shops(s): s.g.get_by_role('tab', name=re.compile('^Shops')).click(); s.id('desk-sellers').wait_for()

def desk(br):
    print('desk'); reset(False); post('/__owner', {})
    # a rented kitchen that waits, so the kitchen line is there to see
    me = 'testme'; api('testpopup', 'seller_mine')
    d = data(); pop = next(s for s in d['sellers'] if s['name'] == 'Test Pierogi Stand'); ok(pop['state'] == 'sent', 'scene: one waits')
    s = desk_of(br); ok('1 seller waits' in s.text() and '1 thing needs' in s.text().replace('\n', ' ') or 'seller waits' in s.text(), 'the desk says a seller waits'); s.shot('desk_now')
    sw = s.g.get_by_role('switch', name='Small sellers'); ok(sw.count() == 1, 'the switch is there'); ok('an adult is behind the business' in s.text(), 'what must be true first')
    sw.scroll_into_view_if_needed(); sw.click(force=True); s.b('Yes, turn it on').click(); s.g.wait_for_timeout(800); ok(api(me, 'app_flags')['sellers'] is True, 'switched on')
    ok(s.g.get_by_role('tab', name='Shops 1').count() == 1, 'the tab counts the one that waits')
    shops(s); s.shot('desk_list'); t = s.id('desk-sellers').inner_text()
    ok('Waiting for you'.upper() in t.upper() and 'Test Pierogi Stand' in t and 'Papers end in 200 days' in t, 'waiting first, approved with the days'); ok('Test Me Cart' in t, 'the one sent back is listed')
    open_seller(s, 'Test Pierogi Stand'); ok(s.id('seller-open').get_by_role('link', name='215 555 0100').get_attribute('href') == 'tel:2155550100', 'tap to call')
    ok(s.id('checks').locator('input').count() == 5, 'no kitchen line for a pop-up'); s.shot('desk_open')
    ok(not [x for x in log() if '/object/sign/' in x['url']], 'no paper link before a tap')
    # a PDF
    s.b('Open: Food license').click(); link = s.g.get_by_role('link', name='Open the PDF'); link.wait_for(); ok('token=' in link.get_attribute('href') and link.get_attribute('target') == '_blank', 'the PDF opens in a new tab')
    # a paper that fails
    post('/__fail', {'match': 'sign/papers', 'times': 1, 'status': 400}); s.b('Open: Proof of insurance').click(); s.g.get_by_text('That paper did not open. Try again.').wait_for(); ok(True, 'a failed paper says so'); s.id('papers').scroll_into_view_if_needed(); s.shot('desk_paper_fail')
    s.b('Open: Proof of insurance').click(); s.g.wait_for_timeout(600); ok(s.g.get_by_role('link', name='Open the PDF').count() == 2, 'and the second tap works')
    ok(s.g.get_by_role('link', name='Look it up with the city').get_attribute('href') == 'https://www.phila.gov/departments/department-of-licenses-and-inspections/', 'the city')
    # approve
    ap = s.b('Approve'); ok(ap.is_disabled(), 'approve waits for every tick')
    boxes = s.id('checks').locator('input')
    for i in range(boxes.count() - 1): boxes.nth(i).check()
    ok(ap.is_disabled(), 'one missing tick still waits'); boxes.last.check(); ok(ap.is_enabled(), 'all ticked'); ap.scroll_into_view_if_needed(); s.shot('desk_ticked')
    ap.click(); s.g.get_by_role('dialog').wait_for(); ok(seller('Test Pierogi Stand')['state'] == 'sent', 'it asks once more'); s.shot('desk_sure'); s.b('Yes, approve').click(); s.g.wait_for_timeout(1000)
    x = seller('Test Pierogi Stand'); ok(x['state'] == 'approved' and x['place_id'] and x['checks'] == {k: True for k in ('name', 'date', 'fits', 'city', 'insured')}, 'approved with the checks')
    ok(s.g.get_by_role('tab', name='Shops', exact=True).count() == 1, 'the number is gone')
    # pause, resume
    open_seller(s, 'Test Taco Truck'); s.b('Pause').click(); s.b('Pause them').click(); ok('Write a short note' in s.text(), 'pause needs a note')
    s.g.get_by_label('What they read').fill('A guest says the truck was not there.'); s.b('Pause them').click();
    s.g.get_by_role('dialog').get_by_role('button', name='Pause them').click(); s.g.wait_for_timeout(1000); ok(seller('Test Taco Truck')['state'] == 'paused', 'paused'); ok(s.id('sellers-paused').count() == 1, 'listed as paused')
    s.id('sellers-paused').scroll_into_view_if_needed(); s.shot('desk_paused')
    truck_id = seller('Test Taco Truck')['place_id']; f = Phone(s.g.context.browser); f.go('/place/' + truck_id, 2500); t = f.text(); ok('Not out right now' in t and 'losed for good' not in t and 'License checked' not in t, 'paused, on a phone that never saw them: not out, never closed for good: ' + t[:200]); f.shot('buyer_paused')
    open_seller(s, 'Test Taco Truck'); s.b('Resume').click(); s.g.get_by_role('dialog').get_by_role('button', name='Resume').click(); s.g.wait_for_timeout(1000); ok(seller('Test Taco Truck')['state'] == 'approved', 'resumed')
    s.close()
    # fix, with a ready line
    reset(); post('/__owner', {}); s = desk_of(br); shops(s); open_seller(s, 'Test Pierogi Stand'); s.b('Fix this').click(); s.b('Send it back').click(); ok('Write a short note' in s.text(), 'fix needs a note')
    ok(s.id('seller-note').locator('[aria-pressed]').count() == 5, 'five ready lines'); s.b('The photo is too blurry to read.').click(); s.id('seller-note').scroll_into_view_if_needed(); s.shot('desk_fix')
    s.b('Send it back').click(); s.g.wait_for_timeout(1000); x = seller('Test Pierogi Stand'); ok(x['state'] == 'fix' and x['note'] == 'The photo is too blurry to read.', 'sent back with the note'); s.close()
    # no, and a failure in plain words
    reset(); post('/__owner', {}); s = desk_of(br); shops(s); open_seller(s, 'Test Pierogi Stand'); s.b('No').click(); s.g.get_by_label('What they read').fill('We cannot take home kitchens.')
    post('/__fail', {'match': 'owner_seller', 'times': 1, 'status': 500}); s.b('Say no').click(); s.g.get_by_role('dialog').get_by_role('button', name='Say no').click(); s.g.wait_for_timeout(800); ok('Nothing changed' in s.text() and seller('Test Pierogi Stand')['state'] == 'sent', 'a failure changes nothing and says so')
    s.b('Say no').click(); ok('We cannot take home kitchens.' in s.text(), 'the sure sheet shows the words'); s.g.get_by_role('dialog').get_by_role('button', name='Say no').click(); s.g.wait_for_timeout(1000); ok(seller('Test Pierogi Stand')['state'] == 'refused', 'refused'); s.close()
    # a rented kitchen has its own line; a photo opens large and zooms
    reset(); post('/__owner', {})
    tok = json.loads(post('/auth/v1/token?grant_type=password', {'email': 'testme@example.com', 'password': 'password1'}))
    uid = tok['user']['id']; jpg = open('src/parked/videos/v1.jpg', 'rb').read()
    def up(kind):
        path = f'{uid}/{kind}-abc123.jpg'; urllib.request.urlopen(urllib.request.Request(F + '/storage/v1/object/papers/' + path, jpg, {'content-type': 'image/jpeg', 'authorization': 'Bearer ' + tok['access_token']})); return api('testme', 'seller_paper', {'p_kind': kind, 'p_path': path})
    api('testme', 'seller_save', {'p': {'kind': 'kitchen', 'kitchen_name': 'Test Shared Kitchen', 'kitchen_phone': '215 555 0188'}}); ok(up('license')['ok'] and up('kitchen')['ok'], 'photos uploaded'); ok(api('testme', 'seller_send')['ok'], 'sent again')
    s = desk_of(br); shops(s); open_seller(s, 'Test Me Cart'); ok(s.id('checks').locator('input').count() == 6 and 'I called the kitchen' in s.text(), 'the kitchen line'); ok(s.g.get_by_role('link', name='Call the kitchen').get_attribute('href') == 'tel:2155550188', 'call the kitchen')
    s.b('Open: Food license').click(); s.id('zoom').wait_for(); s.shot('desk_photo'); s.b('Go closer').click(); ok(s.g.evaluate("(()=>{const i=document.querySelector('[data-testid=zoom] img');return i.getBoundingClientRect().width>innerWidth*2&&i.naturalWidth>0})()"), 'zoomed'); s.shot('desk_photo_close'); s.b('Close').click(); ok(s.id('zoom').count() == 0, 'closed'); s.close()
    # new papers from somebody who is already approved: their dates were near the end
    for which in ('yes', 'no'):
        reset(); post('/__owner', {})
        tok = json.loads(post('/auth/v1/token?grant_type=password', {'email': 'testme@example.com', 'password': 'password1'})); uid = tok['user']['id']
        def up(kind, tag):
            path = f'{uid}/{kind}-{tag}.jpg'; urllib.request.urlopen(urllib.request.Request(F + '/storage/v1/object/papers/' + path, jpg, {'content-type': 'image/jpeg', 'authorization': 'Bearer ' + tok['access_token']})); return api('testme', 'seller_paper', {'p_kind': kind, 'p_path': path})
        day = lambda k: (datetime.datetime.now(NY) + datetime.timedelta(days=k)).strftime('%Y-%m-%d')
        api('testme', 'seller_save', {'p': {'license_until': day(10)}}); ok(up('license', 'old1')['ok'] and api('testme', 'seller_send')['ok'], 'sent with a near date')
        me_id = seller('Test Me Cart')['id']
        r = api('testme', 'owner_seller', {'p_id': me_id, 'p_do': 'approve', 'p_note': None, 'p_checks': {k: True for k in ('name', 'date', 'fits', 'city', 'insured')}}); ok(r['ok'], f'approved first {r}')
        ok(up('license', 'new1')['ok'], 'new paper up'); r = api('testme', 'seller_renew', {'p_license': day(365), 'p_insured': None}); ok(r['ok'], f'renew sent {r}')
        s = desk_of(br); t = s.text(); ok('2 sellers wait' in t, 'home counts the renewal: ' + t[:200]); ok(s.g.get_by_role('tab', name='Shops 2').count() == 1, 'tab counts the renewal'); shops(s)
        w = s.id('sellers-sent').inner_text(); ok('Test Me Cart' in w and 'New license, good until' in w, 'under Waiting for you: ' + w); ok(s.id('desk-seller').filter(has_text='Test Me Cart').count() == 1, 'listed once')
        open_seller(s, 'Test Me Cart'); t = s.id('seller-open').inner_text(); ok('Was ' in t and 'Now ' in t and s.id('checks').count() == 0, 'old and new date, no checklist')
        ok(s.id('papers').locator('li').count() == 1, 'only the new paper'); s.b('Open: Food license').click(); s.id('zoom').wait_for(); s.b('Close').click()
        yes = s.b('New dates are right'); ok(yes.is_disabled(), 'waits for the tick')
        if which == 'yes':
            s.id('renew-read').locator('input').check(); yes.scroll_into_view_if_needed(); s.shot('desk_renew'); yes.click(); s.g.wait_for_timeout(1000)
            x = seller('Test Me Cart'); ok(x['state'] == 'approved' and x['license_until'] == day(365) and not x.get('renew'), 'renewed')
        else:
            s.b('Fix this').click(); s.b('Send it back').click(); ok('Write a short note' in s.text(), 'norenew needs a note'); s.b('The photo is too blurry to read.').click(); s.b('Send it back').scroll_into_view_if_needed(); s.shot('desk_renew_fix'); s.b('Send it back').click(); s.g.wait_for_timeout(1000)
            x = seller('Test Me Cart'); ok(x['state'] == 'approved' and x['license_until'] == day(10) and not x.get('renew') and x['note'] == 'The photo is too blurry to read.', 'new dates not taken, still approved')
        ok(s.g.get_by_role('tab', name='Shops 1').count() == 1, 'one left that waits'); ok('Test Me Cart' in s.id('sellers-approved').inner_text(), 'back under approved'); s.close()
    # wide
    reset(); post('/__owner', {}); s = desk_of(br, 1280, 800); shops(s); open_seller(s, 'Test Pierogi Stand'); s.id('desk-sellers').scroll_into_view_if_needed(); s.shot('desk_wide'); s.close()

def buyers(br):
    print('buyers'); reset()
    truck, cater = seller('Test Taco Truck')['place_id'], seller('Test Family Catering')['place_id']
    # live
    g = Phone(br); g.go('/place/' + truck, 2000); t = g.text()
    ok(re.search(r'Here until \d{1,2}(:\d\d)? [AP]M, Frankford Ave', t), 'live: here until'); ok('License checked' in t and not re.search(r'\bsafe\b|verified food|approved by the city', t, re.I), 'the label, and no promise'); ok(g.b('Go there: Test Taco Truck').count() == 1 and g.b('Check in at Test Taco Truck').count() == 1, 'live: go there and check in'); g.shot('buyer_live')
    g.id('checked').click(); g.g.get_by_role('dialog').wait_for(); t = g.text(); ok('We don\u2019t inspect kitchens.' in t and 'food license' in t and 'kitchen they rent' not in t, 'the sheet, for a truck'); g.shot('buyer_sheet'); g.b('OK').click(); g.close()
    # not out
    g = Phone(br); g.go('/place/' + cater, 2000); t = g.text(); ok('Not out right now' in t and 'License checked' in t, 'no spot: says so'); ok(g.b('Go there: Test Family Catering').count() == 0 and g.b('Check in at Test Family Catering').count() == 0, 'no go there, no check in'); ok('can go there and check in while they are out' in t and 'Closed for good' not in t, 'the reason in words'); g.shot('buyer_notout')
    g.b('Save Test Family Catering').click(); g.g.wait_for_timeout(500); ok(g.b('Remove Test Family Catering from Saved').count() == 1, 'guest can save it')
    g.go('/go/' + cater, 1500); ok(g.id('go').get_attribute('data-state') == 'notout' and 'nowhere to go yet' in g.text(), '/go says why'); g.shot('buyer_go_notout')
    g.go('/saved', 1500); g.shot('buyer_saved'); ok('Test Family Catering' in g.text(), 'it stays in Saved'); g.close()
    # map, discover, check in, with and without a spot
    g = Phone(br, 'testana'); g.go('/map', 3500); ok(g.pin('Test Taco Truck') == 1, 'map: the live truck has its pin'); ok(g.pin('Test Family Catering') == 0, 'map: no spot, no pin'); g.shot('map_live')
    g.go('/discover', 2500); t = g.text(); ok('Test Taco Truck' in t and 'Test Family Catering' not in t, 'discover: only the one that is out')
    g.g.get_by_label('Find a place by name').fill('Test'); g.g.wait_for_timeout(1200); t = g.text(); ok('Test Taco Truck' in t and 'Test Family Catering' not in t, 'search too')
    g.go('/checkin', 2500); ok('Test Family Catering' not in g.text(), 'check in: not listed'); ok('Test Taco Truck' in g.text(), 'check in: the truck is'); g.shot('checkin')
    g.go('/pick', 2000); ok('Test Family Catering' not in g.text(), 'pick: not offered'); g.close()
    # next spot
    tm = (datetime.datetime.now(NY) + datetime.timedelta(days=1)).replace(hour=14, minute=0, second=0, microsecond=0)
    r = api('testcater', 'seller_spot', {'p_lat': 40.0368, 'p_lng': -75.047, 'p_street': 'Cottman Ave', 'p_from': tm.isoformat(), 'p_until': (tm + datetime.timedelta(hours=4)).isoformat()}); ok(r['ok'], f'spot announced {r}')
    g = Phone(br); g.go('/place/' + cater, 2000); t = g.text(); ok('Next: Tomorrow 2 PM, Cottman Ave' in t, 'next out: ' + t[:200]); ok(g.b('Go there: Test Family Catering').count() == 0, 'announced is not live'); g.shot('buyer_next'); g.go('/map', 3000); ok(g.pin('Test Family Catering') == 0, 'announced: not on the map'); g.close()
    # a spot that ends while you look, and one that moves
    now = datetime.datetime.now(NY)
    r = api('testtruck', 'seller_spot', {'p_lat': 40.0372, 'p_lng': -75.0462, 'p_street': 'Ryan Ave', 'p_from': (now - datetime.timedelta(minutes=5)).isoformat(), 'p_until': (now + datetime.timedelta(seconds=12)).isoformat()}); ok(r['ok'], 'moved')
    g = Phone(br); g.go('/place/' + truck, 2500); ok('Ryan Ave' in g.text(), 'the new street'); g.g.wait_for_timeout(11500); t = g.text(); ok('Not out right now' in t and g.b('Go there: Test Taco Truck').count() == 0, 'the spot ended: it goes by itself'); g.close()
    # a shop page of their own
    reset(); truck = seller('Test Taco Truck')['place_id']
    page = {'live': True, 'tone': 'red', 'sign': 'awning', 'known': 'al pastor', 'line': 'We cut it in front of you.', 'signed': None, 'dishes': [], 'facts': {}, 'week': [[[660, 1200]]] * 7, 'days': [], 'replies': {}, 'phone': None, 'website': None, 'instagram': 'testtacos', 'book_url': None, 'special': None, 'cover_path': None}
    for who, name in ((truck, 'shoppage_live'), (seller('Test Family Catering')['place_id'], 'shoppage_notout')):
        g = Phone(br); g.g.route('**/rest/v1/rpc/shop_page*', lambda route: route.fulfill(json=page, headers={'access-control-allow-origin': '*'})); g.go('/place/' + who, 2500); t = g.text()
        ok(g.id('shop-page').count() + g.g.locator('.shop-top').count() > 0 and 'al pastor' in t.lower() or 'We cut it' in t, name + ': the shop page is drawn'); ok('License checked' in t and ('Here until' in t if 'live' in name else 'Not out right now' in t), name + ': label and spot'); ok('11am' not in t, name + ': no week of opening hours')
        tall = g.g.evaluate("[...document.querySelectorAll('[data-testid=seller-spot], [data-testid=checked] span:last-child')].map(e => Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight)))"); ok(tall == [1, 1], f'{name}: one line each {tall}'); g.shot(name); g.close()
    g = Phone(br, w=1280, h=800); g.go('/place/' + truck, 2500); ok('Here until' in g.text(), 'wide'); g.shot('buyer_live_wide'); g.close()
    g = Phone(br, w=1280, h=800); g.go('/place/' + seller('Test Family Catering')['place_id'], 2500); g.shot('buyer_notout_wide'); g.close()

start()
with sync_playwright() as p:
    br = p.chromium.launch()
    for name in ONLY:
        try: {'off': off, 'desk': desk, 'buyers': buyers}[name](br)
        except Exception as e: fails.append(f'{name} stopped: {str(e)[:600]}'); print('  FAIL', fails[-1]); n[0] += 1
    br.close()
for e in dict.fromkeys(errs): print('  CONSOLE', e)
print(f'sellers.py: {n[0]} checks, {len(fails)} failed, {len(errs)} console errors; shots in {SHOTS}')
sys.exit(1 if fails or errs else 0)
