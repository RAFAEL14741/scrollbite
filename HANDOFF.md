# ScrollBite handoff (Dec 21 2026)

Branch `feel-good`. The app is now REAL: accounts, places, clips, friends, all from Supabase. Since Dec 22 2026 a labelled demo ships too (phone only, see the end).

## RULES (from Rafael)
- Pickup ordering with payment: yes (Rafael, Dec 25 2026), see the last section. Only the labelled demo shop, test money only. No ScrollBite drivers, no paid ranking, nothing game-like. No made-up deals, numbers or places. Unknown = say nothing.
- Black and gold "Front Window" look, gold never on a light surface. 12px text and 44px taps at least, reduced motion respected. He hates clutter.
- Netlify only when he says so. Never put an invite code in this repo.

## HOW IT WORKS
- `src/db.js` the only file that talks to Supabase (project oawndumyoobvmcrxldpj, public key). The server's row rules decide; this file throws on failure so no screen can fake a success.
- `src/store.jsx` app state. Taps show at once and are put back with a message if the server says no.
- `src/places.js` real places: our `places` table + OpenStreetMap (Overpass, two servers, 3-day cache, position rounded to 100 m). key = `node-123`. A place is written the first time someone checks in, saves or posts there.
- `src/hours.js` reads OSM opening hours. Not fully understood = unknown. Big US holidays = unknown.
- `src/uploads.js` clips wait in IndexedDB until the server has them (tab switch, lost signal, restart). `src/media.js` length, size, cover frame.
- `src/CheckIn.jsx` GPS check-in, decided by the server (150 m, once a day). `is_admin` can check in from anywhere (marked test).
- `src/Watch.jsx` one screen = one place. Swipe up = next place, sideways = more clips from it. Hold = actions.
- `src/App.jsx` tabs stay mounted (keep scroll), pages are a stack, edge swipe follows the finger, `--kb` lifts things over the keyboard.
- Home Screen app: `public/manifest.webmanifest`, `public/icons` (scripts/icons.py), `scripts/sw.template.js` (page: network first, new version takes over when you leave the app), `src/Install.jsx`.
- `src/parked/` the old demo screens and sample data (menu swipe, deals, owner's pick, hidden gem, polls, walk tonight, QR counter card). Not imported, not shipped. Bring one back when a restaurant gives real data for it.

## RUN
- `npm run dev` (real server) · `npm run build:pages` -> dist-pages/ for GitHub Pages · `npm run build` -> one file, no Home Screen version.
- `python3 tour.py` everything against `test/fake-supabase.mjs` (the real supabase-js client over HTTP). `--only=fit` / `--only=flows`. `node test/hours.test.mjs`.

## NOT DONE / NOT PROVEN
- Not tried on a real phone: camera, GPS indoors, iPhone video, haptics, keyboard, Home Screen install.
- No password reset (no email is sent), no push notifications, no owner side.
- Overpass is a free shared service: it can be slow. Our own copy of Philly places would fix that.
- iPhone HEVC clips may not play on some Androids: the cover shows with a plain message. Fix later = convert on the server.
- `places` is loaded whole (1000 rows) and the feed is the newest 200 clips. Fine for a test, not for a city.


## Dec 21 2026, evening: places and deploy
- Overpass was down on every public server during testing, so places now come from the map tiles (src/tiles.js, OpenFreeMap poi layer, zoom 14). Overpass only adds hours, street and phone when it answers within 2.5 s or later. Checked live from github.io: works.
- Check in has "Not listed? Add it" (AddPlaceSheet in src/Sheets.jsx): puts a place where the person stands.
- Live: gh-pages. Backend: Supabase project oawndumyoobvmcrxldpj. Invite codes live only in the database (private.invites).

## Dec 21 2026, night: look first, join later
- No welcome wall. Signed out = guest: Watch, Discover, map, place pages, Go there and the check-in list all work. `need()` in store.jsx opens the "Join to ..." sheet on like, save, comment, follow, rate, check in, add a place, and runs that tap after joining. Pages /join and /signin.
- Server: guests read through guest_feed(), guest_reviews(place) and public columns of places only.
- Invite links: /?invite=CODE fills the code in (src/invite.js).
- Cravings (src/crave.js): 6 stock clips on Watch after the real ones, each with the nearest real places that fit; craving tiles on Discover; example photos for places by type. Always labelled as examples.

## Dec 21 2026, late: "Plate" look (Rafael: white and warm orange, food changes the colour; logo version 1)
- Replaces look C (black and gold). Tokens in src/index.css, food colours (tone) in src/crave.js, applied on the app frame in App.jsx: the food on Watch, the craving on Discover, the place on its pages.
- gold = fill, accent = same colour for text. `.night` / [data-over] = dark values over video and photos and on Checked in.
- One food colour per screen; only the craving row shows them all. Logo: src/mark.js, icons: python3 scripts/icons.py.

## Dec 22 2026: the owner's desk and forgotten passwords
- `/owner` (src/Owner.jsx, Settings > Your desk, admins only): test numbers, feedback, reports (take down, keep, remove person), people, invite links. Server: owner_desk, owner_act, owner_invite, owner_invite_off, each checks private.admin().
- Forgotten password: no email service. The owner makes a one-time link (/reset/:token, 24 h) and sends it. Only the hash is stored (private.resets). Server: account function actions `resetlink` and `reset`.
- Ratings can be reported too (reports.review_id). Two open reports hide a clip, comment or rating; "Keep it" closes them.

## Dec 22 2026, night: "The Bite" redesign and the demo (replaces the Plate look details above)
- Look: Anton + Instrument Serif Italic + Archivo, food cut-outs (src/cuts.js, scripts/cuts.py), one Bite button per screen (src/ui.jsx). Every part: `--mode fake` build, /parts. src/rows.jsx = shared rows. src/Burger.jsx = the two signature moments (Join, Checked in).
- Demo (Rafael asked for it): src/demo.js + src/demo/. 12 made-up places, 6 people, always tagged Demo, lives only on the phone, never sent to the server, never on the map or in search. Fades out as real places nearby get clips (0 left at 8). Owner switch on /owner needs demo_on()/owner_demo() on the server.
- Logic: doCheckIn(place) from anywhere, open places first, findPlaces (food words), shareUrl (carries the invite, never an owner code), scrubVideo (removes hidden location from mp4/mov).
- Tests: tour.py --only=flows (139 steps) and --only=fit (7 sizes), test/store.py, node test/{logic,demo,hours}.test.mjs.
- NOT RUN on the database yet: guest privacy, limits, ban and delete rules, demo switch.
- Not proven: real iPhone (camera, keyboard, GPS), pins on the real map. Photographer credits for the demo and cut-out photos (Unsplash) still to be looked up.

## Dec 22 2026, evening: Pick, shops, chats, plans (live)
- Pick (src/Pick.jsx, pick.js): three taps, one open place. No money in the order. `localFirst` switch, off by default.
- Going (Go, trip.js, Nudge, sheets/Going): trips live on the server; "Check me in" when the app opens at the place, off by default; table cards /at#code.
- People: vote links /t#secret work without an account, friends are asked and accept, chats /chat (switch `chat`).
- Shops: /run#token hands a page over, /shop/:key is the owner's side (src/shop/, a file of its own), editor on the page itself. /ask/:id = questions to a shop (switch `ask`). Month = proven guests.
- Switches sit on the owner's desk: chat, ask, push. All off on live.
- Database: every migration incl. fix_going, fix_people, fix_shop, fix_tonight, fix_main is live. Nightly jobs: sweep, drop_trips; ask_clock every minute.
- Tests against the real SQL: `SB_REAL=1 SB_TEMPLATE=.. python3 tour.py --only=flows` (test/real-server.mjs), plus test/{going,people,shop,tonight,you,look,pick}.py.
- Not done: push keys, our own places file (scripts/places.py is ready, the export is missing), an email address (CONTACT in src/quiet/removal.js), cut-outs of cheesesteak, hoagie, gyro, curry.
- Not proven: a real iPhone.

## Dec 22 2026, 10:50pm: "Try it" (live)
- One tap makes a throwaway test account (email ends in `@try.scrollbite.invalid`, `src/try/*`), signing out deletes it. /try lists everything to try. Needs the invite in the link; each try uses one place.
- Practice shop `/shop/practice` and practice chat `/chat/practice` live on the phone only (`src/practice/*`), never on the server.
- Live SQL now = 21 migrations + fix3_break + try + try2 (199 functions). Testers never count for a shop, and cannot close, rate for others, report away or add real places. Apply SQL to a test copy as `psql -U app`.
- Tests: test/try_entry.py, try_shop.py, try_chat.py (SB_REAL, template with try.sql + try2.sql). people.py has 3 fails after 9pm (no "Tonight?" line then): run it earlier.
- Open: $49 has to buy something; nobody cleans up tests that were never ended; a shop's own hours and photos are not used in Pick, Discover and Map; a real iPhone.

## Dec 23 2026, noon: taps, feed, sheets, loading, security (live)
- Three ways the app could freeze are gone: a tap before `rest.js` had arrived, a finger on a sheet that was closing, a sheet that closed while a page opened (`src/router.js`: whatever is asked for during the late step back waits; `test/router.test.mjs`).
- Watch keeps its place (`src/kept.js`): no jump to the top on a list change, a restart within 30 minutes opens the same card. Pull to refresh needs a long pull.
- `src/twice.js` a quick double tap is one tap (off for test robots, `test/taps.py` turns it on). `src/blackbox.js` reports crashes, dead taps and jumps to private.errors, place `box`: kind of page only, no names.
- Server: `lock.sql` (ceilings for test accounts, they no longer use up the invite), function `account` v4, a Content-Security-Policy in the page (`scripts/csp.js`): a new outside host must be added there or it is blocked.
- Deploy to gh-pages: keep the asset files of the last versions, phones with the app open still ask for them. A phone that had the app sees a new version the second time it opens.
- Tests before a release: tour.py --only=flows, test/{try_entry,try_shop,try_chat,shop,people,feed,taps,smooth_checks,lock,look,pick}.py. One vite preview per project at a time. `going.py --only=ask` stops at one step, also on the version before: not looked into.
- Not proven: a real iPhone (momentum, folding toolbar, sound, camera).

## Dec 23 2026, 2pm: what the first friends hit (live)
- 3 iPhones, two of them inside Instagram. Settings > Help broke on every iPhone without a test account: a variable nobody declared. `test/undef.test.mjs` finds that kind in seconds, run it before every release; `test/jump.py` opens all pages as an iPhone, in Safari and in Instagram.
- The feed was thrown from card 19 and card 12 to the top. Every card now lies in a `.cell` that never leaves the list, and `scroll()` in Watch.jsx goes back to your card when the top comes in one step without anybody asking. The cause on the phone itself is not proven; the black box (`box2`) now also says which card and where the list ended up.
- `src/firm.js`: Back and Close answer while the page is still rolling. "Try it" inside Instagram is one tap, no wall. A broken screen has a second way out.

## Dec 23 2026, evening: directions inside the app, real facts, swiping menus
- Directions: `/go/:key` now leads you all the way (`src/Guide.jsx, guide.js, way.js, routes.js`): next turn, line on the map, new route when you leave it, "You're here". "Open in Maps" is a choice (`sheets/Maps.jsx`): Apple Maps on Apple devices, Google Maps, Waze by car. The address on a place page and a settled vote lead there too. The route server is routing.openstreetmap.de: fine for friends, NOT for real traffic (max. one request a second). It gets your position to about 10 m while leading, the privacy page says so.
- Facts: `src/facts/mayfair.js` holds what 16 of the 41 real places say themselves, with the day it was checked; older than the limit in `src/facts.js` = back to the map's data. `off: true` leaves a shop out when the owner asks. Holiday hours: check again after Jan 2.
- Swiping: `src/shop/{Dish,Near,Menu}.jsx`, `src/{menu,plates,next,deck}.js`, `src/demo/menu.js`: dishes on the place page, "Swipe the menu", after the last dish the next place. Works without an account. Drawn food is marked "Example picture".
- Without the link nothing offers "Try it" any more (`useCan` in `src/try/parts.jsx`); `open_join` on = everybody may.
- The feed jump of 2:17pm was very likely ours: switching Friends/Mayfair at the top while the list still rolled. Fixed in Watch.jsx (`aim`); the black box writes `box3` with `by:app` when the app itself moves the list.
- Money: this line said no payments and no order button. Out of date since Dec 25, see below. GitHub Pages does not allow shops: move before the first paid order.
- Tests new: test/{swipe,guide}.py, node test/{way,facts,...}.test.mjs. Not proven: a real walk with an iPhone.

## Dec 25 2026: pickup ordering (demo shop only, live since Dec 27 2026: gh-pages 823e7a6, the version before is 45f4c66)
- `src/orders/`, one lazy file (`Orders.jsx`). `/order/demo` menu, order, pay time. `/order/demo/pay/:id` stand-in payment page. `/order/demo/:id` code and state. `/orders/demo` the shop's screen. Ways in: Order button on the page and menu of Demo Burger (`where.js`), two tiles on /try, a link on the order's page.
- No real place can take orders. Money is whole cents. Fee = `FEE_BPS` in `config.js` (10% of the food on a new customer's first order there, then 0). The card is held at checkout, charged when the shop says yes, let go on no or after `ANSWER_MIN` (15) minutes. A refund gives all of it back, our fee too.
- Now: `PAY_BY = 'standin'` in `demo-shop.js`. Orders live in this phone's storage (`sb-orders`), no money moves, no card field anywhere.
- Later: `PAY_BY = 'stripe'` uses `server.js` and an edge function `orders` (Stripe Connect direct charges, test keys only). That code sits outside this repo, was never deployed and never met Stripe or a real database. The open question there: is a fee sent only at capture accepted?
- No ScrollBite drivers: a shop with its own shows one line with its phone or page (`Delivery.jsx`).
- Tests: node test/orders.{rules,standin}.test.mjs, test/orders.py (the whole walk on 2 phone sizes).

## Dec 27 2026: small sellers (branch `small-sellers`, not live, switch `sellers` off)
- Trucks, pop-ups, caterers, rented kitchens. Plan and rules: src/sell/PLAN.md. Contract: src/db/sellers.js. Server: sql/sellers.sql, NOT run on the live database.
- Before it goes on: an adult behind the business; run the SQL; one real upload to the private bucket `papers`; one real iPhone photo; add papers to the privacy page (Legal.jsx) and to the account delete function (files stay behind today, see private.seller_trash()).
- Tests: bash test/sellers.sql.sh, python3 test/sell.py, python3 test/sellers.py, node test/sellers.test.mjs.
