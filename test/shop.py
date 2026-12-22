#!/usr/bin/env python3
"""The shop side against the REAL SQL: hand-over, the editor, the menu, the public page, allergy, two people at once, no signal.
  SB_PORT=5740 python3 test/shop.py [--nobuild] [--shots=DIR] [--only=hand,make,edit,menu,page,states]"""
import sys, os, json, time, re, subprocess, atexit, urllib.request
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(ROOT); sys.path.insert(0, ROOT + '/test')
P = int(os.environ.setdefault('SB_PORT', '5740')); F, A = f'http://localhost:{P}', f'http://localhost:{P + 1}'
import shop_scene as S
SHOTS = next((a.split('=')[1] for a in sys.argv if a.startswith('--shots=')), None); ONLY = next((a.split('=')[1].split(',') for a in sys.argv if a.startswith('--only=')), None)
FIX = os.environ.get('SB_FIX', '/home/claude/plan2/sql/fix_shop.sql')
fails, errs, n = [], [], [0]
def ok(x, m):
    n[0] += 1
    if not x: fails.append(m); print('  FAIL', m)
def up(u):
    try: urllib.request.urlopen(u); return True
    except Exception: return False
def start():
    env = {**os.environ, 'VITE_SB_URL': F, 'VITE_OVERPASS': f'{F}/overpass-down,{F}/overpass', 'VITE_TILES': F + '/tiles-down', 'VITE_MAP_STYLE': F + '/style', 'VITE_ROUTER': F}
    if '--nobuild' not in sys.argv: subprocess.run(['npx', 'vite', 'build', '--mode', 'fake', '--logLevel', 'error'], check=True, env=env)
    if not up(F + '/__db'): p = subprocess.Popen(['node', 'test/real-server.mjs', str(P)], stdout=subprocess.DEVNULL); atexit.register(p.terminate)
    if not up(A + '/'): q = subprocess.Popen(['npx', 'vite', 'preview', '--outDir', 'dist-fake', '--port', str(P + 1), '--strictPort'], stdout=subprocess.DEVNULL, start_new_session=True); atexit.register(lambda: os.killpg(q.pid, 15))
    for _ in range(80):
        if up(F + '/__db') and up(A + '/'): break
        time.sleep(.3)
    if os.path.exists(FIX) and not S.sql("select 1 x from pg_proc where proname='dish_order'"): S.run(open(FIX).read() + "\nnotify pgrst,'reload schema';"); time.sleep(1.5)
def log(): return json.loads(urllib.request.urlopen(F + '/__log').read())
def wait(f, ms=5000):
    t = time.time() + ms / 1000
    while time.time() < t:
        if f(): return True
        time.sleep(.1)
    return False
one = lambda q: S.sql(q)[0]
QUIET = re.compile('Failed to load|Service Worker|ERR_|net::')
class Phone:
    def __init__(s, p, w=390, h=844, who=None, **k):
        s.br = p.chromium.launch(); touch = w < 768; s.c = s.br.new_context(viewport={'width': w, 'height': h}, reduced_motion=k.pop('motion', 'reduce'), has_touch=touch, is_mobile=touch, service_workers='block', geolocation={'latitude': 40.0362, 'longitude': -75.0465, 'accuracy': 15}, permissions=['geolocation', 'clipboard-read', 'clipboard-write'], **k); s.c.set_default_timeout(7000)
        s.c.add_init_script("try{localStorage['sb-phone-v1'] ||= '{\"duelled\":true,\"swiped\":true,\"filmed\":true,\"loc\":true}'}catch{}")
        s.g = s.c.new_page(); s.g.on('console', lambda m: m.type == 'error' and not QUIET.search(m.text) and errs.append(m.text[:200])); s.g.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e)[:300]))
        if who: s.login(who)
    def go(s, path, t=900): s.g.goto('about:blank'); s.g.goto(A + path + ('' if '#' in path else '#now=18:30')); s.g.wait_for_timeout(t)
    def b(s, name, exact=False): return s.g.get_by_role('button', name=name, exact=exact).and_(s.g.locator('button:not([inert] button)')).first
    def text(s): return s.g.evaluate("(document.querySelector('[role=dialog]')||[...document.querySelectorAll('.layer:not([inert])')].pop()||document.body).innerText")
    def login(s, who): s.go('/signin'); s.g.get_by_label('Email').fill(who + '@example.com'); s.g.locator('input[name=password]').fill('password1'); s.g.locator('button[type=submit]').click(); s.g.wait_for_function("!/signin|join/.test(location.pathname)"); s.g.wait_for_timeout(500)
    def shot(s, name, t=350):
        s.g.wait_for_timeout(t)
        if SHOTS: os.makedirs(SHOTS, exist_ok=True); s.g.screenshot(path=f'{SHOTS}/{name}.png')
    def close(s): s.br.close()
