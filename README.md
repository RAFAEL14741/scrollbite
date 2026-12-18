# ScrollBite

A hyperlocal guide to small, family-run places near your house. You watch short clips, find a place, go there, and check in at the counter by scanning a QR card. Nobody pays to move up the list, and there is no ordering in the app.

This is a front-end prototype. Everything you see runs on sample data in the browser.

## Run it

```
npm i
npm run dev                         # dev server
npm run build                       # one offline file: dist/index.html
npm run build:pages                 # GitHub Pages build (dist-pages/, base /scrollbite/)
npx vite preview --port 4173        # serve the built file
npx oxlint                          # lint (0 errors)
python3 tour.py                     # screenshot + check tour, needs Playwright and Pillow
```

`tour.py` usage: `python3 tour.py [base_url] [out_dir] [--sizes=WxH,..] [--routes=/a,/b] [--flows]`.
Without `--flows` it opens every route at nine screen sizes (320x568 up to 1440x900) and checks console errors, sideways scroll, small text, small tap targets (touch sizes), banned words and overlapping text. It also writes contact sheets. With `--flows` it walks the main paths (onboarding, Go there, check in, post a clip, map, Want to try, poll, Pick for me, deep links). Run it against `npm run build` + `vite preview` for the real thing.

## Screens

Watch (clips), Discover (with the Map), Friends, Check in (scan or type the counter code), Saved, You (friends, activity, settings), place page, Go there, Swipe the menu ("the plate"), Post a clip, Counter card, Pick for me, polls between two places.

Layouts: phone (tab bar), phone sideways (slim left rail, Watch card side by side), tablet and desktop (left rail with Check in, phone-shaped Watch card with a side panel, Map with a list panel, two-column place page, sheets as centred dialogs). The layout is chosen in `src/layout.js`.

## What is sample or prototype

- All places, people, deals, menus and clips are sample data in `src/data.js`, `src/videos.js` and `src/photos`.
- State lives in the browser (localStorage key `scrollbite-fw-v1`). `src/api.js` is the one place that reads data, so a backend can go behind it later.
- Check in has no real shop codes. The "Prototype: pick a place" list lets you test it. The counter card page (`/counter/<place>`) makes a sample QR code.
- Location is not read. The area and the "How far" setting (half a mile, a mile, 2 miles) are chosen by the user.
- A clip you post is kept only until reload (the file is not stored). Photos are accepted as well as video.
- The map is drawn, not a live map.

## What is not built

Owner side (claiming a place, editing the menu or deal), the night-out planner, accounts and sign-in, a backend, a live map, real notifications.

## Hosting

The build is one self-contained file and works at `/` or under `/scrollbite/` (GitHub Pages). `public/404.html` keeps deep links working on GitHub Pages. See `HANDOFF.md` for the deploy rules.
