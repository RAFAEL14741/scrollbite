#!/usr/bin/env python3
"""TAPS: a robot that walks the whole app and taps everything. Run it before every release (under 8 minutes, 0 findings expected):

  /home/claude/wk/up.sh 5720 . && SB_PORT=5720 flock -o /tmp/browser.lock python3 test/taps.py       servers that are up already are used, else it builds and starts them
  --deep                 every address for everybody, three steps deep, all sizes (about half an hour: use --only and --part to cut it in pieces)
  --only=guest,member,tester,shop,look,hard,cold,gate     one part (each is a short run). Default: all of them
  --size=390x844         the phone the tapping parts use (320x568, 820x1180 or 1280x800 with a mouse)
  --webkit               the same walk in WebKit (Safari's family):  xvfb-run -a -s "-screen 0 1400x1000x24" python3 test/taps.py --webkit --only=guest
  --at=/discover,/map    only these addresses   --part=0:9  only these of the whole list   --hard=guest,edge,rest  --cold=0123  pieces of those parts
  --all                  print every screen, and what is off with the reason it is allowed      --out=/tmp/taps   pictures + findings.json

What it does. guest/member/tester/shop: opens every address, scrolls each thing that looks tappable to the middle, asks elementFromPoint at five points whether
a finger reaches it, asks whether it shows the press, taps it and waits up to 700 ms for an answer: page, sheet, text, state, share, focus. What a tap opens (a sheet, a
next step, a new page) is walked the same way. What a guest tapped without being asked to join is not tapped again as a member. look: only looks, at the small phone (--deep: tablet
and desktop too). hard: a quick double tap, Back as soon as it is in its place, a tap right after a sheet closes, a tap right after a scroll, rest.js slow or gone. cold: every address
opened from outside, unknown ids, no connection: always a way on. gate: a guest taps something for members, takes Try it, and the thing they tapped happens.
Findings go to the screen with a picture each. OK = the few that stay, each with its reason. Exit code 1 when anything else is found."""
import json, os, re, subprocess, sys, time, atexit, urllib.request
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(ROOT); sys.path.insert(0, ROOT + '/test'); os.environ.setdefault('SB_PORT', '5720'); os.environ.setdefault('SB_TEMPLATE', 'fixall')
import shop_scene as S
P = int(os.environ['SB_PORT']); F, A = f'http://localhost:{P}', f'http://localhost:{P + 1}'; JS = open('test/taps.js').read()
opt = {a.split('=', 1)[0]: (a.split('=', 1) + ['1'])[1] for a in sys.argv[1:]}; ONLY = opt.get('--only', 'guest,member,tester,shop,look,hard,cold,gate').split(','); OUT = opt.get('--out', '/tmp/taps'); W0, H0 = map(int, opt.get('--size', '390x844').split('x')); KIT = '--webkit' in opt; DEEP = '--deep' in opt
os.makedirs(OUT, exist_ok=True); HOME = {'latitude': 40.0362, 'longitude': -75.0465, 'accuracy': 15}; found, counts, T0 = [], {'taps': 0, 'looked': 0, 'screens': 0}, time.time()
# What stays, and why: (part of the finding, reason)
OK = [('Change: Your photo', 'the sign with the name lies on the photo, it has its own pencil'), ('on the map:', 'in the editor: the box for phone and links lies over a corner of the map picture'), ('in nudge', 'the one question after a visit lies over the page until it is answered, swiped away or told Not now'), ('OpenStreetMap', 'the map credit is a line of text'), ('div.bars', 'the line to scrub a clip: a picture of the time, a finger drags it'), ('pp-clock', 'the clock of the phone lies over it: that is what the tap opens'), ('Another time', 'opens the clock of the phone'), ('edge-back', 'the strip for swiping back hands a tap on, see hard')]
LAST = re.compile(r'sign out|delete|block|leave|call it off|take it (down|back)|remove|end the|hide|yes, |make a real|start fresh|close the trip|close early|sold out|closed', re.I) # what ends something is tapped last, the server is made new after it

def up(u):
    try: urllib.request.urlopen(u, timeout=3); return True
    except Exception: return False
def servers():
    env = {**os.environ, 'VITE_SB_URL': F, 'VITE_OVERPASS': f'{F}/overpass-down,{F}/overpass', 'VITE_TILES': F + '/tiles-down', 'VITE_MAP_STYLE': F + '/style', 'VITE_ROUTER': F}
    if up(F + '/__log') and up(A + '/'): return
    subprocess.run(['npx', 'vite', 'build', '--mode', 'fake', '--logLevel', 'error'], check=True, env=env)
    a = subprocess.Popen(['node', 'test/real-server.mjs', str(P)], stdout=subprocess.DEVNULL); b = subprocess.Popen(['npx', 'vite', 'preview', '--outDir', 'dist-fake', '--port', str(P + 1), '--strictPort'], stdout=subprocess.DEVNULL, start_new_session=True); atexit.register(lambda: (a.terminate(), os.killpg(b.pid, 15)))
    for _ in range(100):
        if up(F + '/__log') and up(A + '/'): return
        time.sleep(.2)
    sys.exit('servers did not start')

