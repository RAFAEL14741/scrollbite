#!/usr/bin/env python3
"""The practice chat (/chat/practice) on the REAL SQL with the chat switch OFF, as on the live server: a made-up friend, on this phone only.
  SB_PORT=5740 SB_TEMPLATE=fix3 python3 test/try_chat.py [--nobuild] [--only=round,doors,...] [--out=DIR]      Exit code 1 when anything fails."""
import os, re, sys, time
HERE = os.path.dirname(os.path.abspath(__file__)); only = next((a.split('=')[1].split(',') for a in sys.argv if a.startswith('--only=')), None); out = next((a.split('=')[1] for a in sys.argv if a.startswith('--out=')), '/tmp/scrollbite-trychat')
import types; Q = types.ModuleType('people'); Q.__file__ = os.path.join(HERE, 'people.py'); exec(compile(open(Q.__file__).read().split("if __name__ == '__main__'")[0], Q.__file__, 'exec'), Q.__dict__) # its phones and its server
from playwright.sync_api import sync_playwright
T, step, wait, Phone, run, sql, IS, F = Q.T, Q.step, Q.wait, Q.Phone, Q.run, Q.sql, Q.IS, Q.F
Q.out = out; os.makedirs(out, exist_ok=True); PART = {}
def part(f): PART[f.__name__] = f; return f
SERVER = re.compile(r'/(rest|storage|functions)/')
def listen(x): x.asked = []; x.g.on('request', lambda r: SERVER.search(r.url) and x.asked.append(r.method + ' ' + r.url.replace(F, ''))); return x
def settled(x): # the app itself asks for its places and clips at the start. Practice starts counting when that is over.
    n = -1
    while n != len(x.asked): n = len(x.asked); x.g.wait_for_timeout(1500)
    x.asked.clear()
def fresh(b, W, H, **k): # a phone that never saw the app: nothing in storage
    c = T.ctx_of(b, W, H, geo=None, **k); p = Phone.__new__(Phone); p.c, p.g, p.who = c, T.page_of(c, f'guest {W}'), None; p.c.add_init_script("window.__shared=[];navigator.share=async x=>{window.__shared.push(x)}"); return listen(p)
bubbles = lambda x: x.g.locator('.ch-in [data-testid=msg]'); hers = lambda x: x.g.locator('.ch-in [data-testid=msg]:not([data-mine])')
def said(x, f, s=9): # do f, then wait for her answer: a new bubble on her side. -> its words
    n = hers(x).count(); f(); step(wait(lambda: hers(x).count() > n, s), 'she answers'); return hers(x).last.inner_text().strip()
def server_empty(): step(sql("select (select count(*) from public.messages)+(select count(*) from public.chats)+(select count(*) from private.plans)+(select count(*) from private.plan_votes) n") == [{'n': 0}], 'the server has no chat, no message, no plan')

