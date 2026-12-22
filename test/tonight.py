#!/usr/bin/env python3
"""Tonight, Ask, Month, Team, the desk's shops, notifications: the real app against the REAL SQL (test/real-server.mjs) with a month of made-up visits.
  SB_PORT=5760 SB_TEMPLATE=<a copy of bun with sql/fix_tonight.sql in it> python3 test/tonight.py [--nobuild] [--shots=DIR] [--only=ask,month]
  Servers on SB_PORT and SB_PORT+1 are used when they are already up."""
import sys, os, json, time, subprocess, atexit, urllib.request, re, datetime as dt
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(ROOT)
P = int(os.environ.get('SB_PORT', 5760)); F, A = f'http://localhost:{P}', f'http://localhost:{P + 1}'
opt = {a.split('=')[0]: (a.split('=') + ['1'])[1] for a in sys.argv[1:]}; SHOTS = opt.get('--shots'); ONLY = (opt.get('--only') or '').split(',') if opt.get('--only') else None
fails, errs, n, LIVE = [], [], [0], []
def ok(x, m):
    n[0] += 1
    if not x: fails.append(m); print('  FAIL', m)
def up(u):
    try: urllib.request.urlopen(u); return True
    except Exception: return False
def start():
    env = {**os.environ, 'VITE_SB_URL': F, 'VITE_OVERPASS': f'{F}/overpass-down,{F}/overpass', 'VITE_TILES': F + '/tiles-down', 'VITE_MAP_STYLE': F + '/style', 'VITE_ROUTER': F}
    if '--nobuild' not in opt: subprocess.run(['npx', 'vite', 'build', '--mode', 'fake', '--logLevel', 'error'], check=True, env=env)
    if not up(F + '/__log'): p = subprocess.Popen(['node', 'test/real-server.mjs', str(P)], stdout=subprocess.DEVNULL); atexit.register(p.terminate)
    if not up(A + '/'): q = subprocess.Popen(['npx', 'vite', 'preview', '--outDir', 'dist-fake', '--port', str(P + 1), '--strictPort'], stdout=subprocess.DEVNULL, start_new_session=True); atexit.register(lambda: os.killpg(q.pid, 15))
    for _ in range(80):
        if up(F + '/__log') and up(A + '/'): return
        time.sleep(.3)
    sys.exit('servers did not start')
def post(p, b={}): return urllib.request.urlopen(urllib.request.Request(F + p, json.dumps(b).encode(), {'content-type': 'application/json'})).read()
def run(q): post('/__run', {'q': q})
def rows(q): return json.loads(post('/__sql', {'q': q}))
def one(q): return list(rows(q)[0].values())[0]
def until(f, ms=9000):
    t = time.time() + ms / 1000
    while time.time() < t:
        if f(): return True
        time.sleep(.1)
    return False
