from playwright.sync_api import sync_playwright
log=[]
def ok(n,c): log.append(('PASS' if c else 'FAIL', n))
with sync_playwright() as p:
  b=p.chromium.launch(); ctx=b.new_context(viewport={'width':390,'height':844})
  pg=ctx.new_page(); errs=[]
  pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: m.type=='error' and errs.append(m.text))
  W=lambda ms=350: pg.wait_for_timeout(ms)
  pg.goto('http://localhost:4173/#now=14:00'); W(1500)
  pg.click('button:has-text("Continue")'); pg.click('button:has-text("Continue")'); W()
  pg.click('button:has-text("Skip")') if pg.locator('button:has-text("Skip")').count() else None
  try: pg.click('button:has-text("Start scrolling")', timeout=1500)
  except Exception: pass
  W(900)
  # toggle
  ok('toggle exists', pg.locator('button[aria-pressed]:has-text("Friends")').count()==1 and pg.locator('button:has-text("For you")').count()==1)
  pg.click('button:has-text("Friends")'); W(500)
  n=pg.locator('section.reel').count(); ok(f'friends feed has cards ({n})', n>=1)
  ok('friend strip on friends feed', pg.locator('[data-testid=friend-strip]').count()>=1)
  pg.screenshot(path='/tmp/qa/f_feed.png')
  pg.click('button:has-text("For you")'); W(400)
  # explore row
  pg.click('button[aria-label="Explore"]'); W(600)
  ok('friends row on explore', pg.locator('[data-testid=friends-row]').count()==1 and pg.locator('[data-testid=friend-bubble]').count()==2)
  pg.screenshot(path='/tmp/qa/f_explore.png')
  pg.click('[data-testid=friend-bubble] >> nth=0'); W(500)
  ok('friend sheet opens', pg.locator('[data-testid=plate-with]').count()==1)
  pg.screenshot(path='/tmp/qa/f_sheet.png')
  pg.click('[data-testid=plate-with]'); W(600)
  ok('pick place sheet', pg.locator('[data-testid=plate-place]').count()>=1)
  pg.click('[data-testid=plate-place] >> nth=0'); W(1400)
  ok('swipe screen with friend', pg.locator('text=with Maria').count()==1)
  for i in range(40):
    if pg.locator('[data-testid=together]').count(): break
    pg.click('button[aria-label=yum]' if i%2==0 else 'button[aria-label=skip]'); W(330)
  ok('together screen', pg.locator('[data-testid=together]').count()==1)
  pg.screenshot(path='/tmp/qa/f_wait.png')
  pg.click('[data-testid=reveal]'); W(600)
  pg.screenshot(path='/tmp/qa/f_match.png')
  has=pg.locator('[data-testid=add-matches]').count()
  ok('matches shown (button or no-overlap text)', has==1 or pg.locator('text=No overlap yet').count()==1)
  if has: pg.click('[data-testid=add-matches]'); W(400); ok('added to bag', pg.locator('text=Matches in your bag').count()==1)
  # restaurant path
  pg.goto('http://localhost:4173/#now=14:00'); W(1200)
  print(log and '\n'.join(f'{a} {b}' for a,b in log)); print('errors:',errs)
  b.close()
