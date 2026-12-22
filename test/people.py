#!/usr/bin/env python3
"""Plans, friends, chats and comments on the REAL SQL, with several phones that talk to each other.
  SB_PORT=5720 SB_TEMPLATE=bun_people python3 test/people.py [--nobuild] [--only=evening,chat,...] [--out=DIR]      Exit code 1 when anything fails.
SB_TEMPLATE is a database that has plan2/sql/fix_people.sql in it (createdb -T bun bun_people; psql bun_people -f fix_people.sql). Without the fix
the part `leaks` fails: that is the point of it."""
import json, os, re, sys, time, urllib.request, urllib.error
os.environ['SB_REAL'] = '1'; HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
only = next((a.split('=')[1].split(',') for a in sys.argv if a.startswith('--only=')), None); out = next((a.split('=')[1] for a in sys.argv if a.startswith('--out=')), '/tmp/scrollbite-people'); sys.argv = [a for a in sys.argv if not a.startswith('--only')]
import types; T = types.ModuleType('tour'); T.__file__ = os.path.join(ROOT, 'tour.py') # its helpers, without running it
exec(compile(open(T.__file__).read().split('\nstart(); only')[0], T.__file__, 'exec'), T.__dict__)
from playwright.sync_api import sync_playwright
os.makedirs(out, exist_ok=True); step, B, F, BASE = T.step, T.B, T.FAKE, T.BASE
sql = lambda q: json.loads(T.post('/__sql', {'q': q})); run = lambda q: T.post('/__run', {'q': q}); IS = lambda u: f"(select id from public.profiles where username='test.{u}')"
def wait(f, s=9):
    t = time.time()
    while time.time() - t < s:
        try:
            if f(): return True
        except Exception: pass
        time.sleep(.12)
    return False
def scene(name='full', **k): # our own places: open around the clock, so the tests work at any hour. Names people can read.
    T.reset(name, **{'flags': {'chat': True}, **k})
    run("insert into public.places(osm_id,name,cuisine,kind,street,lat,lng,hours) values('node/901','Gino''s Pizza','Pizza','food','Torresdale Ave',40.0365,-75.0460,'24/7'),('node/902','Sakura','Sushi','food','Frankford Ave',40.0385,-75.0440,'24/7'),('node/903','Taqueria Sol','Mexican','food','Cottman Ave',40.0340,-75.0430,'24/7'),('node/904','Bun Brothers','Burger','food','Levick St',40.0330,-75.0490,'24/7')")
    for u, n in (('me', 'Rafa Silva'), ('ana', 'Ana Costa'), ('bo', 'Bo Diaz'), ('cy', 'Cy Young'), ('kid', 'Mia Lopez')): run(f"update public.profiles set name='{n}' where username='test.{u}'")
def pals(*pairs): # friends, both ways
    for a, b in pairs: run(f"insert into public.follows(follower,followee) values({IS(a)},{IS(b)}),({IS(b)},{IS(a)}) on conflict do nothing")
class Phone:
    def __init__(s, b, who=None, W=390, H=844, motion='reduce', tag=None, geo=T.HOME, **k):
        s.c = T.ctx_of(b, W, H, geo=geo, motion=motion, **k); s.c.add_init_script("window.__shared=[];navigator.share=async x=>{window.__shared.push(x)}"); s.g = T.page_of(s.c, tag or who or 'guest'); s.who = who
        if who: T.login(s.g, 'test' + who, '')
    def go(s, path, ms=900): s.g.goto('about:blank'); s.g.goto(BASE + path); s.g.wait_for_timeout(ms); return s
    def b(s, name, exact=False): return B(s.g, name, exact)
    def text(s): return s.g.evaluate("(document.querySelector('[role=dialog]')||[...document.querySelectorAll('[data-page]')].pop()).innerText")
    def shot(s, n): s.g.screenshot(path=f'{out}/{n}.png')
    def band(s, n): return s.g.locator('.pl-page:not([inert]) .pl-band').filter(has_text=n)
    def vote(s, picks, name=None):
        for x in picks: s.band(x).click()
        s.b('Send my vote').click()
        if name: s.g.get_by_label('What do they call you').fill(name); s.b('Send my vote').click()
    def close(s): s.c.close()
def rpc(who, fn, args): # straight to the server, as this person (None = nobody): what somebody with a script would try
    h = {'content-type': 'application/json', 'apikey': 'x'}
    if who: h['authorization'] = 'Bearer ' + token(who)
    try: return json.loads(urllib.request.urlopen(urllib.request.Request(f'{F}/rest/v1/{fn}', json.dumps(args).encode() if args is not None else None, h)).read() or 'null')
    except urllib.error.HTTPError as e: return {'error': e.code, 'body': e.read().decode()[:200]}
def token(who): return json.loads(urllib.request.urlopen(urllib.request.Request(F + '/auth/v1/token?grant_type=password', json.dumps({'email': f'test{who}@example.com', 'password': 'password1'}).encode(), {'content-type': 'application/json'})).read())['access_token']
PART = {}
def part(f): PART[f.__name__] = f; return f