X = {} # ids of the scene
def scene():
    """One evening with everything in it: a shop run by test.me, friends, a chat, a vote, a table card, a question."""
    X['shop'] = S.scene(only=['pizza'], demo=True, flags={'chat': True, 'ask': True})['pizza']; ID = lambda u: f"(select id from public.profiles where username='{u}')"; PL = lambda o: f"(select id from public.places where osm_id='{o}')"
    S.run(f"""update public.profiles set created_at=now()-interval '20 days'; update public.shop_pages set ask_on=true;
      insert into public.follows(follower,followee) values({ID('test.ana')},{ID('test.me')}),({ID('test.me')},{ID('test.ana')}),({ID('test.ana')},{ID('test.bo')}),({ID('test.bo')},{ID('test.ana')}) on conflict do nothing;
      insert into public.checkins(user_id,place_id,near,counts,created_at,day) values({ID('test.ana')},{PL('node/101')},50,true,now()-interval '10 minutes',(now() at time zone 'America/New_York')::date) on conflict do nothing;
      insert into private.place_cards(id,place_id,label) values('abc234',{PL('node/101')},'Table 4');
      insert into private.place_links(place_id,role,token_hash) values({PL('node/104')},'owner',private.sha('tok-abc-123456789'));
      insert into private.plans(token,host,eat_at,closes_at) select 'tok-abcdefghijklmnopqrst4',id,now()+interval '4 hours',now()+interval '3 hours' from public.profiles where username='test.ana';
      insert into private.plan_options(plan_id,place_id,pos,meters) select p.id,a.id,row_number() over (order by a.osm_id),100 from private.plans p, (select * from public.places where osm_id in ('node/101','node/104','node/9001')) a;""")
    def rpc(who, fn, b): return json.loads(S.post('/rest/v1/rpc/' + fn, b, {'authorization': 'Bearer ' + S.token(who), 'apikey': 'x'}) or b'null')
    bo = S.sql(f"select {ID('test.bo')} id")[0]['id']; X['chat'] = rpc('testana', 'chat_open', {'p_friend': bo})['chat']; rpc('testbo', 'chat_say', {'p_chat': X['chat'], 'p_id': '11111111-1111-4111-8111-111111111111', 'p_ready': 'tonight'})
    X['names'] = [r['n'] for r in S.sql("select name n from public.places union select name from public.profiles union select username from public.profiles union select split_part(name,' ',1) from public.profiles union select dish from public.clips where dish is not null union select name from public.dishes union select cuisine from public.places")] + re.findall(r"(?:name|dish|title): ['\"]([^'\"]+)", open('src/demo/data.js').read()) + ['Practice Jawn', 'Mayfair']
SEEDS = {
    'guest': lambda: ['/', '/discover', '/map', '/friends', '/you', '/saved', '/pick', '/checkin', '/place/node-101', '/place/node-9001', '/place/node-9001/menu', '/go/node-101', '/place/demo-pizza', '/go/demo-pizza', '/u/test.ana', '/create', '/settings', '/settings/eating', '/settings/help', '/join', '/signin', '/about', '/terms', '/privacy', '/help/remove', '/t#tok-abcdefghijklmnopqrst4', '/at#abc234', '/run#tok-abc-123456789', '/try', '/owner', '/nothing'],
    'member': lambda: ['/', '/discover', '/friends', '/you', '/saved', '/checkin', '/place/node-101', '/place/node-9001', '/go/node-101', '/go/demo-pizza', '/create/node-101', '/checkin/done/node-101', '/create', '/chat', '/chat/CHAT', '/u/test.bo', '/u/test.ana', '/edit', '/settings', '/settings/eating', '/settings/privacy', '/settings/blocked', '/settings/help', '/settings/delete', '/t#tok-abcdefghijklmnopqrst4', '/at#abc234'],
    'tester': lambda: ['/try', '/you', '/friends', '/settings', '/settings/privacy', '/go/demo-pizza', '/create/demo-pizza', '/checkin/done/demo-pizza', '/chat/practice', '/shop/practice', '/shop/practice/page', '/shop/practice/menu', '/shop/practice/month', '/shop/practice/more'],
    'shop': lambda: ['/you', '/shop/node-9001', '/shop/node-9001/page', '/shop/node-9001/menu', '/shop/node-9001/month', '/shop/node-9001/answers', '/shop/node-9001/team', '/shop/node-9001/cards', '/shop/node-9001/more', '/run#tok-abc-123456789'],
}
pat = lambda p: re.sub(r'/(node-\d+|demo-[a-z0-9-]+|[0-9a-f]{8}-[0-9a-f-]+)', lambda m: '/demo' if m[1].startswith('demo') else '/*', re.sub(r'#.*', '', re.sub(r'^/u/.*', '/u/*', p)))
WHO = {'guest': None, 'member': 'testana', 'shop': 'testme'}; KEPT = {}

