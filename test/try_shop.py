#!/usr/bin/env python3
"""The practice shop: a guest with an empty phone runs a whole shop at /shop/practice, and nothing of it reaches the server.
  SB_PORT=5720 SB_TEMPLATE=fix3 python3 test/try_shop.py [--nobuild] [--shots=DIR] [--only=shapes,round,member,real]"""
import json, os, re, subprocess, sys, time, types
from playwright.sync_api import sync_playwright
import shop as X
S, ok, one, wait, ROOT, F, A = X.S, X.ok, X.one, X.wait, X.ROOT, X.F, X.A
SERVER = re.compile(re.escape(F) + r'/(rest|storage|functions|auth)/')

def shapes(p):
    """The same names in every answer as the real SQL gives, for a shop that has a bit of everything."""
    i = S.scene(only=['pizza'])['pizza']; tok = S.token()
    S.run(f"update private.settings set value='true' where key in ('ask','push'); update public.shop_pages set ask_on=true where place_id='{i}'")
    S.run(f"insert into public.chats(id,kind,place_id,ends_at) values('00000000-0000-4000-8000-000000000001','ask','{i}',now()+interval '2 hours'); insert into public.asks(chat_id,place_id,user_id,kind,people,at_time,ends_at) select '00000000-0000-4000-8000-000000000001','{i}',id,'table',4,now()+interval '1 hour',now()+interval '2 hours' from public.profiles where username='test.ana'; insert into public.messages(chat_id,from_id,kind,body) select '00000000-0000-4000-8000-000000000001',id,'text','Table for 4 at 7:30pm, name Ana' from public.profiles where username='test.ana'")
    mine = json.loads(subprocess.run(['node', 'test/practice.shop.test.mjs', '--print'], capture_output=True, text=True).stdout)
    for name in ('shop_page', 'shop_tonight', 'shop_month', 'shop_builder', 'shop_asks', 'shop_team'):
        a, b = json.loads(S.post('/rest/v1/rpc/' + name, {'p_place': i}, {'authorization': 'Bearer ' + tok, 'apikey': 'x'})), mine[name]
        def same(x, y, at):
            if isinstance(x, list) and isinstance(y, list): (x and y) and same(x[0], y[0], at + '[]')
            elif isinstance(x, dict) and isinstance(y, dict) and not at.endswith(('facts', 'replies', 'draft')):
                ok(set(x) == set(y), f'{at}: the server has {sorted(set(x) - set(y))} more, practice {sorted(set(y) - set(x))}'); [same(x[k], y[k], at + '.' + k) for k in set(x) & set(y)]
            elif x is not None and y is not None: ok(type(x) is type(y), f'{at}: {type(x).__name__} on the server, {type(y).__name__} in practice')
        same(a, b, name)

class Guest(X.Phone):
    """An empty phone: no account, nothing in its storage, no answer to where it is."""
    def __init__(s, p, w, h):
        s.br = p.chromium.launch(); touch = w < 768; s.w = w; s.sent = []; s.quiet = False
        s.c = s.br.new_context(viewport={'width': w, 'height': h}, reduced_motion='reduce', has_touch=touch, is_mobile=touch, service_workers='block', accept_downloads=True); s.c.set_default_timeout(9000); s.g = s.c.new_page()
        s.g.on('console', lambda m: m.type == 'error' and not X.QUIET.search(m.text) and X.errs.append(m.text[:200])); s.g.on('pageerror', lambda e: X.errs.append('PAGEERROR ' + str(e)[:300]))
        s.g.on('request', s.req)
    def req(s, r):
        if SERVER.match(r.url) and (s.quiet or 'practice' in r.url + (r.post_data or '')): s.sent.append(r.method + ' ' + r.url[:140])
    def go(s, path, t=2500): s.quiet = False; s.g.goto('about:blank'); s.g.goto(A + path); s.g.wait_for_timeout(t); s.quiet = '/shop/practice' in path or '/place/practice' in path # what the app itself asks at its start is over by now
    def text(s): return s.g.evaluate("([...document.querySelectorAll('[role=dialog]:not([inert] [role=dialog])')].pop()||[...document.querySelectorAll('.layer:not([inert])')].pop()||document.body).innerText")
    def shot(s, name, t=350):
        import tour_js; super().shot(f'{name}_{s.w}', t)
        wide = s.g.evaluate("[...document.querySelectorAll('.layer,.ed-page,.sh,[role=dialog]')].filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.className+' '+e.scrollWidth+'>'+e.clientWidth)"); ok(not wide, f'{name} {s.w}: sticks out {wide}')
        small, tap = s.g.evaluate(tour_js.JS_SMALL), s.g.evaluate(tour_js.JS_TAP); ok(not small, f'{name} {s.w}: text under 12px {small}'); ok(not tap, f'{name} {s.w}: small taps {tap}')