@part
def evening(b): # "Where are we eating?" to four people on their way. One has an account, three open a link.
    scene(); t0 = time.time(); r = Phone(b, 'me', tag='rafa')
    r.go('/place/node-901'); taps = 0
    r.b(re.compile('^Send Gino')).click(); r.g.get_by_test_id('ask-friends').click(); r.g.wait_for_timeout(400)
    for n in ('Sakura', 'Taqueria Sol'): r.b(f'Add {n}', True).click()
    r.shot('1_ask'); r.b('Send the link').click(); r.g.get_by_test_id('plan').wait_for(); said = r.g.evaluate('__shared[0].text'); url = said.split(' ')[-1]
    step(re.match(r"^(Food (tonight|today|tomorrow) at \S+\? Vote:|I.m hungry\. Where are we eating\? Vote:) http", said), f'the message reads like a friend: {said}'); step('/t/#' in url and len(url.split('#')[1]) == 24, 'the secret is behind the #')
    step(sql("select meters from private.plan_options order by pos") == [{'meters': 100}, {'meters': 200}, {'meters': 300}] or sorted(x['meters'] for x in sql('select meters from private.plan_options')) == [100, 200, 300], 'the server learns which is closer, not how far you are')
    k, d, m = [Phone(b, tag=n, geo=None) for n in ('kayla', 'dev', 'mo')]
    for x in (k, d, m): x.go('/t/#' + url.split('#')[1], 0); x.g.get_by_test_id('plan').wait_for()
    step(not k.g.locator('#t-first').count(), 'the first picture is gone when the app is there'); step('Rafa is asking' in k.text() and 'Silva' not in k.text() and 'test.me' not in k.text(), 'a guest sees a first name and nothing else'); step(k.g.locator('.navbar').evaluate('e=>{const r=e.getBoundingClientRect(),x=document.elementFromPoint(r.left+40,r.top+30);return !e.contains(x)}'), 'no tab bar on the link page')
    k.shot('2_link'); k.vote(['Sakura', 'Gino'], 'Kayla'); step(wait(lambda: 'You’re in, Kayla' in k.text()), 'Kayla voted: tap, tap, name'); k.shot('3_voted')
    d.vote(['Sakura'], 'dev 2'); step(wait(lambda: 'Letters only' in d.text() or 'You’re in' in d.text()), 'a name with a number'); 
    if d.g.get_by_label('What do they call you').count(): d.g.get_by_label('What do they call you').fill('Dev'); d.b('Send my vote').click()
    m.vote(['Taqueria'], 'Mo'); step(wait(lambda: 'Mo' in d.text() and 'Kayla' in d.text()), 'Dev sees the others by himself, without touching anything'); step(k.g.locator('.pl-slot').first.inner_text().upper().startswith('2'), 'the one with most votes is on top'); d.shot('4_who')
    r.vote(['Sakura']); step(wait(lambda: 'Ends the vote now' in r.text()), 'the maker can end it'); r.shot('5_maker'); r.b('Make it Sakura').click()
    for x, n in ((r, 'Rafa'), (k, 'Kayla'), (d, 'Dev'), (m, 'Mo')): step(wait(lambda: x.g.get_by_test_id('plan-settled').count() == 1), f'{n} sees the outcome'); x.g.wait_for_timeout(500)
    step('4 more' not in k.text() and 'You, Rafa, ' in k.text(), 'who is in, you first: ' + re.search(r'.* are in\.', k.text()).group(0)); k.shot('6_settled')
    for x in (k, d, m):
        a = x.g.get_by_role('link', name='Go there: Sakura'); step('daddr' in a.get_attribute('href') or 'destination=40.0385' in a.get_attribute('href'), 'go there opens the map'); a.evaluate("e=>e.addEventListener('click',x=>x.preventDefault())"); a.click()
        step(wait(lambda: x.g.evaluate("JSON.parse(localStorage['sb-phone-v1']).trip?.place.name") == 'Sakura'), 'and the phone knows they are on their way')
    r.b('Go there: Sakura').click(); r.g.wait_for_url('**/go/node-902**'); step('#' not in r.g.url, 'the secret does not stay in the address of the next page'); step(time.time() - t0 < 120, f'all of it in {time.time() - t0:.0f} s'); print(f'  evening {time.time() - t0:.0f} s')
    [x.close() for x in (r, k, d, m)]

