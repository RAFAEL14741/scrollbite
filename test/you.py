#!/usr/bin/env python3
"""Settings, Edit, Join with a birthday, Take it down, Delete, the desk: the real app against test/fake-supabase.mjs.
  SB_PORT=5530 python3 test/you.py [--nobuild] [--shots=DIR]      Servers on SB_PORT and SB_PORT+1 are used when they are already up."""
import sys, os, json, time, subprocess, atexit, urllib.request, re
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(ROOT)
P = int(os.environ.get('SB_PORT', 5530)); F, A = f'http://localhost:{P}', f'http://localhost:{P + 1}'
SHOTS = next((a.split('=')[1] for a in sys.argv if a.startswith('--shots=')), None)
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
    if not up(F + '/__db'): p = subprocess.Popen(['node', 'test/fake-supabase.mjs', str(P)], stdout=subprocess.DEVNULL); atexit.register(p.terminate)
    if not up(A + '/'): q = subprocess.Popen(['npx', 'vite', 'preview', '--outDir', 'dist-fake', '--port', str(P + 1), '--strictPort'], stdout=subprocess.DEVNULL, start_new_session=True); atexit.register(lambda: os.killpg(q.pid, 15))
    for _ in range(60):
        if up(F + '/__db') and up(A + '/'): return
        time.sleep(.3)
    sys.exit('servers did not start')
def post(p, b={}): return urllib.request.urlopen(urllib.request.Request(F + p, json.dumps(b).encode(), {'content-type': 'application/json'})).read()
def data(): return json.loads(urllib.request.urlopen(F + '/__db').read())
def log(): return json.loads(urllib.request.urlopen(F + '/__log').read())
def wait(f, ms=4000):
    t = time.time() + ms / 1000
    while time.time() < t:
        if f(): return True
        time.sleep(.08)
    return False
class Phone:
    def __init__(s, p, w=390, h=844, **k):
        s.br = p.chromium.launch(); s.c = s.br.new_context(viewport={'width': w, 'height': h}, reduced_motion='reduce', has_touch=True, is_mobile=True, service_workers='block', geolocation={'latitude': 40.0362, 'longitude': -75.0465, 'accuracy': 15}, permissions=['geolocation', 'clipboard-read', 'clipboard-write'], **k); s.c.set_default_timeout(7000); s.g = s.c.new_page()
        s.g.on('console', lambda m: m.type == 'error' and 'Failed to load' not in m.text and errs.append(m.text[:200])); s.g.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e)[:200]))
    def go(s, path, t=600): s.g.goto('about:blank'); s.g.goto(A + path + '#now=18:30'); s.g.wait_for_timeout(t)
    def b(s, name, exact=False): return s.g.get_by_role('button', name=name, exact=exact).and_(s.g.locator('button:not([inert] button)')).first
    def text(s): return s.g.evaluate("(document.querySelector('[role=dialog]')||[...document.querySelectorAll('.layer:not([inert])')].pop()||document.body).innerText")
    def login(s, who='testme'):
        s.go('/signin'); s.g.get_by_label('Email').fill(who + '@example.com'); s.g.locator('input[name=password]').fill('password1'); s.g.locator('button[type=submit]').click(); s.g.wait_for_function("!/signin|join/.test(location.pathname)"); s.g.wait_for_timeout(500)
    def shot(s, name):
        if SHOTS: s.g.screenshot(path=f'{SHOTS}/{name}.png')
    def close(s): s.br.close()

