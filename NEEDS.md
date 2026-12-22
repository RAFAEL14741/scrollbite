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

**5. The red switch.** A comment, clip or rating refused with `e.code === '42501'` while `flagsNow().posting === false` ('./db/flags') means "Posting is paused. Looking around works.", not "check in first". uploads.js already says it. Banner: `flags().then(f => !f.posting && ...)` at start.

## Whoever has src/Friends.jsx (merger)
Line 21, so that a friend's visit says "yesterday", not "19h ago" (`dayOnly` is in feed.js):
```js
const when = x => { if (x.day) return dayOnly(Date.parse(x.created_at)); const t = at(x); return t && (t === 'now' ? 'just now' : /[mhd]$/.test(t) ? `${t} ago` : t) }
```
and in `Person` (the "Been to" row) `when({ at: ..., day: c.day, created_at: c.created_at })`. People search needs nothing: `db.searchPeople` now also finds an exact username.

## YOU
- Join: use `join` from './db/account' (not from './db'), pass `year` and `month` as numbers. New reasons: `date` (not a real month), `slow`. `wasTooYoung()` true: show the same "not yet" answer and no form. `tooYoung(year, month)` before `setBirthday`: ask "Is that right?", because a yes deletes the account.
- Saved for a guest: `guestSaves()` -> [{ place, key, at }]. Line once under it: "Safari may clear these after a week. Join to keep them."
- "Friends can see where I went": `getSharing()` / `setSharing(on)` from './db/account'. It changes every visit and the next ones.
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
## Later, whoever has src/Create.jsx
Works as it is. To make it good: `warmUp()` from './media' when the screen opens, `prepare(file, { onProgress: p => setPct(p), signal })` with "Getting your clip ready, 40%" and a way to stop (an error with `code === 'stopped'` shows nothing), and `m.note` as one line under the preview ("That was 30 seconds. We kept the first 15."). `MAX_SECS` is 15 now, so the line "Clips can be up to 15 seconds" changed by itself. Text to ask for: "7 to 9 seconds is best."

## Merger
- `npm install` in the repo: mediabunny ^1.66.8 (MPL-2.0) is new in package.json. In this worktree node_modules is a real copy, not the link, so that the shared one stayed untouched.
- test/store.py expects "kept an hour": the line must want `max-age=86400` now (18b). test/store.py uses SB_PORT + 20 and + 21, which is the next builder's port: use SB_PORT=5500 for mine.
- Privacy page, once public/places exists: "Places near you come from our own files. Our web host can see which square mile you load, nobody else." While it does not exist: a spot rounded to about 100 m goes to OpenStreetMap's servers. Unchanged either way: a check-in sends your position to us, and a route sends a rounded start to the route service.
- New tests: `node test/data.places.mjs`, `node test/data.server.mjs`, `test/data.browser.py`, `test/data.shrink.py` (the last two through the browser lock).
- When the real export is there: `python3 scripts/places.py food.geojsonseq --covers=39.8,-75.4,40.2,-74.9` (how to make it stands at the top of the script). New Jersey must be in the export for that box; with Pennsylvania only, leave --covers out. No file is shipped now and the app runs as before.
- vite.config.js and the service worker:
  Offline saver must not download the clip shrinker (only the Post screen needs it): in vite.config.js `!/LiveMap/.test(f.fileName)` becomes `!/LiveMap|shrink/.test(f.fileName)`. Without it every new phone downloads 109 KB more, zipped.

# NEEDS from Pick (branch w1-pick)
## LOOK: src/store.jsx
- `signOut`: add `skip: [], localFirst: false` to the setPhone there. What someone skips can say something about faith or health and must not stay for the next person. (Taste clears itself: `sb-taste-v1` is bound to the account.)
- `skip` lives in the phone settings: `setP('skip', ['meat' | 'nothalal' | 'notkosher'])`. Add `skip: []` to PHONE.
## YOU / merger: src/Sheets.jsx
- `import Skip from './sheets/Skip'` and `skip: Skip` in ALL. `setSheet({ type: 'skip' })` opens it: Settings, and the text button "What I skip" on Your three. Without it that button does nothing.
## Merger
- tour.py: the first section title on Discover has no "Nearest first. Nobody pays to move up." under it any more: that and "Food pictures are examples" are one line at the foot of the list (`near`). TONIGHT starts at 3pm (was 4:30pm). A focused search field shows `search-open` and `Cancel` before a word is typed.
- `python3 test/pick.py` runs in about 4 minutes; `--film` writes every movement frame by frame, `--only=hours --long` walks 20 random ways per hour.
- PNG sources of the three new cut-outs are in /home/claude/plan2/cuts_png (not in the repo), with the scripts that made them.
## Wave 2
- `Ask friends` on a place opens the send sheet with "Tonight?" until the plan link exists: Pick.jsx, `onAsk`. "They're not here" on Any nos? is left out until then: a button that cannot do it would be a lie.
