// Seed data. Swap `video` (feed) for a real clip URL and the card plays it instead of the code-drawn art.
// `orderUrl` = the restaurant's OWN ordering page (referral link).
export const CATEGORIES = [
  { id: 'food', label: 'Food' },
  { id: 'cafes', label: 'Cafes' },
  { id: 'bars', label: 'Bars' },
  { id: 'salons', label: 'Salons' },
]

const m = (id, name, price, cat, kind, orders, desc) => ({ id, name, price, cat, kind, orders, desc })

const BASE = [
  { id: 'slice', name: 'Slice Brothers', hood: 'Mayfair', cuisine: 'Pizza', rating: 4.8, orders: 312, hours: '11am – 11pm', orderUrl: 'https://example.com/slice-brothers', bg: ['#3a0f08', '#ff5a2c'], tags: ['wood-fired', 'late night'],
    menu: [m('s1','Hot honey pepperoni',18,'Pizza','pizza',212,'Cup-and-char pepperoni, hot honey drizzle'), m('s2','Margherita',15,'Pizza','pizza',140,'San Marzano, fresh mozz, basil'), m('s3','White pie',17,'Pizza','pizza',88,'Ricotta, garlic, mozzarella'), m('s4','Garlic knots',7,'Sides','fries',131,'Six knots, parmesan, marinara'), m('s5','Fried mozzarella',9,'Sides','fries',64,'Crispy, with marinara'), m('s6','Fresh lemonade',4,'Drinks','drink',77,'Squeezed daily')] },
  { id: 'griddle', name: 'Griddle & Co', hood: 'Fox Chase', cuisine: 'Burgers', rating: 4.7, orders: 204, hours: '11am – 10pm', orderUrl: 'https://example.com/griddle', bg: ['#2a1606', '#e8891a'], tags: ['smash', 'fries'],
    menu: [m('g1','Double smash burger',14,'Burgers','burger',190,'Two smashed patties, American, pickles'), m('g2','Spicy chicken sandwich',13,'Burgers','burger',102,'Crispy thigh, hot oil, slaw'), m('g3','Veggie smash',12,'Burgers','burger',41,'Black bean patty, avocado'), m('g4','Truffle fries',8,'Sides','fries',166,'Parmesan, truffle salt'), m('g5','Loaded fries',10,'Sides','fries',90,'Cheese, bacon, scallion'), m('g6','Vanilla shake',7,'Drinks','drink',58,'Thick, real ice cream')] },
  { id: 'sa', name: 'SA Sushi', hood: 'Northeast Philly', cuisine: 'Sushi', rating: 4.6, orders: 158, hours: '12pm – 9:30pm', orderUrl: 'https://example.com/sa-sushi', bg: ['#06222a', '#18a999'], tags: ['fresh', 'lunch'],
    menu: [m('a1','Dragon roll (8 pc)',15,'Rolls','sushi',120,'Eel, avocado, sweet soy'), m('a2','Spicy tuna roll',12,'Rolls','sushi',98,'Tuna, sriracha mayo, cucumber'), m('a3','Rainbow roll',16,'Rolls','sushi',72,'Assorted fish over a California roll'), m('a4','Edamame',6,'Starters','plate',55,'Sea salt'), m('a5','Gyoza (6 pc)',8,'Starters','plate',49,'Pan-fried pork'), m('a6','Iced green tea',4,'Drinks','drink',33,'Unsweetened')] },
  { id: 'tropical', name: 'Tropical Bowl', hood: 'Frankford', cuisine: 'Brazilian', rating: 4.9, orders: 97, hours: '9am – 7pm', orderUrl: 'https://example.com/tropical', bg: ['#1e0a2e', '#a23bd1'], tags: ['brazilian', 'healthy'],
    menu: [m('t1','Açaí bowl with granola',12,'Bowls','acai',80,'Açaí, banana, strawberry, granola'), m('t2','Pitaya bowl',13,'Bowls','acai',35,'Dragon fruit base, mango, coconut'), m('t3','Protein açaí',15,'Bowls','acai',29,'Whey, peanut butter, oats'), m('t4','Coxinha (3 pc)',5,'Snacks','plate',66,'Shredded chicken, catupiry'), m('t5','Pão de queijo (6 pc)',5,'Snacks','plate',51,'Warm cheese bread'), m('t6','Guaraná',3,'Drinks','drink',60,'Brazilian soda')] },
  { id: 'vila', name: 'Churrasco da Vila', hood: 'Northeast Philly', cuisine: 'Brazilian', rating: 4.8, orders: 271, hours: '12pm – 10pm', orderUrl: 'https://example.com/churrasco', bg: ['#2b0d0d', '#c0392b'], tags: ['brazilian', 'dinner'],
    menu: [m('v1','Picanha plate, rice + farofa',22,'Plates','plate',201,'Grilled picanha, rice, beans, farofa'), m('v2','Frango grelhado',17,'Plates','plate',96,'Grilled chicken, rice, vinagrete'), m('v3','Feijoada',19,'Plates','plate',74,'Black bean stew, sausage, pork'), m('v4','Pastel (2 pc)',6,'Snacks','plate',88,'Crispy pastry, beef or cheese'), m('v5','Fried yuca',5,'Sides','fries',61,'Crispy, garlic aioli'), m('v6','Guaraná',3,'Drinks','drink',70,'Brazilian soda')] },
]

