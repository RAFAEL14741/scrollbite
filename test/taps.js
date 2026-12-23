// taps.js: runs inside the page for test/taps.py. Finds everything that looks tappable, asks whether a finger can reach it, and watches what a tap does.
(() => {
  if (window.__T) return
  const SEL = 'button,a[href],input:not([type=hidden]):not([type=file]),textarea,select,summary,label,[role=button],[role=link],[role=switch],[role=tab],[role=radio],[role=checkbox],[role=menuitem],[role=option],[contenteditable=true]'
  const NAMES = (window.__names || []).filter(n => n && n.length > 2).sort((a, b) => b.length - a.length).map(n => n.toLowerCase().replace(/\u2019/g, "'"))
  const props = e => { for (const k in e) if (k.startsWith('__reactProps$')) return e[k]; return null }
  const vis = e => { if (!e.isConnected || e.closest('[inert],[data-idle]')) return false; const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 && (!e.checkVisibility || e.checkVisibility({ visibilityProperty: true })) }
  const say = e => { const inp = e.matches('label') && e.querySelector('input,textarea,select'); return (e.getAttribute('aria-label') || (inp && inp.getAttribute('aria-label')) || (e.labels && e.labels[0] && e.labels[0].textContent) || e.placeholder || e.innerText || e.title || '').replace(/\s+/g, ' ').trim() }
  const norm = t => { let s = t.toLowerCase().replace(/\u2019/g, "'"), hit = false; for (const n of NAMES) if (s.includes(n)) { s = s.split(n).join('*'); hit = true } s = s.replace(/\d+([.:]\d+)?/g, '#'); if (hit) s = s.slice(0, s.indexOf('*') + 1); return s.slice(0, 60) }
  const cls = x => String(x.getAttribute('class') || '').split(/\s+/).slice(0, 2).join('.')
  const sig = e => { const l = []; for (let i = 0, x = e; x && i < 3 && x !== document.body; i++, x = x.parentElement) l.push(x.tagName.toLowerCase() + '.' + cls(x)); return l.join('<') }
  const zone = () => [...document.querySelectorAll('[role=dialog]')].filter(vis).pop() || [...document.querySelectorAll('.layer[data-page]')].filter(x => !x.closest('[inert]')).pop() || null
  const isOff = e => (e.disabled || e.getAttribute('aria-disabled') === 'true' ? 1 : 0)
  const box = e => { const r = e.getBoundingClientRect(); let [l, t, R, b] = [r.left, r.top, r.right, r.bottom]; for (const p of ['::after', '::before']) { const a = getComputedStyle(e, p); if (a.content !== 'none' && a.position === 'absolute' && a.pointerEvents !== 'none') { const g = k => Math.max(0, -parseFloat(a[k]) || 0); l -= g('left'); R += g('right'); t -= g('top'); b += g('bottom') } } const lab = e.matches('input,select,textarea') && e.closest('label,.field'); if (lab) { const q = lab.getBoundingClientRect(); l = Math.min(l, q.left); t = Math.min(t, q.top); R = Math.max(R, q.right); b = Math.max(b, q.bottom) } return { w: R - l, h: b - t } }
  const where = e => e.closest('[role=dialog]') ? 'sheet' : e.closest('[data-navbar],[data-rail]') ? 'bar' : e.closest('[data-testid=toast]') ? 'toast' : e.closest('.layer') ? 'page' : 'tab'
  const away = e => { const f = e.closest('.reel'); if (!f) return false; const r = f.getBoundingClientRect(); return r.top > 60 || r.bottom < innerHeight * .4 }
  const mid = e => { const r = e.getBoundingClientRect(); return r.top + r.height / 2 }
  let plain = new WeakSet()
  const every = quick => {
    const top = [...document.querySelectorAll('[role=dialog][aria-modal=true]')].filter(vis).pop(), free = e => !top || top.contains(e) || !!e.closest('[data-testid=toast]') // under a modal nothing counts
    const l = [...document.querySelectorAll(SEL)].filter(vis).filter(e => !(e.matches('input,textarea,select') && e.closest('label') && vis(e.closest('label')) && e.closest('label').matches('label')) || e.closest('label').querySelectorAll('button').length).filter(e => !(e.matches('label') && (!e.querySelector('input,textarea,select') || e.querySelector('button')))) // a label stands for the field in it; one that only names a field is text
    const extra = []; if (quick) return l.filter(e => free(e) && !away(e) && !e.matches('select.q-select') /* the wheel lies over it, it is for the keyboard */)
    for (const e of document.querySelectorAll('div,span,li,p,section,article,ul,canvas,figure,h1,h2,h3')) { if (!vis(e) || e.matches(SEL)) continue; const p = props(e); if (e.closest(SEL) || e.querySelector(SEL)) continue; if ((p && typeof p.onClick === 'function') || (getComputedStyle(e).cursor === 'pointer' && getComputedStyle(e.parentElement || e).cursor !== 'pointer')) { extra.push(e); plain.add(e) } }
    return l.concat(extra).filter(e => free(e) && !away(e) && !e.matches('select.q-select') && !(e.matches('.q-item') && (e.hasAttribute('data-on') || Math.abs(mid(e) - mid(e.parentElement)) > 60)) && !(e.closest('[data-testid=map]') && e.matches('.sb-pin') && hits(e).some(x => x))) // a pin off the map, or under another one, is reached by moving the map
  }
  const keyOf = e => `${where(e)}|${sig(e)}|${norm(say(e))}${isOff(e) ? '|off' : ''}`
  const what = h => { const by = h.closest('[data-testid]'); return `${h.tagName.toLowerCase()}.${cls(h)}${h.innerText ? ' "' + h.innerText.slice(0, 24).replace(/\s+/g, ' ') + '"' : ''}${by ? ' in ' + by.dataset.testid : ''}` }
  const hits = e => { // can a finger reach it? centre and four points inside
    const r = (getComputedStyle(e).display === 'inline' && e.getClientRects()[0]) || e.getBoundingClientRect(), lab = e.closest('label')
    const ok = (x, y) => { if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) return 'outside'; const h = document.elementFromPoint(x, y); return !h ? 'nothing' : e.contains(h) || (lab && lab.contains(h)) ? '' : what(h) }
    return [[.5, .5], [.2, .25], [.8, .25], [.2, .75], [.8, .75]].map(([a, b]) => ok(r.left + r.width * a, r.top + r.height * b))
  }
  const scrollers = e => { const l = []; for (let x = e.parentElement; x; x = x.parentElement) if (x.scrollHeight > x.clientHeight + 1 || x.scrollWidth > x.clientWidth + 1) l.push(x); return l }
  const bring = e => { if (!hits(e).some(x => x)) return; e.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' }) }
  const PROPS = ['scale', 'translate', 'transform', 'opacity', 'backgroundColor', 'color', 'filter', 'textDecorationThickness', 'textDecorationLine', 'boxShadow']
  const looks = e => [e, ...[...e.querySelectorAll('*')].slice(0, 30), ...(e.closest('label') ? [e.closest('label')] : [])].map(x => { const s = getComputedStyle(x); return PROPS.map(p => s[p]).join('|') }).join('\n')
  const words = () => (zone() || document.querySelector('[data-tab]:not([inert])') || document.body).innerText.replace(/\d+/g, '')
  let W = null; const noise = new Map()
  new MutationObserver(l => { const t = performance.now(); for (const m of l) { const n = m.target; if (n.id === 't-box' || (m.type === 'attributes' && /^(data-vt|data-dir|data-nav|tabindex)$/.test(m.attributeName))) continue; if (!W || !W.down) { const q = noise.get(n) || []; q.push(t); if (q.length > 3) q.shift(); noise.set(n, q); continue } if (W.noisy.has(n)) continue; if (W.up) { W.first ??= t; W.n++; if (W.what.length < 3) W.what.push(`${n.nodeType === 1 ? n.tagName.toLowerCase() + '.' + cls(n) : '#text'} ${m.attributeName || m.type}`) } else W.held++ } }).observe(document, { subtree: true, childList: true, attributes: true, characterData: true })
  addEventListener('pointerdown', () => { const w = W; if (!w || w.down) return; w.down = performance.now(); setTimeout(() => { if (w.el.isConnected) w.press = looks(w.el) !== w.before }, 90) }, true)
  const lift = () => { if (W) W.up ??= performance.now() }; addEventListener('pointerup', lift, true); addEventListener('touchend', lift, true); addEventListener('pointercancel', () => { if (W) W.cancel = 1 }, true)
  addEventListener('scroll', () => { if (W && W.up) W.scroll = 1 }, true)
  addEventListener('click', e => { if (W) { W.click = performance.now(); W.on = W.el.contains(e.target) || e.target.contains(W.el) || !!e.target.closest('label')?.contains(W.el) } }, true)
  addEventListener('click', e => { const a = e.target.closest?.('a[href]'); if (a && (a.target === '_blank' || a.origin !== location.origin || !/^http/.test(a.protocol))) { e.preventDefault(); if (W) W.ext = a.href.slice(0, 60) } }, true)
  const mark = (k, v) => { if (W) W[k] = v ?? true }, late = () => (W && W.click ? Math.round(performance.now() - W.click) : -1)
  const put = (o, k, v) => { try { Object.defineProperty(o, k, { value: v, configurable: true }) } catch { /* fixed */ } }
  put(navigator, 'share', async x => { mark('share', late()); (window.__shared ||= []).push(x) }); put(navigator, 'clipboard', { writeText: async () => mark('copy', late()), readText: async () => { mark('paste', late()); return '' }, write: async () => mark('copy', late()) })
  window.open = u => { mark('ext', String(u).slice(0, 60)); return null }; window.print = () => mark('ext', 'print')
  const was = HTMLInputElement.prototype.click; HTMLInputElement.prototype.click = function () { if (this.type === 'file') { mark('file', late()); return undefined } return was.call(this) }
  window.__T = {
    /** Everything tappable now. audit: where, how big, covered by what (each one is scrolled to the middle first, as a person would). */
    list(audit) {
      const seen = {}, out = [], pos = []
      if (audit) document.querySelectorAll('*').forEach(s => { if (s.scrollTop || s.scrollLeft) pos.push([s, s.scrollTop, s.scrollLeft]) })
      for (const e of every(!audit)) {
        const key = keyOf(e), k = seen[key] = (seen[key] || 0) + 1, w = where(e); if (k > 2) continue
        const on = e.getAttribute('aria-current') || e.getAttribute('aria-selected') === 'true' || e.getAttribute('aria-checked') === 'true' && e.getAttribute('role') === 'radio' || e.getAttribute('aria-pressed') === 'true' && !!(e.closest('[role=group],[role=radiogroup]') || e.matches('.sb-pin')) ? 1 : 0
        const x = { key, nth: k, label: say(e).slice(0, 60), tag: e.tagName.toLowerCase(), type: e.type || (e.matches('label') && (e.querySelector('input')?.type || (e.querySelector('textarea') ? 'text' : ''))) || '', where: w, off: isOff(e), on, plain: plain.has(e) ? 1 : 0, busy: e.getAttribute('aria-busy') === 'true' ? 1 : 0 }
        if (audit) { if (w !== 'bar') bring(e); const b = box(e), s = getComputedStyle(e); x.w = Math.round(b.w); x.h = Math.round(b.h); x.hits = hits(e); x.inline = s.display === 'inline' || (e.tagName === 'A' && !!e.closest('p')); if (x.off) x.dim = +s.opacity < .95 || e.hasAttribute('data-off') || s.color !== looks.ink }
        out.push(x)
      }
      if (audit) document.querySelectorAll('*').forEach(s => { if (s.scrollTop || s.scrollLeft) { const p = pos.find(y => y[0] === s); s.scrollTo({ top: p ? p[1] : 0, left: p ? p[2] : 0, behavior: 'instant' }) } }); return out
    },
    find(key, nth = 1) { for (const quick of [true, false]) { let k = 0; const e = every(quick).find(e => keyOf(e) === key && ++k === nth); if (e) return e } return null },
    at(e) { const r = (getComputedStyle(e).display === 'inline' && e.getClientRects()[0]) || e.getBoundingClientRect(); let p = [r.left + r.width / 2, r.top + r.height / 2]; const h = hits(e); if (h[0]) { const i = h.findIndex(x => !x); if (i > 0) p = [r.left + r.width * [.5, .2, .8, .2, .8][i], r.top + r.height * [.5, .25, .25, .75, .75][i]] } return p },
    /** Where to tap, and start to watch. */
    arm(key, nth, still) { const e = this.find(key, nth); if (!e) return null; if (!still) bring(e); const t = performance.now(), noisy = new Set(); noise.forEach((v, n) => { if (v.length > 2 && t - v[0] < 1400) noisy.add(n) }) /* what moves by itself, like the line of a clip */; W = { el: e, before: looks(e), noisy, n: 0, held: 0, what: [], text: words(), url: location.pathname + location.hash, foc: document.activeElement }; return this.at(e) },
    /** What came of it. null = nothing yet. */
    done(final) { const w = W; if (!w) return null; const f = document.activeElement, field = /^(INPUT|TEXTAREA|SELECT)$/.test(f?.tagName || '') && (w.el === f || w.el.contains(f) || !!w.el.closest('label')?.contains(f))
      const o = { click: !!w.click, on: w.on, press: w.press, first: w.first && w.up ? Math.round(w.first - w.up) : null, n: w.n, held: w.held, what: w.what, ext: w.ext, share: w.share, copy: w.copy, paste: w.paste, file: w.file, typed: field, scroll: w.scroll, cancel: w.cancel, url: location.pathname + location.hash !== w.url, text: !!w.up && words() !== w.text }
      o.ok = !!(o.n || o.held || o.ext || o.share != null || o.copy != null || o.paste != null || o.file != null || o.typed || o.scroll || o.url || o.text); if (final) W = null; return o.ok || final ? o : null },
    state() { const z = zone(), d = z?.getAttribute?.('role') === 'dialog'; return { path: location.pathname, page: [...document.querySelectorAll('.layer[data-page]')].filter(x => !x.closest('[inert]')).pop()?.dataset.page || document.querySelector('[data-tab]:not([inert])')?.dataset.page || '', dialog: d ? norm(z.getAttribute('aria-label') || z.querySelector('h1,h2,h3')?.textContent || 'sheet') : '', text: (z || document.querySelector('[data-tab]') || document.body).innerText.slice(0, 2500), frozen: !d && !!document.querySelector('[data-navbar],[data-rail],.layer') && !every(true).length, sk: !!document.querySelector('.layer:not([inert]) .sk, [data-tab]:not([inert]) .sk, [data-testid=boot]'), n: every(true).length } },
    looks,
    /** Where everything is, to know when it has stopped moving. */
    spots() { return every(true).slice(0, 40).map(e => { const r = e.getBoundingClientRect(); return Math.round(r.left) + ',' + Math.round(r.top) }).join(' ') },
    names() { return every(true).map(e => where(e) + ' ' + say(e).slice(0, 40)) },
    mark(key, nth) { const e = this.find(key, nth); if (!e) return; const r = e.getBoundingClientRect(), d = document.createElement('div'); d.id = 't-box'; d.style.cssText = `position:fixed;z-index:99999;pointer-events:none;border:3px solid #f0f;left:${r.left - 3}px;top:${r.top - 3}px;width:${r.width + 6}px;height:${r.height + 6}px`; document.body.append(d) }, unmark() { document.getElementById('t-box')?.remove() },
  }
})()
