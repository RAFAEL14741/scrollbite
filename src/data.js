// Sample data. Every place, person, story, rating and pick count here is made up (Mayfair, Northeast Philadelphia).
// Each dish name and description is written to match its photo (see photos.js).
// ScrollBite does not sell food: menus and prices are information only. `picks` = how often people who checked in
// picked that dish (only used to tag "Popular here", never shown as a number).
//
// Place shape (Supabase table `places` later, same fields):
//   id, name, hood, cuisine, category ('food'|'cafes'|'bars'|'salons'), icon (PlaceIcon kind), tags[],
//   familyRun, locations (shops they run; 3 or fewer = local), street, lat, lng,
//   accent (owner colour: awning, frame, tags), accentText (light tint of it for text on Window Black),
//   story, signoff (Yellowtail line, e.g. "the two brothers"), welcome (shown after check-in),
//   firstVisit: { text, itemId } (deal unlocked by the first check-in; itemId = a real menu item), qr (counter code),
//   menu: [{ id, name, price, cat, picks, desc }]
export const CATEGORIES = [
  { id: 'food', label: 'Food' },
  { id: 'cafes', label: 'Cafes' },
  { id: 'bars', label: 'Bars' },
]

const m = (id, name, price, cat, picks, desc) => ({ id, name, price, cat, picks, desc })