def whole(b, W, H, motion='reduce'):
    Q.scene(demo=True, flags={'chat': False}); x = fresh(b, W, H, motion=motion); t = f'{W}'; look = lambda n, text=True: (x.shot(f'{t}_{n}'), T.check(x.g, f'{W}x{H} {n}', True, skip_text=not text))
    x.g.goto(T.BASE + '/chat/practice'); x.g.get_by_test_id('chat').wait_for(); step(wait(lambda: bubbles(x).count() == 2), 'she starts: a line and a place'); step('Demo friend. Only on this phone.' in x.text(), 'the header says what this is'); step('Maya' in x.text().title(), 'and who'); settled(x); look('1_open')
    # words, a ready line, a place, a clip
    a = said(x, lambda: (x.g.get_by_label('Your message').fill('hey, 7:30 tonight?'), x.g.keyboard.press('Enter'))); step(x.g.get_by_test_id('msg').filter(has_text='7:30').count() == 1, 'my words are there once'); look('2_words')
    b2 = said(x, lambda: x.b('I’m in for Demo Pizza').click()); step(x.b('Go there: Demo Pizza').count() == 1, 'I’m in: the card is the way there now'); step(a != b2, 'not the same line twice'); step(wait(lambda: x.g.locator('[data-mine] .ch-marks [data-m=yes]').count() == 1), 'she puts a sticker on it'); step(wait(lambda: 'Dev and Nia' in x.text()), 'and tells what else there is')
    x.b('Send a place').click(); x.g.wait_for_timeout(500); look('3_sheet'); step('Test ' not in x.text() and 'Gino' not in x.text(), 'only made-up places to send'); c3 = said(x, lambda: x.g.get_by_role('dialog').get_by_role('button', name=re.compile('^Demo Noodles|Demo Noodles Noodles')).first.click()); step(x.g.get_by_test_id('place-card').count() == 2, 'a place is a card'); step(b2 != c3, f'she says something about it: {c3}'); look('4_place')
    x.b('Send a place').click(); d4 = said(x, lambda: x.b(re.compile('^Send the clip Sliced steak')).click()); step(x.g.locator('[data-testid=place-card] img').count() >= 1, 'a clip is a card with its picture'); step(c3 != d4, f'and about a clip: {d4}'); look('5_clip')
    q = x.g.locator('.ch-chip').first; w = q.inner_text(); said(x, lambda: q.click()); step(x.g.locator('[data-mine] .ch-bubble').filter(has_text=w).count() >= 1, f'a ready line goes with one tap: {w}')
    # react, take back
    hers(x).last.locator('.ch-hold').dblclick(); x.g.get_by_role('dialog').wait_for(); step(x.b('Report').count() == 0, 'nobody to report'); x.shot(f'{t}_6_react'); x.b('Funny').click(); step(wait(lambda: hers(x).last.locator('.ch-marks [data-m=laugh]').count() == 1), 'a sticker on hers')
    x.g.get_by_label('Your message').fill('wrong chat sorry'); x.g.keyboard.press('Enter'); m = x.g.get_by_test_id('msg').filter(has_text='wrong chat'); m.wait_for(); n = hers(x).count(); x.g.wait_for_timeout(400); m.locator('.ch-hold').focus(); x.g.keyboard.press('Enter'); x.b('Take it back').click(); step(wait(lambda: m.count() == 0), 'taken back'); x.g.wait_for_timeout(4000); step(hers(x).count() == n, 'and she does not answer it')
    x.g.get_by_label('Your message').fill('call 215 555 0101'); x.g.keyboard.press('Enter'); step(wait(lambda: 'No links or phone numbers' in x.text()), 'a phone number does not go, as in the real chat'); x.b('Remove', True).click()
    # the vote
    x.g.get_by_test_id('practice-plan').click(); x.g.wait_for_timeout(600); look('7_ask'); step('Demo Noodles' in x.text() and 'Demo Grill' in x.text(), 'the places we talked about are on the plates'); x.b('Ask them').click(); x.g.get_by_test_id('plan').wait_for(); step(x.g.evaluate('__shared.length') == 0, 'no share sheet: nobody gets a link'); step(x.b('Demo, what is this?').count() == 1, 'the vote says Demo'); x.g.wait_for_timeout(700); look('8_vote', False)
    x.band('Demo Noodles').click(); x.b('Send my vote').click(); step(wait(lambda: 'Maya' in x.text() and 'Dev' in x.text() and 'Nia' in x.text(), 12), 'the three vote, one after the other'); x.g.wait_for_timeout(500); look('9_voted', False)
    x.b(re.compile('^Make it ')).click(); x.g.get_by_test_id('plan-settled').wait_for(); x.g.wait_for_timeout(700); win = x.g.get_by_test_id('plan-settled').get_attribute('data-key'); step(win.startswith('demo-'), f'a winner: {win}'); step(x.g.evaluate("(e=>{const r=e.getBoundingClientRect();return r.width>=innerWidth-1&&r.height>=innerHeight-1})(document.querySelector('[data-testid=plan-settled]'))"), 'it fills the screen'); step('Join ScrollBite' not in x.text() and x.g.get_by_role('link', name='Add to calendar').count() == 0, 'no calendar entry and no invite for a made-up dinner'); look('10_winner', False)
    # a restart keeps all of it. Then there, and all the way back.
    n = x.g.url; x.g.reload(); x.g.get_by_test_id('plan-settled').wait_for(); step(x.g.get_by_test_id('plan-settled').get_attribute('data-key') == win, 'a reload keeps the winner'); step('#practice-' in n, 'its address is a practice one'); settled(x)
    x.b(re.compile('^Go there')).click(); x.g.wait_for_url(f'**/go/{win}'); x.g.get_by_test_id('go').wait_for(); step('This is practice' in x.text(), 'the way to a demo place'); x.b('Back').click(); x.g.get_by_test_id('plan-settled').wait_for(); x.b('Talk about it').click(); x.g.get_by_test_id('chat').wait_for(); step(wait(lambda: 'It’s settled' in x.text()), 'the chat knows it'); x.g.wait_for_timeout(500); look('11_after')
    k = bubbles(x).count(); x.g.reload(); x.g.get_by_test_id('chat').wait_for(); step(wait(lambda: bubbles(x).count() == k), 'a reload keeps the messages'); settled(x)
    x.b('Start over').click(); step(wait(lambda: bubbles(x).count() == 2 and 'Ask all three' in x.text()), 'Start over: one tap, from the beginning'); x.g.wait_for_timeout(4500); step(bubbles(x).count() == 2, 'and nothing old comes in after it'); x.b('Back').click(); step(wait(lambda: x.g.get_by_test_id('chat').count() == 0), 'and there is a way back')
    x.g.wait_for_timeout(300); return x

