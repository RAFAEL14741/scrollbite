// Demo seed data. Every place, person, rating and order count here is made up.
// Each dish name and description is written to match its photo (see photos.js).
// `orderUrl` = the place's OWN ordering page (referral link).
export const CATEGORIES = [
  { id: 'food', label: 'Food' },
  { id: 'cafes', label: 'Cafes' },
  { id: 'bars', label: 'Bars' },
  { id: 'salons', label: 'Salons' },
]

const m = (id, name, price, cat, orders, desc) => ({ id, name, price, cat, orders, desc })

const PLACES = [
  { id: 'slice', name: 'Slice Brothers', hood: 'Mayfair', cuisine: 'Pizza', rating: 4.8, hours: '11am – 11pm', tags: ['brick oven', 'late night'],
    menu: [m('s1', 'Meat lovers pizza', 18, 'Pizza', 212, 'Pepperoni, salami and ham on a thin crust'), m('s2', 'Margherita', 15, 'Pizza', 140, 'Tomato, fresh mozzarella, basil, charred crust'), m('s3', 'Plain cheese pie', 14, 'Pizza', 118, 'Red sauce, mozzarella, baked until it blisters'), m('s4', 'Soft pretzel', 4, 'Sides', 131, 'Big twist, coarse salt, baked fresh'), m('s5', 'Mozzarella sticks', 9, 'Sides', 64, 'Six sticks, side of marinara'), m('s6', 'Fresh lemonade', 4, 'Drinks', 77, 'Squeezed daily')] },
  { id: 'griddle', name: 'Griddle & Co', hood: 'Fox Chase', cuisine: 'Burgers', rating: 4.7, hours: '11am – 10pm', tags: ['smash burgers', 'shakes'],
    menu: [m('g1', 'Double smash burger', 14, 'Burgers', 190, 'Two smashed patties, American cheese, pickles'), m('g2', 'Deluxe double cheeseburger', 15, 'Burgers', 102, 'Two patties, cheddar, lettuce, tomato, onion, house sauce'), m('g3', 'Sesame cheeseburger', 13, 'Burgers', 41, 'Double patty, cheddar, lettuce, tomato, sesame bun'), m('g4', 'Basket fries', 5, 'Sides', 166, 'Thin cut, sea salt'), m('g6', 'Cookies & cream shake', 7, 'Drinks', 58, 'Chocolate, crushed cookies, whipped cream')] },
  { id: 'sushilane', name: 'Sushi Lane', hood: 'Rhawnhurst', cuisine: 'Sushi', rating: 4.6, hours: '12pm – 9:30pm', tags: ['fresh fish', 'lunch'],
    menu: [m('a1', 'Salmon lover roll (8 pc)', 15, 'Rolls', 120, 'Salmon inside and on top, scallion'), m('a2', 'Salmon avocado roll', 12, 'Rolls', 98, 'Salmon, avocado, sesame'), m('a3', 'Sushi platter for two', 38, 'Rolls', 72, 'Salmon rolls, avocado maki, ginger, wasabi'), m('a4', 'Edamame', 6, 'Starters', 55, 'Steamed, sea salt'), m('a5', 'Gyoza (6 pc)', 8, 'Starters', 49, 'Pan-fried pork dumplings'), m('a6', 'Iced black tea', 4, 'Drinks', 33, 'Unsweetened, fresh lime')] },
  { id: 'bowls', name: 'Good Day Bowls', hood: 'Frankford', cuisine: 'Bowls', rating: 4.9, hours: '8am – 6pm', tags: ['acai', 'healthy'],
    menu: [m('t1', 'Acai bowl', 12, 'Bowls', 80, 'Acai, banana, strawberries, blueberries, granola'), m('t2', 'Granola crunch bowl', 13, 'Bowls', 35, 'Acai base, granola, coconut, banana, berries'), m('t3', 'Mixed berry bowl', 13, 'Bowls', 29, 'Acai, blackberries, blueberries, strawberries, banana')] },
  { id: 'grill', name: 'Copper Pan Grill', hood: 'Holmesburg', cuisine: 'American grill', rating: 4.8, hours: '12pm – 10pm', tags: ['steak', 'dinner'],
    menu: [m('v1', 'Sliced steak plate', 24, 'Plates', 201, 'Grilled steak, sliced, with roast potatoes'), m('v2', 'Honey BBQ wings', 13, 'Plates', 96, 'Sticky glaze, side of ranch'), m('v3', 'Beef & bean chili', 11, 'Plates', 74, 'Slow-cooked beef, beans, peppers'), m('v4', 'Crispy beef croquettes (2)', 7, 'Snacks', 88, 'Crispy fried pastry, seasoned beef'), m('v7', 'Chicken croquettes (3)', 8, 'Snacks', 52, 'Crispy, with red cabbage slaw'), m('v5', 'Hand-cut fries', 5, 'Sides', 61, 'Thick cut, extra crispy'), m('v6', 'Fountain cola', 3, 'Drinks', 70, 'Over ice, with lime')] },
]