def link(place, role='owner', tok='tok-abc-123456789'): S.run(f"insert into private.place_links(place_id,role,token_hash) values('{place}','{role}',private.sha('{tok}'))"); return '/run#' + tok
def photos():
    a, b = '/tmp/shop_ph1.jpg', '/tmp/shop_ph2.jpg'; S.crop(S.pic('pizza_margherita'), .75).resize((900, 1200)).save(a); S.pic('pizza_meat').resize((900, 1200)).save(b)
    from PIL import Image, ImageDraw
    im = S.crop(S.pic('demo_noodle_soup'), 1).resize((900, 900)); m = Image.new('L', im.size, 0); ImageDraw.Draw(m).ellipse((20, 20, 880, 880), fill=255); im.putalpha(m); big = Image.new('RGBA', (1300, 1300)); big.paste(im, (200, 200)); big.save('/tmp/shop_cut.png'); return a, b, '/tmp/shop_cut.png'
def bare(only=('pizza',)):
    ids = S.scene(only=list(only)); S.run('delete from public.place_team; delete from public.dishes; delete from public.specials; delete from public.shop_pages'); return ids

def hand(p):
    i = bare()['pizza']; s = Phone(p); g = s.g
    s.go('/run'); ok(g.get_by_test_id('run-info').count() == 1 and '10 new guests' in s.text(), 'without a code /run says what it is and what it costs')
    s.go('/run#not-a-real-token-1'); ok(g.get_by_test_id('run-dead').count() == 1, 'an unknown code says it is used up')
    s.go(link(i)); g.get_by_text('This is yours').wait_for(); ok('#' not in g.url, 'the key leaves the address'); s.shot('hand_guest'); s.b('I only work here').click(); ok('ask the owner' in s.text().lower(), 'somebody who works there is told who to ask'); s.b('I am the owner').click()
    s.b('Make it mine').click(); ok('Tick the box first' in s.text(), 'the box has to be ticked'); g.get_by_text('I run this place').click(); s.b('Make it mine').click(); g.wait_for_url('**/join'); ok(True, 'a guest goes to join'); s.close()
    s = Phone(p, who='testme'); g = s.g; s.go('/run#tok-abc-123456789'); g.get_by_text('I run this place').click(); s.b('Make it mine').click(); g.get_by_test_id('yours').wait_for(); s.shot('hand_yours', 700)
    ok(one("select count(*) n from public.place_team where role='owner'")['n'] == 1, 'they are the owner in the database'); s.b('Make my page').click(); g.get_by_test_id('editor').wait_for(); ok('/page' in g.url, 'straight to the page')
    s.go('/run#tok-abc-123456789'); ok(g.get_by_test_id('run-dead').count() == 1, 'the same code does not work twice'); s.close()
    S.run("update private.accounts set born=null where user_id=(select id from public.profiles where username='test.bo')"); s = Phone(p, who='testbo'); g = s.g; s.go(link(i, 'helper', 'tok-help-1234567')); s.b('I').first; g.get_by_role('button', name='I\u2019m in').click(); g.get_by_role('dialog').wait_for(); ok('born' in s.text().lower(), 'without a birthday we ask for it'); s.close()
    s = Phone(p, who='testana'); g = s.g; s.go('/run#tok-help-1234567'); g.get_by_role('button', name='I\u2019m in').click(); g.get_by_test_id('yours').wait_for(); s.b('Open the shop').click(); g.get_by_test_id('shop').wait_for(); ok(g.get_by_role('button', name='Page', exact=True).count() == 0, 'a helper has no Page tab'); s.go('/shop/node-9001/page'); ok(g.get_by_test_id('editor').count() == 0, 'and cannot open the editor'); s.close()
    s = Phone(p, who='testcy'); s.go('/shop/node-9001'); ok(s.g.get_by_test_id('shop-closed').count() == 1, 'a stranger does not get in'); s.close()

