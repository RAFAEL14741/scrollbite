#!/usr/bin/env python3
"""Try it: from Rafael's link on an empty phone to everything working, on the REAL SQL.
  SB_PORT=5700 SB_TEMPLATE=fix3 python3 test/try_entry.py [--nobuild] [--only=link,friends,...] [--out=DIR]      Exit code 1 when anything fails.
With plan2/sql/try.sql in the template (SB_TEMPLATE=try_sql) the part `money` runs too; without it the app must work all the same."""
import json, os, re, sys, time, urllib.request, urllib.error
os.environ['SB_REAL'] = '1'; os.environ.setdefault('SB_PORT', '5700'); os.environ.setdefault('SB_TEMPLATE', 'fix3'); ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
only = next((a.split('=')[1].split(',') for a in sys.argv if a.startswith('--only=')), None); out = next((a.split('=')[1] for a in sys.argv if a.startswith('--out=')), '/tmp/scrollbite-try'); sys.argv = [a for a in sys.argv if not a.startswith('--only')]
import types; T = types.ModuleType('tour'); T.__file__ = os.path.join(ROOT, 'tour.py') # its helpers, without running it
exec(compile(open(T.__file__).read().split('\nstart(); only')[0], T.__file__, 'exec'), T.__dict__)
from playwright.sync_api import sync_playwright
os.makedirs(out, exist_ok=True); step, F, BASE = T.step, T.FAKE, T.BASE; END = '@try.scrollbite.invalid'; LINK = '/?invite=TEST-CODE'
sql = lambda q: json.loads(T.post('/__sql', {'q': q})); run = lambda q: T.post('/__run', {'q': q}); ID = lambda u: f"(select id from public.profiles where username='{u}')"
testers = lambda: sql(f"select u.id,u.email,p.username,p.name,a.born,a.how from auth.users u join public.profiles p on p.id=u.id join private.accounts a on a.user_id=u.id where u.email like '%{END}' order by a.created_at")
def wait(f, s=9):
    t = time.time()
    while time.time() - t < s:
        try:
            if f(): return True
        except Exception: pass
        time.sleep(.12)
    return False
class Phone:
    def __init__(s, b, W=390, H=844, new=True, geo=T.HOME, motion='reduce', **k):
        t = W < 768; s.c = b.new_context(viewport={'width': W, 'height': H}, has_touch=t, is_mobile=t, reduced_motion=motion, service_workers='block', geolocation=geo, permissions=['geolocation'] if geo else [], **k); s.c.set_default_timeout(9000)
        s.c.add_init_script("window.__shared=[];navigator.share=async x=>{window.__shared.push(x)}")
        if not new: s.c.add_init_script("try{localStorage['sb-phone-v1'] ||= '{\"duelled\":true,\"swiped\":true,\"filmed\":true}'}catch{}")
        s.g = T.page_of(s.c, 'try')
    def go(s, path, ms=900): s.g.goto('about:blank'); s.g.goto(BASE + path + ('' if '#' in path else '#now=18:30')); s.g.wait_for_timeout(ms); return s
    def b(s, name, exact=False): return T.B(s.g, name, exact)
    def id(s, x): return s.g.get_by_test_id(x)
    def text(s): return s.g.evaluate("(document.querySelector('[role=dialog]')||[...document.querySelectorAll('[data-page]')].pop()).innerText")
    def shot(s, n): s.g.wait_for_timeout(350); s.g.screenshot(path=f'{out}/{n}.png')
    def front(s): return s.id('front')
    def tap(s): s.front().get_by_role('button', name='Try it', exact=True).click()
    def join(s, link=LINK): s.go(link, 0); s.front().wait_for(); s.tap(); s.id('try').wait_for(); s.g.wait_for_timeout(500); return s
    def reel(s): # scroll to the first card with a real place that people filmed
        for i in range(12):
            r = s.g.locator('.reel[data-place]:not([data-place^=demo])').filter(has=s.g.locator('[data-place-name]')).first
            if r.count(): r.evaluate('e=>e.scrollIntoView()'); s.g.wait_for_timeout(500); return r
            s.g.evaluate(f"document.querySelector('.feed').scrollTo(0,{i}*document.querySelector('.feed').clientHeight)"); s.g.wait_for_timeout(300)
    def close(s): s.c.close()
PART = {}
def part(f): PART[f.__name__] = f; return f