const EXTRA = [
  { id: 'brew', name: 'Brew Brothers', hood: 'Frankford', cuisine: 'Coffee', category: 'cafes', rating: 4.9, hours: '7am – 6pm', tags: ['espresso', 'pastries'],
    menu: [m('b1', 'Brown sugar latte', 6, 'Coffee', 96, 'Double shot, brown sugar, steamed milk'), m('b2', 'Espresso', 3, 'Coffee', 71, 'Double shot, served short'), m('b3', 'Oat latte', 6, 'Coffee', 44, 'Double shot, steamed oat milk'), m('b4', 'Butter croissant', 4, 'Pastries', 120, 'Baked every morning'), m('b5', 'Cheese bread bites (6)', 5, 'Pastries', 83, 'Warm, chewy, cheesy')] },
  { id: 'rowhome', name: 'The Rowhome Bar', hood: 'Fox Chase', cuisine: 'Cocktails', category: 'bars', rating: 4.7, hours: '4pm – 2am', tags: ['cocktails', 'late night'],
    menu: [m('r1', 'Old fashioned', 12, 'Cocktails', 77, 'Bourbon, demerara, bitters, dried orange'), m('r2', 'Grapefruit paloma', 11, 'Cocktails', 64, 'Tequila, grapefruit, lime, rosemary'), m('r3', 'Blood orange margarita', 11, 'Cocktails', 52, 'Tequila, blood orange, salted rim'), m('r4', 'Buffalo wings (10)', 12, 'Bites', 90, 'Hot sauce, ranch, celery'), m('r5', 'Soft pretzels (2)', 8, 'Bites', 39, 'Coarse salt, house mustard')] },
  { id: 'barber', name: 'Steady Hand Barbers', hood: 'Mayfair', cuisine: 'Barber', category: 'salons', cta: 'Book', unit: 'booked', rating: 4.9, hours: '9am – 7pm', tags: ['scissor cuts', 'walk-ins'],
    menu: [m('f1', 'Scissor cut', 30, 'Cuts', 130, 'Shaped by hand on top, clean neckline'), m('f2', 'Long top trim', 35, 'Cuts', 99, 'Keeps the length on top, tidies the sides'), m('f4', 'Beard trim', 15, 'Beard', 60, 'Shaped with scissors and lined up')] },
]

const withTotals = r => ({ category: 'food', cta: 'Order', unit: 'ordered', orderUrl: `https://example.com/${r.id}`, ...r, orders: r.menu.reduce((a, d) => a + d.orders, 0) })
export const RESTAURANTS = [...PLACES, ...EXTRA].map(withTotals)
export const byId = Object.fromEntries(RESTAURANTS.map(r => [r.id, r]))
export const HOODS = ['All', ...new Set(RESTAURANTS.map(r => r.hood))]
export const item = (placeId, itemId) => byId[placeId]?.menu.find(i => i.id === itemId)
// The single most-ordered dish per place (gets the Most ordered tag).
export const TOP = Object.fromEntries(RESTAURANTS.map(r => [r.id, [...r.menu].sort((a, b) => b.orders - a.orders)[0].id]))

// Feed = dishes from the menus + who posted. `likes` is its own number (hearts), not orders.
// `video` null = photo for now; swap in a clip URL and the card plays it.
export const FEED = [
  { id: 1, placeId: 'slice', itemId: 's1', by: '@phillyeats', likes: 248, video: null },
  { id: 2, placeId: 'griddle', itemId: 'g1', by: '@mukbangmaria', likes: 191, video: null },
  { id: 3, placeId: 'sushilane', itemId: 'a1', by: '@sushisundays', likes: 87, video: null },
  { id: 4, placeId: 'bowls', itemId: 't1', by: '@bowlsofphl', likes: 133, video: null },
  { id: 5, placeId: 'grill', itemId: 'v1', by: '@phillyeats', likes: 176, video: null },
  { id: 6, placeId: 'brew', itemId: 'b1', by: '@caffeinated.phl', likes: 64, video: null },
  { id: 7, placeId: 'rowhome', itemId: 'r1', by: '@nightoutphilly', likes: 52, video: null },
  { id: 8, placeId: 'barber', itemId: 'f1', by: '@steadyhandbarbers', likes: 41, video: null },
]