def make(p):
    i = bare()['pizza']; a, b, _ = photos(); S.run(f"insert into public.place_team(place_id,user_id,role) select '{i}',id,'owner' from public.profiles where username='test.me'"); s = Phone(p, who='testme'); g = s.g; t0 = time.time()
    s.go('/shop/node-9001/page', 1300); ok('Show the dish people come for' in s.text() or 'SHOW THE DISH' in s.text().upper(), 'the first time it starts with the photo'); s.shot('make_1')
    g.get_by_test_id('lib').first.set_input_files(a); s.b('Use').wait_for(); s.shot('make_2', 500); s.b('Use').click(); g.get_by_role('radio', name='Pizza').wait_for(); g.get_by_role('radio', name='Pizza').click(); g.get_by_role('radio', name='Awning').click(); s.shot('make_3', 700); s.b('Next').click()
    g.wait_for_timeout(300); g.keyboard.type('the wood fired pie'); s.shot('make_4'); s.b('Next').click()
    for k, (nm, pr, ph) in enumerate((('Pepperoni pie', '16.50', b), ('Cheese pie', '14', None), ('Garlic knots', '6', None))):
        s.b('Add a dish').click(); g.get_by_test_id('dish-form').wait_for(); g.wait_for_timeout(250)
        if ph: g.locator('[role=dialog] [data-testid=lib]').set_input_files(ph)
        g.get_by_label('What is it called?').fill(nm); g.get_by_label('How much?').fill(pr); (k == 0) and s.shot('make_5', 500); s.b('Add it').click(); g.get_by_test_id('dish-form').wait_for(state='detached')
    s.shot('make_6', 600); s.b('Next').click(); s.b('Tue to Sun').click(); g.get_by_label('Tuesday closes').fill('22:00'); s.b('Same on every open day').click(); s.shot('make_7', 500); s.b('That').click(); s.shot('make_8', 700)
    guest = Phone(p); guest.go('/place/node-9001', 1500); ok('wood fired' not in guest.text(), 'nobody sees it before it is live')
    s.b('Put it live').click(); g.get_by_test_id('live-now').wait_for(); s.shot('make_9', 700); r = one("select * from public.shop_pages"); ok(r['live'] and r['tone'] == 'red' and r['sign'] == 'awning' and r['known'] == 'the wood fired pie' and r['cover_path'] and r['week'][0] == [] and r['week'][1] == [[660, 1320]], 'everything is in the database')
    ok(one('select count(*) n from public.dishes')['n'] == 3, 'three dishes'); guest.go('/place/node-9001', 1500); ok('wood fired' in guest.text() and '$16.50' in guest.text(), 'a guest sees it with the prices'); guest.shot('make_guest'); guest.close(); print('  first page made by the robot in', round(time.time() - t0), 's'); s.close()