const PLACES = [
  { id: 'slice', name: 'Slice Brothers', hood: 'Mayfair', cuisine: 'Pizza', icon: 'pizza', tags: ['brick oven', 'late night'],
    familyRun: true, locations: 1, street: 'Frankford Ave', lat: 40.0403, lng: -75.0412,
    accent: '#2F7D4F', accentText: '#7FCB9A',
    story: 'Two brothers, one brick oven, since our dad opened the shop on Frankford Ave.',
    signoff: 'the two brothers', welcome: 'Welcome in, from the two brothers',
    firstVisit: { text: 'Free soft pretzel with any pie', itemId: 's4' }, qr: 'SB-SLICE-7F3K',
    menu: [m('s1', 'Meat lovers pizza', 18, 'Pizza', 212, 'Pepperoni, salami and ham on a thin crust'), m('s2', 'Margherita', 15, 'Pizza', 140, 'Tomato, fresh mozzarella, basil, charred crust'), m('s3', 'Plain cheese pie', 14, 'Pizza', 118, 'Red sauce, mozzarella, baked until it blisters'), m('s4', 'Soft pretzel', 4, 'Sides', 131, 'Big twist, coarse salt, baked fresh'), m('s5', 'Mozzarella sticks', 9, 'Sides', 64, 'Six sticks, side of marinara'), m('s6', 'Fresh lemonade', 4, 'Drinks', 77, 'Squeezed daily')] },
  { id: 'griddle', name: 'Griddle & Co', hood: 'Mayfair', cuisine: 'Burgers', icon: 'burger', tags: ['smash burgers', 'shakes'],
    familyRun: true, locations: 1, street: 'Rhawn St', lat: 40.0327, lng: -75.0341,
    accent: '#C0392B', accentText: '#F2A193',
    story: 'Ray smashes every burger on the same flat-top he bought used in 2009. The fries are his wife Lena\u2019s recipe.',
    signoff: 'Ray & Lena', welcome: 'Glad you made it, from Ray & Lena',
    firstVisit: { text: 'Free basket fries with any burger', itemId: 'g4' }, qr: 'SB-GRIDDLE-2M8Q',
    menu: [m('g1', 'Double smash burger', 14, 'Burgers', 190, 'Two smashed patties, American cheese, pickles'), m('g2', 'Deluxe double cheeseburger', 15, 'Burgers', 102, 'Two patties, cheddar, lettuce, tomato, onion, house sauce'), m('g3', 'Sesame cheeseburger', 13, 'Burgers', 41, 'Double patty, cheddar, lettuce, tomato, sesame bun'), m('g4', 'Basket fries', 5, 'Sides', 166, 'Thin cut, sea salt'), m('g6', 'Cookies & cream shake', 7, 'Drinks', 58, 'Chocolate, crushed cookies, whipped cream')] },
  { id: 'sushilane', name: 'Sushi Lane', hood: 'Rhawnhurst', cuisine: 'Sushi', icon: 'fish', tags: ['fresh fish', 'lunch'],
    familyRun: true, locations: 1, street: 'Castor Ave', lat: 40.0444, lng: -75.0572,
    accent: '#1F4E79', accentText: '#8DB8E6',
    story: 'Chef Ken cuts the fish every morning. His daughter Aya runs the front and knows every regular by name.',
    signoff: 'Ken & Aya', welcome: 'Come on in, from Ken & Aya',
    firstVisit: { text: 'Free edamame with any roll', itemId: 'a4' }, qr: 'SB-SUSHILANE-9T4W',
    menu: [m('a1', 'Salmon lover roll (8 pc)', 15, 'Rolls', 120, 'Salmon inside and on top, scallion'), m('a2', 'Salmon avocado roll', 12, 'Rolls', 98, 'Salmon, avocado, sesame'), m('a3', 'Sushi platter for two', 38, 'Rolls', 72, 'Salmon rolls, avocado maki, ginger, wasabi'), m('a4', 'Edamame', 6, 'Starters', 55, 'Steamed, sea salt'), m('a5', 'Gyoza (6 pc)', 8, 'Starters', 49, 'Pan-fried pork dumplings'), m('a6', 'Iced black tea', 4, 'Drinks', 33, 'Unsweetened, fresh lime')] },
  { id: 'bowls', name: 'Good Day Bowls', hood: 'Tacony', cuisine: 'Bowls', icon: 'bowl', tags: ['acai', 'healthy'],
    familyRun: true, locations: 2, street: 'Torresdale Ave', lat: 40.0270, lng: -75.0345,
    accent: '#6B3FA0', accentText: '#C3A2EC',
    story: 'Tasha started with one blender at the farmers market. Now it is a shop on Torresdale Ave, same recipes.',
    signoff: 'Tasha', welcome: 'Hey, welcome in! Tasha',
    firstVisit: { text: '$2 off your first acai bowl', itemId: 't1' }, qr: 'SB-BOWLS-5H2R',
    menu: [m('t1', 'Acai bowl', 12, 'Bowls', 80, 'Acai, banana, strawberries, blueberries, granola'), m('t2', 'Granola crunch bowl', 13, 'Bowls', 35, 'Acai base, granola, coconut, banana, berries'), m('t3', 'Mixed berry bowl', 13, 'Bowls', 29, 'Acai, blackberries, blueberries, strawberries, banana')] },
  { id: 'grill', name: 'Copper Pan Grill', hood: 'Holmesburg', cuisine: 'American grill', icon: 'grill', tags: ['steak', 'dinner'],
    familyRun: true, locations: 1, street: 'Holme Ave', lat: 40.0442, lng: -75.0285,
    accent: '#A8551E', accentText: '#E8A774',
    story: 'The Kowalski family has grilled steaks on Holme Ave for three generations. Grandpop still checks every plate.',
    signoff: 'the Kowalskis', welcome: 'Welcome to the family table, from the Kowalskis',
    firstVisit: { text: 'Free beef croquettes with any plate', itemId: 'v4' }, qr: 'SB-GRILL-8C6N',
    menu: [m('v1', 'Sliced steak plate', 24, 'Plates', 201, 'Grilled steak, sliced, with roast potatoes'), m('v2', 'Honey BBQ wings', 13, 'Plates', 96, 'Sticky glaze, side of ranch'), m('v3', 'Beef & bean chili', 11, 'Plates', 74, 'Slow-cooked beef, beans, peppers'), m('v4', 'Crispy beef croquettes (2)', 7, 'Snacks', 88, 'Crispy fried pastry, seasoned beef'), m('v7', 'Chicken croquettes (3)', 8, 'Snacks', 52, 'Crispy, with red cabbage slaw'), m('v5', 'Hand-cut fries', 5, 'Sides', 61, 'Thick cut, extra crispy'), m('v6', 'Fountain cola', 3, 'Drinks', 70, 'Over ice, with lime')] },
]

