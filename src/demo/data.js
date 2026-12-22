// demo/data.js — the labelled demo: 6 made-up people and 12 made-up places, so a new phone has something to try.
// Plain data, no imports. Every id starts with "demo-" and every place says "Demo" in its name. Demo people only touch demo places.
// Rows carry no time (created_at null, at 0): screens show the Demo tag where the time would be.
const U = n => `demo-u-${n}`, P = f => `demo-${f}`, C = c => `demo-c-${c}`

// rel = what they are to you before you do anything: friend (you follow each other), follows (they follow you) or null.
const person = (id, name, rel, bio, been) => ({ id: U(id), username: `demo.${id}`, name, photo_path: null, rel, bio, been: been.map(P), demo: true })
export const PEOPLE = [
  person('maya', 'Maya', 'friend', 'Works late, eats later. Sends you places', ['tacos', 'coffee']),
  person('dev', 'Dev', 'follows', 'Same order every time, will defend it', ['burger', 'grill']),
  person('theo', 'Theo', null, 'Cooks at home, picky about crust', ['pizza', 'curry']),
  person('nia', 'Nia', null, 'Student, looks for a good lunch', ['noodles', 'bowls']),
  person('sam', 'Sam', null, 'Up early, coffee first', ['coffee', 'brunch']),
  person('june', 'June', null, 'Takes her kids along, needs a big table', ['chicken', 'donuts']),
]

// In Watch order. When real places fill up, demo leaves from the bottom, so Demo Pizza goes last.
const place = (food, no, cuisine, kind = 'food') => ({ key: P(food), id: P(food), osm_id: null, name: `Demo ${food[0].toUpperCase()}${food.slice(1)}`, cuisine, kind, street: `${no} Demo Street`, area: null, lat: null, lng: null, hours: null, website: null, phone: null, demo: true })
export const PLACES = [
  place('pizza', 1, 'Pizza'), place('tacos', 4, 'Mexican'), place('burger', 7, 'Burgers'), place('noodles', 10, 'Noodles'), place('sushi', 12, 'Sushi'), place('chicken', 15, 'Chicken'),
  place('coffee', 18, 'Coffee', 'cafes'), place('brunch', 21, 'Brunch'), place('grill', 24, 'Grill'), place('curry', 27, 'Indian'), place('bowls', 30, 'Bowls', 'cafes'), place('donuts', 33, 'Donuts', 'cafes'),
]

const list = rows => rows.map(([who, body]) => ({ user_id: U(who), body }))
// What is under each clip. The count on a clip is the length of this list, plus yours and the answer.
export const COMMENTS = Object.fromEntries(Object.entries({
  p1: [['theo', 'That crust is a bit pale for me.'], ['maya', 'It was better than it looks.']],
  p2: [['maya', 'You always say that.']],
  t1: [['nia', 'Do they fall apart?'], ['maya', 'Yes. Lean over the plate.']],
  t2: [['sam', 'Which one was best?'], ['june', 'The one in front.']],
  b1: [['nia', 'Do you ever order anything else?'], ['dev', 'No.']],
  n1: [['june', 'Is there room for a stroller?'], ['nia', 'By the door, yes.']],
  n2: [['dev', 'How hot?'], ['theo', 'I stopped halfway.']],
  s1: [['maya', 'Going with you next time.']],
  s2: [['dev', 'Not even the ginger?'], ['june', 'Nobody eats the ginger.']],
  c1: [['sam', 'Good cold the next day too.']],
  k1: [['maya', 'Is it loud in there?'], ['sam', 'Not before nine.']],
  r1: [['june', 'How long was the wait?'], ['sam', 'I went early, no wait.']],
  g1: [['theo', 'Good color on that.'], ['dev', 'Told you.']],
  y1: [['nia', 'Which was the hot one?'], ['theo', 'The one on the right.']],
  w1: [['sam', 'That looks like dessert.'], ['nia', 'It is lunch.']],
  d1: [['maya', 'What happened to the other two?'], ['june', 'The car.']],
}).map(([k, v]) => [C(k), list(v)]))

