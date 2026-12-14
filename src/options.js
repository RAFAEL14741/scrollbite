// Item options (Uber Eats style groups). Groups are shared by id; a dish lists the group ids it uses.
// type: single (radio) | multi (checkbox, max N, first `free` picks cost $0) | remove (strike-through chips, always $0)
// required = min > 0. A single group with a `def` choice starts picked; one with no def forces a choice (the gate).
const c = (id, label, delta = 0, def) => ({ id, label, delta, def })

export const GROUPS = {
  pz_size: { title: 'Size', type: 'single', min: 1, max: 1, choices: [c('l', '14" large', 0, 1), c('xl', '18" XL', 6)] },
  pz_crust: { title: 'Crust', type: 'single', min: 1, max: 1, choices: [c('thin', 'Thin', 0, 1), c('hand', 'Hand-tossed'), c('well', 'Well done')] },
  pz_top: { title: 'Extra toppings', sub: 'Up to 4', type: 'multi', min: 0, max: 4, choices: [c('pep', 'Pepperoni', 2), c('honey', 'Hot honey', 1.5), c('mush', 'Mushroom', 1.5), c('chz', 'Extra cheese', 2)] },
  pz_rm: { title: 'Remove', type: 'remove', min: 0, max: 9, choices: [c('ham', 'Ham'), c('sal', 'Salami')] },

  bg_pat: { title: 'Patties', type: 'single', min: 1, max: 1, choices: [c('s', 'Single', -3), c('d', 'Double', 0, 1), c('t', 'Triple', 4)] },
  bg_chz: { title: 'Cheese', type: 'single', min: 1, max: 1, choices: [c('am', 'American', 0, 1), c('ch', 'Cheddar'), c('no', 'No cheese')] },
  bg_add: { title: 'Add-ons', type: 'multi', min: 0, max: 3, choices: [c('bac', 'Bacon', 2.5), c('egg', 'Egg', 2), c('jal', 'Jalapeños', 1)] },
  bg_rm: { title: 'Remove', type: 'remove', min: 0, max: 9, choices: [c('pk', 'Pickles'), c('on', 'Onion'), c('sc', 'Sauce')] },
  bg_meal: { title: 'Make it a meal', type: 'single', min: 0, max: 1, choices: [c('f', 'Fries', 4), c('fs', 'Fries + shake', 10)] },

  su_spice: { title: 'Spice', type: 'single', min: 1, max: 1, choices: [c('0', 'None', 0, 1), c('1', 'Mild'), c('2', 'Hot'), c('3', 'Very hot')] },
  su_side: { title: 'Sauce on the side', type: 'multi', min: 0, max: 2, choices: [c('sm', 'Spicy mayo', 0.5), c('el', 'Eel sauce', 0.5)] },

  ac_size: { title: 'Size', type: 'single', min: 1, max: 1, choices: [c('r', 'Regular', 0, 1), c('l', 'Large', 4)] },
  ac_base: { title: 'Base', type: 'single', min: 1, max: 1, choices: [c('a', 'Acai', 0, 1), c('p', 'Pitaya', 1)] },
  ac_top: { title: 'Toppings', sub: '3 free, then +$1', type: 'multi', min: 0, max: 6, free: 3, choices: [c('bn', 'Banana', 1), c('st', 'Strawberry', 1), c('bl', 'Blueberry', 1), c('co', 'Coconut', 1), c('pb', 'Peanut butter', 1), c('ho', 'Honey', 1)] },
  ac_rm: { title: 'Remove', type: 'remove', min: 0, max: 9, choices: [c('gr', 'Granola')] },

  st_temp: { title: 'Temperature', type: 'single', min: 1, max: 1, choices: [c('r', 'Rare'), c('mr', 'Medium rare'), c('m', 'Medium'), c('w', 'Well done')] }, // no default: forces a pick
  st_side: { title: 'Side', type: 'single', min: 1, max: 1, choices: [c('po', 'Potatoes', 0, 1), c('fr', 'Fries'), c('sa', 'Salad'), c('ma', 'Mash', 2)] },
  st_sauce: { title: 'Sauce', sub: 'Up to 2', type: 'multi', min: 0, max: 2, choices: [c('ch', 'Chimichurri'), c('pe', 'Peppercorn', 1.5), c('gb', 'Garlic butter', 1)] },

  lt_size: { title: 'Size', type: 'single', min: 1, max: 1, choices: [c('12', '12 oz', 0, 1), c('16', '16 oz', 1), c('20', '20 oz', 1.5)] },
  lt_milk: { title: 'Milk', type: 'single', min: 1, max: 1, choices: [c('wh', 'Whole', 0, 1), c('oa', 'Oat'), c('al', 'Almond', 0.75)] },
  lt_temp: { title: 'Served', type: 'single', min: 1, max: 1, choices: [c('hot', 'Hot', 0, 1), c('ice', 'Iced')] },
  lt_shot: { title: 'Extra', type: 'multi', min: 0, max: 3, choices: [c('sh', 'Extra shot', 1.25)] },
}

const OPTS = {
  s1: ['pz_size', 'pz_crust', 'pz_top', 'pz_rm'],
  g1: ['bg_pat', 'bg_chz', 'bg_add', 'bg_rm', 'bg_meal'],
  a1: ['su_spice', 'su_side'],
  t1: ['ac_size', 'ac_base', 'ac_top', 'ac_rm'],
  v1: ['st_temp', 'st_side', 'st_sauce'],
  b1: ['lt_size', 'lt_milk', 'lt_temp', 'lt_shot'],
}

export const optsFor = itemId => (OPTS[itemId] || []).map(id => ({ id, ...GROUPS[id] }))
export const hasOpts = itemId => !!OPTS[itemId]

export const defaultSel = itemId => {
  const sel = {}
  optsFor(itemId).forEach(g => { const d = g.choices.filter(x => x.def).map(x => x.id); if (d.length) sel[g.id] = d })
  return sel
}

// First required group the shopper has not filled yet (null = ready to add).
export const missingGroup = (itemId, sel) => optsFor(itemId).find(g => g.min > 0 && (sel[g.id] || []).length < g.min) || null

export const unitPrice = (itemId, base, sel = {}) => {
  let p = base
  optsFor(itemId).forEach(g => {
    const picks = (sel[g.id] || []).map(id => g.choices.find(x => x.id === id)).filter(Boolean)
    picks.forEach((ch, i) => { if (!(g.free && i < g.free)) p += ch.delta })
  })
  return Math.round(p * 100) / 100
}

export const summary = (itemId, sel = {}) => optsFor(itemId).map(g => {
  const picks = (sel[g.id] || []).map(id => g.choices.find(x => x.id === id)?.label).filter(Boolean)
  if (!picks.length) return ''
  if (g.type === 'remove') return picks.map(p => `No ${p.toLowerCase()}`).join(', ')
  return picks.join(', ')
}).filter(Boolean).join(' · ')

export const keyOf = (itemId, sel = {}, note = '') => itemId + '|' + Object.keys(sel).sort().map(k => k + ':' + [...sel[k]].sort().join('+')).join(',') + '|' + note.trim().toLowerCase()

export const money = n => '$' + (Math.round(n * 100) % 100 === 0 ? String(Math.round(n)) : n.toFixed(2))
