#!/usr/bin/env python3
"""Going, against the REAL SQL (test/real-server.mjs): the trip, the walk, checking in without remembering it, the stars later, the card on the table, posting.
  SB_PORT=5700 python3 test/going.py                    builds (dist-fake), starts the servers, checks
  SB_PORT=5700 python3 test/going.py --base=http://localhost:5701   against servers that already run. --only=trip,auto,... picks parts
Needs plan2/sql/fix_going.sql for "Not here?" (it is put into the test copy here). Not covered: a real phone (Maps, camera, GPS indoors, calendar)."""
import sys, os, re, json, time, subprocess, atexit, urllib.request
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(ROOT)
opt = {a.split('=')[0]: (a.split('=', 1)[1] if '=' in a else '1') for a in sys.argv[1:]}
PF = int(os.environ.get('SB_PORT', 5700)); FAKE = f'http://localhost:{PF}'; BASE = opt.get('--base', f'http://localhost:{PF + 1}'); ONLY = opt.get('--only', '').split(',') if opt.get('--only') else None
HOME = {'latitude': 40.0362, 'longitude': -75.0465, 'accuracy': 15}; FAR = {**HOME, 'latitude': 40.0272}; HALF = {**HOME, 'latitude': 40.0322}
bad, n = [], [0]
def step(ok, m):
    n[0] += 1
    if not ok: bad.append(m); print('  FAIL', m, flush=True)
def post(path, body): return urllib.request.urlopen(urllib.request.Request(FAKE + path, json.dumps(body).encode(), {'content-type': 'application/json'})).read()
def sql(q): return json.loads(post('/__sql', {'q': q}))
def runq(q): post('/__run', {'q': q})
if '--base' not in opt:
    env = {**os.environ, 'VITE_SB_URL': FAKE, 'VITE_OVERPASS': f'{FAKE}/overpass-down,{FAKE}/overpass', 'VITE_TILES': FAKE + '/tiles-down', 'VITE_MAP_STYLE': FAKE + '/style', 'VITE_ROUTER': FAKE}
    if '--nobuild' not in opt: subprocess.run(['npx', 'vite', 'build', '--mode', 'fake', '--logLevel', 'error'], check=True, env=env)
    ps = [subprocess.Popen(['node', 'test/real-server.mjs', str(PF)], stdout=subprocess.DEVNULL), subprocess.Popen(['npx', 'vite', 'preview', '--outDir', 'dist-fake', '--port', str(PF + 1), '--strictPort'], stdout=subprocess.DEVNULL, start_new_session=True)]
    atexit.register(lambda: (ps[0].terminate(), os.killpg(ps[1].pid, 15)))
    for _ in range(80):
        try: urllib.request.urlopen(FAKE + '/__db'); urllib.request.urlopen(BASE + '/'); break
        except Exception: time.sleep(.3)
fix = '/home/claude/plan2/sql/fix_going.sql'
if os.path.exists(fix): runq(open(fix).read() + "notify pgrst,'reload schema';"); time.sleep(.6)
OLD = {'duelled': True, 'swiped': True, 'filmed': True, 'opens': 5, 'loc': True, 'locAsked': True}
class Phone:
    def __init__(s, b, who='testme', geo=HOME, W=390, H=844, motion='reduce', **phone):
        s.c = b.new_context(viewport={'width': W, 'height': H}, has_touch=True, is_mobile=True, geolocation=geo, permissions=['geolocation'] if geo else [], service_workers='block', reduced_motion=motion); s.c.set_default_timeout(9000)
        s.c.route('**/*.{google,apple}.com/**', lambda r: r.fulfill(body='maps')); s.c.route(re.compile('www.google.com|maps.apple.com'), lambda r: r.fulfill(body='maps'))
        s.c.add_init_script(f"try{{if(!localStorage.getItem('sb-phone-v1'))localStorage.setItem('sb-phone-v1',{json.dumps(json.dumps({**OLD, **phone}))})}}catch{{}}"); s.who = who; s.p = None; s.open('/signin'if who else '/')
        if who: p = s.p; p.get_by_label('Email').fill(who + '@example.com'); p.get_by_label('Password').fill('password1'); p.get_by_role('button', name='Sign in', exact=True).click(); p.wait_for_function("!/signin/.test(location.pathname)"); p.wait_for_timeout(300)
    def open(s, path='/', wait=900):
        """The app closed and opened again."""
        if s.p: s.p.close()
        s.p = s.c.new_page(); s.p.on('pageerror', lambda e: "reading 'waiting'" in str(e) or step(False, f'page error {e}')); s.p.goto(BASE + path + ('' if '#' in path else '#now=18:30')); s.p.wait_for_timeout(wait); return s.p
    def at(s, geo): s.c.set_geolocation(geo)
    def b(s, name, exact=False): return s.p.get_by_role('button', name=name, exact=exact).and_(s.p.locator('button:not([inert] button)'))
    def mem(s, js): return s.p.evaluate("js=>{const k='sb-phone-v1',x=JSON.parse(localStorage[k]);const r=new Function('x',js)(x);localStorage[k]=JSON.stringify(x);return r}", js)
    def start(s, key='node-101'):
        s.open('/go/' + key, 1300)
        s.leave()
    def leave(s):
        """Off in another map app (the way inside ours is test/guide.py)."""
        s.b('Open in Maps').first.click()
        with s.c.expect_page() as pop: s.p.get_by_role('dialog').get_by_role('link', name='Google Maps').click()
        pop.value.close(); s.p.wait_for_timeout(700)
    def nudge(s): return s.p.get_by_test_id('nudge')