const EXTRA = [
  { id: 'brew', name: 'Brew Brothers', hood: 'Mayfair', cuisine: 'Coffee', icon: 'coffee', category: 'cafes', tags: ['espresso', 'pastries'],
    familyRun: true, locations: 2, street: 'Cottman Ave', lat: 40.0362, lng: -75.0579,
    accent: '#7A4A2A', accentText: '#D9A77E',
    story: 'Diane and her son Marco roast in small batches in the back room and pull every shot themselves.',
    signoff: 'Diane & Marco', welcome: 'Good to see you, from Diane & Marco',
    firstVisit: { text: 'Free butter croissant with any latte', itemId: 'b4' }, qr: 'SB-BREW-3J7P',
    menu: [m('b1', 'Brown sugar latte', 6, 'Coffee', 96, 'Double shot, brown sugar, steamed milk'), m('b2', 'Espresso', 3, 'Coffee', 71, 'Double shot, served short'), m('b3', 'Oat latte', 6, 'Coffee', 44, 'Double shot, steamed oat milk'), m('b4', 'Butter croissant', 4, 'Pastries', 120, 'Baked every morning'), m('b5', 'Cheese bread bites (6)', 5, 'Pastries', 83, 'Warm, chewy, cheesy')] },
  { id: 'rowhome', name: 'The Rowhome Bar', hood: 'Lawncrest', cuisine: 'Cocktails', icon: 'cocktail', category: 'bars', tags: ['cocktails', 'late night'],
    familyRun: true, locations: 1, street: 'Princeton Ave', lat: 40.0229, lng: -75.0639,
    accent: '#2D5F63', accentText: '#8FC9CD',
    story: 'Mike and Jen turned the first floor of their rowhome into a bar. Twelve seats, good drinks, no TVs.',
    signoff: 'Mike & Jen', welcome: 'Pull up a stool, from Mike & Jen',
    firstVisit: { text: 'Free soft pretzels with your first drink', itemId: 'r5' }, qr: 'SB-ROWHOME-6D1V',
    menu: [m('r1', 'Old fashioned', 12, 'Cocktails', 77, 'Bourbon, demerara, bitters, dried orange'), m('r2', 'Grapefruit paloma', 11, 'Cocktails', 64, 'Tequila, grapefruit, lime, rosemary'), m('r3', 'Blood orange margarita', 11, 'Cocktails', 52, 'Tequila, blood orange, salted rim'), m('r4', 'Buffalo wings (10)', 12, 'Bites', 90, 'Hot sauce, ranch, celery'), m('r5', 'Soft pretzels (2)', 8, 'Bites', 39, 'Coarse salt, house mustard')] }
]

// Owner's pick: the one thing each owner is proudest of, in their own words (shown at the top of their page).
const PICKS = {
  slice: ['s2', 'Our dad made it this way in 1994. Fresh mozzarella, basil from our mom\'s garden in summer.'],
  griddle: ['g1', 'Two thin patties, smashed hard so the edges go lacy. Get it with extra pickles.'],
  sushilane: ['a1', 'Ken cuts the salmon every morning. Sit at the counter if you can.'],
  bowls: ['t1', 'I make the acai base thick, not a smoothie. Eat it here so the granola stays crunchy.'],
  grill: ['v1', 'Grandpa Kowalski\'s rub, the same since day one. Medium rare is how we like it.'],
  brew: ['b1', 'Brown sugar we cook ourselves, never syrup from a bottle.'],
  rowhome: ['r1', 'One big clear ice cube, stirred, not shaken. Ask Mike to show you.'],
}
export const RESTAURANTS = [...PLACES, ...EXTRA].map(r => ({ category: 'food', ...r, ownerPick: PICKS[r.id] ? { itemId: PICKS[r.id][0], note: PICKS[r.id][1] } : null }))
export const PLACES_LIST = RESTAURANTS
export const byId = Object.fromEntries(RESTAURANTS.map(r => [r.id, r]))
export const HOODS = ['Mayfair', 'Tacony', 'Holmesburg', 'Rhawnhurst', 'Lawncrest']
export const item = (placeId, itemId) => byId[placeId]?.menu.find(i => i.id === itemId)
// The single most-picked dish per place (gets the "Popular here" tag, and leads the place's photos).
export const TOP = Object.fromEntries(RESTAURANTS.map(r => [r.id, [...r.menu].sort((a, b) => b.picks - a.picks)[0].id]))