def edit(p):
    i = S.scene(only=['pizza'])['pizza']; s = Phone(p, who='testme'); g = s.g; pt = lambda x: g.locator(f'[data-part={x}] > .pt-hit').first; D = lambda: (S.sql("select data from private.shop_drafts") or [{'data': {}}])[0]['data']; status = lambda: g.locator('.ed-top [role=status]').inner_text()
    s.go('/shop/node-9001/page', 1300); s.shot('edit_all'); ok('Live' in status(), 'it says the page is live')
    pt('known').click(); g.wait_for_timeout(300); ok(g.evaluate("document.activeElement.tagName") == 'TEXTAREA', 'tap the words: the cursor stands in them'); g.keyboard.press('Control+A'); g.keyboard.type('square pie \U0001F355'); s.shot('edit_known'); ok('\U0001F355' not in g.locator('.inplace textarea').input_value(), 'emojis stay out'); s.b('Done').click(); ok(wait(lambda: D().get('known', '').strip() == 'square pie'), 'saved as a draft by itself')
    ok(one('select known from public.shop_pages')['known'] == 'the wood fired pie', 'guests still see the old words'); ok('not live' in status(), 'and it says so')
    pt('line').click(); g.wait_for_timeout(200); g.keyboard.press('Control+A'); g.keyboard.type('Nut free since 1998'); s.b('Done').click(); ok('ask you in person' in s.text(), 'allergy words are refused while you type'); s.shot('edit_words'); g.locator('.inplace textarea').fill('Call 215 555 0100'); ok('their own place' in s.text(), 'phone numbers too'); g.locator('.inplace textarea').fill('Two brothers, one oven.'); s.b('Done').click()
    pt('look').click(); g.get_by_role('radio', name='Bowl').click(); g.get_by_role('radio', name='Board').click(); s.shot('edit_look', 600); s.b('Done').click(); g.wait_for_timeout(300); s.b('Undo').click(); ok(wait(lambda: D().get('sign') != 'board' and D().get('tone') == 'purple'), 'undo takes back one step')
    pt('photo').click(); s.b('Dish on your colour').click(); g.wait_for_timeout(250); s.shot('edit_photo'); s.b('Photo on top').click(); s.b('Done').click()
    pt('facts').click(); s.b('Cash only').click(); s.shot('edit_facts'); s.b('Done').click(); pt('links').click(); g.get_by_label('Instagram').fill('@slicebros'); g.get_by_label('Website').fill('slicebros.com'); s.b('Done').click(); ok(g.get_by_test_id('tray').count() == 1 and 'https://' in s.text(), 'a wrong link does not go through'); g.get_by_label('Website').fill('https://slicebros.com'); s.shot('edit_links'); s.b('Done').click()
    s.b('Put it live').click(); ok(wait(lambda: one('select known from public.shop_pages')['known'] == 'square pie'), 'put live'); r = one('select * from public.shop_pages'); ok(r['facts'].get('cash_only') and r['tone'] == 'purple' and r['website'] is None, 'all of it, and the link waits'); ok({x['field'] for x in S.sql("select field from private.shop_changes where state='waiting'")} == {'instagram', 'website'}, 'for Rafael')
    g.wait_for_timeout(300); g.get_by_test_id('toast').get_by_text('Undo').click(); ok(wait(lambda: one('select known from public.shop_pages')['known'] == 'the wood fired pie'), 'and back with one tap'); g.wait_for_timeout(400)
    # a day that is different, live at once
    g.locator('[data-part=hours] > .pt-hit').last.click(); g.get_by_label('Which day').fill(time.strftime('%Y-%m-%d')); s.b('Closed').click(); ok(wait(lambda: S.sql('select closed from public.shop_days')), 'a special day is saved'); s.shot('edit_hours', 600); s.b('Done').click(); guest = Phone(p); guest.go('/place/node-9001', 1500); ok('Closed today' in guest.text(), 'guests see closed today'); guest.close(); S.run('delete from public.shop_days')
    # two people
    S.run(f"insert into public.place_team(place_id,user_id,role) select '{i}',id,'owner' from public.profiles where username='test.ana'; delete from private.shop_drafts"); s.go('/shop/node-9001/page', 1200); t = Phone(p, who='testana'); t.go('/shop/node-9001/page', 1200)
    pt('known').click(); g.locator('.inplace textarea').fill('mine'); s.b('Done').click(); ok(wait(lambda: D().get('known') == 'mine'), 'the first one saves'); t.g.wait_for_timeout(5200); t.g.locator('[data-part=look] > .pt-hit').first.click(); t.g.get_by_role('radio', name='Coffee').click(); t.b('Done').click(); ok(wait(lambda: D().get('tone') == 'coffee' and D().get('known') == 'mine'), 'two people: both changes stay'); ok('mine' in t.text(), 'and the second one sees the first'); t.close()
    # no signal
    s.c.set_offline(True); g.wait_for_timeout(200); pt('known').click(); g.locator('.inplace textarea').fill('kept here'); s.b('Done').click(); ok(wait(lambda: 'Kept on this phone' in status()), 'no signal: it says where the change is'); s.shot('edit_offline'); s.c.set_offline(False); ok(wait(lambda: D().get('known') == 'kept here', 9000), 'and sends it when the signal is back')
    # a dish without a background, by Rafael: at once
    S.run("set session_replication_role=replica; update public.profiles set is_admin=true where username='test.me'"); s.go('/shop/node-9001/page', 1300); pt('photo').click(); g.get_by_test_id('lib').first.set_input_files(photos()[2]); s.b('Use').click(); g.wait_for_timeout(900); s.shot('edit_cut'); s.b('Done').click(); s.b('Put it live').click(); ok(wait(lambda: one('select cut_state from public.shop_pages')['cut_state'] == 'ok'), 'Rafael puts a cut-out up in one go'); s.close()

