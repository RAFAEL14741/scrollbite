#!/usr/bin/env python3
"""The app's logic without its screens (test/store/main.jsx) in a real browser against test/fake-supabase.mjs.
  python3 test/store.py        Exit code 1 when anything fails. The most important part: the whole demo loop sends nothing."""
import os, sys, re, json, time, subprocess, atexit, tempfile, urllib.request
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(ROOT)
PF = int(os.environ.get('SB_PORT', 5450)) + 20; PA = PF + 1; FAKE, BASE = f'http://localhost:{PF}', f'http://localhost:{PA}'; OUT = tempfile.mkdtemp(prefix='sb-store-')
HOME = {'latitude': 40.0362, 'longitude': -75.0465, 'accuracy': 15}; AT = {'latitude': 40.0368, 'longitude': -75.0461, 'accuracy': 15} # AT = at Test Taqueria
fails, steps = [], [0]
def step(ok, m):
    steps[0] += 1
    if not ok: fails.append(m); print('  FAIL', m)
def post(p, b): return urllib.request.urlopen(urllib.request.Request(FAKE + p, json.dumps(b).encode(), {'content-type': 'application/json'})).read()
def get(p): return json.loads(urllib.request.urlopen(FAKE + p).read())
def rows(): d = get('/__db'); return {k: len(v) for k, v in d.items() if isinstance(v, list) and k != 'files'}
env = {**os.environ, 'VITE_SB_URL': FAKE, 'VITE_OVERPASS': f'{FAKE}/overpass', 'VITE_TILES': FAKE + '/tiles-down', 'VITE_MAP_STYLE': FAKE + '/style', 'VITE_ROUTER': FAKE}
subprocess.run(['npx', 'vite', 'build', '-c', 'test/store/vite.config.js', '--outDir', OUT], check=True, env=env)
ps = [subprocess.Popen(['node', 'test/fake-supabase.mjs', str(PF)], stdout=subprocess.DEVNULL), subprocess.Popen(['npx', 'vite', 'preview', '-c', 'test/store/vite.config.js', '--outDir', OUT, '--port', str(PA), '--strictPort'], stdout=subprocess.DEVNULL, start_new_session=True)]
atexit.register(lambda: (ps[0].terminate(), os.killpg(ps[1].pid, 15)))
for _ in range(60):
    try: urllib.request.urlopen(FAKE + '/__db'); urllib.request.urlopen(BASE + '/'); break
    except Exception: time.sleep(.3)

errs = []
def phone(b, geo=None, path='/'):
    c = b.new_context(viewport={'width': 390, 'height': 844}, reduced_motion='reduce', geolocation=geo, permissions=['geolocation'] if geo else []); c.set_default_timeout(9000); pg = c.new_page()
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.goto(BASE + path); return pg
def until(pg, js, what):
    try: pg.wait_for_function(js, timeout=9000); step(True, what); return True
    except Exception: step(False, f'{what} (never happened)'); return False
ready = "window.app && app.auth !== 'loading' && app.load.state === 'ok'"
def sign_in(pg, who='testme@example.com', pw='password1'): pg.evaluate(f"lib.db.signIn('{who}','{pw}')"); until(pg, "app.auth==='in' && app.load.state==='ok' && app.me", 'signed in as ' + who)
def path(pg): return pg.evaluate('app.route.path')
def demo_words(): return [r for r in get('/__log') if 'demo-' in r['url'] + r['body'] or 'demo.' in r['url'] + r['body']]

