# Small sellers: the plan (Dec 27 2026)
For people who sell food WITHOUT a restaurant and can prove they are legal: trucks, pop-ups, caterers, cooks in a rented licensed kitchen. No home kitchens
(Philadelphia does not allow them). Like Uber drivers: they send papers, Rafael checks them by hand, only then do they have a page. No payments. No drops yet.

## How it works
1. /sell (signed in, 18 or older, not a test account): a short step-by-step form. Saved as you go. "Send" only when nothing is missing.
2. Rafael's desk, tab Shops: the papers, a checklist, and Approve / Fix this / No / Pause. He writes one plain line when something is wrong.
3. Approve makes a normal row in `places` (osm_id null) with the seller as its owner in `place_team`, so the shop page, menu and /shop/<place id> that exist already are theirs.
4. The seller says where they are and until when (a spot). The server moves the place's lat/lng there. ONLY while a spot is live are they on the map, in Pick, in "near you", and can be checked in to. Otherwise their page opens and says when they are next out, or "Not out right now".
5. Everybody sees "License checked" with the date. NEVER "safe", "verified food" or "approved by the city": we looked at papers, nothing more.
6. The license or insurance runs out: off the map and out of sellers_checked by itself, that day. 30 days before, /sell says so.

## Rules
- Contract: src/db/sellers.js. Nobody changes it alone. The switch is the flag `sellers` (off): while off, no public way in to /sell and no labels. The page itself opens by link and says "Not open yet"; Rafael (is_admin) can always use it.
- Papers are private: never in a public bucket, never in a log, never a link that lasts. We do not ask for an ID, a Social Security number, a birthday document or a bank account, and the form says "Cover anything we did not ask for".
- Look: white and warm orange, the parts in src/ui.jsx and src/quiet/parts.jsx. 12px text and 44px taps at least. No game-like counters, badges or progress percentages. Short plain words, no filler. Never invent a number or a fact.
