#!/usr/bin/env python3
"""Pickup ordering at the demo shop, the whole walk in Chromium at 390x844 and 320x568: order, pay, code, accept, ready, wrong code, right code, refund, decline, card declined.
  npx vite build --mode fake --outDir C:/tmp/sb-join --emptyOutDir
  python3 test/orders.py [--dist=C:/tmp/sb-join] [--out=C:/tmp/sb-orders] [--port=5700]      Exit code 1 when anything fails.
A file server of its own: ordering needs no other server (every other request is refused). Real Stripe, Safari and phones are NOT covered here."""
import functools, http.server, os, re, sys, threading, types
from playwright.sync_api import sync_playwright, expect
opt = {a.split('=')[0]: a.split('=', 1)[1] for a in sys.argv[1:] if '=' in a}; sys.argv = sys.argv[:1]
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); DIST = opt.get('--dist', 'C:/tmp/sb-join'); OUT = opt.get('--out', 'C:/tmp/sb-orders'); PORT = int(opt.get('--port', 5700)); BASE = f'http://localhost:{PORT}'
T = types.ModuleType('tour'); T.__file__ = os.path.join(ROOT, 'tour.py') # its checks (12px, 44px, sideways, covered, forbidden words), without running it
exec(compile(open(T.__file__, encoding='utf-8').read().split('\nstart(); only')[0], T.__file__, 'exec'), T.__dict__); step = T.step
os.makedirs(OUT, exist_ok=True); expect.set_options(timeout=9000)

class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def send_head(self):
        if not os.path.isfile(self.translate_path(self.path)): self.path = '/index.html'
        return super().send_head()
srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(H, directory=DIST)); threading.Thread(target=srv.serve_forever, daemon=True).start()

