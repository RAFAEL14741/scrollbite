#!/usr/bin/env python3
"""What friends hit on Dec 23 2026, on an iPhone's user agent: every page of Settings opens (guest and member), a broken screen has a way out,
the feed goes back to your card when the phone throws it to the top, the wanted ways up still work, Back answers on a page that is still rolling.
Page and server up first: wk/up.sh 5880.   SB_PORT=5880 python3 test/jump.py"""
import json, os, sys, urllib.request
from playwright.sync_api import sync_playwright
F = f"http://localhost:{os.environ.get('SB_PORT', '5880')}"; B = f"http://localhost:{int(F[-4:]) + 1}"; bad = []; n = 0
UA = {'safari': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1',
      'insta': 'Mozilla/5.0 (iPhone; CPU iPhone OS 27_2_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/24B156 Instagram 459.1.0.33.64 (iPhone17,5; iOS 27_2_1)'}
def ok(c, w):
    global n; n += 1; print(('  ok  ' if c else ' FAIL ') + w); c or bad.append(w)
urllib.request.urlopen(urllib.request.Request(F + '/__reset', data=json.dumps({'scene': 'full', 'demo': True}).encode(), headers={'content-type': 'application/json'})).read()
with sync_playwright() as p:
    b = p.chromium.launch()
    for ua in UA:
        for who in ('guest', 'member'):
            if ua == 'insta' and who == 'member': continue
            c = b.new_context(viewport={'width': 390, 'height': 753}, user_agent=UA[ua], has_touch=True, is_mobile=True, service_workers='block'); g = c.new_page(); errs = []; g.on('pageerror', lambda e: errs.append(str(e)[:120]))
            c.add_init_script("try{localStorage['sb-phone-v1'] ||= '{\"duelled\":true,\"swiped\":true}'}catch{}")
            if who == 'member':
                g.goto(B + '/signin'); g.get_by_label('Email').fill('testbo@example.com'); g.locator('input[name=password]').fill('password1'); g.locator('button[type=submit]').click(); g.wait_for_function("!/signin/.test(location.pathname)")
            for path in ('/settings', '/settings/help', '/settings/privacy', '/settings/blocked', '/settings/checkin', '/settings/look', '/settings/eating', '/settings/rules', '/you', '/friends', '/discover', '/map', '/pick', '/create', '/checkin', '/try', '/join', '/place/demo-pizza', '/u/demo.maya'):
                g.goto(B + path + '#now=18:30'); g.wait_for_timeout(700); t = g.inner_text('body')
                ok('on us' not in t and len(t.strip()) > 20 and not errs, f'{ua} {who} {path}' + (f' {errs}' if errs else '')); errs.clear()
            g.goto(B + '/settings#now=18:30')
            if g.get_by_role('button', name='Help').count():
                g.get_by_role('button', name='Help').last.click(); g.wait_for_timeout(900); ok(g.get_by_test_id('settings-help').count() == 1, f'{ua} {who}: Settings, Help')
            c.close()
    c = b.new_context(viewport={'width': 390, 'height': 753}, user_agent=UA['insta'], has_touch=True, is_mobile=True, service_workers='block', reduced_motion='no-preference'); g = c.new_page()
    c.add_init_script("try{localStorage['sb-phone-v1'] ||= '{\"duelled\":true,\"swiped\":true}'}catch{}"); g.goto(B + '/#now=18:30'); g.wait_for_selector('.cell'); g.wait_for_timeout(1500)
    st = lambda: g.evaluate("(()=>{const e=document.querySelector('.feed');return [Math.round(e.scrollTop/e.clientHeight*100)/100, e.children.length]})()")
    long = st()[1]; ok(long > 12, f'{long} cards'); ok(g.evaluate("[...document.querySelector('.feed').children].every(e=>e.className==='cell'&&e.children.length===1)"), 'every card in a cell of its own')
    g.evaluate("window.cells=[...document.querySelector('.feed').children]")
    for i in range(1, 9): g.evaluate(f"(()=>{{const e=document.querySelector('.feed');e.scrollTo({{top:{i}*e.clientHeight,behavior:'instant'}})}})()"); g.wait_for_timeout(60)
    g.wait_for_timeout(500); ok(st()[0] == 8, f'on card 8: {st()}'); ok(g.evaluate("[...document.querySelector('.feed').children].filter(e=>window.cells.includes(e)).length") == long, 'no cell was swapped on the way')
    for k in range(3):
        g.evaluate("document.querySelector('.feed').scrollTo({top:0,behavior:'instant'})"); g.wait_for_timeout(250); ok(st()[0] == 8, f'thrown to the top {k + 1}: back on card 8, {st()}')
    g.evaluate("(()=>{const e=document.querySelector('.feed');e.style.display='none';e.offsetHeight;e.style.display=''})()"); g.wait_for_timeout(400); ok(st()[0] == 8, f'the list was gone for a moment: {st()}')
    g.locator('[data-nav] button, nav button').filter(has_text='Watch').first.tap(); g.wait_for_timeout(2500); ok(st()[0] == 0, f'the Watch tab still goes to the top: {st()}')
    g.goto(B + '/place/demo-pizza#now=18:30'); g.wait_for_timeout(900); r = g.get_by_role('button', name='Back', exact=True).first.bounding_box(); x, y = r['x'] + 14, r['y'] + 30
    # a tap whose click the phone swallows: only the touches arrive
    g.evaluate("""([x,y])=>{const e=document.elementFromPoint(x,y),t=new Touch({identifier:1,target:e,clientX:x,clientY:y});e.dispatchEvent(new TouchEvent('touchstart',{bubbles:true,cancelable:true,touches:[t],changedTouches:[t]}));e.dispatchEvent(new TouchEvent('touchend',{bubbles:true,cancelable:true,touches:[],changedTouches:[t]}))}""", [x, y])
    g.wait_for_timeout(900); ok('/place/' not in g.url, f'Back on a rolling page: {g.url[21:]}')
    g.goto(B + '/discover#now=18:30'); g.wait_for_timeout(500); g.goto(B + '/settings#now=18:30'); g.wait_for_timeout(700); g.get_by_role('button', name='Help').last.click(); g.wait_for_timeout(800); g.get_by_role('button', name='Back', exact=True).last.tap(); g.wait_for_timeout(1200); ok(g.url.split('#')[0].endswith('/settings'), f'a normal tap on Back goes back once: {g.url[21:]}')
print(f'{n} checks, {len(bad)} failed'); [print('  ', x) for x in bad]; sys.exit(bool(bad))