@part
def states(b):
    scene(); r = Phone(b, 'me', tag='rafa'); r.go('/place/node-901'); r.b(re.compile('^Send Gino')).click(); r.g.get_by_test_id('ask-friends').click(); r.g.wait_for_timeout(300); r.b('Send the link').click(); r.g.get_by_test_id('plan-one').wait_for()
    msg = r.g.evaluate('__shared[0].text'); tk = msg.split('#')[1]; step('You in?' in msg and msg.startswith("Gino's Pizza"), msg); k = Phone(b, tag='kayla', geo=None, H=664).go('/t#' + tk); step('Rafa wants to go to' in k.text(), 'one place is a question'); k.shot('one_ask')
    k.b('I’m in', True).click(); k.g.get_by_label('What do they call you').fill('Kayla'); k.b('I’m in', True).click(); step(wait(lambda: 'You and Rafa are in.' in k.text()), 'one tap and a name'); k.shot('one_in'); step(wait(lambda: 'Kayla' in r.text()), 'the maker sees it')
    k.b('I can’t come').click(); step(wait(lambda: 'can’t come' in r.text() and sql("select answer from private.plan_votes where name='Kayla'")[0]['answer'] == 'out'), 'and can still say no'); k.b('I can come after all').click(); step(wait(lambda: sql("select answer from private.plan_votes where name='Kayla'")[0]['answer'] == 'vote'), 'or yes again')
    # no signal: the vote waits and goes out by itself
    x = Phone(b, tag='late', geo=None).go('/t#' + tk); T.post('/__fail', {'match': 'rpc/plan_', 'times': 3}); x.b('I’m in', True).click(); x.g.get_by_label('What do they call you').fill('Lia'); x.b('I’m in', True).click(); step(wait(lambda: 'as soon as you’re back' in x.text()), 'without signal it says so'); step(wait(lambda: sql("select 1 from private.plan_votes where name='Lia'"), 16), 'and the vote arrives when there is signal'); step(wait(lambda: 'No signal' not in x.text()), 'and the line goes away'); x.close()
    # the calendar file, and the time it closes
    run("update private.plans set closes_at=now()"); step(wait(lambda: k.g.get_by_test_id('plan-settled').count()), 'closed: settled'); href = k.g.get_by_role('link', name='Add to calendar').get_attribute('href'); step('SUMMARY%3AGino' in href and 'BEGIN%3AVALARM' in href, 'a calendar file')
    r.b('More about this plan').click(); r.b('Call it off').click(); r.b('Call it off', True).click(); step(wait(lambda: 'Rafa called it off' in k.text(), 20), 'called off, everybody sees it'); k.shot('off')
    k.go('/t#nothing-like-this-exists0'); step('is gone' in k.text().lower(), 'a wrong link'); k.shot('gone'); k.go('/t'); step('is gone' in k.text().lower(), 'a link without its secret')
    # none of these, and new places under the same link
    run("delete from private.plans"); r.go('/friends'); r.g.get_by_test_id('ask-block').get_by_role('button').click(); r.g.wait_for_timeout(700)
    for n in ('Sakura', 'Bun Brothers'): r.b(f'Add {n}', True).click()
    r.b('Send the link').click(); r.g.get_by_test_id('plan').wait_for(); tk = r.g.evaluate('__shared.at(-1).text').split('#')[1]
    for n in ('Al', 'Kim'): y = Phone(b, tag=n, geo=None).go('/t#' + tk); y.b('None of these').click(); y.g.get_by_label('What do they call you').fill(n); y.b('Send my vote').click(); step(wait(lambda: 'would eat at none' in y.text()), f'{n} wants none of these'); (y.shot('none') if n == 'Kim' else y.close())
    run("update private.plans set closes_at=now()"); step(wait(lambda: 'None of these worked' in r.text()), 'none worked'); r.shot('none_maker'); step(wait(lambda: 'Rafa is on it' in y.text()), 'the others know somebody is on it'); r.b('Try other places').click(); r.g.wait_for_timeout(500); r.b('Add Taqueria Sol', True).click(); r.b('Ask again').click(); step(wait(lambda: 'Taqueria Sol' in y.text().replace('TAQUERIA SOL', 'Taqueria Sol')), 'new places, same link')
    # twelve people are enough
    run("insert into private.plan_votes(plan_id,voter,name,picks,answer) select id,'x'||g,'Al','{}','none' from private.plans,generate_series(1,12) g"); z = Phone(b, tag='13', geo=None).go('/t#' + tk); (z.band('Taqueria').click(), z.b('Send my vote').click()) if z.band('Taqueria').count() else z.b('I’m in', True).click(); z.g.get_by_label('What do they call you').fill('Zoe'); z.b(re.compile('Send my vote|I’m in')).first.click(); step(wait(lambda: 'Twelve people voted' in z.g.evaluate('document.body.innerText')), 'the thirteenth is told'); [q.close() for q in (r, k, y, z)]