@part
def link(b): # one tap, and every button works for real
    T.reset('full', demo=True); s = Phone(b); g = s.g; s.go(LINK, 0); s.front().wait_for(); n = len(testers()); step('invite' not in g.url, 'the code leaves the address'); s.shot('1_front')
    step(g.evaluate("(()=>{const e=document.querySelector('[data-testid=front]');return e.scrollHeight<=e.clientHeight+1&&!document.querySelector('[data-testid=front] input')})()"), 'one screen, nothing to type'); step(wait(lambda: g.locator('.reel').count() > 0), 'Watch loads behind it')
    s.tap(); s.id('try').wait_for(); step(wait(lambda: s.front().count() == 0), 'one tap and the first page is gone'); l = testers(); step(len(l) == n + 1, 'one account'); me = l[-1]
    step(me['email'].endswith(END) and re.match(r'^[a-z]+\.\d{4}$', me['username']) and re.match(r'^[A-Z][a-z]+ [A-Z][a-z]+$', me['name']), f"made up: {me['username']}, {me['name']}"); step(me['born'] is None, 'no birthday, the age is not known')
    step(sql(f"select private.kid('{me['id']}') k, private.adult('{me['id']}') a") == [{'k': True, 'a': False}], 'the server treats them as somebody under 18'); s.shot('2_try')
    step(s.id('try').locator('.try-tile').count() == 10 and 'chat with' in s.text().lower() and 'run a shop' in s.text().lower(), 'all ten tiles')
    name = g.get_by_label('What should friends call you?'); name.fill('Kiko'); name.press('Enter'); step(wait(lambda: testers()[-1]['name'] == 'Kiko'), 'a nickname saves')
    # the server: like, comment, save, check in, rate, post
    s.go('/', 1500); mine = lambda t, k='user_id': [x for x in T.data()[t] if x[k] == me['id']]
    first = s.reel(); first.get_by_role('button', name='Like', exact=True).click(); step(wait(lambda: len(mine('likes')) == 1), 'a like'); first.get_by_role('button', name=re.compile('^Comments')).click(); g.get_by_label('Write a comment').fill('Looks good'); s.b('Post comment').click(); step(wait(lambda: len(mine('comments')) == 1), 'a comment'); g.keyboard.press('Escape'); g.wait_for_timeout(400)
    step(g.get_by_test_id('try-pill').inner_text() == 'What to try', 'the pill leads back to the list')
    s.go('/place/node-101'); s.b(re.compile('^Save Test')).click(); step(wait(lambda: len(mine('saves')) == 1), 'a saved place')
    s.go('/checkin'); s.b(re.compile('^Check in at Test Taqueria')).first.click(); s.id('checked-in').wait_for(); step(len(mine('checkins')) == 1, 'a check-in at a real place, by position'); s.b('Already ate? Rate it').click(); g.get_by_role('radio', name='4 stars').click(); step(wait(lambda: len(mine('reviews')) == 1), 'a rating')
    s.go('/create/node-101'); g.get_by_label('Take a photo file').set_input_files(ROOT + '/src/parked/photos/bowl_acai.webp'); s.id('preview').wait_for(); s.b('Post', True).click(); step(wait(lambda: len(mine('clips')) == 1), 'a photo from there, on Watch')
    who = json.loads(urllib.request.urlopen(urllib.request.Request(F + '/auth/v1/token?grant_type=password', json.dumps({'email': 'testbo@example.com', 'password': 'password1'}).encode(), {'content-type': 'application/json'})).read())['access_token']
    ask = lambda p: json.loads(urllib.request.urlopen(urllib.request.Request(F + '/rest/v1/' + p, None, {'authorization': 'Bearer ' + who, 'apikey': 'x'})).read())
    step(ask(f"profiles?id=eq.{me['id']}") == [], 'a real member cannot open the profile'); c = ask(f"feed?user_id=eq.{me['id']}"); step(len(c) == 1 and not c[0]['username'], 'but sees the clip, without the name')
    # the tiles
    s.go('/try'); s.b(re.compile('^Pick what')).click(); g.wait_for_url('**/pick**'); step(True, 'pick'); s.go('/try'); s.b(re.compile('^See the map')).click(); g.wait_for_url('**/map**'); step(True, 'map')
    s.go('/try'); s.b(re.compile('^Ask friends')).click(); g.get_by_test_id('ask-more').get_by_role('button').first.click(); s.b('Send the link').click(); s.id('plan').or_(s.id('plan-one')).first.wait_for(); url = g.evaluate('__shared[0].text').split(' ')[-1]; step('/t#' in url or '/t/#' in url, 'a vote link'); v = Phone(b, geo=None); v.g.goto(url); v.id('plan').or_(v.id('plan-one')).first.wait_for(); step(v.front().count() == 0, 'a friend with the vote link comes for the vote, no first page'); v.close()
    s.go('/try'); s.b('Tell Rafael').click(); g.get_by_label('Your feedback').fill('The burger is big'); s.b('Send', True).click(); step(wait(lambda: len(mine('feedback')) == 1), 'telling Rafael'); s.close()

