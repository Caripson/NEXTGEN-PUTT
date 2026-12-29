#!/bin/sh
# NEXTGEN PUTT · First Flight · Offline rendering only. Run at the repository root.
set -eu
dest="${1:-.artifacts/cinema}"
master="${2:-all}"
case "$master" in
  wide|tall|uhd|all) ;;
  *) echo "Expected wide, tall, uhd or all" >&2; exit 2 ;;
esac
mkdir -p "$dest" public/intro
dwebp -quiet src/render/maps/sky-qwantani-4k.webp -ppm -o "$dest/sunset.ppm"
"${CXX:-c++}" -std=c++17 -O3 -ffast-math -Wall -Wextra -pthread art/premiere/first-flight.cpp -o "$dest/flight"
render() {
  if [ "$master" != all ] && [ "$master" != "$1" ]; then return 0; fi
  dir="$dest/$1"
  mkdir -p "$dir"
  "$dest/flight" "$dest/sunset.ppm" "$dir" "$2" "$3" 4 0 240 25
  sh art/premiere/encode.sh "$dir" "$1"
}
render wide 1920 1080
render tall 1080 1920
render uhd 3840 2160
