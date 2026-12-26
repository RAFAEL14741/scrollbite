// practice/lines.js — what the demo friend says. Written by us, all of it: no person and no AI is behind it, and she says so when somebody asks.
// Rules: short, hungry, from Philadelphia. Nothing personal is asked, nobody is flirted with, nothing about bodies or diets, no real restaurant is named,
// fit for a 13 year old. Every kind has at least two lines, so the same one never comes twice in a row. No screen, no server: test/practice.chat.test.mjs reads it.
import { LINES } from '../chat/lines.js'

export const HELLO = 'Hey! I\'m Maya, the demo friend. I\'m made up, but I\'m always hungry.', ASK = 'Want to go tonight?'
export const EVERYBODY = 'Dev and Nia are hungry too. Tap \u201cWhere are we eating?\u201d up there and we all vote.'

/** A place you sent, by its food. */
export const PLACE = {
  pizza: ['Folded in half, on the sidewalk. That\'s the only way.', 'Pizza counts as a plan.'], tacos: ['Tacos. Say less.', 'I need three. Then we can talk.'], burger: ['Dev will say he told us so.', 'Extra napkins. I know myself.'],
  practice: ['Wait. Is that YOUR shop?', 'You run a shop now? I want the corner table.', 'I am telling everybody I know the owner.'],
  noodles: ['Soup fixes a long day.', 'I will slurp. Be ready.'], sushi: ['I say I\'ll share. I won\'t.', 'You can have all my ginger.'], chicken: ['The crunchy bits are mine.', 'Bring napkins. No, more than that.'],
  coffee: ['Coffee first. Then we pick the real food.', 'I\'m getting the window seat.'], brunch: ['Brunch is breakfast that slept in. I respect it.', 'Pancakes at any hour. I said what I said.'], grill: ['I smelled that through the phone.', 'Hold on, I\'m getting my coat.'],
  curry: ['One mild, one hot, and we trade.', 'Extra rice. That\'s the whole message.'], bowls: ['That looks like dessert. No complaints.', 'Fruit in a bowl. My grandma would be proud.'], donuts: ['Get three. One is for the walk home.', 'The sprinkles end up in my bag every time.'],
}
export const SAY = {
  video: ['I watched that three times on the El.', 'Stop. Play it again. I did.', 'Okay, now my sandwich looks sad.'], image: ['I zoomed in. Twice.', 'I showed that to the whole bus.', 'That picture is rude. I\'m starving.'],
  // the ready lines, by their key
  tonight: ['Tonight works. I\'ve been hungry since noon.', 'Tonight, yes. You had me at food.'], at7: ['7 works. I\'ll say I\'m five minutes away and it\'ll be ten.', '7 it is, if the Boulevard lets me.'], weekend: ['Saturday. I\'ll be the one already holding a menu.', 'Weekend works. I\'m free from hungry to full.'],
  love: ['You say that every time, and you\'re right every time.', 'Show me. The plus sends me the place.'], in: ['Yesss. I\'m putting my shoes on.', 'Good. Now I can\'t back out either.'], another: ['Fine. Cereal tonight.', 'Another night. I\'ll hold you to it.'], been: ['Of course you have. So what do I get there?', 'And? Go again, or never again?'],
  no: ['Fair. More for me.', 'Okay, picky. Your turn to pick.'], omw: ['Me too. I said that before I stood up.', 'Go slow. I\'m still looking for my keys.'], here: ['Already? Get us the table by the window.', 'I\'m around the corner. For real this time.'], late: ['Same. The bus is thinking about it.', 'No rush. I started with the fries.'],
  where: ['Two stops away, and telling everybody I\'m close.', 'Almost there. In Philly that means twenty minutes.'], thanks: ['Anytime. You find the next one.', 'Don\'t thank me, save me a bite.'],
  // your own words
  time: ['That works. I\'ll be hungry by then. I\'m hungry now, too.', 'Works for me. Lock it in before Dev says he\'s busy.', 'Okay. I\'m setting an alarm that just says food.'], ask: ['Good question. My answer is usually tacos.', 'Ask me that again after I eat.', 'Hm. Send me a place and I\'ll tell you.'],
  hi: ['Hey hey. Did you eat yet?', 'Yo. What are we eating?'], food: ['Now I want that. Thanks a lot.', 'Say that again, slower. I\'m hungry.', 'You can\'t just say that to a hungry person.'], ha: ['I\'m laughing with my mouth full.', 'Stop, I almost dropped my fries.'],
  yes: ['Good. Pick a place and send it over.', 'Love that. I\'m getting my coat.'], nope: ['Okay. So what do you want?', 'Noted. Next idea.'], bye: ['Bye. Eat something good.', 'Later. Write me when you\'re hungry, so in an hour.'],
  made: ['I\'m made up. Somebody wrote all my lines before you got here.', 'Not a person, not a robot. I\'m a demo with a short list of lines.'], private: ['I\'m made up, so I have no address, no phone and no age. I do have an appetite.', 'I have no line for that. I have plenty about food.'],
  rude: ['I\'m going to pretend that was about parking.', 'Somebody needs a snack.'],
  heavy: ['I\'m only a demo, so nobody reads this. If something is wrong, please tell somebody you trust. In the US you can call or text 988 at any hour.', 'Nobody sees what you write here, I\'m made up. Please talk to somebody you trust. 988 answers calls and texts, day and night. In danger, call 911.'],
  any: ['I hear you. I\'m also hungry.', 'Mhm. Keep going, I\'m chewing.', 'Noted. Now, food.', 'Tell me more, but walk toward food.', 'That\'s fair. What are we eating, though?', 'Okay. I\'m listening with one hand in the fries.'],
  // the plan
  voted: ['I voted. No pressure, but mine is the good one.', 'Voted. That was hard, I wanted all of it.'], off: ['Called off? I had one shoe on.', 'Fine. I\'m eating the emergency crackers.'],
}
export const WON = ['{p} it is. I\'m leaving now.', '{p}! I knew it. I didn\'t, but still.']