def menu(p):
    S.scene(only=['pizza']); s = Phone(p, who='testme'); g = s.g; names = lambda: [x['name'] for x in S.sql('select name from public.dishes where removed_at is null order by sort')]
    s.go('/shop/node-9001/menu', 1300); s.shot('menu_list'); before = names(); checked = one("select min(price_ok_at) t from public.dishes")['t']
    h = g.get_by_role('button', name='Move Mozzarella sticks').bounding_box(); top = g.get_by_role('button', name='Move Margherita').bounding_box(); g.mouse.move(h['x'] + 20, h['y'] + 30); g.mouse.down()
    for k in range(1, 13): g.mouse.move(h['x'] + 20, h['y'] + 30 + (top['y'] - h['y'] - 20) * k / 12); g.wait_for_timeout(16)
    s.shot('menu_drag', 150); g.mouse.up(); ok(wait(lambda: names()[0] == 'Mozzarella sticks'), 'drag a dish to the top'); ok(names()[1:4] == before[:3], 'the others keep their order'); ok(one("select min(price_ok_at) t from public.dishes")['t'] == checked, 'moving does not say the price was checked')
    g.get_by_role('button', name='Pepperoni pie is sold out').click(); ok(wait(lambda: one("select off_until from public.dishes where name='Pepperoni pie'")['off_until']), 'sold out with one tap'); guest = Phone(p); guest.go('/place/node-9001', 1500); ok('Sold out today' in guest.text(), 'guests see it'); guest.close()
    g.get_by_role('button', name='Change Cannoli').click(); g.get_by_test_id('dish-form').wait_for(); g.get_by_label('How much?').fill('abc'); s.b('Save').click(); ok('like 14' in s.text(), 'a price that is none is asked again'); g.get_by_label('How much?').fill('$5'); s.b('Save').click(); ok(wait(lambda: one("select cents from public.dishes where name='Cannoli'")['cents'] == 500), 'a new price'); g.get_by_test_id('dish-form').wait_for(state='detached')
    g.get_by_role('button', name='Change Garlic knots').click(); s.b('Take it off the menu').click(); ok(wait(lambda: 'Garlic knots' not in names()), 'off the menu'); g.get_by_text('Undo').click(); ok(wait(lambda: 'Garlic knots' in names()), 'and back')
    i = one('select id from public.places where osm_id=\'node/9001\'')['id']; S.run(f"insert into public.dishes(place_id,name,cents,sort) select '{i}','Dish number '||n,100*n,n+9 from generate_series(1,24) n"); s.go('/shop/node-9001/menu', 1200); ok('30 of 30' in s.text() and s.g.get_by_role('button', name='Add a dish').count() == 0, 'thirty is the most'); s.close()

def page(p):
    ids = S.scene(); s = Phone(p); g = s.g
    for k, key in (('pizza', 9001), ('halal', 9002), ('pho', 9003), ('bakery', 9004)): s.go(f'/place/node-{key}', 1500); ok(g.locator('.bite').count() == 1, f'{k}: one Bite'); s.shot('page_' + k)
    s.go('/place/node-9001', 1400); ok(not any('dish_wants' in x['url'] for x in log()[-5:]), 'nothing is counted by looking'); s.b('All 6').click(); g.get_by_test_id('menu-swipe').wait_for(); s.shot('swipe_1', 600); ok('1 of 6' in s.text(), 'the menu opens on the pick'); g.keyboard.press('ArrowRight'); g.wait_for_timeout(500); ok('2 of 6' in s.text(), 'next dish'); s.b('I want this').click(); g.wait_for_timeout(500); s.shot('swipe_2'); ok('Go get it' in s.text() or 'GO GET IT' in s.text(), 'I want this turns into going there'); ok('pepperoni' in g.evaluate("localStorage['sb-wants']").lower(), 'a guest keeps the wish on the phone')
    s.b('Go get it').click(); g.wait_for_url('**/go/**'); s.go('/place/node-9001', 1200); mark = len(log()); s.b('What to say').click(); g.get_by_role('dialog').wait_for(); s.shot('allergy_1'); s.b('Show this at the counter').click(); g.get_by_label('I cannot eat').fill('peanuts and sesame'); s.shot('allergy_2'); ok('peanut' not in json.dumps(log()[mark:]) and 'peanut' not in json.dumps(g.evaluate('({...localStorage,...sessionStorage})')), 'an allergy is never sent and never kept'); s.close()
    s = Phone(p, who='testana'); s.go('/place/node-9002/menu', 1400); s.b('I want this').click(); ok(wait(lambda: S.sql('select 1 x from public.dish_wants')), 'a member\u2019s wish is on the server'); s.b('Take it off').click(); ok(wait(lambda: not S.sql('select 1 x from public.dish_wants')), 'and can be taken off'); s.close()