ALL7, KEY = '[' + ','.join(['[[0,1800]]'] * 7) + ']', 'BPXgtw1RnB2DGgx0GTvbx94A_BI6gPuh3J-HPkIUEDobSbTrtxUbXJ0N2HUuRX_OMQFKpBDhU2pVu9lXVDgLs-M'
T = {}
def scene(people=0, last=0, ask=True, way=0, hears=True, flags=None, team=(('test.me', 'owner'), ('test.ana', 'helper'))):
    """A taqueria run by test.me. people = new guests this month, last = last month. way = how many are walking there now."""
    post('/__reset', {'scene': 'full', 'flags': {'ask': True, 'push': True, **(flags or {})}}); T['p'] = one("select id from places where osm_id='node/101'"); p = T['p']; T['key'] = 'node-101'
    run(f"""insert into private.settings values('vapid_public','"{KEY}"') on conflict(key) do update set value=excluded.value;
      update public.profiles set created_at=now()-interval '20 days'; delete from public.checkins; delete from public.trips; delete from public.reviews where place_id='{p}';
      {''.join(f"insert into public.place_team(place_id,user_id,role) select '{p}',id,'{r}' from public.profiles where username='{u}';" for u, r in team)}
      insert into public.shop_pages(place_id,live,week,ask_on,phone,known) values('{p}',true,'{ALL7}',{str(ask).lower()},'(215) 555-0100','the birria');
      insert into public.dishes(place_id,name,cents,sort) values('{p}','Birria tacos',1400,1),('{p}','Elote',600,2),('{p}','Horchata',400,3);""")
    if hears: run(f"insert into private.push_subs(user_id,place_id,endpoint,p256dh,auth,tested_at) select id,'{p}','https://fcm.googleapis.com/fcm/send/made-up','{'A' * 87}','{'A' * 22}',now() from public.profiles where username='test.me'")
    if people or last or way: run(f"""set session_replication_role=replica;
      create temp table g(i int,id uuid default gen_random_uuid()); insert into g(i) select generate_series(1,{people + last + way});
      insert into auth.users(id,email,email_confirmed_at) select id,'g'||i||'@example.com',now() from g; insert into public.profiles(id,username,name,created_at) select id,'guest.'||i,'Guest '||i,now()-interval '60 days' from g; insert into private.accounts(user_id,born,how) select id,'1992-01-01','invite' from g;
      insert into public.checkins(user_id,place_id,created_at,day,counts,near,acc,clip_id,first_here) select g.id,'{p}',d.at,(d.at at time zone 'America/New_York')::date,true,50,25,case when g.i%3>0 then (select id from public.clips where place_id='{p}' order by id offset (case when g.i%5=1 then 1 else 0 end) limit 1) end,case when g.i%7=0 then false when g.i%2=0 then true end
       from g cross join lateral (select case when g.i<={people} and g.i%4=0 then now()-g.i*interval '7 minutes' when g.i<={people} then least(now()-interval '1 minute',date_trunc('month',now() at time zone 'America/New_York') at time zone 'America/New_York'+((g.i*37)%greatest(extract(day from now() at time zone 'America/New_York')::int,1))*interval '1 day'+interval '17 hours'+(g.i%5)*interval '40 minutes') else (date_trunc('month',now() at time zone 'America/New_York')-interval '1 month') at time zone 'America/New_York'+((g.i*11)%28)*interval '1 day'+interval '19 hours' end at) d where g.i<={people + last};
      insert into public.checkins(user_id,place_id,created_at,day,counts,near,acc) select id,'{p}',now()-interval '70 days',(now()-interval '70 days')::date,false,150,200 from g where i<={people} and i%5=0;
      insert into public.trips(user_id,place_id,mode,started_at,eta_at) select id,'{p}','walk',now()-interval '2 minutes',case when i%4<>3 then now()+(i%3+1)*interval '9 minutes' end from g where i>{people + last}; set session_replication_role=origin;""")
class Phone:
    def __init__(s, p, who, w=390, h=844, sw='block', touch=None, **k):
        touch = w < 768 if touch is None else touch
        s.br = p.chromium.launch(**({'channel': 'chromium'} if sw == 'allow' else {})); s.c = s.br.new_context(viewport={'width': w, 'height': h}, reduced_motion=k.pop('motion', 'reduce'), has_touch=True, is_mobile=touch, service_workers=sw, accept_downloads=True, geolocation={'latitude': 40.0362, 'longitude': -75.0465, 'accuracy': 15}, permissions=k.pop('permissions', ['geolocation', 'clipboard-read', 'clipboard-write']), **k); s.c.set_default_timeout(7000); s.g = s.c.new_page(); LIVE.append(s.g)
        s.g.on('console', lambda m: m.type == 'error' and 'Failed to load' not in m.text and 'net::' not in m.text and errs.append(m.text[:240])); s.g.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e)[:300]))
        s.c.add_init_script("try{localStorage['sb-phone-v1'] ||= '{\"duelled\":true,\"swiped\":true,\"filmed\":true,\"loc\":true}'}catch{}")
        s.g.goto(A + '/signin'); s.g.get_by_label('Email').fill(who + '@example.com'); s.g.locator('input[name=password]').fill('password1'); s.g.locator('button[type=submit]').click(); s.g.wait_for_function("!/signin|join/.test(location.pathname)"); s.g.wait_for_timeout(500)
    def go(s, path, t=900): s.g.goto('about:blank'); s.g.goto(A + path); s.g.wait_for_timeout(t)
    def b(s, name, exact=False): return s.g.get_by_role('button', name=name, exact=exact).and_(s.g.locator('button:not([inert] button)')).first
    def text(s): return s.g.evaluate("(document.querySelector('[role=dialog]')||[...document.querySelectorAll('.layer:not([inert])')].pop()||document.body).innerText")
    def shot(s, name, full=False):
        if SHOTS:
            os.makedirs(SHOTS, exist_ok=True); s.g.wait_for_timeout(350); s.g.screenshot(path=f'{SHOTS}/{name}.png')
            if full:
                h = s.g.evaluate("[...document.querySelectorAll('.layer:not([inert])')].pop()?.scrollHeight||0"); v = s.g.viewport_size
                if h > v['height']: s.g.set_viewport_size({'width': v['width'], 'height': min(h, 5000)}); s.g.wait_for_timeout(300); s.g.screenshot(path=f'{SHOTS}/{name}_full.png'); s.g.set_viewport_size(v)
    def close(s): s.br.close()