@part
def chat(b):
    scene(); pals(('me', 'ana'), ('me', 'bo')); r, a = Phone(b, 'me', tag='rafa'), Phone(b, 'ana', tag='ana')
    r.go('/friends'); r.b('Write to Ana Costa').click(); r.g.get_by_test_id('chat').wait_for(); cid = r.g.url.split('/chat/')[1].split('#')[0]; box = r.g.get_by_label('Your message'); box.wait_for(); box.fill('Are you hungry?')
    ms = r.g.evaluate("""async()=>{const t=performance.now();document.querySelector('.q-send').click();while(!document.querySelector('[data-testid=msg]'))await new Promise(requestAnimationFrame);return performance.now()-t}"""); step(ms < 120, f'a message shows at once ({ms:.0f} ms)')
    a.go('/friends', 1500); step(a.b('Chats, 1 new').count() == 1, 'Ana has one unread, counted'); a.b('Chats, 1 new').click(); a.g.get_by_test_id('chat-row').first.click(); step(wait(lambda: 'Are you hungry?' in a.text()), 'and reads it'); a.b('Tonight?', True).click(); step(wait(lambda: 'Tonight?' in r.g.locator('.ch-in').inner_text()), 'a quick line comes back by itself')
    step(wait(lambda: sql(f"select count(*) n from public.messages where chat_id='{cid}'")[0]['n'] == 2), 'two messages, not three')
    a.b('Send a place').click(); a.g.get_by_role('dialog').get_by_role('button', name='Sakura').click(); card = r.g.get_by_test_id('place-card'); step(wait(lambda: card.count() == 1), 'a place is a card'); step('Open' in card.inner_text() and card.get_by_role('button', name='I’m in for Sakura').count() == 1, 'with open or closed and I’m in'); r.shot('chat_card')
    card.get_by_role('button', name='I’m in for Sakura').click(); step(wait(lambda: card.get_by_role('button', name='Go there: Sakura').count() == 1), 'then it is the way there'); step(wait(lambda: 'I’m in' in a.g.locator('.ch-in').inner_text()), 'Ana reads the answer')
    # reactions, take back
    r.g.get_by_test_id('msg').filter(has_text='Tonight?').locator('.ch-hold').dblclick(); r.b('Yum').click(); step(wait(lambda: a.g.locator('.ch-marks [data-m=yum]').count() == 1), 'a reaction arrives'); a.shot('chat_mark')
    box.fill('wrong chat sorry'); r.g.keyboard.press('Enter'); step(wait(lambda: 'wrong chat' in a.text()), 'sent'); r.g.wait_for_timeout(600); r.g.get_by_test_id('msg').filter(has_text='wrong chat').locator('.ch-hold').focus(); r.g.keyboard.press('Enter'); r.b('Take it back').click(); step(wait(lambda: 'wrong chat' not in a.text() and 'wrong chat' not in r.text()), 'taken back for both')
    # the signal goes: nothing is lost, nothing comes twice, also through a restart and when only the answer gets lost
    r.c.set_offline(True); box.fill('one'); r.g.keyboard.press('Enter'); box.fill('two'); r.g.keyboard.press('Enter'); r.g.wait_for_timeout(500); step('when you have signal' in r.text(), 'it says that it waits'); r.shot('chat_offline'); r.c.set_offline(False); r.go('/chat/' + cid); step(wait(lambda: [x['body'] for x in sql(f"select body from public.messages where chat_id='{cid}' and body in ('one','two') order by created_at")] == ['one', 'two']), 'both arrive after a restart, in order, once')
    r.g.route('**/rpc/chat_say', lambda q: (q.fetch(), q.abort())); r.g.get_by_label('Your message').fill('three'); r.g.keyboard.press('Enter'); r.g.wait_for_timeout(700); r.g.unroute('**/rpc/chat_say'); step(wait(lambda: 'when you have signal' not in r.text(), 12), 'the lost answer is asked for again'); step(sql(f"select count(*) n from public.messages where body='three'")[0]['n'] == 1 and r.g.get_by_test_id('msg').filter(has_text='three').count() == 1, 'and the message is there once')
    r.g.get_by_label('Your message').fill('call 215 555 0101'); r.g.keyboard.press('Enter'); step(wait(lambda: 'No links or phone numbers' in r.text()), 'a phone number stays here, kindly'); r.b('Remove', True).click()
    # mute, put away, report, block
    a.b('Thanks!', True).first.click() if a.b('Thanks!', True).count() else None; r.b('More about this chat').click(); r.g.get_by_role('switch', name='Mute').click(); step(wait(lambda: sql(f"select muted from public.chat_people where chat_id='{cid}' and user_id={IS('me')}")[0]['muted']), 'muted'); r.b('Put it away').click(); step(wait(lambda: r.g.get_by_test_id('chat').count() == 0), 'put away: back to the list')
    a.g.get_by_label('Your message').fill('you are stupid'); a.g.keyboard.press('Enter'); r.go('/chat', 1500); step(r.g.get_by_test_id('chat-row').count() == 1, 'it comes back with the next message'); step(r.g.locator('.ch-n').count() == 0, 'muted: no red number'); r.g.get_by_test_id('chat-row').first.click(); r.g.get_by_test_id('msg').filter(has_text='stupid').locator('.ch-hold').dblclick(); r.b('Report', True).click(); r.g.get_by_role('radio', name='Rude or hateful').click(); r.b('Send report').click(); step(wait(lambda: sql('select jsonb_array_length(around) n from public.reports')[0]['n'] >= 5), 'the report carries the lines before it'); step(wait(lambda: 'stupid' not in a.text()), 'and the message is gone for both')
    r.b('Block Ana Costa').click(); step(wait(lambda: sql(f"select 1 from public.blocks where blocker={IS('me')}")), 'blocked from the report'); r.go('/chat', 1500); step(r.g.get_by_test_id('chat-row').count() == 0, 'the chat is gone for me'); a.b('Quick lines').count(); a.g.get_by_label('Your message').fill('hello?') if a.g.get_by_label('Your message').count() else None; a.g.keyboard.press('Enter'); step(wait(lambda: 'not friends any more' in a.text()), 'Ana learns nothing about a block, only that it was not sent'); r.close(); a.close()

