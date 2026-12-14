import sys
from playwright.sync_api import sync_playwright
U='http://localhost:4173'; OUT='/home/claude/scrollbite/docs/owner-shots-light'
widths=[int(x) for x in sys.argv[1].split(',')] if len(sys.argv)>1 else [320,360,390]
errs=[]
with sync_playwright() as p:
  b=p.chromium.launch()
  for w in widths:
    h={320:640,360:760,390:844}[w]
    ctx=b.new_context(viewport={'width':w,'height':h},device_scale_factor=2); pg=ctx.new_page()
    pg.on('pageerror',lambda e: errs.append(str(e))); pg.on('console',lambda m: m.type=='error' and errs.append(m.text))
    W=lambda ms=400: pg.wait_for_timeout(ms); shot=lambda n: pg.screenshot(path=f'{OUT}/{n}_{w}.png')
    ctx.add_init_script("if(!localStorage.getItem('scrollbite-v6')) localStorage.setItem('scrollbite-v6', JSON.stringify({v:6,onboarded:true}))")
    pg.goto(U+'/feed#now=14:00'); W(1800); shot('feed')
    pg.goto(U+'/r/slice#now=14:00'); W(1500); shot('restaurant_default')
    pg.evaluate("document.querySelector('[data-page=\"/r/slice\"]').scrollTo(0,380)"); W(300); shot('restaurant_default_menu')
    pg.goto(U+'/profile#now=14:00'); W(1400); pg.click('[data-testid=owner-entry]'); W(); shot('owner_claim')
    pg.click('[data-claim=slice]'); pg.click('[data-testid=claim-btn]'); W(600); shot('owner_home')
    pg.evaluate("document.querySelector('[data-testid=dashboard]').closest('.overflow-y-auto').scrollTo(0,520)"); W(300); shot('owner_dashboard_team')
    pg.click('[data-owner-tab=page]'); W()
    pg.fill('[data-testid=cta-input]','Grab a slice'); pg.click('button.chip:has-text("Family owned")'); pg.click('button.chip:has-text("Since 1987")')
    pg.fill('[aria-label=tagline]','Brick oven slices on Frankford Ave')
    pg.fill('[data-testid=story-text]','Two brothers, one brick oven, since our dad opened the shop.'); W()
    pg.evaluate("document.activeElement.blur(); document.querySelector('[data-testid=blocks]').closest('.overflow-y-auto').scrollTo(0,0)"); W(300); shot('owner_page')
    pg.click('[data-owner-tab=menu]'); W(); pg.click('[data-menu-row=s2] > button'); W(); shot('owner_menu')
    pg.click('[data-owner-tab=look]'); W(); shot('owner_look')
    for t in ['diner','street','bakery','date']:
      pg.click(f'[data-template-pick={t}]'); W(500)
      if t in ('diner','street','date'):
        pg.click('[data-testid=view-live]'); W(1000); shot(f'restaurant_{t}')
        pg.evaluate("document.querySelector('[data-page=\"/r/slice\"]').scrollTo(0,700)"); W(300); shot(f'restaurant_{t}_mid')
        pg.click('[data-testid=edit-page]'); W(); pg.click('[data-owner-tab=look]'); W()
    ctx.close()
  b.close()
print('errors:',errs)
