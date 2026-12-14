// OWNER MODE — page config schema, curated options and templates (see docs/OWNER-MODE-BRIEF.md).
// A restaurant page = one jsonb-friendly config object. RestaurantPage.jsx draws it; OwnerMode.jsx edits it.

// Self-hosted title fonts (latin only) so they work offline and inside the artifact (CSP blocks Google Fonts).
import '@fontsource/anton/latin-400.css'
import '@fontsource/alfa-slab-one/latin-400.css'
import '@fontsource/fraunces/latin-700.css'
import '@fontsource/fraunces/latin-700-italic.css'

export const ACCENTS = [
  { id: 'ember', label: 'Ember', hex: '#FF5A2C' },
  { id: 'ketchup', label: 'Ketchup', hex: '#E8453C' },
  { id: 'mustard', label: 'Mustard', hex: '#F4B43B' },
  { id: 'basil', label: 'Basil', hex: '#4DB35E' },
  { id: 'teal', label: 'Teal', hex: '#22B3A6' },
  { id: 'blueberry', label: 'Blueberry', hex: '#6F8BFF' },
  { id: 'grape', label: 'Grape', hex: '#B07CF0' },
  { id: 'rose', label: 'Rose', hex: '#F27BA5' },
]

// Display font for titles. Body text is always Inter so pages stay readable.
export const FONTS = [
  { id: 'grotesk', label: 'Grotesk', family: "'Bricolage Grotesque', Inter, system-ui, sans-serif", weight: 800, track: '-0.02em', upper: false },
  { id: 'slab', label: 'Slab', family: "'Alfa Slab One', 'Rockwell', Georgia, serif", weight: 400, track: '-0.005em', upper: false },
  { id: 'poster', label: 'Poster', family: "Anton, 'Impact', 'Arial Narrow', sans-serif", weight: 400, track: '0.005em', upper: true },
  { id: 'serif', label: 'Serif', family: "Fraunces, Georgia, 'Times New Roman', serif", weight: 700, track: '-0.015em', upper: false },
]
export const fontOf = id => FONTS.find(f => f.id === id) || FONTS[0]

export const BLOCKS = {
  hero: { label: 'Cover', fixed: true },
  signature: { label: 'Signature dish' },
  special: { label: "Today's special" },
  deals: { label: 'Deals' },
  menu: { label: 'Menu' },
  story: { label: 'Our story' },
  gallery: { label: 'Gallery' },
  hours: { label: 'Hours & map' },
  reviews: { label: 'Reviews' },
}
const ORDER = Object.keys(BLOCKS)
const blocks = (on, order = ORDER) => [...order, ...ORDER.filter(b => !order.includes(b))].map(id => ({ id, on: id === 'hero' || on.includes(id) }))

export const TAGS = ['Spicy', 'Vegan', 'Vegetarian', 'Gluten-free', 'New', 'Chef pick', 'Shareable']
export const BADGES = ['Family owned', 'Since 1987', 'Halal', 'Cash only', 'Woman owned', 'Late night', 'Delivery', 'BYOB']

// Templates = starting points. They set look + block order, never the owner's words.
export const TEMPLATES = {
  classic: { label: 'ScrollBite', accent: '#FF5A2C', font: 'grotesk', hero: 'classic', menuStyle: 'list', blocks: blocks(['menu', 'reviews']) },
  diner: { label: 'Cozy diner', accent: '#F4B43B', font: 'slab', hero: 'diner', menuStyle: 'list', blocks: blocks(['special', 'signature', 'menu', 'story', 'hours', 'reviews'], ['hero', 'special', 'signature', 'menu', 'story', 'hours', 'reviews']) },
  street: { label: 'Street food', accent: '#FF5A2C', font: 'poster', hero: 'street', menuStyle: 'grid', blocks: blocks(['signature', 'deals', 'menu', 'gallery', 'hours', 'reviews'], ['hero', 'signature', 'deals', 'menu', 'gallery', 'hours', 'reviews']) },
  bakery: { label: 'Bakery', accent: '#F27BA5', font: 'serif', hero: 'bakery', menuStyle: 'grid', blocks: blocks(['special', 'menu', 'story', 'gallery', 'hours', 'reviews'], ['hero', 'special', 'menu', 'story', 'gallery', 'hours', 'reviews']) },
  date: { label: 'Date night', accent: '#B07CF0', font: 'serif', hero: 'date', menuStyle: 'list', blocks: blocks(['signature', 'story', 'menu', 'gallery', 'reviews', 'hours'], ['hero', 'signature', 'story', 'menu', 'gallery', 'reviews', 'hours']) },
}
export const VIBES = ['diner', 'street', 'bakery', 'date']

// No saved config = this. It reproduces the old ScrollBite restaurant page.
export const defaultConfig = placeId => ({
  v: 1, placeId, template: 'classic',
  theme: { accent: TEMPLATES.classic.accent, font: 'grotesk', hero: 'classic', menuStyle: 'list' },
  logo: null,
  cover: { kind: 'dish', dish: null, src: null, status: 'live' },
  blocks: TEMPLATES.classic.blocks,
  touches: { cta: '', badges: [], tagline: '', pinned: null, highlights: [] },
  story: { title: '', text: '', by: '', photo: null },
  special: { itemId: null, note: '' },
  menu: { items: {}, added: [] },
  team: [{ name: 'You', role: 'owner' }],
  updated: 0,
})

