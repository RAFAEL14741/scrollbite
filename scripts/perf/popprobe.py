from playwright.sync_api import sync_playwright
src=open('/tmp/perf/measure.py').read(); INIT=src.split('INIT = r"""')[1].split('"""')[0] % 'false'
J="""sel=>new Promise(r=>{const b=document.querySelector(sel);const t0=performance.now();let f=0,mx=0,last=t0;b.click();const h=performance.now()-t0;const loop=t=>{mx=Math.max(mx,t-last);last=t;if(++f<30)requestAnimationFrame(loop);else r([Math.round(h),Math.round(mx)])};requestAnimationFrame(loop)})"""
with sync_playwright() as pw:
    b=pw.chromium.launch(); ctx=b.new_context(viewport={'width':390,'height':844},device_scale_factor=3,is_mobile=True,has_touch=True)
    ctx.add_init_script(INIT); pg=ctx.new_page(); cdp=ctx.new_cdp_session(pg)
    pg.goto('http://localhost:4173/#now=14:00'); pg.wait_for_selector('section.reel'); pg.wait_for_timeout(2000)
    cdp.send('Emulation.setCPUThrottlingRate', {'rate': 4}); o=[];c=[]
    for k in range(4):
        o.append(pg.evaluate(J, 'section.reel[data-active] button[aria-label^="Open "]')); pg.wait_for_timeout(800)
        c.append(pg.evaluate(J, '[data-page^="/r/"] button[aria-label=Back]')); pg.wait_for_timeout(800)
    print('open [handler, worst frame gap in next 30 frames]', o); print('back', c); b.close()