export const FRIENDS = [
  { id: 'maria', name: 'Maria', color: '#e0532b', goTo: { placeId: 'slice', itemId: 's1' }, most: { placeId: 'slice', times: 14 }, recent: [['griddle', 'g4', '2d ago'], ['slice', 's4', '5d ago']] },
  { id: 'tony', name: 'Tony', color: '#148a7d', goTo: { placeId: 'grill', itemId: 'v1' }, most: { placeId: 'grill', times: 9 }, recent: [['grill', 'v4', 'yesterday'], ['sushilane', 'a2', '4d ago']] },
  { id: 'keisha', name: 'Keisha', color: '#8a3bb8', goTo: { placeId: 'bowls', itemId: 't1' }, most: { placeId: 'bowls', times: 21 }, recent: [['bowls', 't2', 'today'], ['bowls', 't3', '3d ago']] },
  { id: 'dev', name: 'Dev', color: '#b9650f', goTo: { placeId: 'griddle', itemId: 'g1' }, most: { placeId: 'griddle', times: 11 }, recent: [['griddle', 'g6', '3d ago'], ['sushilane', 'a1', '1w ago']] },
]

export const SUGGESTED = [
  { id: 'sam', name: 'Sam', color: '#2f6fd0', goTo: { placeId: 'sushilane', itemId: 'a2' }, most: { placeId: 'sushilane', times: 12 }, recent: [['sushilane', 'a1', 'yesterday'], ['slice', 's2', '6d ago']] },
  { id: 'nina', name: 'Nina', color: '#c83271', goTo: { placeId: 'bowls', itemId: 't2' }, most: { placeId: 'bowls', times: 8 }, recent: [['bowls', 't3', '2d ago'], ['grill', 'v4', '1w ago']] },
  { id: 'marcus', name: 'Marcus', color: '#4f8a1f', goTo: { placeId: 'griddle', itemId: 'g2' }, most: { placeId: 'griddle', times: 7 }, recent: [['griddle', 'g4', '3d ago'], ['slice', 's1', '1w ago']] },
]

// Seeded reviews, written per dish so they read like real people.
export const COMMENTS = {
  s1: [['Maria', 'Get it well done, the edges crisp up more.'], ['Dev', 'Lots of meat on it. A little salty, still worth it.'], ['Tony', 'Reheats great the next day in a hot pan.']],
  g1: [['Keisha', 'Ask for extra pickles, they cut the grease.'], ['Marcus', 'Thin patties with crispy edges, exactly how a smash should be.'], ['Maria', 'Fries are not included, add them.']],
  a1: [['Sam', 'Salmon tasted fresh. Came with real ginger, not the pink stuff.'], ['Dev', 'Eight pieces is lunch for one, not two.'], ['Nina', 'Get the spicy mayo on the side.']],
  t1: [['Keisha', 'Thick base, not watery like most places.'], ['Maria', 'Ask for honey on top.'], ['Tony', 'Pick it up yourself, the granola stays crunchy.']],
  v1: [['Tony', 'Asked for medium rare and got medium rare.'], ['Marcus', 'The potatoes are the sleeper hit.'], ['Keisha', 'Big portion. Half of it was my lunch the next day.']],
  b1: [['Nina', 'Not too sweet. Oat milk is no extra charge.'], ['Sam', 'Line gets long around 8, go before 7:30.'], ['Dev', 'Pair it with the croissant, trust me.']],
  r1: [['Marcus', 'Strong pour. They use a big clear ice cube.'], ['Maria', 'Quiet on weeknights, packed on Fridays.'], ['Sam', 'Ask for it with rye if you like it drier.']],
  f1: [['Dev', 'He took his time on the top, no rush job.'], ['Sam', 'Book ahead on Saturdays, walk-ins wait an hour.'], ['Marcus', 'Neckline still looked clean two weeks later.']],
}
export const COMMENTS_FALLBACK = [['Maria', 'Saving this for Friday.'], ['Dev', 'How big is the portion?'], ['Keisha', 'Went last week, the photo is accurate.']]