// Feed = one clip per place (one place, one slot). `likes` = hearts. `video` null = photo for now.
// Feed = clips (video) and photo posts (TikTok photo mode: swipe through photos). `likes` = hearts, `video` null =
// the dish photo or the clip file in src/videos. `photos` = itemIds shown one by one; `who` = a sample person.
export const FEED = [
  { id: 1, placeId: 'slice', itemId: 's1', by: '@phillyeats', likes: 248, video: null, caption: 'Meat lovers straight out of the brick oven. Ask for it well done.' },
  { id: 2, placeId: 'griddle', itemId: 'g1', by: '@mukbangmaria', likes: 191, video: null, caption: 'Two patties, lacy edges, extra pickles. Every time.' },
  { id: 3, placeId: 'sushilane', itemId: 'a1', by: '@sushisundays', likes: 87, video: null, caption: 'Ken cuts the salmon every morning. You can taste it.' },
  { id: 4, placeId: 'bowls', itemId: 't1', by: '@bowlsofphl', likes: 133, video: null, caption: 'Thickest acai base in the Northeast. Not a smoothie.' },
  { id: 5, placeId: 'grill', itemId: 'v1', by: '@phillyeats', likes: 176, video: null, caption: 'Medium rare means medium rare here.' },
  { id: 6, placeId: 'brew', itemId: 'b1', by: '@caffeinated.phl', likes: 64, video: null, caption: 'Brown sugar latte, cooked in house. Go before 7:30.' },
  { id: 7, placeId: 'rowhome', itemId: 'r1', by: '@nightoutphilly', likes: 52, video: null, caption: 'Twelve seats, one big clear ice cube, no TVs.' },
  { id: 11, placeId: 'slice', itemId: 's2', by: '@mariaeats', who: 'maria', likes: 96, video: null, photos: ['s2', 's3', 's4', 's6'], caption: 'Full table at Slice Brothers. The margherita is the sleeper.' },
  { id: 12, placeId: 'griddle', itemId: 'g2', by: '@devdoesfood', who: 'dev', likes: 74, video: null, photos: ['g2', 'g4', 'g6', 'g3'], caption: 'Burger, fries, cookies & cream shake. No regrets.' },
  { id: 13, placeId: 'sushilane', itemId: 'a3', by: '@samsushi', who: 'sam', likes: 58, video: null, photos: ['a3', 'a2', 'a5', 'a4'], caption: 'Platter for two (I ate it alone). Gyoza are crispy on the bottom.' },
  { id: 14, placeId: 'bowls', itemId: 't2', by: '@keishabowls', who: 'keisha', likes: 112, video: null, photos: ['t2', 't3', 't1'], caption: 'Ranking every bowl at Good Day. Granola crunch wins.' },
  { id: 15, placeId: 'grill', itemId: 'v2', by: '@tonygrills', who: 'tony', likes: 81, video: null, photos: ['v2', 'v4', 'v7', 'v3', 'v5'], caption: 'Everything but the steak at Copper Pan. Croquettes are a must.' },
  { id: 16, placeId: 'brew', itemId: 'b4', by: '@ninabrews', who: 'nina', likes: 47, video: null, photos: ['b4', 'b3', 'b5', 'b2'], caption: 'Croissant + oat latte. Cheese bread bites came out warm.' },
  { id: 17, placeId: 'rowhome', itemId: 'r2', by: '@marcus.phl', who: 'marcus', likes: 39, video: null, photos: ['r2', 'r3', 'r4', 'r5'], caption: 'Friday at the Rowhome. Paloma, margarita, wings, pretzels.' },
]

// People. goTo = the dish they always get. recent = [placeId, itemId, when] of recent check-ins.
export const FRIENDS = [
  { id: 'maria', name: 'Maria', color: '#5C4E7A', goTo: { placeId: 'slice', itemId: 's1' }, most: { placeId: 'slice' }, recent: [['slice', 's1', '2d ago'], ['griddle', 'g4', '5d ago']] },
  { id: 'tony', name: 'Tony', color: '#3E6A8C', goTo: { placeId: 'grill', itemId: 'v1' }, most: { placeId: 'grill' }, recent: [['sushilane', 'a2', 'yesterday'], ['grill', 'v4', '4d ago']] },
  { id: 'keisha', name: 'Keisha', color: '#7A4E3A', goTo: { placeId: 'bowls', itemId: 't1' }, most: { placeId: 'bowls' }, recent: [['bowls', 't2', 'today'], ['slice', 's2', '6d ago']] },
  { id: 'dev', name: 'Dev', color: '#4E6B3A', goTo: { placeId: 'griddle', itemId: 'g1' }, most: { placeId: 'griddle' }, recent: [['griddle', 'g6', '3d ago'], ['sushilane', 'a1', '1w ago']] },
]

