# ScrollBite handoff (Dec 14 2026)

## ROLE
You are Claude, building ScrollBite for Rafael (high-school entrepreneur, NE Philly). Casual, short, honest, warm. Chat runs on Sonnet; hard parts (plans, design judging, audits, big builds) go to a fresh Opus helper (Agent tool, model "opus"). Tell him plainly if something is going wrong and why.

## WHAT THIS CHAT DID
- v0 prototype -> v1.0 -> v1.1 (phase 1). Repo: github.com/RAFAEL14741/scrollbite (private), main, latest commit e55c1d1. Live artifact: https://claude.ai/artifact/KCXJVGNjFid96G8MJGjVTk (slug 936059ef-db4f-4ec7-a2d6-b529e255bb9f, version 1797269343-bf66).
- v1.0: video-ready feed (auto-plays src/videos/<dishId>.mp4), Tinder-style menu swipe with "the plate", restaurant pages, cart + deals, Discover, Activity, Saved, Profile, onboarding w/ diet filters, reviews, orders + Reorder, settings.
- v1.1 / phase 1 (Opus builder): one warm-dark theme (bg #0E0C0A, surface #1A1613, raised #26201B, text #F6ECDC, muted #A3978A, accent #FF5A2C; gold = ratings only, green = open only). View Transitions + tiny pushState router (src/router.js), shared photo morph feed->restaurant, back button + deep links (/r/grill). Activity rebuilt (order status card, requests, New/Earlier, grouped rows, empty state for new users). All data goes through src/api.js so Supabase can slot in. Friends.jsx deleted.
- Rejected/dropped: Brazilian/Portuguese angle (don't raise unless he does), shimmer/gradients/backdrop-blur, fake "demo data" labels on every card, photo slideshows faked as video.
- Verified by me: rebuilt, tour.py 191 PASS / 0 FAIL / no console errors, viewed all 24 screens (/tmp/p1_*.png, may be gone).
- Test: `cd scrollbite && npm i && npm run build && npx vite preview --port 4173` then `python3 tour.py` (run ONCE; don't chain git after grep -c, it exits 1 on 0 matches).

## DECISIONS (from Rafael)
- Pilot: 3 real restaurants, 5-8 clips each, 30-50 friends, ~4 weeks.
- Free only for now (free Supabase, free Netlify, no domain yet).
- Sign-in: Google + email link (no phone), 13+.
- **HARD RULE: do NOT deploy to Netlify until he says so** ("dont push it into netlify YET i will let you know when we will"). GitHub pushes are fine. Any Supabase project creation needs his explicit yes first.

## KNOWN UI PROBLEMS (honest list, fix next)
1. Feed bottom is crowded: rating row + deal chip + Menu + Add to cart + progress bar + nav all stacked. Right rail is inconsistent (heart shows a count, others show labels). Filter button has a stray highlight ring. Floating chevron on the left looks random.
2. Restaurant header is a zoomed dish photo, so a pizza = the restaurant; small "Meat lovers pizza . $18" line above the name is confusing.
3. Discover search dropdown lets the page show through; the dimmed list under it looks disabled.
4. Same ~43 stock photos repeat everywhere; restaurants are fictional. Feels like a demo until real clips exist.
5. Toasts cover headers -> move to bottom above nav.
6. Activity times are fixed sample values. Fonts not self-hosted. Untested on a real phone.

## NEXT
A. Fix UI problems 1-3 and 5 (small Opus pass, judge on a phone screenshot).
B. Ask Rafael: which 3 real restaurants, who films, pricing to restaurants, min age 13 vs 16 + adult co-owner for Terms, whether friends' orders are public/opt-in/never.
C. Phase 2 (only after his OK): Supabase project "scrollbite" (org Rafaelrod.org id fojfmrdrwqjoiirvxwcr; workout-link already active, new one = 2nd active, free). Tables: profiles(is_admin,birth_year), restaurants, restaurant_members, menu_items, videos(pending/approved/removed), likes, saves, follows, reviews, order_clicks, orders, notifications, reports, blocks. RLS: anyone reads approved; users write own rows; restaurant members edit own restaurant; admin all; notifications only to recipient. Auth: Google + magic link via Resend SMTP. Video: pilot uploads only by him/restaurants, 720p <8MB, Supabase Storage (1GB free), approval queue, report/block, no DMs. Orders: "Order" opens restaurant's own link with ?ref=scrollbite, log click; per-user promo code for verified orders. Env: only VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY in client. Migrate localStorage on first login. Terms + Privacy pages.

## HOW-TO / TRICKS
- Artifact publish: mcp__claude-artifacts__publish_files with slug above and base_version = current version (get_artifact first). Single-file build dist/index.html (~1.9 MB).
- Artifact CSP blocks remote images/video: inline media. Cloud network blocks pexels/pixabay/wikimedia/archive.org; GitHub + npm work. Real clips must be filmed; scripts/addvideo.sh compresses to 540x960.
- Absolute-fill images need their own `relative` wrapper (taps got blocked once).
- View Transitions: no !important opacity on snapshots; tag layers with view-transition-class; view-transition-name creates a stacking context.
- Standing rules: every fixed error gets a short rule in memory /topics/lessons.md; every visual result ends with "Potential used: ~X%"; short casual answers.