class Page:
    """Chromium (touch below 768, a mouse above) or WebKit behind the same few words."""
    def __init__(s, role, w=W0, h=H0, motion='reduce', geo=HOME, front='old'):
        s.role, s.w, s.h, s.touch, s.errs, s.net, s.loads = role, w, h, w < 768, [], 0, 0; s.store = {'sb-phone-v1': '{"duelled":true,"swiped":true,"filmed":true,"loc":true}'} if front == 'old' else {}
        if KIT:
            sys.path.insert(0, '/home/claude/wk'); from wk import WK
            s.k = WK(w, h); s.k.go(A + '/privacy', 1); keep = {**s.store, **auth(role)}; s.k.js('for(const k in arguments[0])localStorage[k]=arguments[0][k]', keep); return
        s.k = None; s.c = BR.new_context(viewport={'width': w, 'height': h}, has_touch=s.touch, is_mobile=s.touch, reduced_motion=motion, service_workers='block', geolocation=geo, permissions=['geolocation'] if geo else [])
        s.c.set_default_timeout(6000); s.c.add_init_script(f"window.__twice=1;window.__names={json.dumps(X['names'])};" + JS); keep = {**s.store, **(auth(role) if role else {})}
        s.c.add_init_script(f"try{{if(!sessionStorage.__in&&location.protocol[0]==='h'){{sessionStorage.__in=1;const k={json.dumps(keep)};for(const i in k)localStorage[i]??=k[i]}}}}catch{{}}")
        s.g = s.c.new_page(); s.cdp = s.c.new_cdp_session(s.g); s.g.on('console', lambda m: m.type == 'error' and not re.search('Failed to load|ERR_|net::|Service Worker', m.text) and s.errs.append(m.text[:240])); s.g.on('pageerror', lambda e: s.errs.append('PAGEERROR ' + str(e)[:240]))
        s.g.on('request', lambda r: setattr(s, 'net', s.net + (r.method != 'OPTIONS' and '/rest/' in r.url))); s.g.on('domcontentloaded', lambda *_: setattr(s, 'loads', s.loads + 1)); s.g.on('dialog', lambda d: d.dismiss())
    def js(s, code, *a):
        if s.k: return s.k.js('return (' + code + ')(...arguments)', *a)
        return s.g.evaluate('a=>(' + code + ')(...a)', list(a))
    def nap(s, ms): time.sleep(ms / 1000) if s.k else s.g.wait_for_timeout(ms)
    def go(s, path):
        path = path.replace('CHAT', X['chat']); url = A + path + ('' if '#' in path else '#now=18:30')
        if s.k: s.k.go('about:blank', .05); s.k.go(url, .3); s.k.js('return innerWidth') == s.w or s.k.size(s.w, s.h); s.k.js(f"window.__names=arguments[0];{JS}", X['names'])
        else: s.g.goto('about:blank'); s.g.goto(url, wait_until='commit')
        s.ready()
    def ready(s, ms=5000):
        t0, was, at, same = time.time(), None, None, 0
        while time.time() - t0 < ms / 1000:
            try: st = s.js("()=>window.__T?[__T.state().sk,__T.names().join('|'),__T.spots()]:[true,'','']")
            except Exception: st = [True, '', '']
            still = st[2] == at or time.time() - t0 > 1.2 # what moves for ever (a map) is not waited for
            same = same + 1 if not st[0] and st[1] and st[1] == was and still else 0; was, at = st[1:]
            if same >= (2 if DEEP or KIT else 1): return True
            s.nap(30)
        return False
    def down(s, x, y): s.cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y}]}) if s.touch else (s.g.mouse.move(x, y), s.g.mouse.down())
    def lift(s): s.cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}) if s.touch else s.g.mouse.up()
    def press(s, l):
        """Do they look different while a finger is on them? The style engine is asked for all of them at once: Chromium shows :active late inside a scroller."""
        if s.k: return {}
        ids, out = [], {}; call = lambda o, f: s.cdp.send('Runtime.callFunctionOn', {'objectId': o, 'functionDeclaration': f, 'returnByValue': True})['result'].get('value')
        try: s.cdp.send('DOM.getDocument', {'depth': 0}); s.cdp.send('CSS.enable')
        except Exception: return out
        for e in l:
            try: o = s.cdp.send('Runtime.evaluate', {'expression': f"__T.find({json.dumps(e['key'])},{e['nth']})"})['result']['objectId']; call(o, 'function(){this.__l=__T.looks(this)}'); ids.append((e['key'], o, s.cdp.send('DOM.requestNode', {'objectId': o})['nodeId']))
            except Exception: pass
        put = lambda v: [s.cdp.send('CSS.forcePseudoState', {'nodeId': n, 'forcedPseudoClasses': v}) for _, _, n in ids]
        try:
            put(['active']); s.g.wait_for_timeout(90)
            for k, o, _ in ids: out[k] = call(o, 'function(){return __T.looks(this)!==this.__l}')
            put([])
        except Exception: pass
        return out
    def tap(s, x, y, hold=30):
        if s.k: s.k.path([(x, y), (x, y)], hold, 'touch' if s.touch else 'mouse'); return
        s.down(x, y); s.g.wait_for_timeout(hold); s.lift()
    def key(s, k):
        if s.k: s.k.js("(document.activeElement||document.body).dispatchEvent(new KeyboardEvent('keydown',{key:arguments[0],bubbles:true}))", k)
        else: s.g.keyboard.press(k)
    def pic(s, f): s.k.shot(f) if s.k else s.g.screenshot(path=f)
    def close(s): s.k.quit() if s.k else s.c.close()
def auth(role):
    """What this phone keeps of somebody who is signed in."""
    if role not in WHO and role != 'tester' or role == 'guest': return {}
    if role in KEPT: return KEPT[role]
    c = BR.new_context(viewport={'width': 390, 'height': 844}, reduced_motion='reduce', service_workers='block'); g = c.new_page(); g.set_default_timeout(9000)
    if role == 'tester': g.goto(A + '/?invite=TEST-CODE'); g.get_by_test_id('front').get_by_role('button', name='Try it', exact=True).click(); g.get_by_test_id('try').wait_for(); g.wait_for_timeout(500)
    else: g.goto(A + '/signin'); g.get_by_label('Email').fill(WHO[role] + '@example.com'); g.locator('input[name=password]').fill('password1'); g.locator('button[type=submit]').click(); g.wait_for_function("!/signin/.test(location.pathname)"); g.wait_for_timeout(400)
    l = g.evaluate("Object.fromEntries(Object.keys(localStorage).map(k=>[k,localStorage[k]]))"); c.close(); KEPT[role] = {k: v for k, v in l.items() if k not in ('sb-phone-v1',)}; KEPT[role]['sb-phone-v1'] = json.dumps({**json.loads(l.get('sb-phone-v1', '{}')), 'front': 'seen', 'duelled': True, 'swiped': True, 'filmed': True, 'loc': True, 'bornAsk': 'x'}); return KEPT[role]