LOOP = '''async () => { const L = lib, F = L.demo.from, wait = ms => new Promise(r => setTimeout(r, ms)), out = {}, clip = id => L.demo.snapshot().clips.find(c => c.id === id), pizza = L.places.byKey('demo-pizza')
 await app.toggleLike(clip('demo-c-p1')); await app.toggleLike(clip('demo-c-t1')); await app.toggleLike(clip('demo-c-t1')); await app.toggleSave(pizza); await app.toggleFollow(L.demo.people['demo-u-dev']); await wait(60)
 out.liked = app.likes['demo-c-p1'] === true && !app.likes['demo-c-t1']; out.saved = app.isSaved(pizza); out.friend = app.isFriend('demo-u-dev')
 app.setSheet({ type: 'comments', clip: clip('demo-c-p1') }); await wait(60); out.comments = app.sheet?.type; await F('demo-c-p1', L.db).addComment(app.uid, 'demo-c-p1', 'Looks good'); app.setSheet(null); await wait(60)
 out.who = (await F('demo.maya', L.db).getByUsername('demo.maya')).name; app.nav('/u/demo.maya'); await wait(120); out.person = app.route.path; app.back(); await wait(200)
 await app.answer(app.demoSends.find(s => s.id === 'demo-s-maya'), "I'm in"); await F('demo-u-dev', L.db).send({ from_id: app.uid, to_id: 'demo-u-dev', place_id: 'demo-tacos' })
 app.nav('/go/demo-pizza'); await wait(120); app.log('go_there', pizza); app.leaveFor(pizza); app.startTrip(pizza); app.log('clip_view', pizza, clip('demo-c-p1')); await wait(60); out.trip = app.trip
 const r = await app.doCheckIn(pizza); await wait(200); out.checkin = r.ok && app.route.path; out.visited = app.visited(pizza); out.real = app.mine.length
 out.rated = await app.rate(pizza, 4); await wait(50); out.rated2 = await app.rate(pizza, 4, 'Nice'); await wait(50); out.mine = app.myRating(pizza)
 out.posted = await app.postClip(pizza, { sample: 'demo-c-p2', kind: 'image' }, { dish: 'Mine' }); out.photo = await app.postClip(L.places.byKey('demo-tacos'), { kind: 'image', blob: new Blob(['x'], { type: 'image/jpeg' }), poster: null }, {}); await wait(60)
 out.jobs = L.up.snapshot().length; const rowsNow = L.feed.demoRows(app.demo, app.demoPlaces); out.lead = rowsNow[0].lead && rowsNow[0].clips[0].dish; await app.setBlock(L.demo.people['demo-u-dev'], true)
 for (const f of [() => L.db.like('x', 'demo-c-p1'), () => L.db.save('x', 'demo-pizza'), () => L.db.follow('x', 'demo-u-dev'), () => L.db.addComment('x', 'demo-c-p1', 'x'), () => L.db.send({ from_id: 'x', to_id: 'demo-u-dev', place_id: 'y' }), () => L.db.checkIn('demo-pizza', { lat: 1, lng: 1, accuracy: 1 }), () => L.db.addReview('x', 'demo-pizza', 5, ''), () => L.db.addPlace('x', pizza), () => L.db.report({ user_id: 'x', clip_id: 'demo-c-p1', reason: 'x' }), () => app.ensure(pizza), () => L.db.getReviews('demo-pizza'), () => L.db.getClips('user_id', 'demo-u-dev')]) { try { await f(); out.leak = String(f) } catch (e) { if (e.message !== 'demo stays on this phone') out.leak = String(f) + e.message } }
 L.db.log('x', 'clip_view', 'demo-pizza', null); await L.db.searchPeople('demo.maya'); await app.openKey('demo-nothing'); await app.learnPeople(['demo-u-maya'])
 await wait(6500); out.said = toasts.map(t => t.m); out.answered = app.demoSends.find(s => s.to_id === 'demo-u-dev')?.answer; out.sheet = app.sheet; return out }'''
