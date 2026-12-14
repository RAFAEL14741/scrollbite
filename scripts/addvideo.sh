#!/usr/bin/env bash
# Usage: scripts/addvideo.sh <input clip> <dish id> [start seconds=0] [length seconds=5] [audio]
# Makes src/videos/<dish id>.mp4 (silent) or <dish id>.audio.mp4 (with quiet audio): 9:16, 540x960, 3-6 s loop.
set -euo pipefail
cd "$(dirname "$0")/.."
in="${1:-}"; id="${2:-}"; start="${3:-0}"; len="${4:-5}"; audio="${5:-}"
if [[ -z "$in" || -z "$id" ]]; then echo "usage: $0 <input clip> <dish id> [start] [length 3-6] [audio]"; exit 1; fi
[[ -f "$in" ]] || { echo "no such file: $in"; exit 1; }
command -v ffmpeg >/dev/null || { echo "ffmpeg is not installed (mac: brew install ffmpeg)"; exit 1; }
grep -q "m('$id'," src/data.js || { echo "unknown dish id '$id' (see m('...') ids in src/data.js)"; exit 1; }
# Clamp length to 3..6 seconds.
len=$(awk -v l="$len" 'BEGIN { if (l < 3) l = 3; if (l > 6) l = 6; print l }')
mkdir -p src/videos
rm -f "src/videos/$id.mp4" "src/videos/$id.audio.mp4" "src/videos/$id.webm"
vf="scale=540:960:force_original_aspect_ratio=increase,crop=540:960,fps=30,format=yuv420p"
if [[ "$audio" == "audio" ]]; then
  out="src/videos/$id.audio.mp4"; a=(-c:a aac -b:a 64k -ac 1 -af "volume=0.5,afade=t=in:d=0.3,afade=t=out:st=$(awk -v l="$len" 'BEGIN{print l-0.3}'):d=0.3")
else
  out="src/videos/$id.mp4"; a=(-an)
fi
ffmpeg -hide_banner -loglevel error -y -ss "$start" -t "$len" -i "$in" -vf "$vf" \
  -c:v libx264 -preset slow -crf 30 -profile:v main -pix_fmt yuv420p "${a[@]}" -movflags +faststart "$out"
echo "made $out ($(du -h "$out" | cut -f1)). Run npm run build to bake it in."