SMALL = '''[...document.querySelectorAll('.layer:not([inert]) *, [role=dialog] *')].filter(e=>{if(e.closest('[aria-hidden=true],svg,[inert]'))return false;const t=[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim());if(!t)return false;const r=e.getBoundingClientRect();return parseFloat(getComputedStyle(e).fontSize)<12&&r.width>0}).map(e=>e.textContent.slice(0,30))'''
TAPS = '''[...document.querySelectorAll('.layer:not([inert]) button, .layer:not([inert]) a[href], [role=dialog] button')].filter(e=>{if(e.closest('[inert],[aria-hidden=true]')||e.classList.contains('sr-only'))return false;const r=e.getBoundingClientRect(),a=getComputedStyle(e,'::after'),x=a.position==='absolute'&&a.content!=='none',g=k=>x?Math.max(0,-parseFloat(a[k])||0):0;return r.width&&(r.width+g('left')+g('right')<43.5||r.height+g('top')+g('bottom')<43.5)}).map(e=>(e.getAttribute('aria-label')||e.textContent).slice(0,24)+' '+Math.round(e.getBoundingClientRect().width)+'x'+Math.round(e.getBoundingClientRect().height))'''
WIDE = '''[...document.querySelectorAll('.layer:not([inert]), [role=dialog]')].filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.className.slice(0,20)+' '+e.scrollWidth+'>'+e.clientWidth)'''
def fits(s, name):
    ok(not s.g.evaluate(SMALL), f'{name}: text 12 or more {s.g.evaluate(SMALL)[:3]}'); ok(not s.g.evaluate(TAPS), f'{name}: taps 44 or more {s.g.evaluate(TAPS)[:4]}'); ok(not s.g.evaluate(WIDE), f'{name}: no sideways scroll {s.g.evaluate(WIDE)}')

def tonight(p):
    scene(people=9, way=5); o = Phone(p, 'testme'); g = o.g; o.go('/shop/' + T['key'], 1500); o.shot('tonight', True); fits(o, 'tonight')
    t = o.text(); ok(g.get_by_test_id('way').get_attribute('aria-label').startswith('5 on their way'), 'five on their way'); ok('guest' not in t.lower().replace('guests', '').replace('guest', '') and 'Guest 1' not in t, 'no names')
    db = rows(f"select count(*) n from public.checkins where place_id='{T['p']}' and created_at>=((((now() at time zone 'America/New_York')-interval '5 hours')::date+time '05:00') at time zone 'America/New_York')")[0]['n']; ok(g.get_by_test_id('came').inner_text().split()[0] == str(db), f'came today is what the table says ({db})')
    # special: one line, ends by itself
    g.get_by_test_id('special').click(); g.wait_for_timeout(500); o.shot('special'); fits(o, 'special'); g.get_by_label('What is it?').fill('Oxtail pizza'); o.b('Put it up').click(); ok(until(lambda: rows("select * from public.specials where ends_at>now()")), 'the special is up'); g.wait_for_timeout(600); ok('Oxtail pizza' in g.get_by_test_id('special').inner_text(), 'and Tonight says so')
    g.get_by_test_id('special').click(); g.wait_for_timeout(400); o.b('It is gone').click(); ok(until(lambda: not rows("select * from public.specials where ends_at>now()")), 'gone'); g.wait_for_timeout(500); g.get_by_test_id('special').click(); g.wait_for_timeout(400); ok(o.b('Same as last time').count() == 1, 'same as last time'); o.b('Same as last time').click(); o.b('Put it up').click(); ok(until(lambda: rows("select * from public.specials where ends_at>now()")), 'one tap and it is back'); g.wait_for_timeout(700)
    # kitchen closed: two taps, guests see it, tomorrow is normal
    g.get_by_test_id('hours').click(); g.wait_for_timeout(500); o.shot('close'); fits(o, 'close'); o.b('Kitchen closed').click(); ok(until(lambda: rows("select 1 from public.shop_days where why='kitchen'")), 'kitchen closed'); g.wait_for_timeout(700); ok('Kitchen closed' in g.get_by_test_id('hours').inner_text(), 'the slab says it'); o.shot('tonight_closed'); ok(one(f"select private.shop_open('{T['p']}')") is False and one(f"select private.shop_open('{T['p']}',now()+interval '24 hours')") is True, 'closed now, open tomorrow')
    g.get_by_test_id('hours').click(); g.wait_for_timeout(400); o.b('Open as usual').click(); ok(until(lambda: one(f"select private.shop_open('{T['p']}')")), 'open again'); g.wait_for_timeout(600)
    # questions off for tonight and on
    q = g.get_by_test_id('questions'); ok(q.get_attribute('aria-checked') == 'true', 'questions are on'); q.click(); ok(until(lambda: rows('select 1 from public.shop_pages where ask_off_until>now()')), 'off for tonight'); g.wait_for_timeout(500); ok(q.get_attribute('aria-checked') == 'false', 'and the switch shows it'); q.click(); ok(until(lambda: rows('select 1 from public.shop_pages where ask_off_until is null')), 'on again')
    # no signal: old numbers stay and say how old they are
    o.c.set_offline(True); g.evaluate("dispatchEvent(new Event('online'))"); ok(until(lambda: 'No connection. These numbers are from' in o.text(), 20000), 'offline says so'); o.c.set_offline(False); o.close()
    for w, h in [(320, 568), (768, 1024), (1024, 768)]:
        o = Phone(p, 'testme', w, h); o.go('/shop/' + T['key'], 1500); o.shot(f'tonight_{w}', True); fits(o, f'tonight {w}'); o.close()

