# NEEDS from Data (branch w1-data)
Read the exports: `git show w1-data:src/db/account.js`, `...:src/db/truth.js`, `...:src/db/guest.js`, `...:src/places.js`. Fake server: `git show w1-data:test/fake-supabase.mjs` (options at the top; `node test/fake-supabase.mjs <port>`).
Everything below is optional for my part to run, except where it says "without it".

## LOOK: src/store.jsx
**1. Out of town (4.6).** Without it: errors on Save outside Philadelphia. Import `startSpot` from './places' and `*` from './db/guest'.
```js
const spot = useMemo(() => startSpot(gps, phone.area), [gps?.lat, gps?.lng, phone.area]) // replaces the spot line
whereLabel: gps && !spot.far ? 'Near you' : spot.label, // replaces whereLabel in value
```
`spot.far === true` = the real position is not used, `spot.label` is the area shown. One line on Discover and Pick: `You are far from Philly. Showing {spot.label}.` (Mayfair unless they picked an area.) App.jsx line 68 and everything that reads `spot.real` works as it is. For "is the person at a known place" keep `near150`: it is null out there.
**2. Guest saves.** Without it: a guest is still sent to Join.
```js
import { guestSaved, toggleGuestSave, moveGuestSaves } from './db/guest'
// toggleSave, instead of: if (need(`save ${place.name}`, 'toggleSave', place)) return
if (!live.current.uid) { const on = toggleGuestSave(place); if (on === null) { need(`save ${place.name}`, 'toggleSave', place); return } buzz(6); touch(); say(on ? `${place.name} saved on this phone` : `${place.name} removed from Saved`); return }
// isSaved
const isSaved = p => (uid ? !!((p.id && saves[p.id]) || d.saves['new:' + p.key]) : guestSaved(p) || !!saves[p.id]) // saves[...] stays for demo places
// after the "after joining" effect
useEffect(() => { if (uid && load.state === 'ok' && d.me) moveGuestSaves(async p => { const id = await ensure(p); await db.save(uid, id); patch('saves', o => ({ ...o, [id]: true })) }).then(n => { if (n) say(n === 1 ? 'Your saved place moved to your account' : `Your ${n} saved places moved to your account`) }) }, [uid, load.state, !!d.me])
```
**3. Counting.** `import { countIt } from './db/truth'`: `countIt('open')` once per start, `countIt('go')` in `leaveFor`, `countIt('went')` where a check-in answers `r.ok`. PICK counts its own words, YOU `join_open`.
**4. Shared visits are by day now.** Rows of `checkins` that belong to friends have `day: '2026-12-22'` and `created_at` = noon. Never show hours for them.

## Whoever has src/Friends.jsx (merger)
Line 21, so that a friend's visit says "yesterday", not "19h ago" (`dayOnly` is in feed.js):
```js
const when = x => { if (x.day) return dayOnly(Date.parse(x.created_at)); const t = at(x); return t && (t === 'now' ? 'just now' : /[mhd]$/.test(t) ? `${t} ago` : t) }
```
and in `Person` (the "Been to" row) `when({ at: ..., day: c.day, created_at: c.created_at })`. People search needs nothing: `db.searchPeople` now also finds an exact username.

## YOU
- Join: use `join` from './db/account' (not from './db'), pass `year` and `month` as numbers. New reasons: `date` (not a real month), `slow`. `wasTooYoung()` true: show the same "not yet" answer and no form. `tooYoung(year, month)` before `setBirthday`: ask "Is that right?", because a yes deletes the account.
- Saved for a guest: `guestSaves()` -> [{ place, key, at }]. Line once under it: "Safari may clear these after a week. Join to keep them."
- Owner desk: replace `db.ownerPlaceOff(p.id)` by `ownerPlaceGone(p, true)` from './db/truth' (keeps visits and clips; `p.gone` true: button "Put it back" with false).
- A clip row can have `anon: true` for members too (someone under 18 who is not your friend): "A member", no link.

## PICK
- `p.gone` places are already out of `useNear`, `findPlaces`, `openNear`, `nextOpen`. `shut` needs no Set: `openState`, `openKind`, `openRank` and `legOf` already count such a place as closed for 3 hours ("Someone found it closed at 8:10pm").
- Places have `diet: []` ('vegetarian', 'vegan', 'halal', 'kosher', 'gluten_free') and `brand`. For the chain switch use `p.brand` as well as the name.
- On Dec 24, 25, 31, Jan 1, July 4 and Thanksgiving `openState` answers `{ known: false, holiday: true }`. After 9pm unknown places are not offered, so on those evenings Pick would be empty: say "Holiday, call first" and show Call instead.