const EXTRA = [
  { id: 'brew', name: 'Brew Brothers', hood: 'Frankford', cuisine: 'Coffee', category: 'cafes', rating: 4.9, orders: 143, hours: '7am – 6pm', orderUrl: 'https://example.com/brew', bg: ['#24130a', '#c98a4b'], tags: ['espresso', 'pastries'],
    menu: [m('b1','Brown sugar latte',6,'Coffee','coffee',96,'Double shot, brown sugar, oat milk'), m('b2','Cold brew',5,'Coffee','coffee',71,'Steeped 18 hours'), m('b3','Matcha latte',6,'Coffee','coffee',44,'Ceremonial matcha'), m('b4','Butter croissant',4,'Pastries','pastry',120,'Baked every morning'), m('b5','Guava pastry',4,'Pastries','pastry',83,'Flaky, with cream cheese')] },
  { id: 'rowhome', name: 'The Rowhome Bar', hood: 'Fox Chase', cuisine: 'Cocktails', category: 'bars', rating: 4.7, orders: 88, hours: '4pm – 2am', orderUrl: 'https://example.com/rowhome', bg: ['#0e1a2b', '#3d7be0'], tags: ['cocktails', 'late night'],
    menu: [m('r1','Old fashioned',12,'Cocktails','cocktail',77,'Bourbon, demerara, bitters'), m('r2','Caipirinha',11,'Cocktails','cocktail',64,'Cachaça, lime, sugar'), m('r3','Spicy margarita',11,'Cocktails','cocktail',52,'Tequila, jalapeño, lime'), m('r4','Wings (10)',12,'Bites','fries',90,'Buffalo or lemon pepper'), m('r5','Pretzel bites',8,'Bites','fries',39,'Beer cheese dip')] },
  { id: 'fade', name: 'Fade Society', hood: 'Mayfair', cuisine: 'Barber', category: 'salons', cta: 'Book', unit: 'booked', rating: 4.9, orders: 210, hours: '9am – 7pm', orderUrl: 'https://example.com/fade', bg: ['#1b1b1b', '#ffb627'], tags: ['fades', 'walk-ins'],
    menu: [m('f1','Skin fade',30,'Cuts','scissors',130,'Clean fade, line-up included'), m('f2','Cut + beard',40,'Cuts','scissors',99,'Fade plus beard shape-up'), m('f3','Kids cut',20,'Cuts','scissors',51,'Under 12'), m('f4','Beard trim',15,'Beard','scissors',60,'Shape and line'), m('f5','Hot towel shave',25,'Beard','scissors',38,'Straight razor')] },
]
export const RESTAURANTS = [...BASE.map(r => ({ category: 'food', cta: 'Order', unit: 'ordered', ...r })), ...EXTRA.map(r => ({ cta: 'Order', unit: 'ordered', ...r }))]
export const byId = Object.fromEntries(RESTAURANTS.map(r => [r.id, r]))
export const HOODS = ['All', ...new Set(RESTAURANTS.map(r => r.hood))]