@part
def who_may(b): # what is allowed between whom, and that it is said kindly
    scene(kid=True); pals(('me', 'kid'), ('me', 'bo')); r = Phone(b, 'me', tag='rafa'); r.go('/friends'); r.b('Write to Mia Lopez').click(); r.g.get_by_test_id('chat').wait_for(); step(wait(lambda: 'Quick lines and places in this chat' in r.text()), 'an adult and a 15 year old: quick lines'); step(r.g.get_by_label('Your message').count() == 0, 'no box to type in'); r.b(re.compile('Why')).click(); step('about the same age' in r.text(), 'and why'); r.shot('quick_only'); r.b('You’d love this').click(); step(wait(lambda: sql("select 1 from public.messages where ready='love'")), 'a quick line goes through')
    run(f"update private.accounts set born=null where user_id={IS('me')}"); r.go('/friends', 1200); (r.b('Close').click() if r.g.get_by_role('dialog').count() else None); r.b('Write to Bo Diaz').click(); step(wait(lambda: 'Add your birthday' in r.text()), 'no birthday: how to change that')
    T.post('/__run', {'q': "update private.settings set value='false' where key='chat'"}); r.go('/friends', 1500); step(r.b('Chats').count() == 0 and r.b(re.compile('^Write to')).count() == 0, 'switched off: no doors to it'); step(r.b('I\'m in: Test Taqueria').count() == 1, 'sent places and answers stay'); r.b("I'm in: Test Taqueria").click(); step(wait(lambda: sql("select answer from public.sends where answer is not null")), 'and work'); r.go('/chat', 1200); step('open soon' in r.text().lower(), 'an old link says so'); r.close()

@part
def friends(b):
    scene(kid=True); r = Phone(b, 'me', tag='rafa'); r.go('/friends', 1200); f = r.g.get_by_label('Find someone by username'); f.fill('test'); step(wait(lambda: 'Nobody is called @test' in r.text()), 'half a name finds nobody'); step('Mia' not in r.text() and 'Bo' not in r.text(), 'and lists nobody'); f.fill('test.kid'); r.b('Add friend Mia Lopez').click(); step(wait(lambda: r.b('Asked Mia Lopez').count() == 1), 'Add friend, then Asked')
    k = Phone(b, 'kid', tag='mia'); k.go('/friends', 1500); k.b('Accept Rafa Silva').click(); step(wait(lambda: 'Rafa Silva are friends now' in k.g.evaluate('document.body.innerText')), 'Accept'); r.go('/friends', 1500); r.g.get_by_test_id('friends-list').get_by_text('Mia Lopez').wait_for(); r.b('Accept Bo Diaz').count(); r.b('No thanks, Bo Diaz').click(); step(wait(lambda: not sql(f"select 1 from public.follows where follower={IS('bo')} and followee={IS('me')}")), 'No thanks'); step('ago' not in r.g.get_by_test_id('lately').inner_text().replace('days ago', '').replace('weeks ago', ''), 'where they went: days, never hours'); r.shot('friends')
    r.go('/u/test.kid', 1500); step(r.b('Write').count() == 1, 'Friends is a fact, Write is the button'); r.b('Remove friend').click(); r.g.get_by_role('dialog').get_by_role('button', name='Remove friend').click(); step(wait(lambda: r.b('Accept Mia Lopez').count() == 1 or r.b('Add friend Mia Lopez').count() == 1), 'and not friends any more')
    g = Phone(b, tag='link', geo=None); g.go('/u/test.me?invite=TEST-CODE', 1200); step('@test.me wants to' in g.text() and 'Rafa' not in g.text(), 'a personal link says the username, nothing else'); g.shot('invited'); g.b('Join', True).click(); g.g.get_by_role('dialog').get_by_role('button', name='Join', exact=True).click(); g.g.get_by_label('Your name').fill('New Nina'); g.g.get_by_label('Username').fill('nina.n'); g.g.get_by_label('Email').fill('nina@example.com'); g.g.get_by_label('Password').fill('password1'); T.born(g.g); g.b('Join', True).click(); step(wait(lambda: g.b('Add friend Rafa Silva').count() == 1, 12), 'joined, and on the page of who asked'); g.close(); k.close()
    scene('empty'); z = Phone(b, 'me', tag='alone'); z.go('/friends', 1500); step('we eating?' in z.text().lower() and z.b('Ask friends').count() == 1 and z.b('Add a friend').count() == 2, 'nobody in here is still a page with something to do'); z.shot('alone'); z.b('Add a friend').last.click(); z.g.locator('.pp-qr svg rect, .pp-qr svg path').first.wait_for(state='attached'); z.shot('add'); z.b('Send your link').click(); step(wait(lambda: '/u/test.me' in z.g.evaluate("(__shared.at(-1)||{}).text||''")), 'your link'); z.close(); r.close()

