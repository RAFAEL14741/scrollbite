// crave.js — "what are you craving?": food to look at before anyone has filmed near you, always tied to real places.
// The clips and photos are stock (Pexels, Unsplash). They are always labelled as examples and never shown as a place's own.
const v = import.meta.glob('./parked/videos/{g1,s1,a1,v1,b1,t1}.{mp4,jpg}', { eager: true, query: '?url', import: 'default' })
const ph = import.meta.glob('./parked/photos/{burger_smash,pizza_cheese,sushi_salmon,steak_plate,latte_brown,bowl_acai,wings_buffalo,pretzel_soft,gyoza,croissant,shake_cookies}.webp', { eager: true, query: '?url', import: 'default' })
const clip = id => ({ video: v[`./parked/videos/${id}.mp4`], poster: v[`./parked/videos/${id}.jpg`] }), photo = id => ph[`./parked/photos/${id}.webp`]
const C = (id, title, many, re, vid, pic, tone, short) => ({ id, title, many, re, tone, short: short || title, ...clip(vid), photo: photo(pic) })
export const CRAVES = [
  C('burger', 'Burger', 'Burgers', /burger|five guys|shake shack|wendy|mcdonald|smash|diner/i, 'g1', 'burger_smash', ['#FFB81C', '#22130C', '#A84B08']),
  C('pizza', 'Pizza', 'Pizza', /pizz/i, 's1', 'pizza_cheese', ['#D92D23', '#FFFFFF', '#C1261D']),
  C('sushi', 'Sushi', 'Sushi', /sushi|japan|hibachi|ramen|sashimi|\bpoke\b/i, 'a1', 'sushi_salmon', ['#FF8A73', '#22130C', '#B0371F']),
  C('steak', 'Steak', 'Steaks and grills', /steak|grill|\bbbq\b|barbe[cq]ue|chophouse/i, 'v1', 'steak_plate', ['#A31D2D', '#FFFFFF', '#A31D2D']),
  C('coffee', 'Coffee', 'Coffee', /coffee|caf[eé]|espresso|dunkin|starbucks/i, 'b1', 'latte_brown', ['#7D4526', '#FFFFFF', '#7D4526']),
  C('bowl', 'Something fresh', 'Bowls and smoothies', /a[cç]a[ií]|bowls?\b|smoothie|juice|salad/i, 't1', 'bowl_acai', ['#6E2C8F', '#FFFFFF', '#6E2C8F'], 'Fresh'),
]
export const craveOf = id => CRAVES.find(c => c.id === id) || null
export const fits = (c, p) => c.re.test(p.name) || c.re.test(p.cuisine || '')
/** What people want first depends on the clock: coffee in the morning, dinner at night. */
export const craveOrder = mins => { const first = mins >= 300 && mins < 660 ? ['coffee', 'bowl'] : []; return [...CRAVES].sort((a, b) => first.includes(b.id) - first.includes(a.id)) }
const MORE = [[/wing/i, 'wings_buffalo'], [/pretzel/i, 'pretzel_soft'], [/dumpling|chinese|china|\bwok\b/i, 'gyoza'], [/bakery|pastr/i, 'croissant'], [/ice cream|milkshake|creamery/i, 'shake_cookies']]
/** An example photo of the kind of food a place is known for, or null when we would only be guessing. */
export const examplePhoto = p => { const t = `${p.name} ${p.cuisine || ''}`, m = MORE.find(([re]) => re.test(t)); return m ? photo(m[1]) : (CRAVES.find(c => fits(c, p)) || {}).photo || null }
/** The food a place is about, for its colour. null = the app's own warm orange. */
export const foodOf = p => CRAVES.find(c => fits(c, p)) || null
/** Colour of a food as CSS variables. Over video the text colour stays put (text = false), only fills change. */
export const tone = (c, text = true) => { const [a, on, t] = c?.tone || CRAVES[0].tone; return { '--color-gold': a, '--color-on-gold': on, ...(text && { '--color-accent': t }) } }