def find(pg, kind, where, what, e=None):
    text = f'{where}: {what}'; why = kind == 'RELOAD' and 'rest.js gone' in text and 'an old copy of the app whose files left the server: it starts over once, on the same card (later.jsx)' or kind in ('COVERED', 'PARTLY', 'SMALL', 'DEAD', 'SLOW', 'NOPRESS', 'NONAME') and next((r for k, r in OK if k in text), None) or None; n = len(found); f = f'{OUT}/{n:03d}_{kind}.png'
    if any(x['kind'] == kind and x['what'] == what and x['key'] == (e or {}).get('key') for x in found): return
    try: e and pg.js('(k,n)=>__T.mark(k,n)', e['key'], e['nth']); pg.pic(f); e and pg.js('()=>__T.unmark()')
    except Exception: f = ''
    found.append({'kind': kind, 'where': where, 'what': what, 'key': (e or {}).get('key'), 'pic': f, 'ok': why}); (not why or '--all' in opt) and print(f"  {'ok ' if why else ''}{kind:8} {text}{'  (' + why + ')' if why else ''}  {f}", flush=True)
def look(pg, where, l, touch=True):
    """The still picture: covered, too small, off without looking off."""
    counts['screens'] += 1
    for e in l:
        counts['looked'] += 1; name = f"{e['label'] or e['tag'] + ' without a name'!r}"; h = e['hits']; bad = [x for x in h if x]
        if not e['label'] and not e['plain']: find(pg, 'NONAME', where, f"{e['key'].split('|')[1][:80]}", e) if not e['inline'] else None
        if h[0] and len(bad) == 5: find(pg, 'COVERED', where, f"{name} by {h[0]}", e)
        elif len(bad) >= 2 or h[0]: find(pg, 'PARTLY', where, f"{name} by {bad[0]} ({len(bad)} of 5 points)", e)
        if touch and not e['inline'] and (e['w'] < 43.5 or e['h'] < 43.5): find(pg, 'SMALL', where, f"{name} {e['w']}x{e['h']} {e['key'].split('|')[1].split('<')[0]}", e)
        if e['off'] and not e['dim']: find(pg, 'OFFLOOK', where, f"{name} is off and does not look it", e)
TYPE = [('email', 'who@example.com'), ('password', 'password1'), ('username', 'some.one'), ('search', 'pizza'), ('street', 'Levick St'), ('phone', '2155550100'), ('price', '9')]
def judge(pg, where, e, r, net):
    if e['off'] or r.get('file') is not None: return # off says why beside it (see the pictures)
    n = f"{e['label'] or e['key'].split('|')[1][:60]!r}"
    if not r['click'] and not r['typed'] and e['type'] != 'range': find(pg, 'NOCLICK', where, f'{n}: the tap never arrived'); return
    if not r['ok']:
        if e['on']: return # the tab you are on, the choice already made
        find(pg, 'DEAD' if not net else 'SILENT', where, f"{n}: nothing to see within 700 ms{' (it asked the server)' if net else ''}"); return
    if e['off']: return
    if r['press'] is False and e['tag'] != 'input' and e['tag'] != 'textarea' and e['type'] not in ('text', 'search', 'email'): find(pg, 'NOPRESS', where, f'{n}: nothing shows that it is pressed')
    if r['first'] and r['first'] > 250 and not e['on']: find(pg, 'SLOW', where, f"{n}: first answer after {r['first']} ms")
    for k in ('share', 'copy', 'paste', 'file'):
        if (r.get(k) or 0) > 60: find(pg, 'LATE', where, f'{n}: {k} {r[k]} ms after the tap, Safari may refuse')

