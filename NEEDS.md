# NEEDS from GOING (branch w2-going)
Shared lines the others asked for are in store/App/router/rest already. `src/Sheets.jsx`: I added one import and two `Object.assign(ALL, ...)` lines (mine, and Shop's allergy sheet as soon as its file is there). TONIGHT added one too: keep all three.

## Main: run on live
`/home/claude/plan2/sql/fix_going.sql`: `visit_undo(place)`. A check-in can now happen without a tap (switched on by the person), so a wrong one must be possible to take back: own, 15 minutes, nothing posted or rated there, the trip opens again. Tested on my copy, safe to run twice. Without it "Not here?" says it cannot be taken back.
The same file has `private.drop_trips()`: nobody deletes trips today, and they say where somebody was heading. Please add `select private.drop_trips();` to the nightly sweep.

## src/Settings.jsx (nobody's this wave)
Home(), after the "Eating" row. Without it the only places to stop it are the Go page and the sheet:
```jsx
{!guest && <Row title="Check me in" sub={{ trip: 'By itself, where you are heading', any: 'By itself, every place you are in' }[phone.autoHere] || 'You tap I\u2019m here yourself'} onClick={() => setSheet({ type: 'autohere' })} />}
```
(add `food={T.sound}` or another food from T.)

## src/You.jsx (nobody's this wave)
Been: places somebody told us they went to ("Did you make it?" > Yes). Until then the answer is only on the server.
```js
import { saidVisits } from './db/visits'
const [said, setSaid] = useState([]); useEffect(() => { if (uid) saidVisits(uid, mine).then(setSaid) }, [uid, mine.length]) // [{ place_id, at }]
```
Show them after the checked-in ones with the small line "You said so". No stars, no post button (the server refuses both).

## src/Watch.jsx (nobody's this wave)
- Reel: a place opened from a clip hands the clip on. `log('clip_view', ...)` after 2 seconds already does it; somebody who taps Go there faster is only counted by the place. Exact: in Foot, `onClick={() => { chose(); log('clip_go', place, c); nav(...) }}` (event kind exists in 007), and in store `log` treat `clip_go` like `clip_view` (done).

## src/places.js (nobody's this wave)
`const FAR = 30` could be 12: then Watch, Discover and Place say the drive where Go says the drive (wayOf in trip.js does it for Go, the trip bar, the map stays on legOf). I left it, tests of others count on 30.

## PEOPLE
- Go's "Ask friends" opens your sheet: `{ type: 'share', what: 'ask', place, clip }`.
- `leaveFor(place, { plan: id })` in Plan.jsx ties the trip and the check-in to the plan (007 has the columns). Without the id everything else works.
- `friendsAt(p)` answers `{ person, at, day }` now, the newest visit (it was the oldest). `day` = '2026-12-22' for friends: never show an hour.

## SHOP
- "You're here" and the table card read the dishes of your page through `shop_page` (src/dishes.js) and `sb-wants` from your setWant: a dish wanted on the place page is already picked at the table.
- The table card needs a row from `owner_card(place, label)`; the address is `/at#CODE`.

## Merger: tour.py, changed on purpose
- After opening Maps while standing at the place (HOME is 75 m from node-101) there is a card over the tabs, not the trip bar: `pg.get_by_test_id('nudge').count() == 1` instead of `trip-bar`.
- Checked in asks for food first: before every `radio 4 stars / 5 stars` on /checkin/done: `B(pg, 'Already ate? Rate it').click()`. The post button there is `Film it when it lands`, and `Post a photo or clip` after the stars.
- `/checkin` list: far rows open the way there and do not check in; the big card's button is `Check in at NAME` as before.
- Rate from the place page: after Post the sheet stays with one more question (`data-testid=extra`), `B(pg, 'Skip').click()` closes it.
- Create: the fields are on the card itself, same labels. New: `python3 test/going.py` (real SQL), `node test/going.test.mjs`.
- `patch_tour.py` in /home/claude/plan2/w2shots/going makes all these changes (run it in the repo, it writes tour_going.py): flows 110 steps 0 fails on the fake server. On the real SQL the desk scene with `server="today"` cannot exist, skip it there.
- Map pins: `.sb-pin` as before.

## src/Legal.jsx (nobody's this wave), "Your location"
After the first sentence block: `<p>When you press Start, we keep which place you are heading to, from which clip, and when, so you are not lost when you close the app. If you never answer &#8220;Did you make it?&#8221;, it is deleted within days.</p><p>If you turn on &#8220;Check me in&#8221;, opening ScrollBite at the place sends your position once, as if you had tapped. Nothing is sent while the app is closed.</p>` (true once drop_trips runs nightly)
