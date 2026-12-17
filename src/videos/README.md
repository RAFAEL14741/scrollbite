# Dish videos

Drop a short clip here named after a dish id and that dish's feed card plays it instead of the photo.

| File | What happens |
| --- | --- |
| `s1.mp4` | Dish `s1` (Meat lovers pizza) plays this clip, silent, with a VIDEO badge |
| `s1.audio.mp4` | Same, but the clip has sound, so the card shows a mute/unmute button |
| no file | The card shows the dish photo (the app works with zero clips) |

Dish ids live in `src/data.js` (`m('s1', 'Meat lovers pizza', ...)`).

## Make a clip the right size

```sh
scripts/addvideo.sh ~/Downloads/pizza.mov s1            # first 5 s, silent
scripts/addvideo.sh ~/Downloads/pizza.mov s1 12 4       # start at 12 s, 4 s long
scripts/addvideo.sh ~/Downloads/pizza.mov s1 0 5 audio  # keep quiet audio -> s1.audio.mp4
```

The script crops to 9:16, scales to 540x960, keeps 3 to 6 seconds, encodes H.264 (CRF 30, yuv420p) with
`+faststart`, and removes audio unless you ask for it. A 5 s clip comes out around 0.4 to 1 MB.

## Rules

- Only the card on screen plays. Clips are muted and `playsInline` so iPhones autoplay them.
- The dish photo is the poster, so nothing flashes black while a clip loads.
- The build is one HTML file (vite-plugin-singlefile), so every clip is embedded in it.
  Keep clips short: 10 clips at ~0.7 MB adds ~9 MB to the page. For many clips, host them and
  switch `src/videos.js` to URLs instead.
- Use your own footage or clips you have the rights to. Tag them as demo content until a real place signs up.

## Sample clips in this folder (Dec 17 2026)

The 8 clips here are free stock video from Mixkit (mixkit.co, Mixkit Stock Video Free License), standing in until real places film their own.
s1 44001, g1 47191, a1 32518, t1 43925, v1 45718, b1 43264, r1 4295, f1 43242.