// Feed = real dishes from the menus + who posted the video. `video` null = code-drawn art for now.
export const FEED = [
  { id: 1, placeId: 'slice', itemId: 's1', by: '@phillyeats', video: null },
  { id: 2, placeId: 'griddle', itemId: 'g1', by: '@mukbangmaria', video: null },
  { id: 3, placeId: 'sa', itemId: 'a1', by: '@jotaeats', video: null },
  { id: 4, placeId: 'tropical', itemId: 't1', by: '@larissa.eats', video: null },
  { id: 5, placeId: 'vila', itemId: 'v1', by: '@phillyeats', video: null },
  { id: 6, placeId: 'brew', itemId: 'b1', by: '@caffeinated.phl', video: null },
  { id: 7, placeId: 'rowhome', itemId: 'r1', by: '@nightoutphilly', video: null },
  { id: 8, placeId: 'fade', itemId: 'f1', by: '@fadesociety', video: null },
]

export const FRIENDS = [
  { id: 'maria', name: 'Maria', color: '#ff5a2c', goTo: { placeId: 'slice', itemId: 's1' }, most: { placeId: 'slice', times: 14 }, recent: [['griddle', 'g4', '2d ago'], ['slice', 's4', '5d ago']] },
  { id: 'joao', name: 'João', color: '#18a999', goTo: { placeId: 'vila', itemId: 'v1' }, most: { placeId: 'vila', times: 9 }, recent: [['vila', 'v4', 'yesterday'], ['sa', 'a2', '4d ago']] },
  { id: 'larissa', name: 'Larissa', color: '#a23bd1', goTo: { placeId: 'tropical', itemId: 't1' }, most: { placeId: 'tropical', times: 21 }, recent: [['tropical', 't4', 'today'], ['tropical', 't5', '3d ago']] },
  { id: 'dev', name: 'Dev', color: '#e8891a', goTo: { placeId: 'griddle', itemId: 'g1' }, most: { placeId: 'griddle', times: 11 }, recent: [['griddle', 'g5', '3d ago'], ['sa', 'a1', '1w ago']] },
]

export const item = (placeId, itemId) => byId[placeId].menu.find(i => i.id === itemId)

export const SUGGESTED = [
  { id: 'thiago', name: 'Thiago', color: '#3d7be0', goTo: { placeId: 'sa', itemId: 'a2' }, most: { placeId: 'sa', times: 12 }, recent: [['sa', 'a1', 'yesterday'], ['slice', 's2', '6d ago']] },
  { id: 'bia', name: 'Bia', color: '#e83e8c', goTo: { placeId: 'tropical', itemId: 't2' }, most: { placeId: 'tropical', times: 8 }, recent: [['tropical', 't4', '2d ago'], ['vila', 'v4', '1w ago']] },
  { id: 'marcus', name: 'Marcus', color: '#8bc34a', goTo: { placeId: 'griddle', itemId: 'g2' }, most: { placeId: 'griddle', times: 7 }, recent: [['griddle', 'g4', '3d ago'], ['slice', 's1', '1w ago']] },
]
export const COMMENT_POOL = [
  { who: 'Maria', text: 'Ordered this twice already, worth it 🔥', verified: true },
  { who: 'Dev', text: 'Portion is big, easy to split', verified: true },
  { who: 'João', text: 'Looks exactly like the video when it shows up', verified: true },
  { who: 'Larissa', text: 'Where is this?? adding to my list', verified: false },
  { who: 'Bia', text: 'Took my friends here, everyone loved it', verified: true },
]