@part
def round390(b): x = whole(b, 390, 844); server_empty(); log(x); x.close()
@part
def round320(b): x = whole(b, 320, 568, 'no-preference'); server_empty(); log(x); x.close()
def log(x): # what left the phone while practising. Whatever the app asks for itself has no word of this in it.
    bad = [l for l in T.log() if re.search(r'chat_|plan_|my_plans|my_chats|messages|report_message|practice', l['url'] + l['body'])]; step(not bad, f'not one request about chats or plans, from start to end {bad[:2]}')

@part
def silent(b): # nothing at all leaves the phone: every road to the server is cut and counted while somebody practises
    Q.scene(demo=True, flags={'chat': False}); x = fresh(b, 390, 844); x.g.goto(T.BASE + '/chat/practice'); x.g.get_by_test_id('chat').wait_for(); x.g.wait_for_timeout(8000); settled(x); x.g.route(SERVER, lambda r: r.abort())
    said(x, lambda: x.b('I’m in for Demo Pizza').click()); x.b('Send a place').click(); said(x, lambda: x.b(re.compile('^Send the clip')).first.click()); x.g.get_by_test_id('practice-plan').click(); x.b('Ask them').click(); x.band('Demo Pizza').click(); x.b('Send my vote').click(); step(wait(lambda: 'Nia' in x.text(), 12), 'votes without a server'); x.b('More about this plan').click(); x.b('Take a name off').click(); x.g.get_by_role('dialog').get_by_role('button', name='Dev').click(); step(wait(lambda: 'Dev' not in x.text()), 'a name comes off'); x.b('More about this plan').click(); x.b('Try other places').click(); x.g.wait_for_timeout(400); x.b('Add Demo Sushi', True).click(); x.b('Add Demo Curry', True).click(); x.b('Ask again').click(); step(wait(lambda: x.band('Demo Sushi').count() == 1), 'other places'); x.band('Demo Sushi').click(); x.b('Send my vote').click(); wait(lambda: 'Nia' in x.text(), 12); x.g.wait_for_timeout(500); x.shot('again'); x.b(re.compile('^Make it ')).click(); x.g.get_by_test_id('plan-settled').wait_for(); x.b('Go there').first.click(); x.g.get_by_test_id('go').wait_for(); x.b('Back').click(); x.b('Talk about it').click(); x.b('Start over').click(); x.g.wait_for_timeout(6000)
    step(x.asked == [], f'zero requests to the server in the whole practice {x.asked[:3]}'); x.g.unroute(SERVER)
    # no signal at all: the app is open, the practice goes on
    x.c.set_offline(True); step(len(said(x, lambda: x.b('I’m in for Demo Pizza').click())) > 0, 'also without any signal'); x.c.set_offline(False); x.close()

