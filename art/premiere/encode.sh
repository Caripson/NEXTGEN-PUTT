#!/bin/sh
# NEXTGEN PUTT · First Flight · Created by Johan Caripson
# The MP4 index precedes its media. Both codecs use the same frame and cue master.
set -eu
dir="${1:?input directory with numbered PPM frames}"
master="${2:?wide, tall or uhd}"
target="${MOVIES:-public/intro}"
mkdir -p "$target"
encode () {
  ffmpeg -y -hide_banner -loglevel warning -nostdin -threads 1 -filter_threads 1 \
    -framerate 25 -i "$dir/%04d.ppm" -i art/premiere/fanfare.flac \
    -map 0:v:0 -map 1:a:0 -metadata title="NEXTGEN PUTT · First Flight" \
    -metadata artist="Johan Caripson" -metadata copyright="2026 Johan Caripson, GPLv3" \
    -vf "scale=$size:-2:flags=lanczos:out_color_matrix=bt709,format=yuv420p" \
    -colorspace bt709 -color_trc bt709 -color_primaries bt709 -g 50 -t 9.6 -threads 2 "$@"
}
rendition () {
  name="$1-$2"
  size="$3"
  echo "$name · H.264 / AAC"
  encode -c:v libx264 -preset medium -profile:v high -level:v "$4" -crf "$5" \
    -maxrate "${6}k" -bufsize "${6}k" -movflags +faststart -c:a aac -b:a 160k "$dir/$name.mp4"
  echo "$name · VP9 / Opus"
  encode -c:v libvpx-vp9 -b:v "${8}k" -crf "$7" -maxrate "${6}k" -bufsize "${6}k" \
    -deadline good -cpu-used 4 -row-mt 1 -tile-columns 1 \
    -c:a libopus -b:a 128k "$dir/$name.webm"
  cp "$dir/$name.mp4" "$dir/$name.webm" "$target/"
}
# name, short edge, width, H.264 level and CRF, peak kb/s, VP9 CRF and kb/s.
case "$master" in
  wide)
    rendition wide 720 1280 3.1 22 1700 33 1500
    rendition wide 1080 1920 4.0 20 3550 30 3020 ;;
  tall)
    rendition tall 720 720 3.1 22 1700 33 1500
    rendition tall 1080 1080 4.0 20 3550 30 3020 ;;
  uhd)
    rendition wide 1440 2560 5.0 19 5700 29 4700
    rendition wide 2160 3840 5.1 18 10500 28 8400 ;;
  *) echo "Expected wide, tall or uhd" >&2; exit 2 ;;
esac