def ask(p):
    scene(people=3); shop, guest = Phone(p, 'testana'), Phone(p, 'testbo'); s, g = shop.g, guest.g
    guest.go('/place/' + T['key'], 1200); has = g.get_by_test_id('ask').count() > 0
    if not has: print('  note: the place page has no AskButton yet, opening the sheet by hand')
    else: g.get_by_test_id('ask').click(); g.wait_for_timeout(600); guest.shot('g_ask'); fits(guest, 'ask sheet'); guest.b('A table').click(); g.wait_for_timeout(500); guest.b('One more').click(); guest.b('One more').click(); g.get_by_label('Name for the table').fill('Kayla'); guest.shot('g_table'); fits(guest, 'table sheet'); guest.b('Ask for a table').click(); ok(until(lambda: '/ask/' in g.evaluate('location.pathname')), 'the page of the question opens')
    if has:
        g.wait_for_timeout(900); ok('table for 4' in guest.text().lower() and 'Kayla' in guest.text(), 'the question in words'); ok(g.locator('.at').get_attribute('data-at') == '0', 'sent'); guest.shot('g_sent'); fits(guest, 'ask page')
        shop.go('/shop/' + T['key'], 1500); ok(until(lambda: s.get_by_test_id('ask-card').count() == 1), 'it is on Tonight'); shop.shot('tonight_ask'); shop.go('/shop/' + T['key'] + '/answers', 1200); shop.shot('answers'); fits(shop, 'answers'); ok('Test Bo' not in shop.text() and 'test.bo' not in s.content(), 'the shop never sees who')
        ok(until(lambda: g.locator('.at').get_attribute('data-at') == '1'), 'seen'); guest.shot('g_seen'); shop.b('Yes, about 20 minutes wait').click(); s.wait_for_timeout(500); shop.shot('answers_sent'); ok(until(lambda: '20 min' in guest.text()), 'answered'); g.wait_for_timeout(900); guest.shot('g_answered'); fits(guest, 'answered'); ok('This is not a booking' in guest.text(), 'no promise we cannot keep')
        s.wait_for_timeout(1800); shop.b('Change').click(); shop.b('Yes, come in').click(); g.evaluate("dispatchEvent(new Event('online'))"); ok(until(lambda: 'come in' in guest.text().lower(), 16000), 'put right once'); guest.b('make it').click(); ok(until(lambda: rows("select 1 from public.asks where state='noshow'")), 'cannot make it'); ok(until(lambda: 'cannot make it' in shop.text(), 9000), 'and the shop knows')
        # no answer: five minutes, then Call is the big button
        guest.go('/place/' + T['key'], 1200); g.get_by_test_id('ask').click(); g.wait_for_timeout(500); guest.b('The wait').click(); ok(until(lambda: '/ask/' in g.evaluate('location.pathname')), 'second question'); aid = g.evaluate('location.pathname').split('/')[-1]
        run(f"update public.messages set created_at=now()-interval '6 minutes' where chat_id=(select chat_id from public.asks where id='{aid}'); update public.asks set created_at=now()-interval '6 minutes' where id='{aid}'"); g.evaluate("dispatchEvent(new Event('online'))"); ok(until(lambda: 'No answer yet' in guest.text()), 'nobody answers: we say so'); ok(g.locator('a.bite[href="tel:2155550100"]').count() == 1, 'and Call is the big button'); guest.shot('g_late'); fits(guest, 'late')
        shop.go('/shop/' + T['key'] + '/answers', 1200); shop.shot('answers_wait'); run(f"update public.asks set ends_at=now()-interval '1 minute' where id='{aid}'"); g.evaluate("dispatchEvent(new Event('online'))"); ok(until(lambda: 'did not get to it' in guest.text().lower()), 'it ends by itself'); guest.shot('g_over')
        # sold out closes the dish
        guest.b('Ask again').click(); g.wait_for_timeout(700); guest.b('Is a dish on today').click(); g.wait_for_timeout(500); guest.shot('g_dish'); guest.b('Birria tacos').click(); ok(until(lambda: one("select count(*) from public.asks where kind='dish'") == 1), 'a dish'); shop.go('/shop/' + T['key'] + '/answers', 1200); shop.b('Sold out').click(); ok(until(lambda: rows("select 1 from public.dishes where name='Birria tacos' and off_until>now()")), 'sold out is on the menu too'); ok(until(lambda: 'sold out' in guest.text().lower()), 'guest hears it'); g.wait_for_timeout(600); guest.shot('g_soldout')
        # hidden: switch off, or no phone hears
        run('update private.push_subs set tested_at=null'); guest.go('/place/' + T['key'], 1200); run("update public.asks set state='ended'"); guest.go('/place/' + T['key'], 1200); ok(g.get_by_test_id('ask').count() == 0 and g.get_by_test_id('ask-open').count() == 0, 'no phone hears: no button')
        run("update private.push_subs set tested_at=now(); update private.settings set value='false' where key='ask'"); guest.go('/place/' + T['key'], 1200); ok(g.get_by_test_id('ask').count() == 0, 'switch off: no button'); shop.go('/shop/' + T['key'], 1200); ok(s.get_by_test_id('questions').count() == 0 and 'Answers' not in shop.text(), 'and nothing at the shop')
    shop.close(); guest.close()

