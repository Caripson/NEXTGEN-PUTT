# Sound design

All runtime audio is local. The [Soundscape](../../src/audio/soundscape.ts) opens one Web Audio context inside the first user gesture. Synthesized rolling noise, wind, material resonances, detailed calls and echoes respond to the simulation. The [recording mixer](../../src/audio/recordings.ts) adds the local stereo atmospheres, golf foley and instrumental music. A failed or delayed download leaves the synthesized layers available. Transient sounds are never played late. No microphone or external audio service is used during play.

## Original score and foley

Each of the 18 landscapes has a unique instrumental score. The main menu plays First Flight. In **Settings → Audio**, leave the selection on **By location** or choose any one of the nineteen tracks. Only the current track is fetched. At a course change an old request is cancelled and its decoded buffer is released after the short fade. Automated build checks verify that the MP3 files differ.

The original music and foley in [public/sound](../../public/sound) are released under the [GNU GPL version 3 only](../../LICENSE). The twelve SFXMint effects listed below remain CC0. The compressed masters and the short uncompressed impact bank are the canonical sources for clean builds. The [Sound prompts](cues.json) describe the original OpenAI Sound recordings. Integrated loudness and true peak below are measured after MP3 encoding using FFmpeg's EBU R128 meter. The in-game mix also ducks during strokes.

| Landscape | Score | Seconds | LUFS | dBTP |
| --- | --- | ---: | ---: | ---: |
| Menu | [First Flight](../../public/sound/first-flight.mp3) | 57.6 | -20.9 | -9.4 |
| Tylosand | [Morning Rye](../../public/sound/morning-rye.mp3) | 48.0 | -20.9 | -5.2 |
| Stockholm | [Red Boathouse](../../public/sound/red-boathouse.mp3) | 55.0 | -21.0 | -3.8 |
| Vik | [Black Tide](../../public/sound/black-tide.mp3) | 80.0 | -20.9 | -5.2 |
| Kinderdijk | [Wind Wheel](../../public/sound/wind-wheel.mp3) | 50.0 | -20.9 | -7.4 |
| Madeira | [Veranda](../../public/sound/veranda.mp3) | 64.0 | -20.7 | -6.5 |
| Wadi | [Stone & Sky](../../public/sound/stone-and-sky.mp3) | 86.154 | -20.8 | -5.2 |
| Kyoto | [Paper Lanterns](../../public/sound/paper-lanterns.mp3) | 80.0 | -20.6 | -4.5 |
| Singapore | [Night Crossing](../../public/sound/night-crossing.mp3) | 68.573 | -20.1 | -7.4 |
| Krabi | [Tidelines](../../public/sound/tidelines.mp3) | 48.0 | -20.5 | -6.0 |
| Bagan | [Gold Leaf](../../public/sound/gold-leaf.mp3) | 53.333 | -20.7 | -6.0 |
| Waitomo | [Constellation](../../public/sound/constellation.mp3) | 80.0 | -20.8 | -8.2 |
| Bled | [Pletna](../../public/sound/pletna.mp3) | 72.0 | -20.5 | -8.0 |
| Lofoten | [Polar Silk](../../public/sound/polar-silk.mp3) | 54.0 | -20.2 | -7.0 |
| Tokyo | [Night Local](../../public/sound/night-local.mp3) | 57.6 | -20.7 | -5.5 |
| Giza | [Meridian](../../public/sound/meridian.mp3) | 64.0 | -21.7 | -2.0 |
| Cenote | [Blue Well](../../public/sound/blue-well.mp3) | 50.0 | -20.8 | -6.7 |
| Highlands | [Heather & Rain](../../public/sound/heather-and-rain.mp3) | 48.0 | -20.8 | -5.5 |
| Rio | [Last Tram](../../public/sound/last-tram.mp3) | 57.6 | -20.8 | -9.2 |

The 2.16 s mono green.wav bank contains three club taps followed by three cup transients. The ball speed selects an attack. The event tick selects the cup take.

