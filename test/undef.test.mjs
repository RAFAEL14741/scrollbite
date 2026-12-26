// A name nobody declared only breaks when that line runs, on the one phone where it does (Settings > Help on an iPhone, Dec 23 2026). The build does not see it, this does.
import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
const ROOT = fileURLToPath(new URL('..', import.meta.url)) // straight through node: npx is a .cmd on Windows and does not start
const r = spawnSync(process.execPath, [join(ROOT, 'node_modules/oxlint/bin/oxlint'), '-c', '.oxlint-undef.json', 'src'], { cwd: ROOT, encoding: 'utf8' }), bad = ((r.stdout || '') + (r.stderr || '')).split('\n').filter(l => /error/.test(l) && !/ 0 errors/.test(l))
if (r.error) { console.error(r.error); process.exit(1) }
if (r.status !== 0 || bad.length) { console.error(bad.join('\n') || r.stderr || r.stdout); process.exit(1) }
console.log('undef: every name is declared, every hook in its place')