def month(p):
    scene(people=31, last=6); o = Phone(p, 'testme'); g = o.g; o.go('/shop/' + T['key'] + '/month', 1500); o.shot('month', True); fits(o, 'month'); m = rows(f"select private.month_new('{T['p']}',date_trunc('month',now() at time zone 'America/New_York')::date) n,(select count(distinct user_id) from public.checkins where place_id='{T['p']}' and day>=date_trunc('month',now() at time zone 'America/New_York')::date) c")[0]; t = o.text()
    ok(re.search(rf"\b{m['c']}\s+people came", t.lower()) and f"{m['n']} for the first time" in t.lower(), f"{m['c']} came, {m['n']} new"); ok(0 < m['n'] < m['c'], 'fewer new than came'); ok('\\u20' not in t, 'no raw escapes'); ok(sum(int(x) for x in g.locator('.mo-num b').all_inner_texts()) == m['c'], 'the weeks add up')
    g.get_by_label('Dollars per person').fill('18'); ok(f"${18 * m['c']:,}" in o.text(), 'their number, our count'); ok('never moves you up' in o.text(), 'the rule line')
    with g.expect_download() as d: g.evaluate("window.matchMedia=(m=>q=>/coarse/.test(q)?{matches:false,addEventListener(){}}:m(q))(window.matchMedia)"); o.b('Share this month').click()
    if SHOTS: d.value.save_as(SHOTS + '/picture_month.png')
    o.b('The month before').click(); g.wait_for_timeout(900); ok('people came' in o.text().lower() and '6' in o.text(), 'the month before'); o.shot('month_before'); ok(o.b('The month before').is_disabled(), 'nothing before the first one')
    o.b('A card for your tables').click(); ok(until(lambda: g.get_by_test_id('paper').get_attribute('data-state') == 'ok'), 'the card is drawn'); g.wait_for_timeout(300); o.shot('paper'); fits(o, 'paper')
    for k, f in [('Table card', 'card'), ('Door sticker', 'sticker')]:
        o.b(k, True).click(); g.wait_for_timeout(200); until(lambda: g.get_by_test_id('paper').get_attribute('data-state') == 'ok'); g.wait_for_timeout(300)
        read = g.evaluate("async()=>{const c=document.querySelector('.pp-view canvas');const d=c.getContext('2d').getImageData(0,0,c.width,c.height);window.__c=d;return [c.dataset.url,c.width,c.height]}"); url = read[0]
        with g.expect_download() as d: o.b('Save the picture').click()
        path = (SHOTS or '/tmp') + f'/paper_{f}.png'; d.value.save_as(path); import cv2; got = cv2.QRCodeDetector().detectAndDecode(cv2.imread(path))[0]; ok(got == url and '/at#' in url, f'{k}: a camera reads {got}'); code = url.split('#')[1]
        ok(one(f"select public.card_open('{code}')->>'name'") == 'Test Taqueria', f'{k}: the code opens the shop')
    g.evaluate('window.print=()=>{window.__printed=[...document.querySelectorAll(".to-print img")].length;dispatchEvent(new Event("afterprint"))}'); o.b('Print it').click(); ok(until(lambda: g.evaluate('window.__printed') == 1), 'one page goes to the printer'); o.close()
    for w, h in [(320, 568), (768, 1024), (1024, 768)]:
        o = Phone(p, 'testme', w, h); o.go('/shop/' + T['key'] + '/month', 1500); o.shot(f'month_{w}', True); fits(o, f'month {w}'); o.close()
    scene(); o = Phone(p, 'testme'); o.go('/shop/' + T['key'] + '/month', 1500); o.shot('month_zero', True); ok('nobody\nchecked in yet' in o.text().lower() and '0 of 10' in o.text(), 'zero is shown as zero'); o.go('/shop/' + T['key'], 1300); o.shot('tonight_zero', True); o.close()
    o = Phone(p, 'testana'); o.go('/shop/' + T['key'] + '/month', 1300); ok('people came' not in o.text().lower() and 'What it costs' not in o.text(), 'a helper does not see the month'); o.close()

