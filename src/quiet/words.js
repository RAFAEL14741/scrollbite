/** ['tone','line'] -> "Colour and the line" */
export function fieldWords(fields, names) { const l = [...new Set((fields || []).map(f => names[f] || f))], t = l.length > 2 ? `${l.slice(0, 2).join(', ')} and more` : l.join(' and '); return t.charAt(0).toUpperCase() + t.slice(1) }
