# ScrollBite handoff (Dec 17 2026)

Branch `feel-good` (newest, local only, Dec 21) starts from `less-on-screen` (live on https://rafael14741.github.io/scrollbite/). `main` is OLD (Dec 14), do not start there. See README.md for how to run it. This file is the state of the work.

## DECISIONS (from Rafael)
- Pilot: 3 real restaurants, 5-8 clips each, 30-50 friends, ~4 weeks.
- Free only for now (free Supabase, free Netlify, no domain yet).
- Sign-in: Google + email link (no phone), 13+.
- **HARD RULE: do NOT deploy to Netlify until he says so** ("dont push it into netlify YET i will let you know when we will"). GitHub pushes are fine. Any Supabase project creation needs his explicit yes first.

## WHAT THE APP IS NOW
A hyperlocal guide to small family-run places. Watch short clips, Map, Go there, Check in at the counter (QR card), Saved, You. No ordering, no ranking you can pay for, nothing game-like (no counters, badges, streaks, points). Rules: 12px minimum text, 44px minimum tap targets, gold never on a light surface. Look "C": Window Black background, gold actions, Archivo + Yellowtail.

## WHAT IS SAMPLE
Everything. Places, people, deals, menus, clips are sample data (src/data.js). State is localStorage (key scrollbite-fw-v1). src/api.js is the single data seam. Check in uses a prototype place picker; the counter card makes a sample QR. Posted clips are not kept after reload. The map is drawn.

## NOT BUILT
Owner side, night-out planner, accounts and sign-in, backend, live map, real notifications.

## HOW IT IS BUILT
- React 19, Vite 8, Tailwind 4, one offline file via vite-plugin-singlefile.
- Router: src/router.js (url / state / memory modes). Relative base: no prefix at `/`, project base detected on github.io. public/404.html sends deep links back through `?sb=`.
- Layouts: src/layout.js gives phone / land / wide. The shell (App.jsx) draws TabBar on phone, NavRail on land and wide. Tailwind variants `wide:`, `land:`, `rail:` in index.css.
- Store: radius (0.5, 1, 2) is one value shared by the feed pill, Map area sheet, Settings and nearby(). Polls are `{a, b}` place ids.
- Motion: transform and opacity only, reduced motion respected (fx.js, motion.jsx).
- Tests: `python3 tour.py` (fit mode) and `python3 tour.py <url> <out> --flows`.

## FIXED ON front-window-fixes (Dec 16 2026)
- Watch follows "How far" (0.5 / 1 / 2 mi), like the Map. An empty feed offers the next distance.
- Pull to refresh mixes places only inside the same half-mile ring, so a farther place never jumps a nearer one.
- The heart on a clip puts it in Saved > Clips (before, nothing in the app could fill that tab). The old `saved` state key is gone, `liked` is the one source.
- Saved shows "Close by and new to you" while you have fewer than 4 saved places. Sample state has 3 places and 3 clips.
- Short phones open the Map with one-line "Near you" cards (phones turned sideways still open it low).
- Tablet map: filters fit one row, long place names wrap.

- Motion (filmed frame by frame): tabs no longer dip to black; opening and closing a place is one photo move (no sideways slide, no see-through double image, text appears once); sheets arrive full.
- Watch: the dark fade only covers the text, short screens show fewer lines. Every text on the 8 clips is 4.7:1 or better.
- Place page: Go there is the main button, Check in is next to it. Onboarding is 2 screens. Changing the neighborhood changes distances, feed order and the map dot.

## KNOWN GAPS
- Each neighborhood is one sample spot (HOMES in src/meta.js), not the phone's real location.
- Place page has no side panel at 768-1023 (one wide column); Watch side panel shows from 1024.
- scripts/perf is older measuring tooling, not updated.
- Not tested on a real phone.

## DONE ON less-on-screen (Dec 17 2026)
- Watch = TikTok layout: full-screen clip, right rail (shop photo, like, save, share), small text bottom left, one reason to go, small Go there tag. Top: pin (area) · Following / Friends / For you · Open.
- 8 tall Pexels clips (free license) in src/videos/<dishId>.mp4 + .jpg cover frames. Stock, not the real shops.
- Live map: src/LiveMap.jsx (MapLibre + OpenFreeMap dark tiles, no key), photo pins, real walk/drive routes (src/live.js, routing.openstreetmap.de), "Use my location" (only inside the sample area). ShopMap.jsx falls back to the drawn map offline; ?drawnmap forces it.
- Features: mini map sheet on Watch (TripSheets.jsx type 'go'), Open now toggle, swipe left on a clip = shop page, sound on after first tap (s.sound), Following tab (saved places), Walk tonight (TripSheets 'walk'), Hidden gem (store isGem: <120 ratings, 4.7+), Owner's pick (data.js PICKS), bad weather mode (Open-Meteo; Settings Automatic / Always on / Off).
- Less cartoon: ShopFront is now a real photo, no handwriting font, no emoji reactions, no tilted cards or stamps, sentence-case labels, no codes on screen.
- Tests: tour.py (fit + --flows) pass at 9 sizes; it ignores network errors from the live services.

## DONE ON less-on-screen (Dec 17 2026, evening)
- Tabs: Watch · Discover · Check in · Friends · You. Map moved under Discover (Map button, back arrow), Activity under Friends (bell), Saved under You (row at the top). Old /map /saved /activity links still work.
- Discover (src/DiscoverScreen.jsx): DoorDash-style home. Search, food circles, filter chips (Walk tonight, Open now, Friends went, New to you, Hidden gems), "Tonight near you" big cards, friends' go-tos, Hidden gems, Owner's picks, New to you, every place near you. Rating shows as ★ 4.8 with no count. Every row nearest first.
- Friends (src/FriendsScreen.jsx): friend circles + Add, follow requests, Plans (Where should we go? vote, Walk tonight), Sent to you with one-tap answers (I'm in / Saved it / Been there / Not for me), Lately (friends' check-ins as photo cards), their go-tos, friends' spots, You sent, Send a spot. No chat on purpose. Inbox is sample data (api.js INBOX), answers in state key `answers`.
- Glitch fixes: GitHub Pages now gets a normal build (`npm run build:pages` -> dist-pages/, base /scrollbite/): first load ~300 KB instead of 5.5 MB, clips stream as files (the inline clips could stutter or not play on iPhone), MapLibre loads only when a map shows. Watch remembers which clip you were on when you switch tabs (it used to jump back to the first). Share notes are words now (no emoji).
- Deploy: `npm run build:pages`, then copy dist-pages/ to the gh-pages branch. `npm run build` is still the one offline file.

## DONE (Dec 17 2026, night)
- Discover: a cream "Map" bubble floats at the bottom (Airbnb pattern), always visible. tour.py skips `[data-float]` in its overlap check on purpose.
- Place page (Uber Eats store + Instagram pattern): bigger hero, ★ rating in the meta line, "Swipe the menu" card first (3 stacked dish photos) + "Swipe it with a friend", deal, then tabs Menu / Clips / Reviews / About. Menu = photo rows (photo on the right, + = Want to try), section chips, Owner's pick as a big photo card. Clips = 3-wide 9:16 grid. Story, hours and "Ask friends" are under About.
- Watch: Comments button back on the right rail (comments sheet was already built).
- You (Instagram pattern): photo, name, @username, Edit profile + Share profile, icon tabs (your clips grid with a Post tile / Saved / Places you've been). Edit profile sheet: pick a photo (cropped to a 320px square, kept in state `photo`), name, username (`handle`). Settings opens with an Account row.

## DONE (Dec 17 2026, late)
- Barber removed everywhere (place, photos, clip, reviews, hours, Barber circle). Discover's top Map button removed; the bubble is the one way in.
- Watch is TikTok: photo posts (swipe sideways, dots, 1/4, move on by themselves) from sample people next to the clips (data.js FEED ids 11-17), creator avatar with + (follow = save the shop), counts under like / comments / save / share (likes from data; saves and shares are sample numbers), @who + caption + place tag. Several posts per place now; a place never shows twice in a row and the first post of each place stays nearest first.
- Comments sheet is TikTok: "N comments", heart + count per comment, Reply, quick comments, input with your photo.

## DONE (Dec 17 2026, review pass)
- Discover search also shows matching dishes (photo cards) above places. A single Hidden gem shows as one wide card.
- Place menu opens with "Most picked here" (big photo cards with +).
- Friends: answer buttons fit on one row; follow requests only on Friends (removed from Activity); the new dot on Lately sits by the time.

## DONE ON feel-good (Dec 21 2026) - goal: "go eat there tonight"
- Trip (src/Trip.jsx, store `trip`): opening Maps or "I know the way" puts the place in one bar above the tabs ("I'm here" = check in). Ends at check-in, with X (Undo), or by itself after 6 hours. Never sends reminders. The bar makes room by growing --navfull.
- Arrival time everywhere (hours.js arrival()): "There by 6:38pm", or it says it is closed or too tight (under 20 minutes before closing). GoPill = the one gold minutes button.
- Discover: one pick for tonight with one true reason (rankTonight / whyTonight), two others, then rows. New to you and Hidden gems rows are now only the chips over "Every place near you".
- Check-in: "lights on" (index.css .lo), chime (src/sound.js, made in code, off in Settings > App sounds), ticket slides out, one-tap "Tell Maria". Plays only on a fresh check-in.
- Place page: name on a taller photo, deal, then one-row Swipe the menu. Names are cream everywhere; the accent colour is only on small text.
- Saved: "You could go now" / "Closed right now"; swipe left to remove. You opens on Saved until you post. Been = photo grid. Friends: Sent to you first, follow requests lower.

## NEXT
- Before real users: save and share counts under the Watch icons are made up (hashN in Feed.jsx). Use real ones or hide them.
- People photos: avatars are still letters. Need real (stock) face photos: allow an image host in Settings > Capabilities, drop photos in, or make them with ComfyUI on the PC.
- Real phone test (QR camera, swipe, location prompt). Real shops + real clips. Then accounts/Supabase (needs his yes).
- Still game-like, his call: Swipe the menu plate, Pick for me.
