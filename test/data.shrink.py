#!/usr/bin/env python3
"""Clips made small on the phone (src/shrink.js, src/media.js), in Chromium with real files from ffmpeg.
  SB_PORT=5520 flock /tmp/browser.lock python3 test/data.shrink.py [folder for the results]
Chromium has H.264 but, like Safari before 26, cannot make AAC: so this also proves that sound is copied. HEVC (what iPhones film) cannot be opened by it: that shows the way back.
What only a real iPhone can tell is in test/data.iphone.txt."""
import os, sys, json, subprocess as sp, time, atexit, base64, tempfile, io
from playwright.sync_api import sync_playwright
from PIL import Image, ImageChops, ImageStat
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(ROOT); T = tempfile.mkdtemp(prefix='sb-shrink-'); OUT = sys.argv[1] if len(sys.argv) > 1 else T; os.makedirs(OUT, exist_ok=True)
P = int(os.environ.get('SB_PORT', 5520)) + 4; fails, n = [], [0]
def step(ok, m):
    n[0] += 1
    if not ok: fails.append(m); print('  FAIL', m)
def ff(*a): sp.run(['ffmpeg', '-v', 'error', '-y', *a], check=True, stderr=sp.DEVNULL)
def src(name, size, rate, secs, *more, rot=None, sound='aac', mbit='16M', codec=('-c:v', 'libx264', '-preset', 'ultrafast')):
    f = f'{T}/{name}'; snd = [] if not sound else ['-f', 'lavfi', '-i', f'sine=frequency=440:duration={secs}']
    ff('-f', 'lavfi', '-i', f'testsrc2=size={size}:rate={rate}:duration={secs}', *snd, '-vf', 'scale=out_color_matrix=bt709', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', *codec, '-b:v', mbit, '-pix_fmt', 'yuv420p', *(['-c:a', sound, '-ac', '2'] if sound else []), '-metadata', 'location=+40.0362-075.0465/', *more, f)
    if rot is not None: os.rename(f, f + '.x.mp4'); ff('-display_rotation', str(rot), '-i', f + '.x.mp4', '-c', 'copy', f)
    return f
F = {
  'portrait60.mov': src('portrait60.mov', '1080x1920', 60, 12), 'landscape.mp4': src('landscape.mp4', '1920x1080', 30, 6), 'turned.mov': src('turned.mov', '1920x1080', 30, 6, rot=90), 'turned2.mov': src('turned2.mov', '1920x1080', 30, 6, rot=-90),
  'long30.mp4': src('long30.mp4', '1080x1920', 30, 30), 'silent.mp4': src('silent.mp4', '1080x1920', 30, 6, sound=None), 'pcm.mov': src('pcm.mov', '1080x1920', 30, 5, sound='pcm_s16le'), 'small.mp4': src('small.mp4', '720x1280', 30, 6, mbit='1500k'),
  'low.mp4': src('low.mp4', '480x854', 24, 5, mbit='6M'), 'min75.mp4': src('min75.mp4', '320x568', 10, 75, mbit='200k'), 'hevc.mov': src('hevc.mov', '1080x1920', 30, 5, mbit='4M', codec=('-c:v', 'libx265', '-preset', 'ultrafast', '-tag:v', 'hvc1')),
}
ff('-i', F['portrait60.mov'], '-c', 'copy', '-movflags', '+faststart', f'{T}/fs.mp4'); open(f'{T}/cut.mp4', 'wb').write(open(f'{T}/fs.mp4', 'rb').read(3000000)); open(f'{T}/junk.mp4', 'wb').write(os.urandom(200000)); F['cut.mp4'] = f'{T}/cut.mp4'; F['junk.mp4'] = f'{T}/junk.mp4'
def probe(f): return json.loads(sp.run(['ffprobe', '-v', 'error', '-show_streams', '-show_format', '-of', 'json', f], capture_output=True, text=True).stdout)
def frame(f, t, size): return Image.open(io.BytesIO(sp.run(['ffmpeg', '-v', 'error', '-ss', str(t), '-i', f, '-frames:v', '1', '-vf', f'scale={size[0]}:{size[1]}', '-f', 'image2pipe', '-c:v', 'png', '-'], capture_output=True).stdout)).convert('RGB')
def differ(a, b): return sum(ImageStat.Stat(ImageChops.difference(a, b)).mean) / 3

sp.run(['npx', 'vite', 'build', '-c', 'test/data.page/vite.config.js', '--outDir', f'{T}/app'], check=True, env={**os.environ, 'VITE_SB_URL': f'http://localhost:{P + 9}', 'VITE_TILES': f'http://localhost:{P + 9}/x', 'VITE_OVERPASS': f'http://localhost:{P + 9}/x'})
srv = sp.Popen(['npx', 'vite', 'preview', '-c', 'test/data.page/vite.config.js', '--outDir', f'{T}/app', '--port', str(P), '--strictPort'], stdout=sp.DEVNULL, start_new_session=True); atexit.register(lambda: os.killpg(srv.pid, 15)); time.sleep(2)
RUN = '''async o => { const f = document.querySelector('#f').files[0], seen = []; const c = new AbortController(); if (o.stop) setTimeout(() => c.abort(), o.stop)
  if (o.gone) for (const k of o.gone) delete window[k]
  const t = performance.now(); let r; try { r = await lib.media.prepare(f, { onProgress: p => seen.push(p), signal: c.signal }) } catch (e) { return { error: e.message, code: e.code, ms: performance.now() - t } }
  const b64 = async b => { const u = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s) }
  const { width, height } = r.poster ? await createImageBitmap(r.poster) : {}
  return { ms: performance.now() - t, size: r.blob.size, type: r.type, ext: r.ext, note: r.note, secs: r.secs, steps: seen.length, up: seen.every((x, i) => !i || x >= seen[i - 1]), last: seen.at(-1), poster: r.poster && [width, height, r.poster.size], data: await b64(r.blob), cover: r.poster && await b64(r.poster) } }'''
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page()
    def go(name, **o):
        pg.goto(f'http://localhost:{P}/'); pg.wait_for_function('window.lib'); pg.evaluate("document.body.insertAdjacentHTML('beforeend','<input type=file id=f>')"); pg.set_input_files('#f', F[name]); r = pg.evaluate(RUN, o)
        if r.get('data'): f = f'{OUT}/out-{name.split(".")[0]}.mp4'; open(f, 'wb').write(base64.b64decode(r.pop('data'))); r['file'] = f
        if r.get('cover'): open(f'{OUT}/cover-{name.split(".")[0]}.jpg', 'wb').write(base64.b64decode(r.pop('cover')))
        return r
    for name, want, secs, snd in [('portrait60.mov', (720, 1280), 12, 1), ('landscape.mp4', (1280, 720), 6, 1), ('turned.mov', (720, 1280), 6, 1), ('turned2.mov', (720, 1280), 6, 1), ('long30.mp4', (720, 1280), 15, 1), ('silent.mp4', (720, 1280), 6, 0), ('low.mp4', (480, 854), 5, 1)]:
        r = go(name)
        if 'file' not in r: step(False, f'{name}: {r}'); continue
        q = probe(r['file']); v = next(s for s in q['streams'] if s['codec_type'] == 'video'); a = [s for s in q['streams'] if s['codec_type'] == 'audio']; dur = float(q['format']['duration']); mbit = int(q['format']['size']) * 8 / dur / 1e6; fps = eval(v['avg_frame_rate'])
        d = differ(frame(F[name], 1, want), frame(r['file'], 1, want))
        print(f"{name:15} {os.path.getsize(F[name]) / 1e6:5.1f} -> {r['size'] / 1e6:4.1f} MB, {v['codec_name']} {v.get('profile')} {v['width']}x{v['height']} {fps:.0f}fps {dur:.2f}s {mbit:.2f} Mbit, sound {[s['codec_name'] for s in a]}, {r['ms'] / 1000:.1f}s, {r['steps']} steps, picture off by {d:.1f}, cover {r['poster']}, note {r['note']!r}")
        step((v['width'], v['height']) == want and v['codec_name'] == 'h264', f'{name}: size'); step(not any('rotation' in x for x in v.get('side_data_list', [])), f'{name}: upright without a flag'); step(abs(dur - secs) < 0.15, f'{name}: {dur} seconds'); step(fps < 31, f'{name}: {fps} fps'); step(mbit < 2.9, f'{name}: {mbit} Mbit')
        step(len(a) == snd and all(s['codec_name'] == 'aac' for s in a), f'{name}: sound'); step(d < 5, f'{name}: the picture is not the same ({d})'); step(r['type'] == 'video/mp4' and r['ext'] == 'mp4', f'{name}: type'); step(r['steps'] > 3 and r['up'] and r['last'] == 1, f"{name}: progress {r['steps']} {r['last']}")
        step(r['poster'] and max(r['poster'][:2]) <= 1280 and r['poster'][2] <= 62000 + 40000, f"{name}: cover {r['poster']}"); step(b'40.0362' not in open(r['file'], 'rb').read(), f'{name}: no place in it')
        if snd:
            def tone(f): return sp.run(['ffmpeg', '-v', 'error', '-t', '3', '-i', f, '-vn', '-ac', '1', '-ar', '8000', '-f', 's16le', '-'], capture_output=True).stdout
            import array; s = array.array('h', tone(r['file'])); cross = sum(1 for i in range(1, len(s)) if s[i - 1] < 0 <= s[i]) / (len(s) / 8000); step(430 < cross < 450, f'{name}: the tone is {cross:.0f} Hz')
    step(go('long30.mp4')['note'] == 'That was 30 seconds. We kept the first 15.', 'the long one says so')
    r = go('small.mp4'); step(r.get('steps') == 0 and abs(r['size'] - os.path.getsize(F['small.mp4'])) < 100 and r['note'] is None and b'40.0362' not in open(r['file'], 'rb').read(), f"small stays as it is: {r}")
    r = go('pcm.mov'); step(r.get('type') == 'video/quicktime' and 'could not make your clip smaller. It is' in (r['note'] or ''), f"sound that cannot be copied: the clip as it was, and it says so: {r.get('note') or r}")
    r = go('hevc.mov'); step(r.get('size') and r['ext'] == 'mov', f'a film this browser cannot open still goes up: {r}'); r = go('min75.mp4'); step('75 seconds. Cut the best 15' in r.get('error', ''), f'over a minute: {r}')
    for name in ('junk.mp4',): r = go(name); step(r.get('error') == 'That video could not be prepared. Try another one, or a photo.', f'{name}: {r}')
    r = go('cut.mp4'); step('error' in r or r.get('poster'), f"half a file: {r}"); print('half a file ->', r.get('error') or r)
    r = go('portrait60.mov', stop=700); step(r.get('code') == 'stopped' and r['ms'] < 4000, f'stopped: {r}')
    # a phone that cannot do it, and one whose video chip stands still
    r = go('silent.mp4', gone=['VideoEncoder']); step(r.get('size') and 'could not make' in r['note'], f"no encoder: {r.get('note') or r}"); r = go('long30.mp4', gone=['VideoEncoder']); step('30 seconds and this phone cannot cut it here' in r.get('error', ''), f'no encoder, 30 s: {r}')
    pg.goto(f'http://localhost:{P}/'); pg.wait_for_function('window.lib'); pg.evaluate("document.body.insertAdjacentHTML('beforeend','<input type=file id=f>')"); pg.set_input_files('#f', F['silent.mp4'])
    r = pg.evaluate('''async () => { VideoEncoder.prototype.encode = f => {}; VideoEncoder.prototype.flush = () => new Promise(() => {}); const t = Date.now(), r = await lib.shrink.shrink(document.querySelector('#f').files[0], { still: 2000 }); return { ...r, ms: Date.now() - t } }'''); step(r['why'] == 'slow' and r['ms'] < 9000, f'a chip that stands still: {r}')
    b.close()
print(f'{n[0]} checks, {len(fails)} failed'); sys.exit(bool(fails))