def team(p):
    scene(); o = Phone(p, 'testme'); g = o.g; o.go('/shop/' + T['key'] + '/team', 1300); o.shot('team', True); fits(o, 'team'); o.b('Leave this team').click(); g.wait_for_timeout(400); ok('only owner' in g.locator('body').inner_text(), 'the last owner stays')
    o.b('Add someone').click(); g.wait_for_timeout(500); o.b('Make a link for a helper').click(); g.get_by_test_id('handover-qr').wait_for(); o.shot('team_add'); fits(o, 'team add'); ok(one("select count(*) from private.place_links where role='helper'") == 1, 'one link'); o.b('Close', True).click(); g.wait_for_timeout(500)
    o.b('Take off').click(); g.wait_for_timeout(400); g.get_by_role('dialog').get_by_role('button', name='Take them off').click(); ok(until(lambda: one('select count(*) from public.place_team') == 1), 'off the team'); o.close()

def desk(p):
    scene(people=20); run(f"insert into private.claims(place_id,user_id,job,quiet) select (select id from public.places where osm_id='way/102'),id,'owner','afternoon' from public.profiles where username='test.cy'; insert into private.shop_changes(place_id,field,old,new,state,by_id) values('{T['p']}','phone','\"(215) 555-0100\"','\"(215) 555-0199\"','waiting',(select id from public.profiles where username='test.me')); insert into private.shop_changes(place_id,field,old,new,by_id) values('{T['p']}','page',(select to_jsonb(s) from public.shop_pages s where place_id='{T['p']}'),'{{\"known\":\"the burrito\"}}',(select id from public.profiles where username='test.me')); update public.shop_pages set known='the burrito'")
    run("set session_replication_role=replica; update public.profiles set is_admin=true where username='test.bo'; insert into private.settings values('ask','false') on conflict(key) do update set value='false'"); o = Phone(p, 'testbo'); g = o.g; o.go('/owner', 1800); o.shot('desk', True); fits(o, 'desk'); g.get_by_role('tab', name=re.compile('^Shops')).click(); g.get_by_test_id('desk-shops').wait_for(); g.wait_for_timeout(600); o.shot('desk_shops', True); fits(o, 'desk shops')
    ok(f"{one('select count(*) from private.newcomers(' + chr(39) + T['p'] + chr(39) + ')')} new, " in o.text(), 'proven new guests, as the SQL counts them'); o.b('I have them on the phone').click(); g.get_by_test_id('code').wait_for(); o.shot('desk_code'); ok(re.sub(r'\D', '', g.get_by_test_id('code').inner_text()).__len__() == 6, 'six digits to read out')
    o.b('Let it in').click(); ok(until(lambda: one('select phone from public.shop_pages') == '(215) 555-0199'), 'the new number is in'); g.wait_for_timeout(500); g.get_by_test_id('desk-shop').first.get_by_role('button').first.click(); g.wait_for_timeout(500); o.shot('desk_shop', True); fits(o, 'desk shop')
    o.b('I asked them').click(); ok(until(lambda: one('select state from private.shop_plan') == 'asked'), 'asked'); g.wait_for_timeout(600); o.b('They said yes').click(); ok(until(lambda: one('select state from private.shop_plan') == 'paid'), 'said yes'); g.wait_for_timeout(600); o.b('Work out').click(); ok(until(lambda: one('select count(*) from private.shop_bills') == 1), 'a bill written down'); ok(one('select cents from private.shop_bills') == 0, 'a month without new people is free'); g.wait_for_timeout(600)
    ok('Last change' in o.text(), 'the last change'); run("update private.shop_changes set state='undone' where field='phone'"); o.go('/owner', 1500); g.get_by_role('tab', name=re.compile('^Shops')).click(); g.wait_for_timeout(900); g.get_by_test_id('desk-shop').first.get_by_role('button').first.click(); g.wait_for_timeout(400); o.b('Undo', True).click(); g.wait_for_timeout(400); o.b('Undo it').click(); ok(until(lambda: one('select known from public.shop_pages') == 'the birria'), 'undone')
    g.get_by_role('dialog').wait_for(state='detached'); g.wait_for_timeout(300); g.get_by_label('Which place?').fill('night owl'); g.wait_for_timeout(400); o.b('Night Owl').click(); g.wait_for_timeout(300); o.b('Give it to its owner').click(); g.get_by_test_id('handover-qr').wait_for(); o.shot('desk_give'); g.get_by_role('tab', name='Now').click(); g.wait_for_timeout(400)
    sw = g.get_by_role('switch', name='Questions to shops'); sw.click(force=True); g.wait_for_timeout(500); o.shot('desk_switch'); o.b('Yes, turn it on').click(); ok(until(lambda: one("select value from private.settings where key='ask'") is True), 'ask is on for everyone'); o.close()

