// Demo reviews (made up). DIST = how many people gave 5..1 stars; the place rating is computed from it
// (plus your own reviews), so the number on every screen and the bars always agree.
export const DIST = {
  slice: [181, 26, 4, 1, 2], griddle: [128, 24, 6, 2, 3], sushilane: [97, 22, 6, 3, 3], bowls: [87, 7, 1, 0, 1],
  grill: [158, 22, 4, 2, 2], brew: [129, 10, 2, 0, 1], rowhome: [69, 12, 3, 1, 2], barber: [108, 8, 2, 0, 1],
}
const R = (id, who, stars, days, helpful, text, ordered = true) => ({ id, who, stars, days, helpful, text, ordered })
export const REVIEWS = {
  slice: [R('sl1', 'Maria', 5, 1, 14, 'Meat lovers came out of the oven with blistered edges. Ask for it well done.'), R('sl2', 'Dev', 4, 4, 6, 'Lots of toppings, a little salty. The pretzel is the best $4 on the menu.'), R('sl3', 'Andre', 3, 9, 3, 'Good pie but it took 50 minutes on a Friday night.', false), R('sl4', 'Tony', 5, 16, 9, 'Margherita reheats great in a hot pan the next day.')],
  griddle: [R('gr1', 'Keisha', 5, 2, 11, 'Double smash has the crispy lacy edges. Ask for extra pickles.'), R('gr2', 'Marcus', 4, 6, 4, 'Burger is great, fries were a little soft by the time I got home.'), R('gr3', 'Lena', 2, 12, 5, 'Shake was half melted on delivery. Pick it up yourself.', false), R('gr4', 'Dev', 5, 20, 7, 'Best burger in Fox Chase for the price.')],
  sushilane: [R('su1', 'Sam', 5, 1, 12, 'Salmon tasted fresh and they give real ginger, not the dyed pink kind.'), R('su2', 'Nina', 4, 5, 3, 'Gyoza are crispy on the bottom. Eight-piece roll is lunch for one, not two.'), R('su3', 'Priya', 3, 11, 6, 'Platter was good but rice was a bit cold.', false), R('su4', 'Dev', 5, 22, 2, 'Quiet spot for lunch, quick service.')],
  bowls: [R('bo1', 'Keisha', 5, 0, 18, 'Thickest acai base around here. Granola stays crunchy if you pick it up.'), R('bo2', 'Maria', 5, 3, 5, 'Ask for honey on top of the granola bowl.'), R('bo3', 'Chris', 4, 8, 2, 'Great bowls, the line at noon is long.', false)],
  grill: [R('cp1', 'Tony', 5, 1, 15, 'Asked for medium rare, got medium rare. The potatoes are the sleeper hit.'), R('cp2', 'Marcus', 4, 7, 4, 'Wings are sticky and sweet. Could use more heat.'), R('cp3', 'Keisha', 5, 13, 8, 'Big portion. Half the steak plate was my lunch the next day.'), R('cp4', 'Owen', 3, 25, 1, 'Food was good, a little pricey for a weeknight.', false)],
  brew: [R('br1', 'Nina', 5, 1, 9, 'Brown sugar latte is not too sweet. Oat milk is no extra charge.'), R('br2', 'Sam', 5, 4, 7, 'Line gets long around 8. Go before 7:30.'), R('br3', 'Dev', 4, 10, 2, 'Croissant is flaky. Seating is tight.')],
  rowhome: [R('rw1', 'Marcus', 5, 2, 10, 'Strong old fashioned with one big clear ice cube.'), R('rw2', 'Maria', 4, 6, 3, 'Quiet on weeknights, packed on Fridays. Wings are solid.'), R('rw3', 'Jordan', 2, 14, 4, 'Waited 20 minutes for a drink on a Saturday.', false)],
  barber: [R('ba1', 'Dev', 5, 3, 13, 'He took his time on the top, no rush job.'), R('ba2', 'Sam', 5, 8, 6, 'Book ahead on Saturdays. Walk-ins wait about an hour.'), R('ba3', 'Marcus', 4, 19, 2, 'Clean neckline that still looked good two weeks later.')],
}

// Stars breakdown + average for a place, counting your own reviews too.
export function ratingStats(placeId, mine = []) {
  const d = [...(DIST[placeId] || [0, 0, 0, 0, 0])]
  mine.forEach(r => { if (r.stars >= 1 && r.stars <= 5) d[5 - r.stars]++ })
  const n = d.reduce((a, b) => a + b, 0)
  const avg = n ? d.reduce((a, c, i) => a + c * (5 - i), 0) / n : 0
  return { dist: d, n, avg: Math.round(avg * 10) / 10 }
}
