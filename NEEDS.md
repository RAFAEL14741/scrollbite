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
