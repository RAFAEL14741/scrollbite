#!/usr/bin/env python3
"""ScrollBite tour: every route at every screen size, plus the main flows on the built app.

  python3 tour.py [base_url] [out_dir] [--sizes 320x568,390x844] [--routes /,/map] [--flows]

Fit mode (default): for each size and route it checks zero console errors, no horizontal overflow, no banned words,
no text under 12px, no tap target under 44px (touch sizes), no text covered by or overlapping other text, saves a
screenshot and builds one contact sheet per size (<out>/sheet_<size>.jpg, detail sheets sheet_<size>_pN.jpg).
Flows mode (--flows): onboarding -> Watch -> Go there -> Check in -> Checked in countdown -> Post a clip -> shows on Watch;
Map search + filters + pin -> place page -> menu swipe -> Saved; poll between two places; Pick for me; Back closes sheets;
unknown URL; deep links. Run it against `npx vite preview` of a fresh `npm run build` for the real thing.
Exit code 1 when anything fails."""
import sys, os, re, json
from playwright.sync_api import sync_playwright
from PIL import Image

args = [a for a in sys.argv[1:] if not a.startswith('--')]
opt = {a.split('=')[0]: (a.split('=')[1] if '=' in a else '1') for a in sys.argv[1:] if a.startswith('--')}
# --sizes=... / --routes=... use '=' form
BASE = args[0] if args else 'http://localhost:5330'
OUT = args[1] if len(args) > 1 else '/home/claude/work/build/shots/fit'
SIZES = [tuple(map(int, s.split('x'))) for s in (opt.get('--sizes') or '320x568,320x640,390x844,430x932,844x390,768x1024,1024x768,1280x800,1440x900').split(',')]
ROUTES = (opt.get('--routes') or '/,/discover,/friends,/map,/saved,/you,/activity,/place/slice,/place/slice/plate,/go/slice,/checkin,/checkin/done/brew,/counter/slice,/create/brew,/nonsense,/place/doesnotexist').split(',')
BANNED = re.compile(r"\b(order|orders|ordered|ordering|bag|cart|checkout|delivery|unlocked|streak|badge|points|confetti)\b| of 24", re.I)
KEY = 'scrollbite-fw-v1'
# The live map, routes and weather are online services: with no internet they fail quietly and the app falls back.
NET = re.compile(r'Failed to load resource|openfreemap|open-meteo|routing\.openstreetmap|ERR_|net::', re.I)
fails, errs = [], []
def fail(m): fails.append(m); print('  FAIL', m)

# ---- page-side checks (run in the browser) ----
JS_SMALL = '''[...document.querySelectorAll('body *')].filter(e=>{if(e.closest('[aria-hidden=true],svg,[inert]'))return false;
 const t=[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim());if(!t)return false;const s=getComputedStyle(e);
 const r=e.getBoundingClientRect();return parseFloat(s.fontSize)<12&&s.visibility!=='hidden'&&r.width>0&&r.bottom>0&&r.top<innerHeight}).map(e=>e.textContent.trim().slice(0,30)+':'+getComputedStyle(e).fontSize).slice(0,6)'''
JS_TAP = '''[...document.querySelectorAll('button,a[href],[role=switch],[role=tab]')].filter(e=>{
 if(e.closest('[inert],[aria-hidden=true]')||e.classList.contains('sr-only'))return false;const r=e.getBoundingClientRect();
 if(!r.width||r.bottom<=0||r.top>=innerHeight||r.right<=0||r.left>=innerWidth)return false;
 const cx=Math.min(Math.max(r.left+r.width/2,1),innerWidth-1),cy=Math.min(Math.max(r.top+r.height/2,1),innerHeight-1),h=document.elementFromPoint(cx,cy);
 if(!h||!(e.contains(h)||h.contains(e)))return false; /* covered or clipped away: not tappable now */
 return r.width<43.5||r.height<43.5}).map(e=>((e.getAttribute('aria-label')||e.textContent).trim().slice(0,24))+' '+Math.round(e.getBoundingClientRect().width)+'x'+Math.round(e.getBoundingClientRect().height)).slice(0,8)'''