def until(f, ms=5000):
    t = time.time()
    while time.time() - t < ms / 1000:
        try:
            if f(): return True
        except Exception: pass
        time.sleep(.12)
    return False
ME = lambda who='test.me': f"(select id from public.profiles where username='{who}')"
PL = lambda k: f"(select id from public.places where osm_id='{k}')"
trips = lambda who='test.me': sql(f"select t.*,p.osm_id from public.trips t join public.places p on p.id=t.place_id where user_id={ME(who)} order by started_at")
visits = lambda who='test.me', k='node/101': sql(f"select * from public.checkins where user_id={ME(who)} and place_id={PL(k)} and created_at>now()-interval '30 minutes'")
def reset(scene='full', **k): post('/__reset', {'scene': scene, 'demo': False, **k})

def trip(b):
    reset(); a = Phone(b); a.open('/', 4500); a.at(FAR); a.start()
    clip = sql(f"select id from public.clips where place_id={PL('node/101')} order by created_at desc limit 1")[0]['id']; t = trips()
    step(len(t) == 1 and t[0]['answer'] is None and t[0]['mode'] == 'drive' and t[0]['eta_at'], f'a trip on the server, by car past 12 minutes {t}'); step(t[0]['clip_id'] == clip, 'it knows the clip that made you go')
    step(a.p.get_by_test_id('go').get_attribute('data-state') == 'going' and a.p.get_by_test_id('go-clip').count() == 1, 'on your way, the clip stays'); was = a.p.locator('.go-num').inner_text()
    a.at(HALF); step(until(lambda: a.p.locator('.go-num').inner_text() != was), 'the minutes follow you')
    a.open('/'); step(until(lambda: a.p.get_by_test_id('trip-bar').count() == 1), 'the app was closed: the trip bar is back')
    a.p.evaluate("localStorage.removeItem('sb-phone-v1')"); a.open('/'); step(until(lambda: a.p.get_by_test_id('trip-bar').count() == 1) and 'Test Taqueria' in a.p.get_by_test_id('trip-bar').inner_text(), 'the phone forgot everything: the server still knows the trip')
    # 400 m away, then a bad position, then the door
    a.mem("x.loc=true"); a.at({**HOME, 'latitude': 40.0368 + 400 / 111320}); a.open('/go/node-101', 1500); a.b(re.compile('here, check in')).click(); note = a.p.get_by_test_id('check-note'); note.wait_for(); step('feet away' in note.inner_text() and not visits(), '400 m away: said how far, nothing saved')
    a.at({**HOME, 'accuracy': 480}); a.open('/go/node-101', 1500); a.b(re.compile('here, check in')).first.click(); step(until(lambda: 'not sure where you are' in a.p.get_by_test_id('check-note').inner_text()) and not visits(), 'a bad position: says so, nothing saved')
    a.at(HOME); a.open('/', 1000); a.nudge().wait_for(); step(a.nudge().get_attribute('data-kind') == 'here' and not visits(), 'at the door the card comes up by itself, and nobody was checked in without asking')
    a.nudge().get_by_role('button', name=re.compile('here')).click(); a.p.get_by_test_id('checked-in').wait_for(); v = visits(); step(len(v) == 1 and v[0]['counts'] and v[0]['trip_id'] == t[0]['id'] and v[0]['clip_id'] == clip, f'checked in: proven, with its trip and its clip {v}'); step(trips()[0]['answer'] == 'went', 'the trip is over')
    a.b('Yes', True).first.click(); step(until(lambda: visits()[0]['first_here'] is True), '"First time here?" is kept'); a.p.wait_for_timeout(300); a.p.locator('.eat').first.click(); step('before the first bite' in a.p.locator('.here-foot .bite').inner_text(), 'the dish you picked is on the button')
    a.b(re.compile('Already ate')).click(); step(a.p.get_by_role('radio').count() == 5, 'stars only when you ask for them'); a.open('/', 2000); step(a.p.get_by_test_id('trip-bar').count() == 0 and a.nudge().count() == 0, 'nothing asks again'); a.c.close()