def check_loop(o, tag):
    for k, want in dict(liked=True, saved=True, friend=True, comments='comments', who='Maya', person='/u/demo.maya', trip=None, checkin='/checkin/done/demo-pizza', visited=True, posted=True, photo=True, jobs=0, lead='Mine', answered="I'm in", sheet=None).items(): step(o.get(k) == want, f'{tag}: {k} is {o.get(k)!r}')
    step(o['rated'] == {'stars': 4, 'body': ''} and o['mine']['stars'] == 4 and o['mine']['body'] == 'Nice', f'{tag}: the rating comes back'); step('leak' not in o, f"{tag}: {o.get('leak')}")
    step('You and Dev (demo) are friends now' in o['said'] and "Dev (demo): I'm in" in o['said'] and 'Maya (demo) answered your comment' in o['said'], f"{tag}: answers {o['said']}")

with sync_playwright() as p:
    b = p.chromium.launch()
    # ---- the most important one: the whole demo loop, as guest and as member, sends nothing and leaves no row
    for server in ('new', 'today'):
        post('/__reset', {'scene': 'full' if server == 'new' else 'empty', 'server': server, 'demo': True}); before = rows(); pg = phone(b); until(pg, ready, server + ': guest ready')
        step(pg.evaluate('app.demoPlaces.length') == (12 if server == 'today' else 6), f"{server}: {pg.evaluate('app.demoPlaces.length')} demo places"); step(pg.evaluate('app.demoFriends && app.demoSends.length') == 1, 'Maya is waiting')
        check_loop(pg.evaluate(LOOP), server + ' guest'); step(rows() == before, f'{server} guest: no rows'); step(not demo_words(), f'{server} guest sent: {demo_words()[:2]}'); step(not any(r['method'] in ('PATCH', 'DELETE') for r in get('/__log')), 'guest changed nothing')
        # guests see food, not people, on both servers
        if server == 'new': step(pg.evaluate("app.feed.length > 0 && app.feed.every(c => c.anon && !c.author.username && c.author.name === 'A member')"), 'guests see no names')
        # they join: practice comes along, Watch opens, a welcome
        pg.evaluate("app.nav('/join')"); until(pg, "app.route.page === 'join'", 'the join page'); r = pg.evaluate("lib.db.join({code:'TEST-CODE',name:'Kayla',username:'kayla',email:'k@example.com',password:'longenough'})"); step(r['ok'], 'joined'); pg.evaluate("lib.invite.saveDraft({name:'Kayla'})"); pg.evaluate("lib.db.signIn('k@example.com','longenough')")
        until(pg, "app.auth==='in' && app.me && app.load.state==='ok' && app.route.path==='/'", 'joining ends on Watch'); step(pg.evaluate("toasts.some(t => t.m === 'You\\u2019re in, Kayla.')"), 'the welcome'); step(pg.evaluate("app.visited(lib.places.byKey('demo-pizza')) && app.likes['demo-c-p1'] && app.myRating(lib.places.byKey('demo-pizza')).stars === 4 && app.mine.length === 0"), 'practice moved along'); step(pg.evaluate('lib.invite.joinDraft().name') == '', 'the draft is gone')
        step(not demo_words(), 'joining sent no demo'); pg.evaluate('app.signOut()'); until(pg, "app.auth==='out' && app.load.state==='ok'", 'signed out'); step(pg.evaluate("!app.visited(lib.places.byKey('demo-pizza')) && Object.keys(app.likes).length === 0 && !Object.keys(localStorage).some(k => /^sb-demo-v1:.*-/.test(k) || k.startsWith('sb-osm-'))"), f"the next person starts clean {pg.evaluate('[app.visited(lib.places.byKey(`demo-pizza`)), app.likes, Object.keys(localStorage)]')}"); pg.context.close()
        # a member
        pg = phone(b); until(pg, ready, 'ready'); sign_in(pg); time.sleep(.5); post('/__reset', {'scene': 'full' if server == 'new' else 'empty', 'server': server, 'demo': True}); pg.evaluate("localStorage.removeItem('scrollbite-auth')"); pg.reload(); until(pg, ready, 'ready'); sign_in(pg); time.sleep(.4); before = rows()
        if server == 'new': step(pg.evaluate('!app.demoFriends && app.demoSends.length === 0'), 'a real friend: demo people leave Friends'); pg.context.close(); continue
        check_loop(pg.evaluate(LOOP), 'member'); step(rows() == before and [e['kind'] for e in get('/__db')['events']] == ['open'], f"member: no rows {get('/__db')['events']}"); step(not demo_words(), f'member sent: {demo_words()[:2]}'); pg.context.close()
    # ---- the owner turns it off while someone is on a demo page
    post('/__reset', {'scene': 'full', 'demo': True}); post('/__owner', {}); own = phone(b); until(own, ready, 'ready'); sign_in(own); pg = phone(b); until(pg, ready, 'ready'); pg.evaluate("app.toggleLike(app.demo.clips[0])"); pg.evaluate("app.nav('/place/demo-pizza')"); until(pg, "app.route.key === 'demo-pizza'", 'a demo page'); own.evaluate('lib.db.ownerDemo(false)'); step(get('/__db')['demoOn'] is False, 'switched'); pg.evaluate('app.refresh()')
    until(pg, "app.route.path === '/' && !app.demoOn && app.demoPlaces.length === 0 && app.demo.on === false", 'the phone leaves the demo page'); step(pg.evaluate("Object.keys(localStorage).filter(k => k.startsWith('sb-demo-v1')).length === 0 && lib.places.byKey('demo-pizza') === null"), 'and forgets the demo'); pg.reload(); until(pg, ready + ' && !app.demoOn', 'still off'); pg.context.close()
    # ---- the owner takes things down: files go too
    rep = own.evaluate("(async()=>{const c=app.feed.find(c=>c.dish==='Steak plate'); const r=await lib.db.ownerTakeDown({kind:'clip',id:c.id,media_path:c.media_path,poster_path:c.poster_path}); return [r,c.media_path,c.user_id]})()"); d = get('/__db'); step(rep[0] == {'ok': True, 'files': True} and 'clips/' + rep[1] not in d['files'], f'take down deletes the file {rep[0]}')
    r = own.evaluate(f"lib.db.ownerRemovePerson('{rep[2]}', {{clips: 2}})"); d = get('/__db'); step(r['files'] and not any(rep[2] in f for f in d['files']) and next(x for x in d['profiles'] if x['id'] == rep[2])['banned'], 'removing a person deletes their files')
    r = own.evaluate("(async()=>{const p=[...lib.places.PLACES.values()].find(p=>p.name==='Corner Coffee Test'); return lib.db.ownerPlaceOff(p.id)})()"); step(r['ok'] and r['files'] and not any(x['name'] == 'Corner Coffee Test' for x in get('/__db')['places']), 'a place can be removed'); own.context.close()
    post('/__reset', {'scene': 'full', 'server': 'today'}); post('/__owner', {}); own = phone(b); until(own, ready, 'ready'); sign_in(own); r = own.evaluate("(async()=>{const c=app.feed.find(c=>c.dish==='Steak plate'); return [await lib.db.ownerTakeDown({kind:'clip',id:c.id,media_path:c.media_path,poster_path:c.poster_path}), await lib.db.ownerRemovePerson(c.user_id, {clips: 2})]})()"); step(r[0]['files'] is False and r[1]['files'] is False, f'today: it says the files are still there {r}'); step(own.evaluate('app.demoOn'), 'no switch on the server: demo is on'); own.context.close()

    # ---- checking in to THIS place
    post('/__reset', {'scene': 'full'}); pg = phone(b, AT); until(pg, ready, 'ready'); step(pg.evaluate('app.canAskLoc && app.near150 === null && app.whereLabel') == 'Mayfair', 'location not asked yet')
    pg.evaluate("window.taq=[...lib.places.PLACES.values()].find(p=>p.name==='Test Taqueria'); window.pizza=[...lib.places.PLACES.values()].find(p=>p.name==='No Hours Test Pizza'); app.nav('/place/'+taq.key)"); until(pg, "app.route.page==='place'", 'place'); r = pg.evaluate('app.doCheckIn(taq)'); step(r['state'] == 'guest' and pg.evaluate("app.sheet?.type") == 'gate', 'a guest is asked to join'); pg.evaluate("app.nav('/signin')"); until(pg, "app.route.page==='signin'", 'sign in page')
    pg.route('**/rpc/check_in', lambda rt: (time.sleep(9), rt.continue_())); sign_in(pg); pg.wait_for_function("app.route.path === '/checkin/done/' + taq.key", timeout=16000); seen = pg.evaluate('checks'); step(seen[-4:] == ['working', 'slow', 'slower', 'done'], f'the check-in goes on after signing in: {seen}'); step(any(c['place_id'] for c in get('/__db')['checkins'] if c['user_id'] == pg.evaluate('app.uid') and c['place_id'] == pg.evaluate('taq.id')), 'at the right place'); step(pg.evaluate("app.near150?.key === taq.key && !app.canAskLoc && app.whereLabel === 'Near you' && app.youTab === 'been'"), 'near a known place'); pg.unroute('**/rpc/check_in')
    r = pg.evaluate("app.doCheckIn(taq)"); step(r.get('again') and r['ok'], 'twice today: straight to the page'); r = pg.evaluate("app.doCheckIn(pizza)"); time.sleep(.1); c = pg.evaluate('app.check'); step(r['state'] == 'far' and c['key'] == pg.evaluate('pizza.key') and re.match(r'You are about [\d,]+ feet away\.', c['text']) and path(pg).startswith('/checkin/done'), f'too far: {c}')
    pg.context.clear_permissions(); r = pg.evaluate("app.doCheckIn(pizza)"); step(r['state'] == 'nolocation' and r['code'] == 'denied' and pg.evaluate('app.gps') is not None, f'no location: {r}'); pg.context.grant_permissions(['geolocation']); pg.evaluate('app.clearCheck()')
    # ratings come back, words stay
    r = pg.evaluate("(async()=>{const a=await app.rate(taq,3,'Good salsa'); await app.refresh(true); const b=await app.rate(taq,4); await new Promise(r=>setTimeout(r,80)); return [a,b,app.myRating(taq)]})()"); step(r == [{'stars': 3, 'body': 'Good salsa'}, {'stars': 4, 'body': 'Good salsa'}, {'stars': 4, 'body': 'Good salsa'}], f'ratings {r}'); step(pg.evaluate('app.removeRating(taq)') and pg.evaluate('new Promise(r=>setTimeout(()=>r(app.myRating(taq)),60))') is None, 'a rating can go')
    # the trip starts when Maps opens; saving, posting, a real answer; the newest tab
    pg.evaluate('app.leaveFor(pizza)'); until(pg, "app.trip?.place.key === pizza.key", 'Maps opens, the trip starts'); step(any(e['kind'] == 'maps_open' for e in get('/__db')['events']) and any(e['kind'] == 'trip_start' for e in get('/__db')['events']), 'and it is counted'); pg.evaluate("app.leaveFor(lib.demo.places['demo-pizza'])"); step(pg.evaluate('app.trip.place.key === pizza.key'), 'practice does not replace a trip'); pg.evaluate('app.toggleSave(taq)'); until(pg, "app.youTab === 'saved'", 'You opens on Saved')
    heads = []; pg.on('request', lambda q: '/object/clips/' in q.url and heads.append(q.headers.get('cache-control'))); pg.evaluate("app.postClip(taq,{kind:'image',blob:new Blob(['jpg'],{type:'image/jpeg'}),type:'image/jpeg',ext:'jpg',poster:null},{dish:'Tacos'})"); until(pg, "app.phone.posted === 1 && app.feed.some(c => c.dish === 'Tacos')", 'posted'); until(pg, "app.youTab === 'clips'", 'You opens on Clips'); step(heads == ['max-age=3600'], f'kept an hour {heads}')
    step(pg.evaluate("lib.places.findPlaces('tacos', app.spot, app.now, app.feed).hits[0].place.key === taq.key"), 'tacos finds the taqueria')
    # a place row never carries contact details
    pg.evaluate("app.ensure({osm_id:'node/106',key:'node-106',name:'New one',lat:40,lng:-75,phone:'1',website:'https://x.y',hours:'24/7'})"); time.sleep(.3); body = [r['body'] for r in get('/__log') if r['method'] == 'POST' and '/places' in r['url']]; step(body and not re.search('phone|website|hours', body[-1]), f'no contact details {body}')
    # a friend answers for real
    pg.evaluate("(async()=>{const ana=Object.values(app.people).find(p=>p.username==='test.ana'); await lib.db.send({from_id:app.uid,to_id:ana.id,place_id:taq.id}); await app.refresh(true)})()"); ana = phone(b); until(ana, ready, 'ready'); sign_in(ana, 'testana@example.com'); ana.evaluate("app.answer(app.sends.find(s=>s.to_id===app.uid), \"I'm in\")"); time.sleep(.4); pg.evaluate('app.refresh(true)'); time.sleep(.2); step(pg.evaluate("toasts.at(-1).m") == "Test Ana: I'm in", f"a real answer: {pg.evaluate('toasts.at(-1).m')}"); ana.context.close()
    # signing out with a clip still waiting asks first, then forgets everything
    pg.route('**/object/clips/**', lambda rt: rt.abort()); pg.evaluate("app.postClip(taq,{kind:'image',blob:new Blob(['jpg']),type:'image/jpeg',ext:'jpg',poster:null},{})"); time.sleep(.3); step(pg.evaluate('app.signOut()') is False and pg.evaluate("toasts.at(-1).m").startswith('One clip is still'), 'it warns'); pg.evaluate('app.toast.undo()'); until(pg, "app.auth==='out'", 'signed out'); time.sleep(.3)
    step(pg.evaluate("(async()=>{const n=await new Promise(r=>{const q=indexedDB.open('scrollbite-uploads',1);q.onsuccess=()=>{const g=q.result.transaction('jobs').objectStore('jobs').getAll();g.onsuccess=()=>r(g.result.length)}}); return n===0&&lib.up.snapshot().length===0&&!app.trip&&app.phone.posted===0&&!Object.keys(localStorage).some(k=>k.startsWith('sb-osm-'))})()"), 'nothing stays on the phone'); pg.context.close()
    # location refused; one ask
    pg = phone(b); until(pg, ready, 'ready'); pg.evaluate("app.findMe().catch(()=>{})"); until(pg, "app.gpsState==='denied' && !app.canAskLoc", 'asked once'); pg.reload(); until(pg, ready, 'ready'); step(not pg.evaluate('app.canAskLoc'), 'and not again'); pg.context.close()
    # a password link
    tok = 'cd' * 32
    for u in (f'/#reset={tok}', f'/reset/{tok}'):
        pg = phone(b, path=u); until(pg, ready, 'ready'); step(pg.evaluate("app.route.page === 'reset' && app.route.key") == tok and tok not in pg.url and not pg.evaluate(f"JSON.stringify(history.state).includes('{tok}')"), f'{u[:8]}: {pg.url}'); pg.context.close()
    pg = phone(b); until(pg, ready, 'ready'); pg.evaluate(f"location.hash = 'reset={tok}'"); until(pg, "app.route.page === 'reset'", 'also while the app is open'); step(tok not in pg.url, 'out of the address'); pg.evaluate('app.back()'); until(pg, "app.route.path === '/'", 'and back works'); pg.context.close()
    b.close()
step(not errs, f'page errors {errs[:3]}')
print(f'{steps[0]} checks, {len(fails)} failed'); sys.exit(bool(fails))