@part
def demo(b): # the couch part, from go to the friend's answer, without a location
    T.reset('full', demo=True); s = Phone(b, geo=None).join(); g = s.g; had = {k: len(v) for k, v in T.data().items() if isinstance(v, list) and k not in ('events', 'day_counts', 'tries')}
    s.b(re.compile('^Go and check in')).click(); s.id('go').wait_for(); s.b(re.compile('here, check in')).click(); s.id('checked-in').wait_for(); g.wait_for_timeout(600); s.b('Already ate? Rate it').click(); g.get_by_role('radio', name='5 stars').click(); g.get_by_text('You gave it 5 stars').wait_for(); step(True, 'go, check in, rate')
    s.go('/', 1500); g.evaluate("document.querySelector('.feed').scrollTo(0,3*document.querySelector('.feed').clientHeight)"); g.wait_for_timeout(600); s.id('try-pill').click(); s.id('try').wait_for(); g.wait_for_timeout(500); s.b(re.compile('^Post a clip')).click(); s.id('create').wait_for(); s.b('Use a sample photo').click(); g.get_by_label('What did you get?').fill('My taco'); s.shot('3_demo_post'); s.b('Post', True).click(); g.get_by_text('My taco').first.wait_for(); g.wait_for_timeout(600); step(g.evaluate("(()=>{const f=document.querySelector('.feed'),e=f.children[Math.round(f.scrollTop/f.clientHeight)];return e.innerText.includes('My taco')})()"), 'it is the card you see, also when you had scrolled'); step('only on this phone' in g.inner_text('body').lower(), 'the practice clip plays on Watch')
    s.go('/place/demo-pizza'); s.b(re.compile('to a friend')).first.click(); s.b(re.compile('^Send to Maya')).click(); g.get_by_text('Maya (demo)').wait_for(timeout=15000); step(True, 'and a demo friend answers'); s.shot('4_demo_answer')
    now = {k: len(v) for k, v in T.data().items() if k in had}; step(now == had, f"nothing of it on the server {[k for k in had if now[k] != had[k]]}"); s.close()

@part
def friends(b): # two testers find each other
    T.reset('full', demo=True, flags={'chat': True}); x, y = Phone(b).join(), Phone(b, W=320, H=568).join(); a, c = testers()[-2:]
    x.go('/try'); x.b('Add a friend who tries it too').click(); x.g.get_by_label('Their whole username').fill(c['username']); x.b(f"Add friend {c['name']}").click(); step(wait(lambda: any(f['follower'] == a['id'] for f in T.data()['follows'])), 'one asks by username')
    y.go('/friends'); y.b(f"Accept {a['name']}").click(); wait(lambda: any(f['follower'] == c['id'] for f in T.data()['follows'])); x.go('/place/node-104'); x.b(re.compile('to a friend')).first.click(); x.b(f"Send to {c['name']}").click(); step(wait(lambda: any(s['to_id'] == c['id'] for s in T.data()['sends'])), 'the other says yes, and a place goes over')
    y.go('/friends'); y.shot('5_friends'); y.b("I'm in").first.click(); step(wait(lambda: any(s.get('answer') == "I'm in" for s in T.data()['sends'] if s['to_id'] == c['id'])), 'and an answer comes back')
    x.go('/friends'); step(wait(lambda: 'I’m in' in x.g.inner_text('body')), 'seen on the first phone')
    # the personal link, for somebody without anything
    z = Phone(b); z.go(f"/u/{a['username']}?invite=TEST-CODE", 0); z.id('invited').wait_for(); step(z.front().count() == 0, 'a personal link is what they came for'); z.b('Join', True).click(); z.id('try-line').get_by_role('button').click(); step(wait(lambda: len(testers()) == 3), 'in, from the sheet'); z.id('person').wait_for(); z.b(re.compile('^Add friend')).click(); step(wait(lambda: any(f['followee'] == a['id'] and f['follower'] == testers()[-1]['id'] for f in T.data()['follows'])), 'and right at that friend'); [p.close() for p in (x, y, z)]