def auto(b):
    reset(); runq(f"delete from public.checkins where user_id={ME('test.bo')}"); a = Phone(b, 'testbo', geo=FAR); a.start(); sw = a.p.get_by_role('switch'); step(sw.count() == 1 or a.p.get_by_role('switch').count() == 1, 'the switch is on the way page, off'); a.p.get_by_role('switch').click(force=True); a.p.wait_for_timeout(200); step(a.mem('return x.autoHere') == 'trip', 'switched on')
    a.p.close(); a.p = None; a.at(HOME); a.open('/', 600); step(until(lambda: a.p.get_by_test_id('checked-in').count() == 1, 7000) and len(visits('test.bo')) == 1, 'the app opens at the door: checked in, no tap'); step('Checked in by itself' in a.p.inner_text('body'), 'and it says so')
    a.b('Not here?').click(); step(until(lambda: not visits('test.bo')) and trips('test.bo')[0]['answer'] is None, 'taken back, and the trip is open again'); a.open('/', 2500); step(not visits('test.bo'), 'it does not do it again today')
    c = Phone(b, 'testcy', geo=FAR, autoHere='trip'); c.start('node-104'); c.at({'latitude': 40.0382, 'longitude': -75.0415, 'accuracy': 180}); c.open('/', 2600); step(not visits('test.cy', 'node/104') and c.nudge().count() == 1, 'a vague position: it asks and does not decide'); c.at({'latitude': 40.0382, 'longitude': -75.0415, 'accuracy': 12}); c.open('/', 600); step(until(lambda: len(visits('test.cy', 'node/104')) == 1), 'a sharp one: done')
    d = Phone(b, 'testana', geo=HOME, autoHere='trip'); d.open('/', 3000); step(not visits('test.ana'), 'no trip: standing there is not enough, unless switched on for every place')
    d.at({'latitude': 40.0368, 'longitude': -75.0461, 'accuracy': 12}); d.mem("x.autoHere='any'"); d.open('/', 600); step(not until(lambda: len(visits('test.ana')) == 2, 2500), 'once a day'); runq(f"delete from public.checkins where user_id={ME('test.ana')}"); d.open('/', 600); step(until(lambda: len(visits('test.ana')) == 1, 6000), 'every place I am in: checked in at the one it is sure about'); [x.c.close() for x in (a, c, d)]

def limits(b):
    reset(); runq(f"insert into public.places(osm_id,name,kind,lat,lng) select 'node/9'||i,'Filler '||i,'food',39.9+i*0.001,-75.1 from generate_series(1,25) i; insert into public.checkins(user_id,place_id,created_at) select {ME()},id,now()-interval '5 hours' from public.places where name like 'Filler%'")
    a = Phone(b); a.open('/checkin/done/node-101', 1500); a.b(re.compile('here')).last.click(); step(until(lambda: '25 places' in a.p.inner_text('body')) and not visits(), 'the 26th place of a day: says why, nothing saved'); a.c.close()

