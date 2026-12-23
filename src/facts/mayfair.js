// What we looked up ourselves about places around Mayfair, Northeast Philadelphia. Facts only: no descriptions, no ratings, no photos of theirs.
// Rules: the shop's own site, its own order page or the chain's own store page counts alone; anybody else only when two agree. Not sure = left out.
//   osm    "node-1" when we know it, at = [lat, lng] otherwise too (found by name and distance, also = other names it goes by)
//   hours  a normal week, written like OpenStreetMap; "Th,Fr unknown" = nobody told us, the app then says nothing about that day
//   days   only holidays the source names: [day, 'off' or times]
//   dishes from their own menu: [name, price or nothing, 1 = "from" (more sizes)]
//   src    where each fact came from. checked = the day somebody looked. A fact older than 120 days only fills gaps (facts.js).
// Careful: before a holiday many pages show that week's hours as "the" hours (Baby Boss, Shef's, Chipotle: Thursday Dec 24 and Friday Dec 25 2026). Those are days, not hours.
const slice = p => `https://slicelife.com/restaurants/pa/philadelphia/${p}/menu`
const BB = slice('19135/baby-boss-pizza-grill'), SH = slice('19136/shef-s-pizza-philadelphia'), VE = slice('19136/venice-pizza-philadelphia')
const DINER = 'https://www.mayfairdiner.com/', FINK = 'https://www.finkshoagies.com/', CP = 'https://www.chickiesandpetes.com/', EB = 'https://www.elbalconcito.com/', WISH = 'https://www.mrwishusa.com/', WISH2 = 'https://order.online/store/-318889'
const CANE = 'https://locations.raisingcanes.com/pa/philadelphia/2329-cottman-avenue', CHIP = 'https://locations.chipotle.com/pa/philadelphia/2327-cottman-ave', ROB = CP + 'location/the-original-at-robbins-ave'
const FOUR = ['https://theinfatuation.com/philadelphia/reviews/four-seasons-diner', 'https://unearththevoyage.com/philadelphia-diner-huge-portions-24-hours-a-day/'], ST = ['https://www.timeout.com/philadelphia/restaurants/steves-prince-of-steaks', 'https://maps.roadtrippers.com/us/philadelphia-pa/food-drink/steves-prince-of-steaks-philadelphia']
const DUTCH = ['https://findhomegrown.com/markets/dutch-country-farmers-market/7107', 'https://harvestlymarkets.pages.dev/markets/pa/dutch-country-farmers-market-312540/']
export default { checked: '2026-12-23', places: [
  { osm: 'way-744758666', name: 'Mayfair Diner', at: [40.037435, -75.038236], street: '7373 Frankford Ave', zip: '19136', phone: '215-624-8886', website: DINER, menu: DINER + 'local-diner-menu', cuisine: 'Diner, Breakfast', hours: 'Mo-Su 07:00-17:00',
    dishes: [['Cheesesteak', 12.99], ['Three pancakes', 8.99], ['Reuben', 14.99], ['Baked meatloaf', 15.99], ['Cheese steak breakfast skillet', 14.99]],
    src: { street: DINER, phone: DINER, website: DINER, hours: DINER, cuisine: DINER, menu: DINER, dishes: DINER + 'local-diner-menu' } },
  { osm: 'node-1687517173', name: "Baby Boss Concetta's Pizza", also: ['Baby Boss Pizza & Grill'], at: [40.028744, -75.039201], street: '4625 Princeton Ave', zip: '19135', phone: '215-338-9200', order: BB, menu: BB, cuisine: 'Pizza, Mexican',
    hours: 'Mo-We,Sa 11:00-20:45; Su 12:15-20:45; Th,Fr unknown', days: [['2026-12-24', 'off'], ['2026-12-25', 'off']],
    dishes: [['Plain cheese pizza', 11.5, 1], ["Concetta's Special pizza", 16.49], ['Supreme pizza', 16.49], ['Buffalo wings', 9.99], ['Sopes', 4.25]],
    src: { street: BB, phone: BB, order: BB, menu: BB, cuisine: BB, hours: BB, days: BB, dishes: BB } },
  { osm: 'way-965517588', name: 'Four Seasons Diner', at: [40.044138, -75.053004], street: '2811 Cottman Ave', zip: '19149', phone: '215-331-0797', cuisine: 'Diner, Breakfast', hours: '24/7',
    src: { street: FOUR, phone: FOUR, hours: FOUR, cuisine: FOUR } },
  { osm: 'node-1687517318', name: "Fink's Hoagies", also: ['Finks Hoagies'], at: [40.028559, -75.039099], street: '4633 Princeton Ave', zip: '19135', phone: '215-335-2828', website: FINK, menu: FINK + 'menu', cuisine: 'Hoagies',
    dishes: [['Original Italian Hoagie', 7.41, 1], ['The Tacony', 7.41, 1], ['The Mayfair', 7.41, 1], ['The Torresdale', 7.41, 1]],
    src: { street: ['https://www.visitphilly.com/?p=57797', 'https://www.phillyvoice.com/finks-crafts-hoagies-with-a-gourmet-touch-and-philly-pride'], phone: FINK, website: FINK, menu: FINK, cuisine: FINK, dishes: FINK + 'menu' } },
  { osm: 'way-965517591', name: "McDonald's", at: [40.044487, -75.053358], street: '2801 Cottman Ave', zip: '19149', src: { street: ['https://www.city-data.com/locations/McDonalds/Philadelphia-Pennsylvania-4.html', 'https://www.storeopeninghours.com/mcdonalds-cottman-avenue-philadelphia-pa'] } },
  { osm: 'node-14444501138', name: "Asad's Hot Chicken", at: [40.045058, -75.054914], street: '7300 Roosevelt Blvd', zip: '19149', cuisine: 'Hot chicken',
    src: { street: ['https://www.zabihah.com/restaurants/cbf7d1e7-7767-11ef-95ae-6045bdeb9f57/asads-hot-chicken-philadelphia-pa', 'https://ubereats.com/store/asads-hot-chicken-7300-roosevelt-boulevard/v___XFitXwevU7tGS6eOnQ'], cuisine: ['https://www.zabihah.com/restaurants/cbf7d1e7-7767-11ef-95ae-6045bdeb9f57/asads-hot-chicken-philadelphia-pa', 'https://theinfatuation.com/philadelphia/reviews/hot-clucks'] } },
  { osm: 'node-1712004131', name: "Shef's Pizza", at: [40.036597, -75.031815], street: '4330 Sheffield Ave', zip: '19136', phone: '215-876-0195', order: SH, menu: SH, cuisine: 'Pizza, Cheesesteaks',
    hours: 'Mo-We 11:00-21:45; Sa 11:00-22:45; Su 12:00-21:45; Th,Fr unknown', days: [['2026-12-24', '11:00-20:30'], ['2026-12-25', 'off']],
    dishes: [["Shef's Special pizza", 18.55], ['Fresh Margherita pizza', 18.6], ['Cheese pizza', 13.2, 1], ['Cheese steak sandwich', 12.6]],
    src: { street: SH, phone: SH, order: SH, menu: SH, cuisine: SH, hours: SH, days: SH, dishes: SH } },
  { osm: 'node-6028520824', name: "Chickie's & Pete's", at: [40.027405, -75.059972], street: '4010 Robbins Ave', zip: '19135', phone: '215-338-3060', website: ROB, menu: CP + 'menu', order: 'https://order.online/business/~86262/en-US', cuisine: 'Seafood, Bar food', hours: 'Su-Th 11:00-23:00; Fr,Sa 11:00-24:00',
    dishes: [['Crabfries', 9], ['Mussels or clams', 18], ['Snow crab legs, 1 lb', 35], ['Cheesesteak', 15], ['Seafood Sauté', 28]],
    src: { street: ROB, phone: ROB, website: ROB, menu: ROB, order: ROB, cuisine: ROB, hours: ROB, dishes: ROB } },
  // Their page prints rows for Dec 24, 25, 31 and Jan 1 that are only the normal weekday (Christmas till 2am), so no holidays here.
  { osm: 'way-1426120853', name: "Raising Cane's", at: [40.046926, -75.057762], street: '2329 Cottman Ave', zip: '19149', phone: '445-223-5009', website: CANE, menu: 'https://order.raisingcanes.com/location/raising-canes-0945-2/menu', order: 'https://order.raisingcanes.com/location/raising-canes-0945-2/menu', cuisine: 'Chicken fingers', hours: 'Su-Th 10:00-24:00; Fr,Sa 10:00-02:00',
    dishes: [['The Box Combo'], ['The Caniac Combo']], src: { street: CANE, phone: CANE, website: CANE, menu: CANE, order: CANE, cuisine: CANE, hours: CANE, dishes: CANE } },
  { osm: 'node-12249187706', name: 'Chipotle', at: [40.047842, -75.058267], street: '2327 Cottman Ave', zip: '19149', phone: '215-695-2083', website: CHIP, menu: 'https://www.chipotle.com/#menu', order: 'https://www.chipotle.com/#menu', cuisine: 'Mexican',
    hours: 'Mo-We,Sa,Su 10:45-23:00; Th,Fr unknown', days: [['2026-12-24', '10:45-15:00'], ['2026-12-25', 'off']], src: { street: CHIP, phone: CHIP, website: CHIP, menu: CHIP, order: CHIP, cuisine: 'https://locations.chipotle.com/pa/philadelphia', hours: CHIP, days: CHIP } },
  { osm: 'way-1540839661', name: "Steve's Prince of Steaks", at: [40.045575, -75.060858], street: '7200 Bustleton Ave', zip: '19149', phone: '215-338-0985', website: 'https://stevesprinceofsteaks.com/bustleton', menu: 'https://framerusercontent.com/assets/eBDqoKlq5H8jb9JbXtFW4kbvgA.pdf', order: 'https://order.online/business/~116654', cuisine: 'Cheesesteaks',
    src: { street: ST, phone: ST, website: ST[1], menu: 'https://stevesprinceofsteaks.com/bustleton', order: 'https://stevesprinceofsteaks.com/bustleton', cuisine: 'https://stevesprinceofsteaks.com/page/discover-steves' } }, // hours: the two sources do not agree
  { osm: 'way-1136988512', name: 'Original Venice Pizza', also: ['The Original Venice Pizza'], at: [40.04201, -75.028462], street: '3613 Rhawn St', zip: '19136', phone: '215-332-6066', order: VE, menu: VE, cuisine: 'Pizza, Cheesesteaks',
    dishes: [['Cheese pizza', 9.25, 1], ['Spinach white pizza', 15.25], ['Philly Traditional pizza', 14.99], ['Buffalo chicken steak', 15.25], ['Cheesesteak', 14.99]], src: { street: VE, phone: VE, order: VE, menu: VE, cuisine: VE, dishes: VE } },
  // From here on the map id is not known yet: found by name and distance. Positions: US Census geocoder.
  { name: 'Mr. Wish', at: [40.041309, -75.064806], street: '6846 Bustleton Ave', zip: '19149', website: WISH, menu: WISH + 'menu', order: WISH2, cuisine: 'Bubble tea', dishes: [['Black Tiger Milk', 6.88], ['Pearl Milk Tea', 6.56], ['Mango Smoothie', 6.88]],
    src: { street: [WISH, WISH2], website: WISH, menu: WISH, order: WISH2, cuisine: WISH2, dishes: WISH2 } },
  { name: 'La Famiglia Pizza & Grill', also: ['La Famiglia Pizza and Grill'], at: [40.0411, -75.0649], street: '6832 Bustleton Ave', zip: '19149', cuisine: 'Pizza', src: { street: ['https://places.singleplatform.com/la-famiglia-pizza--grill/menu', 'https://menupages.com/la-famiglia-pizza-and-grill/6832-bustleton-ave-philadelphia'], cuisine: 'https://places.singleplatform.com/la-famiglia-pizza--grill/menu' } },
  { name: "Dutch Country Farmers' Market", at: [40.05075, -75.065161], street: '2031 Cottman Ave', zip: '19149', phone: '215-722-1632', src: { street: DUTCH, phone: DUTCH } },
  { name: 'El Balconcito II', also: ['El Balconcito'], at: [40.051733, -75.065635], street: '7326 Castor Ave', zip: '19152', phone: '215-342-3165', website: EB, menu: EB + 'menu/', order: EB + 'order-online/', cuisine: 'Portuguese, Peruvian', hours: 'Mo-Su 11:00-23:00',
    dishes: [['Paella Marinera'], ['Lomo Saltado'], ['Ceviche Mixto'], ['Pollo a la Brasa']], src: { street: EB, phone: EB, website: EB, menu: EB, order: EB, cuisine: EB, hours: EB, dishes: EB } },
] }