BOTH = set() # what did not ask a guest to join does the same for everybody: tapped once, in the first walk
SHORT = {'member': ['/', '/friends', '/you', '/checkin', '/place/node-101', '/create/node-101', '/chat', '/chat/CHAT', '/u/test.bo', '/edit', '/settings', '/settings/privacy', '/settings/delete'], 'tester': ['/try', '/settings', '/create/demo-pizza', '/checkin/done/demo-pizza', '/chat/practice'], 'shop': ['/you', '/shop/node-9001', '/shop/node-9001/page', '/shop/node-9001/menu', '/shop/node-9001/month', '/shop/node-9001/answers', '/shop/node-9001/team', '/shop/node-9001/more']}
LIST = lambda role: SHORT.get(role) or SEEDS[role]() if not DEEP and '--part' not in opt else SEEDS[role]()
def walk(role):
    scene(); KEPT.clear(); pg = Page(role); done, todo, know = set(), [(p, []) for p in (opt['--at'].split(',') if '--at' in opt else LIST(role)[slice(*map(int, opt['--part'].split(':'))) if '--part' in opt else slice(None)])], set(); seen = {pat(p) for p, _ in todo} | ({pat(p) for p in SEEDS[role]()} if '--at' not in opt else set()); dirty = False
    def tap(e, press=None):
        p = press; 'sb-pin' in e['key'] and pg.nap(450) # the map still moves to the pin before this one
        xy = pg.js('(k,n)=>__T.arm(k,n)', e['key'], e['nth'])
        if not xy or ('sb-pin' in e['key'] and not (0 < xy[0] < pg.w and 0 < xy[1] < pg.h)): return None # the map took that pin away with it
        net = pg.net; pg.tap(*xy); end = time.time() + .7
        while time.time() < end:
            try: r = pg.js('()=>__T.done()')
            except Exception: pg.ready(); return {'gone': 1, 'net': 0, 'ok': 1, 'click': 1}
            if r: break
            pg.nap(20)
        pg.nap(50 if not KIT else 500)
        try: r = pg.js('()=>__T.done(true)') or {'gone': 1, 'ok': 1, 'click': 1}
        except Exception: r = {'gone': 1, 'ok': 1, 'click': 1}
        r['net'] = pg.net - net; r['press'] = p; return r
    finger = lambda: pg.js("()=>location.pathname+'|'+(document.querySelector('[role=dialog]')?1:0)+'|'+__T.names().filter(x=>!x.startsWith('toast')).join('|')")
    def reach(path, steps):
        pg.go(path)
        for k in steps:
            if k[0] == 'type': fill(k[1])
            else: tap(k[1])
            pg.ready(2500)
    def fill(e):
        v = next((v for k, v in TYPE if k in (e['label'] + e['key']).lower()), 'Good food'); xy = pg.js('(k,n)=>__T.arm(k,n)', e['key'], e['nth']); pg.js('()=>__T.done(true)'); pg.tap(*xy) if xy else None; pg.nap(60)
        if not KIT: pg.g.keyboard.insert_text(v); pg.nap(250)
    while todo:
        path, steps, *more = todo.pop(0)
        if more and all(k in done for k in more[0]): continue
        w = f"{role} {pat(path)}{''.join(' > ' + s[1]['label'][:24] for s in steps)}"; t = time.time()
        for again in (0, 1):
            try: reach(path, steps); break
            except Exception as x:
                pg.close(); pg = Page(role)
                if again: print('  could not reach', w, str(x)[:120])
        else: continue
        st = pg.js('()=>__T.state()'); st['dialog'] = re.sub('^join to.*', 'join', st['dialog']); sid = f"{role[:5]}|{pat(st['path'])}|{st['dialog']}"
        if st['frozen']: find(pg, 'FROZEN', w, 'nothing on this screen can be tapped'); continue
        l = pg.js('()=>__T.list(true)'); new = [e for e in l if e['key'] not in know and (e['where'], st['dialog'], e['key']) not in done]; look(pg, w, new)
        if not DEEP: new = [e for e in new if (pat(st['path']), st['dialog'], e['key']) not in BOTH]
        base = finger(); back0 = {e['key'] for e in l}; new = [e for e in new if e['nth'] == 1 and not (e['where'] == 'bar' and ('bar', e['key']) in done)]; new.sort(key=lambda e: bool(LAST.search(e['label'])))
        if any('*' in e['key'].split('|')[2] for e in new): # rows of the same kind: the first two stand for all
            kinds, keep = {}, []
            for e in new:
                k = e['key'].split('|'); g = (k[1], k[2] if '*' not in k[2] else k[2][:6]); kinds[g] = kinds.get(g, 0) + 1; keep += [e] if kinds[g] < (3 if DEEP else 2) else []
            new = keep
        look_ = pg.press(new)
        for e in new:
            done.add((e['where'], st['dialog'], e['key'])); e['where'] == 'bar' and done.add(('bar', e['key']))
            try:
                if finger() != base:
                    reach(path, steps)
                    if finger() != base: base = finger()
                loads = pg.loads; i0 = pg.js('()=>history.state?.i||0'); r = tap(e, look_.get(e['key']))
                if not r: continue
                counts['taps'] += 1
                if r.get('gone') and pg.loads > loads: find(pg, 'RELOAD', w, f"{e['label']!r}: the whole page loads again")
                elif not r.get('gone'): judge(pg, w, e, r, r['net'])
                if pg.errs: find(pg, 'ERROR', w, f"{e['label']!r}: {pg.errs.pop(0)}"); pg.errs.clear()
                pg.ready(1500); now = pg.js('()=>__T.state()'); p2 = now['path']
                if now['frozen']: pg.nap(900); now = pg.js('()=>__T.state()'); now['frozen'] and find(pg, 'FROZEN', w, f"{e['label']!r}: after it nothing can be tapped")
                if not re.match('join', now['dialog']) and p2 not in ('/join', '/signin'): BOTH.add((pat(st['path']), st['dialog'], e['key']))
                if now['page'] and now['page'] != p2 and not now['dialog']: pg.nap(500); now = pg.js('()=>__T.state()'); now['page'] and now['page'] != now['path'] and find(pg, 'ADDRESS', w, f"{e['label']!r}: the screen is {now['page']}, the address says {now['path']}") # the next Back would go wrong
                if re.search(r'nothing here(?! yet)|nothing (on|at) this|is gone', now['text'][:300], re.I) and p2 != st['path'] and 'nothing' not in w: find(pg, 'DEADEND', w, f"{e['label']!r} leads to {p2}: {now['text'][:80]!r}")
                if r.get('typed') and e['tag'] in ('input', 'textarea') and e['type'] not in ('checkbox', 'radio', 'range', 'time') and len(steps) < (3 if DEEP else 1) and not KIT: # with words in it other buttons wake up
                    fill(e); l2 = pg.js('()=>__T.list()')
                    ks = [(x['where'], st['dialog'], x['key']) for x in l2 if x['key'] not in back0]
                    if any(k not in done for k in ks): todo.append((path, steps + [('type', e)], ks))
                elif p2 != st['path'] and pat(p2) not in seen and not now['dialog']: seen.add(pat(p2)); todo.append((p2, []))
                elif (p2 == st['path'] or now['dialog']) and len(steps) < (4 if DEEP else 1):
                    l2 = [x for x in pg.js('()=>__T.list()') if x['where'] not in ('bar', 'toast')]
                    ks = [(x['where'], now['dialog'], x['key']) for x in l2 if x['key'] not in back0]
                    if any(k not in done for k in ks) and (sid, now['dialog'], e['key']) not in seen: seen.add((sid, now['dialog'], e['key'])); todo.insert(0, (path, steps + [('tap', e)], ks))
                if LAST.search(e['label']) and r['net']: dirty = True; scene(); KEPT.clear(); pg.close(); pg = Page(role); reach(path, steps)
                elif not KIT:
                    if now['dialog'] and not st['dialog']: pg.key('Escape'); pg.nap(60)
                    elif p2 != st['path'] and not steps and pg.js('()=>history.state?.i||0') > i0: pg.js('()=>history.back()'); pg.ready(1200)
            except Exception as x: print('   ', w, e['label'], type(x).__name__, str(x)[:160].replace('\n', ' ')); pg.close(); pg = Page(role); reach(path, steps); base = finger()
        '--all' in opt and print(f"  {w}: {len(l)} things, {len(new)} tapped, {time.time() - t:.1f} s", flush=True)
    pg.close()