def join(p):
    post('/__reset', {'scene': 'empty'}); s = Phone(p); g = s.g; s.go('/join?invite=TEST-CODE'); g.wait_for_timeout(400)
    s.b('Join', True).click(); g.get_by_text('Pick your month and year.').wait_for(); ok(g.get_by_text('Add your name.').count() == 1, 'every empty field says what is missing')
    g.get_by_label('Your name').fill('Kayla'); g.get_by_label('Username').fill('kayla.eats'); g.get_by_label('Email').fill('kayla@example.com'); g.locator('input[name=password]').fill('longenough1')
    pw = g.locator('input[name=password]'); s.b('Show what you typed').click(); ok(pw.get_attribute('type') == 'text', 'the password can be shown')
    ok([g.get_by_label('Email').get_attribute(k) for k in ('type', 'inputmode', 'autocomplete')] == ['email', 'email', 'email'] and pw.get_attribute('autocomplete') == 'new-password', 'the right keyboards and autofill')
    def born(m, y): g.locator('[data-f=born] button').click(); g.get_by_label('Birthday month').select_option(str(m)); g.get_by_label('Birthday year').select_option(str(y)); g.wait_for_timeout(350); g.get_by_role('dialog').locator('.bite').click(); g.wait_for_timeout(350)
    born(3, 2016); ok('March 2016' in s.text(), 'the field shows month and year'); before = len(log()); s.b('Join', True).click(); g.get_by_test_id('too-young').wait_for(); s.shot('young')
    ok(not [x for x in log()[before:] if 'account' in x['url']] and len(data()['profiles']) == 1, 'under 13: nothing was sent, no account'); ok('kayla' not in json.dumps(g.evaluate('({...localStorage,...sessionStorage})')).lower(), 'and nothing typed stays on the phone')
    s.go('/join?invite=TEST-CODE'); ok(g.get_by_test_id('too-young').count() == 1, 'the same phone gets the same answer'); g.evaluate('localStorage.clear()')
    s.go('/join?invite=TEST-CODE'); g.get_by_label('Your name').fill('Kayla'); g.get_by_label('Username').fill('kayla.eats'); g.get_by_label('Email').fill('kayla@example.com'); g.locator('input[name=password]').fill('longenough1'); born(5, 2009); s.b('Join', True).click()
    ok(wait(lambda: len(data()['profiles']) == 2), 'a 17 year old joins'); ok(wait(lambda: any(str(a.get('born', '')).startswith('2009-05') for a in data()['accounts'])), 'with the month and year'); g.wait_for_timeout(900)
    s.go('/settings/privacy', 1000); ok(g.get_by_role('switch', name='Friends can see where I went').get_attribute('aria-checked') == 'false', 'under 18 friends do not see visits until it is turned on'); s.close()

def asked(p):
    post('/__reset', {'scene': 'full', 'born': None}); s = Phone(p); g = s.g; s.login(); g.wait_for_timeout(2300); ok(g.get_by_role('dialog').count() == 0, 'nobody is asked over a clip')
    s.go('/you', 2800); ok('When were you born?' in s.text() or 'WHEN WERE YOU BORN?' in s.text(), 'a member without a birthday is asked'); s.b('Not now').click(); g.wait_for_timeout(300); s.go('/you', 2800); ok(g.get_by_role('dialog').count() == 0, 'once')
    s.go('/settings/privacy', 900); s.b('Your birthday month').click(); g.get_by_label('Birthday month').select_option('1'); g.get_by_label('Birthday year').select_option('1990'); g.wait_for_timeout(300); g.get_by_role('dialog').locator('.bite').click(); s.b('That’s right').click()
    ok(wait(lambda: any(str(a.get('born', '')).startswith('1990-01') for a in data()['accounts'])), 'and can answer in Settings'); g.wait_for_timeout(500); ok(g.get_by_text('Your birthday month').count() == 0, 'then the row is gone'); s.close()

def settings(p):
    post('/__reset', {'scene': 'full'}); s = Phone(p); g = s.g; s.login(); me = next(x['id'] for x in data()['profiles'] if x['username'] == 'test.me'); s.go('/settings')
    for r, w in (('/settings/eating', 'Local places first'), ('/settings/help', 'Tell Rafael'), ('/settings/privacy', 'Download my data'), ('/settings/blocked', 'Nobody.')): s.go(r); ok(w in s.text(), f'{r} says {w}')
    s.go('/settings/eating'); sw = g.get_by_role('switch', name='Local places first'); ok(sw.get_attribute('aria-checked') == 'false', 'local first is off'); sw.click(); ok(g.evaluate("JSON.parse(localStorage['sb-phone-v1']).localFirst") is True, 'and is kept on the phone')
    s.go('/settings/privacy', 900); g.get_by_role('switch', name='Friends can see where I went').click(); ok(wait(lambda: all(c['shared'] is False for c in data()['checkins'] if c['user_id'] == me)), 'visits are hidden from friends')
    with g.expect_download() as d: s.b('Download my data').click()
    ok(json.load(open(d.value.path()))['profile']['username'] == 'test.me', 'my data comes as a file')
    # my page
    s.go('/edit', 800); g.get_by_label('Name', exact=True).fill(''); s.b('Save', True).click(); ok('Type a name.' in s.text(), 'an empty name is refused'); g.get_by_label('Name', exact=True).fill('Kayla'); g.get_by_label('Username').fill('test.ana'); s.b('Save', True).click(); g.get_by_text('Someone has @test.ana').wait_for(); ok(True, 'a taken username')
    g.get_by_label('Username').fill('kayla.eats')
    wait(lambda: g.get_by_role('radio', name='Sushi').count() > 0, 1500) # hidden while the server has no colors
    color = g.get_by_role('radio', name='Sushi').count() > 0; print('  colors:', 'tested' if color else 'NOT on this server')
    if color: g.get_by_role('radio', name='Sushi').click()
    s.b('Save', True).click(); ok(wait(lambda: any(x['name'] == 'Kayla' and x['username'] == 'kayla.eats' for x in data()['profiles'])), 'name and username saved'); wait(lambda: '/edit' not in g.url); g.wait_for_timeout(500); mine = next(x for x in data()['profiles'] if x['id'] == me)
    if color: ok(mine.get('tone') == 'salmon', 'and the color')
    # sign out everywhere, and delete with the name typed
    s.go('/settings/delete'); red = s.b('Delete everything'); ok(red.is_disabled(), 'delete is dead'); g.get_by_label('To delete it').fill('kayla.eat'); ok(red.is_disabled(), 'until the whole username is typed'); s.shot('delete'); g.get_by_label('To delete it').fill('kayla.eats'); red.click(); ok(wait(lambda: not any(x['id'] == me for x in data()['profiles'])), 'the account is gone'); g.wait_for_timeout(600); ok(g.evaluate("!localStorage['scrollbite-auth']"), 'and the phone is signed out'); s.close()
    post('/__reset', {'scene': 'full'}); s = Phone(p); s.login(); s.go('/settings/privacy', 900); s.b('Sign out everywhere').click(); s.b('Sign out', True).click(); ok(wait(lambda: any('logout' in x['url'] and 'global' in x['url'] for x in log())), 'every phone is signed out'); s.close()