## LOOK: src/ui.jsx
`OpenStatus`: `if (!st.known) return st.holiday && (place.hours) ? <span className={`text-muted font-semibold ${className}`}>Holiday, call first</span> : null`

## Merger: vite.config.js and scripts/sw.template.js
- Offline saver must not download the clip shrinker (only the Post screen needs it): in vite.config.js `!/LiveMap/.test(f.fileName)` becomes `!/LiveMap|shrink/.test(f.fileName)`.

# NEEDS from builder LOOK
Data's text above is a copy from w1-data; its two LOOK parts are done.

## Merger: tour.py (Watch changed on purpose). All new lines are in /home/claude/plan2/w1shots/look/patch_tour.py: it reads w1-look/tour.py and writes a changed copy, tour_look.py. With them: `find` 27 steps and `flows` 110 steps, 0 fails
- Line "demo clips say so": `r.wait_for(state='attached'); pg.wait_for_timeout(900); at(pg, '[data-place=demo-pizza]'); r.locator('[data-place-name]').wait_for(); pg.wait_for_timeout(500); step('demo pizza' in r.inner_text().lower() and r.inner_text().lower().count('demo') == 1, 'demo clips say so, once')`
- `'Real pizza near Mayfair: 1 place'` becomes `'Real pizza near Mayfair'`.
- Taps at the edge are gone (a tap pauses everywhere, like TikTok and Reels). Replace the "1 of 2" line and the "tap in the middle" line by:
  `step(r.locator('.bar').count() == 2, 'one bar per clip'); pg.keyboard.press('ArrowRight'); step(until(lambda: 'Margherita' in r.inner_text()), 'sideways: the next clip'); pg.keyboard.press('ArrowLeft'); step(until(lambda: 'Pepperoni' in r.inner_text()), 'and back')`
  `pg.mouse.click(200, 250); pg.wait_for_timeout(450); step(r.locator('video').first.evaluate('v=>v.paused'), 'a tap pauses')`
- Delete the `real-next` line: that page is gone (real places come first now). In `fit()`, shoot `[data-k=duel]` and `[data-k=stop]` instead, with skip=True: the food stands on the letters on purpose.
- `flows`: every phone starts as somebody who was here before; a guest's save stays on the phone and moves along at joining; I'm here is the middle button, not a button in the trip bar; a feed that fails shows a message with Try again while the foods play.
- New test: `SB_PORT=.. python3 test/look.py` and `node test/look.test.mjs`.
- perf.py looks for Like in card 1. Give its phones `'duelled': True, 'swiped': True, 'filmed': True` or card 1 is a food.

## YOU
- `phone.fxSound` does nothing any more (no app sounds). Replace the "Sounds" row by `phone.clipSound`: "Sound on clips", or drop the row.
- `posting` (from useApp()) false = posting is off for everybody: Comments and Create should say so before somebody types. rate() and postClip() already refuse with a message.
- Check in lost its place in the middle of the bar when the location is off. A row "Check in" on You (Been) helps: `nav('/checkin')`.
- You.jsx sticky tabs: `top-[calc(48px+...)]` becomes `top-[calc(var(--barh)+...)]`.
- Use text-ui, text-cap, text-t4 and not text-[16px]: only those grow with the phone's text size.

## PICK
- px sizes in pick.css (.duel-pill 15px, .duel-ask 28px): `calc(15px * var(--ts, 1))`, `calc(28px * var(--td, 1))`.
- On a short wide screen (844x390, stop card) the "Neither" pill covers the word of the right food.
- crave.js imports pick.js, so 3 KB of Pick is in the first file.

## DATA
- tiles.js: load pbf and vector-tile with import() when a tile is really needed: about 5 KB less in the first file.

## Merger: CheckIn.jsx (nobody's file)
- `chime` is now an empty function. Remove the import and the three calls, or put a real recording behind it in sound.js.
- Files still using their own top padding instead of `<TopBar>`: CheckIn, Create, Go, Place, Person in Friends.
