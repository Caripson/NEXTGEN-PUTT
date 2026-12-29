# Third-party notices

All game content, course designs, graphics, sound generators, tooling and documentation created for NEXTGEN PUTT are covered by the project MIT license. The distributions below retain their own licenses. Models, geometry, animation and lighting were created for the game. Original material maps were generated with OpenAI ImageGen and encoded as local WebP files. The welcome page and Studio use captures from the game renderer. All resources are packaged locally.

Music, club and cup samples, fireworks, crowd cheers and five location effects were created for this game with OpenAI Sound. The First Flight opening theme, the eighteen location tracks, the original stroke and celebration samples and the Expedition effects are part of the project MIT release. Their production notes and prompts are in [art/audio](https://github.com/Caripson/NEXTGEN-PUTT/tree/main/art/audio).

First Flight is an original animated short. The [renderer, lettering and audio master](https://github.com/Caripson/NEXTGEN-PUTT/tree/main/art/premiere) and the four local encodes share the project MIT license. The reflected sunset uses Qwantani Sunset from the CC0 collection below.

## CC0 assets

HDR panoramas by Greg Zaal, with sky edits by Jarod Guest, from [Poly Haven](https://polyhaven.com/license) under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The upper hemispheres are stored as logarithmic radiance in the local sky textures.

- [Kloofendal 48d Partly Cloudy](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky)
- [Kloppenheim 06](https://polyhaven.com/a/kloppenheim_06_puresky)
- [Qwantani Sunset](https://polyhaven.com/a/qwantani_sunset_puresky)

Additional environmental and impact sounds are from [SFXMint on Hugging Face](https://huggingface.co/datasets/flreey/sfxmint-cc0-sound-effects) under CC0 1.0, snapshot ce2c4ab553e674f18ca6ec71b5daa3c6491441cf. The original source files and verification hashes are listed in [the audio manifest](https://github.com/Caripson/NEXTGEN-PUTT/blob/main/art/audio/sfxmint.json).

- [Melodic Warbling Bird Chirping 03](https://sfxmint.com/sounds/animal-bird-03) · songbird.mp3
- [Blizzard Wind 01](https://sfxmint.com/sounds/blizzard-wind-01) · snow.mp3
- [Cave Ambience 01](https://sfxmint.com/sounds/cave-ambience-01) · grotto.mp3
- [Flood Water Rush 01](https://sfxmint.com/sounds/flood-water-rush-01) · torrent.mp3
- [Ocean Surf with Arriving Ship Horn](https://sfxmint.com/sounds/ocean-surf-with-arriving-ship-horn) · coast.mp3
- [River Ambience 05](https://sfxmint.com/sounds/river-ambience-05) · stream.mp3
- [Sand Pour 01](https://sfxmint.com/sounds/sand-pour-01) · sand.mp3
- [Subway Train 01](https://sfxmint.com/sounds/subway-train-01) · city.mp3
- [Slow Rhythmic Water Drip 03](https://sfxmint.com/sounds/water-drip-03) · drop.mp3
- [Water Plop 01](https://sfxmint.com/sounds/water-plop-01) · plunge.mp3
- [Small Waterfall Flowing Stream 39](https://sfxmint.com/sounds/water-stream-39) · spring.mp3
- [Lightly Drizzling Rain 03](https://sfxmint.com/sounds/ambience-rain-03) · rain.mp3

## Software

This list covers code included in the static delivery. Local build, testing and analysis tools are installed separately using the lockfile. Their licenses accompany the npm packages.

| Source | Version | License | Purpose |
| --- | --- | --- | --- |
| [react](https://github.com/facebook/react) | 19.2.9 | MIT | Component rendering |
| [react-dom](https://github.com/facebook/react) | 19.2.9 | MIT | DOM bindings |
| [scheduler](https://github.com/facebook/react) | 0.27.0 | MIT | Task scheduling used by React DOM |
| [three](https://github.com/mrdoob/three.js) | 0.180.0 | MIT | WebGL rendering and geometry primitives |
| [vite](https://github.com/vitejs/vite) | 7.3.8 | MIT | Build-time bundler and generated browser preload helpers |

## react, react-dom, scheduler

~~~text
MIT License

Copyright (c) Meta Platforms, Inc. and affiliates.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
~~~

## three

~~~text
The MIT License

Copyright © 2010-2025 three.js authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
~~~

## vite

~~~text
# Vite core license
Vite is released under the MIT license:

MIT License

Copyright (c) 2019-present, VoidZero Inc. and Vite contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
~~~
