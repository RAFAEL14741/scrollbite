# ScrollBite perf: before (ui-smooth 716481a) vs after (ui-perf)

Headless Chromium, no GPU, 4x CPU throttle, 390x844 DSF3 touch. B = mean of 2 runs, A = mean of 3 runs. rendered = function components re-rendered (separate --react run).

| scenario | p95 B→A | max B→A | long20 B→A | long50 B→A | longtasks B→A | layouts B→A | styles B→A | style_ms B→A | task_ms B→A | commits B→A | rendered B→A |
|---|---|---|---|---|---|---|---|---|---|---|---|
| a feed scroll (5 swipes) | 16.8→16.7 | 33.4→33.3 | 3.0→2.3 | 0.0→0.0 | 0.0→0.0 | 7.0→7.0 | 375.5→377.7 | 181.5→197.3 | 926.5→983.0 | 6.0→6.0 | 796→398 |
| b tabs Watch>Explore>Bag>List>You>Watch | 33.3→16.8 | 241.7→177.8 | 11.5→6.3 | 3.5→2.3 | 2.0→2.3 | 63.0→30.7 | 177.0→139.3 | 438.0→279.3 | 1577.0→1182.0 | 14.0→11.0 | 496→496 |
| c sheets share/friend/filters open+close | 16.8→16.7 | 50.0→44.4 | 3.0→2.3 | 0.0→0.3 | 0.5→0.3 | 23.0→23.0 | 564.0→368.3 | 238.5→273.7 | 1385.5→1537.3 | 9.0→9.0 | 988→184 |
| d restaurant push+pop x2 | 16.8→16.8 | 125.0→122.2 | 5.5→8.0 | 4.0→3.7 | 0.0→3.0 | 148.5→28.3 | 204.0→197.7 | 554.5→284.3 | 1869.0→1484.0 | 9.0→9.0 | 758→334 |
| e plate deck drag x4 | 16.8→16.7 | 33.4→33.4 | 4.5→3.7 | 0.0→0.0 | 0.0→0.0 | 54.5→56.7 | 336.5→342.0 | 236.0→242.0 | 2089.5→2026.3 | 43.0→17.0 | 760→250 |
| f idle on feed 4s | 16.8→16.7 | 16.8→22.3 | 0.0→0.3 | 0.0→0.0 | 0.0→0.0 | 0.0→0.0 | 240.5→239.7 | 143.0→154.0 | 425.0→490.3 | 0.0→0.0 | 0→0 |

Tap stall probe (popprobe.py, 4x): worst frame gap in the 30 frames after tapping, 4 tries:
- open restaurant: before 200/117/117/50 ms, after 133/83/50/50 ms
- back: before 67/83/50/83 ms, after 83/67/50/50 ms
- longtasks rose in d because the work now happens inside the tap task (VT used to defer it into render steps that are not reported as long tasks but still stalled frames).