// Captions were checked against the picture they sit on. Change a file, check its words again.
const clip = (id, food, kind, who, likes, dish, caption) => ({ id: C(id), user_id: U(who), place_id: P(food), kind, dish, caption, at: 0, likes, comments: (COMMENTS[C(id)] || []).length, demo: true })
export const CLIPS = [
  clip('p1', 'pizza', 'video', 'maya', 5, 'Pepperoni and sausage slice', 'Get it while it is hot, it goes stiff fast.'),
  clip('p2', 'pizza', 'image', 'theo', 3, 'Margherita', 'Ask them to leave it in a minute longer.'),
  clip('t1', 'tacos', 'image', 'maya', 4, 'Chickpea tacos', 'Use all the lime they give you.'),
  clip('t2', 'tacos', 'image', 'june', 2, 'Three taco plate', 'One plate was plenty for me.'),
  clip('b1', 'burger', 'video', 'dev', 4, 'Cheeseburger', 'No changes, it is right the way it comes.'),
  clip('b2', 'burger', 'image', 'dev', 2, 'Fries', 'Split these or you will not finish the burger.'),
  clip('n1', 'noodles', 'image', 'nia', 5, 'Shrimp noodles with egg', 'The egg was still soft in the middle.'),
  clip('n2', 'noodles', 'image', 'theo', 1, 'Spicy noodle soup', 'Hotter than it looks. Get water first.'),
  clip('s1', 'sushi', 'video', 'nia', 3, 'Salmon avocado roll', 'The sauce is already on it, skip the soy.'),
  clip('s2', 'sushi', 'image', 'june', 3, 'Platter to share', 'Three of us, nothing left.'),
  clip('c1', 'chicken', 'image', 'june', 4, 'Fried chicken', 'My son ate the crunchy bits off mine.'),
  clip('c2', 'chicken', 'image', 'dev', 2, 'BBQ wings', 'Take extra napkins.'),
  clip('k1', 'coffee', 'video', 'sam', 3, 'Flat white', 'I sat by the window and stayed an hour.'),
  clip('k2', 'coffee', 'image', 'sam', 1, 'Small one', 'For when you have five minutes.'),
  clip('r1', 'brunch', 'image', 'sam', 4, 'Banana pancakes', 'Ask for the syrup on the side if you hate soggy.'),
  clip('g1', 'grill', 'video', 'dev', 5, 'Sliced steak', 'Medium rare, and they got it right.'),
  clip('g2', 'grill', 'image', 'theo', 2, 'Beef and chickpea stew', 'Better on a cold night.'),
  clip('y1', 'curry', 'image', 'theo', 3, 'Two curries and rice', 'Order one mild and one hot.'),
  clip('w1', 'bowls', 'video', 'nia', 2, 'Acai bowl', 'Eat it there, it melts on the walk.'),
  clip('w2', 'bowls', 'image', 'nia', 1, 'Granola bowl', 'This was my whole lunch.'),
  clip('d1', 'donuts', 'image', 'june', 4, 'Sprinkle donut', 'Bought three, got home with one.'),
]

// Listed on the place page, never averaged. A place that is not here has no ratings yet.
export const RATINGS = Object.fromEntries(Object.entries({
  pizza: [['theo', 4, 'Good slice. I would leave it in longer.'], ['maya', 5, 'Quick, hot, open late enough for me.']],
  tacos: [['maya', 5, 'I have been three times.'], ['june', 3, 'Food was good, no room for the kids to sit.']],
  burger: [['dev', 5, 'Same order every time.'], ['nia', 4, 'Good, but one is a lot of food.']],
  coffee: [['sam', 5, 'Quiet before nine.'], ['maya', 4, 'Good coffee, few seats.']],
  grill: [['dev', 4, 'Steak was right. We waited a while for it.']],
  noodles: [['nia', 5, 'Big bowl, warm place.'], ['theo', 3, 'Too spicy for me.']],
}).map(([k, v]) => [P(k), v.map(([who, stars, body]) => ({ id: `demo-r-${k}-${who}`, user_id: U(who), stars, body, created_at: null, demo: true }))]))

// Waiting for you on Friends from the start.
export const SENDS = [{ id: 'demo-s-maya', from_id: U('maya'), place_id: P('pizza'), clip_id: C('p1'), note: 'Want to go tonight?', demo: true }]

const both = (foods, maya, dev) => foods.map(f => [P(f), { [U('maya')]: maya, [U('dev')]: dev }])
export const ANSWERS = {
  // One per clip, to your first comment there. It has to fit any comment: it never agrees, thanks or answers a question.
  comments: Object.fromEntries([
    ['p1', 'maya', 'Just saw this. I might be back there tonight.'], ['p2', 'theo', 'Reading this from my own kitchen.'], ['t1', 'maya', 'I check these after work, hi.'],
    ['t2', 'june', 'Hi. Reading this with one hand.'], ['b1', 'dev', 'Seen. I am probably going back this week.'], ['b2', 'dev', 'I should post something other than fries.'],
    ['n1', 'nia', 'Between classes, just saw this.'], ['n2', 'theo', 'Still thinking about that soup.'], ['s1', 'nia', 'Hi. I go most weeks.'], ['s2', 'june', 'Late to this, sorry.'],
    ['c1', 'june', 'Just saw this.'], ['c2', 'dev', 'Wings again soon, I think.'], ['k1', 'sam', 'Hello from the same table.'], ['r1', 'sam', 'I will be there again on Sunday.'],
    ['g1', 'dev', 'Seen. I will post the next one too.'], ['y1', 'theo', 'Hi. Leftovers for me tonight.'], ['w1', 'nia', 'Reading this in the library.'], ['d1', 'june', 'We are back for more on Saturday.'],
  ].map(([c, who, body]) => [C(c), { user_id: U(who), body }])),
  // When you send a place: always the same for the same place and person.
  sends: Object.fromEntries([...both(['pizza', 'noodles', 'sushi', 'curry'], "I'm in", 'Saved it'), ...both(['tacos', 'coffee'], 'Been there', "I'm in"), ...both(['burger', 'grill'], 'Saved it', 'Been there'), ...both(['donuts', 'bowls'], "I'm in", 'Not for me'), ...both(['chicken', 'brunch'], 'Saved it', "I'm in")]),
}