def ask(b):
    reset(); a = Phone(b, geo=FAR); a.start(); a.at({**HOME, 'latitude': 40.06}); a.mem("x.trip.at-=2*36e5"); a.open('/', 600); a.nudge().wait_for(); step(a.nudge().get_attribute('data-kind') == 'made', '"Did you make it?" the next time it opens'); a.b('Not this time').click(); step(until(lambda: trips()[0]['answer'] == 'not'), 'no is kept'); a.open('/', 2600); step(a.nudge().count() == 0, 'and never asked again')
    a.at(FAR); a.start(); a.at({**HOME, 'latitude': 40.06}); a.mem("x.trip.at-=2*36e5"); a.open('/', 600); a.nudge().wait_for(); a.p.wait_for_timeout(300); a.open('/', 2600); step(a.nudge().count() == 0 and until(lambda: trips()[-1]['answer'] == 'ended'), 'no answer: it goes without a word')
    a.at(FAR); a.start(); a.at({**HOME, 'latitude': 40.06}); a.mem("x.trip.at-=2*36e5"); a.open('/', 600); a.nudge().wait_for(); a.b('Yes, I went').click(); a.p.get_by_role('dialog').wait_for(); step(until(lambda: trips()[-1]['answer'] == 'went') and not visits(), 'yes: kept as "you said so", no proven visit'); a.b('Yes, do that').click(); step(a.mem('return x.autoHere') == 'trip', 'and once: shall it do this by itself?')
    # the stars, half an hour later
    runq(f"insert into public.checkins(user_id,place_id,created_at) values({ME()},{PL('node/101')},now()-interval '20 minutes')"); a.open('/', 2600); step(a.nudge().count() == 0, 'twenty minutes: too early for stars'); runq(f"update public.checkins set created_at=now()-interval '40 minutes' where user_id={ME()} and place_id={PL('node/101')}"); a.open('/', 600); a.nudge().wait_for(); step(a.nudge().get_attribute('data-kind') == 'rate', 'forty minutes: how was it?')
    a.p.get_by_role('radio', name='4 stars').click(); step(until(lambda: sql(f"select stars from public.reviews where user_id={ME()} and place_id={PL('node/101')}") == [{'stars': 4}]), 'one tap saves'); a.p.get_by_test_id('extra').wait_for(); step(a.p.get_by_test_id('extra').get_attribute('data-kind') == 'paid', 'one more question: the price'); a.b('$10 to 15').click(); step(until(lambda: sql(f"select paid from public.checkins where user_id={ME()} and place_id={PL('node/101')}") == [{'paid': 2}]), 'kept'); a.open('/', 2600); step(a.nudge().count() == 0, 'once'); a.c.close()
    # three answers about the price: now it is what the place is good for
    c = Phone(b, 'testbo', geo=FAR) # signed in first: the card is shown once, and with the visit already there it came up on the very page the sign-in ends on, before anybody looked
    runq(f"insert into public.checkins(user_id,place_id,created_at,day,paid) select id,{PL('node/104')},now()-interval '2 days',current_date-2,2 from public.profiles where username in ('test.ana','test.bo','test.cy') on conflict do nothing; insert into public.checkins(user_id,place_id,created_at) values({ME('test.bo')},{PL('node/104')},now()-interval '50 minutes')"); c.open('/', 600); c.nudge().wait_for(); c.p.get_by_role('radio', name='5 stars').click(); c.p.get_by_test_id('extra').wait_for(); step(c.p.get_by_test_id('extra').get_attribute('data-kind') == 'good', 'the questions take turns'); c.c.close()

def later(b):
    reset(); a = Phone(b, geo=FAR); a.open('/go/node-101', 1300); a.b('Later tonight').click(); a.p.get_by_role('dialog').wait_for(); a.b('8:30pm').click(); a.b(re.compile('going')).click(); a.p.wait_for_timeout(700); step(a.p.get_by_test_id('go').get_attribute('data-state') == 'later' and '8:30PM' in a.p.inner_text('body').upper(), 'planned for later'); step(until(lambda: trips()[-1]['eta_at'] and 100 < sql("select extract(epoch from eta_at-now())/60 m from public.trips order by started_at desc limit 1")[0]['m'] < 125), 'with its time, on the server')
    with a.p.expect_download() as d: a.b(re.compile('Remind me at')).click()
    t = open(d.value.path()).read(); step('BEGIN:VALARM' in t and 'Leave for Test Taqueria' in t and d.value.suggested_filename.endswith('.ics'), 'a calendar file with an alarm')
    a.p.evaluate("localStorage.removeItem('sb-phone-v1')"); a.open('/', 1500); step('8:30pm' in a.p.get_by_test_id('trip-bar').inner_text() and a.p.get_by_test_id('pick-btn').inner_text().upper().startswith('PICK'), 'the bar says when, the middle button stays Pick'); a.c.close()

def closed(b):
    reset(); a = Phone(b, geo=FAR); a.start(); a.at(HOME); a.open('/go/node-101', 1500); a.b(re.compile('closed')).click(); a.p.get_by_test_id('next-one').wait_for(); step(not sql('select * from private.place_told'), 'looking tells nobody anything'); a.b(re.compile('^Next one')).click(); until(lambda: '/go/' in a.p.url and 'node-101' not in a.p.url); step(until(lambda: [x['what'] for x in sql('select what from private.place_told')] == ['shut']) and trips()[0]['answer'] == 'not', 'closed now: told, trip over, the next one is on screen')
    c = Phone(b, 'testbo', geo=FAR); c.open('/place/node-101', 2500); step('found it closed' in c.p.inner_text('body'), 'everybody else sees it'); [x.c.close() for x in (a, c)]