def remove(p):
    post('/__reset', {'scene': 'full'}); s = Phone(p); g = s.g; s.go('/help/remove'); s.b('Send it').click(); ok('Pick what it is first.' in s.text(), 'it says what is missing'); s.close()
    s = Phone(p); g = s.g; s.go('/place/node-101', 1200)
    g.get_by_test_id('clip-grid').get_by_role('button').first.click(); g.wait_for_timeout(500); s.b('Report clip').click(); g.get_by_test_id('remove').wait_for(); ok('This clip' in s.text(), 'a guest reports from the clip, without an account'); s.shot('remove')
    g.get_by_role('radio', name='An intimate picture').click(); g.get_by_label('Your email or phone').fill('x@example.com'); s.b('Send it').click(); ok('Tick this' in s.text(), 'the box has to be ticked'); g.get_by_role('checkbox', name='What I wrote is true').click(); s.b('Send it').click(); g.get_by_test_id('removed').wait_for(); s.shot('removed')
    ok('1001' in s.text() and '48 hours' in s.text(), 'a number comes back'); r = data()['removals'][0]; ok(r['clip_id'] and next(c for c in data()['clips'] if c['id'] == r['clip_id']).get('hidden') is True, 'and the clip is hidden at once')
    post('/__fail', {'match': 'rpc/ask_removal', 'times': 1, 'status': 500}); s.go('/help/remove'); ok('1001' in s.text(), 'the last number is still there'); g.get_by_role('radio', name='Something else').click(); g.get_by_label('Which one').fill('Hello'); g.get_by_label('Your email or phone').fill('x@example.com'); g.get_by_role('checkbox').click(); s.b('Send it').click(); g.get_by_text('Nothing was sent').wait_for(); ok(len(data()['removals']) == 1, 'a failed form never says sent')
    for r_, w in (('/terms', 'You need to be 13 or older.'), ('/about', 'For parents'), ('/privacy', 'deleted after 30 days')): s.go(r_); ok(w.lower() in s.text().lower(), f'{r_} works signed out')
    s.close()