def looks():
    """Every address and its sheets at the other sizes: only looked at, not tapped."""
    scene(); KEPT.clear()
    for w, h in ((320, 568), (820, 1180), (1280, 800))[:9 if DEEP or '--look' in opt else 1]:
        for role in ('guest', 'member', 'shop'):
            pg = Page(role, w, h)
            for path in SEEDS[role]():
                if role == 'member' and path in SEEDS['guest']() and path not in ('/you', '/friends', '/'): continue
                pg.go(path); look(pg, f'{w}x{h} {role} {pat(path)}', pg.js('()=>__T.list(true)'), pg.touch)
            pg.close()
def near(pg, want):
    l = pg.js('()=>__T.list()'); return next((e for e in l if re.match(want, e['label'], re.I) and not e['off']), None)
def point(pg, e): xy = pg.js('(k,n)=>{const e=__T.find(k,n);return e&&__T.at(e)}', e['key'], e['nth']); return xy
def quick(b=None):
    """People are faster than the screen: twice, too early, right after."""
    scene(); KEPT.clear(); where = lambda pg: (lambda st: (st['path'], st['dialog']))(pg.js('()=>__T.state()'))
    ONE = opt.get('--hard', 'guest,member,shop,edge,rest' if DEEP else 'guest,edge,rest').split(','); PLACES = {'guest': [('/', ['Show the map', 'Pick', 'Go there|See ', 'Share', 'Like', 'Save', 'Comments', 'Try it', 'Discover', 'You']), ('/discover', ['Show the map|.*map', 'Go there', 'Save', 'Near|Mayfair']), ('/you', ['Settings', 'Join']), ('/settings', ['Join', 'Help', 'Eating']), ('/place/node-101', ['Go there', 'Save', 'Check in', 'Send|Share', 'Clip', 'Rate'])],
        'member': [('/friends', ['Add', 'Messages|Chats', 'Open']), ('/you', ['Settings']), ('/settings', ['Privacy', 'Edit', 'Help', 'Check me in']), ('/go/node-101', ['Start|Go|I.m on|Open in', 'Later|Not now']), ('/place/node-9001', ['Rate', 'Ask', 'Menu|See the menu', 'Post'])], 'shop': [('/shop/node-9001', ['Close|Closing', 'Menu', 'Page', 'Month', 'More|Doors'])]}
    for role, l in PLACES.items():
        if role not in ONE: continue
        pg = Page(role, motion='no-preference')
        for path, words in l if DEEP else l[:1] + l[4:]: # short: Watch and a place
            for w in words:
                pg.go(path); pg.nap(500); e = near(pg, w)
                if not e: continue
                n, a = f"{role} {pat(path)} {e['label']!r}", where(pg); xy = pg.js('(k,n)=>__T.arm(k,n)', e['key'], e['nth']); pg.js('()=>__T.done(true)'); pg.nap(60); xy = point(pg, e) or xy; pg.tap(*xy); counts['taps'] += 1; pg.nap(700); pg.ready(2500); one = where(pg)
                if one == a: continue
                out = near(pg, '(Back|Close)( |$)'); rest = out and point(pg, out)
                if one[0] != a[0]: pg.js('()=>history.back()'); pg.nap(650); home = where(pg)
                # twice, 60 ms apart
                pg.go(path); pg.nap(400); e = near(pg, w) or e; pg.js('(k,n)=>__T.arm(k,n)', e['key'], e['nth']); pg.js('()=>__T.done(true)'); pg.nap(60); xy = point(pg, e) or xy; pg.tap(*xy, 25); pg.nap(60); pg.tap(*xy, 25); pg.nap(900); pg.ready(2500); two = where(pg)
                if two != one: find(pg, 'DOUBLE', n, f'one tap: {one}, two quick taps: {two}')
                elif one[0] != a[0]:
                    pg.js('()=>history.back()'); pg.nap(650); b = where(pg)
                    if b[0] != home[0]: find(pg, 'DOUBLE', n, f'after two quick taps one Back goes to {b}, not to {home}')
                if not out or role == 'shop': continue # its Back leaves the whole shop
                # Back or Close while it still moves
                pg.go(path); pg.nap(400); e = near(pg, w) or e; pg.js('(k,n)=>__T.arm(k,n)', e['key'], e['nth']); pg.js('()=>__T.done(true)'); pg.nap(60); xy = point(pg, e) or xy; pg.tap(*xy, 25); now = None
                for _ in range(60): # as soon as it is as good as in its place: nobody hits a button that still flies
                    pg.nap(16); o = near(pg, '(Back|Close)( |$)'); now = o and o['key'].split('|')[1:] == out['key'].split('|')[1:] and where(pg) != a and point(pg, o)
                    if now and abs(now[0] - rest[0]) < 12 and abs(now[1] - rest[1]) < 12: break
                if not now: continue
                pg.tap(*now, 25); pg.nap(120)
                bar = pg.touch and path in ('/', '/discover', '/you', '/friends') and one[1] and path != '/discover' # and right after that a tab, while the sheet still leaves
                if bar:
                    for _ in range(40): # as soon as the tab can be seen again under the sheet that leaves
                        if pg.js('(x,y)=>!!document.elementFromPoint(x,y)?.closest("[data-navbar]")', pg.w * .3, pg.h - 45): break
                        pg.nap(12)
                    pg.tap(pg.w * .3, pg.h - 45, 25)
                pg.nap(900); c = where(pg); want = ('/discover', '') if bar else a
                if c != want: find(pg, 'EARLY', n, f"{'Close at once, then Discover' if bar else 'Back while it still slides in'}: {c}, not {want}")
        pg.close()
    # the strip at the left edge, and a tap right after a scroll
    if 'edge' in ONE: edge()
    if 'rest' in ONE: slow()
