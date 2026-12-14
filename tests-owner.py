# OWNER MODE check: claim, change template + color + block order, see it on the customer page, edit menu, dashboard.
# Needs `npx vite preview --port 4173` running. Run ONCE: python3 tests-owner.py   (shots -> /tmp/owner_*.png)
# Merged light theme (branch owner-mode-light): owner mode is the /owner route; phone Back closes it.
from playwright.sync_api import sync_playwright
log = []
def ok(name, cond): log.append(('PASS' if cond else 'FAIL', name))
U = 'http://localhost:4173'
with sync_playwright() as p:
  b = p.chromium.launch(); errs = []
  ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2)
  pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
  W = lambda ms=350: pg.wait_for_timeout(ms)
  shot = lambda n: pg.screenshot(path=f'/tmp/owner_{n}.png')
  try:
    pg.goto(U + '/#now=14:00'); pg.evaluate("localStorage.clear(); localStorage.setItem('scrollbite-v6', JSON.stringify({v:6,onboarded:true}))")
    # default config = old look
    pg.goto(U + '/r/grill#now=14:00'); W(1500)
    ok('unclaimed place renders classic config', pg.locator('[data-page="/r/grill"][data-template=classic] h1:has-text("Copper Pan Grill")').count() == 1 and pg.locator('button:has-text("Swipe the menu")').count() == 1)
    ok('no edit button for non-owners', pg.locator('[data-testid=edit-page]').count() == 0)
    ok('default page = light layout (chips + tabs + popular)', pg.locator('[data-page="/r/grill"] [data-testid=rest-chips]').count() == 1 and pg.locator('[data-page="/r/grill"] [role=tab]').count() == 3 and pg.locator('[data-page="/r/grill"] [data-testid=popular-strip]').count() == 1 and pg.evaluate("getComputedStyle(document.querySelector('[data-page=\"/r/grill\"]')).backgroundColor") == 'rgb(251, 245, 236)')
    pg.goto(U + '/profile#now=14:00'); W(1400)
    pg.click('[data-testid=owner-entry]'); W()
    ok('claim screen at /owner', pg.locator('text=Which place is yours?').count() == 1 and pg.evaluate('location.pathname') == '/owner'); shot('claim')
    pg.go_back(); W(500)
    ok('phone back closes owner mode', pg.locator('[data-testid=owner-mode]').count() == 0 and pg.evaluate('location.pathname') == '/profile')
    pg.click('[data-testid=owner-entry]'); W()
    pg.click('[data-claim=slice]'); pg.click('[data-testid=claim-btn]'); W()
    ok('dashboard shows 4 numbers + top dish', pg.locator('[data-stat]').count() == 5 and pg.locator('[data-stat=top] >> text=Top dish').count() == 1); shot('dashboard')
    # Look: template + color + custom color contrast
    pg.click('[data-owner-tab=look]'); W()
    pg.click('[data-template-pick=street]'); W()
    ok('preview switches to street template', pg.locator('[data-testid=live-preview] [data-template=street]').count() == 1)
    pg.click('[data-accent="#7C4DCC"]'); W()
    ok('preview uses Grape accent', pg.evaluate("getComputedStyle(document.querySelector('[data-testid=live-preview] [data-preview]')).getPropertyValue('--color-accent').trim()").upper() == '#7C4DCC')
    pg.fill('[data-testid=hex]', '#fdf3d8'); W(200)
    ok('pale custom color gets darkened', pg.locator('[data-testid=contrast-fix]').count() == 1)
    pg.fill('[data-testid=hex]', ''); shot('look')
    # Page: block order + touches + story
    pg.click('[data-owner-tab=page]'); W()
    order = lambda: pg.eval_on_selector_all('[data-block-row]', 'els => els.map(e => e.dataset.blockRow)')
    before = order(); i = before.index('menu')
    pg.click('button[aria-label="move Menu up"]'); pg.click('button[aria-label="move Menu up"]'); W()
    after = order(); ok('menu moved up 2', after.index('menu') == i - 2)
    pg.fill('[data-testid=cta-input]', 'Grab a slice')
    pg.click('button.chip:has-text("Family owned")')
    pg.fill('[data-testid=story-text]', 'Two brothers, one brick oven, since our dad opened the shop on Frankford Ave.')
    pg.click('[data-testid=pin-dish] button[aria-label="Margherita"]'); W()
    shot('page')
    # Menu: price, sold out, special, new dish
    pg.click('[data-owner-tab=menu]'); W()
    pg.click('[data-menu-row=s2] > button'); pg.fill('[data-testid=price-input]', '17'); pg.press('[data-testid=price-input]', 'Enter'); W(200)
    pg.click('[data-menu-row=s2] > button')
    pg.click('[data-menu-row=s5] > button'); pg.click('[role=switch][aria-label="Mozzarella sticks sold out"]'); pg.click('[data-menu-row=s5] > button')
    pg.click('[data-menu-row=s3] > button'); pg.click('[role=switch][aria-label="Plain cheese pie is today\'s special"]'); W()
    pg.click('[data-testid=add-dish]'); pg.fill('[aria-label="new dish name"]', 'Grandma square'); pg.fill('[aria-label="new dish price"]', '16'); pg.click('[data-testid=add-form] button:text-is("Add")'); W()
    ok('menu edits listed', pg.locator('[data-menu-row=s2] >> text=$17').count() == 1 and pg.locator('[data-menu-row=s5] >> text=Sold out').count() == 1 and pg.locator('text=Grandma square').count() >= 1)
    shot('menu')
    # Customer page
    pg.click('[data-testid=view-live]'); W(900)
    pgsel = '[data-page="/r/slice"]'
    ok('customer page = street template, View live replaced /owner', pg.locator(pgsel + '[data-template=street]').count() == 1 and pg.evaluate('location.pathname') == '/r/slice' and pg.locator('[data-testid=owner-mode]').count() == 0)
    ok('customer page uses Anton title + Grape accent', 'Anton' in pg.evaluate(f"getComputedStyle(document.querySelector('{pgsel} h1')).fontFamily") and pg.evaluate(f"getComputedStyle(document.querySelector('{pgsel}')).getPropertyValue('--color-accent').trim()").upper() == '#7C4DCC')
    blocks = pg.eval_on_selector_all(pgsel + ' [data-block]', 'els => els.map(e => e.dataset.block)')
    want = [x for x in after if x in blocks]
    ok(f'customer block order follows config {blocks}', blocks == want and blocks.index('menu') < blocks.index('signature'))
    ok('price change + sold out + special + new dish on customer page', pg.locator(pgsel + ' [data-item=s2] >> text=$17').count() == 1 and pg.locator(pgsel + ' [data-item=s5] >> text=Sold out').count() == 1 and pg.locator(pgsel + ' [data-block=special] >> text=Plain cheese pie').count() == 1 and pg.locator(pgsel + ' >> text=Grandma square').count() >= 1)
    ok('badge + story on customer page', pg.locator(pgsel + ' >> text=Family owned').count() >= 1 and pg.locator(pgsel + ' >> text=Two brothers').count() == 1)
    shot('customer_top')
    pg.locator(pgsel + ' [data-item=s2] button[aria-label="add item"]').click(); W(300)
    ok('custom order button label', pg.locator('[data-testid=order-cta] >> text=Grab a slice').count() == 1)
    pg.evaluate(f"document.querySelector('{pgsel}').scrollTo(0, 700)"); W(400); shot('customer_mid')
    pg.evaluate(f"document.querySelector('{pgsel}').scrollTo(0, 1500)"); W(400); shot('customer_low')
    pg.locator(pgsel + ' button:has-text("Swipe the menu")').click(); W(800)
    ok('swipe deck skips sold out', pg.locator('[data-page="/r/slice/swipe"]').count() == 1 and pg.locator('[data-page="/r/slice/swipe"] >> text=Mozzarella sticks').count() == 0)
    pg.locator('[aria-label="Back to menu"]').first.click(); W(700)
    # back into the editor from the page
    pg.click('[data-testid=edit-page]'); W()
    ok('edit button reopens editor', pg.locator('[data-testid=owner-mode]').count() == 1)
    pg.go_back(); W(600)
    ok('back from editor returns to the page', pg.locator('[data-testid=owner-mode]').count() == 0 and pg.evaluate('location.pathname') == '/r/slice')
    pg.click('[data-testid=edit-page]'); W()
    pg.click('[data-owner-tab=page]'); W(); pg.click('button:has-text("Full")'); W(600); shot('full_preview'); pg.click('button:has-text("Back to editing")')
    pg.click('[data-owner-tab=home]'); W(400)
    ok('owner looking at own page adds no views', pg.locator('text=(0 views').count() == 1)
    # reload keeps everything
    pg.reload(); W(1500)
    ok('config survives reload', pg.evaluate("JSON.parse(localStorage.getItem('scrollbite-owner-v1')).configs.slice.template") == 'street')
    ok('reload on /owner keeps owner mode open', pg.evaluate('location.pathname') == '/owner' and pg.locator('[data-testid=owner-mode]').count() == 1)
    # cover video: upload -> approve -> reload -> still there (IndexedDB)
    import base64, os
    vid = '/tmp/owner_test.webm'
    if not os.path.exists(vid):
      os.system('ffmpeg -loglevel error -y -f lavfi -i color=c=orange:s=160x284:d=1 -c:v libvpx -b:v 50k ' + vid)
    pg.click('[data-owner-tab=look]'); W(); pg.click('button:text-is("Video")'); W(200)
    pg.set_input_files('input[type=file][accept="video/*"]', vid); W(500)
    pg.click('button:text-is("Approve")'); W(400)
    pg.reload(); W(1600)
    pg.click('[data-owner-tab=look]'); W(600)
    ok('approved cover video survives reload', pg.evaluate("!!document.querySelector('[data-testid=live-preview] video[src^=blob]')"))
    pg.click('button:text-is("Dish photo")'); W(300)

    # other templates on small phones
    for w, t in [(320, 'diner'), (360, 'bakery'), (390, 'date')]:
      pg.set_viewport_size({'width': w, 'height': 700 if w == 320 else 780})
      pg.goto(U + '/profile#now=14:00'); W(1300); pg.click('[data-testid=owner-entry]'); W(); pg.click('[data-owner-tab=look]'); W()
      pg.click(f'[data-template-pick={t}]'); W(500); shot(f'look_{t}_{w}')
      pg.click('[data-testid=view-live]'); W(900); shot(f'customer_{t}_{w}')
      ok(f'{t} @ {w}: no horizontal overflow', pg.evaluate("document.querySelector('[data-page=\"/r/slice\"]').scrollWidth <= innerWidth"))
    pg.set_viewport_size({'width': 1280, 'height': 860}); pg.goto(U + '/profile#now=14:00'); W(1300); pg.click('[data-testid=owner-entry]'); W(); pg.click('[data-owner-tab=look]'); W(600); shot('desktop')
  except Exception as e:
    import traceback; log.append(('STOPPED', traceback.format_exc().splitlines()[-3:]))
  print('\n'.join(f'{a} {n}' for a, n in log)); print('errors:', errs); b.close()