The optional [preparation script](../../tools/soundtrack.ts) accepts stereo 48 kHz PCM16 WAV renders named after the music and stroke keys in the prompts, with a conventional 44-byte header. Run `npx tsx tools/soundtrack.ts /path/to/renders` with FFmpeg and libmp3lame to reproduce the edits on a local set of takes. Generated takes vary, so check the cuts against the new envelopes first. The tool folds post-roll into the first bar with a quarter-sine crossfade. It keeps whole bars and trims post-roll silence and uses the part of First Flight after the opening fanfare. The final mono foley bank uses fixed sample offsets. No generation tools, private renders or continuation data are needed for development or release.

The music bus runs at 26% by default and keeps 85% of its selected level during a stroke. When a recording is playing the ambience fades back by up to 34.5% at rest and 44% while aiming or putting. White noise passing through a wider band gets louder. Wind gain compensates for that extra bandwidth and eases off on strong gusts. Changing the track crossfades through a short gap to avoid overlapping keys. Music, nature and shot sounds can be adjusted independently. The final signal goes through the same compressor, and hiding the tab suspends the entire context. [The arrangement table](../../src/audio/suite.ts) chooses the instruments and environmental recordings for each landscape.

## The cup and the gallery

Three original stereo effects were made with OpenAI Sound. The uncut [firework](celebration/firework.wav), [shower](celebration/shower.wav) and [gallery](celebration/gallery.wav) sources are 48 kHz PCM. The first is a single firework with a short reflected crack, the second is a shower of small irregular snapping sparks and the third is a brief group cheer and applause. Recreate the game cuts with FFmpeg using `npm run sound:celebration`. [The cut list](../../tools/salute-audio.ts) includes the filters, fades and timing.

The launch, the three shell reports and the large shell's crackle follow the presentation clock, including slow motion and skips. The gallery enters a quarter of a second after the cup and can be turned off in Audio. Fast CPU presentation, disabled shot effects and reduced motion skip this flourish. Muting effects prevents the three files being requested. A ball lost on a dry bank reuses the short sand or stone impact with no plunge or rising bubbles.

Run `npm run test:mix` with Playwright WebKit for all 18 courses. Set `CHEER=0` to check that no crowd recording is loaded or played. This [offline mix test](../../tools/balance.ts) decodes the real assets and measures individual buses in dBFS and the peak after the limiter. The [lab code](../../tools/balance-lab.ts) compares seconds 1.5–4 at rest and 4.5–7.5 during aim and roll. The JSON includes the clips used and the difference between the music and ambience. Set `AUDITION=vik` to write a 12 s preview of the same stereo master in signed 16-bit 44.1 kHz PCM.

## Expedition accents

The final five stereo cues are edits of the original 50-second Expedition master. These one-shots are on the environment bus and inherit its gain and pause state. They play intermittently alongside the wind, water, birds or street sounds. The complete Sound direction is in [cues.json](cues.json). To repeat the cuts and peak normalization with FFmpeg use `npx tsx tools/location-audio.ts /path/to/expedition.wav`.

| File | Scene | Sound |
| --- | --- | --- |
| burner.mp3 | Bagan | Two breaths of the balloon burner and fabric rustling |
| cavern.mp3 | Waitomo | Isolated drops with long cave reflections |
| lakebell.mp3 | Bled | A single bronze bell across the lake |
| floe.mp3 | Lofoten | Sea ice shifting against the quay |
| viaduct.mp3 | Tokyo | An electric train crossing the viaduct |

## CC0 effects

The twelve additional environmental and impact sounds in [the manifest](sfxmint.json) come from [SFXMint on Hugging Face](https://huggingface.co/datasets/flreey/sfxmint-cc0-sound-effects), licensed under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). They are sound effects, including generated and composite clips. Each shipped MP3 retains the original catalogue bytes. The manifest includes its source page, ID, revision and SHA-256. A direct download uses the form `{source}/resolve/{revision}/sample/{id}.mp3`. The build checks every digest. Loop edges are softened in memory.

## Listening checks

`npm run test:audio` runs 42 offline probes of the synthesized layers per browser. The browser settings test checks the real local recording mixer, several music switches and different source lengths, independent levels and mute. The audio graph is measured through an analyser node. These checks do not change the device volume. For listening tests, try the swing, ricochets and cup together with each cue. Check quiet gaps, wrap points, tab switching and a rapid succession of course changes on the target device.