export const SUGGESTED = [
  { id: 'sam', name: 'Sam', color: '#3A5C7A', goTo: { placeId: 'sushilane', itemId: 'a2' }, most: { placeId: 'sushilane' }, recent: [['sushilane', 'a1', 'yesterday'], ['slice', 's2', '6d ago']] },
  { id: 'nina', name: 'Nina', color: '#7A3A5C', goTo: { placeId: 'bowls', itemId: 't2' }, most: { placeId: 'bowls' }, recent: [['bowls', 't3', '2d ago'], ['grill', 'v4', '1w ago']] },
  { id: 'marcus', name: 'Marcus', color: '#5A6B2E', goTo: { placeId: 'griddle', itemId: 'g2' }, most: { placeId: 'griddle' }, recent: [['griddle', 'g4', '3d ago'], ['slice', 's1', '1w ago']] },
]

// Friends' check-ins (sample). daysAgo is relative to today. Real version = the check_ins table.
export const FRIEND_CHECKINS = [
  { who: 'maria', placeId: 'slice', daysAgo: 2 },
  { who: 'maria', placeId: 'griddle', daysAgo: 5 },
  { who: 'tony', placeId: 'sushilane', daysAgo: 1 },
  { who: 'tony', placeId: 'grill', daysAgo: 4 },
  { who: 'keisha', placeId: 'bowls', daysAgo: 0 },
  { who: 'keisha', placeId: 'slice', daysAgo: 6 },
  { who: 'dev', placeId: 'griddle', daysAgo: 3 },
  { who: 'sam', placeId: 'sushilane', daysAgo: 1 },
  { who: 'nina', placeId: 'bowls', daysAgo: 2 },
  { who: 'marcus', placeId: 'griddle', daysAgo: 3 },
]

// Short comments under a feed clip, written per dish so they read like real people.
export const COMMENTS = {
  s1: [['Maria', 'Get it well done, the edges crisp up more.'], ['Dev', 'Lots of meat on it. A little salty, still worth it.'], ['Tony', 'Reheats great the next day in a hot pan.']],
  g1: [['Keisha', 'Ask for extra pickles, they cut the grease.'], ['Marcus', 'Thin patties with crispy edges, exactly how a smash should be.'], ['Maria', 'Fries are not included, add them.']],
  a1: [['Sam', 'Salmon tasted fresh. Came with real ginger, not the pink stuff.'], ['Dev', 'Eight pieces is lunch for one, not two.'], ['Nina', 'Get the spicy mayo on the side.']],
  t1: [['Keisha', 'Thick base, not watery like most places.'], ['Maria', 'Ask for honey on top.'], ['Tony', 'Eat it there, the granola stays crunchy.']],
  v1: [['Tony', 'Asked for medium rare and got medium rare.'], ['Marcus', 'The potatoes are the sleeper hit.'], ['Keisha', 'Big portion. Half of it was my lunch the next day.']],
  b1: [['Nina', 'Not too sweet. Oat milk is no extra charge.'], ['Sam', 'Line gets long around 8, go before 7:30.'], ['Dev', 'Pair it with the croissant, trust me.']],
  r1: [['Marcus', 'Strong pour. They use a big clear ice cube.'], ['Maria', 'Quiet on weeknights, packed on Fridays.'], ['Sam', 'Ask for it with rye if you like it drier.']],
}
Object.assign(COMMENTS, {
  s2: [['Keisha', 'Basil from their mom\'s garden in summer. Go in July.'], ['Tony', 'Better than the meat one, I said it.'], ['Sam', 'Pretzel on the side is mandatory.']],
  g2: [['Maria', 'That shake is the size of my head.'], ['Keisha', 'House sauce is the move.'], ['Tony', 'Fries were crispy this time, finally.']],
  a3: [['Nina', 'Alone?? Respect.'], ['Dev', 'Rice was warm when I went, good sign.'], ['Maria', 'Saving this for date night.']],
  t2: [['Nina', 'Granola crunch over berry, every time.'], ['Maria', 'Honey on top. Trust.'], ['Sam', 'Line at noon is long, go at 11.']],
  v2: [['Marcus', 'Croquettes are the sleeper hit.'], ['Keisha', 'Chili on a cold day is perfect.'], ['Dev', 'Wings could be hotter but still good.']],
  b4: [['Sam', 'Cheese bites come out warm if you ask.'], ['Dev', 'Croissant is flaky for real.'], ['Maria', 'Seating is tight, take it to go.']],
  r2: [['Maria', 'Paloma with rosemary is so good.'], ['Sam', 'Quiet on Tuesdays if you want a seat.'], ['Tony', 'Wings are better than they need to be.']],
})
export const COMMENTS_FALLBACK = [['Maria', 'Saving this for Friday.'], ['Dev', 'How big is the portion?'], ['Keisha', 'Went last week, the photo is accurate.']]
