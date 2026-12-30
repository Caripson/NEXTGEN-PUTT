# First Flight

**NEXTGEN PUTT · Created by Johan Caripson** · [Watch in 4K](../../public/intro/wide-2160.mp4) · [Portrait](../../public/intro/tall-1080.mp4)

The opening film runs for 9.6 seconds. The camera travels past a spinning, dimpled ball and the coral pennant to reveal a gold inscription above a circular putting green. A second flight path frames the title on a phone. Both versions use one scene, 240 frames and the same original fanfare.

![First Flight over the lagoon](../../docs/screens/1.3/first-flight.jpg)

## Files and playback

| Cut | Picture | H.264 + AAC | VP9 + Opus |
| --- | ---: | --- | --- |
| Landscape | 1280 × 720 | [MP4](../../public/intro/wide-720.mp4) | [WebM](../../public/intro/wide-720.webm) |
| Landscape | 1920 × 1080 | [MP4](../../public/intro/wide-1080.mp4) | [WebM](../../public/intro/wide-1080.webm) |
| Landscape | 2560 × 1440 | [MP4](../../public/intro/wide-1440.mp4) | [WebM](../../public/intro/wide-1440.webm) |
| Landscape | 3840 × 2160 | [MP4](../../public/intro/wide-2160.mp4) | [WebM](../../public/intro/wide-2160.webm) |
| Portrait | 720 × 1280 | [MP4](../../public/intro/tall-720.mp4) | [WebM](../../public/intro/tall-720.webm) |
| Portrait | 1080 × 1920 | [MP4](../../public/intro/tall-1080.mp4) | [WebM](../../public/intro/tall-1080.webm) |

[The selector](../../src/premiere/renditions.ts) matches the display area in device pixels. It uses the screen density even when the game scales down the WebGL canvas. On a 27″ Retina iMac at 2560 × 1440 CSS pixels with 2× density, Auto requests the native 3840 × 2160 version in a full-size window. It caps the selection on a slow reported connection. Portrait devices use the vertical camera composition. The player requests one file on success. A decoder error can retry the other compatible container and fall back to HD.

## How the game starts

1. **Enter the game** starts [native playback](../../src/premiere/film.ts) inside the click, using the player's mute and music settings. The browser selects one local MP4 or WebM, wide or tall. The welcome page downloads no film on its own.
2. [The same document](../../src/welcome/enter.ts) loads the game, Krabi's geometry and its environment concurrently. The course request is shared with the game. If sound is on, the menu score can begin decoding. [Direct links](../../src/main.tsx), including invitations and Expedition, start the same movie muted while the requested screen loads. Press **M** or tap the sound button to hear the film. When a course loads, the progress bar follows the course builder and display fence. The first ready frame remains under the movie. Skipping reveals that frame or the remaining load.
3. If the compatible sources fail, the player releases the screen. Leaving the tab pauses the movie. Escape, Enter, Space and the skip button end it. **P** pauses or resumes the film, **M** changes the movie sound and **C** toggles the music captions. Pausing the movie lets the course continue loading. The dialog supplies a screen-reader description of the camera movement, logo and credit in the selected language. The game resumes its own mix when the dialog closes.
4. With [settings storage](../../docs/STORAGE.md) enabled, the browser remembers a start or explicit skip for one year across both entry paths. Reduced motion or a browser data-saving request bypasses automatic playback. **Settings → Credits → Watch intro** always lets a compatible browser play it again.

## Verify the files

After `npm run build`, run `npm run test:film` with FFprobe available to decode the video and sound streams and check frame counts, dimensions, codecs and duration. Against a running production preview, `npm run test:premiere` uses Playwright WebKit to measure the premiere in a new profile and check that a second launch makes no new movie request. The default viewport is 2560 × 1440 at 2× density. Set `WIDTH`, `HEIGHT`, `DPR`, `GAME_URL` and `OUTPUT` to change the measurement.

## Make the frames

A normal game build uses the finished files in [public/intro](../../public/intro). Rebuilding the artwork is optional and offline. Use a C++17 compiler, libwebp's `dwebp` and FFmpeg with libx264, AAC, libvpx-vp9 and libopus. Allow about 10 GB for three sets of uncompressed frames. From the repository root run

```sh
sh art/premiere/render.sh
```

For just one cut, use `sh art/premiere/render.sh .artifacts/cinema tall`. The final argument can be `wide` (HD and Full HD), `tall` (vertical) or `uhd` (1440p and 2160p). Each output uses a frame master of at least its delivery resolution.

The CPU renderer uses two threads. The source images are rendered at 1920 × 1080, 1080 × 1920 and 3840 × 2160 at 25 fps with four samples per pixel. The UHD master supplies both 1440p and 2160p. [encode.sh](encode.sh) uses a Lanczos filter for the smaller files, with the MP4 index at the beginning. All generated work files live under `.artifacts/cinema` by default.

For a quick single-frame check, build a second executable in a scratch directory. The two frame arguments select a half-open interval.

```sh
mkdir -p .artifacts/title-check
dwebp -quiet src/render/maps/sky-qwantani-4k.webp -ppm -o .artifacts/title-check/sunset.ppm
c++ -std=c++17 -O3 -ffast-math -pthread art/premiere/first-flight.cpp -o .artifacts/title-check/film
.artifacts/title-check/film .artifacts/title-check/sunset.ppm .artifacts/title-check 960 540 1 173 174 25
```

- [stage.hpp](stage.hpp) defines the camera mathematics, colour vectors and image sampling.
- [lagoon.hpp](lagoon.hpp) lights the water, limestone islands and moving beams with the local logarithmic [Qwantani Sunset](https://polyhaven.com/a/qwantani_sunset_puresky) sky. See the [CC0 credits](../../THIRD_PARTY_NOTICES.md).
- [lettering.hpp](lettering.hpp) builds the individual glyphs from geometry. [monument.hpp](monument.hpp) joins them with the ball, green, frame, pole and moving flag.
- [first-flight.cpp](first-flight.cpp) renders the scene, particles, glow, grade and grain.
- [fanfare.flac](fanfare.flac) preserves the finished opening cue, taken from the first 9.6 seconds of the [First Flight session](../audio/) before loop processing. It has a 10 ms fade-in, a 560 ms fade-out starting at 8.95 s and a 4.4 dB gain reduction. It is the lossless input to both encoders.

The project-created film, music, lettering and renderer are available under the [GNU GPL version 3 only](../../LICENSE).