def sheets(p):
    post('/__reset', {'scene': 'full'}); s = Phone(p); g = s.g; s.login(); s.go('/u/test.ana', 900); first = lambda: g.get_by_test_id('clip-grid').get_by_role('button').first
    first().click(); g.wait_for_timeout(400); s.b('Comments').click(); s.b('How spicy is it?').click(); box = g.get_by_label('Write a comment'); ok(box.input_value() == 'How spicy is it?', 'a quick question goes into the box, it is not sent by itself')
    post('/__fail', {'match': 'POST /rest/v1/comments', 'times': 1}); s.b('Post comment').click(); s.b('Not sent. Try again').click(); ok(wait(lambda: any(x['body'] == 'How spicy is it?' for x in data()['comments'])), 'a comment that failed can be sent again')
    s.b('Delete', True).click(); g.wait_for_timeout(800); s.b('Tap again').click(); ok(wait(lambda: not any(x['body'] == 'How spicy is it?' for x in data()['comments'])), 'and deleted'); g.keyboard.press('Escape'); g.wait_for_timeout(400)
    first().click(); g.wait_for_timeout(400); s.b('Send to a friend').click(); a = s.b('Send to Test Ana'); a.click(); s.b('Sending to Test Ana').click(); g.wait_for_timeout(1200); ok(len(data()['sends']) == 1, 'a face tapped by mistake can be stopped'); s.b('Send to Test Ana').click(); ok(wait(lambda: any(x['note'] == 'Tonight?' and x['clip_id'] for x in data()['sends'])), 'a face, and it is sent with Tonight?'); g.keyboard.press('Escape'); g.wait_for_timeout(400)
    n_ = g.get_by_test_id('clip-grid').get_by_role('button').count(); first().click(); g.wait_for_timeout(400); s.b('Report clip').click(); s.b('Send report').click(); ok('Pick what is wrong first.' in s.text() and not data()['reports'], 'one tap never sends a report'); g.get_by_role('radio', name='Rude or hateful').click(); s.b('Send report').click(); ok(wait(lambda: len(data()['reports']) == 1), 'a report'); s.b('Done').click()
    s.go('/', 1200); ok(data()['reports'][0]['clip_id'] in g.evaluate("JSON.parse(localStorage['sb-phone-v1']).hid"), 'and this phone hides the clip')
    s.go('/u/test.ana', 900); s.b('More about').click(); s.b('Block Test Ana').click(); g.wait_for_timeout(300); s.b('Never mind').click(); ok(not data()['blocks'], 'blocking asks first'); s.b('Block Test Ana').click(); g.wait_for_timeout(300); s.b('Block Test Ana').click(); ok(wait(lambda: len(data()['blocks']) == 1), 'then blocks'); s.close()

def desk(p):
    post('/__reset', {'scene': 'full'}); s = Phone(p); g = s.g; s.login(); c = data()['clips'][1]
    urllib.request.urlopen(urllib.request.Request(F + '/rest/v1/rpc/ask_removal', json.dumps({'p_kind': 'me', 'p_contact': 'a@example.com', 'p_true': True, 'p_clip': c['id']}).encode(), {'content-type': 'application/json'})); post('/__owner'); s.go('/owner', 1200)
    alarm = g.get_by_test_id('alarm'); ok('hours left' in alarm.inner_text(), 'the red row says how long is left'); alarm.click(); s.b('Take the clip down').click(); s.b('Take it down', True).click(); ok(wait(lambda: next(x for x in data()['clips'] if x['id'] == c['id']).get('hidden') is True), 'the clip is down'); g.wait_for_timeout(500)
    g.get_by_label('What you did').fill('Took it down'); s.b('Answered, close it').click(); ok(wait(lambda: data()['removals'][0]['done_at']), 'and answered'); g.wait_for_timeout(500); g.get_by_role('tab', name='Places').click(); s.b('Corner Coffee Test closed for good').click(); s.b('It is gone', True).click(); ok(wait(lambda: any(x['name'] == 'Corner Coffee Test' and x['gone_at'] for x in data()['places'])), 'a closed shop leaves the map'); ok(not any('owner_place_off' in x['url'] for x in log()), 'without deleting what people did there')
    g.wait_for_timeout(500); g.get_by_role('tab', name='Now').click(); g.get_by_role('switch', name='Posting').click(); s.b('Stop posting').click(); ok(wait(lambda: any('owner_flag' in x['url'] and 'posting' in x['body'] for x in log())), 'the red switch'); s.close()

def inside(p):
    post('/__reset', {'scene': 'full'}); s = Phone(p, user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 26_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/23F77 Instagram 410.0.0'); g = s.g; s.go('/', 900); s.b('Just look around').click(); g.wait_for_timeout(500); ok(g.get_by_role('dialog').count() == 0 and g.locator('.reel').count() > 0, 'Instagram: looking around works, no banner'); s.go('/join?invite=TEST-CODE'); g.get_by_test_id('outside').wait_for(); s.shot('outside'); ok(g.locator('input').count() == 0, 'no account can be made in there')
    s.b('Copy the link').click(); ok('invite=TEST-CODE' in g.evaluate('navigator.clipboard.readText()'), 'the link carries the invite'); s.close()

start()
with sync_playwright() as p:
    for f in (join, asked, settings, remove, sheets, desk, inside):
        try: f(p)
        except Exception as e: fails.append(f'{f.__name__}: {str(e)[:400]}'); print('  FAIL', f.__name__, str(e)[:400])
for e in sorted(set(errs)): fails.append('console: ' + e); print('  FAIL console', e)
print(f'you: {n[0]} checks, {len(fails)} failed'); sys.exit(1 if fails else 0)