JS_OVER = '''(()=>{const o=[];if(document.documentElement.scrollWidth>innerWidth+1)o.push('page '+document.documentElement.scrollWidth);
 document.querySelectorAll('.screen,.layer,.feed,[data-content]').forEach(e=>{if(e.closest('[inert]')&&!e.matches('[data-content]'))return;if(e.scrollWidth>e.clientWidth+1)o.push((e.className||'').toString().split(' ')[0]+' '+e.scrollWidth+'>'+e.clientWidth)});return o.slice(0,4)})()'''
JS_TEXT = '''(()=>{const items=[];const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;
 const clipped=(el,r)=>{const cx=r.left+r.width/2,cy=r.top+r.height/2;for(let p=el;p&&p!==document.body;p=p.parentElement){const s=getComputedStyle(p);
   if(s.overflowX!=='visible'||s.overflowY!=='visible'||s.contentVisibility==='hidden'){const q=p.getBoundingClientRect();if(cx<q.left||cx>q.right||cy<q.top||cy>q.bottom)return true}}return false};
 while(n=w.nextNode()){const tx=n.textContent.trim();if(!tx)continue;const el=n.parentElement;if(!el||el.closest('[aria-hidden=true],svg,[inert],script,style,.sr-only,video,canvas,[data-float]'))continue;
  const s=getComputedStyle(el);if(s.visibility==='hidden'||s.opacity==='0')continue;
  const rg=document.createRange();rg.selectNodeContents(n);const rs=[...rg.getClientRects()].filter(r=>r.width>1&&r.height>1&&r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth);
  if(!rs.length||clipped(el,rs[0]))continue;items.push({el,tx:tx.slice(0,24),r:rs[0]})}
 const out=[];
 const stuck=e=>{for(let p=e;p&&p!==document.body;p=p.parentElement){const q=getComputedStyle(p).position;if(q==='sticky'||q==='fixed'||p.hasAttribute('data-float'))return true}return false};
 for(const it of items){const r=it.r,h=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
  if(h&&!(it.el.contains(h)||h.contains(it.el))&&!stuck(h)&&!stuck(it.el))out.push('covered "'+it.tx+'" by '+(h.getAttribute('aria-label')||h.className.toString().slice(0,24)||h.tagName))}
 for(let i=0;i<items.length;i++)for(let j=i+1;j<items.length;j++){const a=items[i],b=items[j];if(a.el===b.el||a.el.contains(b.el)||b.el.contains(a.el)||stuck(a.el)||stuck(b.el))continue;
  const x=Math.min(a.r.right,b.r.right)-Math.max(a.r.left,b.r.left),y=Math.min(a.r.bottom,b.r.bottom)-Math.max(a.r.top,b.r.top);
  if(x>3&&y>4)out.push('overlap "'+a.tx+'" / "'+b.tx+'"')}
 return out.slice(0,6)})()'''

def new_ctx(b, W, H, seeded=True, touch=None):
    ctx = b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=1, reduced_motion='reduce', has_touch=(W < 768 or H < 500) if touch is None else touch)
    if seeded: ctx.add_init_script(f"if(!localStorage.getItem('{KEY}'))localStorage.setItem('{KEY}', JSON.stringify({{v:1,onboarded:true}}))")
    return ctx

def check(pg, label, W, H, touch, skip_text=False):
    txt = pg.evaluate('document.body.innerText')
    bad = sorted(set(m.group(0) for m in BANNED.finditer(txt)))
    if bad: fail(f'{label}: banned words {bad}')
    small = pg.evaluate(JS_SMALL)
    if small: fail(f'{label}: text under 12px {small}')
    if touch:
        tiny = pg.evaluate(JS_TAP)
        if tiny: fail(f'{label}: tap target under 44 {tiny}')
    over = pg.evaluate(JS_OVER)
    if over: fail(f'{label}: horizontal overflow {over}')
    if not skip_text:
        t = pg.evaluate(JS_TEXT)
        if t: fail(f'{label}: text {t}')