def round_(p, w, h):
    s = Guest(p, w, h); g = s.g; t0 = time.time(); g.goto(A + '/shop/practice'); g.get_by_test_id('tonight').wait_for(); print(f'  {w}: Tonight is there after {time.time() - t0:.1f} s'); g.wait_for_timeout(1800); s.quiet = True
    up = lambda: s.text().upper(); way = lambda: g.get_by_test_id('way').get_attribute('aria-label')
    ok('PRACTICE.' in up() and 'ONLY ON THIS PHONE' in up(), 'it says that it is practice'); ok(way().startswith('1 on their way'), 'somebody is on their way: ' + way()); s.shot('1_tonight')
    # a question comes, one tap answers it, and somebody more is on their way
    card = g.get_by_test_id('ask-card').first; card.wait_for(timeout=14000); ok(re.search(r'Table for 4 at \d+:\d\d[ap]m', card.inner_text()), 'a question comes by itself'); s.shot('2_question'); s.b('Yes, come in').click(); ok(wait(lambda: way().startswith('2 on their way')), 'the answer brings them: ' + way()); g.wait_for_timeout(1900); s.shot('3_answered')
    # kitchen closed, before the hours are set
    g.get_by_test_id('hours').click(); g.get_by_role('dialog').wait_for(); s.shot('4_close', 500); s.b('Kitchen closed').click(); ok(wait(lambda: 'Kitchen closed' in g.get_by_test_id('hours').inner_text()), 'kitchen closed without hours'); g.wait_for_timeout(500); g.get_by_test_id('hours').click(); s.b('Open as usual').click(); ok(wait(lambda: 'Your hours' in g.get_by_test_id('hours').inner_text()), 'open again'); g.wait_for_timeout(500)
    # the special, with one of our pictures
    g.get_by_test_id('special').click(); g.get_by_test_id('pshop-stock').wait_for(); s.shot('5_special', 500); g.get_by_label('What is it?').fill('Grandma square'); g.get_by_label('Price in dollars').fill('19'); s.b('Our picture: Cheese pie').click(); g.wait_for_timeout(600); s.b('Put it up').click(); ok(wait(lambda: 'Grandma square' in g.get_by_test_id('special').inner_text()), 'the special is up'); g.wait_for_timeout(500)
    # the menu
    s.b('Menu', True).click(); g.get_by_test_id('menu-edit').wait_for(); s.shot('6_menu'); s.b('Mozzarella sticks is sold out').click(); ok(wait(lambda: g.get_by_role('button', name='Mozzarella sticks is sold out. Put it back on').count()), 'sold out in one tap')
    s.b('Add a dish').click(); g.get_by_test_id('dish-form').wait_for(); g.wait_for_timeout(300); s.b('Our picture: Pepperoni pie').click(); g.locator('.dcard .crop').wait_for(); g.get_by_label('What is it called?').fill('Pepperoni pie'); g.get_by_label('How much?').fill('18.50'); s.shot('7_dish'); s.b('Add it').click(); g.get_by_test_id('dish-form').wait_for(state='detached'); ok('$18.50' in s.text(), 'a new dish with its price')
    # the page, half finished: five parts, a photo of their own
    s.b('Page', True).click(); g.get_by_test_id('editor').wait_for(); g.wait_for_timeout(700); ok('PRACTICE' in up(), 'the editor says practice'); s.shot('8_page'); g.get_by_test_id('lib').first.set_input_files(X.photos()[0]); s.b('Use').wait_for(); s.shot('9_crop', 500); s.b('Use').click(); g.get_by_role('radio', name='Pizza').wait_for(); ok(g.locator('.tone-near').count() == 1, 'a colour from the photo'); g.get_by_role('radio', name='Pizza').click(); g.get_by_role('radio', name='Awning').click(); s.shot('10_look', 600); s.b('Next').click()
    g.wait_for_timeout(300); g.keyboard.type('the corner slice'); s.shot('11_known'); s.b('Next').click(); s.shot('12_dishes', 500); s.b('Next').click(); g.wait_for_timeout(300); ok('This is what the map says' in s.text(), 'the hours are only a guess so far'); s.shot('13_hours'); s.b('That').click(); g.wait_for_timeout(400)
    s.b('Put it live').click(); g.get_by_test_id('live-now').wait_for(); ok('This is practice' in s.text(), 'live, and it says that this is practice'); s.shot('14_live', 700); s.b('See my page').click(); g.wait_for_url('**/place/practice**'); g.wait_for_timeout(900)
    def guest(when):
        t = s.text(); u = t.upper(); ok(all(x in u for x in ('PRACTICE', 'THE CORNER SLICE', 'GRANDMA SQUARE', '$18.50', 'SOLD OUT TODAY')), f'{when}: the public page shows all of it'); ok('Open' in t or 'Opens' in t, f'{when}: with the hours'); ok(g.evaluate("(()=>{const i=document.querySelector('.hp-img');return !!i&&i.src.startsWith('blob:')&&i.naturalWidth>300})()"), f'{when}: with their own photo')
    guest('live'); s.shot('15_public'); g.get_by_test_id('menu').scroll_into_view_if_needed(); s.shot('16_public_menu'); g.get_by_test_id('reviews').scroll_into_view_if_needed(); s.shot('17_public_foot'); s.b('All 3').click(); g.get_by_test_id('menu-swipe').wait_for(); ok('Practice, 1 of 3' in s.text(), 'the menu, dish by dish'); s.b('I want this').click(); g.wait_for_timeout(300); s.shot('18_swipe')
    # month, table card, team
    s.go('/shop/practice/month'); t = s.text(); ok('Sample numbers' in t and '$49 a month' in t and 'until 10 new people' in t, 'the month: sample numbers, and the offer as it is'); s.shot('19_month'); g.get_by_test_id('standing').scroll_into_view_if_needed(); s.shot('20_offer'); s.b('A card for your tables').click(); ok(wait(lambda: g.get_by_test_id('paper').get_attribute('data-state') == 'ok'), 'the table card is drawn'); s.shot('21_card', 500); url = g.locator('[data-testid=paper] canvas').get_attribute('data-url')
    s.go(url[len(A):]); ok('PEPPERONI PIE' in s.text().upper(), 'the code on it opens the dishes'); s.shot('22_table'); s.b('I\u2019m here').click(); g.wait_for_url('**/checkin/done/practice**'); s.shot('23_checked_in', 700)
    s.go('/shop/practice/team'); ok('Nia' in s.text(), 'the team'); s.shot('24_team'); s.b('Add someone').click(); s.b('Make a link').click(); ok(wait(lambda: 'This is practice' in s.text()), 'a link for a helper is explained, not made'); s.shot('25_team_add'); s.go('/shop/practice/answers'); ok('YES, COME IN' in s.text().upper(), 'what they answered is kept'); s.shot('26_answers')
    # closed app: everything is still there
    s.go('/place/practice'); guest('after a reload'); keep = g.evaluate("localStorage['sb-practice-shop'].length"); ok(keep > 1000, 'in the phone')
    # start over, take it back, start over again
    s.go('/shop/practice/menu'); s.b('Start over').click(); ok(wait(lambda: 'Pepperoni pie' not in s.text()), 'start over in one tap'); g.get_by_test_id('toast').get_by_text('Undo').click(); ok(wait(lambda: 'Pepperoni pie' in s.text()), 'and back'); g.wait_for_timeout(300); s.b('Start over').click(); ok(wait(lambda: 'Pepperoni pie' not in s.text()), 'over'); s.go('/place/practice'); ok('CORNER SLICE' not in s.text().upper() and g.get_by_test_id('example').count() == 1, 'the public page is new again'); s.shot('27_new')
    ok(g.evaluate("new Promise(r=>{const q=indexedDB.open('scrollbite-practice');q.onsuccess=()=>{const c=q.result.transaction('files').objectStore('files').count();c.onsuccess=()=>r(c.result)}})") == 0, 'their photo is gone from the phone')
    s.go('/shop/practice'); s.b('Back to what to try').click(); g.wait_for_timeout(500); ok('/shop' not in g.url, 'a way out: ' + g.url); ok(not s.sent, f'nothing reached the server: {s.sent[:4]}'); ok('practice' not in json.dumps(X.log()).lower(), 'and the server never heard of it'); s.close()