// Switching template keeps everything the owner wrote; only look + block order change.
export const applyTemplate = (cfg, id) => {
  const t = TEMPLATES[id]
  return { ...cfg, template: id, theme: { ...cfg.theme, accent: t.accent, font: t.font, hero: t.hero, menuStyle: t.menuStyle }, blocks: t.blocks.map(b => ({ ...b })) }
}

// Clean anything read from storage / the server into a valid config (never trust stored shapes).
const str = (x, n = 300) => (typeof x === 'string' ? x.slice(0, n) : '')
const media = x => (typeof x === 'string' && (x.startsWith('data:image/') || x.startsWith('blob:') || x.startsWith('https://')) ? x : null)
export function cleanConfig(placeId, raw) {
  const d = defaultConfig(placeId)
  if (!raw || typeof raw !== 'object') return d
  const th = raw.theme || {}
  const seen = new Set()
  const bl = (Array.isArray(raw.blocks) ? raw.blocks : []).filter(b => b && BLOCKS[b.id] && !seen.has(b.id) && seen.add(b.id)).map(b => ({ id: b.id, on: b.id === 'hero' || !!b.on }))
  ORDER.forEach(id => { if (!seen.has(id)) bl.push({ id, on: id === 'hero' }) })
  if (bl[0].id !== 'hero') { const h = bl.findIndex(b => b.id === 'hero'); bl.unshift(bl.splice(h, 1)[0]) }
  const t = raw.touches || {}, c = raw.cover || {}, m = raw.menu || {}
  return {
    ...d,
    template: TEMPLATES[raw.template] ? raw.template : 'classic',
    theme: { accent: /^#[0-9a-f]{6}$/i.test(th.accent) ? th.accent : d.theme.accent, font: fontOf(th.font).id, hero: TEMPLATES[th.hero] ? th.hero : 'classic', menuStyle: th.menuStyle === 'grid' ? 'grid' : 'list' },
    logo: media(raw.logo),
    cover: { kind: ['dish', 'photo', 'video'].includes(c.kind) ? c.kind : 'dish', dish: str(c.dish, 40) || null, src: media(c.src), status: ['live', 'pending', 'rejected'].includes(c.status) ? c.status : 'live' },
    blocks: bl,
    touches: { cta: str(t.cta, 24), badges: (Array.isArray(t.badges) ? t.badges : []).map(b => str(b, 22)).filter(Boolean).slice(0, 3), tagline: str(t.tagline, 80), pinned: str(t.pinned, 40) || null, highlights: (Array.isArray(t.highlights) ? t.highlights : []).filter(h => h && h.dish).slice(0, 5).map(h => ({ label: str(h.label, 14), dish: str(h.dish, 40) })) },
    story: { title: str(raw.story?.title, 40), text: str(raw.story?.text, 400), by: str(raw.story?.by, 40), photo: media(raw.story?.photo) },
    special: { itemId: str(raw.special?.itemId, 40) || null, note: str(raw.special?.note, 60) },
    menu: {
      items: Object.fromEntries(Object.entries(m.items || {}).map(([k, v]) => [str(k, 40), { price: Number(v?.price) > 0 ? Math.min(999, Number(v.price)) : undefined, photo: media(v?.photo), tags: (v?.tags || []).filter(x => TAGS.includes(x)), soldOut: !!v?.soldOut }])),
      added: (Array.isArray(m.added) ? m.added : []).filter(a => a && a.id && a.name).slice(0, 40).map(a => ({ id: str(a.id, 40), name: str(a.name, 40), price: Math.max(0, Math.min(999, Number(a.price) || 0)), cat: str(a.cat, 24) || 'New', desc: str(a.desc, 90), photo: media(a.photo), tags: (a.tags || []).filter(x => TAGS.includes(x)), soldOut: !!a.soldOut })),
    },
    team: (Array.isArray(raw.team) && raw.team.length ? raw.team : d.team).slice(0, 6).map(p => ({ name: str(p.name, 30) || 'Member', role: p.role === 'manager' ? 'manager' : 'owner' })),
    updated: Number(raw.updated) || 0,
  }
}

// ---- color: contrast check for custom accents ----
const lin = c => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))
export const lum = hex => { const [r, g, b] = rgb(hex).map(lin); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
export const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) }
const PAGE = '#0E0C0A', DARK = '#0E0C0A', LIGHT = '#FFFFFF'
// Text color that sits on the accent (buttons, badges).
export const onAccent = hex => (contrast(hex, DARK) >= contrast(hex, LIGHT) ? DARK : LIGHT)
// Lighten a color until it reads on the dark page (>= 3:1, the WCAG bar for UI parts).
export function fixAccent(hex) {
  let [r, g, b] = rgb(hex), out = hex, i = 0
  while (contrast(out, PAGE) < 3 && i++ < 30) { r += (255 - r) * 0.12; g += (255 - g) * 0.12; b += (255 - b) * 0.12; out = '#' + [r, g, b].map(v => Math.round(v).toString(16).padStart(2, '0')).join('') }
  return out
}
export const accentCheck = hex => { const ok = contrast(hex, PAGE) >= 3; return { ok, fixed: ok ? hex : fixAccent(hex), ratio: contrast(hex, PAGE) } }