def sheet(out, tag, files, cols_per):
    ims = [Image.open(f).convert('RGB') for f in files]
    def build(sub, path):
        H = max(i.size[1] for i in sub); W = sum(i.size[0] + 8 for i in sub)
        s = Image.new('RGB', (W, H), (70, 70, 70)); x = 0
        for i in sub: s.paste(i, (x, 0)); x += i.size[0] + 8
        s.thumbnail((2600, 2600)); s.save(path, quality=84)
    # overview: all routes in rows
    rows = [ims[i:i + cols_per * 2] for i in range(0, len(ims), cols_per * 2)]
    W0, H0 = ims[0].size
    per_row = max(1, (len(ims) + 1) // 2)
    gw = per_row * (W0 + 8); gh = 2 * (H0 + 8)
    g = Image.new('RGB', (gw, gh), (70, 70, 70))
    for k, im in enumerate(ims): g.paste(im, ((k % per_row) * (W0 + 8), (k // per_row) * (H0 + 8)))
    g.thumbnail((2600, 2600)); g.save(f'{out}/sheet_{tag}.jpg', quality=84)
    for n, i in enumerate(range(0, len(ims), cols_per)): build(ims[i:i + cols_per], f'{out}/sheet_{tag}_p{n + 1}.jpg')

def fit():
    with sync_playwright() as p:
        b = p.chromium.launch()
        for (W, H) in SIZES:
            tag = f'{W}x{H}'; d = f'{OUT}/{tag}'; os.makedirs(d, exist_ok=True)
            touch = W < 768 or H < 500
            print(tag, 'touch' if touch else 'pointer')
            files = []
            # onboarding on a fresh profile
            ctx = new_ctx(b, W, H, seeded=False); pg = ctx.new_page()
            pg.on('console', lambda m, t=tag: m.type == 'error' and not NET.search(m.text) and errs.append(f'{t}: {m.text}'))
            pg.on('pageerror', lambda e, t=tag: errs.append(f'{t}: PAGEERROR {e}'))
            pg.goto(BASE + '/'); pg.wait_for_timeout(900)
            pg.screenshot(path=f'{d}/00_onboarding.png'); files.append(f'{d}/00_onboarding.png'); check(pg, f'{tag} onboarding 1', W, H, touch)
            for _ in range(1): pg.get_by_role('button', name=re.compile('^Continue')).click(); pg.wait_for_timeout(300)
            pg.screenshot(path=f'{d}/01_onboarding3.png'); check(pg, f'{tag} onboarding 3', W, H, touch)
            ctx.close()
            ctx = new_ctx(b, W, H); pg = ctx.new_page()
            pg.on('console', lambda m, t=tag: m.type == 'error' and not NET.search(m.text) and errs.append(f'{t}: {m.text}'))
            pg.on('pageerror', lambda e, t=tag: errs.append(f'{t}: PAGEERROR {e}'))
            for i, r in enumerate(ROUTES):
                pg.goto(BASE + r); pg.wait_for_timeout(1000)
                name = f'{i + 2:02d}_' + (r.strip('/').replace('/', '_') or 'watch')
                pg.screenshot(path=f'{d}/{name}.png'); files.append(f'{d}/{name}.png')
                check(pg, f'{tag} {r}', W, H, touch)
                if r in ('/nonsense', '/place/doesnotexist') and not pg.query_selector('[data-testid=not-found]'): fail(f'{tag} {r}: no NotFound')
            # sheets (dialog on wide, bottom sheet on phones)
            pg.goto(BASE + '/you'); pg.wait_for_timeout(700)
            pg.get_by_role('button', name='Settings').first.click(); pg.wait_for_timeout(900)
            pg.screenshot(path=f'{d}/90_sheet_settings.png'); files.append(f'{d}/90_sheet_settings.png')
            dlg = pg.evaluate('(()=>{const e=document.querySelector("[role=dialog]");if(!e)return null;const r=e.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom,e.scrollWidth-e.clientWidth]})()')
            if not dlg: fail(f'{tag} settings sheet did not open')
            else:
                if dlg[0] < -1 or dlg[2] > W + 1 or dlg[1] < -1 or dlg[3] > H + 1: fail(f'{tag} sheet outside the screen {dlg}')
                if dlg[4] > 1: fail(f'{tag} sheet scrolls sideways')
                if W >= 768 and H >= 500 and dlg[2] - dlg[0] > 521: fail(f'{tag} dialog wider than 520: {dlg}')
            check(pg, f'{tag} settings sheet', W, H, touch, skip_text=True)
            pg.keyboard.press('Escape'); pg.wait_for_timeout(600)
            if pg.query_selector('[role=dialog]'): fail(f'{tag} Escape did not close the sheet')
            if not touch:  # keyboard only: arrows move the clip, every Tab stop shows a visible ring, Escape leaves a page
                pg.goto(BASE + '/'); pg.wait_for_timeout(800)
                s0 = pg.evaluate("document.querySelector('.feed').scrollTop"); pg.keyboard.press('ArrowDown'); pg.wait_for_timeout(900)
                if pg.evaluate("document.querySelector('.feed').scrollTop") <= s0: fail(f'{tag} ArrowDown did not move to the next clip')
                bad = []
                for _ in range(16):
                    pg.keyboard.press('Tab')
                    r = pg.evaluate("(()=>{const e=document.activeElement;if(!e||e===document.body)return null;const s=getComputedStyle(e);return [(e.getAttribute('aria-label')||e.textContent||e.tagName).trim().slice(0,20),s.outlineStyle,s.outlineColor,e.tagName]})()")
                    if r and r[1] == 'none' and r[3] not in ('INPUT', 'TEXTAREA') and 'dialog' not in (r[0] or ''): bad.append(r[0])
                if bad: fail(f'{tag} Tab stops without a visible focus ring: {bad[:4]}')
                pg.goto(BASE + '/place/slice'); pg.wait_for_timeout(700); pg.keyboard.press('Escape'); pg.wait_for_timeout(700)
                if '/place/' in pg.evaluate('location.pathname'): fail(f'{tag} Escape did not leave the place page: ' + pg.evaluate('location.pathname'))
            ctx.close()
            sheet(d, tag, files, 9 if W < 450 else 3 if H < 500 else 6 if W < 900 else 3)
            os.replace(f'{d}/sheet_{tag}.jpg', f'{OUT}/sheet_{tag}.jpg')
            for f in os.listdir(d):
                if f.startswith('sheet_'): os.replace(f'{d}/{f}', f'{OUT}/{f}')
        b.close()

def flows():
    N = {'n': 0}
    with sync_playwright() as p:
        b = p.chromium.launch()
        def step(ok, msg):
            N['n'] += 1
            if not ok: fail('flow: ' + msg)
        ctx = new_ctx(b, 390, 844, seeded=False); pg = ctx.new_page()
        pg.on('console', lambda m: m.type == 'error' and not NET.search(m.text) and errs.append(f'flow: {m.text}'))
        pg.on('pageerror', lambda e: errs.append(f'flow: PAGEERROR {e}'))
        os.makedirs(OUT + '/flows', exist_ok=True)
        shot = lambda n: pg.screenshot(path=f'{OUT}/flows/{n}.png')
        pg.goto(BASE + '/'); pg.wait_for_timeout(900)
        for _ in range(2): pg.get_by_role('button', name=re.compile('Continue|Start watching')).click(); pg.wait_for_timeout(250)
        pg.wait_for_timeout(500); step(pg.query_selector('.reel') is not None, 'Watch after onboarding')
        # Watch -> Go there
        pg.get_by_role('button', name='Go there').first.click(); pg.wait_for_timeout(700); step(pg.get_by_test_id('go-mini').count() == 1, 'Go there opens the mini map on Watch'); pg.get_by_role('button', name='Full directions').click(); pg.wait_for_timeout(800)
        step('/go/' in pg.url, 'Go there from Watch ' + pg.url); shot('go')
        # Check in (prototype pick) from Go there
        pg.get_by_role('button', name=re.compile('Check in when you arrive')).click() if pg.get_by_role('button', name=re.compile('Check in when you arrive')).count() else pg.get_by_role('link', name=re.compile('Check in when')).click()
        pg.wait_for_timeout(700); step('/checkin' in pg.url, 'scanner opened ' + pg.url)
        pg.locator('[data-testid=scanner] li button', has_text='Slice Brothers').click(); pg.wait_for_timeout(1800)
        step('/checkin/done/slice' in pg.url, 'landed on Checked in ' + pg.url)
        step(pg.get_by_role('timer').count() == 1, 'countdown shows'); shot('checkedin')
        # Post a clip -> shows on Watch
        pg.get_by_role('button', name='Post a clip').click(); pg.wait_for_timeout(700); step('/create/slice' in pg.url, 'create ' + pg.url)
        open('/tmp/sb_clip.png', 'wb').write(Image.new('RGB', (64, 48), (200, 120, 40)).tobytes() and b'') if False else Image.new('RGB', (64, 48), (200, 120, 40)).save('/tmp/sb_clip.png')
        pg.locator('input[type=file]').last.set_input_files('/tmp/sb_clip.png'); pg.wait_for_timeout(400)
        pg.locator('[aria-label="Dish in the clip"] button').first.click(); pg.get_by_label('Caption').fill('Flow test clip')
        pg.get_by_role('button', name='Post clip').click(); pg.wait_for_timeout(1200)
        step(pg.evaluate('location.pathname').rstrip('/') == BASE.split('//')[1].split('/', 1)[-1].join(['/', '']).rstrip('/') if '/' in BASE.split('//')[1] else pg.evaluate('location.pathname') == '/', 'back on Watch ' + pg.url)
        step('Flow test clip' in pg.evaluate('document.body.innerText'), 'posted clip shows on Watch'); shot('watch_posted')
        # Map: search + filters + pin -> place page
        pg.goto(BASE + '/map'); pg.wait_for_timeout(800)
        pg.get_by_placeholder('Search places or food').fill('pizza'); pg.wait_for_timeout(500)
        step('Slice Brothers' in pg.evaluate('document.body.innerText'), 'search finds Slice'); pg.get_by_placeholder('Search places or food').fill('')
        pg.get_by_role('button', name='Open now', exact=True).click(); pg.wait_for_timeout(300); step(pg.get_by_role('button', name='Open now', exact=True).get_attribute('aria-pressed') == 'true', 'filter chip on'); pg.get_by_role('button', name='Open now', exact=True).click()
        pin = pg.get_by_role('button', name=re.compile('Slice Brothers.*')).first; pin.click(); pg.wait_for_timeout(400)
        step(pg.query_selector('[data-testid=map-callout]') is not None, 'pin callout'); shot('map_callout')
        pg.get_by_role('button', name=re.compile('open the place page')).click(); pg.wait_for_timeout(800); step('/place/slice' in pg.url, 'place page ' + pg.url)
        # menu swipe -> Want to try -> Saved
        pg.get_by_role('button', name='Swipe the menu').click(); pg.wait_for_timeout(800); step('/plate' in pg.url, 'plate ' + pg.url)
        pg.get_by_role('button', name=re.compile('want to try', re.I)).last.click(); pg.wait_for_timeout(500)
        pg.goto(BASE + '/saved'); pg.wait_for_timeout(600); pg.get_by_role('tab', name='Want to try').click(); pg.wait_for_timeout(400)
        step('Meat lovers' in pg.evaluate('document.body.innerText') or 'Margherita' in pg.evaluate('document.body.innerText'), 'Want to try shows in Saved'); shot('saved_want')
        # poll between two places from the place page
        pg.goto(BASE + '/place/brew'); pg.wait_for_timeout(700); pg.get_by_role('tab', name='About').click(); pg.wait_for_timeout(300)
        pg.get_by_role('button', name='Ask friends where to go').click(); pg.wait_for_timeout(700)
        step(pg.locator('[data-testid=poll-pick][aria-pressed=true]').count() == 1, 'poll sheet has this place pre-picked')
        pg.locator('[data-testid=poll-pick][aria-pressed=false]').first.click(); pg.get_by_test_id('poll-post').click(); pg.wait_for_timeout(1500)
        step(pg.query_selector('[role=dialog]') is None, 'poll sheet closed'); step(pg.get_by_test_id('poll-card').count() >= 1, 'poll card on place page'); shot('poll')
        # Pick for me
        pg.goto(BASE + '/you'); pg.wait_for_timeout(600); pg.get_by_role('button', name='Pick for me').click(); pg.wait_for_timeout(700)
        step(pg.query_selector('[role=dialog]') is not None, 'Pick for me opens'); shot('pick')
        pg.go_back(); pg.wait_for_timeout(500)
        # distance filters the feed; refresh keeps near first; a heart lands in Saved > Clips (clean sample state)
        c2 = new_ctx(b, 390, 844); p2 = c2.new_page(); p2.on('pageerror', lambda e: errs.append(f'flow: PAGEERROR {e}'))
        miles = lambda: p2.evaluate("[...document.querySelectorAll('.reel')].map(e=>parseFloat(/([0-9.]+) mi/.exec(e.innerText.replace(/\\n/g,' '))[1]))")
        counts = {}
        p2.goto(BASE + '/'); p2.wait_for_timeout(900)
        for name, r in (('Half a mile', .5), ('2 miles', 2), ('A mile', 1)):
            p2.get_by_role('button', name=re.compile('Change area')).click(); p2.wait_for_timeout(500)
            p2.get_by_role('button', name=name, exact=True).click(); p2.get_by_role('button', name='Done').click(); p2.wait_for_timeout(600)
            ms = miles(); counts[r] = len(ms); step(ms and max(ms) <= r, f'feed within {r} mi, got {ms}'); first = [m for k, m in enumerate(ms) if m not in ms[:k]]; step(first == sorted(first), f'feed nearest first (first post of each distance) {ms}')
        step(counts[.5] < counts[1] < counts[2], f'a wider area shows more {counts}')
        first = miles()
        p2.evaluate("""async()=>{const el=document.querySelector('.feed'),f=(t,y)=>{const o=new Touch({identifier:1,target:el,clientX:200,clientY:y});el.dispatchEvent(new TouchEvent(t,{bubbles:true,cancelable:true,touches:t==='touchend'?[]:[o],changedTouches:[o]}))};
          f('touchstart',150);for(let y=160;y<=520;y+=20){f('touchmove',y);await new Promise(r=>setTimeout(r,16))}f('touchend',520)}"""); p2.wait_for_timeout(1500)
        after = miles(); rings = [-(-m // .5) for m in after]
        step(after != first, f'pull to refresh reorders {after}'); fr = [x for k, x in enumerate(rings) if x not in rings[:k]]; step(fr == sorted(fr), f'refresh keeps near first {after}')
        n0 = p2.evaluate(f"Object.values(JSON.parse(localStorage.getItem('{KEY}')).liked).filter(Boolean).length")
        p2.get_by_role('button', name='Like', exact=True).first.click(); p2.wait_for_timeout(300)
        p2.goto(BASE + '/saved'); p2.wait_for_timeout(500); p2.get_by_role('tab', name='Clips').click(); p2.wait_for_timeout(400)
        step(p2.get_by_role('button', name=re.compile('^Remove clip of')).count() == n0 + 1, 'a liked clip lands in Saved'); p2.screenshot(path=f'{OUT}/flows/saved_clips.png')
        # feed with nothing in range offers the next distance
        p2.evaluate(f"(()=>{{const k='{KEY}',s=JSON.parse(localStorage.getItem(k));s.radius=.5;s.feedMode='friends';s.friends={{tony:true}};localStorage.setItem(k,JSON.stringify(s))}})()")
        p2.goto(BASE + '/'); p2.wait_for_timeout(900); p2.screenshot(path=f'{OUT}/flows/feed_wider.png')
        p2.get_by_role('button', name='Look within a mile').click(); p2.wait_for_timeout(500); step(len(set(miles())) == 1, 'empty feed widens'); c2.close()
        # the neighborhood moves you: other distances, other order, and every area has something close
        c3 = new_ctx(b, 390, 844); p3 = c3.new_page(); firsts = {}
        for hood in ('Mayfair', 'Tacony', 'Holmesburg', 'Rhawnhurst', 'Lawncrest'):
            p3.goto(BASE + '/'); p3.wait_for_timeout(500); p3.get_by_role('button', name=re.compile('Change area')).click(); p3.wait_for_timeout(400)
            p3.get_by_role('dialog').get_by_role('button', name=hood, exact=True).click(); p3.get_by_role('button', name='Done').click(); p3.wait_for_timeout(500)
            rows = p3.evaluate("[...document.querySelectorAll('.reel')].map(e=>e.querySelector('[data-place-name]').textContent+' '+/([0-9.]+) mi/.exec(e.innerText.replace(/\\n/g,' '))[1])"); firsts[hood] = rows[0] if rows else None
            print('   ', hood, rows); step(len(rows) >= 3, f'{hood} has places close by')
        step(len(set(firsts.values())) >= 4, f'neighborhood changes what is nearest {firsts}'); c3.close()
        # place page: going there is the main action, checking in is right next to it
        pg.goto(BASE + '/place/slice'); pg.wait_for_timeout(600); step(pg.get_by_role('button', name=re.compile('^Check(ed)? in')).count() >= 1 and pg.get_by_role('button', name='Go there').count() >= 1, 'place page offers Go there and Check in'); pg.goto(BASE + '/you'); pg.wait_for_timeout(500)
        pg.get_by_role('button', name='Pick for me').click(); pg.wait_for_timeout(600)
        # Back closes sheets, not the page
        pg.go_back(); pg.wait_for_timeout(600); step(pg.query_selector('[role=dialog]') is None and '/you' in pg.url, 'Back closes the sheet ' + pg.url)
        # a trip: starts from the route page, shows above the tabs, closes with Undo, ends at the check-in
        c4 = new_ctx(b, 390, 844); p4 = c4.new_page(); p4.on('pageerror', lambda e: errs.append(f'flow: PAGEERROR {e}'))
        p4.goto(BASE + '/go/slice#now=18:30'); p4.wait_for_timeout(700); step('There by 6:38pm' in p4.get_by_test_id('eta').inner_text(), 'arrival time shows')
        p4.get_by_role('button', name='I know the way').click(); p4.wait_for_timeout(600); step(p4.get_by_test_id('trip-bar').count() == 1, 'trip bar shows on Watch')
        p4.get_by_role('button', name=re.compile('Close the trip')).click(); p4.wait_for_timeout(300); step(p4.get_by_test_id('trip-bar').count() == 0, 'trip closes')
        p4.get_by_role('button', name='Undo').click(); p4.wait_for_timeout(300); p4.get_by_test_id('trip-bar').get_by_role('button', name=re.compile('here')).click(); p4.wait_for_timeout(600)
        p4.locator('[data-testid=scanner] li button').first.click(); p4.wait_for_timeout(1800); step('/checkin/done/slice' in p4.url, 'trip place is first in the check-in list ' + p4.url)
        step(p4.evaluate(f"JSON.parse(localStorage.getItem('{KEY}')).trip") is None, 'checking in ends the trip')
        p4.goto(BASE + '/map'); p4.goto(BASE + '/go/slice#now=22:50'); p4.wait_for_timeout(700); step('too tight' in p4.get_by_test_id('eta-warn').inner_text(), 'says so when there is no time before closing'); c4.close()
        # unknown URL + deep links
        for path, sel in [('/nonsense', 'not-found'), ('/place/nope', 'not-found')]:
            pg.goto(BASE + path); pg.wait_for_timeout(600); step(pg.query_selector(f'[data-testid={sel}]') is not None, f'{path} shows NotFound')
        for path, page in [('/map', '/map'), ('/place/slice', '/place/slice'), ('/go/slice', '/go/slice'), ('/saved', '/saved'), ('/counter/slice', '/counter/slice')]:
            pg.goto(BASE + path); pg.wait_for_timeout(700)
            pages = pg.evaluate('[...document.querySelectorAll("[data-page]")].map(e=>e.dataset.page)')
            step(page in pages, f'deep link {path} loads {page} (has {pages})')
        ctx.close(); b.close()
    print('flow steps:', N['n'])

if '--flows' in opt: flows()
else: fit()
print('CONSOLE ERRORS:', json.dumps(errs[:30], indent=1))
print('FAILS:', len(fails))
sys.exit(1 if fails or errs else 0)