def round(p):
    S.scene(only=['pizza'])
    for w, h in ((390, 844), (320, 568)): round_(p, w, h)
    s = Guest(p, 1280, 800); s.go('/shop/practice'); s.shot('wide_tonight'); s.go('/place/practice'); s.shot('wide_place'); s.go('/shop/practice/page'); s.shot('wide_page'); s.close()

def member(p):
    """Somebody with an account, on the public page and in the shop: their taps on practice stay on the phone too, and signing out takes it along."""
    S.scene(only=['pizza']); s = Guest(p, 390, 844); g = s.g; s.login('testana'); s.go('/place/practice'); s.b('Save Practice Jawn').click(); g.wait_for_timeout(400); g.get_by_test_id('reviews').get_by_role('button', name='Rate').click(); g.get_by_role('dialog').wait_for(); s.g.keyboard.press('Escape'); g.wait_for_timeout(300)
    s.b('Send Practice Jawn').click(); g.get_by_role('dialog').wait_for(); s.shot('28_send', 500); s.g.keyboard.press('Escape'); g.wait_for_timeout(300)
    s.go('/place/practice/menu'); s.b('I want this').click(); g.wait_for_timeout(400); s.b('Go get it').click(); g.wait_for_url('**/go/practice**'); g.wait_for_timeout(400); ok('This is practice' in s.text(), 'the way there is practice'); s.shot('29_go'); s.g.get_by_role('button', name=re.compile('check in at Practice')).click(); g.wait_for_timeout(900); s.shot('30_member_in')
    s.go('/shop/practice'); ok(s.b('Start over').count() == 1, 'a member runs it too'); s.b('Finish your page').click(); g.get_by_test_id('editor').wait_for(); g.get_by_test_id('pshop-stock').wait_for(); s.b('Our picture: Pie by the oven').click(); s.b('Use').click(); g.get_by_role('radio', name='Pizza').wait_for(); g.wait_for_timeout(1500); s.go('/shop/practice/page'); ok(g.evaluate("(()=>{const i=document.querySelector('.hp-img');return !!i&&i.src.startsWith('blob:')&&i.naturalWidth>200})()"), 'a photo that is not live yet is still there after a reload')
    s.go('/you'); ok(g.get_by_test_id('my-shops').count() == 0, 'it is not one of their shops'); s.go('/shop/node-9001'); ok(g.get_by_test_id('shop-closed').count() == 1, 'and opens no real one')
    ok(not s.sent, f'nothing reached the server: {s.sent[:4]}'); ok('practice' not in json.dumps(X.log()).lower(), 'and the server never heard of it')
    s.go('/settings'); s.quiet = False; s.b('Sign out').click(); g.wait_for_timeout(700); g.get_by_role('dialog').count() and s.b('Sign out').click(); ok(wait(lambda: g.evaluate("!localStorage['sb-practice-shop']")), 'signing out takes it off the phone'); s.close()