def edge():
    where = lambda pg: (lambda st: (st['path'], st['dialog']))(pg.js('()=>__T.state()'))
    pg = Page('guest', motion='no-preference')
    for x in (17, 19): pg.go('/settings/help'); pg.nap(300); y = point(pg, near(pg, 'Back'))[1]; pg.tap(x, y) # the button starts at 16, the strip for swiping ends at 20; pg.nap(700); where(pg)[0] == '/settings/help' and find(pg, 'EDGE', 'guest /settings/help', f'a tap at x {x}, on the Back button, does nothing')
    for path in ('/discover', '/friends', '/settings/eating', '/about'):
        pg.go(path); pg.nap(300); pg.down(200, 600)
        for i in range(12): pg.cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': 200, 'y': 600 - 18 * i}]}); pg.nap(16)
        pg.nap(120); pg.lift(); e = next((e for e in pg.js('()=>__T.list()') if e['where'] in ('tab', 'page') and not e['on'] and not e['off'] and e['tag'] == 'button' and (lambda q: q and 90 < q[1] < 700)(point(pg, e))), None)
        if not e: continue
        xy = pg.js('(k,n)=>__T.arm(k,n,true)', e['key'], e['nth']); pg.tap(*xy, 30); pg.nap(500); r = pg.js('()=>__T.done(true)'); (r and r['click']) or find(pg, 'SCROLL', path, f"{e['label']!r}: a tap right after a scroll is lost")
    pg.close()
def slow():
    """rest.js, the file with every sheet and every other screen, slow or gone."""
    for how in ('slow', 'gone'):
        for w in ('Like', 'Share', 'Try it', 'Go there|See ') if DEEP else ('Like', 'Go there|See '):
            pg = Page('guest', motion='no-preference'); pg.go('/'); pg.close(); pg = Page('guest', motion='no-preference'); pg.c.route('**/assets/rest-*.js*', lambda r: r.fulfill(status=404, body='') if how == 'gone' else None); pg.go('/'); pg.nap(600)
            for i in range(9):
                e = near(pg, w)
                if e: break
                pg.js('i=>{const f=document.querySelector(".feed");f.scrollTo({top:i*f.clientHeight,behavior:"instant"})}', i + 1); pg.nap(500)
            if not e: pg.close(); continue
            loads = pg.loads; was = pg.js('()=>document.body.innerText.length+"|"+document.querySelectorAll("*").length'); pg.tap(*point(pg, e)); pg.nap(500); st = pg.js('()=>[__T.state(),document.body.innerText.length+"|"+document.querySelectorAll("*").length]')
            if st[1] == was: find(pg, 'REST', f'rest.js {how}', f'{w}: nothing to see after the tap')
            c = near(pg, 'Close|Back|Not now'); c and pg.tap(*point(pg, c)); pg.nap(500); pg.tap(pg.w * .3, pg.h - 45); pg.nap(700); x = pg.js('()=>[location.pathname,document.querySelector("[data-tab=discover]")?.getBoundingClientRect().height||0,(document.querySelector("[data-tab=discover]")?.querySelectorAll("*").length)||0]')
            if x[0] != '/discover' or x[2] < 2: find(pg, 'REST', f'rest.js {how}', f'{w}, then Discover: {x}')
            pg.nap(2500); pg.loads > loads and find(pg, 'RELOAD', f'rest.js {how}', f'{w}: the page starts over by itself'); pg.close()
