# ScrollBite handoff (Dec 16 2026)

Branch `front-window`. See README.md for how to run it. This file is the state of the work.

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