def walk(b, W, HH):
    tag = f'{W}x{HH}'; n = [0]
    c = b.new_context(viewport={'width': W, 'height': HH}, has_touch=True, is_mobile=True, reduced_motion='reduce', service_workers='block'); c.set_default_timeout(9000)
    c.add_init_script("try{localStorage['sb-phone-v1'] ||= '{\"duelled\":true,\"swiped\":true,\"filmed\":true,\"front\":\"seen\"}'}catch{}")
    you, shop = T.page_of(c, tag + ' you'), T.page_of(c, tag + ' shop') # two tabs of one phone: the stand-in keeps orders there
    c.route(lambda u: not u.startswith(BASE), lambda r: r.abort())
    top = lambda pg: pg.locator('[data-page]').last
    def shot(pg, name, skip=False): # skip = words lie on a photo by design there
        pg.wait_for_timeout(450); n[0] += 1; pg.screenshot(path=f'{OUT}/{tag}_{n[0]:02}_{name}.png'); T.check(pg, f'{tag} {name}', True, skip)
    def says(pg, text, what): 
        try: expect(top(pg).get_by_text(text).locator('visible=true').first).to_be_visible(); step(True, what)
        except AssertionError: step(False, f'{tag}: {what}: no {text!r} at {pg.url}'); pg.screenshot(path=f'{OUT}/{tag}_FAIL_{T.steps[0]}.png')
    has = lambda pg: top(pg).inner_text()
    btn = lambda pg, name, exact=False: T.B(pg, name, exact).last
    def order(dish='^Cheeseburger', more=0, note='', name='Test Sam'): # from the menu to the payment page
        you.goto(BASE + '/order/demo'); you.locator('.ord-dish').first.wait_for(); btn(you, re.compile(dish)).click(); d = you.get_by_role('dialog'); d.wait_for()
        for _ in range(more): d.get_by_role('button', name='One more').click()
        if note: d.locator('textarea').fill(note)
        if note: shot(you, 'dish')
        d.get_by_role('button', name='Add to order').click(); d.wait_for(state='detached')
        you.get_by_label('Name for pickup').fill(name); you.get_by_test_id('sums').scroll_into_view_if_needed(); you.wait_for_timeout(700)
        if btn(you, 'See your order').count() and btn(you, 'See your order').is_visible(): btn(you, 'See your order').click(); you.wait_for_timeout(700)
        if note: shot(you, 'your_order')
        t = you.get_by_test_id('sums').inner_text(); btn(you, re.compile(r'^Pay \$')).click(); you.wait_for_url(re.compile('/order/demo/pay/')); return t
    def paid(): btn(you, 'Card works').click(); you.wait_for_url(re.compile(r'/order/demo/[0-9a-f]{32}$'))
    code = lambda: you.evaluate("JSON.parse(localStorage['sb-orders']).find(o=>location.pathname.endsWith(o.id)).code")
    try:
        # the ways in, and no way in at any other place
        you.goto(BASE + '/place/demo-pizza'); you.get_by_test_id('place').wait_for(); you.wait_for_timeout(500); step(btn(you, 'Order for pickup').count() == 0, f'{tag}: another demo place has no order button')
        you.goto(BASE + '/order/node-101'); says(you, 'No orders here', 'a real place takes no orders'); you.goto(BASE + '/orders/node-101'); says(you, 'No orders here', 'and has no shop screen')
        you.goto(BASE + '/place/demo-burger/menu'); btn(you, 'Order this').wait_for(); shot(you, 'dish_menu', True); btn(you, 'Order this').click(); d = you.get_by_role('dialog'); d.wait_for(); step('/order/demo' in you.url, f'{tag}: Order this opens that dish'); d.get_by_role('button', name=re.compile('Close|close')).first.click(); d.wait_for(state='detached')
        you.goto(BASE + '/place/demo-burger'); o = btn(you, 'Order for pickup'); o.scroll_into_view_if_needed(); shot(you, 'place', True); o.click(); you.wait_for_url(re.compile('/order/demo$')); you.locator('.ord-dish').first.wait_for(); shot(you, 'menu'); step('own drivers' in has(you), f'{tag}: one line about their own drivers')
        shop.goto(BASE + '/orders/demo'); says(shop, 'No orders now', 'the shop starts empty'); step('Demo shop' in has(shop), f'{tag}: the shop screen says Demo shop'); shot(shop, 'shop_empty')

        # card declined, then it works
        sums = order(more=1, note='No onions'); m = [round(float(x) * 100) for x in re.findall(r'\$([\d.]+)', sums)]; step(len(m) == 3 and m[1] == (m[0] * 800 + 5000) // 10000 and m[2] == m[0] + m[1], f'{tag}: food + 8% tax = total ({m})')
        step('No money moves' in has(you) and you.locator('[data-page]').last.locator('input').count() == 0, f'{tag}: the payment page says it is a test and has no field'); shot(you, 'pay')
        btn(you, 'Card declined').click(); says(you, 'The card was declined. You were not charged.', 'card declined'); shot(you, 'card_declined'); step(shop.get_by_test_id('shop-order').count() == 0, f'{tag}: the shop never sees it')
        paid(); says(you, 'Waiting for the shop', 'paid: waiting'); shot(you, 'waiting'); step(you.get_by_test_id('code').count() == 0, f'{tag}: no code before the yes')
        # the shop's tab hears of it by itself
        says(shop, 'No onions', 'the order is on the shop screen with its note'); fee = (m[0] * 1000 + 5000) // 10000; step(f'${fee / 100:.2f}' in has(shop), f'{tag}: 10% fee on a first order: {fee}'); step(code() not in shop.evaluate('document.body.innerText').split(), f'{tag}: the shop does not see the code'); shop.wait_for_timeout(4500); shot(shop, 'shop_new') # the message about it is gone by then
        btn(shop, 'Accept Test Sam').click(); says(shop, 'Food is ready', 'accepted'); says(you, 'They said yes', 'the customer sees the yes'); step(you.get_by_test_id('code').locator('strong').inner_text().strip() == code(), f'{tag}: the pickup code'); shot(you, 'code'); step(shop.evaluate("document.activeElement?.dataset.order") is not None, f'{tag}: after Accept the focus is on that order')
        you.goto(BASE + '/order/demo'); r = you.get_by_test_id('my-orders').get_by_role('button'); r.wait_for(); step(r.count() == 1 and 'they said yes' in r.inner_text(), f'{tag}: the menu shows the order under way'); r.evaluate("e => e.scrollIntoView({ block: 'center' })"); shot(you, 'menu_way_back'); r.click(); you.wait_for_url(re.compile(r'/order/demo/[0-9a-f]{32}$')); says(you, 'Your pickup code', 'and leads back to the code')
        btn(shop, 'Food is ready, Test Sam').click(); says(shop, 'Type their code', 'marked ready'); says(you, 'Your food is ready', 'the customer sees ready'); shot(you, 'ready')
        k = code(); wrong = f'{(int(k) + 1) % 10000:04}'; btn(shop, 'Type their code, Test Sam').click(); f = shop.get_by_role('dialog').get_by_label('Code'); f.fill(wrong); shop.get_by_role('dialog').get_by_role('button', name='Picked up').click(); expect(shop.get_by_role('dialog').get_by_text('Wrong code').first).to_be_visible(); step(True, 'wrong code'); shop.wait_for_timeout(100); step(f.evaluate('e => e === document.activeElement'), f'{tag}: after a wrong code you can type again at once'); shot(shop, 'wrong_code'); step(you.locator('[data-state]').last.get_attribute('data-state') == 'ready', f'{tag}: a wrong code changes nothing')
        f.fill(k); shop.get_by_role('dialog').get_by_role('button', name='Picked up').click(); shop.get_by_role('dialog').wait_for(state='detached'); says(you, 'Enjoy your food.', 'right code: picked up'); says(shop, 'Finished', 'in the finished list'); shop.wait_for_timeout(4500); shot(shop, 'shop_done')
        # a second order: no fee, the shop says no
        order(name='Test Kim'); paid(); says(shop, 'No ScrollBite fee', 'no fee on the second order'); btn(shop, 'Decline Test Kim').click(); d = shop.get_by_role('dialog'); d.get_by_role('button', name='Too busy').click(); shot(shop, 'decline'); d.get_by_role('button', name='Decline it').click(); d.wait_for(state='detached'); says(you, 'It did not go through', 'declined'); says(you, 'Too busy', 'with the reason'); says(you, 'You were not charged', 'and nobody was charged'); shot(you, 'declined')
        # refund the first one, after pickup
        btn(shop, 'Refund Test Sam').click(); d = shop.get_by_role('dialog'); d.wait_for(); step(f'${m[2] / 100:.2f}' in d.inner_text() and f'${fee / 100:.2f}' in d.inner_text(), f'{tag}: the refund names all of it and the fee'); shot(shop, 'refund'); d.get_by_role('button', name='Give back').click(); d.wait_for(state='detached'); says(shop, 'Refunded', 'refunded'); shop.wait_for_timeout(4500); shot(shop, 'shop_refunded')
        order(name='Test Lee'); paid(); says(shop, re.compile("ScrollBite's fee is"), 'after a full refund the next order is a first one again'); you.goto(BASE + '/order/demo/' + you.evaluate("JSON.parse(localStorage['sb-orders']).find(o=>o.state==='refunded').id")); says(you, 'The shop gave your money back.', 'the customer sees the refund'); shot(you, 'refunded')
        btn(you, 'Open the shop').click(); you.wait_for_url(re.compile('/orders/demo$')); you.go_back(); says(you, 'Refunded', 'to the shop screen and back')
        # go back from the payment page, and cancel
        order(name='Test Max'); btn(you, 'Go back').click(); you.wait_for_url(re.compile('/order/demo$')); step('Test Max' == you.get_by_label('Name for pickup').input_value(), f'{tag}: Go back keeps the order')
        you.goto(BASE + '/order/demo/ffffffffffffffffffffffffffffffff'); says(you, 'See the menu', 'an unknown order has a way out')
        you.goto(BASE + '/try'); you.get_by_test_id('try').wait_for(); says(you, 'You are the demo shop', 'Try it leads to the shop screen'); t = you.get_by_role('button', name=re.compile('Order a burger', re.I)); t.scroll_into_view_if_needed(); shot(you, 'try'); t.click(); you.wait_for_url(re.compile('/order/demo$')); step(True, 'and to ordering')
        you.goto(BASE + '/about'); says(you, 'ScrollBite does not deliver.', 'About tells the truth')
    except Exception as e: T.fail(f'{tag}: STOPPED {type(e).__name__} {str(e)[:900]}'); [p.screenshot(path=f'{OUT}/{tag}_STOP_{k}.png') for k, p in (('you', you), ('shop', shop))]
    c.close()
def edges(b): # its own phone: a double tap on Accept, a pickup tomorrow, more than 20 of a dish, the test label on every screen height, midnight
    c = b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True, reduced_motion='reduce', service_workers='block'); c.set_default_timeout(9000); c.route(lambda u: not u.startswith(BASE), lambda r: r.abort()); shop = T.page_of(c, 'edges')
    seed = """async names => { const now = Date.now(), M = 6e4; localStorage['sb-orders'] = JSON.stringify(names.map((name, i) => ({ id: String(i + 1).repeat(32), rev: 2, token: 't' + i, same: '', key: 'demo', shopName: 'Demo Burger', lines: [{ dish: 'fries', name: 'Fries', n: 2, cents: 500, note: '' }], food: 1000, tax: 80, total: 1080, pickup: now + (i ? 60 * M : 1440 * M), code: '1234', name, state: 'waiting', madeAt: now - 3 * M + i, answerBy: now + 12 * M + i, why: '', test: true, paidAt: now - 3 * M + i, late: false, tries: 0, lockedUntil: 0, first: true, fee: 100 }))) }"""
    states = lambda: shop.evaluate("JSON.parse(localStorage['sb-orders']).map(o => o.state)")
    try:
        for gap in (60, 150, 250):
            shop.goto(BASE + '/orders/node-101'); shop.get_by_test_id('shop-orders').wait_for(); shop.evaluate(seed, ['Ann', 'Bob']); shop.goto(BASE + '/orders/demo'); a = shop.get_by_role('button', name='Accept Ann'); a.wait_for(); shop.wait_for_timeout(600); a.scroll_into_view_if_needed(); x = a.bounding_box(); p = (x['x'] + x['width'] / 2, x['y'] + x['height'] / 2)
            shop.mouse.click(*p); shop.wait_for_timeout(gap); shop.mouse.click(*p); shop.wait_for_timeout(900); step(states() == ['accepted', 'waiting'], f'double tap on Accept, {gap} ms apart: only Ann ({states()})')
        shop.get_by_role('button', name='Accept Bob').click(); shop.wait_for_timeout(500); step(states() == ['accepted', 'accepted'], 'after a moment Bob can be accepted')
        for h in (0, 99999): shop.evaluate("y => { for (const e of document.querySelectorAll('*')) if (e.scrollHeight > e.clientHeight + 40 && /auto|scroll/.test(getComputedStyle(e).overflowY)) e.scrollTop = y }", h); shop.wait_for_timeout(200); y = shop.get_by_test_id('test-tag').last.bounding_box(); step(y and 0 < y['y'] < 844, 'the shop screen always says it is a demo')
        shop.goto(BASE + '/order/demo/' + '1' * 32); shop.get_by_text('They said yes').first.wait_for(); t = shop.locator('[data-page]').last.inner_text(); step('tomorrow' in t, 'a pickup tomorrow says tomorrow')
        shop.goto(BASE + '/order/demo'); shop.locator('[data-dish=fries]').click(); d = shop.get_by_role('dialog'); d.wait_for()
        for _ in range(14): d.get_by_role('button', name='One more').click()
        d.get_by_role('button', name='Add to order').click(); d.wait_for(state='detached'); shop.locator('[data-dish=fries]').click(); d = shop.get_by_role('dialog'); d.wait_for()
        for _ in range(4): d.get_by_role('button', name='One more').click()
        step(d.get_by_role('button', name='One more').is_disabled() and 'You have 15 already' in d.inner_text(), '15 fries and 5 more is the most, and it says so'); shop.screenshot(path=f'{OUT}/390x844_most_fries.png')
        d.get_by_role('button', name='Add to order').click(); d.wait_for(state='detached'); step('20 in your order' in shop.locator('[data-dish=fries]').inner_text(), '20 in the order')
        shop.goto(BASE + '/orders/node-101'); shop.evaluate("() => { const l = JSON.parse(localStorage['sb-orders']); l[0].madeAt -= 864e5; localStorage['sb-orders'] = JSON.stringify(l) }"); shop.goto(BASE + '/orders/demo'); m = shop.get_by_test_id('shop-money'); m.wait_for(); step('2 orders you accepted' in m.inner_text(), 'an order from yesterday, accepted today, counts today')
    except Exception as e: T.fail(f'edges: STOPPED {type(e).__name__} {str(e)[:900]}'); shop.screenshot(path=f'{OUT}/edges_STOP.png')
    c.close()
def wide(b): # a desk or a tablet: it fits, and the shop's screen has no side bar
    c = b.new_context(viewport={'width': 1280, 'height': 800}, reduced_motion='reduce', service_workers='block'); pg = T.page_of(c, 'wide'); c.route(lambda u: not u.startswith(BASE), lambda r: r.abort())
    for r, id_ in (('/order/demo', 'order'), ('/orders/demo', 'shop-orders')): pg.goto(BASE + r); pg.get_by_test_id(id_).wait_for(); pg.wait_for_timeout(900); pg.screenshot(path=f'{OUT}/1280x800_{id_}.png'); T.check(pg, 'wide ' + id_, False)
    c.close()

with sync_playwright() as p:
    b = p.chromium.launch()
    for s in ((390, 844), (320, 568)): walk(b, *s)
    edges(b); wide(b)
    b.close()
srv.shutdown()
for e in sorted(set(T.errs)): T.fail(e)
print(f'orders: {T.steps[0]} steps, {len(T.fails)} failed. Pictures: {OUT}'); sys.exit(1 if T.fails else 0)