@part
def send(b):
    scene(kid=True); run('delete from public.follows'); run(f"delete from public.clips where user_id={IS('kid')}"); pals(('me', 'kid')); r = Phone(b, 'me', tag='rafa'); r.g.route('**/rest/v1/profiles?*id=in*', lambda q: (time.sleep(.01), q.abort())); r.go('/place/node-901', 1200); r.b(re.compile('^Send Gino')).click(); r.g.wait_for_timeout(300); step('No friends' not in r.text(), 'names on their way: it does not say you have no friends'); step(wait(lambda: 'could not load' in r.text()), 'and says so when they do not come'); r.g.unroute('**/rest/v1/profiles?*id=in*'); r.b('Try again').click(); step(wait(lambda: r.b('Send to Mia Lopez').count() == 1), 'try again brings them'); r.b('Send to Mia Lopez').click(); step(wait(lambda: sql("select note from public.sends where place_id=(select id from public.places where osm_id='node/901')")), 'sent'); r.g.wait_for_timeout(500); r.shot('sent'); r.b('Sent to Mia Lopez').click(); step(wait(lambda: r.g.get_by_test_id('place-card').count() == 1), 'one more tap opens the chat with it'); r.close()

@part
def comments(b):
    scene(kid=True); r, a = Phone(b, 'me', tag='rafa'), Phone(b, 'ana', tag='ana'); clip = sql(f"select id from public.clips where dish='Steak plate'")[0]['id']
    def open_(x): x.go('/place/node-101', 1200); x.g.get_by_test_id('clip-grid').get_by_role('button').first.click(); x.g.wait_for_timeout(300); x.b('Comments').click(); x.g.get_by_test_id('comments').get_by_text('Going this week.').wait_for()
    open_(r); r.b('Answer Bo Diaz').click() if r.b('Answer Bo Diaz').count() else r.b(re.compile('^Answer')).first.click(); r.g.get_by_label('Write a comment').fill('Take me with you'); r.b('Post comment').click(); step(wait(lambda: sql("select 1 from public.comments where parent_id is not null")), 'an answer under a comment'); r.b('Answer yourself').click(); r.g.get_by_label('Write a comment').fill('Or not'); r.b('Post comment').click(); step(wait(lambda: sql("select count(distinct parent_id) n from public.comments where parent_id is not null")[0]['n'] == 1), 'an answer to an answer stays one level deep'); step(wait(lambda: '3 COMMENTS' in r.text().upper()), 'three, counted'); r.shot('comments')
    open_(a); step(wait(lambda: 'Take me with you' in a.text()), 'Ana filmed it and sees them'); a.g.get_by_test_id('comment').filter(has_text='Or not').get_by_role('button', name='Delete').click(); a.g.wait_for_timeout(800); a.b('Tap again').click(); step(wait(lambda: not sql("select 1 from public.comments where body='Or not'")), 'and can take one off her own clip')
    a.g.get_by_test_id('comment').filter(has_text='Take me').get_by_role('button', name='Report this comment').click(); a.g.get_by_role('radio', name='Spam').click(); a.b('Send report').click(); step(wait(lambda: sql('select 1 from public.reports where comment_id is not null')), 'report'); kid = sql(f"select id from public.clips where user_id={IS('kid')}")[0]['id']
    x = rpc('me', 'comments', {'user_id': sql(f"select {IS('me')} id")[0]['id'], 'clip_id': kid, 'body': 'hi'}); step(x.get('error') == 403 if isinstance(x, dict) else False, 'a stranger cannot write under a clip of somebody who is 15'); r.close(); a.close()

@part
def invite(b): # the plan link is the invite: from the outcome to a member who has the plan. Needs src/invite.js from NEEDS.md
    if 'PLAN' not in open(ROOT + '/src/invite.js').read(): print('  invite: SKIPPED, src/invite.js does not take plan links yet'); return
    scene(); run("insert into private.plans(token,host,eat_at,closes_at) select 'tokAbcdefghijklmnopqrst4',id,now()+interval '4 hours',now()+interval '3 hours' from public.profiles where username='test.ana'"); run("insert into private.plan_options(plan_id,place_id,pos,meters) select p.id,a.id,row_number() over (order by a.osm_id),100 from private.plans p, public.places a where a.osm_id in ('node/901','node/902')")
    g = Phone(b, tag='nina', geo=None).go('/t#tokAbcdefghijklmnopqrst4'); g.vote(['Sakura'], 'Nina'); step(wait(lambda: 'You’re in, Nina' in g.text()), 'voted as a guest'); run("update private.plans set closes_at=now()"); sent = []; g.g.on('request', lambda q: 'functions/v1/account' in q.url and q.method == 'POST' and sent.append(json.loads(q.post_data)['code'])); g.b('Join ScrollBite').click(timeout=12000); g.g.get_by_role('dialog').get_by_role('button', name='Join', exact=True).click(); g.g.get_by_label('Your name').fill('Nina New'); g.g.get_by_label('Username').fill('nina.n'); g.g.get_by_label('Email').fill('nina@example.com'); g.g.get_by_label('Password').fill('password1'); T.born(g.g); g.b('Join', True).click()
    step(wait(lambda: sent == ['tokAbcdefghijklmnopqrst4']), f'the plan link goes out as her invite, letter for letter {sent}'); step(sql("select public.invite_ok('tokAbcdefghijklmnopqrst4') a, public.claim_invite('tokAbcdefghijklmnopqrst4') b") == [{'a': True, 'b': 'tester'}], 'and the real SQL takes it'); g.close() # the sign-up itself is pretended by the fake server, which knows only TEST-CODE