UNKNOWN = ['/place/node-999999', '/place/nonsense', '/go/node-999999', '/create/node-999999', '/checkin/done/node-999999', '/u/nobody.here', '/chat/00000000-0000-4000-8000-000000000000', '/ask/00000000-0000-4000-8000-000000000000', '/shop/node-999999', '/place/node-9001/menu/nothing', '/t', '/t#wrong-link-000000000000', '/run', '/run#wrong-link-00000000', '/at', '/at#zzzzzz', '/reset', '/nothing/at/all', '/settings/nothing', '/shop/practice/nothing']
def cold():
    """Every address from outside, with things that do not exist, and with no connection."""
    scene(); KEPT.clear(); S.run("delete from public.follows where follower=(select id from public.profiles where username='test.cy') or followee=(select id from public.profiles where username='test.cy'); delete from public.saves where user_id=(select id from public.profiles where username='test.cy'); delete from public.checkins where user_id=(select id from public.profiles where username='test.cy')"); WHO['empty'] = 'testcy'; pics = []
    for role, net in [(('guest', 1), ('empty', 1), ('guest', 0), ('empty', 0))[int(i)] for i in opt.get('--cold', '0123' if DEEP else '02')]:
        pg = Page(role); pg.go('/'); net or pg.c.route(F + '/**', lambda r: r.abort())
        for path in [p for p in dict.fromkeys((SEEDS['guest']() if role == 'guest' else SEEDS['member']()) + UNKNOWN) if net or p in UNKNOWN[:12] + ['/', '/discover', '/friends', '/you', '/map', '/pick', '/checkin', '/place/node-101', '/go/node-101', '/chat', '/create', '/settings', '/join', '/edit', '/t#tok-abcdefghijklmnopqrst4', '/at#abc234', '/run#tok-abc-123456789']]:
            n = f"{role}{'' if net else ', no connection'} {path[:40]}"; pg.go(path); ok = pg.ready(4500 if net else 7000); st = pg.js('()=>__T.state()'); counts['screens'] += 1; f = f"{OUT}/cold_{len(pics):03d}.png"; pg.pic(f); pics.append((f, n))
            if not ok and st['sk']: find(pg, 'WAITS', n, f'still loading after a while: {st["text"][:60]!r}'); continue
            l = pg.js('()=>__T.list()'); on = [e for e in l if not e['off'] and not e['on']]
            if not on: find(pg, 'DEADEND', n, f'no way on: {st["text"][:80]!r}'); continue
            out = near(pg, '(Back|Close)( |$)')
            if out and st['path'] != '/':
                pg.tap(*point(pg, out)); pg.nap(150); pg.ready(2500 if net else 1500); s2 = pg.js('()=>__T.state()'); counts['taps'] += 1
                if s2['path'] == st['path'] and s2['dialog'] == st['dialog']: find(pg, 'DEADEND', n, f"{out['label']!r} leads nowhere")
                elif s2['n'] < 2: find(pg, 'DEADEND', n, f"{out['label']!r} leads to an empty screen at {s2['path']}")
        if pg.errs: find(pg, 'ERROR', role, pg.errs[0])
        pg.close()
    from PIL import Image, ImageDraw
    for k in range(0, len(pics), 24):
        s = Image.new('RGB', (8 * 200, 3 * 450), 'white')
        for i, (f, n) in enumerate(pics[k:k + 24]): m = Image.open(f).convert('RGB').resize((195, 422)); s.paste(m, (i % 8 * 200, i // 8 * 450 + 18)); ImageDraw.Draw(s).text((i % 8 * 200 + 2, i // 8 * 450 + 3), n[-32:], fill='black')
        s.save(f'{OUT}/cold_sheet{k // 24}.png')
def gate():
    """A guest taps something for members: the sheet offers Try it, and then does the thing they tapped."""
    ID = "(select id from auth.users where email like '%@try.scrollbite.invalid' order by created_at desc limit 1)"; one = lambda t, k='user_id': S.sql(f'select count(*) n from public.{t} where {k}={ID}')[0]['n'] > 0
    at = lambda pg: pg.js('()=>location.pathname'); st = lambda pg: pg.js('()=>__T.state()'); says = lambda w: lambda pg: re.search(w, st(pg)['dialog'] + ' ' + st(pg)['text'], re.I)
    CASES = [('/', 'Like$', lambda pg: one('likes')), ('/', 'Comments', says('^# comment')), ('/place/node-101', 'Rate', says('check in|rate')), ('/place/node-101', 'Check in', lambda pg: one('checkins')), ('/checkin', 'Check in at Test Taq', lambda pg: one('checkins')),
        ('/place/node-101', ('Something wrong', 'Closed right now'), says('Thank you. A second')), ('/u/test.ana', 'Join', lambda pg: at(pg) == '/u/test.ana' and says('add friend')(pg)), ('/settings', 'Just testing', says('Test account')), ('/friends', 'Join', lambda pg: at(pg) == '/friends' and not says('Free, about a minute')(pg)), ('/checkin', 'Not listed', None)] # None: a test account cannot do it, so Try it must not be offered
    scene(); KEPT.clear()
    for path, w0, ok in CASES:
        w = w0[0] if isinstance(w0, tuple) else w0
        pg = Page('guest'); pg.go(path.split('#')[0] + '?invite=TEST-CODE#now=18:30'); pg.nap(200); e = None
        for i in range(10):
            e = next((e for e in pg.js('()=>__T.list()') if re.match(w, e['label']) and e['where'] in ('tab', 'page')), None)
            if e or path != '/': break
            pg.js('i=>{const f=document.querySelector(".feed");f.scrollTo({top:i*f.clientHeight,behavior:"instant"})}', i + 1); pg.nap(350)
        n = f'guest {path} {w}'
        if e and isinstance(w0, tuple): pg.tap(*(pg.js('(k,n)=>__T.arm(k,n)', e['key'], e['nth']))); pg.js('()=>__T.done(true)'); pg.nap(400); e = near(pg, w0[1])
        if not e: find(pg, 'GATE', n, 'button not found'); pg.close(); continue
        xy = pg.js('(k,n)=>__T.arm(k,n)', e['key'], e['nth']); pg.js('()=>__T.done(true)'); pg.tap(*xy); pg.nap(500); pg.ready(2500); t = near(pg, 'Try it$|Just testing') if w != 'Just testing' and (pg.js('()=>__T.state()')['dialog'] or at(pg) == '/join') else None
        if ok is None: t and find(pg, 'GATE', n, 'offers Try it, and a test account cannot do this')
        elif not t and w != 'Just testing':
            if not ok(pg): find(pg, 'GATE', n, f"no Try it: {pg.js('()=>__T.state()')['text'][:80]!r}")
        else:
            if t: pg.tap(*(pg.js('(k,n)=>__T.arm(k,n)', t['key'], t['nth']) or point(pg, t)))
            end = time.time() + 7
            while time.time() < end and not ok(pg): pg.nap(200)
            counts['taps'] += 2; ok(pg) or find(pg, 'GATE', n, f"Try it does not do what was tapped, now at {pg.js('()=>location.pathname')}")
        pg.close()
PARTS = {**{r: (lambda r=r: walk(r)) for r in SEEDS}, 'look': looks, 'hard': quick, 'cold': cold, 'gate': gate}
servers(); from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    BR = pw.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    for n in ONLY:
        if n in PARTS: t = time.time(); print(n); PARTS[n](); print(f'{n}: {time.time() - t:.0f} s', flush=True)
    BR.close()
json.dump(found, open(f'{OUT}/findings.json', 'w'), indent=1); bad = [x for x in found if not x['ok']]
print(f"{counts['taps']} taps, {counts['looked']} things looked at on {counts['screens']} screens, {len(bad)} findings, {len(found) - len(bad)} allowed, {time.time() - T0:.0f} s"); sys.exit(1 if bad else 0)