@part
def doors(b): # where it stands, and where it does not
    T.reset('full', demo=True); s = Phone(b); s.go('/', 0); s.front().wait_for(); step(s.g.get_by_role('button', name='Try it').count() == 0, 'no link: nothing promises a test it cannot start'); s.b('Look around').click(); step(wait(lambda: s.front().count() == 0), 'look around'); s.go('/'); step(s.front().count() == 0 and s.id('try-pill').count() == 0, 'once per phone, and no pill'); s.close(); s = Phone(b); s.go('/', 0); s.front().wait_for(); s.b('I have a link from Rafael').click(); step(wait(lambda: s.g.get_by_role('dialog', name='You need the link').is_visible()), 'no invite on this phone: says plainly what is missing'); s.shot('6_link')
    s.g.evaluate("navigator.clipboard.readText=async()=>'https://x.y/?invite=TEST-CODE'"); s.b('I have the link').click(); step(wait(lambda: len(testers()) == 1), 'the pasted link opens it'); step(wait(lambda: s.g.evaluate('location.pathname') == '/try' and s.front().count() == 0), 'and the page with everything to try comes'); s.close(); s = Phone(b); s.go('/', 0); s.b('I have a link from Rafael').click(); s.b('Just look around').click(); step(wait(lambda: s.front().count() == 0 and s.g.get_by_role('dialog').count() == 0 and s.g.locator('.reel').first.is_visible()), 'no link after all: Watch'); s.close()
    for p in ('/place/node-101?invite=TEST-CODE', '/at#abcdefgh1234', '/signin', '/join'): s = Phone(b); s.go(p, 1500); step(s.front().count() == 0, f'no first page at {p}'); s.close()
    s = Phone(b, new=False); s.go(LINK, 1500); step(s.front().count() == 0, 'a phone that had the app already goes straight to Watch'); s.id('try-pill').wait_for(); s.reel().get_by_role('button', name='Like', exact=True).click(); s.id('try-line').get_by_role('button').click()
    step(wait(lambda: any(x['user_id'] == testers()[-1]['id'] for x in T.data()['likes'])), 'through the gate: the like they were about to give is given'); step(s.g.evaluate('location.pathname') == '/', 'without leaving Watch'); s.close()
    for r in ('/settings', '/join', '/you'):
        n = len(testers()); s = Phone(b, new=False); s.go(LINK); s.go(r); s.id('try-line').get_by_role('button').click(); step(wait(lambda: len(testers()) == n + 1), f'in from {r}'); step(wait(lambda: s.g.evaluate('location.pathname') == ('/' if r == '/join' else r)), 'and still there'); s.close()
    # every size: the pill covers nothing
    for W, H in ((320, 568), (360, 740), (390, 844), (1280, 800)):
        s = Phone(b, W, H, new=False); s.go(LINK); s.id('try-pill').wait_for(); s.g.wait_for_timeout(400)
        for i in range(min(8, s.g.locator('.reel').count())):
            s.g.evaluate(f"document.querySelector('.feed').scrollTo(0,{i}*document.querySelector('.feed').clientHeight)"); s.g.wait_for_timeout(350)
            hit = s.g.evaluate("(()=>{const p=document.querySelector('[data-testid=try-pill]'),a=p.getBoundingClientRect();return [...document.querySelectorAll('[data-testid=watch] button')].filter(e=>e!==p&&!e.closest('[inert]')).filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.right>a.left+1&&r.left<a.right-1&&r.bottom>a.top+1&&r.top<a.bottom-1}).map(e=>e.getAttribute('aria-label')||e.textContent)})()")
            step(hit == [] and s.id('try-pill').is_visible(), f'{W}x{H} card {i}: the pill covers {hit}')
        s.close()

