// A name nobody declared only breaks when that line runs, on the one phone where it does (Settings > Help on an iPhone, Dec 23 2026). The build does not see it, this does.
import { spawnSync } from 'node:child_process'
const r = spawnSync('npx', ['oxlint', '-c', '.oxlint-undef.json', 'src'], { encoding: 'utf8' }), bad = (r.stdout + r.stderr).split('\n').filter(l => /error/.test(l) && !/ 0 errors/.test(l))
if (r.status !== 0 || bad.length) { console.error(bad.join('\n') || r.stderr); process.exit(1) }
console.log('undef: every name is declared, every hook in its place')