def table(b):
    reset(); runq(f"delete from public.checkins where user_id={ME('test.bo')}; insert into private.place_cards(id,place_id,label) values('abc234',{PL('node/101')},'Table 4')"); g = Phone(b, None); g.open('/at#abc234', 1800); step(g.p.locator('.eat').count() == 2 and 'STEAK PLATE' in g.p.inner_text('body').upper(), 'the card: dishes, no account'); g.b(re.compile('m here')).click(); step('Join to keep this meal' in g.p.get_by_role('dialog').inner_text() or 'JOIN TO KEEP' in g.p.get_by_role('dialog').inner_text().upper(), 'then the visit can be kept')
    g.b('I have an account').click(); g.p.get_by_label('Email').fill('testbo@example.com'); g.p.get_by_label('Password').fill('password1'); g.b('Sign in', True).click(); step(until(lambda: len(visits('test.bo')) >= 1, 8000), 'signed in: the check-in follows by itself'); step(sql('select card_taps from private.place_days') == [{'card_taps': 1}], 'one look, counted once'); g.open('/at#zzzzzzzz', 1200); step(g.p.get_by_test_id('table-card').get_attribute('data-state') == 'gone', 'a card that is off'); g.c.close()

def posting(b):
    reset(); runq(f"insert into public.checkins(user_id,place_id,created_at) values({ME()},{PL('node/101')},now()-interval '5 minutes')"); a = Phone(b); a.open('/create/node-101', 1000); gate = {'on': True}
    a.p.route(re.compile(r'shrink'), lambda r: (time.sleep(2.5), r.continue_()))
    a.p.evaluate("Object.keys(sessionStorage)"); a.p.get_by_label('Choose a clip').set_input_files(ROOT + '/src/parked/videos/g1.mp4'); a.p.get_by_test_id('preview').wait_for(); a.p.get_by_label('What did you get?').fill('Double burger'); a.b('Post', True).click(); a.p.wait_for_timeout(300)
    step(a.p.get_by_test_id('upload-bar').count() == 1 or len(sql("select 1 from public.clips where caption is null and dish='Double burger' and user_id=" + ME())) == 1, 'posted while it was still getting ready, and you are on Watch'); step(until(lambda: len(sql(f"select 1 from public.clips where user_id={ME()} and dish='Double burger'")) == 1, 15000), 'it goes up by itself')
    # the app is closed in the middle: nothing is lost
    a.open('/create/node-101', 900); post('/__fail', {'match': 'storage/v1/object/clips', 'times': 1}); a.p.get_by_label('Take a photo file').set_input_files(ROOT + '/src/parked/photos/bowl_acai.webp'); a.p.get_by_test_id('preview').wait_for(); a.b('Steak plate').click(); a.b('Post', True).click(); a.p.get_by_text('is waiting').wait_for(); a.open('/', 900); step(until(lambda: len(sql(f"select 1 from public.clips where user_id={ME()} and kind='image' and dish='Steak plate'")) == 1, 9000), 'the app was closed on a stuck photo: it goes up when it opens'); a.c.close()

def states(b):
    reset(); a = Phone(b, geo=None, loc=False); a.open('/go/node-101', 1200); step(a.b('Where am I?').count() == 1 and a.b('Start walking').count() == 1 and a.b('Open in Maps').count() == 1, 'no location: Go still works'); a.open('/checkin', 1500); step(a.p.get_by_test_id('gps-off').count() == 1, 'check in says how to turn it on'); a.open('/map', 1500); step('Mayfair' in a.p.locator('.map-pill').inner_text(), 'the map says which area it shows'); a.c.close()
    a = Phone(b, geo=FAR); a.open('/go/node-101', 1200); post('/__fail', {'match': 'rpc/trip_start', 'times': 1})
    a.leave(); step(not trips(), 'the signal dropped'); a.open('/', 1500); step(until(lambda: len(trips()) == 1), 'the trip goes up the next time'); a.c.close()

with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--autoplay-policy=no-user-gesture-required', '--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'])
    for f in (trip, auto, limits, ask, later, closed, table, posting, states):
        if ONLY and f.__name__ not in ONLY: continue
        print(f.__name__, flush=True)
        try: f(b)
        except Exception as e: step(False, f'{f.__name__} stopped: {str(e)[:600]}'); b.contexts and b.contexts[-1].pages and b.contexts[-1].pages[-1].screenshot(path=f'/tmp/going_{f.__name__}.png')
        for c in b.contexts: c.close()
    b.close()
print(f'{n[0]} steps, {len(bad)} failed'); sys.exit(1 if bad else 0)
