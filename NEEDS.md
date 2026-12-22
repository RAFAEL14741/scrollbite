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

# NEEDS from YOU (branch w1-you)
Test of my part: `SB_PORT=5530 python3 test/you.py` (60 checks) and `node test/you.test.mjs`.

## DATA or merger: test/fake-supabase.mjs (009, not in the fake yet)
Without it Edit hides the colors and plates cannot be chosen (they fill by themselves). `UPD.profiles` add `tone`; in `COLS` add `profiles: 'tone', profile_plates: 'user_id pos place_id'`; in `OWN` add `profile_plates: 'user_id'`; add `'profile_plates'` to the list of tables in `reset()`. I ran with exactly this.

## LOOK
1. `src/store.jsx`, for links opened inside Instagram or TikTok: `import { outside } from './inapp'`; in `doCheckIn` right after the demo line: `if (outside(setSheet, 'check in', `/place/${place.key}`)) return { ok: false, state: 'busy' }`. In `src/rows.jsx` LocationAsk: `ask = () => outside(setSheet, 'use your location') || findMe().catch(() => {})`. Same line wherever a button calls `findMe` (Discover, Watch, CheckIn) and before the camera opens in Create.jsx (`outside(setSheet, 'use the camera')`). It answers false in a normal browser.
2. `src/index.css`: `.bite:hover .bite-body` also colors a dead Bite. Make it `.bite:not([data-off]):hover .bite-body`.
3. `src/ui.jsx`: a sheet opened on You has a pale butter Bite (1.3:1). Sheets could wear orange when the frame wears butter.
4. `setSheet({ type: 'sure', title, text, yes, no, danger, onYes })` is there for everybody who has to ask once. `settings` and `editprofile` still open, they lead to the pages now.
5. Friends.jsx, Person: to show somebody's color and plates, `import { Plates } from './quiet/parts'`, `import { getTone, getPlates } from './db/quiet'`, `import { wear } from './quiet/state'`.

## PICK
`countIt('pick_open')` and the others show on the desk under "Everybody, guests too".

## Rafael (merger asks)
The app's email address goes into `CONTACT` in src/quiet/removal.js. Until then Terms, About and Privacy send people to "Tell Rafael" or the Take it down page.

## Merger: SQL
"Which clips you watched is deleted after 30 days" on /privacy is only true while `private.sweep()` runs every night (010). Start that cron job even if push waits.

## Merger: tour.py, lines that change on purpose
New helper: `def born(pg, m=5, y=1990): pg.locator('[data-f=born] button').click(); pg.get_by_label('Birthday month').select_option(str(m)); pg.get_by_label('Birthday year').select_option(str(y)); pg.wait_for_timeout(350); pg.get_by_role('dialog').locator('.bite').click(); pg.wait_for_timeout(350)`
The failed join (line 179) now says `Nothing was created` instead of `did not go through`. Replace, everywhere:
- old: `pg.get_by_role('checkbox').click(); B(pg, 'Join', True)`
  new: `born(pg); B(pg, 'Join', True)`
- old: `'Tick this to join' in txt(pg)`
  new: `'Pick your month and year' in txt(pg)`
- old: `B(pg, 'Report clip').click(); B(pg, 'Spam').click()`
  new: `B(pg, 'Report clip').click(); pg.get_by_role('radio', name='Spam').click(); B(pg, 'Send report').click()`
- old: `B(pg, 'Report', True).first.click(); B(pg, 'Spam').click()`
  new: `B(pg, 'Report', True).first.click(); pg.get_by_role('radio', name='Spam').click(); B(pg, 'Send report').click()`
- old: `B(pg, 'Delete clip').click(); pg.wait_for_timeout(800); B(pg, 'Tap again').click()`
  new: `B(pg, 'Delete clip').click(); B(pg, 'Delete it').click()`
- old: `B(pg, 'Block Test Ana').click(); pg.wait_for_timeout(800); B(pg, 'Tap again').click()`
  new: `B(pg, 'Block Test Ana').click(); pg.wait_for_timeout(300); B(pg, 'Block Test Ana').click()`
- old: `pg.get_by_label('Add a note').fill('Tonight?'); B(pg, 'Send', True).first.click()`
  new: `B(pg, 'Send to Test Ana').click()`
- old: `pg.get_by_text('is taken').wait_for(); pg.get_by_label('Username').fill('test.me2')`
  new: `pg.get_by_text('Someone has @test.ana').wait_for(); pg.get_by_label('Username').fill('test.me2')`
- old: `B(pg, 'Settings').click(); B(pg, 'Send feedback').click()`
  new: `B(pg, 'Settings').click(); B(pg, 'Help').click(); B(pg, 'Tell Rafael').click()`
- old: `B(pg, 'Settings').click(); B(pg, 'Sign out').click()`
  new: `B(pg, 'Settings').click(); B(pg, 'Sign out').click(); pg.wait_for_timeout(300); B(pg, 'Sign out', True).click()`
- old: `B(pg, 'Settings').click(); B(pg, 'Delete my account').click(); pg.wait_for_timeout(800); B(pg, 'Tap again').click()`
  new: `B(pg, 'Settings').click(); B(pg, 'Delete account').click(); pg.get_by_label('To delete it').fill('test.me2'); B(pg, 'Delete everything').click()`
- old: `B(pg, 'Take it down').click(); pg.wait_for_timeout(800); B(pg, 'this is final').click()`
  new: `B(pg, 'Take it down').click(); pg.wait_for_timeout(300); B(pg, 'Take it down', True).click()`
- old: `who.get_by_role('button', name='New password link').click()`
  new: `who.get_by_role('button').first.click(); who.get_by_role('button', name='New password link').click()`
- old: `row.get_by_role('button').click(); step(any(p['name'] == 'Corner Coffee Test' for p in data()['places']), 'one tap removes nothing'); pg.wait_for_timeout(800); row.get_by_role('button').click(); step(wait(lambda: not any(p['name'] == 'Corner Coffee Test' for p in data()['places'])), 'a place can be removed')`
  new: `row.get_by_role('button').click(); step(not any(p.get('gone_at') for p in data()['places']), 'one tap removes nothing'); pg.wait_for_timeout(300); B(pg, 'It is gone', True).click(); step(wait(lambda: any(p['name'] == 'Corner Coffee Test' and p['gone_at'] for p in data()['places'])), 'a closed place leaves the map, its clips stay')`
- old: `pg.get_by_role('switch', name='Show demo').click(); pg.keyboard.press('Escape'); pg.wait_for_timeout(400); B(pg, 'Friends', True).click()`
  new: `pg.get_by_role('switch', name='Demo places').click(); B(pg, 'Back').click(); pg.wait_for_timeout(600); B(pg, 'Friends', True).click()`
- old: `for t in ('Test', 'People', 'Invites', 'Places')`
  new: `for t in ('Now', 'People', 'Invites', 'Places')`
- fit(), the block after `B(pg, 'Settings').click()`: it is a page now. `shot('settings')`, drop the dialog and Escape checks, and visit `/settings/eating /settings/privacy /settings/help /settings/delete /edit /help/remove /terms /about` like the other routes.