@part
def leaks(b): # two accounts and a script against the real server: what can somebody learn who should not?
    scene(kid=True); pals(('me', 'ana'), ('me', 'kid'), ('ana', 'bo')); P = lambda u: sql(f"select {IS(u)} id")[0]['id']; g, S, C = rpc, 'rpc/', '2222'
    c = g('me', S + 'chat_open', {'p_friend': P('ana')})['chat']; g('me', S + 'chat_say', {'p_chat': c, 'p_id': '11111111-1111-4111-8111-111111111111', 'p_ready': 'tonight'}); g('ana', S + 'chat_read', {'p_chat': c}); g('ana', S + 'chat_set', {'p_chat': c, 'p_muted': True})
    step(all(x['user_id'] == P('me') for x in g('me', 'chat_people?select=user_id,read_at,muted', None)), 'no "seen at", and nobody learns that they were muted'); inbox = json.dumps(g('me', S + 'my_chats', {})); step('read_at' not in inbox and 'online' not in inbox, 'the inbox does not say either')
    # a plan with an adult who does not know Mia (15)
    pl = g('me', S + 'plan_make', {'p_places': [sql("select id from public.places where osm_id='node/901'")[0]['id']], 'p_eat_at': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime(time.time() + 7200))}); o = [sql("select id from public.places where osm_id='node/901'")[0]['id']]
    for i, u in enumerate(('kid', 'ana')): g(u, S + 'plan_vote', {'p_token': pl['token'], 'p_voter': f'voter-key-000000000000000{i}', 'p_name': None, 'p_picks': o, 'p_answer': 'vote'})
    t = json.dumps(g('ana', S + 'my_chats', {})); step('Mia' in t and 'Lopez' not in t and 'test.kid' not in t, 'in a plan a stranger learns the first name of a 15 year old, not her name, username or photo'); step(g('ana', f"profiles?select=name&id=eq.{P('kid')}", None) == [], 'and cannot open her page'); step(not any(v['user_id'] == P('kid') for v in g('ana', S + 'friend_visits', {})), 'nor see where she was')
    pc = next(x for x in g('me', S + 'my_chats', {}) if x['kind'] == 'plan')['id']; step(g('ana', S + 'chat_say', {'p_chat': pc, 'p_id': '22222222-2222-4222-8222-222222222222', 'p_body': 'where do you live'})['reason'] == 'ready_only', 'an adult cannot write own words into a chat with her')
    guest = json.dumps(g(None, S + 'plan_see', {'p_token': pl['token']})); step(not any(P(u) in guest for u in ('me', 'ana', 'kid')) and 'Silva' not in guest and 'test.' not in guest, 'the link shows no ids, no last names, no usernames'); step(all(g(None, x, None).get('error') for x in ('messages?select=*', 'chats?select=*', 'chat_people?select=user_id', 'profiles?select=name')) , 'a guest reads no chats and no people'); step(g('cy', 'messages?select=body', None) == [] and g('cy', S + 'chat_say', {'p_chat': c, 'p_id': '33333333-3333-4333-8333-333333333333', 'p_ready': 'tonight'})['reason'] == 'closed', 'nor does somebody else with an account'); step(g('me', S + 'chat_open', {'p_friend': P('cy')})['reason'] == 'friends', 'no chat with somebody who is not a friend')
    step(g('me', S + 'find_person', {'p_username': 'test.k'}) == [], 'no search by the first letters')
    # not shared, and only later
    step(not any(v['user_id'] == P('kid') for v in g('me', S + 'friend_visits', {})) or sql(f"select shared from public.checkins where user_id={IS('kid')}")[0]['shared'], 'visits of somebody under 18 show only when she turned it on'); run(f"insert into public.checkins(user_id,place_id) values({IS('ana')},(select id from public.places where osm_id='node/902'))"); step(not any(v['place_id'] == sql("select id from public.places where osm_id='node/902'")[0]['id'] for v in g('me', S + 'friend_visits', {})), 'a friend who is there right now: nobody is told')
    # blocked
    g('ana', S + 'chat_say', {'p_chat': c, 'p_id': '44444444-4444-4444-8444-444444444444', 'p_ready': 'thanks'}); run(f"insert into public.blocks(blocker,blocked) values({IS('me')},{IS('ana')})"); no, un = g('ana', S + 'chat_open', {'p_friend': P('me')}), g('ana', S + 'chat_open', {'p_friend': P('cy')}); step(no == un == {'ok': False, 'reason': 'friends'}, 'blocked and not friends answer the same'); step(not any(x['id'] == c for x in g('ana', S + 'my_chats', {})), 'the thread is gone for the blocked one'); step(all(m['from_id'] == P('ana') for m in g('ana', 'messages?select=from_id', None)), 'and so are the words of who blocked'); step(g('ana', S + 'chat_mark', {'p_message': '11111111-1111-4111-8111-111111111111', 'p_mark': 'laugh'}).get('error'), 'no reactions either'); step(g('ana', S + 'plan_see', {'p_token': pl['token']})['ok'] is False, 'nor the plan'); step(g('ana', S + 'find_person', {'p_username': 'test.me'}) == [] and g('ana', f"profiles?select=name&id=eq.{P('me')}", None) == [] and not any(v['user_id'] == P('me') for v in g('ana', S + 'friend_visits', {})), 'nor the page, the name or the visits')
    # thrown out by Rafael
    run(f"update public.profiles set banned=true where username='test.kid'"); t = json.dumps(g('me', S + 'my_chats', {})); step('Mia' not in t, 'somebody who was removed is in no list'); step(g('kid', S + 'my_chats', {}) == [] and g('kid', S + 'chat_open', {'p_friend': P('me')})['reason'] == 'signin' and g('kid', 'messages?select=id', None) == [], 'and reads and writes nothing')

