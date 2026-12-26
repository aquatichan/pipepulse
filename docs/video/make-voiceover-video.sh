#!/bin/sh
# Builds the finished video, with voice and silent.
# Usage: PW=... EXE=... docs/video/make-voiceover-video.sh voice.mp3 [fig1.png] [fig2.png] [fig3.png]
# Give "-" for a slot to keep our own card. Figures are fitted inside 1440x900.
# Set REUSE=1 to swap figures without recording the screen again.
set -e
here=$(cd "$(dirname "$0")" && pwd)
ff=$(command -v ffmpeg || echo "$HOME/homebrew/bin/ffmpeg")
voice=$1; shift
base="$here/pipepulse-voiceover-base.mp4"
if [ -z "$REUSE" ] || [ ! -f "$base" ]; then
  tmp=$(mktemp -d)
  node "$here/record-voiceover.js" "$tmp" | tee "$tmp/log"
  lead=$(sed -n 's/.*"lead":\([0-9.]*\).*/\1/p' "$tmp/log")
  "$ff" -loglevel error -y -ss "$lead" -i "$tmp"/*.webm -t 105.6 -r 30 -c:v libx264 -crf 19 -pix_fmt yuv420p "$base"
fi
# slot start and end times, in seconds. Figure paths must not contain spaces.
fig1=${1:--}; fig2=${2:--}; fig3=${3:--}
inputs=""; filter="[0:v]null[v]"; n=1
for slot in "$fig1 0 10.4" "$fig2 49.8 58.9" "$fig3 81.5 91.4"; do
  read -r fig from to <<EOT
$slot
EOT
  [ "$fig" = "-" ] && continue
  inputs="$inputs -i $fig"
  filter="$filter;[$n:v]scale=1440:900:force_original_aspect_ratio=decrease,pad=1440:900:(ow-iw)/2:(oh-ih)/2:color=0x0a1628[f$n];[v][f$n]overlay=enable='between(t,$from,$to)'[v]"
  n=$((n+1))
done
silent="$here/pipepulse-voiceover-silent.mp4"
"$ff" -loglevel error -y -i "$base" $inputs -filter_complex "$filter" -map "[v]" -c:v libx264 -crf 20 -pix_fmt yuv420p -movflags +faststart "$silent"
"$ff" -loglevel error -y -i "$silent" -i "$voice" -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -af apad -shortest -movflags +faststart "$here/pipepulse-final.mp4"
echo "Wrote $here/pipepulse-final.mp4 and $silent"
