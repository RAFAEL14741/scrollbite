// Two style files may not both style the same bare class: the later one breaks the other's page (Dec 22 2026: the menu page was squeezed to 122 px).
import { readFileSync, readdirSync } from 'node:fs'
import assert from 'node:assert'
const dir = new URL('../src/', import.meta.url), seen = {}, ok = new Set(['sb-you', 'plate-photo', 'sh-body'])
for (const f of readdirSync(dir).filter(f => f.endsWith('.css'))) {
  const css = readFileSync(new URL(f, dir), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
  for (const m of css.matchAll(/(?:^|[},;{])\s*\.([a-zA-Z][\w-]*)\s*(?=[,{:])/g)) (seen[m[1]] ||= new Set()).add(f)
}
const twice = Object.entries(seen).filter(([k, v]) => v.size > 1 && !ok.has(k)).map(([k, v]) => `.${k} in ${[...v].join(' and ')}`)
assert.deepEqual(twice, []); console.log('css: no class is styled in two files')