@part
def fit(b): # every new page at every size: nothing under 12px, nothing under 44 to tap, nothing over the edge
    scene(kid=True); pals(('me', 'ana'), ('me', 'bo'), ('me', 'cy')); run("insert into private.plans(token,host,eat_at,closes_at) select 'tok-abcdefghijklmnopqrst4',id,now()+interval '4 hours',now()+interval '3 hours' from public.profiles where username='test.ana'"); run("insert into private.plan_options(plan_id,place_id,pos,meters) select p.id,a.id,row_number() over (order by a.osm_id),100 from private.plans p, public.places a where a.osm_id like 'node/90%'"); run(f"insert into private.plan_asked select id,{IS('me')} from private.plans")
    run(f"insert into public.sends(from_id,to_id,place_id,note) select {IS('ana')},{IS('me')},id,'You''d love this' from public.places where osm_id='node/106' or osm_id='node/902'")
    for W, H in ((320, 568), (360, 740), (390, 664), (430, 932), (844, 390), (768, 1024), (1280, 800)):
        touch = W < 768 or H < 500; x = Phone(b, 'me', W=W, H=H, tag=f'{W}'); g = Phone(b, W=W, H=H, tag=f'{W} guest', geo=None)
        def look(p, n): p.shot(f'fit_{W}_{n}'); T.check(p.g, f'{W}x{H} {n}', touch, skip_text=n in ('vote', 'voted', 'settled')) # food lies over the letters there on purpose
        g.go('/t#tok-abcdefghijklmnopqrst4'); look(g, 'vote'); g.vote(['Sakura'], 'Kim'); g.g.wait_for_timeout(700); look(g, 'voted'); g.go('/u/test.me'); look(g, 'invited')
        for path, n in (('/friends', 'friends'), ('/chat', 'chats'), ('/u/test.ana', 'person')): x.go(path, 1500); look(x, n)
        cid = json.loads(json.dumps(rpc('me', 'rpc/chat_open', {'p_friend': sql(f"select {IS('ana')} id")[0]['id']})))['chat']; x.go('/chat/' + cid, 1500); look(x, 'chat')
        x.go('/place/node-901', 1200); x.b(re.compile('^Send Gino')).click(); x.g.wait_for_timeout(500); look(x, 'send'); x.g.get_by_test_id('ask-friends').click(); x.g.wait_for_timeout(500); look(x, 'ask'); x.close(); g.close(); run("delete from private.plan_votes")
    run("update private.plans set closes_at=now()"); run("insert into private.plan_votes(plan_id,voter,name,picks,answer) select id,'v'||g,'Kim',array(select place_id from private.plan_options order by pos desc limit 1),'vote' from private.plans,generate_series(1,3) g")
    for W, H in ((320, 568), (390, 664), (844, 390), (1280, 800)): g = Phone(b, W=W, H=H, tag=f'{W} settled', geo=None); g.go('/t#tok-abcdefghijklmnopqrst4', 1200); g.shot(f'fit_{W}_settled'); T.check(g.g, f'{W}x{H} settled', W < 768 or H < 500, True); g.close()

if __name__ == '__main__':
    T.start()
    with sync_playwright() as p:
        b = p.chromium.launch()
        for n, f in PART.items():
            if only and n not in only: continue
            t = time.time()
            try: f(b)
            except Exception as e: T.fail(f'{n} stopped: {str(e)[:500]}')
            print(f'  {n} {time.time() - t:.0f}s, {T.steps[0]} checks so far', flush=True); [c.close() for c in b.contexts]
        b.close()
    for e in dict.fromkeys(T.errs): T.fail('console: ' + e)
    print(f'{T.steps[0]} checks, {len(T.fails)} failed'); sys.exit(1 if T.fails else 0)