@part
def doors(b): # who sees the way in, with the switch off (live) and on
    Q.scene(demo=True, flags={'chat': False}); g = fresh(b, 390, 844); g.go('/friends', 1500); d = g.b('Practice chat with Maya'); step(d.count() == 1, 'a guest: on Friends, next to Maya (Demo)'); d.scroll_into_view_if_needed(); g.shot('door_friends'); d.click(); g.g.get_by_test_id('chat').wait_for(); g.b('Back').click(); step(wait(lambda: g.g.url.endswith('/friends')), 'and back to Friends')
    g.go('/chat', 1500); row = g.g.get_by_test_id('practice-row'); step(row.count() == 1 and 'Demo' in row.inner_text() and 'open soon' in g.text().lower(), 'Chats: open soon, and one row tagged Demo'); g.shot('door_chats_off'); T.check(g.g, 'chats off', True); row.get_by_role('button').click(); g.g.get_by_test_id('chat').wait_for(); g.close()
    r = listen(Phone(b, 'me', tag='rafa')); r.go('/chat', 1800); step(r.g.get_by_test_id('chat-row').count() == 1 and r.g.get_by_test_id('practice-row').count() == 1, 'a real account, switch off: the practice row and no other chat'); r.go('/friends', 1800); step(r.b(re.compile('^(Write to|Chats)')).count() == 0, 'no door to real chats'); u = sql("select gen_random_uuid() id")[0]['id']; r.go('/chat/' + u, 1200); step('open soon' in r.text().lower(), 'a link to a real chat still says so'); step(not [a for a in r.asked if re.search('my_chats|chat_', a)], 'and nothing of chat is asked')
    Q.pals(('me', 'ana'), ('me', 'bo')); r.go('/friends', 1800); step(r.b('Practice chat with Maya').count() == 0, 'somebody with real friends does not find Maya on Friends')
    T.post('/__run', {'q': "update private.settings set value='true' where key='chat'"}); c = Q.rpc('me', 'rpc/chat_open', {'p_friend': sql(f"select {IS('ana')} id")[0]['id']})['chat']; Q.rpc('ana', 'rpc/chat_say', {'p_chat': c, 'p_id': '11111111-1111-4111-8111-111111111111', 'p_ready': 'tonight'})
    r.go('/chat', 1800); l = r.g.get_by_test_id('chat-row'); step(l.count() == 2 and 'Ana' in l.first.inner_text() and 'Maya' in l.last.inner_text(), 'switch on: real chats first, the practice last'); r.shot('door_chats_on'); r.go('/chat/practice', 1500); r.asked.clear(); r.g.wait_for_timeout(9000); step(not [a for a in r.asked if re.search('messages|chat_', a)], f'a practice chat that stays open asks the server nothing {r.asked[:3]}')
    r.go('/chat/' + c, 1200); step(r.g.get_by_test_id('practice-plan').count() == 0 and r.b('More about this chat').count() == 1 and 'Demo friend' not in r.text(), 'the real chat has none of it'); r.shot('real_chat')
    r.g.evaluate("(()=>{const k=Object.keys(localStorage).find(k=>/^sb-demo-v1:(?!practice)/.test(k))||'sb-demo-v1:'+JSON.parse(localStorage['scrollbite-auth']).user.id;localStorage[k]=JSON.stringify({...JSON.parse(localStorage[k]||'{}'),hidden:true})})()"); r.go('/chat', 1800); step(r.g.get_by_test_id('practice-row').count() == 0 and r.g.get_by_test_id('chat-row').count() == 1, 'demo hidden: the row is gone'); r.close()

@part
def mine(b): # joining takes it along, signing out leaves nothing
    Q.scene(demo=True, flags={'chat': False}); r = fresh(b, 390, 844); r.go('/chat/practice', 1200); r.b('I’m in for Demo Pizza').click(); wait(lambda: hers(r).count() > 2); n = bubbles(r).count(); T.login(r.g); r.go('/chat/practice', 1500); step(bubbles(r).count() >= n and r.g.locator('[data-mine]').count() >= 1, 'after signing in my messages are still mine'); r.go('/settings', 1000); r.b('Sign out').first.click(); r.g.wait_for_timeout(700); (r.g.get_by_role('dialog').get_by_role('button', name='Sign out').click() if r.g.get_by_role('dialog').count() else None); wait(lambda: r.g.evaluate("!localStorage['scrollbite-auth']")); r.g.wait_for_timeout(500); step(r.g.evaluate("!Object.keys(localStorage).some(k=>/practice/.test(k))"), 'signing out: nothing of it stays'); r.close()

@part
def sizes(b):
    Q.scene(demo=True, flags={'chat': False})
    for W, H in ((360, 740), (844, 390), (768, 1024), (1280, 800)):
        x = fresh(b, W, H); touch = W < 768 or H < 500; x.go('/chat/practice', 1500); x.shot(f'fit_{W}_chat'); T.check(x.g, f'{W}x{H} chat', touch); x.b('Send a place').click(); x.g.wait_for_timeout(500); x.shot(f'fit_{W}_sheet'); T.check(x.g, f'{W}x{H} sheet', touch); x.b('Close').first.click(); x.g.wait_for_timeout(400); x.g.get_by_test_id('practice-plan').click(); x.g.wait_for_timeout(500); x.shot(f'fit_{W}_ask'); T.check(x.g, f'{W}x{H} ask', touch); x.close()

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