def states(p):
    ids = S.scene(); s = Phone(p); g = s.g
    S.run(f"update public.shop_pages set cover_path=null,cover_kind=null where place_id='{ids['pizza']}'"); s.go('/place/node-9001', 1400); ok(g.get_by_test_id('example').count() == 1, 'no photo: the food is called an example'); s.shot('state_nophoto')
    S.run(f"update public.places set name='Papa Giuseppe and Daughters Old Neighborhood Tomato Pie Kitchen' where id='{ids['bakery']}'; update public.places set name='Antonopoulos Family Restaurant and Grill' where id='{ids['halal']}'"); s.go('/place/node-9004', 1400); s.shot('state_long_photo'); s.go('/place/node-9002', 1400); s.shot('state_long_dish')
    S.run(f"insert into private.place_told(place_id,user_id,what) select '{ids['pho']}',id,'gone' from public.profiles where username in ('test.ana','test.bo')") if S.sql("select 1 x from pg_tables where tablename='place_told'") else S.run(f"update public.places set gone_at=now() where id='{ids['pho']}'"); s.go('/place/node-9003', 2500); s.shot('state_gone'); ok(g.get_by_test_id('gone').count() == 1, 'closed for good says so'); s.close()
    t = Phone(p, who='testme'); t.go('/shop/node-9002', 1300); t.shot('frame_tonight'); t.g.get_by_role('button', name=re.compile('switch shop')).click(); t.g.get_by_role('dialog').wait_for(); t.shot('frame_switch', 600); t.g.get_by_role('dialog').get_by_text('Slice Brothers').click(); ok(wait(lambda: 'node-9001' in t.g.url), 'switch to the other shop')
    S.run(f"delete from public.place_team where place_id='{ids['pizza']}'; delete from public.shop_pages where place_id='{ids['pizza']}'"); t.go('/shop/node-9001', 1300); ok(t.g.get_by_test_id('shop-closed').count() == 1, 'a page that was given back is closed'); t.shot('state_back'); t.close()
    for w, h in ((320, 568), (430, 932), (1280, 800)):
        x = Phone(p, w, h, who='testme')
        for name, path in (('place', '/place/node-9004'), ('dish', '/place/node-9002'), ('swipe', '/place/node-9002/menu'), ('menu', '/shop/node-9002/menu'), ('page', '/shop/node-9002/page')):
            x.go(path, 1400); x.shot(f'{name}_{w}'); wide = x.g.evaluate("[...document.querySelectorAll('.layer,.ed-page,.sh')].filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.className+' '+e.scrollWidth+'>'+e.clientWidth)"); ok(not wide, f'{name} at {w}: nothing sticks out {wide}')
            import tour_js; small = x.g.evaluate(tour_js.JS_SMALL); tap = x.g.evaluate(tour_js.JS_TAP); ok(not small, f'{name} at {w}: text under 12px {small}'); ok(not tap, f'{name} at {w}: small taps {tap}')
        x.close()

if __name__ == '__main__':
    start(); src = open(ROOT + '/tour.py').read(); import types; m = types.ModuleType('tour_js'); exec('\n'.join(re.findall(r"^JS_(?:SMALL|TAP) = '''.*?'''", src, re.S | re.M)), m.__dict__); sys.modules['tour_js'] = m
    with sync_playwright() as p:
        for f in (hand, make, edit, menu, page, states):
            if ONLY and f.__name__ not in ONLY: continue
            print(f.__name__)
            try: f(p)
            except Exception as e: fails.append(f'{f.__name__} stopped: {str(e)[:500]}'); print('  STOP', str(e)[:700])
    errs = [e for e in dict.fromkeys(errs)]; print(f'{n[0]} checks, {len(fails)} failed, {len(errs)} console errors', *errs[:6], sep='\n  '); sys.exit(1 if fails or errs else 0)