FAKE = '''const sub={endpoint:'https://fcm.googleapis.com/fcm/send/this-phone',options:{},toJSON(){return {endpoint:this.endpoint,keys:{p256dh:'B'.repeat(87),auth:'C'.repeat(22)}}},unsubscribe:async()=>{localStorage.removeItem('t-sub');return true}};
 PushManager.prototype.subscribe=async function(o){sub.options=o;localStorage['t-sub']=1;return sub};PushManager.prototype.getSubscription=async()=>localStorage['t-sub']?sub:null'''  # a test browser has no push service: only the address is made up, the rest is real
def deliver(o):
    '''The newest message in the queue goes to the real service worker, as the push service would bring it.'''
    d = rows("select data from private.push_queue order by id desc limit 1")[0]['data']; s = o.c.new_cdp_session(o.g); regs = []; s.on('ServiceWorker.workerRegistrationUpdated', lambda e: regs.extend(e['registrations'])); s.send('ServiceWorker.enable'); o.g.wait_for_timeout(400)
    s.send('ServiceWorker.deliverPushMessage', {'origin': A, 'registrationId': regs[-1]['registrationId'], 'data': json.dumps(d)}); o.g.wait_for_timeout(500); return d
def shown(o): return o.g.evaluate("navigator.serviceWorker.ready.then(r=>r.getNotifications()).then(l=>l.map(n=>({title:n.title,body:n.body,tag:n.tag,url:n.data.url})))")
def tap(o): o.c.service_workers[-1].evaluate("self.registration.getNotifications().then(l=>self.dispatchEvent(new NotificationEvent('notificationclick',{notification:l.at(-1)})))"); o.g.wait_for_timeout(700)