@part
def trouble(b):
    T.reset('full', demo=True); s = Phone(b); s.go(LINK, 0); s.front().wait_for(); T.post('/__fail', {'match': 'functions/v1/account', 'times': 1}); s.tap(); s.g.get_by_text('No connection. Try again.').wait_for(); step(testers() == [], 'no connection: says so, nothing made')
    hits = []
    def lost(r): # the server makes the account, the answer never arrives
        hits.append(1)
        if len(hits) == 1: r.fetch(); r.abort()
        else: r.continue_()
    s.g.route('**/functions/v1/account', lost); s.tap(); s.g.get_by_text('No connection. Try again.').wait_for(); s.tap(); s.id('try').wait_for(); step(len(testers()) == 1, 'an answer that got lost does not make a second account'); s.close()
    s = Phone(b); taken = []
    def busy(r):
        x = json.loads(r.request.post_data); taken.append(x['username'])
        r.fulfill(json={'ok': False, 'reason': 'username_taken'}) if len(taken) < 3 else r.continue_()
    s.g.route('**/functions/v1/account', busy); s.join(); step(len(set(taken)) == 3, f'a taken name: another one by itself {taken}'); s.close()
    s = Phone(b); s.go(LINK, 0); s.front().wait_for(); s.g.route('**/functions/v1/account', lambda r: r.fulfill(status=429, json={'ok': False, 'reason': 'slow'})); s.tap(); s.g.get_by_text('Too many tries').wait_for(); step(True, 'too many tries'); s.close()
    n = len(testers()); s = Phone(b); s.go(LINK, 0); s.front().wait_for(); s.g.evaluate("(()=>{const e=document.querySelector('[data-testid=front] .bite');e.click();e.click();e.click()})()"); s.id('try').wait_for(); s.g.wait_for_timeout(600); step(len(testers()) == n + 1, 'three quick taps are one try'); s.close()
    run("update private.invites set uses=max_uses where code='TEST-CODE'"); s = Phone(b); s.go(LINK, 0); s.front().wait_for(); s.tap(); s.g.get_by_text('Ask Rafael for a new one').wait_for(); step(True, 'a link that is full says so'); s.close(); run("update private.invites set uses=0 where code='TEST-CODE'")
    n = len(testers()); s = Phone(b); s.c.add_init_script("try{localStorage['sb-age-no']=String(Date.now())}catch{}"); s.go(LINK, 0); s.front().wait_for(); s.tap(); s.id('too-young').wait_for(); step(len(testers()) == n, 'a phone that said under 13 gets the same answer'); s.close()
    ig = Phone(b, user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22B83 Instagram 360.0.0.30.97'); ig.go(LINK, 0); ig.front().wait_for(); ig.tap(); step(wait(lambda: len(testers()) == n + 1), 'inside Instagram: one tap and in'); ig.close()

@part
def end(b): # what a tester reads, and how it ends
    T.reset('full', demo=True); run("insert into public.places(osm_id,name,cuisine,kind,street,lat,lng,hours) values('node/931','Night Owl','Bar','bars','Levick St',40.0363,-75.0466,'24/7')"); run(f"insert into public.checkins(user_id,place_id) values({ID('test.bo')},(select id from public.places where osm_id='node/931'))"); run(f"insert into public.clips(user_id,place_id,kind,media_path,dish) values({ID('test.bo')},(select id from public.places where osm_id='node/931'),'image',{ID('test.bo')}||'/x.jpg','Beer')")
    s = Phone(b).join(); g = s.g; me = testers()[-1]; s.go('/', 1500); s.reel(); step('Night Owl' not in g.inner_text('[data-testid=watch]'), 'no bars on Watch'); s.go('/discover', 1500); step('Night Owl' not in g.inner_text('body') and s.b('Bars', True).count() == 0, 'none on Discover')
    s.go('/you', 3200); step(g.get_by_role('dialog').count() == 0, 'nobody asks when they were born'); step('Test account. Only this phone can open it. What you post at real places, others see.' in s.text(), 'one honest line on You'); s.shot('7_you'); s.go('/settings/privacy'); t = s.text(); step('birthday' not in t.lower() and END not in t and 'You sign in with' not in t, 'no email and no birthday in Privacy')
    s.go('/checkin'); s.b(re.compile('^Check in at Test Taqueria')).first.click(); s.id('checked-in').wait_for(); s.go('/create/node-101'); g.get_by_label('Take a photo file').set_input_files(ROOT + '/src/parked/photos/bowl_acai.webp'); s.id('preview').wait_for(); s.b('Post', True).click(); wait(lambda: any(x['user_id'] == me['id'] for x in T.data()['clips']))
    s.go('/settings'); t = s.text(); step('Test account' in t and 'Delete account' not in t, 'Settings says it too'); s.shot('8_settings'); s.b(re.compile('^Sign out')).click(); step('deletes this test account' in s.text() and 'password' not in s.text(), 'signing out says what it does'); s.shot('9_end')
    T.post('/__fail', {'match': 'functions/v1/account', 'times': 1}); s.b('Sign out and delete it').click(); g.get_by_text('The test account is still there').wait_for(); step(len(testers()) == 1, 'no connection: nothing changed'); g.wait_for_timeout(500)
    s.b(re.compile('^Sign out')).click(); s.b('Sign out and delete it').click(); step(wait(lambda: testers() == []), 'signed out, and the account is gone'); d = T.data(); step(not any(x['user_id'] == me['id'] for k in ('clips', 'checkins', 'reviews', 'accounts') for x in d[k]) and not any(me['id'] in f for f in map(str, d['files'])), 'with everything it posted')
    g.wait_for_timeout(700); step(s.front().count() == 0 and g.evaluate('location.pathname') == '/', 'back on Watch, no first page again'); step(g.evaluate("!localStorage['scrollbite-auth']&&!JSON.parse(localStorage['sb-phone-v1']).trip"), 'the phone forgot them')
    s.id('try-pill').click(); g.get_by_role('dialog').get_by_role('button', name='Try it', exact=True).click(); step(wait(lambda: s.id('try-pill').inner_text() == 'What to try'), 'a new test any time'); s.go('/you'); s.b('Make a real account').click(); step('You start fresh' in s.text(), 'a real account starts fresh, and it says so'); s.b('Start fresh').click(); s.id('join').wait_for(); step(testers() == [] and g.get_by_label('Your name').count() == 1, 'the test is gone and the form is there'); s.close()

@part
def real(b): # a real account sees no difference
    T.reset('full', demo=True, born=None); s = Phone(b); T.login(s.g); g = s.g; g.locator('.reel').first.wait_for(); g.wait_for_timeout(1500); step(s.front().count() == 0 and s.id('try-pill').count() == 0, 'no first page, no pill'); s.go('/settings'); t = s.text(); step('Test account' not in t and 'What to try' not in t and 'Delete account' in t, 'Settings as before'); s.go('/settings/privacy'); step('You sign in with' in s.text() and 'Your birthday month' in s.text(), 'Privacy as before')
    s.go('/you', 0); g.get_by_text('When were you born?').wait_for(); step(True, 'and is still asked for the birthday'); g.keyboard.press('Escape'); g.wait_for_timeout(400); step(s.id('tester').count() == 0, 'no test line on You')
    s.go('/settings'); s.b('Sign out', True).click(); step('Your saves and check-ins stay in your account' in s.text(), 'signing out keeps everything'); g.get_by_role('dialog').get_by_role('button', name='Sign out', exact=True).click(); step(wait(lambda: 'Your saves and check-ins stay' not in s.text() and not s.g.evaluate("Object.keys(localStorage).some(k=>/auth-token/.test(k))")), 'signed out'); step(any(p['username'] == 'test.me' for p in T.data()['profiles']) and s.front().count() == 0, 'and it did'); s.close()

@part
def fit(b): # every new screen at every size, and the first clip does not wait for the first page
    for W, H in ((320, 568), (360, 740), (390, 844), (844, 390), (768, 1024), (1280, 800)):
        T.reset('full', demo=True); s = Phone(b, W, H); g = s.g; look = lambda n: T.check(g, f'{W}x{H} {n}', W < 768 or H < 500); s.go(LINK, 0); s.front().wait_for(); g.wait_for_timeout(500); look('front'); s.b('Just look around').click(); s.id('try-pill').wait_for(); g.wait_for_timeout(300); s.id('try-pill').click(); g.wait_for_timeout(500); look('sheet')
        g.get_by_role('dialog').get_by_role('button', name='Try it', exact=True).click(); wait(lambda: s.id('try-pill').inner_text() == 'What to try'); s.go('/try'); look('try'); g.evaluate("document.querySelector('[data-page=\"/try\"]').scrollTo(0,9999)"); g.wait_for_timeout(300); look('try, the end'); s.go('/you'); look('you'); s.go('/settings'); look('settings'); s.close()
        o = Phone(b, W, H, new=False); o.go('/join'); T.check(o.g, f'{W}x{H} join', True); o.close()
    def first(new): s = Phone(b, new=new, geo=None); s.c.add_init_script("addEventListener('playing',()=>{window.__at??=Math.round(performance.now())},{capture:true})"); s.g.goto(BASE + LINK); wait(lambda: s.g.evaluate('window.__at')); t = s.g.evaluate('window.__at'); s.close(); return t
    first(True); a, c = sorted(first(True) for _ in range(5))[2], sorted(first(False) for _ in range(5))[2]; print(f'  first clip plays after {a} ms with the first page, {c} ms on a phone that never sees it'); step(a and a < 3000, 'the clip behind the first page plays')

@part
def money(b): # with plan2/sql/try.sql: a shop never pays for a tester
    if not sql("select 1 x from pg_proc where proname='is_tester'"): print('  money: try.sql is not in this template, skipped'); return
    T.reset('full', demo=True); T.post('/__owner', {}); s = Phone(b).join(); t = testers()[-1]; place = sql('select id from public.places order by name limit 1')[0]['id']
    run(f"insert into public.place_team(place_id,user_id,role) values('{place}',{ID('test.ana')},'owner') on conflict do nothing; delete from public.checkins where place_id='{place}'")
    come = lambda who: run(f"insert into public.checkins(user_id,place_id,near,counts) values({who},'{place}',50,true); insert into public.events(user_id,kind,place_id) values({who},'go_there','{place}')")
    asowner = lambda q, u='test.ana': sql(f"select x.r from (select set_config('request.jwt.claims',json_build_object('sub',{ID(u)},'role','authenticated')::text,true) c offset 0) s cross join lateral (select {q} r where s.c is not null) x")[0]['r']
    def see(): a = asowner(f"public.shop_tonight('{place}')"); m = asowner(f"public.shop_month('{place}')"); return [a['today'], a['today_new'], a['week'], m['guests'], m['new'], len(m['list']), sql(f"select count(*) n from private.newcomers('{place}')")[0]['n']]
    zero = see(); come(f"'{t['id']}'"); step(see() == zero == [0] * 7, f'a tester came: every number stays {see()}'); come(ID('test.bo')); step(see() == [1] * 7, f'a real guest counts {see()}')
    run(f"insert into public.trips(user_id,place_id) values('{t['id']}','{place}')"); step(asowner(f"public.shop_tonight('{place}')")['way'] == [], 'a tester on the way is not shown'); run(f"insert into private.shop_plan(place_id,state,price_cents) values('{place}','paid',1500) on conflict(place_id) do update set state='paid'; update public.checkins set created_at=created_at-interval '1 month',day=(day-interval '1 month')::date where place_id='{place}'")
    bill = sql(f"select private.month_new('{place}',(date_trunc('month',now())-interval '1 month')::date) n")[0]['n']; step(bill == 1, f'the bill counts one person: {bill}')
    d = asowner('public.owner_desk()', 'test.me'); row = next(p for p in d['people'] if p['id'] == t['id']); others = sum(not p['is_admin'] and not p['tester'] for p in d['people']); step(row['tester'] and d['stats']['testers'] == 1 and d['stats']['members'] == others, 'the desk marks a tester and leaves them out')
    o = Phone(b, new=False); T.login(o.g); o.go('/owner', 1500); step('1 only tests and is not counted either.' in o.text(), 'it says so'); o.b('People', True).or_(o.g.get_by_role('tab', name='People')).first.click(); step('(only testing)' in o.g.inner_text('body'), 'and in the list'); o.g.get_by_test_id('member').filter(has_text='only testing').get_by_role('button').first.click(); step(o.b('New password link').count() == 0, 'no password link for a tester'); o.shot('10_desk'); o.close(); s.close()

T.start()
with sync_playwright() as p:
    b = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    for n, f in PART.items():
        if only and n not in only: continue
        t0 = time.time()
        try: f(b)
        except Exception as e: T.fail(f'{n}: {str(e)[:600]}')
        print(f'{n}: {time.time() - t0:.0f} s')
    b.close()
[T.fail('console: ' + e) for e in T.errs]
print(f'{T.steps[0]} checks, {len(T.fails)} failed'); sys.exit(1 if T.fails else 0)