def real(p):
    """What was wrong for a real owner: the hours step saves, closing works without hours, also for a helper. And practice is not among their shops."""
    i = X.bare()['pizza']; S.run(f"update public.places set hours='Mo-Su 11:00-22:00' where id='{i}'; insert into public.shop_pages(place_id,live,known,cover_path,cover_kind) values('{i}',false,null,null,null); insert into public.place_team(place_id,user_id,role) select '{i}',id,'owner' from public.profiles where username='test.me'; insert into public.place_team(place_id,user_id,role) select '{i}',id,'helper' from public.profiles where username='test.ana'")
    s = X.Phone(p, who='testana'); s.go('/shop/node-9001', 1500); s.g.get_by_test_id('hours').click(); s.g.get_by_role('dialog').wait_for(); ok('normal hours' not in s.text(), 'a helper is not sent to the editor'); s.b('Kitchen closed').click(); ok(wait(lambda: S.sql("select 1 x from public.shop_days where why='kitchen'")), 'a helper closes the kitchen, hours or not'); s.close(); S.run('delete from public.shop_days')
    s = X.Phone(p, who='testme'); g = s.g; s.go('/shop/node-9001', 1500); ok('Practice' not in s.text(), 'no practice in a real shop'); g.get_by_test_id('hours').click(); s.b('Set your normal hours').click(); g.get_by_test_id('editor').wait_for(); ok(g.get_by_test_id('pshop-stock').count() == 0, 'no stock pictures in a real shop'); g.get_by_test_id('lib').first.set_input_files(X.photos()[0]); s.b('Use').click(); g.get_by_role('radio', name='Pizza').wait_for(); s.b('Next').click(); g.wait_for_timeout(300); g.keyboard.type('the corner slice'); s.b('Next').click()
    for nm in ('One', 'Two', 'Three'): s.b('Add a dish').click(); g.get_by_test_id('dish-form').wait_for(); g.wait_for_timeout(250); g.get_by_label('What is it called?').fill(nm); s.b('Add it').click(); g.get_by_test_id('dish-form').wait_for(state='detached')
    s.b('Next').click(); g.wait_for_timeout(300); s.b('That').click(); g.wait_for_timeout(300); s.b('Put it live').click(); g.get_by_test_id('live-now').wait_for(); ok('open to everybody' in s.text(), 'the real words when a real page goes live'); r = one('select week from public.shop_pages'); ok(r['week'] and r['week'][0] == [[660, 1320]], '"That\u2019s it" saves the hours'); s.go('/shop/node-9001', 1500); ok('Not set yet' not in s.text(), 'and Tonight knows them'); s.close()

if __name__ == '__main__':
    X.start(); src = open(ROOT + '/tour.py').read(); m = types.ModuleType('tour_js'); exec('\n'.join(re.findall(r"^JS_(?:SMALL|TAP) = '''.*?'''", src, re.S | re.M)), m.__dict__); sys.modules['tour_js'] = m
    with sync_playwright() as p:
        for f in (shapes, round, member, real):
            if X.ONLY and f.__name__ not in X.ONLY: continue
            print(f.__name__)
            try: f(p)
            except Exception as e: X.fails.append(f'{f.__name__} stopped: {str(e)[:500]}'); print('  STOP', str(e)[:900])
    errs = list(dict.fromkeys(X.errs)); print(f'{X.n[0]} checks, {len(X.fails)} failed, {len(errs)} console errors', *errs[:6], sep='\n  '); sys.exit(1 if X.fails or errs else 0)