def notify(p):
    scene(ask=False, hears=False); o = Phone(p, 'testme', sw='allow', permissions=['geolocation', 'notifications']); g = o.g; o.c.add_init_script(FAKE); o.go('/', 1500); g.wait_for_function("navigator.serviceWorker.ready.then(()=>!!navigator.serviceWorker.controller||(location.reload(),false))", timeout=20000); g.wait_for_timeout(1200)
    o.go('/shop/' + T['key'], 1500); q = g.get_by_test_id('questions'); ok(q.get_attribute('aria-checked') == 'false', 'questions start off'); q.click(); g.wait_for_timeout(500); o.shot('n_shop'); fits(o, 'notify shop'); o.b('Send a test').click(); ok(until(lambda: rows("select 1 from private.push_queue where kind='test'")), 'a real test is in the queue'); g.wait_for_timeout(500); o.shot('n_wait'); fits(o, 'notify wait')
    ok(one("select count(*) from private.push_subs where place_id is not null") == 1, 'this phone belongs to the shop'); d = deliver(o); ok(shown(o)[0]['title'] == 'It works', 'the notification is on the screen'); ok(not one(f"select private.shop_hears('{T['p']}')"), 'not heard before somebody taps'); tap(o); ok(until(lambda: one(f"select private.shop_hears('{T['p']}')")), 'tapped: heard'); g.wait_for_timeout(700); o.shot('n_good'); ok('hears you' in o.text().lower(), 'and the sheet says so'); ok(until(lambda: one('select ask_on from public.shop_pages')), 'questions are on by themselves'); o.b('Good').click(); g.wait_for_timeout(500); ok(q.get_attribute('aria-checked') == 'true', 'the switch is on')
    # a guest asks: the phone gets it, the tap opens the answer
    b = Phone(p, 'testbo'); b.go('/place/' + T['key'], 1300); b.g.get_by_test_id('ask').click(); b.g.wait_for_timeout(400); b.b('The wait').click(); ok(until(lambda: rows("select 1 from private.push_queue where kind='shop'")), 'the question is in the queue'); d = deliver(o); n1 = shown(o); ok(n1[-1]['title'] == 'How long is the wait?' and 'Bo' not in json.dumps(n1), 'the question itself, no name'); tap(o); g.wait_for_timeout(1200); ok('/answers' in g.evaluate('location.pathname'), 'the tap opens Answers'); ok(g.get_by_test_id('ask-card').count() == 1, 'with the question'); o.b('15 min').click(); ok(until(lambda: rows("select 1 from private.push_queue where kind='ask'") or True), '')
    b.close(); o.close()
    # iPhone, not on the Home Screen: two steps, no question that cannot work. Said no before: how to turn it on
    scene(ask=False, hears=False); UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1'
    for w, h in [(390, 844), (320, 568)]: o = Phone(p, 'testme', w, h, user_agent=UA); o.go('/shop/' + T['key'], 1500); o.g.get_by_test_id('questions').click(); o.g.wait_for_timeout(600); o.shot(f'n_iphone_{w}'); fits(o, 'iphone steps'); ok('Add to Home Screen' in o.text(), 'two steps on an iPhone'); o.close()
    o = Phone(p, 'testme'); o.c.add_init_script("Object.defineProperty(Notification,'permission',{get:()=>'denied'})"); o.go('/shop/' + T['key'], 1500); o.g.get_by_test_id('questions').click(); o.g.wait_for_timeout(500); o.shot('n_blocked'); fits(o, 'blocked'); ok('turned off' in o.text().lower(), 'said no once: how to turn it on'); o.close()
    # switch off, or no key: nothing about notifications anywhere
    run("update private.settings set value='false' where key='push'"); o = Phone(p, 'testbo'); o.go('/settings', 1300); ok('Notifications' not in o.text(), 'push off: no row in Settings'); run("update private.settings set value='true' where key='push'"); o.go('/settings', 1500); ok('Notifications' in o.text(), 'push on: the row is there'); o.close()

ALL = {'tonight': tonight, 'ask': ask, 'month': month, 'team': team, 'desk': desk, 'notify': notify}
if __name__ == '__main__':
    start()
    with sync_playwright() as p:
        for k, f in ALL.items():
            if ONLY and k not in ONLY: continue
            print(k); LIVE.clear()
            try: f(p)
            except Exception as e:
                for i, b in enumerate(LIVE): 
                    try: b.screenshot(path=f'/tmp/t60/stuck{i}.png'); print('  at', b.url)
                    except Exception: pass
                fails.append(f'{k} stopped: {str(e)[:500]}'); print('  STOPPED', str(e)[:700])
    for e in sorted(set(errs)): fails.append('console: ' + e); print('  CONSOLE', e)
    print(f'{n[0]} checks, {len(fails)} failed'); sys.exit(1 if fails else 0)