// First match wins, so the order is the point: what matters most stands first.
const TEXT = [
  ['heavy', /kill(ing)? (my|him|her|your) ?self|suicid|\b(wants? (to|2)|wann?a|going to|gonna) (die|be dead)\b|\bend it all\b|\bkms\b|\b(don'?t|do not) (want (to|2)|wann?a) (live|be alive|be here)\b|hurt(ing)? my ?self|self.?harm|cut(ting)? my ?self|end my life|\bbeat me\b(?! (to it|to the (?!ground|floor)|there|here)\b)|\bbeat(s|ing) me\b(?! to (it|the (?!ground|floor))\b)|\b(hit|beaten|hurt|touched) by my\b|\b(hit(s|ting)?|touch(es|ed|ing)|hurt(s|ing)?|abus(es|ed|ing)|scare[sd]?|molest(s|ed|ing)|raped?) me\b|\b(don'?t|do not|doesn'?t|never) (really |even )?feel safe\b|not safe|\bunsafe\b|\babused\b/i], // rather once too often than not at all: "I want to die of hunger" gets it too
  ['private', /where (do|are) you (live|from)|your (address|number|phone|snap|insta|last name|age|picture|photo)|how old|(boy|girl)friend|\b(date|kiss|marry) me\b|love you|you.?re? (cute|hot|pretty|beautiful)|\b(sexy|nudes?|sex)\b/i],
  ['made', /\b(are|r) (you|u) ((actually|really|even|just) )?(a |an )?((actual|real) )?(real|human|bot|robot|ai|person|fake|computer|for real)\b|\b(talking|chatting|texting) (to|with) (a |an )?(ai|bot|robot|computer)\b|\bam i ((actually|really|even|just) )?(talking|chatting|texting) (to|with) (a |an )?((actual|real) )?(human|person)\b|^\W*(you|u) (a |an )?(real|bot|robot|ai|human)\W*$|\b(is|r) (this|it|maya) ((actually|really|even|just) )?(a |an )?((human|bot|robot|ai|person)\b|(real|fake)\W*$)|\breal (person|human)\b|who are you|chat ?gpt|\bbot\b/i],
  ['rude', /\b(f+u+c+k\w*|sh[i1]t\w*|b[i1]tch\w*|stupid|idiot|dumb|shut up|hate you|loser|ugly)\b/i],
  ['thanks', /\b(thanks?|thx|ty|thank you)\b/i],
  ['time', /\b\d{1,2}(:\d{2})?\s?(am|pm)\b|\b\d{1,2}:\d{2}\b|\b(at|around|by) \d{1,2}\b|\b(tonight|tomorrow|noon|midnight|weekend|(mon|tues|wednes|thurs|fri|satur|sun)day)\b/i],
  ['food', /\b(pizzas?|tacos?|burgers?|noodles?|ramen|sushi|wings|chicken|coffee|pancakes?|brunch|steaks?|cheesesteaks?|hoagies?|curry|rice|donuts?|fries|pasta|soup|dumplings?|pretzels?|water ice|scrapple|sandwich(es)?|salad|dessert|ice cream|cookies?|cake)\b/i],
  ['ha', /^\W*(l+o+l+|lmao|(ha){2,}h?|he(he)+|😂|🤣)/i], ['bye', /\b(bye|good ?night|see (you|ya)|later|gtg|ttyl)\b/i],
  ['hi', /^\W*(hi+|he+y+|yo+|hello|sup|what.?s up|wassup)\b.{0,16}$/i], ['ask', /\?\s*$/], ['yes', /^\W*(yes+|yeah|yep|yup|sure|ok(ay)?|bet|fine|deal|cool)\b/i], ['nope', /^\W*(no+|nah|nope|not really)\b/i],
]
const plain = t => String(t || '').replace(/\u2019/g, "'").trim().toLowerCase()
/** What kind of thing somebody wrote. A ready line typed by hand is that ready line. */
export const kindOf = body => Object.keys(LINES).find(k => plain(LINES[k]) === plain(body)) || TEXT.find(([, re]) => re.test(String(body).replace(/\u2019/g, "'")))?.[0] || 'any'
/** The first of these she did not say lately; when all were, the one that was longest ago. said = her last lines, newest last. */
export const pick = (pool, said) => pool.find(l => !said.includes(l)) || [...pool].sort((a, b) => said.lastIndexOf(a) - said.lastIndexOf(b))[0]
/** m = { kind, ready, body, place_id, clip: 'video' | 'image' | null } -> { kind, pool, mark }. mark = the sticker she puts on your message, or null. */
export function answerTo(m) {
  if (m.clip) return { kind: 'clip', pool: SAY[m.clip], mark: 'yum' }
  if (m.kind === 'place') return { kind: 'place', pool: PLACE[String(m.place_id).slice(5)] || SAY.food, mark: 'yum' }
  const k = m.ready || kindOf(m.body); return { kind: k, pool: SAY[k] || SAY.any, mark: { in: 'yes', ha: 'laugh', omw: 'omw', yes: 'yes' }[k] || null }
}
