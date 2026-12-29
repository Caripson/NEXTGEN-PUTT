# Sound design

All runtime audio is local. The [Soundscape](../../src/audio/soundscape.ts) opens one Web Audio context inside the first user gesture. Synthesized rolling noise, wind, material resonances, detailed calls and echoes respond to the simulation. The [recording mixer](../../src/audio/recordings.ts) adds the local stereo atmospheres, golf foley and instrumental music. A failed or delayed download leaves the synthesized layers available. Transient sounds are never played late. No microphone or external audio service is used during play.

## Original score and foley

The [Sound prompts](cues.json) describe the original OpenAI Sound recordings. The music and foley in [public/sound](../../public/sound) are released under this project's MIT license. The compressed masters and the short uncompressed impact bank are the canonical sources for clean builds.

| Cue | Duration | Use |
| --- | ---: | --- |
| Tidelines | 48.00 s | Coastal courses. Nylon strings, mallet percussion and soft keys. |
| Stone & Sky | 86.15 s | Ruins, gardens and the highlands. Plucked figures with a gradual cello entrance. |
| Night Crossing | 68.57 s | Vík, Singapore and late-night holes. Bass, electronic keys and glassy percussion. |
| green.wav | 2.16 s | Three club taps followed by three cup transients. The ball speed selects an attack. The event tick selects the cup take. |

The optional [preparation script](../../tools/soundtrack.ts) accepts stereo 48 kHz PCM16 WAV renders named after the music and stroke keys in the prompts, with a conventional 44-byte header. Run `npx tsx tools/soundtrack.ts /path/to/renders` with FFmpeg and libmp3lame to reproduce the edits on a local set of takes. Generated takes vary, so check the cuts against the new envelopes first. The tool folds post-roll into the first bar with a quarter-sine crossfade. It keeps whole bars and trims a gap in the unused tail of Tidelines. The final mono foley bank uses fixed sample offsets. No generation tools, private renders or continuation data are needed for development or release.

The music bus runs at 26% by default and ducks to 46% of its selected level during the stroke. Changing the track crossfades through a short gap to avoid overlapping keys. Music, nature and shot sounds can be adjusted independently. The final signal goes through the same compressor, and hiding the tab suspends the entire context. [The arrangement table](../../src/audio/suite.ts) chooses the instruments and environmental recordings for each landscape.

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

`npm run test:audio` runs 42 offline probes of the synthesized layers per browser. The browser settings test checks the real local recording mixer, the choice of three different source lengths, independent levels and mute. The audio graph is measured through an analyser node. These checks do not change the device volume. For listening tests, try the swing, ricochets and cup together with each cue. Check quiet gaps, wrap points, tab switching and a rapid succession of course changes on the target device.
